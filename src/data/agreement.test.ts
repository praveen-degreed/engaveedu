import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addStep,
  agreementText,
  basePrice,
  isPartFinished,
  partInfo,
  priceProblem,
  progressOf,
  stepAmounts,
  stepsProblem,
  unpaidWork,
  usualSteps,
  workNames,
  worthOf,
} from './agreement';
import { buildStatement, totals } from '../reports/statement';
import { firstForm } from '../screens/add-entry/form';
import { photosOf } from './allPhotos';
import { balance, ledger } from './ledger';
import { overpayOf } from './overpay';
import type { AgreedPart, Agreement, AppData, Entry, EntryKind, PayStep, Person } from './types';

let n = 0;
const id = () => `x${++n}`;
const step = (name: string, percent: number, doneOn = '', kind: PayStep['kind'] = 'work'): PayStep => ({
  id: id(),
  name,
  percent,
  kind,
  doneOn,
  photos: [],
});
const part = (name: string, count: number | null, rate: number, x: Partial<AgreedPart> = {}): AgreedPart => ({
  id: id(),
  name,
  unit: 'item',
  count,
  rate,
  finished: [],
  ...x,
});
const agree = (x: Partial<Agreement>): Agreement => ({
  pricing: 'stages',
  rate: 0,
  amount: 0,
  parts: [],
  steps: [],
  extras: [],
  quote: [],
  note: '',
  from: '',
  only: [],
  madeOn: '2026-08-01',
  ...x,
});
const who = (agreement?: Agreement, x: Partial<Person> = {}): Person => ({
  id: 'p',
  name: 'Ravi',
  kind: 'work',
  trade: '',
  phone: '',
  deal: null,
  createdAt: '',
  agreement,
  ...x,
});
const entry = (kind: EntryKind, date: string, amount: number): Entry => ({
  id: id(),
  kind,
  date,
  amount,
  category: 'Labour',
  description: '',
  method: '',
  personId: 'p',
  note: '',
  photos: [],
  createdAt: `${date}T10:00:00Z`,
  updatedAt: '',
});
const app = (p: Person, entries: Entry[]): AppData => ({
  house: { name: '', budget: 0, ready: true },
  people: [p],
  entries,
  posts: [],
  categories: [],
});
/** 12,00,000 in stages, half of it finished. */
const contractor = (x: Partial<Agreement> = {}) =>
  agree({
    amount: 1200000,
    steps: [
      step('Advance', 10, '2026-08-01', 'advance'),
      step('Foundation', 20, '2026-08-30'),
      step('Walls', 25, '2026-10-30'),
      step('Roof', 25),
      step('Plastering', 15),
      step('Handover', 5, '', 'last'),
    ],
    ...x,
  });

test('sizes and one rate make the price', () => {
  const a = agree({
    pricing: 'size',
    rate: 40,
    parts: [
      part('Hall', 1, 0, { unit: 'sqft', size: 240, sides: [20, 12] }),
      part('Bedrooms', 2, 0, { unit: 'sqft', size: 120, sides: [12, 10] }),
      part('Kitchen', 1, 0, { unit: 'sqft', size: 80 }),
    ],
  });
  assert.equal(basePrice(a), 22400);
  assert.deepEqual(
    a.parts.map((p) => partInfo(a, p)),
    ['20 × 12 ft · 240 sq ft', '12 × 10 ft · 2 pieces · 240 sq ft', '80 sq ft'],
  );
});

test('steps are whole rupees and always add up to the price', () => {
  for (const amount of [22401, 99999.5, 1, 1234567]) {
    const a = agree({ amount, steps: [step('a', 33), step('b', 33), step('c', 34)] });
    const got = stepAmounts(a);
    assert.equal(Math.round(got.reduce((x, y) => x + y, 0) * 100) / 100, amount);
  }
});

test('only finished work is owed, and the rest is still seen', () => {
  const b = balance([entry('payment', '2026-09-01', 600000)], who(contractor()));
  assert.equal(b.agreed, 1200000);
  assert.equal(b.finished, 660000);
  assert.equal(b.due, 60000);
  assert.equal(b.left, 600000);
  assert.equal(b.early, 0);
});

test('paying before the work is finished is early, not a negative debt', () => {
  const b = balance([entry('payment', '2026-09-01', 800000)], who(contractor()));
  assert.equal(b.due, 0);
  assert.equal(b.early, 140000);
  assert.equal(b.left, 400000);
});

