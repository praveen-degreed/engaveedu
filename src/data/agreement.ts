import { dateShort, rupees } from './format';
import { round2 } from './input';
import type { AgreedPart, Agreement, ExtraWork, PayStep, Person, Pricing, Unit } from './types';

// The rules of an agreement: what the price is, and how much of the work is finished and can be paid.

export const UNITS: { value: Unit; label: string; one: string; count: string }[] = [
  { value: 'item', label: 'Each', one: 'each', count: 'How many' },
  { value: 'sqft', label: 'Sq ft', one: 'a sq ft', count: 'Area in sq ft' },
  { value: 'foot', label: 'Running foot', one: 'a foot', count: 'Length in feet' },
  { value: 'point', label: 'Point', one: 'a point', count: 'Number of points' },
  { value: 'day', label: 'Day', one: 'a day', count: 'Number of days' },
];
export const unitOf = (u: Unit) => UNITS.find((x) => x.value === u)!;
const total = (n: number[]) => round2(n.reduce((a, x) => a + x, 0));
/** 40 or 13.5, without a tail of zeros. */
export const plain = (n: number) => String(round2(n));

/** Whether a payment or bill belongs to the agreement. The same person can also be paid for other things, such as tea. */
export const isCounted = (a: Agreement, e: { date: string; category: string }) =>
  e.date >= a.from && (!a.only.length || a.only.includes(e.category));

/** Square feet of all pieces of one line. */
export const areaOf = (p: AgreedPart) => round2((p.size ?? 0) * (p.count ?? 0));
export const totalArea = (a: Agreement) => total(a.parts.map(areaOf));
/** Price of one line. Nothing until it is measured. */
export const partPrice = (a: Agreement, p: AgreedPart) =>
  round2(a.pricing === 'size' ? areaOf(p) * a.rate : (p.count ?? 0) * p.rate);
/** The price agreed at the start, without extra work. */
export const basePrice = (a: Agreement) =>
  a.pricing === 'stages' ? a.amount : total(a.parts.map((p) => partPrice(a, p)));

/** Whole rupees for each step. The last one takes what is left, so they always add up to the price. */
export function stepAmounts(a: Agreement): number[] {
  const price = basePrice(a);
  const out = a.steps.map((s) => Math.round((price * s.percent) / 100));
  if (out.length) out[out.length - 1] = round2(price - total(out.slice(0, -1)));
  return out;
}
export const stepTotal = (steps: PayStep[]) => total(steps.map((s) => s.percent));

/** Bathrooms are finished one by one; a drain or a wall is finished as a whole. */
export const finishesOneByOne = (p: AgreedPart) =>
  p.unit === 'item' && p.count !== null && Number.isInteger(p.count) && p.count > 1 && p.count <= 30;
export const isPartFinished = (p: AgreedPart) =>
  p.count !== null && p.finished.length >= (finishesOneByOne(p) ? p.count : 1);

export interface Finished {
  id: string;
  name: string;
  on: string;
  amount: number;
}
/** Every piece of finished work and what it is worth, in the order it was finished. Extra work counts once agreed. */
export function finishedWork(a: Agreement): Finished[] {
  const amounts = stepAmounts(a);
  const main =
    a.pricing === 'items'
      ? a.parts.flatMap((p) => {
          if (p.count === null) return [];
          const many = finishesOneByOne(p) ? p.count : 1;
          const { id, name } = p;
          return p.finished.slice(0, many).map((on) => ({ id, name, on, amount: partPrice(a, p) / many }));
        })
      : a.steps.map((s, i) => ({ id: s.id, name: s.name, on: s.doneOn, amount: amounts[i] }));
  const extras = a.extras
    .filter((x) => x.agreedOn)
    .map((x) => ({
      id: x.id,
      name: x.name,
      on: x.doneOn && x.doneOn < x.agreedOn ? x.agreedOn : x.doneOn,
      amount: x.price,
    }));
  return [...main, ...extras].filter((x) => x.on).sort((x, y) => x.on.localeCompare(y.on));
}
/** Finished work the payments do not cover yet. What was finished first is paid first. */
export function unpaidWork(a: Agreement, paid: number): Finished[] {
  const all = finishedWork(a);
  let left = paid;
  const from = all.findIndex((x) => (left -= x.amount) < -0.5);
  return from < 0 ? [] : all.slice(from);
}
/** What a payment is for, such as "Roof, Bigger gate". */
export const workNames = (work: Finished[]) => [...new Set(work.map((x) => x.name))].join(', ');

export interface Worth {
  /** the first price and the extra work both agreed to */ agreed: number;
  extra: number;
  /** what can be paid because the work is finished */ finished: number;
}
/** What the agreement is worth. With `on`, only what was finished and agreed up to that day. */
export function worthOf(a: Agreement, on?: string | null): Worth {
  const isBy = (day: string) => !!day && (!on || day <= on);
  const agreedExtras = a.extras.filter((x) => isBy(x.agreedOn));
  const extra = total(agreedExtras.map((x) => x.price));
  return {
    agreed: round2(basePrice(a) + extra),
    extra,
    finished: total(
      finishedWork(a)
        .filter((x) => isBy(x.on))
        .map((x) => x.amount),
    ),
  };
}

