import { dateLong, dateShort, isoDate, rupees } from '../data/format';
import { balance } from '../data/ledger';
import type { AppData, Entry, Person } from '../data/types';
import { weekday } from '../data/days';

export type Period = 'all' | 'month' | 'last' | 'three' | 'custom';
export interface Options {
  from: string | null;
  to: string | null;
  /** bills, returns, agreed price and balance */ money: boolean;
  notes: boolean;
  /** only payments in these categories; empty or missing means all */ only?: string[];
}
/** running is the total paid so far including this payment; null for bills and returns, which are not money paid. */
export interface Line {
  id: string;
  kind: Entry['kind'];
  what: string;
  /** shown only when it says more than `what` */ category: string;
  how: string;
  note: string;
  amount: number;
  running: number | null;
}
export interface Day {
  date: string;
  lines: Line[];
  paid: number;
  /** the "day total" line, only when several payments fall on one day */ showTotal: boolean;
}
export interface Summary {
  agreed: number;
  billed: number;
  returned: number;
  /** payments that count against the price and bills */ against: number;
  toPay: number | null;
  /** with an agreement: work finished by the end of the period, and what is left of everything */ work?: {
    finished: number;
    left: number;
  };
}
export interface Statement {
  house: string;
  person: string;
  from: string | null;
  to: string | null;
  days: Day[];
  lineCount: number;
  opening: number;
  /** paid inside the period */ paid: number;
  /** paid up to the end of the period */ totalPaid: number;
  summary: Summary | null;
  /** the chosen categories, empty when everything is shown */ only: string[];
  /** what the money paid in the period was for, largest first */ byCategory: {
    name: string;
    paid: number;
    count: number;
  }[];
}
export interface StatementPage {
  days: Day[];
  carried: number;
  no: number;
  of: number;
}

export const NO_CATEGORY = 'No category';
export const categoryOf = (e: Entry) => e.category.trim() || NO_CATEGORY;
/** What payments were for, largest first. */
export function paidFor(e: Entry[]) {
  const m = new Map<string, { name: string; paid: number; count: number }>();
  for (const x of e)
    if (x.kind === 'payment') {
      const c = m.get(categoryOf(x)) ?? { name: categoryOf(x), paid: 0, count: 0 };
      c.paid += x.amount;
      c.count++;
      m.set(c.name, c);
    }
  return [...m.values()].sort((a, b) => b.paid - a.paid);
}
const sum = (e: Entry[]) => e.reduce((a, x) => a + x.amount, 0);

/** First and last day of a period, worked out from local year, month and day. */
export function periodRange(
  p: Exclude<Period, 'custom'>,
  todayIso: string,
): { from: string | null; to: string | null } {
  if (p === 'all') return { from: null, to: null };
  const [y, m, d] = todayIso.split('-').map(Number);
  if (p === 'month') return { from: isoDate(new Date(y, m - 1, 1)), to: todayIso };
  if (p === 'last') return { from: isoDate(new Date(y, m - 2, 1)), to: isoDate(new Date(y, m - 1, 0)) };
  const lastDay = new Date(y, m - 3, 0).getDate(); // 31 May goes back to 28 or 29 Feb, not into March
  return { from: isoDate(new Date(y, m - 4, Math.min(d, lastDay))), to: todayIso };
}

