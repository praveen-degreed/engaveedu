/** Reads what a person typed: "16,250", "₹16250.50". Null when it is not a plain positive number. */
export function parseNumber(text: string, decimals = 2): number | null {
  const t = text.replace(/[₹,\s]/g, '');
  if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  if ((t.split('.')[1] ?? '').length > decimals) return null;
  return Number(t);
}

export const round2 = (n: number) => Math.round(n * 100) / 100;

export const percent = (part: number, whole: number) => (whole > 0 ? `${((part / whole) * 100).toFixed(1)}%` : '0%');

export const cleanName = (s: string) => s.trim().replace(/\s+/g, ' ');

export const sameName = (a: string, b: string) => cleanName(a).toLowerCase() === cleanName(b).toLowerCase();

/** "1,20,000" gives 120000, empty gives 0, anything that is not a number gives null. */
export function readNumber(t: string): number | null {
  const x = t.replace(/[₹,\s]/g, '');
  return x === '' ? 0 : /^(\d+\.?\d*|\.\d+)$/.test(x) ? Number(x) : null;
}