test('extra work counts only after both agree, and is owed when it is finished', () => {
  const extra = (agreedOn: string, doneOn: string) => ({
    ...{ id: id(), name: 'Gate', price: 18000, askedOn: '2026-12-01', photos: [] },
    agreedOn,
    doneOn,
  });
  const with_ = (x: ReturnType<typeof extra>) => worthOf(contractor({ extras: [x] }));
  assert.deepEqual(with_(extra('', '')), { agreed: 1200000, extra: 0, finished: 660000 });
  assert.deepEqual(with_(extra('', '2026-12-05')), { agreed: 1200000, extra: 0, finished: 660000 });
  assert.deepEqual(with_(extra('2026-12-02', '')), { agreed: 1218000, extra: 18000, finished: 660000 });
  assert.deepEqual(with_(extra('2026-12-02', '2026-12-05')), { agreed: 1218000, extra: 18000, finished: 678000 });
});

test('items are paid one by one, and a drain only after it is measured', () => {
  const baths = part('Bathrooms', 3, 15000);
  const drain = part('Drain digging', null, 170, { unit: 'foot' });
  const a = agree({ pricing: 'items', parts: [part('Kitchen', 1, 6000, { finished: ['2026-12-01'] }), baths, drain] });
  assert.equal(basePrice(a), 51000);
  assert.equal(worthOf(a).finished, 6000);
  baths.finished = ['2026-12-02', '2026-12-03'];
  assert.equal(worthOf(a).finished, 36000);
  assert.equal(isPartFinished(baths), false);
  drain.finished = ['2026-12-04'];
  assert.equal(worthOf(a).finished, 36000, 'nothing is owed for a length nobody measured');
  drain.count = 100;
  assert.equal(basePrice(a), 68000);
  assert.equal(worthOf(a).finished, 53000);
  assert.deepEqual(progressOf(a), { done: 2, of: 3, now: 'Bathrooms' });
  assert.equal(workNames(unpaidWork(a, 21000)), 'Bathrooms, Drain digging');
  assert.equal(workNames(unpaidWork(a, 36000)), 'Drain digging');
  assert.deepEqual(unpaidWork(a, 53000), []);
});

test('fewer pieces than were finished never owes more than the price', () => {
  const a = agree({ pricing: 'items', parts: [part('Doors', 2, 5000, { finished: ['1', '2', '3'] })] });
  assert.equal(worthOf(a).finished, 10000);
});

test('a later start keeps old payments out, and an unpaid old bill in', () => {
  const p = who(contractor({ from: '2026-08-01' }));
  const old = [entry('payment', '2026-01-01', 500000), entry('bill', '2026-07-01', 7000)];
  assert.equal(balance(old, p).due, 667000);
  assert.equal(balance([...old, entry('payment', '2026-08-02', 667000)], p).due, 0);
});

test('a bill and a return from the same person still count', () => {
  const b = balance([entry('bill', '2026-09-01', 5000), entry('return', '2026-09-02', 1000)], who(contractor()));
  assert.equal(b.due, 664000);
  assert.equal(b.left, 1204000);
});

test('a statement of an earlier month counts only what was finished by then', () => {
  assert.equal(balance([], who(contractor()), '2026-08-31').due, 360000);
});

test('people without an agreement are owed what they were before', () => {
  const deal = { basis: 'fixed' as const, units: 1, rate: 1000, agreed: 1000 };
  assert.equal(balance([entry('payment', '2026-01-01', 400)], who(undefined, { deal })).due, 600);
  assert.equal(balance([entry('payment', '2026-01-01', 400)], who()).due, 0);
});

test('the warning says how much is too early, and what can be paid now', () => {
  const d = app(who(contractor()), [entry('payment', '2026-09-01', 600000)]);
  const pay = (amount: number, x = {}) =>
    overpayOf(d, { personId: 'p', amount, date: '2026-12-01', category: 'Labour', ...x });
  assert.equal(pay(60000), null);
  assert.deepEqual(pay(150000), {
    title: '₹90,000 more than the finished work',
    text: 'Finished work is ₹6,60,000. With this you will have paid ₹7,50,000. "Roof" is not finished yet.',
    now: 60000,
  });
  assert.match(pay(700000)!.title, /^₹1,00,000 more than the full price$/);
  assert.equal(pay(650000, { entryId: d.entries[0].id }), null, 'the old amount of a changed payment does not count');
  assert.equal(overpayOf(d, { personId: null, amount: 1e6, date: '2026-12-01', category: 'Labour' }), null);
});

test('someone already paid early is warned about the new money only', () => {
  const d = app(who(contractor()), [entry('payment', '2026-09-01', 800000)]);
  const w = overpayOf(d, { personId: 'p', amount: 1000, date: '2026-12-01', category: 'Labour' })!;
  assert.equal(w.title, '₹1,000 more than the finished work');
  assert.equal(w.now, 0);
});

