import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, beforeEach, test } from 'node:test';
import { fakeDrive as makeFake } from '../../tools/fake-drive.mjs';
import type { AppData, Entry } from '../data/types';
import { Drive, DriveError } from './drive';
import {
  BadBackup,
  backup,
  fetchPhotos,
  findBackups,
  hashOf,
  isSaved,
  OtherBackup,
  readBackup,
  saveCopy,
  type Link,
  type PhotoFiles,
} from './sync';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const fakeDrive = makeFake as () => any;
const entry = (id: string, photos: string[] = []): Entry => ({
  id,
  kind: 'payment',
  date: '2026-12-28',
  description: 'கம்பி & "rods"',
  category: 'Steel',
  amount: 10,
  method: 'GPay',
  personId: null,
  note: 'n',
  photos,
  createdAt: '',
  updatedAt: '',
});
const make = (entries: Entry[], name = 'Marutham'): AppData => ({
  house: { name, budget: 5, ready: true },
  people: [],
  entries,
  posts: [],
  categories: [{ name: 'Steel', hint: '' }],
});
const phone = (names: string[] = []) => {
  const m = new Map(names.map((n) => [n, new TextEncoder().encode(`photo ${n}`)]));
  return {
    m,
    has: (n: string) => m.has(n),
    read: async (n: string) => m.get(n)!,
    write: async (n: string, b: Uint8Array) => {
      m.set(n, new Uint8Array(b));
    },
  } satisfies PhotoFiles & { m: unknown };
};
let s: ReturnType<typeof fakeDrive>;
let drive: Drive;
const servers: { close(): void; closeAllConnections(): void }[] = [];
let fresh: boolean[];
beforeEach(async () => {
  s = fakeDrive();
  servers.push(s.server);
  await new Promise<void>((ok) => s.server.listen(0, '127.0.0.1', ok));
  fresh = [];
  drive = new Drive(
    {
      token: async (f) => {
        fresh.push(f);
        return f ? 'good' : tok;
      },
    },
    fetch as never,
    `http://127.0.0.1:${(s.server.address() as AddressInfo).port}`,
  );
  tok = 'good';
});
let tok = 'good';
after(() =>
  servers.forEach((x) => {
    x.closeAllConnections();
    x.close();
  }),
);
const names = () => [...s.files.values()].map((f: { name: string }) => f.name).sort();
const save = async (data: AppData, link: Link | null, photos = phone()) => {
  let kept = link;
  const r = await backup(drive, {
    data,
    link,
    photos,
    excel: () => new Uint8Array([1, 2]),
    remember: async (l) => {
      kept = l;
    },
    now: '2026-12-28T10:00:00Z',
  }).catch((e) => {
    throw Object.assign(e, { kept });
  });
  assert.deepEqual(kept, r);
  return r;
};