export function buildStatement(d: AppData, p: Person, o: Options): Statement {
  // An agreed price or a bill covers all of a person's work, so what is still to pay cannot be worked out from some categories only.
  const only = o.only ?? [];
  const money = o.money && !only.length;
  // The store keeps newest first, so for equal times the later position is the older entry.
  const mine = d.entries
    .map((e, i) => ({ e, i }))
    .filter(
      (x) => x.e.personId === p.id && (!only.length || (x.e.kind === 'payment' && only.includes(categoryOf(x.e)))),
    )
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
  const upTo = mine.filter((e) => !o.to || e.date <= o.to);
  const inside = upTo.filter((e) => !o.from || e.date >= o.from);
  const opening = sum(upTo.filter((e) => e.kind === 'payment' && !!o.from && e.date < o.from));
  const days: Day[] = [];
  let running = opening;
  let lineCount = 0;
  for (const e of inside) {
    if (e.kind !== 'payment' && !money) continue;
    if (e.kind === 'payment') running += e.amount;
    let day = days[days.length - 1];
    if (!day || day.date !== e.date) {
      day = { date: e.date, lines: [], paid: 0, showTotal: false };
      days.push(day);
    }
    const what =
      e.description.trim() || e.category || (e.kind === 'payment' ? 'Payment' : e.kind === 'bill' ? 'Bill' : 'Return');
    day.lines.push({
      id: e.id,
      kind: e.kind,
      what,
      category: e.category.trim().toLowerCase() === what.toLowerCase() ? '' : e.category.trim(),
      how: e.kind === 'payment' ? e.method : e.kind === 'bill' ? 'Bill' : 'Returned',
      note: o.notes ? e.note.trim() : '',
      amount: e.amount,
      running: e.kind === 'payment' ? running : null,
    });
    if (e.kind === 'payment') day.paid += e.amount;
    lineCount++;
  }
  for (const x of days) x.showTotal = x.lines.filter((l) => l.kind === 'payment').length > 1;
  const { agreed, bills: billed, returns: returned, against, due, finished, left } = balance(upTo, p, o.to); // the same rule as the rest of the app
  return {
    house: d.house.name.trim(),
    person: p.name,
    from: o.from ?? days[0]?.date ?? null,
    to: o.to ?? days[days.length - 1]?.date ?? null,
    days,
    lineCount,
    opening,
    paid: running - opening,
    totalPaid: running,
    only,
    byCategory: paidFor(inside),
    summary:
      money && (agreed > 0 || billed > 0 || returned > 0)
        ? {
            agreed,
            billed,
            returned,
            against,
            toPay: agreed + billed - returned > 0 ? due : null,
            ...(p.agreement && { work: { finished, left } }),
          }
        : null,
  };
}

/** Splits a long statement into pictures of about `size` lines. A day stays together unless it is very long. */
export function splitPages(s: Statement, size = 25): StatementPage[] {
  const pages: Omit<StatementPage, 'of'>[] = [];
  let carried = s.opening;
  let run = s.opening;
  const per = Math.ceil(s.lineCount / Math.max(1, Math.ceil(s.lineCount / size)));
  let days: Day[] = [];
  let n = 0;
  const cut = () => {
    pages.push({ days, carried, no: pages.length + 1 });
    days = [];
    n = 0;
    carried = run;
  };
  for (const d of s.days) {
    let part: Line[] = [];
    d.lines.forEach((l, i) => {
      const end = i === d.lines.length - 1;
      part.push(l);
      n++;
      if (l.running !== null) run = l.running;
      if (end || n >= size + 5) {
        days.push({ ...d, lines: part, showTotal: end && d.showTotal });
        part = [];
      }
      if ((end && n >= per) || n >= size + 5) cut();
    });
  }
  if (days.length || !pages.length) cut();
  return pages.map((p) => ({ ...p, of: pages.length }));
}

export const periodText = (s: Statement) =>
  !s.from || !s.to ? '' : s.from === s.to ? dateLong(s.from) : `${dateLong(s.from)} to ${dateLong(s.to)}`;
/** The lines under the list. Shared by the picture and the PDF, so both always say the same. */
export function totals(s: Statement, period: boolean): { label: string; value: string; strong?: boolean }[] {
  const out: { label: string; value: string; strong?: boolean }[] = [];
  if (period) out.push({ label: 'Paid before this period', value: rupees(s.opening) });
  if (s.byCategory.length > 1)
    for (const c of s.byCategory) out.push({ label: `For ${c.name}`, value: rupees(c.paid) });
  if (period) out.push({ label: 'Paid in this period', value: rupees(s.paid) });
  out.push({
    label: s.only.length === 1 ? `Total paid for ${s.only[0]}` : s.only.length ? 'Total paid for these' : 'Total paid',
    value: rupees(s.totalPaid),
    strong: true,
  });
  const m = s.summary;
  if (!m) return out;
  if (m.agreed > 0) out.push({ label: 'Agreed price', value: rupees(m.agreed) });
  if (m.billed > 0) out.push({ label: m.agreed > 0 ? 'Extra bills' : 'Bills', value: rupees(m.billed) });
  if (m.returned > 0) out.push({ label: 'Returns', value: rupees(-m.returned) });
  if (m.work) out.push({ label: 'Work finished', value: rupees(m.work.finished) });
  // Said only when some payments came before the bills; otherwise the sum above already explains itself.
  if (m.toPay !== null && m.against !== s.totalPaid)
    out.push({ label: m.work ? 'Paid for this agreement' : 'Paid after the first bill', value: rupees(m.against) });
  if (m.toPay !== null)
    out.push({
      label: `${m.work ? 'To pay now' : 'Still to pay'}${period && s.to ? ` on ${dateShort(s.to)}` : ''}`,
      value: rupees(m.toPay),
      strong: true,
    });
  if (m.work) out.push({ label: 'Left in total', value: rupees(m.work.left) });
  return out;
}