test('an agreement cannot be saved half filled', () => {
  assert.match(priceProblem(agree({})), /amount/);
  assert.match(priceProblem(agree({ pricing: 'size', rate: 40 })), /room/);
  assert.match(priceProblem(agree({ pricing: 'items' })), /item/);
  assert.match(stepsProblem(agree({ steps: [step('a', 95)] })), /95%/);
  assert.equal(stepsProblem(agree({ steps: [step('a', 33.3), step('b', 33.3), step('c', 33.4)] })), '');
  for (const p of [who(), who(undefined, { trade: 'main' }), who(undefined, { kind: 'material' })])
    assert.equal(stepsProblem(agree({ steps: usualSteps(p, 'stages', id) })), '');
});

test('the message names every step, and leaves out extra work not agreed yet', () => {
  const extras = [{ id: 'e', name: 'Gate', price: 18000, askedOn: '', agreedOn: '', doneOn: '', photos: [] }];
  const t = agreementText(who(), contractor({ extras, note: 'Core cutting' }));
  assert.match(t, /Roof, 25%: ₹3,00,000/);
  assert.match(t, /Not in the price: Core cutting/);
  assert.doesNotMatch(t, /Gate/);
});

test('photos of an agreement are backed up with the rest', () => {
  const s = { ...step('Roof', 100), photos: ['roof.jpg'] };
  const extras = [{ id: 'e', name: '', price: 1, askedOn: '', agreedOn: '', doneOn: '', photos: ['chat.jpg'] }];
  assert.deepEqual(photosOf(app(who(agree({ quote: ['quote.jpg'], steps: [s], extras })), [])), [
    'quote.jpg',
    'roof.jpg',
    'chat.jpg',
  ]);
});

test('the person total shows what is finished and left', () => {
  const p = who(contractor());
  const l = ledger(app(p, [entry('payment', '2026-09-01', 600000)]), p);
  assert.deepEqual([l.paid, l.billed, l.finished, l.due, l.left], [600000, 1200000, 660000, 60000, 600000]);
});

test('a statement shows the finished work, what to pay now and what is left', () => {
  const p = who(contractor());
  const s = buildStatement(app(p, [entry('payment', '2026-08-02', 100000)]), p, {
    from: '2026-08-01',
    to: '2026-08-31',
    money: true,
    notes: false,
  });
  const line = (label: string) => totals(s, true).find((x) => x.label === label)?.value;
  assert.equal(line('Agreed price'), '₹12,00,000');
  assert.equal(line('Work finished'), '₹3,60,000');
  assert.equal(line('To pay now on 31 Aug'), '₹2,60,000');
  assert.equal(line('Left in total'), '₹11,00,000');
});

test('Pay fills in what is owed and the step it is for', () => {
  const p = who(contractor());
  const f = firstForm(app(p, [entry('payment', '2026-09-01', 600000)]), undefined, false, {
    personId: 'p',
    settle: true,
  });
  assert.deepEqual([f.kind, f.amount, f.description], ['payment', '60000', 'Walls']);
});

test('tea paid to the contractor does not count for the house, and a bill for something else is still owed', () => {
  const p = who(contractor({ only: ['Labour'] }));
  const tea = { ...entry('payment', '2026-09-02', 1800), category: 'Refreshments' };
  const sand = { ...entry('bill', '2026-09-03', 9000), category: 'Sand' };
  const labour = entry('payment', '2026-09-01', 600000);
  assert.equal(balance([labour, tea], p).due, 60000);
  assert.equal(balance([labour, tea, sand], p).due, 69000);
  const d = app(p, [labour]);
  assert.equal(overpayOf(d, { personId: 'p', amount: 1e6, date: '2026-12-01', category: 'Refreshments' }), null);
});

test('a new step goes before the part held back until the end', () => {
  const { steps } = contractor();
  assert.deepEqual(
    addStep(steps, step('Painting', 5)).map((s) => s.name),
    ['Advance', 'Foundation', 'Walls', 'Roof', 'Plastering', 'Painting', 'Handover'],
  );
});

test('a payment names every finished work it covers, extra work too', () => {
  const extra = { id: 'g', name: 'Bigger gate', price: 18000, askedOn: '2026-09-01', photos: [] };
  const a = contractor({ extras: [{ ...extra, agreedOn: '2026-12-05', doneOn: '2026-12-04' }] });
  const names = (paid: number) => workNames(unpaidWork(a, paid));
  assert.equal(names(600000), 'Walls, Bigger gate');
  assert.equal(names(660000), 'Bigger gate');
  assert.equal(names(678000), '');
  const asked = contractor({ extras: [{ ...extra, agreedOn: '', doneOn: '' }] });
  assert.equal(workNames(unpaidWork(asked, 660000)), '', 'work not agreed is never owed');
});
