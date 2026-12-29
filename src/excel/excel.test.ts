/// <reference types="node" />
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { test } from 'node:test';
import { unzipSync, strFromU8 } from 'fflate';
import { read, utils, write } from 'xlsx';
import { DEFAULT_CATEGORIES } from '../data/seed';
import type { AppData, Entry, EntryKind } from '../data/types';
import { buildImport, readWorkbook, writeTemplate, writeWorkbook } from './index';
import { parseAmount, parseDate, parseMethod } from './parse';

const OUT = process.env.EXCEL_TEST_OUT; // set it to keep the written files for a look
const keep = (name: string, bytes: Uint8Array) => {
  if (OUT) {
    mkdirSync(OUT, { recursive: true });
    writeFileSync(`${OUT}/${name}`, bytes);
  }
};
const empty = (): AppData => ({
  house: { name: 'Test house', budget: 0, ready: true },
  people: [],
  entries: [],
  posts: [],
  categories: DEFAULT_CATEGORIES,
});
/** An ordinary Excel file made by another program. */
const makeFile = (rows: unknown[][], name = 'Sheet1'): Uint8Array => {
  const wb = utils.book_new();
  utils.book_append_sheet(wb, utils.aoa_to_sheet(rows), name);
  return new Uint8Array(write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer);
};
const importFirst = (bytes: Uint8Array, data = empty()) => {
  const s = readWorkbook(bytes)[0];
  return buildImport(bytes, s.name, s.mapping, data);
};
const merge = (d: AppData, r: ReturnType<typeof buildImport>): AppData => ({
  ...d,
  people: [...d.people, ...r.people],
  entries: [...d.entries, ...r.entries],
  posts: [...d.posts, ...r.posts],
  categories: [...d.categories, ...r.categories],
});
const plain = (d: Pick<AppData, 'entries' | 'people'>) =>
  d.entries.map((e) => [
    e.kind,
    e.date,
    e.description,
    e.category,
    e.amount,
    e.method,
    d.people.find((p) => p.id === e.personId)?.name ?? '',
    e.note,
  ]);
const entry = (n: number, x: Partial<Entry>): Entry => ({
  id: `e${n}`,
  kind: 'payment',
  date: '2026-05-21',
  description: 'Cement',
  category: 'Cement',
  amount: 100,
  method: 'Cash',
  personId: null,
  note: '',
  photos: [],
  createdAt: `2026-05-21T00:00:${String(n).padStart(2, '0')}.000Z`,
  updatedAt: '',
  ...x,
});

test('export then import gives the same entries, with bills, returns and awkward text', () => {
  const data = empty();
  data.people = [
    { id: 'p1', name: 'முருகன் & Sons <"Tea">', kind: 'work', trade: 'main', phone: '', deal: null, createdAt: '' },
    { id: 'p2', name: '*', kind: 'material', trade: '', phone: '', deal: null, createdAt: '' },
  ];
  data.categories = [...DEFAULT_CATEGORIES, { name: '>5 "odd" & <x>', hint: "it's" }];
  const words = [
    '=1+1',
    '+919999999999',
    '-5',
    '@SUM(A1)',
    '=HYPERLINK("http://x","y")',
    'சிமெண்ட் & <b>"மணல்"</b> \'q\'',
    'line one\nline two',
    'code _x0041_ here',
    '00123',
    '😀 tab\there',
    'TRUE',
    'Total cement',
  ];
  const kinds: EntryKind[] = ['payment', 'bill', 'return'];
  data.entries = words.map((w, i) =>
    entry(i, {
      description: w,
      note: w,
      kind: kinds[i % 3],
      amount: 1000.25 + i,
      personId: ['p1', 'p2', null][i % 3],
      category: i % 2 ? '>5 "odd" & <x>' : 'Labour',
      method: (['GPay', 'Cash', 'Bank', ''] as const)[i % 4],
    }),
  );
  const bytes = writeWorkbook(data);
  keep('awkward.xlsx', bytes);
  assert.deepEqual(readWorkbook(bytes).map((s) => s.name)[0], 'Transactions');
  const r = importFirst(bytes, { ...data, entries: [], people: [] });
  assert.deepEqual(plain(r), plain(data));
  assert.equal(r.categories.length, 0);
  const wb = read(bytes);
  const t = wb.Sheets.Transactions;
  for (let i = 0; i < words.length; i++) {
    assert.equal(t[`B${5 + i}`].f, undefined);
    assert.equal(t[`B${5 + i}`].t, 's');
  }
  assert.equal(t.D5.w, '₹1,000.25');
  assert.equal(t.A5.w, '21-May-2026');
  assert.equal(t.G5.f, 'TEXT(A5,"mmm yyyy")');
  assert.equal(t.G5.v, 'May 2026');
  assert.deepEqual(
    ['A4', 'B4', 'C4', 'D4', 'E4', 'F4', 'G4', 'H4', 'I4', 'J4'].map((a) => t[a].v),
    ['Date', 'Description', 'Category', 'Amount', 'Payment Method', 'Paid To', 'Month', 'Note', 'Type', 'Photos'],
  );
});

