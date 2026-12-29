import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AppData, Entry } from '../../../data/types';
import { buildImport, readWorkbook, writeWorkbook } from '../../../excel';
import { applyFilter, describeFilter, exportTitle, listHtml, pickData, totalsOf, type Filter } from './filter';

const person = (id: string, name: string) => ({
  id,
  name,
  kind: 'work' as const,
  trade: '',
  phone: '',
  deal: null,
  createdAt: '',
});
const e = (id: string, date: string, amount: number, x: Partial<Entry> = {}): Entry => ({
  id,
  kind: 'payment',
  date,
  description: 'Work',
  category: 'Labour',
  amount,
  method: 'GPay',
  personId: 'a',
  note: 'secret',
  photos: [],
  createdAt: id,
  updatedAt: id,
  ...x,
});
const d: AppData = {
  house: { name: 'Marutham', budget: 0, ready: true },
  people: [person('a', 'Ravi'), person('b', 'Senthil')],
  categories: [
    { name: 'Labour', hint: '' },
    { name: 'Steel', hint: '' },
  ],
  posts: [],
  entries: [
    e('5', '2026-12-05', 50, { kind: 'bill' }),
    e('4', '2026-12-04', 40, { category: '', method: '' }),
    e('3', '2026-12-03', 30, { personId: 'b' }),
    e('2', '2026-12-02', 20, { category: 'Steel', description: 'Rods <b>' }),
    e('1', '2026-11-30', 10),
  ],
};
const all: Filter = { from: null, to: null, who: null, cats: [], way: 'all', q: '' };
const ids = (f: Partial<Filter>) =>
  applyFilter(d, { ...all, ...f })
    .map((x) => x.id)
    .join('');

test('each filter works alone and together', () => {
  assert.equal(ids({}), '54321');
  assert.equal(ids({ who: 'a' }), '5421');
  assert.equal(ids({ who: 'a', cats: ['Steel'] }), '2');
  assert.equal(ids({ cats: ['Steel', 'No category'] }), '42');
  assert.equal(ids({ from: '2026-12-02', to: '2026-12-04' }), '432');
  assert.equal(ids({ way: 'GPay' }), '321');
  assert.equal(ids({ way: 'none' }), '4');
  assert.equal(ids({ q: 'rods ravi' }), '2');
});
test('the export has only the chosen entries, says so, and keeps notes private', () => {
  const f = { ...all, who: 'a', cats: ['Labour'] };
  const about = describeFilter(d, f);
  assert.equal(about, 'Paid to Ravi · Category: Labour');
  assert.equal(exportTitle(d, f), 'Marutham Ravi Labour');
  assert.equal(describeFilter(d, all), '');
  const part = pickData(d, applyFilter(d, f), false);
  assert.deepEqual(
    part.people.map((p) => p.name),
    ['Ravi'],
  );
  assert.deepEqual(totalsOf(part.entries), { payment: 10, bill: 50, return: 0 });
  const bytes = writeWorkbook(part, about);
  const sheet = readWorkbook(bytes).find((s) => s.name === 'Transactions')!;
  const back = buildImport(bytes, sheet.name, sheet.mapping, { ...d, entries: [], people: [] });
  assert.deepEqual(back.entries.map((x) => [x.amount, x.kind, x.note]).sort(), [
    [10, 'payment', ''],
    [50, 'bill', ''],
  ]);
  const html = listHtml(part, about, '2026-12-28');
  assert.ok(html.includes('Only: Paid to Ravi') && !html.includes('secret') && !html.includes('Senthil'));
  const full = listHtml(pickData(d, d.entries, true), '', '2026-12-28');
  assert.ok(
    full.includes('secret') && full.includes('Rods &lt;b&gt;') && !full.includes('Only:') && full.includes('For Steel'),
  );
  assert.ok(full.indexOf('30 Nov 2026') < full.indexOf('5 Dec 2026'));
});
