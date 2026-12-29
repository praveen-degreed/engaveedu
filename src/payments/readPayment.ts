import type { TextLine } from '../../modules/read-text';
import type { Method } from '../data/types';
import { parseDate } from '../excel/parse';

/** What a payment screenshot from Google Pay, PhonePe or another UPI app says. Empty parts could not be read. */
export interface PaymentRead {
  amount: number | null;
  /** false: the amount was hard to read, so the person must look at it */
  sure: boolean;
  date: string | null;
  /** the name as the payment app shows it */
  name: string;
  /** the 12 digit number that every UPI payment has */
  upiRef: string;
  method: Method;
  /** anything other than paid must not be saved without a question */
  state: 'paid' | 'failed' | 'pending' | 'received';
}

/** "₹7,840", "7,840" and "z7,840": up to three marks, then one number. */
const AMOUNT = /^\D{0,3}?(\d[\d,. ]*)$/;
/** Payment apps always write commas the Indian way, so a long number without them is something else. */
const WELL_WRITTEN = /^(\d{1,3}|\d{1,2}(,\d{2})*,\d{3})(\.\d{1,2})?$/;

const toNumber = (t: string) => Number(t.replace(/,/g, ''));
const isAmount = (t: string) => WELL_WRITTEN.test(t) && !/^0\d|^0,/.test(t) && toNumber(t) > 0;
/** The number in a line. A comma is sometimes read as a point: "7.840". */
const numberIn = (t: string) =>
  (AMOUNT.exec(t.trim())?.[1] ?? '')
    .replace(/ /g, '')
    .replace(/\.(?=\d{3}(\D|$))/g, ',')
    .replace(/[,.]$/, '');

interface Reading {
  /** the number as it was read first */
  seen: string;
  value: number;
  sure: boolean;
  height: number;
}
/**
 * The rupee sign is not known to the reader: it is left out, or read as a letter or a digit. The line was therefore
 * read a second time without its first mark, and the two are compared.
 */
function readAmount(line: TextLine): Reading | null {
  const text = line.text.trim();
  const seen = numberIn(text);
  if (!seen) return null;
  const rest = numberIn(line.rest ?? '');
  const as = (t: string, sure: boolean): Reading => ({ seen, value: toNumber(t), sure, height: line.height });
  if (!/^\d/.test(text)) return isAmount(seen) ? as(seen, true) : null; // the mark before it was the sign
  if (rest === seen) return isAmount(seen) ? as(seen, true) : null; // the sign was left out
  // The sign was read as the first digit, or the sign and the first digit touch each other.
  if (seen.slice(1).replace(/^,/, '') === rest && isAmount(rest)) return as(rest, !isAmount(seen));
  return isAmount(seen) ? as(seen, /^0/.test(rest)) : null;
}

function findAmount(lines: TextLine[]): { amount: number | null; sure: boolean } {
  const all = lines
    .map(readAmount)
    .filter((x) => x !== null)
    .sort((a, b) => b.height - a.height);
  if (!all.length) return { amount: null, sure: false };
  const sure = all.filter((x) => x.sure);
  if (sure.length) return { amount: sure[0].value, sure: sure.every((x) => x.value === sure[0].value) };
  // The amount is written twice in PhonePe. Two different readings that lead to the same number confirm each other.
  const best = all.find((a) => all.some((b) => b.seen !== a.seen && b.value === a.value));
  return { amount: (best ?? all[0]).value, sure: !!best };
}

/** "29 Dec 2026" or "Dec 29, 2026" anywhere in the picture, but never a day that is still to come. */
function findDate(lines: TextLine[], today: string): string | null {
  for (const l of lines) {
    const m = /\b(\d{1,2}(?:st|nd|rd|th)?[\s-]*[a-z]{3,9}[\s,-]*\d{4}|[a-z]{3,9}\s*\d{1,2},?\s*\d{4})\b/i.exec(l.text);
    const day = m && parseDate(m[1]);
    if (day && day <= today) return day;
  }
  return null;
}

const REF_LABEL = /\b(utr|upi ref|upi transaction id|bank ref|rrn)/i;
function findRef(lines: TextLine[]): string {
  const refIn = (t: string) => {
    const m = /(?:^|[^+\d])(\d{12})(?!\d)/.exec(t.replace(/(\d) (?=\d)/g, '$1'));
    return m?.[1] ?? '';
  };
  // The label and its number can be on one line or on two.
  for (const [i, l] of lines.entries())
    if (REF_LABEL.test(l.text)) {
      const found =
        refIn(l.text) ||
        lines
          .slice(i + 1, i + 3)
          .map((x) => refIn(x.text))
          .find(Boolean);
      if (found) return found;
    }
  return lines.map((l) => refIn(l.text)).find(Boolean) ?? '';
}

const NOT_NAME = /@|\d{4}|[₹:|]|transaction|transfer|details|banking|debited|powered|upi\b/i;
const cleanUp = (s: string) =>
  s
    .replace(/[₹\d,.\s]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
function findName(lines: TextLine[]): string {
  for (const [i, l] of lines.entries()) {
    const text = l.text.trim();
    const beside = /^(?:paid |sent |transferred )?to\s*:?\s+(.+)$/i.exec(text) ?? /^to:(.+)$/i.exec(text);
    if (beside && !NOT_NAME.test(beside[1])) return cleanUp(beside[1]);
    if (!/^(paid|sent|transferred|payment)?\s*to\s*:?$/i.test(text)) continue;
    // Below "Paid to": one name, on one line or more. The round picture beside it holds one or two letters.
    const name: string[] = [];
    let last = l;
    for (const x of lines.slice(i + 1)) {
      if (x.text.trim().length <= 2 || numberIn(x.text)) continue;
      if (NOT_NAME.test(x.text) || x.top - last.top > x.height * 3.2 || name.length === 3) break;
      name.push(x.text.trim());
      last = x;
    }
    if (name.length) return cleanUp(name.join(' '));
  }
  return '';
}

function findMethod(all: string): Method {
  // The person who was paid may use another app, and its name is then in the picture too. So the app's own words come first.
  if (/google transaction id/i.test(all)) return 'GPay';
  if (/transaction (successful|failed|pending)|\bT\d{18,}/i.test(all)) return 'PhonePe';
  if (/\bpaytm\b|\bbhim\b/i.test(all)) return '';
  if (/phone\s?pe/i.test(all)) return 'PhonePe';
  return /google pay|\bg\s?pay\b/i.test(all) ? 'GPay' : '';
}

function findState(lines: TextLine[]): PaymentRead['state'] {
  const short = lines.map((l) => l.text.trim()).filter((t) => t.length <= 45);
  const has = (r: RegExp) => short.some((t) => r.test(t));
  if (has(/\b(failed|declined|unsuccessful|cancelled)\b/i)) return 'failed';
  if (has(/\b(pending|processing|in progress)\b/i)) return 'pending';
  // "From: my name" is in every payment, but "From Selvam" at the top means that money came in.
  if (has(/^(received from|credited to|money received|payment received)/i)) return 'received';
  return has(/^from [^:]+$/i) && !has(/^(paid |sent )?to [^:]+$/i) ? 'received' : 'paid';
}

export function readPayment(found: TextLine[], today: string): PaymentRead {
  const lines = [...found].sort((a, b) => a.top - b.top || a.left - b.left);
  const { amount, sure } = findAmount(lines);
  return {
    amount,
    sure,
    date: findDate(lines, today),
    name: findName(lines),
    upiRef: findRef(lines),
    method: findMethod(lines.map((l) => l.text).join('\n')),
    state: findState(lines),
  };
}
