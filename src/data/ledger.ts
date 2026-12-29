import type { AppData, Entry, EntryKind, Person } from './types';

export const KIND_LABEL: Record<EntryKind, string> = { payment: 'Payment', bill: 'Bill', return: 'Return' };
const sum = (e: Entry[]) => e.reduce((a, x) => a + x.amount, 0);
export const payments = (e: Entry[]) => e.filter((x) => x.kind === 'payment');
/** Money actually paid. This is the "Total spend" of the Excel dashboard: bills are not spending until paid. */
export const totalSpent = (d: AppData) => sum(payments(d.entries));
export interface Balance {
  agreed: number;
  bills: number;
  returns: number;
  /** payments that count against the agreed price and bills */ against: number;
  due: number;
}
/**
 * What is still owed, given one person's entries.
 * With an agreed price, every payment counts against it. Without one, payments made before the first bill
 * are taken as settled on the spot, so years of plain payments never cancel a new bill.
 */
export function balance(mine: Entry[], p: Person): Balance {
  const agreed = p.deal?.agreed ?? 0;
  const bills = mine.filter((e) => e.kind === 'bill');
  const returns = sum(mine.filter((e) => e.kind === 'return'));
  const after = (a: Entry, b: Entry) => a.date > b.date || (a.date === b.date && a.createdAt > b.createdAt);
  const first = bills.reduce<Entry | null>((f, b) => (!f || after(f, b) ? b : f), null);
  const against = sum(payments(mine).filter((e) => agreed > 0 || (first !== null && after(e, first))));
  return { agreed, bills: sum(bills), returns, against, due: Math.max(0, agreed + sum(bills) - returns - against) };
}
export interface Ledger {
  paid: number;
  billed: number;
  against: number;
  due: number;
  count: number;
}
/** What a person was paid and is owed. Nothing is owed unless a price was agreed or a bill was recorded. */
export function ledger(d: AppData, p: Person): Ledger {
  const mine = d.entries.filter((e) => e.personId === p.id);
  const paid = sum(payments(mine));
  const b = balance(mine, p);
  return { paid, billed: b.agreed + b.bills - b.returns, against: b.against, due: b.due, count: mine.length };
}
export const totalDue = (d: AppData) => d.people.reduce((a, p) => a + ledger(d, p).due, 0);
export function groupTotals(e: Entry[], key: (x: Entry) => string): { key: string; total: number }[] {
  const m = new Map<string, number>();
  for (const x of payments(e)) m.set(key(x), (m.get(key(x)) ?? 0) + x.amount);
  return [...m].map(([k, total]) => ({ key: k, total })).sort((a, b) => b.total - a.total);
}
/** One row per calendar month from first to last payment, oldest first, including months with no spending. */
export function byMonth(e: Entry[]): { month: string; labour: number; other: number }[] {
  const p = payments(e);
  if (!p.length) return [];
  const keys = p.map((x) => x.date.slice(0, 7)).sort();
  const out: { month: string; labour: number; other: number }[] = [];
  let [y, m] = keys[0].split('-').map(Number);
  const last = keys[keys.length - 1];
  for (;;) {
    const k = `${y}-${String(m).padStart(2, '0')}`;
    const inM = p.filter((x) => x.date.startsWith(k));
    const lab = sum(inM.filter((x) => x.category === 'Labour'));
    out.push({ month: k, labour: lab, other: sum(inM) - lab });
    if (k >= last) return out;
    if (++m > 12) {
      m = 1;
      y++;
    }
  }
}
