import type { Method } from '../data/types';

/** Rows whose description starts with this are examples from the template and are never imported. */
export const SAMPLE_MARK = 'SAMPLE, not imported:';
/** Separates notes that came from several columns. */
export const NOTE_JOIN = ' · ';

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DAY_MS = 86400000;
const EXCEL_EPOCH = 25569; // 1 Jan 1970 as an Excel day number

export const toSerial = (iso: string): number | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m && makeDate(+m[1], +m[2], +m[3]) ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / DAY_MS + EXCEL_EPOCH : null;
};
const fromSerial = (n: number) => new Date((Math.floor(n) - EXCEL_EPOCH) * DAY_MS).toISOString().slice(0, 10);

/** Builds YYYY-MM-DD, or null when that day does not exist (31 Feb) or the year is not believable. */
function makeDate(y: number, m: number, d: number): string | null {
  const year = y < 100 ? 2000 + y : y;
  const t = new Date(Date.UTC(year, m - 1, d));
  if (year < 1990 || year > 2100 || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null;
  return t.toISOString().slice(0, 10);
}

/** Excel day numbers, real dates, and written dates in Indian order (day first). */
export function parseDate(v: unknown, date1904 = false): string | null {
  if (v instanceof Date)
    return isNaN(v.getTime()) ? null : makeDate(v.getUTCFullYear(), v.getUTCMonth() + 1, v.getUTCDate());
  if (typeof v === 'number') {
    const n = date1904 ? v + 1462 : v;
    return n >= 32874 && n < 73416 ? fromSerial(n) : null; // 1990 to 2100
  }
  if (typeof v !== 'string') return null;
  const s = v
    .trim()
    .toLowerCase()
    .replace(/^(mon|tue|wed|thu|fri|sat|sun)[a-z]*[,.\s]+/, '')
    .replace(/[t\s,]+\d{1,2}:\d{2}.*$/, '');
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s);
  if (m) return makeDate(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})\s*[-/.\s]\s*(\d{1,2})\s*[-/.\s]\s*(\d{4}|\d{2})$/.exec(s);
  if (m) return makeDate(+m[3], +m[2], +m[1]);
  const month = (w: string) => MONTHS.indexOf(w.slice(0, 3)) + 1;
  m = /^(\d{1,2})(?:st|nd|rd|th)?[-/.,\s]*([a-z]{3,9})[-/.,\s]*(\d{4}|\d{2})$/.exec(s);
  if (m) return month(m[2]) ? makeDate(+m[3], month(m[2]), +m[1]) : null;
  m = /^([a-z]{3,9})[-/.\s]*(\d{1,2})(?:st|nd|rd|th)?[-/.,\s]+(\d{4})$/.exec(s);
  if (m) return month(m[1]) ? makeDate(+m[3], month(m[1]), +m[2]) : null;
  return /^\d{5}(\.\d+)?$/.test(s) ? parseDate(Number(s), date1904) : null;
}

const SCALE: Record<string, number> = { k: 1e3, l: 1e5, c: 1e7 };
/** Numbers, or text such as "₹1,02,500", "Rs. 500/-" and "1.5 lakh". Null when it is not clearly one amount. */
export function parseAmount(v: unknown): number | null {
  if (typeof v === 'number') return isFinite(v) ? Math.round(v * 100) / 100 : null;
  if (typeof v !== 'string') return null;
  let s = v
    .toLowerCase()
    .replace(/[\s\u00a0]/g, '')
    .replace(/₹|rs\.?|inr|rupees?/g, '')
    .replace(/\/[-=]?$/, '')
    .replace(/[−–]/g, '-');
  const minus = /^\(.*\)$/.test(s) || /^-|-$/.test(s);
  s = s.replace(/^[(-]+|[)-]+$/g, '');
  const m = /^(\d+|\d{1,3}(?:,\d{2,3})*,\d{3})?(\.\d+)?(k|l|lakhs?|lacs?|crores?|cr)?$/.exec(s);
  if (!m || (!m[1] && !m[2])) return null;
  const n = Number((m[1] ?? '0').replace(/,/g, '') + (m[2] ?? '')) * (m[3] ? SCALE[m[3][0]] : 1);
  return (Math.round(n * 100) / 100) * (minus ? -1 : 1);
}

/** Null when something is written that we do not know. */
export function parseMethod(s: string): Method | null {
  if (!s.trim()) return '';
  if (/phone\s?pe/i.test(s)) return 'PhonePe';
  if (/g[\s-]?pay|google\s?pay|upi|paytm|bhim/i.test(s)) return 'GPay';
  if (/cash/i.test(s)) return 'Cash';
  return /bank|neft|rtgs|imps|transfer|cheque|check|chq|card|online/i.test(s) ? 'Bank' : null;
}

/** Same key for "Ravi", " ravi " and "RAVI". */
export const nameKey = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