test('a backup comes back exactly the same on a new phone, photos and stages included', async () => {
  const d = make([{ ...entry('1', ['a.jpg', 'b.png']), stageId: 'roof' }, entry('2')]);
  d.house = { ...d.house, stages: [{ id: 'roof', name: 'Roof', from: '2026-12-07' }], stage: 'roof' };
  await save(d, null, phone(['a.jpg', 'b.png']));
  assert.deepEqual(names(), [
    'EngaVeedu',
    'EngaVeedu data (do not edit).json',
    'Marutham',
    'Marutham.xlsx',
    'Photos',
    'a.jpg',
    'b.png',
  ]);
  const [f] = await findBackups(drive);
  assert.equal(f.house, 'Marutham');
  assert.equal(f.entries, 2);
  const back = await readBackup(drive, f);
  assert.deepEqual(back, d);
  const p = phone();
  assert.equal(await fetchPhotos(drive, f.folder, back, p), 0);
  assert.equal(new TextDecoder().decode(p.m.get('b.png')), 'photo b.png');
});
test('the next backup replaces files instead of adding copies, and sends only new photos', async () => {
  const p = phone(['a.jpg', 'b.jpg']);
  const l = await save(make([entry('1', ['a.jpg'])]), null, p);
  const n = s.files.size;
  s.log.length = 0;
  await save(make([entry('1', ['a.jpg']), entry('2', ['b.jpg'])], 'New name'), l, p);
  assert.equal(s.files.size, n + 1);
  assert.equal(s.log.filter((x: string) => x === 'POST /upload/drive/v3/files').length, 1);
  assert.ok(names().includes('New name.xlsx'));
});
test('a newer copy from another phone is never overwritten', async () => {
  const mine = await save(make([entry('1')]), null);
  await save(make([entry('1'), entry('2')]), mine);
  const before = JSON.stringify([...s.files.values()]);
  await assert.rejects(save(make([]), mine), (e: OtherBackup) => e instanceof OtherBackup && e.found.entries === 2);
  assert.equal(JSON.stringify([...s.files.values()]), before);
});
test('a stopped upload continues next time and the old backup stays whole', async () => {
  const l = await save(make([entry('1')]), null);
  const d2 = make([entry('1'), entry('2')]);
  s.fail = (m: string, p: string) => (m === 'PUT' && p.startsWith('/session') ? { status: 503 } : null);
  let kept: Link | null = null;
  await assert.rejects(save(d2, l), (e: DriveError & { kept: Link }) => {
    kept = e.kept;
    return e.problem === 'busy';
  });
  assert.equal((await readBackup(drive, (await findBackups(drive))[0])).entries.length, 1);
  s.fail = null;
  await save(d2, kept);
  assert.equal((await readBackup(drive, (await findBackups(drive))[0])).entries.length, 2);
});
test('saved in Drive but the app closed before noting it: not taken for another phone', async () => {
  const l = await save(make([entry('1')]), null);
  const d2 = make([entry('2')]);
  await save(d2, l);
  await save(make([entry('2'), entry('3')]), { ...l, sending: hashOf(d2) });
});
test('a folder deleted in Drive is made again', async () => {
  const l = await save(make([entry('1')]), null);
  s.files.get(l.folder).trashed = true;
  const n = await save(make([entry('1')]), l);
  assert.notEqual(n.folder, l.folder);
});
test('an old token is renewed once; a refused one asks to sign in', async () => {
  tok = 'old';
  await save(make([]), null);
  assert.ok(fresh.includes(true));
  s.token = 'other';
  await assert.rejects(findBackups(drive), (e: DriveError) => e.problem === 'signin');
});
test('Drive problems are told apart', async () => {
  for (const [status, reason, want] of [
    [403, 'storageQuotaExceeded', 'full'],
    [403, 'accessNotConfigured', 'setup'],
    [403, 'userRateLimitExceeded', 'busy'],
    [403, 'insufficientPermissions', 'permission'],
    [500, '', 'busy'],
  ] as const) {
    s.fail = () => ({ status, reason });
    await assert.rejects(findBackups(drive), (e: DriveError) => e.problem === want);
  }
  await assert.rejects(
    findBackups(new Drive({ token: async () => 'good' }, fetch as never, 'http://127.0.0.1:1')),
    (e: DriveError) => e.problem === 'offline',
  );
});
test('dated Excel copies pile up in one folder and backups leave them alone', async () => {
  const d = make([entry('1')]);
  const l = await save(d, null);
  const x = new Uint8Array([7]);
  assert.equal(
    await saveCopy(drive, l.folder, 'Marutham', '28 Dec 2026 3.10 pm', x),
    'Marutham 28 Dec 2026 3.10 pm.xlsx',
  );
  await saveCopy(drive, l.folder, 'Marutham', '29 Dec 2026 9.00 am', x);
  await save(make([entry('1'), entry('2')]), l);
  assert.equal(names().filter((n: string) => n === 'Excel copies').length, 1);
  assert.equal(names().filter((n: string) => n.endsWith('m.xlsx') && n !== 'Marutham.xlsx').length, 2);
  assert.equal((await findBackups(drive)).length, 1);
  assert.deepEqual(
    [...s.files.values()]
      .filter((f: { appProperties: { ev: string } }) => f.appProperties.ev === 'copy')
      .map((f: { content: Buffer }) => f.content[0]),
    [7, 7],
  );
});
test('a damaged or newer backup is refused', async () => {
  await save(make([entry('1')]), null);
  const [f] = await findBackups(drive);
  const x = s.files.get(f.dataId);
  for (const t of ['{"app":', '{}', JSON.stringify({ app: 'engaveedu', version: 2, data: make([]) })]) {
    x.content = Buffer.from(t);
    await assert.rejects(readBackup(drive, f), BadBackup);
  }
});
test('many photos are listed over several pages, a missing one is counted, and a long Tamil name fits', async () => {
  s.page = 2;
  const p = phone(['1.jpg', '2.jpg', '3.jpg', '4.jpg', '5.jpg']);
  const d = make([entry('1', ['1.jpg', '2.jpg', '3.jpg', '4.jpg', '5.jpg', 'lost.jpg'])], 'எங்கள் வீடு '.repeat(12));
  const l = await save(d, null, p);
  const n = s.files.size;
  await save(d, l, p);
  assert.equal(s.files.size, n);
  const q = phone();
  assert.equal(await fetchPhotos(drive, l.folder, d, q), 1);
  assert.equal(q.m.size, 5);
  const [f] = await findBackups(drive);
  assert.ok(Buffer.byteLength(f.house) <= 100);
});
const at = (id: string) => {
  const f = s.files.get(id);
  return `${s.files.get(f.parents[0])?.name ?? f.parents[0]}/${f.name}`;
};
test('each house has its own folder inside one EngaVeedu folder, also when the names are the same', async () => {
  const a = await save(make([entry('1')]), null);
  const b = await save(make([entry('2')]), null);
  const c = await save(make([entry('3')], 'Second'), null);
  assert.deepEqual(
    [a, b, c].map((l) => at(l.folder)),
    ['EngaVeedu/Marutham', 'EngaVeedu/Marutham (2)', 'EngaVeedu/Second'],
  );
  assert.equal((await findBackups(drive)).length, 3);
  await save(make([entry('2'), entry('4')]), b);
  const list = await findBackups(drive);
  assert.equal(
    (
      await readBackup(
        drive,
        list.find((f) => f.folder === a.folder)!,
      )
    ).entries[0].id,
    '1',
  );
  assert.equal(at(b.folder), 'EngaVeedu/Marutham (2)');
});
test('the folder made by 2.0 is moved inside once, with its photos, and nothing is sent twice', async () => {
  const p = phone(['a.jpg']);
  const d = make([entry('1', ['a.jpg'])]);
  const { name: _, ...old } = await save(d, null, p);
  const f = s.files.get(old.folder);
  f.parents = ['root'];
  f.name = 'EngaVeedu Marutham';
  const n = s.files.size;
  assert.equal(isSaved(old, d), false);
  const l = await save(d, old, p);
  assert.equal(l.folder, old.folder);
  assert.equal(at(l.folder), 'EngaVeedu/Marutham');
  assert.equal(s.files.size, n);
  assert.equal(isSaved(l, d), true);
  f.parents = ['mine'];
  f.name = 'My own name';
  await save(make([entry('1', ['a.jpg']), entry('2')]), l, p);
  assert.equal(at(l.folder), 'mine/My own name'); // where the person put it later is respected
});
test('a refused move does not stop the backup, no internet does', async () => {
  const { name: _, ...old } = await save(make([entry('1')]), null);
  s.fail = (m: string, p: string) => (m === 'PATCH' && p.startsWith('/drive/') ? { status: 403 } : null);
  const d = make([entry('1'), entry('2')]);
  const l = await save(d, old);
  assert.equal(isSaved(l, d), true);
  assert.equal((await findBackups(drive))[0].entries, 2);
  s.fail = (m: string, p: string) => (m === 'PATCH' && p.startsWith('/drive/') ? { status: 503 } : null);
  await assert.rejects(save(d, { ...l, name: undefined }), (e: DriveError) => e.problem === 'busy');
});
test('a new house name renames its folder', async () => {
  const l = await save(make([entry('1')]), null);
  const n = await save(make([entry('1')], 'Green'), l);
  assert.equal(n.folder, l.folder);
  assert.equal(at(n.folder), 'EngaVeedu/Green');
});
test('a house put in the bin is gone from the list, the others stay, and doing it twice is fine', async () => {
  const a = await save(make([entry('1')]), null);
  const b = await save(make([entry('2')], 'Second'), null);
  await drive.bin(a.folder);
  await drive.bin(a.folder);
  await drive.bin('never');
  assert.deepEqual(
    (await findBackups(drive)).map((f) => f.folder),
    [b.folder],
  );
});
