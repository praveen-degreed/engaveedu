import type { AppData } from '../data/types';
import { Drive, DriveError, type DriveFile } from './drive';
/** What this phone remembers about its backup. sending is set just before an upload, so a crash in between is not mistaken for another phone. */
export interface Link {
  folder: string;
  hash: string;
  sending: string;
  at: string;
  /** hash of the data in the Excel copy */ excel: string;
  /** house name the folder was last named after. Missing until 2.1: the folder is not inside the main folder yet */ name?: string;
}
export interface PhotoFiles {
  has(name: string): boolean;
  read(name: string): Promise<Uint8Array<ArrayBuffer>>;
  write(name: string, b: Uint8Array): Promise<void>;
}
export interface Found {
  folder: string;
  dataId: string;
  hash: string;
  house: string;
  entries: number;
  at: string;
}
/** The backup in Drive is not the one this phone made last. Nothing was changed. */
export class OtherBackup extends Error {
  constructor(public found: Found) {
    super('other backup');
  }
}
const DATA = 'EngaVeedu data (do not edit).json';
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Short fingerprint of the data, to see whether anything changed. Not for security. */
export function hashOf(d: AppData): string {
  const byId = <T extends { id: string }>(l: T[]) => [...l].sort((x, y) => (x.id < y.id ? -1 : 1));
  const s = JSON.stringify([d.house, d.categories, byId(d.people), byId(d.entries), byId(d.posts)]); // the order on screen does not matter
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (b >>> 0).toString(16).padStart(8, '0') + (a >>> 0).toString(16).padStart(8, '0');
}
export const photosOf = (d: AppData) => [...new Set([...d.entries, ...d.posts].flatMap((x) => x.photos))];
const role = (l: DriveFile[], r: string) => l.find((f) => f.appProperties?.ev === r);
const toFound = (folder: string, f: DriveFile): Found => ({
  folder,
  dataId: f.id,
  hash: f.appProperties?.hash ?? '',
  house: f.appProperties?.house ?? '',
  entries: Number(f.appProperties?.entries ?? 0),
  at: f.modifiedTime ?? '',
});
/** Drive allows 124 bytes for a property and its key, and Tamil letters take 3 bytes each. */
const short = (t: string) => {
  let s = '';
  let n = 0;
  for (const c of t) {
    n += c.codePointAt(0)! > 0x7ff ? (c.codePointAt(0)! > 0xffff ? 4 : 3) : c.codePointAt(0)! > 0x7f ? 2 : 1;
    if (n > 100) break;
    s += c;
  }
  return s;
};

export const houseName = (d: AppData) => d.house.name.trim() || 'My house';
/** Nothing to do: data, Excel and folder are all as they should be. */
export const isSaved = (l: Link | null | undefined, d: AppData) =>
  !!l && l.excel === l.hash && l.name === houseName(d) && l.hash === hashOf(d);
export async function findBackups(drive: Drive): Promise<Found[]> {
  const out: Found[] = [];
  for (const folder of await drive.byRole('folder')) {
    const f = role(await drive.inFolder(folder.id), 'data');
    if (f) out.push(toFound(folder.id, f));
  }
  return out.sort((a, b) => b.at.localeCompare(a.at));
}
/** Gives a house its folder inside the one EngaVeedu folder: a new one, or the one it has, renamed or moved there. Two houses never share a folder name. */
async function houseFolder(drive: Drive, house: string, have?: { id: string; move: boolean }): Promise<string> {
  const main = (await drive.byRole('main'))[0]?.id ?? (await drive.folder('EngaVeedu', 'main'));
  const taken = new Set((await drive.inFolder(main)).filter((f) => f.id !== have?.id).map((f) => f.name));
  let name = house;
  for (let n = 2; taken.has(name); n++) name = `${house} (${n})`;
  if (!have) return drive.folder(name, 'folder', main);
  // Only tidying up: when Drive refuses it, the folder stays where it is and the backup goes on.
  try {
    await (have.move ? drive.move(have.id, name, main) : drive.rename(have.id, name));
  } catch (e) {
    if (!(e instanceof DriveError && ['other', 'permission', 'missing'].includes(e.problem))) throw e;
  }
  return have.id;
}
/**
 * Saves everything to Drive. Photos go first and the data file after them, so the data in Drive never names a photo that is not there.
 * Throws OtherBackup, before changing anything, when someone else's newer copy would be overwritten.
 */