test('broken characters never damage the file, and an empty house still exports', () => {
  const data = { ...empty(), entries: [entry(1, { description: 'bad \u0000\u0008 \ud800 end' })] };
  assert.equal(importFirst(writeWorkbook(data)).entries[0].description, 'bad   end');
  const none = writeWorkbook(empty());
  keep('empty.xlsx', none);
  assert.equal(importFirst(none).entries.length, 0);
});

test('written dates and amounts', () => {
  for (const d of [
    '21/05/2026',
    '21-5-26',
    '21.05.2026',
    '21 May 2026',
    '21-May-26',
    'May 21, 2026',
    '2026-05-21',
    'Thu, 21/05/2026',
    '21/05/2026 10:30 AM',
    46163,
    46163.7,
    new Date(Date.UTC(2026, 4, 21)),
  ])
    assert.equal(parseDate(d), '2026-05-21', String(d));
  assert.equal(parseDate('03/04/2026'), '2026-04-03');
  for (const d of ['31/02/2026', '05/21/2026', 'soon', 'May 2026', '', 12, null])
    assert.equal(parseDate(d), null, String(d));
  assert.equal(parseDate(46163 - 1462, true), '2026-05-21');
  for (const [a, n] of [
    ['₹1,02,500', 102500],
    ['Rs. 500/-', 500],
    ['Rs 1,500.50', 1500.5],
    ['INR 20000', 20000],
    ['1.5 lakh', 150000],
    ['(500)', -500],
    [99.999, 100],
    ['1,000,000', 1000000],
  ] as const)
    assert.equal(parseAmount(a), n, String(a));
  for (const a of ['abc', '', '1.234,56', '12,5', '500 + 200', true]) assert.equal(parseAmount(a), null, String(a));
  assert.deepEqual(
    ['upi', 'G Pay', 'PhonePe', 'by cash', 'NEFT', 'Bank transfer', 'cheque', '', 'gold'].map(parseMethod),
    ['GPay', 'GPay', 'GPay', 'Cash', 'Bank', 'Bank', 'Bank', '', null],
  );
});

