import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { TextLine } from '../../modules/read-text';
import { DEFAULT_CATEGORIES } from '../data/seed';
import type { AppData, Entry, Person } from '../data/types';
import { findInHouses, formFrom, noticeFor } from '../screens/check-payment/check';
import { findPayee, niceName } from './names';
import { readPayment } from './readPayment';
import { READINGS } from './readings.fixture';

const TODAY = '2026-12-29';
const line = (text: string, rest: string | null = null, top = 0, height = 40): TextLine => ({
  text,
  left: 0,
  top,
  height,
  rest,
});
const picture = (name: string) =>
  readPayment(
    READINGS[name].map(([text, left, top, height, rest]) => ({ text, left, top, height, rest })),
    TODAY,
  );
const amountOf = (...lines: TextLine[]) => {
  const { amount, sure } = readPayment(lines, TODAY);
  return [amount, sure];
};

test('a Google Pay picture is read completely', () => {
  assert.deepEqual(picture('gpay'), {
    amount: 7840,
    sure: true,
    date: TODAY,
    name: 'SELVAM K',
    upiRef: '636512345678',
    method: 'GPay',
    state: 'paid',
  });
  assert.equal(picture('gpayLakh').amount, 125000);
  assert.equal(picture('gpayPaise').amount, 45250.5);
});

test('a PhonePe picture is read completely, though one amount in it was read as 77,840', () => {
  assert.ok(READINGS.phonepe.some((l) => l[0] === '77,840'));
  const r = picture('phonepe');
  assert.deepEqual(
    [r.amount, r.sure, r.date, r.upiRef, r.method, r.state],
    [7840, true, TODAY, '636512345678', 'PhonePe', 'paid'],
  );
  assert.match(picture('phonepeLongName').name, /^Mohammed .brahim Constructions$/);
});

test('money that did not go out is not taken for a payment', () => {
  assert.equal(picture('gpayFailed').state, 'failed');
  assert.equal(picture('phonepePending').state, 'pending');
  assert.equal(picture('gpayReceived').state, 'received');
});

test('another payment app leaves only the way of paying open', () => {
  const r = picture('paytm');
  assert.deepEqual([r.amount, r.name, r.upiRef, r.method], [12000, 'SELVAM K', '636588887777', '']);
});

test('a rupee sign read as a digit never becomes part of a certain amount', () => {
  assert.deepEqual(amountOf(line('77,840', '7,840')), [7840, false]);
  assert.deepEqual(amountOf(line('77,840', '7,840'), line('7,840', '7,840')), [7840, true]);
  // The sign and the first digit touch: both lines make the same mistake, so they do not confirm each other.
  assert.deepEqual(amountOf(line('27,000', '7,000'), line('27,000', '7,000')), [7000, false]);
  assert.deepEqual(amountOf(line('10,000', '0,000')), [10000, true]);
  assert.deepEqual(amountOf(line('725,000', '25,000')), [25000, true]);
  assert.deepEqual(amountOf(line('E27,000', '7,000')), [27000, true]);
  assert.deepEqual(amountOf(line('5,000', '6,000')), [5000, false]);
});

test('other numbers are not taken for the amount', () => {
  assert.deepEqual(amountOf(line('9:41'), line('636512345678', '36512345678'), line('5G 82%')), [null, false]);
  assert.equal(readPayment([line('+91 98765 43210')], TODAY).upiRef, '');
  assert.equal(readPayment([line('UTR: 6365 1234 5678')], TODAY).upiRef, '636512345678');
});

test('a day that is still to come is not believed', () => {
  assert.equal(readPayment([line('29 Dec 2027, 6:12 pm')], TODAY).date, null);
  assert.equal(readPayment([line('Dec 5, 2026')], TODAY).date, '2026-12-05');
});

const person = (id: string, name: string, ch: Partial<Person> = {}): Person => ({
  id,
  name,
  kind: 'work',
  trade: '',
  phone: '',
  deal: null,
  createdAt: '',
  ...ch,
});
const entry = (ch: Partial<Entry>): Entry => ({
  id: 'e1',
  kind: 'payment',
  date: TODAY,
  description: 'Work',
  category: 'Labour',
  amount: 7840,
  method: 'GPay',
  personId: null,
  note: '',
  photos: [],
  createdAt: '',
  updatedAt: '',
  ...ch,
});
const app = (ch: Partial<AppData> = {}): AppData => ({
  house: { name: 'Test home', budget: 0, ready: true },
  people: [person('s', 'Selvam', { trade: 'tiles' }), person('r', 'Ravi')],
  entries: [],
  posts: [],
  categories: DEFAULT_CATEGORIES,
  ...ch,
});

test('the person is found by a remembered name, the same name, or the first name when only one fits', () => {
  const { people } = app();
  assert.equal(findPayee(people, 'SELVAM K')?.id, 's');
  assert.equal(findPayee(people, 'SELVAMK')?.id, 's');
  assert.equal(findPayee(people, 'KUMAR')?.id, undefined);
  assert.equal(findPayee(people, '')?.id, undefined);
  assert.equal(findPayee([...people, person('s2', 'Selva M')], 'SELVAM K')?.id, undefined);
  const known = [people[0], person('r', 'Ravi', { payNames: ['SELVAM K'] })];
  assert.equal(findPayee(known, 'SELVAMK')?.id, 'r');
  assert.equal(niceName('SELVAM K'), 'Selvam K');
  assert.equal(niceName('Sri Lakshmi Steels'), 'Sri Lakshmi Steels');
});

test('the form is filled in from the picture, with the usual category of that person', () => {
  const f = formFrom(app(), picture('gpay'));
  assert.deepEqual([f.amount, f.personId, f.date, f.method, f.kind], ['7840', 's', TODAY, 'GPay', 'payment']);
  assert.ok(f.category);
});

test('sharing the same picture twice is noticed, also in another house', () => {
  const read = picture('gpay');
  const saved = app({ entries: [entry({ upiRef: read.upiRef, amount: 100, personId: 's' })] });
  const here = findInHouses('a', [{ id: 'a', data: saved }], read);
  assert.deepEqual([here?.entryId, here?.house], ['e1', '']);
  assert.match(here!.text, /₹100 to Selvam on 29 Dec/);
  const other = findInHouses(
    'b',
    [
      { id: 'a', data: saved },
      { id: 'b', data: app() },
    ],
    read,
  );
  assert.equal(other?.house, 'Test home');
});

test('a payment typed by hand before is noticed, a different one is not', () => {
  const read = picture('gpay');
  const look = (ch: Partial<Entry>) => findInHouses('a', [{ id: 'a', data: app({ entries: [entry(ch)] }) }], read);
  assert.match(look({ personId: 's' })?.title ?? '', /may have/);
  assert.equal(look({ personId: 'r' }), null);
  assert.equal(look({ date: '2026-12-28' }), null);
  assert.equal(look({ upiRef: '636500000000' }), null);
  assert.equal(look({ kind: 'bill' }), null);
});

test('the notice names the most important problem', () => {
  const ok = picture('gpay');
  assert.equal(noticeFor(ok, 'GPay'), null);
  assert.match(noticeFor(picture('gpayFailed'), 'GPay')!.title, /failed/);
  assert.match(noticeFor({ ...ok, amount: null }, 'GPay')!.title, /amount/);
  assert.match(noticeFor({ ...ok, sure: false }, 'GPay')!.title, /Check the amount/);
  assert.match(noticeFor(picture('paytm'), '')!.text, /how you paid/);
});
