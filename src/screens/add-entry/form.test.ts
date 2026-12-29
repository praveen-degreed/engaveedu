import assert from 'node:assert/strict';
import { test } from 'node:test';
import { today } from '../../data/format';
import { DEFAULT_CATEGORIES } from '../../data/seed';
import type { AppData, Entry, Person } from '../../data/types';
import { changeForm, changeQuantity, firstForm, payTiles, quickCategories, readForm } from './form';

const person = (id: string, ch: Partial<Person> = {}): Person => ({
  id,
  name: id.toUpperCase(),
  kind: 'work',
  trade: '',
  phone: '',
  deal: null,
  createdAt: '',
  ...ch,
});
const entry = (id: string, ch: Partial<Entry> = {}): Entry => ({
  id,
  kind: 'payment',
  date: '2026-12-01',
  description: 'Work',
  category: 'Labour',
  amount: 500,
  method: 'Cash',
  personId: null,
  note: '',
  photos: [],
  createdAt: '',
  updatedAt: '',
  ...ch,
});
const app = (ch: Partial<AppData> = {}): AppData => ({
  house: { name: '', budget: 0, ready: true },
  people: [person('tiler', { trade: 'tiles' }), person('shop', { kind: 'material' })],
  entries: [],
  posts: [],
  categories: DEFAULT_CATEGORIES,
  ...ch,
});
const d = app();
const empty = firstForm(d, undefined, false, {});

test('an empty form asks for the amount first, then who or what it was for', () => {
  assert.equal(readForm(d, empty).problem, 'Type the amount first.');
  assert.equal(readForm(d, { ...empty, amount: '500' }).problem, 'Choose who or what this was for.');
  assert.equal(readForm(d, empty).entry, null);
});

test('a payment needs no person, a bill does', () => {
  const f = { ...empty, amount: '500', category: 'Labour' };
  assert.equal(readForm(d, f).problem, undefined);
  assert.match(readForm(d, { ...f, kind: 'bill' }).problem ?? '', /who gave the bill/);
  assert.equal(readForm(d, { ...f, kind: 'bill', personId: 'shop' }).problem, undefined);
});

test('without a description the category is saved as the description', () => {
  assert.equal(readForm(d, { ...empty, amount: '500', category: 'Labour' }).entry?.description, 'Labour');
});

test('only a payment keeps how it was paid', () => {
  const f = { ...empty, amount: '500', category: 'Labour', method: 'GPay' as const, personId: 'shop' };
  assert.equal(readForm(d, f).entry?.method, 'GPay');
  assert.equal(readForm(d, { ...f, kind: 'bill' }).entry?.method, '');
});

test('a category that was deleted must be chosen again', () => {
  assert.equal(readForm(d, { ...empty, amount: '500', category: 'Gone' }).problem, 'Choose who or what this was for.');
});

test('choosing a person guesses the category until one is picked', () => {
  assert.equal(changeForm(d, empty, { personId: 'tiler' }, false).category, 'Tiles & Marbles');
  assert.equal(changeForm(d, { ...empty, category: 'Paint' }, { personId: 'tiler' }, true).category, 'Paint');
});

test('quantity and rate fill the amount, and both are needed', () => {
  const half = changeQuantity(empty, { qty: '50' });
  assert.equal(half.amount, '');
  assert.match(readForm(d, { ...half, amount: '10', category: 'Cement' }).problem ?? '', /both quantity and rate/);
  assert.equal(changeQuantity(half, { rate: '325' }).amount, '16250');
});

test('a bill opened again shows the same quantity, rate and note', () => {
  const f = {
    ...changeQuantity(changeQuantity(empty, { qty: '50' }), { rate: '1325' }),
    unit: 'bags',
    note: 'Paid soon',
  };
  const saved = readForm(d, { ...f, kind: 'bill', category: 'Cement', personId: 'shop' }).entry!;
  const again = firstForm(d, { ...entry('e'), ...saved }, false, {});
  assert.deepEqual([again.qty, again.unit, again.rate, again.note], ['50', 'bags', '1325', 'Paid soon']);
});

test('paying again starts today and without the old photos', () => {
  const f = firstForm(d, entry('e', { photos: ['a.jpg'] }), true, {});
  assert.equal(f.date, today());
  assert.deepEqual(f.photos, []);
  assert.equal(f.amount, '500');
});

test('Mark as paid opens with what is still owed', () => {
  const x = app({ entries: [entry('b', { kind: 'bill', personId: 'shop', amount: 900, category: 'Cement' })] });
  const f = firstForm(x, undefined, false, { personId: 'shop', settle: true });
  assert.deepEqual([f.kind, f.amount, f.category, f.personId], ['payment', '900', 'Cement', 'shop']);
});

test('the chosen category and person always have a place in the quick choices', () => {
  assert.equal(quickCategories(d, 'Paint')[0], 'Paint');
  assert.equal(quickCategories(d, 'Paint').length, 3);
  assert.equal(payTiles(d, 'payment', 'tiler')[0].id, 'tiler');
  assert.deepEqual(payTiles(d, 'payment', 'nobody'), []);
});
