import { Alert, Platform, ToastAndroid } from 'react-native';
import { dateLong, dateShort, isoDate, today } from '../../../data/format';
import { deletePhoto } from '../../../data/photos';
import { getData } from '../../../data/store';
import type { EntryKind, Person } from '../../../data/types';
import { TRADES, type PicName } from '../../../icons/names';

export const KIND_LABEL: Record<EntryKind, string> = { payment: 'Payment', bill: 'Bill', return: 'Return' };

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
export function dayLabel(iso: string): string {
  const now = today();
  if (iso === now) return 'Today';
  if (iso === yesterday()) return 'Yesterday';
  return `${DAYS[localDate(iso).getDay()]} ${iso.slice(0, 4) === now.slice(0, 4) ? dateShort(iso) : dateLong(iso)}`;
}

export const personIcon = (p: Person): PicName =>
  TRADES.find((t) => t.id === p.trade)?.icon ??
  ({ work: 'labour', material: 'bricks', service: 'truck' } as const)[p.kind];
export const personSub = (p: Person) =>
  TRADES.find((t) => t.id === p.trade)?.label ?? { work: 'Work', material: 'Material', service: 'Service' }[p.kind];

/** Deletes photo files that no saved entry or site post uses. Safe to call with files that are still in use. */
export function dropUnusedPhotos(names: Iterable<string>) {
  const d = getData();
  const used = new Set([...d.entries, ...d.posts].flatMap((x) => x.photos));
  for (const n of names)
    if (!used.has(n)) {
      try {
        deletePhoto(n);
      } catch {
        /* a leftover file does no harm */
      }
    }
}
export const say = (text: string) => {
  if (Platform.OS === 'android') ToastAndroid.show(text, ToastAndroid.SHORT);
};
export const saveFailed = (what = 'Nothing was changed. Check that your phone has free space, then try again.') =>
  Alert.alert('Could not save', what);
