import assert from 'node:assert/strict';
import { test } from 'node:test';
import { edited } from './history';
import { payAgain, payNext } from './next';
import { stagesByDate, stageTotals, startStage, suggestStages } from './stages';
import type { AppData, Entry, Person, Post } from './types';
let n = 0;
const id = () => `s${++n}`;
const entry = (x: Partial<Entry>): Entry => ({
  id: id(),
  kind: 'payment',
  date: '2026-11-10',
  description: 'Work',
  category: 'Labour',
  amount: 100,
  method: 'Cash',
  personId: null,
  note: '',
  photos: [],
  createdAt: '',
  updatedAt: '',
  ...x,
});
const post = (title: string, date: string, x: Partial<Post> = {}): Post => ({
  id: id(),
  title,
  date,
  note: '',
  photos: [],
  isStage: true,
  createdAt: '',
  ...x,
});
const stages = [
  { id: 'a', name: 'Foundation', from: '' },
  { id: 'b', name: 'Walls', from: '2026-10-05' },
  { id: 'c', name: 'Roof', from: '2026-12-07' },
];
const make = (x: Partial<AppData>): AppData => ({
  house: { name: 'H', budget: 0, ready: true, stages, stage: 'b' },
  people: [],
  entries: [],
  posts: [],
  categories: [],
  ...x,
});

test('stages start from what the person noted, with those dates', () => {
  const r = suggestStages(
    [
      post('Roof shuttering started', '2026-12-07'),
      post('First Floor Started', '2026-10-05'),
      post('Rain today', '2026-10-09', { isStage: false }),
    ],
    id,
  );
  assert.deepEqual(
    r.stages.map((s) => [s.name, s.from]),
    [
      ['Foundation', ''],
      ['First Floor', '2026-10-05'],
      ['Roof shuttering', '2026-12-07'],
      ['Plastering', ''],
      ['Tiles', ''],
      ['Painting', ''],
      ['Finishing', ''],
    ],
  );
  assert.equal(r.stages.find((s) => s.id === r.stage)!.name, 'Roof shuttering');
});
test('without notes the usual stages are offered, and the current one is not guessed', () => {
  const r = suggestStages([], id);
  assert.equal(r.stages.length, 7);
  assert.equal(r.stage, '');
});
test('stage totals add up to the total spent, and bills wait until paid', () => {
  const t = stageTotals(
    make({
      entries: [
        entry({ stageId: 'a', amount: 10 }),
        entry({ stageId: 'b', amount: 20 }),
        entry({ stageId: 'b', kind: 'bill', amount: 99 }),
        entry({ stageId: 'removed', amount: 5 }),
        entry({ amount: 7 }),
      ],
      posts: [post('x', '2026-11-01', { stageId: 'b', photos: ['p.jpg'] })],
    }),
  );
  assert.deepEqual(
    t.list.map((x) => [x.state, x.spent, x.count, x.photos.length]),
    [
      ['done', 10, 1, 0],
      ['now', 20, 1, 1],
      ['later', 0, 0, 0],
    ],
  );
  assert.deepEqual(t.none, { spent: 12, count: 2 });
});
test('no current stage: nothing is shown as done', () => {
  const d = make({});
  d.house.stage = undefined;
  assert.deepEqual(
    stageTotals(d).list.map((x) => x.state),
    ['later', 'later', 'later'],
  );
});
test('filling by date leaves earlier payments and chosen stages alone', () => {
  const e = [
    entry({ id: '1', date: '2026-09-01' }),
    entry({ id: '2', date: '2026-10-05' }),
    entry({ id: '3', date: '2026-12-20' }),
    entry({ id: '4', date: '2026-12-20', stageId: 'a' }),
  ];
  assert.deepEqual(
    [...stagesByDate(make({}).house, e)],
    [
      ['2', 'b'],
      ['3', 'c'],
    ],
  );
});
test('starting a stage keeps an earlier start date', () => {
  assert.deepEqual(
    startStage(stages, 'b', '2027-01-01').map((s) => s.from),
    ['', '2026-10-05', '2026-12-07'],
  );
  assert.equal(startStage(stages, 'a', '2027-01-01')[0].from, '2027-01-01');
});
test('setting a first stage is not an edit, changing it is', () => {
  const x = edited(entry({}), { stageId: 'a' }, [], 't', stages);
  assert.equal(x.history, undefined);
  assert.deepEqual(edited(x, { stageId: 'c' }, [], 't2', stages).history![0].what, [
    { field: 'Stage', from: 'Foundation', to: 'Roof' },
  ]);
  assert.equal(edited(x, { stageId: null }, [], 't2', stages).history![0].what[0].to, 'No stage');
});
const person = (pid: string, name: string, agreed = 0): Person => ({
  id: pid,
  name,
  kind: 'work',
  trade: '',
  phone: '',
  createdAt: '',
  deal: agreed ? { basis: 'fixed', units: 0, rate: 0, agreed } : null,
});
test('pay next: oldest bill first, then agreed prices, and paid people are gone', () => {
  const d = make({
    people: [person('1', 'Deal', 500), person('2', 'New'), person('3', 'Old'), person('4', 'Paid')],
    entries: [
      entry({ personId: '2', kind: 'bill', date: '2026-12-10', amount: 50 }),
      entry({ personId: '3', kind: 'bill', date: '2026-12-01', amount: 40 }),
      entry({ personId: '4', kind: 'bill', date: '2026-12-01', amount: 30 }),
      entry({ personId: '4', date: '2026-12-02', amount: 30 }),
    ],
  });
  assert.deepEqual(
    payNext(d).map((x) => [x.person.name, x.due, x.bill?.amount]),
    [
      ['Old', 40, 40],
      ['New', 50, 50],
      ['Deal', 500, undefined],
    ],
  );
});
test('pay again: most used first, a category when nobody is named', () => {
  const d = make({
    people: [person('1', 'Ravi')],
    entries: [
      entry({ personId: '1', date: '2026-12-01', amount: 5 }),
      entry({ category: 'Refreshments', date: '2026-12-02' }),
      entry({ personId: '1', date: '2026-12-09', amount: 9 }),
      entry({ kind: 'bill', category: 'Steel' }),
    ],
  });
  assert.deepEqual(
    payAgain(d, 4).map((x) => [x.label, x.last.amount]),
    [
      ['Ravi', 9],
      ['Refreshments', 100],
    ],
  );
  assert.equal(payAgain(d, 1).length, 1);
});