/** How many payment steps or items there are, and how many are finished. */
export function progressOf(a: Agreement): { done: number; of: number; now: string } {
  const list =
    a.pricing === 'items'
      ? a.parts.map((p) => ({ name: p.name, isDone: isPartFinished(p) }))
      : a.steps.map((s) => ({ name: s.name, isDone: !!s.doneOn }));
  return { done: list.filter((x) => x.isDone).length, of: list.length, now: list.find((x) => !x.isDone)?.name ?? '' };
}

type StepPlan = [name: string, percent: number, kind?: PayStep['kind']][];
const STEPS: Record<'house' | 'work' | 'shop', StepPlan> = {
  house: [
    ['Advance', 10, 'advance'],
    ['Foundation', 20],
    ['Ground floor walls', 25],
    ['Roof', 25],
    ['Plastering', 15],
    ['Handover', 5, 'last'],
  ],
  work: [
    ['Advance', 20, 'advance'],
    ['Half the work', 35],
    ['All the work', 40],
    ['After checking', 5, 'last'],
  ],
  shop: [
    ['Advance', 40, 'advance'],
    ['Delivered', 40],
    ['Fitted', 15],
    ['After checking', 5, 'last'],
  ],
};
/** Puts a new step before the part that is held back until the end. */
export function addStep(steps: PayStep[], s: PayStep): PayStep[] {
  const end = steps.findIndex((x) => x.kind === 'last');
  return s.kind === 'last' || end < 0 ? [...steps, s] : [...steps.slice(0, end), s, ...steps.slice(end)];
}
/** Common payment steps to start from. Everyone changes them to what was really agreed. */
export function usualSteps(p: Person, pricing: Pricing, newId: () => string): PayStep[] {
  const plan = p.kind === 'material' ? 'shop' : pricing === 'stages' && p.trade === 'main' ? 'house' : 'work';
  return STEPS[plan].map(([name, percent, kind = 'work']) => ({
    id: newId(),
    name,
    percent,
    kind,
    doneOn: '',
    photos: [],
  }));
}

/** What is wrong before it can be saved, or '' when nothing is. */
export function priceProblem(a: Agreement): string {
  if (a.pricing === 'stages') return a.amount > 0 ? '' : 'Type the agreed amount.';
  if (a.pricing === 'size' && !(a.rate > 0)) return 'Type the rate for one sq ft.';
  if (!a.parts.length) return a.pricing === 'size' ? 'Add at least one room or piece.' : 'Add at least one item.';
  return '';
}
export function stepsProblem(a: Agreement): string {
  if (a.pricing === 'items') return '';
  if (!a.steps.length) return 'Add at least one step.';
  const sum = stepTotal(a.steps);
  return sum === 100 ? '' : `The steps add up to ${plain(sum)}%. They must be 100%.`;
}

/** The agreement as a message both can read, to send on WhatsApp. */
export function agreementText(p: Person, a: Agreement): string {
  const amounts = stepAmounts(a);
  const lines = [`Agreement with ${p.name}`, ''];
  if (a.pricing === 'size') lines.push(`${plain(totalArea(a))} sq ft at ${rupees(a.rate)} a sq ft`);
  for (const x of a.parts)
    lines.push(
      a.pricing === 'size'
        ? `${x.name}: ${partInfo(a, x)}`
        : `${x.name}: ${x.count === null ? partInfo(a, x) : `${partInfo(a, x)} = ${rupees(partPrice(a, x))}`}`,
    );
  if (a.parts.length) lines.push('');
  lines.push(`Price: ${rupees(basePrice(a))}`);
  if (a.pricing !== 'items') {
    lines.push('', 'When to pay:');
    a.steps.forEach((s, i) => lines.push(`${s.name}, ${plain(s.percent)}%: ${rupees(amounts[i])}`));
  }
  const extras = a.extras.filter((x) => x.agreedOn);
  if (extras.length) {
    lines.push('', 'Extra work agreed:');
    for (const x of extras) lines.push(`${x.name}: ${rupees(x.price)} (${dateShort(x.agreedOn)})`);
  }
  if (a.note.trim()) lines.push('', `Not in the price: ${a.note.trim()}`);
  return lines.join('\n');
}
export const extraText = (x: ExtraWork) =>
  `Extra work: ${x.name}\nPrice: ${rupees(x.price)}\n\nPlease reply Yes if you agree. Work starts after we both agree.`;

/** The line under a room, a window or an item. */
export function partInfo(a: Agreement, p: AgreedPart): string {
  if (a.pricing === 'size') {
    const size = p.sides ? `${plain(p.sides[0])} × ${plain(p.sides[1])} ft` : `${plain(p.size ?? 0)} sq ft`;
    const many = (p.count ?? 1) > 1 ? ` · ${plain(p.count!)} pieces` : '';
    return p.sides || many ? `${size}${many} · ${plain(areaOf(p))} sq ft` : size;
  }
  const rate = `${rupees(p.rate)} ${unitOf(p.unit).one}`;
  if (p.count === null) return `${rate} · measure later`;
  return p.unit === 'item' ? `${plain(p.count)} × ${rupees(p.rate)}` : `${plain(p.count)} at ${rate}`;
}
