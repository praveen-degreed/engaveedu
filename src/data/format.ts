const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** Indian digit grouping: 1234567 -> ₹12,34,567. Done by hand because Hermes may lack the en-IN locale. */
export function rupees(n: number): string {
  const neg = n < 0;
  const [i, f] = Math.abs(Math.round(n * 100) / 100)
    .toString()
    .split('.');
  const head = i.slice(0, -3);
  const s = head ? head.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + i.slice(-3) : i;
  return `${neg ? '−' : ''}₹${s}${f ? '.' + f.padEnd(2, '0') : ''}`;
}
/** Short form for tiles: ₹12.6 L, ₹1.2 Cr, or the full number under one lakh. */
export const rupeesShort = (n: number) =>
  n >= 1e7 ? `₹${(n / 1e7).toFixed(1)} Cr` : n >= 1e5 ? `₹${(n / 1e5).toFixed(1)} L` : rupees(n);
export const dateLong = (d: string) => {
  const [y, m, x] = d.split('-').map(Number);
  return `${x} ${MON[m - 1]} ${y}`;
};
export const dateShort = (d: string) => {
  const [, m, x] = d.split('-').map(Number);
  return `${x} ${MON[m - 1]}`;
};
export const monthName = (k: string) => MON[Number(k.slice(5, 7)) - 1];
/** "2026-12" as December 2026. */
export const monthLong = (k: string) =>
  `${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][Number(k.slice(5, 7)) - 1]} ${k.slice(0, 4)}`;
export const isoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => isoDate(new Date());
/** A moment in local time: 28 Dec 2026, 4:05 pm. */
export const when = (iso: string) => {
  const d = new Date(iso);
  return `${dateLong(isoDate(d))}, ${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${d.getHours() < 12 ? 'am' : 'pm'}`;
};
