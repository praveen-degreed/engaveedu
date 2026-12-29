import assert from 'node:assert/strict';
import { test } from 'node:test';
import { byMonth, ledger, totalDue, totalSpent } from './ledger';
import type { AppData, Entry, EntryKind, Person } from './types';
let n = 0;
const e = (kind: EntryKind, date: string, amount: number, category = 'Steel'): Entry => ({
  id: String(++n),
  kind,
  date,
  amount,
  category,
  description: '',
  method: '',
  personId: 'p',
  note: '',
  photos: [],
  createdAt: `2026-12-28T00:00:${String(n).padStart(2, '0')}Z`,
  updatedAt: '',
});
const p: Person = { id: 'p', name: 'P', kind: 'material', trade: '', phone: '', deal: null, createdAt: '' };
const app = (entries: Entry[], person = p): AppData => ({
  house: { name: '', budget: 0, ready: true },
  people: [person],
  entries,
  posts: [],
  categories: [],
});
const due = (entries: Entry[], person = p) => ledger(app(entries, person), person).due;
test('payments without any bill owe nothing', () => assert.equal(due([e('payment', '2026-05-01', 500)]), 0));
test('old payments do not cancel a new bill', () =>
  assert.equal(due([e('payment', '2026-05-01', 821680), e('bill', '2026-12-28', 16250)]), 16250));
test('payments after the bill lower it, on the same day too, and never below zero', () => {
  const old = e('payment', '2026-12-28', 999);
  const bill = e('bill', '2026-12-28', 16250);
  const part = e('payment', '2026-12-28', 6250);
  assert.equal(due([part, bill, old]), 10000);
  assert.equal(due([part, bill, old, e('payment', '2026-12-29', 50000)]), 0);
});
test('returns lower what is owed', () =>
  assert.equal(due([e('bill', '2026-12-01', 1000), e('return', '2026-12-02', 300)]), 700));
test('with an agreed price every payment counts, and extra bills add up', () => {
  const w: Person = { ...p, kind: 'work', deal: { basis: 'fixed', units: 1, rate: 1000, agreed: 1000 } };
  assert.equal(due([e('payment', '2026-01-01', 400), e('bill', '2026-02-01', 200)], w), 800);
});
test('bills are not spending, and months without spending are kept', () => {
  const d = app([e('payment', '2026-11-30', 10, 'Labour'), e('bill', '2026-12-01', 99), e('payment', '2027-01-02', 5)]);
  assert.equal(totalSpent(d), 15);
  assert.equal(totalDue(d), 94);
  assert.deepEqual(byMonth(d.entries), [
    { month: '2026-11', labour: 10, other: 0 },
    { month: '2026-12', labour: 0, other: 0 },
    { month: '2027-01', labour: 0, other: 5 },
  ]);
});