/** Said at the top, so a part is never taken for the full amount. */
export const onlyText = (s: Statement) => (s.only.length ? `Only payments for: ${s.only.join(', ')}` : '');
/** Category and method under each line. */
export const lineInfo = (l: Line) => [l.category, l.how].filter(Boolean).join(' · ');
export const escapeHtml = (t: string) =>
  t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
/** A4 page look, shared with the export list. */
export const STATEMENT_CSS = `
@page{size:A4;margin:14mm}*{box-sizing:border-box}body{margin:0;font:11pt/1.4 "Noto Sans","Noto Sans Tamil",sans-serif;color:#0B1533;-webkit-print-color-adjust:exact;font-variant-numeric:tabular-nums}
h1{font-size:19pt;margin:0 0 2pt;overflow-wrap:anywhere}p{margin:0;color:#5A6788}table{width:100%;border-collapse:collapse;margin-top:12pt;table-layout:fixed}thead{display:table-header-group}
tr,tbody{page-break-inside:avoid;break-inside:avoid}th{background:#0F2350;color:#fff;text-align:left;font-size:9.5pt;padding:6pt}td{padding:6pt;vertical-align:top;overflow-wrap:anywhere}.first td{border-top:1px solid #C3D0EA}
small{display:block;color:#5A6788;font-size:9pt}.n{text-align:right;white-space:nowrap}.run,.bill .n,.return .n{color:#5A6788}.day td{font-weight:700;background:#F3F6FC}
.end{margin-top:14pt;margin-left:auto;width:62%;page-break-inside:avoid;break-inside:avoid}.end table{margin:0}.end td{border-top:1px solid #C3D0EA}.strong td{font-weight:700;font-size:12.5pt}footer{margin-top:16pt;color:#5A6788;font-size:9pt}
`;
export function statementHtml(s: Statement, period: boolean, madeOn: string): string {
  const h = escapeHtml;
  // One tbody per day, so a day moves to the next page whole instead of leaving lines without a date.
  const rows = s.days
    .map(
      (d) =>
        '<tbody>' +
        d.lines
          .map(
            (l, i) =>
              `<tr class="${i === 0 ? 'first' : ''} ${l.kind}"><td>${i === 0 ? `<b>${dateLong(d.date)}</b><small>${weekday(d.date)}</small>` : ''}</td><td>${h(l.what)}${lineInfo(l) ? `<small>${h(lineInfo(l))}</small>` : ''}${l.note ? `<small>Note: ${h(l.note)}</small>` : ''}</td><td class="n">${rupees(l.kind === 'return' ? -l.amount : l.amount)}</td><td class="n run">${l.running === null ? '' : rupees(l.running)}</td></tr>`,
          )
          .join('') +
        (d.showTotal
          ? `<tr class="day"><td></td><td>Paid on ${dateShort(d.date)}</td><td class="n">${rupees(d.paid)}</td><td></td></tr>`
          : '') +
        '</tbody>',
    )
    .join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>${STATEMENT_CSS}</style></head><body><h1>Payments to ${h(s.person)}</h1>${s.house ? `<p>House: ${h(s.house)}</p>` : ''}<p>${periodText(s)}</p>${s.only.length ? `<p><b>${h(onlyText(s))}</b></p>` : ''}
<table><colgroup><col style="width:20%"><col><col style="width:19%"><col style="width:20%"></colgroup><thead><tr><th>Date</th><th>For</th><th class="n">Amount</th><th class="n">Paid so far</th></tr></thead>${period && s.opening > 0 ? `<tbody><tr class="day"><td></td><td>Paid before this period</td><td></td><td class="n">${rupees(s.opening)}</td></tr></tbody>` : ''}${rows}</table>
<div class="end"><table>${totals(s, period)
    .map((t) => `<tr class="${t.strong ? 'strong' : ''}"><td>${h(t.label)}</td><td class="n">${t.value}</td></tr>`)
    .join('')}</table></div>
<footer>Made on ${dateLong(madeOn)} with EngaVeedu</footer></body></html>`;
}
