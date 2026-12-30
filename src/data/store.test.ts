import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { disk, installFakeSqlite } from '../../tools/fake-sqlite';
import type * as Store from './store';
import type { NewEntry, NewPerson } from './types';

installFakeSqlite();
// eslint-disable-next-line @typescript-eslint/no-require-imports -- it must load after the line above
const store = require('./store') as typeof Store;

const payment = (ch: Partial<NewEntry> = {}): NewEntry => ({
  kind: 'payment',
  date: '2026-12-28',
  description: 'Cement',
  category: 'Cement',
  amount: 500,
  method: 'Cash',
  personId: null,
  note: '',
  photos: [],
  ...ch,
});
const mason: NewPerson = { name: 'Mason', kind: 'work', trade: 'mason', phone: '', deal: null };
/** Reads the phone again, as after closing the app. What is only on the screen would be lost here. */
const reopen = async () => {
  await store.loadStore();
  return store.getData();
};

beforeEach(async () => {
  disk.full = false;
  await store.loadStore();
  // Every test gets a new, empty house.
  await store.switchHouse((await store.addHouse(store.EMPTY)).id);
});

test('a new entry is still there after closing the app', async () => {
  const saved = await store.addEntry(payment());
  assert.deepEqual((await reopen()).entries, [saved]);
});

test('entries are kept newest first, also when saved in another order', async () => {
  for (const date of ['2026-12-02', '2026-12-28', '2026-11-15']) await store.addEntry(payment({ date }));
  const dates = ['2026-12-28', '2026-12-02', '2026-11-15'];
  assert.deepEqual(
    store.getData().entries.map((e) => e.date),
    dates,
  );
  assert.deepEqual(
    (await reopen()).entries.map((e) => e.date),
    dates,
  );
});

test('a changed entry keeps its id and remembers what it was', async () => {
  const { id } = await store.addEntry(payment());
  await store.updateEntry(id, { amount: 750 });
  const [e] = (await reopen()).entries;
  assert.equal(e.id, id);
  assert.equal(e.amount, 750);
  assert.deepEqual(e.history?.[0].what, [{ field: 'Amount', from: '₹500', to: '₹750' }]);
});

test('a deleted entry is gone and the others stay', async () => {
  const a = await store.addEntry(payment());
  const b = await store.addEntry(payment({ amount: 900 }));
  await store.deleteEntry(a.id);
  assert.deepEqual((await reopen()).entries, [b]);
});

test('when the phone is full, nothing is shown as saved', async () => {
  const old = await store.addEntry(payment());
  disk.full = true;
  await assert.rejects(store.addEntry(payment({ amount: 900 })));
  await assert.rejects(store.updateEntry(old.id, { amount: 1 }));
  await assert.rejects(store.deleteEntry(old.id));
  assert.deepEqual(store.getData().entries, [old]);
  disk.full = false;
  assert.deepEqual((await reopen()).entries, [old]);
});

test('a save that fails does not block the next one', async () => {
  disk.full = true;
  await assert.rejects(store.addEntry(payment()));
  disk.full = false;
  await store.addEntry(payment({ amount: 900 }));
  assert.deepEqual(
    (await reopen()).entries.map((e) => e.amount),
    [900],
  );
});

test('a person with entries cannot be deleted', async () => {
  const p = await store.addPerson(mason);
  const e = await store.addEntry(payment({ personId: p.id }));
  assert.equal(await store.deletePerson(p.id), false);
  assert.equal((await reopen()).people.length, 1);
  await store.deleteEntry(e.id);
  assert.equal(await store.deletePerson(p.id), true);
  assert.equal((await reopen()).people.length, 0);
});

test('a renamed category is renamed in its entries too', async () => {
  await store.addEntry(payment());
  await store.addEntry(payment({ category: 'Steel' }));
  await store.renameCategory('Cement', 'White cement');
  const d = await reopen();
  assert.deepEqual(d.entries.map((e) => e.category).sort(), ['Steel', 'White cement']);
  assert.ok(d.categories.some((c) => c.name === 'White cement') && !d.categories.some((c) => c.name === 'Cement'));
});

test('an Excel import adds all of its rows or none', async () => {
  const old = await store.addEntry(payment());
  const row = { ...old, id: 'x1', amount: 100 };
  // A row that cannot be written, after one that can.
  const bad = { ...old, id: undefined as unknown as string };
  await assert.rejects(store.importAll({ people: [], entries: [row, bad], posts: [], categories: [] }));
  assert.deepEqual((await reopen()).entries, [old]);
  await store.importAll({ people: [], entries: [row], posts: [], categories: [] });
  assert.equal((await reopen()).entries.length, 2);
});

test('two houses never mix', async () => {
  const first = store.getHouses().current;
  const a = await store.addEntry(payment());
  const other = await store.addHouse({ ...store.EMPTY, house: { name: 'Other', budget: 0, ready: true } });
  await store.switchHouse(other.id);
  assert.deepEqual(store.getData().entries, []);
  await store.addEntry(payment({ amount: 1 }));
  await store.switchHouse(first);
  assert.deepEqual(store.getData().entries, [a]);
});

test('deleting a house leaves the others as they were', async () => {
  const keep = store.getHouses().current;
  const a = await store.addEntry(payment());
  const other = await store.addHouse(store.EMPTY);
  await store.switchHouse(other.id);
  await store.removeHouse(other.id);
  await store.sweepHouses(() => {});
  await store.switchHouse(keep);
  assert.deepEqual((await reopen()).entries, [a]);
  assert.ok(!store.getHouses().list.some((h) => h.id === other.id));
});

test('a backup cannot replace a house that is in use', async () => {
  const a = await store.addEntry(payment());
  await assert.rejects(store.fillEmptyHouse(store.EMPTY), /in use/);
  assert.deepEqual((await reopen()).entries, [a]);
});

test('a name from a payment app is remembered for one person only', async () => {
  const add = (name: string) => store.addPerson({ name, kind: 'work', trade: '', phone: '', deal: null });
  const [a, b] = [await add('Selvam'), await add('Ravi')];
  await store.rememberPayee(a.id, 'SELVAM K');
  await store.rememberPayee(b.id, 'SELVAMK');
  await store.rememberPayee(b.id, 'SELVAM K');
  const names = (await reopen()).people.filter((p) => p.id === a.id || p.id === b.id).map((p) => p.payNames);
  assert.deepEqual(names, [[], ['SELVAM K']]);
});

test('the UPI number stays when a payment is changed', async () => {
  const e = await store.addEntry(payment({ upiRef: '636512345678' }));
  await store.updateEntry(e.id, payment({ amount: 900 }));
  const saved = (await reopen()).entries.find((x) => x.id === e.id);
  assert.deepEqual([saved?.amount, saved?.upiRef], [900, '636512345678']);
});
