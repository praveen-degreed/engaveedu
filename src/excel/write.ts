import { byMonth, groupTotals, payments, totalSpent } from '../data/ledger';
import { monthName } from '../data/format';
import type { AppData, Category, Entry } from '../data/types';
import { buildXlsx, type Cell, type Sheet, type Validation } from './ooxml';
import { SAMPLE_MARK, nameKey, toSerial } from './parse';

const HEADER_ROW = 4;
const FIRST = 5;
const HEADERS = ['Date', 'Description', 'Category', 'Amount', 'Payment Method', 'Paid To', 'Month', 'Note', 'Type'];
const WIDTHS = [14, 32, 27, 15, 17, 29, 12, 36, 11, 9];
const TYPE_LABEL = { payment: 'Payment', bill: 'Bill', return: 'Return' } as const;
const NO_NAME = 'No name';
const NO_METHOD = 'Not set';
const head = (names: string[]): Cell[] => names.map((v) => ({ v, s: 'header' }));
const money = (v: number, f?: string): Cell => ({ v, f, s: Number.isInteger(v) ? 'money' : 'paise' });
const monthText = (iso: string) => `${monthName(iso)} ${iso.slice(0, 4)}`;

/** One spelling for names that differ only in capitals or spaces, because Excel compares them as equal. */
function sameSpelling() {
  const seen = new Map<string, string>();
  return (s: string) => {
    const k = nameKey(s);
    if (!seen.has(k)) seen.set(k, s.trim().replace(/\s+/g, ' '));
    return seen.get(k)!;
  };
}

function dropDowns(last: number, categoryCount: number): Validation[] {
  const out: Validation[] = [
    {
      range: `E${FIRST}:E${last}`,
      formula: '"GPay,PhonePe,Cash,Bank"',
      title: 'Payment method',
      message: 'Choose GPay, PhonePe, Cash or Bank.',
    },
    {
      range: `I${FIRST}:I${last}`,
      formula: '"Payment,Bill,Return"',
      title: 'Type',
      message: 'Choose Payment, Bill or Return. Empty means Payment.',
    },
  ];
  if (categoryCount)
    out.unshift({
      range: `C${FIRST}:C${last}`,
      formula: `Reference!$A$2:$A$${categoryCount + 1}`,
      soft: true,
      title: 'Category',
      message: 'This category is not in the Reference sheet. Use it anyway?',
    });
  return out;
}

function referenceSheet(categories: Category[]): Sheet {
  const rows = new Map<number, Cell[]>([[1, head(['Category', 'Use for'])]]);
  categories.forEach((c, i) => rows.set(i + 2, [{ v: c.name }, { v: c.hint }]));
  return { name: 'Reference', widths: [29, 46], rows, freezeRow: 1 };
}

