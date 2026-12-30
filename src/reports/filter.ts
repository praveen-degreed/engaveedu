import { dateLong, dateShort, rupees } from '../data/format';
import type { AppData, Entry, Method } from '../data/types';
import { categoryOf, escapeHtml, paidFor, STATEMENT_CSS } from './statement';
import { weekday } from '../data/days';

export type Way = 'all' | Exclude<Method, ''> | 'none' | 'bills';
export const WAYS: { value: Way; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'bills', label: 'Bills' },
  { value: 'Cash', label: 'Cash' },
  { value: 'GPay', label: 'GPay' },
  { value: 'PhonePe', label: 'PhonePe' },
  { value: 'Bank', label: 'Bank' },
  { value: 'none', label: 'No method' },
];
/** Empty parts mean "all". Dates are included on both ends. */
export interface Filter {
  from: string | null;
  to: string | null;
  who: string | null;
  cats: string[];
  way: Way;
  q: string;
}
const namesOf = (d: AppData) => new Map(d.people.map((p) => [p.id, p.name]));

/** What the search box looks in. */
export const searchText = (e: Entry, person: string | undefined) =>
  [e.description, person, e.category, e.note, e.upiRef, e.amount, rupees(e.amount), dateLong(e.date)]
    .join(' ')
    .toLowerCase();
export const wordsOf = (q: string) => q.toLowerCase().split(/\s+/).filter(Boolean);
/** Only payments have a method, so choosing one leaves bills and returns out. "bills" is the opposite: what is owed and sent back. */
export const wayFits = (e: Entry, way: Way) =>
  way === 'all' ||
  (way === 'bills' ? e.kind !== 'payment' : e.kind === 'payment' && e.method === (way === 'none' ? '' : way));
const WAY_TEXT: Record<Way, string> = {
  all: '',
  none: 'No payment method',
  bills: 'Bills and returns',
  Cash: 'Paid by Cash',
  GPay: 'Paid by GPay',
  PhonePe: 'Paid by PhonePe',
  Bank: 'Paid by Bank',
};

export function applyFilter(d: AppData, f: Filter): Entry[] {
  const names = namesOf(d);
  const words = wordsOf(f.q);
  return d.entries.filter(
    (e) =>
      (!f.from || e.date >= f.from) &&
      (!f.to || e.date <= f.to) &&
      (!f.who || e.personId === f.who) &&
      (!f.cats.length || f.cats.includes(categoryOf(e))) &&
      wayFits(e, f.way) &&
      (!words.length || ((t) => words.every((w) => t.includes(w)))(searchText(e, names.get(e.personId ?? '')))),
  );
}
/** Written on the export, so a part is never taken for everything. Empty when nothing is left out. */
export function describeFilter(d: AppData, f: Filter): string {
  return [
    f.who && `Paid to ${namesOf(d).get(f.who) ?? 'No name'}`,
    f.cats.length && `Category: ${f.cats.join(', ')}`,
    f.from && f.to ? `${dateLong(f.from)} to ${dateLong(f.to)}` : '',
    WAY_TEXT[f.way],
    f.q.trim() && `Search: ${f.q.trim()}`,
  ]
    .filter(Boolean)
    .join(' · ');
}
export function exportTitle(d: AppData, f: Filter): string {
  return [
    d.house.name,
    f.who && namesOf(d).get(f.who),
    f.cats.length === 1 ? f.cats[0] : f.cats.length ? `${f.cats.length} categories` : '',
    f.way !== 'all' && (f.way === 'none' ? 'No method' : f.way === 'bills' ? 'Bills' : f.way),
    f.from && f.to && `${dateLong(f.from)} to ${dateLong(f.to)}`,
  ]
    .filter(Boolean)
    .join(' ');
}
/** The chosen entries with only the people they name. Notes are private, so they are left out unless asked for. */
export function pickData(d: AppData, list: Entry[], notes: boolean): AppData {
  const used = new Set(list.map((e) => e.personId));
  return {
    ...d,
    posts: [],
    people: d.people.filter((p) => used.has(p.id)),
    entries: notes ? list : list.map((e) => ({ ...e, note: '' })),
  };
}
export function totalsOf(list: Entry[]) {
  const t = { payment: 0, bill: 0, return: 0 };
  for (const e of list) t[e.kind] += e.amount;
  return t;
}

/** A4 list of the chosen entries, oldest first. */
export function listHtml(d: AppData, about: string, madeOn: string): string {
  const h = escapeHtml;
  const names = namesOf(d);
  const t = totalsOf(d.entries);
  const kinds = paidFor(d.entries);
  const list = d.entries
    .map((e, i) => ({ e, i }))
    .sort((a, b) =>
      a.e.date !== b.e.date
        ? a.e.date < b.e.date
          ? -1
          : 1
        : a.e.createdAt !== b.e.createdAt
          ? a.e.createdAt < b.e.createdAt
            ? -1
            : 1
          : b.i - a.i,
    )
    .map((x) => x.e);
  const days = new Map<string, Entry[]>();
  for (const e of list) days.set(e.date, [...(days.get(e.date) ?? []), e]);
  const line = (e: Entry, first: boolean) => {
    const what = e.description.trim() || e.category || 'Payment';
    const more = [
      e.category.toLowerCase() === what.toLowerCase() ? '' : e.category,
      e.kind === 'payment' ? e.method : e.kind === 'bill' ? 'Bill' : 'Returned',
    ]
      .filter(Boolean)
      .join(' · ');
    return `<tr class="${first ? 'first' : ''} ${e.kind}"><td>${first ? `<b>${dateLong(e.date)}</b><small>${weekday(e.date)}</small>` : ''}</td><td>${h(what)}${more ? `<small>${h(more)}</small>` : ''}${e.note.trim() ? `<small>Note: ${h(e.note.trim())}</small>` : ''}</td><td>${h(names.get(e.personId ?? '') ?? '')}</td><td class="n">${rupees(e.kind === 'return' ? -e.amount : e.amount)}</td></tr>`;
  };
  const rows = [...days]
    .map(([day, es]) => {
      const paid = es.filter((e) => e.kind === 'payment');
      return `<tbody>${es.map((e, i) => line(e, i === 0)).join('')}${paid.length > 1 ? `<tr class="day"><td></td><td>Paid on ${dateShort(day)}</td><td></td><td class="n">${rupees(totalsOf(paid).payment)}</td></tr>` : ''}</tbody>`;
    })
    .join('');
  const end = [
    ...(kinds.length > 1 ? kinds.map((c) => [`For ${c.name}`, c.paid, '']) : []),
    ['Total paid', t.payment, 'strong'],
    ...(t.bill ? [['Bills', t.bill, '']] : []),
    ...(t.return ? [['Returns', -t.return, '']] : []),
  ] as [string, number, string][];
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>${STATEMENT_CSS}</style></head><body><h1>${h(d.house.name || 'House')} payments</h1><p>${list.length} ${list.length === 1 ? 'entry' : 'entries'}</p>${about ? `<p><b>Only: ${h(about)}</b></p>` : ''}
<table><colgroup><col style="width:20%"><col><col style="width:25%"><col style="width:18%"></colgroup><thead><tr><th>Date</th><th>For</th><th>Paid to</th><th class="n">Amount</th></tr></thead>${rows}</table>
<div class="end"><table>${end.map(([k, v, c]) => `<tr class="${c}"><td>${h(k)}</td><td class="n">${rupees(v)}</td></tr>`).join('')}</table></div><footer>Made on ${dateLong(madeOn)} with EngaVeedu</footer></body></html>`;
}
