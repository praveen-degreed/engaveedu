import { TRADES, categoryIcon, type PicName } from '../../../icons/names';
import { groupTotals } from '../../../data/ledger';
import type { Entry, PayBasis, Person, PersonKind } from '../../../data/types';

export const KINDS: { value: PersonKind; group: string; title: string; text: string; icon: PicName }[] = [
  { value: 'work', group: 'Workers', title: 'For work', text: 'Agreed price or daily labour', icon: 'labour' },
  { value: 'material', group: 'Shops', title: 'For material', text: 'Bills and returns', icon: 'bricks' },
  { value: 'service', group: 'Services', title: 'One time or service', text: 'Just a payment', icon: 'truck' },
];
export const BASES: { value: PayBasis; label: string; units: string; rate: string }[] = [
  { value: 'fixed', label: 'Fixed', units: '', rate: '' },
  { value: 'sqft', label: 'Per sq ft', units: 'Area in sq ft', rate: 'Rate for one sq ft' },
  { value: 'day', label: 'Per day', units: 'Number of days', rate: 'Rate for one day' },
  { value: 'point', label: 'Per point', units: 'Number of points', rate: 'Rate for one point' },
];
/** Picture and short description: the trade when chosen, else what this person was paid for most. */
export function describePerson(p: Person, entries: Entry[]): { icon: PicName; text: string } {
  const trade = p.kind === 'work' ? TRADES.find((t) => t.id === p.trade) : undefined;
  if (trade) return { icon: trade.icon, text: trade.label };
  const mine = entries.filter((e) => e.personId === p.id);
  const usual = groupTotals(mine, (e) => e.category)[0]?.key || mine[0]?.category;
  return usual
    ? { icon: categoryIcon(usual), text: usual }
    : { icon: KINDS.find((k) => k.value === p.kind)?.icon ?? 'people', text: 'No entries yet' };
}
export const cleanName = (n: string) => n.trim().replace(/\s+/g, ' ');
export const sameName = (a: string, b: string) => cleanName(a).toLowerCase() === cleanName(b).toLowerCase();
/** "1,20,000" gives 120000, empty gives 0, anything that is not a number gives null. */
export function readNumber(t: string): number | null {
  const x = t.replace(/[₹,\s]/g, '');
  return x === '' ? 0 : /^(\d+\.?\d*|\.\d+)$/.test(x) ? Number(x) : null;
}
