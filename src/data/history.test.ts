import assert from 'node:assert/strict';
import { test } from 'node:test';
import { edited } from './history';
import type { Entry, Person } from './types';
const people = [
  { id: 'a', name: 'Ravi' },
  { id: 'b', name: 'Senthil' },
] as Person[];
const e: Entry = {
  id: '1',
  kind: 'payment',
  date: '2026-12-01',
  description: 'Work',
  category: 'Labour',
  amount: 20000,
  method: 'Cash',
  personId: 'a',
  note: '',
  photos: ['x.jpg'],
  createdAt: 't0',
  updatedAt: 't0',
};
test('an edit records only what changed, in readable words', () => {
  const n = edited(
    e,
    { amount: 25000, personId: 'b', method: '', date: '2026-12-02', description: 'Work' },
    people,
    't1',
  );
  assert.deepEqual(n.history, [
    {
      at: 't1',
      what: [
        { field: 'Amount', from: '₹20,000', to: '₹25,000' },
        { field: 'Date', from: '1 Dec 2026', to: '2 Dec 2026' },
        { field: 'Person', from: 'Ravi', to: 'Senthil' },
        { field: 'Method', from: 'Cash', to: 'Not given' },
      ],
    },
  ]);
  assert.equal(n.amount, 25000);
  assert.equal(n.updatedAt, 't1');
  assert.equal(e.history, undefined);
});
test('later edits go on top and old ones stay', () => {
  const n = edited(edited(e, { amount: 1 }, people, 't1'), { note: 'late' }, people, 't2');
  assert.deepEqual(
    n.history!.map((h) => [h.at, h.what[0].field]),
    [
      ['t2', 'Note'],
      ['t1', 'Amount'],
    ],
  );
});
test('saving without a change adds nothing', () => {
  assert.equal(edited(e, { amount: 20000, photos: ['x.jpg'] }, people, 't1').history, undefined);
});
test('photos: added, removed or replaced', () => {
  const to = (photos: string[]) => edited(e, { photos }, people, 't').history![0].what[0];
  assert.deepEqual(to(['x.jpg', 'y.jpg']), { field: 'Photos', from: '1 photo', to: '2 photos' });
  assert.equal(to([]).to, 'None');
  assert.equal(to(['z.jpg']).to, 'Replaced or moved');
});