/** only: what was chosen, written on both sheets when this is not everything. */
export function writeWorkbook(data: AppData, only = ''): Uint8Array {
  const spellCategory = sameSpelling();
  const spellName = sameSpelling();
  const categories = data.categories.map((c) => ({ ...c, name: spellCategory(c.name) }));
  const names = new Map(data.people.map((p) => [p.id, spellName(p.name)]));
  const entries = data.entries
    .map((e) => ({ ...e, category: spellCategory(e.category) }))
    .sort((a, b) =>
      a.date !== b.date
        ? a.date < b.date
          ? -1
          : 1
        : a.createdAt < b.createdAt
          ? -1
          : a.createdAt > b.createdAt
            ? 1
            : 0,
    );
  for (const e of entries)
    if (e.category && !categories.some((c) => c.name === e.category)) categories.push({ name: e.category, hint: '' });
  const payee = (e: Entry) => (e.personId && names.get(e.personId)) || '';

  const rows = new Map<number, Cell[]>([
    [1, [{ v: 'Construction Expense Register', s: 'title' }]],
    [
      2,
      [
        {
          v: only
            ? `Only: ${only}`
            : 'Type is Payment, Bill or Return. Only payments count as money spent. Photos is how many photos are saved in the app.',
          s: 'subtitle',
        },
      ],
    ],
    [HEADER_ROW, head([...HEADERS, 'Photos'])],
  ]);
  entries.forEach((e, i) => {
    const r = FIRST + i;
    const day = toSerial(e.date);
    rows.set(r, [
      day === null ? { v: e.date } : { v: day, s: 'date' },
      { v: e.description },
      { v: e.category },
      money(e.amount),
      { v: e.method },
      { v: payee(e) },
      day === null ? null : { v: monthText(e.date), f: `TEXT(A${r},"mmm yyyy")` },
      { v: e.note },
      { v: TYPE_LABEL[e.kind] },
      e.photos.length ? { v: e.photos.length } : null,
    ]);
  });
  const lastUsed = Math.max(FIRST, FIRST + entries.length - 1);
  const last = lastUsed + 1000; // room for rows added in Excel
  const transactions: Sheet = {
    name: 'Transactions',
    widths: WIDTHS,
    rows,
    freezeRow: HEADER_ROW,
    filter: `A${HEADER_ROW}:J${lastUsed}`,
    validations: dropDowns(last, categories.length),
  };
  return buildXlsx([
    dashboardSheet({ ...data, entries, categories }, payee, last, only),
    transactions,
    referenceSheet(categories),
  ]);
}

function dashboardSheet(data: AppData, payee: (e: Entry) => string, last: number, only: string): Sheet {
  const { entries } = data;
  const range = (c: string) => `Transactions!$${c}$${FIRST}:$${c}$${last}`;
  // SUMPRODUCT compares whole words, while SUMIFS would read *, ? and > in a name as search signs.
  const isPayment = `--(${range('I')}<>"Bill"),--(${range('I')}<>"Return")`;
  const sumOf = (...tests: string[]) =>
    `SUMPRODUCT(${[isPayment, ...tests.map((t) => `--(${t})`), range('D')].join(',')})`;
  const total = totalSpent(data);
  const share = (n: number) => (total ? n / total : 0);
  const months = byMonth(entries);
  const labour = months.reduce((a, m) => a + m.labour, 0);
  const TOP = 9;
  const rows = new Map<number, Cell[]>();
  const put = (r: number, c: number, cell: Cell) => {
    let row = rows.get(r);
    if (!row) rows.set(r, (row = []));
    while (row.length < c) row.push(null);
    row[c] = cell;
  };
  const table = (c: number, title: string, headers: string[], body: Cell[][]) => {
    put(TOP - 1, c, { v: title, s: 'label' });
    for (let i = 1; i < headers.length; i++) put(TOP - 1, c + i, { v: '', s: 'label' });
    headers.forEach((h, i) => put(TOP, c + i, { v: h, s: 'header' }));
    body.forEach((line, r) => line.forEach((cell, i) => put(TOP + 1 + r, c + i, cell)));
  };
  put(1, 1, { v: 'Construction Spending Dashboard', s: 'title' });
  const span = months.length ? `${monthText(months[0].month)} to ${monthText(months[months.length - 1].month)}. ` : '';
  put(2, 1, {
    v: `${only ? `Only: ${only}. ` : ''}${data.house.name ? `${data.house.name}. ` : ''}${span}All figures in Indian rupees. Bills are not counted until they are paid.`,
    s: 'subtitle',
  });
  const tiles: [string, Cell][] = [
    ['Total Spend', { v: total, f: sumOf(), s: 'big' }],
    ['Labour Spend', { v: labour, f: sumOf(`${range('C')}="Labour"`), s: 'big' }],
    ['Labour Share', { v: share(labour), f: 'IF(B5=0,0,C5/B5)', s: 'bigPercent' }],
    ['Payments', { v: payments(entries).length, f: `SUMPRODUCT(${isPayment},--(${range('D')}<>""))`, s: 'bigCount' }],
  ];
  tiles.forEach(([label, cell], i) => {
    const c = i < 3 ? 1 + i : 5;
    put(4, c, { v: label, s: 'label' });
    put(5, c, cell);
  });

  const row = (i: number) => TOP + 1 + i;
  table(
    1,
    'Spend by Category',
    ['Category', 'Spend', '% of Total'],
    groupTotals(entries, (e) => e.category).map((g, i) => [
      { v: g.key },
      money(g.total, sumOf(`${range('C')}=B${row(i)}`)),
      { v: share(g.total), f: `IF($B$5=0,0,C${row(i)}/$B$5)`, s: 'percent' },
    ]),
  );
  table(
    5,
    'Spend by Month',
    ['Month', 'Labour', 'Other', 'Total'],
    months.map((m, i) => {
      const r = row(i);
      const inMonth = [`${range('A')}>=F${r}`, `${range('A')}<EDATE(F${r},1)`];
      return [
        { v: toSerial(`${m.month}-01`) ?? 0, s: 'month' },
        money(m.labour, sumOf(...inMonth, `${range('C')}="Labour"`)),
        money(m.other, `I${r}-G${r}`),
        money(m.labour + m.other, sumOf(...inMonth)),
      ];
    }),
  );
  const named =
    (c: string, from: string, empty: string) =>
    (g: { key: string; total: number }, i: number): Cell[] => [
      { v: g.key || empty },
      money(g.total, sumOf(`${range(from)}=${g.key ? `${c}${row(i)}` : '""'}`)),
    ];
  table(
    10,
    'Spend by Method',
    ['Method', 'Spend'],
    groupTotals(entries, (e) => e.method).map(named('K', 'E', NO_METHOD)),
  );
  table(13, 'Spend by Payee', ['Paid To', 'Spend'], groupTotals(entries, payee).map(named('N', 'F', NO_NAME)));
  return { name: 'Dashboard', widths: [2.6, 28, 18, 16, 3, 14, 15, 15, 15, 3, 14, 15, 3, 32, 15], rows };
}

