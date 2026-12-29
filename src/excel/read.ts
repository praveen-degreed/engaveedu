import { read, type CellObject, type WorkBook } from 'xlsx';
import { guessCategory } from '../data/seed';
import type { AppData, Category, Entry, EntryKind, Person, Post } from '../data/types';
import type { FieldKey, ImportResult, Problem, SheetInfo } from './api';
import { guessMapping, guessPerson, type Mapping, type PaidFor } from './guess';
import { columnName } from './ooxml';
import { NOTE_JOIN, SAMPLE_MARK, nameKey, parseAmount, parseDate, parseMethod } from './parse';

type Row = (CellObject | undefined)[];
interface Grid {
  rows: Row[];
  headerRow: number /* index from 0 */;
  headers: string[];
  width: number;
}
const FALLBACK_CATEGORY = 'Other Materials';
const HEADER_SEARCH_ROWS = 30;

function openFile(bytes: Uint8Array): WorkBook {
  const starts = (...b: number[]) => b.every((x, i) => bytes[i] === x);
  if (!starts(0x50, 0x4b, 0x03, 0x04) && !starts(0xd0, 0xcf, 0x11, 0xe0))
    throw new Error('This is not an Excel file. Choose a file that ends in .xlsx or .xls.');
  let wb: WorkBook;
  try {
    wb = read(bytes, { type: 'array', dense: true, cellDates: false, cellText: false, cellHTML: false });
  } catch (e) {
    if (/password|encrypt/i.test(String(e)))
      throw new Error('This Excel file has a password. Remove the password in Excel, save it and try again.');
    throw new Error(
      'This file could not be opened as Excel. Open it in Excel, save it again as .xlsx and try once more.',
    );
  }
  if (!wb.SheetNames.length) throw new Error('This Excel file has no sheets.');
  return wb;
}
const is1904 = (wb: WorkBook) => !!wb.Workbook?.WBProps?.date1904;
const getRows = (wb: WorkBook, sheet: string): Row[] =>
  (wb.Sheets[sheet] as { '!data'?: Row[] } | undefined)?.['!data'] ?? [];

/** Cell value with Excel errors such as #REF! treated as empty. */
const value = (c?: CellObject) => (!c || c.t === 'e' || c.t === 'z' || c.v == null ? '' : c.v);
const text = (c?: CellObject) => {
  const v = value(c);
  return (v instanceof Date ? (parseDate(v) ?? '') : String(v)).replace(/\r\n?/g, '\n').trim();
};

/** The header is the row near the top that has the most header words. */
function readGrid(rows: Row[]): Grid {
  let headerRow = -1;
  let best = 0;
  let firstFilled = -1;
  let width = 0;
  rows.forEach((row, r) => {
    row.forEach((c, i) => {
      if (text(c)) width = Math.max(width, i + 1);
    });
    if (r >= HEADER_SEARCH_ROWS) return;
    const cells = Array.from(row, (c) => (c?.t === 's' ? text(c) : ''));
    if (firstFilled < 0 && cells.filter(Boolean).length > 1) firstFilled = r;
    const { mapping, score } = guessMapping(cells);
    if (Object.keys(mapping).length > 1 && (mapping.amount || mapping.date) && score > best) {
      best = score;
      headerRow = r;
    }
  });
  if (headerRow < 0) headerRow = Math.max(firstFilled, 0);
  const headers = Array.from({ length: width }, (_, i) => text(rows[headerRow]?.[i]));
  return { rows, headerRow, headers, width };
}

const parseKind = (s: string): EntryKind | null =>
  !s || /^(payment|paid)$/i.test(s) ? 'payment' : /^bill$/i.test(s) ? 'bill' : /^returns?$/i.test(s) ? 'return' : null;
/** The "Type" column of our own export. A "Type" column with other words in it is a category. */
function findTypeColumn(g: Grid): number {
  const col = g.headers.findIndex((h) => /^(entry )?type$/i.test(h));
  if (col < 0) return -1;
  const seen = g.rows
    .slice(g.headerRow + 1)
    .map((r) => text(r?.[col]))
    .filter(Boolean);
  return seen.filter((s) => parseKind(s)).length * 2 >= seen.length ? col : -1;
}

function mapColumns(g: Grid): Mapping {
  const typeCol = findTypeColumn(g);
  const { mapping } = guessMapping(g.headers.map((h, i) => (i === typeCol ? '' : h)));
  // A column with no heading but with words in it is kept as a note, so nothing written is lost.
  const loose = g.headers
    .map((h, i) => (!h && g.rows.some((r, n) => n > g.headerRow && text(r?.[i])) ? i : -1))
    .filter((i) => i >= 0);
  if (loose.length) mapping.note = [...(mapping.note ?? []), ...loose].sort((a, b) => a - b);
  return mapping;
}

