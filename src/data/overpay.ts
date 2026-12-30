import { isCounted, progressOf } from './agreement';
import { rupees } from './format';
import { round2 } from './input';
import { balance } from './ledger';
import type { AppData } from './types';

export interface Overpay {
  title: string;
  text: string;
  /** what can be paid now without paying early. 0 when nothing is finished */ now: number;
}
/** Warns before a payment goes past the finished work. Null when it does not, or when there is no agreement. */
export function overpayOf(
  d: AppData,
  x: { personId: string | null; amount: number | null; date: string; category: string; entryId?: string },
): Overpay | null {
  const p = d.people.find((y) => y.id === x.personId);
  if (!p?.agreement || !x.amount || !isCounted(p.agreement, x)) return null;
  // While a payment is being changed, its old amount must not count.
  const b = balance(
    d.entries.filter((e) => e.personId === p.id && e.id !== x.entryId),
    p,
  );
  const paid = round2(b.against + x.amount);
  if (paid <= b.finished) return null;
  const price = round2(b.agreed + b.bills - b.returns);
  const now = b.due;
  if (paid > price)
    return {
      title: `${rupees(round2(paid - price))} more than the full price`,
      text: `The full price is ${rupees(price)}. With this you will have paid ${rupees(paid)}.`,
      now,
    };
  const next = progressOf(p.agreement).now;
  return {
    title: `${rupees(Math.min(x.amount, round2(paid - b.finished)))} more than the finished work`,
    text: `Finished work is ${rupees(b.finished)}. With this you will have paid ${rupees(paid)}.${next ? ` "${next}" is not finished yet.` : ''}`,
    now,
  };
}
