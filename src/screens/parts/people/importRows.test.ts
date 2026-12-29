import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AppData, Entry, Person } from '../../../data/types';
import type { ImportResult } from '../../../excel/api';
import { buildImport, readWorkbook, writeWorkbook } from '../../../excel';
import { findSame, rowsToLoad } from './importRows';
import { readNumber, sameName } from './people';

const person = (id: string, name: string): Person => ({
  id,
  name,
  kind: 'work',
  trade: '',
  phone: '',
  deal: null,
  createdAt: '',
});
const entry = (id: string, personId: string, x: Partial<Entry> = {}): Entry => ({
  id,
  kind: 'payment',
  date: '2026-12-21',
  description: 'Window work',
  category: 'Woodwork',
  amount: 70000,
  method: 'GPay',
  personId,
  note: '',
  photos: [],
  createdAt: '',
  updatedAt: '',
  ...x,
});
const app: AppData = {
  house: { name: '', budget: 0, ready: true },
  people: [person('a', 'Mani Paint')],
  entries: [entry('old', 'a')],
  posts: [],
  categories: [],
};
const file = (people: Person[], entries: Entry[]): ImportResult => ({
  people,
  entries,
  posts: [],
  categories: [],
  problems: [],
  total: 0,
});

test('one saved entry hides only one of two equal rows', () => {
  const r = file(
    [],
    [entry('1', 'a'), entry('2', 'a', { description: ' window  WORK ' }), entry('3', 'a', { amount: 1 })],
  );
  assert.deepEqual([...findSame(r, app)], ['1']);
});
test('people are compared by name, and nobody is added for skipped rows only', () => {
  const r = file([person('n', 'mani paint'), person('m', 'Senthil')], [entry('1', 'n'), entry('2', 'm')]);
  const same = findSame(r, app);
  assert.deepEqual([...same], ['1']);
  assert.deepEqual(
    rowsToLoad(r, app, same).people.map((p) => p.id),
    ['m'],
  );
  assert.equal(rowsToLoad(r, app, new Set()).people.length, 2);
});
test('numbers and names as people type them', () => {
  assert.deepEqual(['1,20,000', '₹ 40.5', '', 'abc', '1.2.3'].map(readNumber), [120000, 40.5, 0, null, null]);
  assert.ok(sameName(' Mani  Paint', 'mani paint'));
});
test('loading our own saved Excel again finds every row', () => {
  const d: AppData = {
    ...app,
    entries: [
      entry('1', 'a'),
      entry('2', 'a'),
      entry('3', 'a', { kind: 'bill', amount: 12.5 }),
      entry('4', '', { personId: null, description: '' }),
    ],
  };
  const bytes = writeWorkbook(d);
  const sheet = readWorkbook(bytes)[0];
  const r = buildImport(bytes, sheet.name, sheet.mapping, d);
  assert.equal(r.entries.length, 4);
  assert.equal(findSame(r, d).size, 4);
  assert.equal(rowsToLoad(r, d, findSame(r, d)).entries.length, 0);
});