export async function backup(
  drive: Drive,
  o: {
    data: AppData;
    link: Link | null;
    photos: PhotoFiles;
    excel: () => Uint8Array;
    remember: (l: Link) => Promise<void>;
    progress?: (done: number, of: number) => void;
    now: string;
  },
): Promise<Link> {
  const { data, photos } = o;
  const hash = hashOf(data);
  const house = houseName(data);
  const known = o.link && (await drive.get(o.link.folder)) ? o.link : null;
  const link: Link = known
    ? { ...known }
    : { folder: await houseFolder(drive, house), hash: '', sending: '', at: '', excel: '', name: house };
  if (!known) await o.remember(link);
  const files = known ? await drive.inFolder(link.folder) : [];
  const old = role(files, 'data');
  const theirs = old?.appProperties?.hash;
  if (old && theirs !== link.hash && theirs !== link.sending) throw new OtherBackup(toFound(link.folder, old));
  if (link.name !== house) {
    await houseFolder(drive, house, { id: link.folder, move: link.name === undefined });
    link.name = house;
    await o.remember(link);
  }
  const album = role(files, 'photos')?.id ?? (await drive.folder('Photos', 'photos', link.folder));
  const there = new Set((await drive.inFolder(album)).map((f) => f.name));
  const todo = photosOf(data).filter((n) => !there.has(n) && photos.has(n));
  for (let i = 0; i < todo.length; i++) {
    o.progress?.(i, todo.length);
    const n = todo[i];
    await drive.put({
      parent: album,
      name: n,
      type: /\.png$/i.test(n) ? 'image/png' : /\.webp$/i.test(n) ? 'image/webp' : 'image/jpeg',
      props: { ev: 'photo' },
      bytes: await photos.read(n),
    });
  }
  link.sending = hash;
  await o.remember(link);
  const bytes = new TextEncoder().encode(JSON.stringify({ app: 'engaveedu', version: 1, savedAt: o.now, data }));
  await drive.put({
    id: old?.id,
    parent: link.folder,
    name: DATA,
    type: 'application/json',
    props: { ev: 'data', hash, house: short(house), entries: String(data.entries.length) },
    bytes,
  });
  const saved: Link = { folder: link.folder, hash, sending: '', at: o.now, excel: '', name: house };
  await o.remember(saved);
  // Last, because it is only a readable copy: the backup above is already complete without it.
  await drive.put({
    id: role(files, 'excel')?.id,
    parent: link.folder,
    name: `${house}.xlsx`,
    type: XLSX,
    props: { ev: 'excel' },
    bytes: new Uint8Array(o.excel()),
  });
  const all: Link = { ...saved, excel: hash };
  await o.remember(all);
  return all;
}
/** Puts a separate Excel with its own date in "Excel copies". Backups never change or replace it. Returns its name. */
export async function saveCopy(
  drive: Drive,
  folder: string,
  house: string,
  stamp: string,
  excel: Uint8Array<ArrayBuffer>,
): Promise<string> {
  const parent =
    role(await drive.inFolder(folder), 'copies')?.id ?? (await drive.folder('Excel copies', 'copies', folder));
  const name = `${house.trim() || 'My house'} ${stamp}.xlsx`;
  await drive.put({ parent, name, type: XLSX, props: { ev: 'copy' }, bytes: excel });
  return name;
}
export class BadBackup extends Error {}
/** Reads and checks the data of a backup. The phone's own data is not touched. */
export async function readBackup(drive: Drive, f: Found): Promise<AppData> {
  let x: { app?: string; version?: number; data?: AppData };
  try {
    x = JSON.parse(new TextDecoder().decode(await drive.read(f.dataId)));
  } catch (e) {
    if (e instanceof SyntaxError) throw new BadBackup('This backup file is damaged.');
    throw e;
  }
  const d = x.data;
  if (
    x.app !== 'engaveedu' ||
    !d ||
    !Array.isArray(d.entries) ||
    !Array.isArray(d.people) ||
    !Array.isArray(d.posts) ||
    !Array.isArray(d.categories) ||
    typeof d.house?.name !== 'string'
  )
    throw new BadBackup('This backup file is damaged.');
  if ((x.version ?? 0) > 1)
    throw new BadBackup('This backup was made by a newer EngaVeedu. Update the app, then try again.');
  return d;
}
/** Brings back photos that the data names but this phone does not have. Safe to stop and run again. Returns how many are still missing. */
export async function fetchPhotos(
  drive: Drive,
  folder: string,
  data: AppData,
  photos: PhotoFiles,
  progress?: (done: number, of: number) => void,
): Promise<number> {
  const need = photosOf(data).filter((n) => !photos.has(n));
  if (!need.length) return 0;
  const album = role(await drive.inFolder(folder), 'photos');
  const at = new Map(album ? (await drive.inFolder(album.id)).map((f) => [f.name, f.id]) : []);
  let got = 0;
  for (const n of need) {
    progress?.(got, need.length);
    const id = at.get(n);
    if (!id) continue;
    await photos.write(n, await drive.read(id));
    got++;
  }
  return need.length - got;
}
