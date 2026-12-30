import type { Entry, PayBasis, Person, PersonKind } from './types';
import { categoryIcon } from '../icons/items';
import { type PicName, TRADES } from '../icons/names';
import { groupTotals } from './ledger';

export const personIcon = (p: Person): PicName =>
  TRADES.find((t) => t.id === p.trade)?.icon ??
  ({ work: 'labour', material: 'bricks', service: 'truck' } as const)[p.kind];

export const personSub = (p: Person) =>
  TRADES.find((t) => t.id === p.trade)?.label ?? { work: 'Work', material: 'Material', service: 'Service' }[p.kind];

export const KINDS: { value: PersonKind; group: string; title: string; text: string; icon: PicName }[] = [
  { value: 'work', group: 'Workers', title: 'For work', text: 'Contractor or daily labour', icon: 'labour' },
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
