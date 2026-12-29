import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ledger } from '../../../data/ledger';
import type { AppData, Entry, Person } from '../../../data/types';
import { buildStatement, escapeHtml, periodRange, splitPages, statementHtml, totals } from './statement';

const who: Person = { id: 'p', name: 'Ravi', kind: 'work', trade: 'main', phone: '', deal: null, createdAt: '' };
let n = 0;
const entry = (date: string, amount: number, x: Partial<Entry> = {}): Entry => ({
  id: `e${n++}`,
  kind: 'payment',
  date,
  description: 'Labour',
  category: 'Labour',
  amount,
  method: 'GPay',
  personId: 'p',
  note: '',
  photos: [],
  createdAt: '',
  updatedAt: '',
  ...x,
});
const data = (entries: Entry[]): AppData => ({
  house: { name: 'Marutham', budget: 0, ready: true },
  people: [who],
  entries,
  posts: [],
  categories: [],
});
const all = { from: null, to: null, money: true, notes: false };

test('groups by day, oldest first, with a running total and a day total only when needed', () => {
  const s = buildStatement(
    data([
      entry('2026-12-22', 300),
      entry('2026-12-02', 50, { createdAt: '2' }),
      entry('2026-12-02', 100, { createdAt: '1' }),
      entry('2026-12-02', 9, { personId: 'other' }),
    ]),
    who,
    all,
  );
  assert.deepEqual(
    s.days.map((d) => [d.date, d.paid, d.showTotal, d.lines.map((l) => l.running)]),
    [
      ['2026-12-02', 150, true, [100, 150]],
      ['2026-12-22', 300, false, [450]],
    ],
  );
  assert.equal(s.totalPaid, 450);
  assert.equal(s.summary, null);
  assert.deepEqual([s.from, s.to], ['2026-12-02', '2026-12-22']);
});

test('a period starts its running total from what was paid before it, and ignores what came after', () => {
  const s = buildStatement(
    data([entry('2026-10-31', 1000), entry('2026-11-01', 200), entry('2026-11-30', 300), entry('2026-12-01', 5000)]),
    who,
    { ...all, from: '2026-11-01', to: '2026-11-30' },
  );
  assert.deepEqual([s.opening, s.paid, s.totalPaid], [1000, 500, 1500]);
  assert.equal(s.days[0].lines[0].running, 1200);
  assert.deepEqual(
    totals(s, true).map((t) => t.value),
    ['₹1,000', '₹500', '₹1,500'],
  );
});

test('bills and returns are not payments, and the balance agrees with the rest of the app', () => {
  const p: Person = { ...who, deal: { basis: 'fixed', units: 1, rate: 1000, agreed: 1000 } };
  const d = data([
    entry('2026-12-01', 400),
    entry('2026-12-01', 300, { kind: 'bill' }),
    entry('2026-12-02', 100, { kind: 'return' }),
  ]);
  const s = buildStatement(d, p, all);
  assert.equal(s.totalPaid, 400);
  assert.equal(s.days[0].showTotal, false);
  assert.deepEqual(s.summary, { agreed: 1000, billed: 300, returned: 100, against: 400, toPay: 800 });
  assert.equal(s.summary?.toPay, ledger(d, p).due);
  const hidden = buildStatement(d, p, { ...all, money: false });
  assert.equal(hidden.lineCount, 1);
  assert.equal(hidden.summary, null);
});

test('notes stay out unless asked for', () => {
  const d = data([entry('2026-12-01', 400, { note: 'he asked twice' })]);
  assert.ok(!statementHtml(buildStatement(d, who, all), false, '2026-12-28').includes('asked twice'));
  assert.ok(
    statementHtml(buildStatement(d, who, { ...all, notes: true }), false, '2026-12-28').includes('asked twice'),
  );
});