const TOTAL_ONLY = /^((grand|sub|net|overall)[\s-]*)?totals?\s*[:=]?$/i;
const TOTAL_START = /^((grand|sub|net|overall)[\s-]*)?total\b/i;
interface DataRow {
  row: number;
  get: (f: FieldKey) => string[];
  date: string | null;
  amount: number | null;
  dateText: string;
  amountText: string;
  type: string;
}
/** Rows that hold an entry. Blank rows, totals, repeated headings and template samples are passed over. */
function dataRows(g: Grid, mapping: Mapping, date1904: boolean): DataRow[] {
  const out: DataRow[] = [];
  const mapped = new Set(Object.values(mapping).flat());
  const found = findTypeColumn(g);
  const typeCol = mapped.has(found) ? -1 : found;
  g.rows.forEach((cells, r) => {
    if (r <= g.headerRow) return;
    const pick = (f: FieldKey) => (mapping[f] ?? []).map((i) => cells[i]);
    const get = (f: FieldKey) => pick(f).map(text).filter(Boolean);
    if (![...mapped].some((i) => text(cells[i]))) return;
    if (get('description').some((s) => s.startsWith(SAMPLE_MARK))) return;
    if ([...mapped].every((i) => text(cells[i]) === g.headers[i])) return;
    const date =
      pick('date')
        .map((c) => parseDate(value(c), date1904))
        .find(Boolean) ?? null;
    const amountCells = pick('amount').filter((c) => text(c));
    const amount = amountCells.map((c) => parseAmount(value(c))).find((n) => n !== null) ?? null;
    const words = Array.from(cells, text);
    if (words.some((s) => TOTAL_ONLY.test(s) || (!date && TOTAL_START.test(s)))) return;
    if (!date && amountCells.some((c) => /\b(SUM|SUBTOTAL)\(/i.test(c?.f ?? ''))) return;
    out.push({
      row: r + 1,
      get,
      date,
      amount,
      dateText: get('date').join(' '),
      amountText: get('amount').join(' '),
      type: typeCol < 0 ? '' : text(cells[typeCol]),
    });
  });
  return out;
}

export function readWorkbook(bytes: Uint8Array): SheetInfo[] {
  const wb = openFile(bytes);
  return wb.SheetNames.map((name, order) => {
    const g = readGrid(getRows(wb, name));
    const mapping = mapColumns(g);
    const rows = dataRows(g, mapping, is1904(wb));
    const good = rows.filter((x) => x.date && x.amount).length;
    const columns = g.headers.map((h, i) => h || `Column ${columnName(i)}`);
    const info: SheetInfo = { name, headerRow: g.headerRow + 1, columns, mapping, rowCount: rows.length };
    return { info, good, fields: Object.keys(mapping).length, order };
  })
    .sort((a, b) => b.good - a.good || b.fields - a.fields || a.order - b.order)
    .map((x) => x.info);
}

/** The list of categories kept beside the entries: names in the first column, hints in the second. */
function readCategories(wb: WorkBook, skip: string): Category[] {
  for (const name of wb.SheetNames) {
    if (name === skip || !/reference|categor|lists?\b/i.test(name)) continue;
    const rows = getRows(wb, name);
    const head = rows.findIndex((r) => /^categor/i.test(text(r?.[0])));
    if (head >= 0)
      return rows
        .slice(head + 1)
        .map((r) => ({ name: text(r?.[0]), hint: text(r?.[1]) }))
        .filter((c) => c.name);
  }
  return [];
}

// data/store has the same id maker, but it needs the phone's database, so it cannot be used here.
let counter = 0;
const makeId = () =>
  Date.now().toString(36) + (counter++).toString(36).padStart(4, '0') + Math.random().toString(36).slice(2, 7);

export function buildImport(
  bytes: Uint8Array,
  sheet: string,
  mapping: SheetInfo['mapping'],
  existing: AppData,
): ImportResult {
  const wb = openFile(bytes);
  if (!wb.SheetNames.includes(sheet))
    throw new Error(`The sheet "${sheet}" is not in this file. Choose another sheet.`);
  if (!mapping.date?.length) throw new Error('Choose the column that has the date.');
  if (!mapping.amount?.length) throw new Error('Choose the column that has the amount.');
  const rows = dataRows(readGrid(getRows(wb, sheet)), mapping, is1904(wb));

  const problems: Problem[] = [];
  const entries: Entry[] = [];
  const posts: Post[] = [];
  const people: Person[] = [];
  const known = new Map(existing.categories.map((c) => [nameKey(c.name), c.name]));
  const categories: Category[] = [];
  const addCategory = (c: Category) => {
    const k = nameKey(c.name);
    const old = known.get(k);
    if (old !== undefined) return old;
    known.set(k, c.name);
    categories.push(c);
    return c.name;
  };
  readCategories(wb, sheet).forEach(addCategory);

  const ids = new Map<string, string>();
  for (const p of existing.people) if (!ids.has(nameKey(p.name))) ids.set(nameKey(p.name), p.id);
  const paidFor = new Map<string, PaidFor[]>();
  const started = Date.now();
  const entryKey = (e: Omit<Entry, 'id' | 'createdAt' | 'updatedAt'>) =>
    JSON.stringify([e.kind, e.date, nameKey(e.description), e.amount, e.personId]);
  const inApp = new Set(existing.entries.map(entryKey));
  const inFile = new Map<string, number>();
  const postKey = (date: string, title: string) => `${date} ${nameKey(title)}`;
  const postsSeen = new Set(existing.posts.map((p) => postKey(p.date, p.title)));

  for (const x of rows) {
    const problem = (kind: Problem['kind'], message: string, blocking = false) =>
      problems.push({ row: x.row, kind, text: `Row ${x.row}: ${message}`, blocking });
    const kind = parseKind(x.type);
    const amount = kind === 'return' && x.amount !== null ? Math.abs(x.amount) : x.amount;
    if (!x.date && amount === null) {
      problem('bad-row', 'no date and no amount, so it is left out.', true);
      continue;
    }
    if (!x.date) {
      problem(
        'no-date',
        `${x.dateText ? `"${x.dateText}" is not a date we can read` : 'no date'}, so it is left out. Write it like 21/05/2026.`,
        true,
      );
      continue;
    }
    if (amount === null) {
      problem(
        'no-amount',
        `${x.amountText ? `"${x.amountText}" is not an amount we can read` : 'no amount'}, so it is left out.`,
        true,
      );
      continue;
    }
    if (amount <= 0) {
      problem('no-amount', 'the amount is not more than zero, so it is left out.', true);
      continue;
    }
    if (!kind) problem('bad-row', `"${x.type}" is not Payment, Bill or Return, so it is saved as a payment.`);

    const description = x.get('description').join(' ');
    const note = x.get('note').join(NOTE_JOIN);
    const written = x.get('category')[0];
    const guessed = written ? '' : guessCategory(description, [...existing.categories, ...categories]);
    const category = addCategory({ name: written || guessed || FALLBACK_CATEGORY, hint: '' });
    const methodText = x.get('method').join(' ');
    const method = parseMethod(methodText);
    if (method === null)
      problem('no-method', `"${methodText}" is not a payment method we know. Set GPay, PhonePe, Cash or Bank later.`);
    else if (!method && (kind ?? 'payment') === 'payment')
      problem('no-method', 'no payment method. You can set it later.');

    const name = x.get('person').join(' ').replace(/\s+/g, ' ');
    let personId: string | null = null;
    if (name) {
      const k = nameKey(name);
      personId = ids.get(k) ?? null;
      if (!personId) {
        personId = makeId();
        ids.set(k, personId);
        paidFor.set(personId, []);
        people.push({
          id: personId,
          name,
          kind: 'material',
          trade: '',
          phone: '',
          deal: null,
          createdAt: new Date(started + people.length).toISOString(),
        });
      }
      paidFor.get(personId)?.push({ description, category, amount });
    }
    // Later rows get a later time, so entries of one day keep the order of the sheet.
    const at = new Date(started + entries.length).toISOString();
    const entry: Entry = {
      id: makeId(),
      kind: kind ?? 'payment',
      date: x.date,
      description,
      category,
      amount,
      method: method ?? '',
      personId,
      note,
      photos: [],
      createdAt: at,
      updatedAt: at,
    };
    const key = entryKey(entry);
    const twin = inFile.get(key);
    if (inApp.has(key)) problem('duplicate', 'looks the same as an entry already in the app.');
    else if (twin) problem('duplicate', `looks the same as row ${twin}. Both are kept.`);
    if (!twin) inFile.set(key, x.row);
    entries.push(entry);

    for (const title of note.split(NOTE_JOIN)) {
      if (!/\bstarted\b/i.test(title) || /\bnot (yet )?started\b/i.test(title) || postsSeen.has(postKey(x.date, title)))
        continue;
      postsSeen.add(postKey(x.date, title));
      posts.push({ id: makeId(), date: x.date, title, note: '', photos: [], isStage: true, createdAt: at });
    }
  }
  for (const p of people) Object.assign(p, guessPerson(p.name, paidFor.get(p.id) ?? []));
  const total = Math.round(entries.reduce((a, e) => a + (e.kind === 'payment' ? e.amount : 0), 0) * 100) / 100;
  return { people, entries, posts, categories, problems, total };
}
