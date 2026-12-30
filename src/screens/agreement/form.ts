import { usualSteps } from '../../data/agreement';
import { today } from '../../data/format';
import { newId } from '../../data/store';
import type { AgreedPart, Agreement, Person, Pricing } from '../../data/types';

export const PRICINGS: { value: Pricing; label: string; text: string }[] = [
  { value: 'size', label: 'By sq ft', text: 'One rate for all sizes: tiles, painting, windows.' },
  { value: 'items', label: 'By items', text: 'A list with a price for each: bathrooms, points, doors.' },
  { value: 'stages', label: 'One price', text: 'One amount for the whole work, paid in parts.' },
];

export const emptyPart = (pricing: Pricing): AgreedPart => ({
  id: '',
  name: '',
  unit: pricing === 'size' ? 'sqft' : 'item',
  count: 1,
  rate: 0,
  finished: [],
});

/** What the form starts with. A plain agreed price from before becomes an agreement with the same price. */
export function firstAgreement(p: Person): Agreement {
  if (p.agreement) return p.agreement;
  const deal = p.deal;
  const pricing: Pricing =
    deal?.basis === 'fixed' || (!deal && p.trade === 'main')
      ? 'stages'
      : deal && deal.basis !== 'sqft'
        ? 'items'
        : 'size';
  const part = { ...emptyPart(pricing), id: newId(), name: 'Work' };
  const parts: AgreedPart[] =
    deal?.basis === 'sqft'
      ? [{ ...part, size: deal.units }]
      : deal && deal.basis !== 'fixed'
        ? [{ ...part, unit: deal.basis, count: deal.units, rate: deal.rate }]
        : [];
  return {
    pricing,
    rate: deal?.basis === 'sqft' ? deal.rate : 0,
    amount: deal?.basis === 'fixed' ? deal.agreed : 0,
    parts,
    steps: usualSteps(p, pricing, newId),
    extras: [],
    quote: [],
    note: '',
    from: '',
    only: [],
    madeOn: today(),
  };
}

/** Ready to save. An advance can be paid at once; steps mean nothing for items, which are paid one by one. */
export const readyToSave = (a: Agreement): Agreement => ({
  ...a,
  note: a.note.trim(),
  parts: a.pricing === 'stages' ? [] : a.parts,
  amount: a.pricing === 'stages' ? a.amount : 0,
  rate: a.pricing === 'size' ? a.rate : 0,
  steps:
    a.pricing === 'items'
      ? []
      : a.steps.map((s) => (s.kind === 'advance' && !s.doneOn ? { ...s, doneOn: a.madeOn } : s)),
});