test('59 payments become 3 pictures, with every line once and totals carried over', () => {
  const s = buildStatement(
    data(
      Array.from({ length: 59 }, (_, i) =>
        entry(`2026-${String(6 + Math.floor(i / 20)).padStart(2, '0')}-${String((i % 20) + 1).padStart(2, '0')}`, 10),
      ),
    ),
    who,
    all,
  );
  const pages = splitPages(s);
  assert.equal(pages.length, 3);
  assert.ok(pages.every((p) => p.of === 3));
  assert.equal(new Set(pages.flatMap((p) => p.days.flatMap((d) => d.lines.map((l) => l.id)))).size, 59);
  assert.deepEqual(
    pages.map((p) => p.carried),
    [0, 200, 400],
  );
});

test('one very long day is split, and its day total is shown once at the end', () => {
  const pages = splitPages(buildStatement(data(Array.from({ length: 70 }, () => entry('2026-12-01', 10))), who, all));
  assert.ok(pages.length > 1 && pages.every((p) => p.days.flatMap((d) => d.lines).length <= 30));
  assert.equal(pages.flatMap((p) => p.days).filter((d) => d.showTotal).length, 1);
  assert.ok(pages[pages.length - 1].days[0].showTotal);
});

test('an empty statement still has one page', () =>
  assert.equal(splitPages(buildStatement(data([]), who, all)).length, 1));

test('period dates cross years and short months', () => {
  assert.deepEqual(periodRange('last', '2027-01-15'), { from: '2026-12-01', to: '2026-12-31' });
  assert.deepEqual(periodRange('month', '2026-12-28'), { from: '2026-12-01', to: '2026-12-28' });
  assert.deepEqual(periodRange('three', '2026-05-31'), { from: '2026-02-28', to: '2026-05-31' });
  assert.deepEqual(periodRange('three', '2027-01-30'), { from: '2026-10-30', to: '2027-01-30' });
});

test('HTML escapes user text, keeps Tamil and uses Indian numbers', () => {
  assert.equal(escapeHtml(`<b>&"'`), '&lt;b&gt;&amp;&quot;&#39;');
  const html = statementHtml(
    buildStatement(
      data([entry('2026-12-01', 1242135, { description: '<script>ஜன்னல்' })]),
      { ...who, name: 'A & B' },
      all,
    ),
    false,
    '2026-12-28',
  );
  assert.ok(
    !html.includes('<script>') &&
      html.includes('&lt;script&gt;ஜன்னல்') &&
      html.includes('A &amp; B') &&
      html.includes('₹12,42,135'),
  );
});

test('own pay and money given to buy things are kept apart', () => {
  const d = data([
    entry('2026-12-01', 1000),
    entry('2026-12-02', 400, { description: 'Rods', category: 'Steel' }),
    entry('2026-12-03', 50, { description: 'x', category: '' }),
    entry('2026-12-04', 500, { kind: 'bill' }),
  ]);
  const s = buildStatement(d, who, all);
  assert.deepEqual(
    s.byCategory.map((c) => [c.name, c.paid, c.count]),
    [
      ['Labour', 1000, 1],
      ['Steel', 400, 1],
      ['No category', 50, 1],
    ],
  );
  assert.equal(
    s.byCategory.reduce((a, c) => a + c.paid, 0),
    s.totalPaid,
  );
  assert.deepEqual(
    s.days.flatMap((x) => x.lines.map((l) => l.category)),
    ['', 'Steel', '', ''],
  );
  const one = buildStatement(d, who, { ...all, only: ['Labour'] });
  assert.equal(one.totalPaid, 1000);
  assert.equal(one.lineCount, 1);
  assert.equal(one.summary, null);
  assert.deepEqual(totals(one, false), [{ label: 'Total paid for Labour', value: '₹1,000', strong: true }]);
  assert.ok(statementHtml(one, false, '2026-12-28').includes('Only payments for: Labour'));
  assert.ok(!statementHtml(s, false, '2026-12-28').includes('Only payments'));
  const later = buildStatement(d, who, {
    ...all,
    from: '2026-12-02',
    to: '2026-12-31',
    only: ['Steel', 'No category'],
  });
  assert.deepEqual([later.opening, later.paid, later.totalPaid], [0, 450, 450]);
  assert.equal(totals(later, true).at(-1)!.label, 'Total paid for these');
});