test('unfamiliar headings, totals, blanks and bad rows', () => {
  const bytes = makeFile(
    [
      ['My house'],
      [],
      ['S.No', 'Bill Date', 'Particulars', 'Vendor Name', 'Qty', 'Rate', 'Amt (Rs.)', 'Mode', 'Remarks'],
      [1, '21/05/2026', 'Mason work', 'Ravi', 1, 5, '₹1,02,500', 'PhonePe', 'ok'],
      [2, 46164, 'Cement 50 bags', ' ravi ', 1, 5, 16250, 'neft', ''],
      [],
      [3, 'soon', 'Sand', 'Kumar', 1, 5, 900, 'cash', ''],
      [4, '22/05/2026', 'Sand', 'Kumar', 1, 5, 'later', 'cash', ''],
      [5, '22/05/2026', 'Tile laying', 'Mani', 1, 5, 700, 'gold', ''],
      ['', '', 'Grand Total', '', '', '', 119450, '', ''],
    ],
    'Kharcha',
  );
  const [s] = readWorkbook(bytes);
  assert.equal(s.headerRow, 3);
  assert.deepEqual(s.mapping, { date: [1], description: [2], person: [3], amount: [6], method: [7], note: [8] });
  const r = buildImport(bytes, s.name, s.mapping, empty());
  assert.deepEqual(plain(r), [
    ['payment', '2026-05-21', 'Mason work', 'Labour', 102500, 'GPay', 'Ravi', 'ok'],
    ['payment', '2026-05-22', 'Cement 50 bags', 'Cement', 16250, 'Bank', 'Ravi', ''],
    ['payment', '2026-05-22', 'Tile laying', 'Tiles & Marbles', 700, '', 'Mani', ''],
  ]);
  assert.deepEqual(
    r.problems.map((p) => [p.row, p.kind, p.blocking]),
    [
      [7, 'no-date', true],
      [8, 'no-amount', true],
      [9, 'no-method', false],
    ],
  );
  assert.deepEqual(
    r.people.map((p) => [p.name, p.kind, p.trade]),
    [
      ['Ravi', 'work', 'mason'],
      ['Mani', 'work', 'tiles'],
    ],
  );
  const have = { ...empty(), people: [{ ...r.people[0], id: 'old', name: 'RAVI ' }] };
  const reuse = buildImport(bytes, s.name, s.mapping, have);
  assert.equal(reuse.entries[0].personId, 'old');
  assert.equal(reuse.people.length, 1);
  const other = (h: string[]) => readWorkbook(makeFile([h, h.map(() => 'x')]))[0].mapping;
  assert.deepEqual(other(['Date', 'Item Name', 'Payee', 'Total Amount', 'Balance', 'Payment Mode', 'Type']), {
    date: [0],
    description: [1],
    person: [2],
    amount: [3],
    method: [5],
    category: [6],
  });
  assert.deepEqual(other(['தேதி', 'விவரம்', 'தொகை', 'பெயர்']), { date: [0], description: [1], amount: [2], person: [3] });
});

test('template: samples are ignored, filled rows are read, lists cover 1000 rows', () => {
  const bytes = writeTemplate(DEFAULT_CATEGORIES);
  keep('template.xlsx', bytes);
  assert.equal(readWorkbook(bytes)[0].rowCount, 0);
  assert.equal(importFirst(bytes).entries.length, 0);
  const xml = strFromU8(unzipSync(bytes)['xl/worksheets/sheet1.xml']);
  assert.match(xml, /sqref="C5:C1004"><formula1>Reference!\$A\$2:\$A\$22</);
  assert.match(xml, /sqref="E5:E1004"><formula1>&quot;GPay,Cash,Bank&quot;</);
  const wb = read(bytes);
  utils.sheet_add_aoa(wb.Sheets.Transactions, [[46163, 'Bricks', 'Bricks', 500, 'Cash', 'Anbu']], { origin: 'A7' });
  const r = importFirst(new Uint8Array(write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer));
  assert.deepEqual(plain(r), [['payment', '2026-05-21', 'Bricks', 'Bricks', 500, 'Cash', 'Anbu', '']]);
  assert.equal(r.problems.length, 0);
});

test('files that are not Excel give a clear message', () => {
  const zip = new Uint8Array([0x50, 0x4b, 3, 4, 1, 2, 3, 4]);
  assert.throws(() => readWorkbook(new TextEncoder().encode('Date,Amount\n1,2')), /not an Excel file/);
  assert.throws(() => readWorkbook(new Uint8Array(0)), /not an Excel file/);
  assert.throws(() => readWorkbook(zip), /could not be opened/);
  const ok = makeFile([['Date', 'Amount']]);
  assert.throws(() => buildImport(ok, 'Nope', { date: [0], amount: [1] }, empty()), /not in this file/);
  assert.throws(() => buildImport(ok, 'Sheet1', { date: [0] }, empty()), /has the amount/);
});
