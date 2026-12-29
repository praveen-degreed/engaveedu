import { dateLong, dateShort, isoDate, today } from './format';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Built from local numbers: new Date('YYYY-MM-DD') would be read as UTC and can land on the day before. */
export const localDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const yesterday = () => {
  const d = new Date();
  return isoDate(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1));
};

/** Mon, Tue and so on. */
export const weekday = (iso: string) => DAYS[localDate(iso).getDay()];

export function dayLabel(iso: string): string {
  const now = today();
  if (iso === now) return 'Today';
  if (iso === yesterday()) return 'Yesterday';
  return `${weekday(iso)} ${iso.slice(0, 4) === now.slice(0, 4) ? dateShort(iso) : dateLong(iso)}`;
}