export function writeTemplate(categories: Category[]): Uint8Array {
  const LAST = FIRST + 999;
  const samples: [string, string, string, number, string, string, string, string][] = [
    [
      '2026-01-05',
      'Cement 50 bags',
      'Cement',
      16250,
      'GPay',
      'Name of the shop',
      'Any note, or leave it empty',
      'Payment',
    ],
    ['2026-01-06', 'Labour for the week', 'Labour', 20000, 'Cash', 'Name of the contractor', '', 'Payment'],
  ];
  const rows = new Map<number, Cell[]>([
    [1, [{ v: 'Construction Expense Register', s: 'title' }]],
    [
      2,
      [
        {
          v: 'Write one payment in each row. The two yellow rows are samples: they are not imported, and you can delete them.',
          s: 'subtitle',
        },
      ],
    ],
    [HEADER_ROW, head(HEADERS)],
  ]);
  const month = (r: number, v: string): Cell => ({ v, f: `IF(A${r}="","",TEXT(A${r},"mmm yyyy"))` });
  samples.forEach(([date, what, category, amount, method, who, note, type], i) => {
    const r = FIRST + i;
    const s = 'sample';
    rows.set(r, [
      { v: toSerial(date) ?? 0, s: 'sampleDate' },
      { v: `${SAMPLE_MARK} ${what}`, s },
      { v: category, s },
      { v: amount, s: 'sampleMoney' },
      { v: method, s },
      { v: who, s },
      { ...month(r, monthText(date))!, s },
      { v: note, s },
      { v: type, s },
    ]);
  });
  for (let r = FIRST + samples.length; r <= LAST; r++)
    rows.set(r, [{ v: '', s: 'date' }, null, null, { v: '', s: 'money' }, null, null, month(r, '')]);
  const sheet: Sheet = {
    name: 'Transactions',
    widths: [14, 46, ...WIDTHS.slice(2, 9)],
    rows,
    freezeRow: HEADER_ROW,
    validations: dropDowns(LAST, categories.length),
  };
  return buildXlsx([sheet, referenceSheet(categories)]);
}
