import { rupees, today } from '../../data/format';
import { parseNumber, round2 } from '../../data/input';
import { groupTotals, ledger, payingFor } from '../../data/ledger';
import { payAgain } from '../../data/next';
import { personIcon } from '../../data/people';
import { guessCategory } from '../../data/seed';
import { stageOf, stagesOf } from '../../data/stages';
import type { Agreement, AppData, Entry, EntryKind, Method, NewEntry, Person } from '../../data/types';
import { categoryIcon } from '../../icons/items';
import { TRADES, type PicName } from '../../icons/names';
import type { Routes } from '../../ui/nav';

// The rules of the Add screen, without anything that is drawn, so they can be tested.

const MAX = 1e10;
/** The quantity is kept as one line of the note, so it can be read back when the bill is changed. */
const QTY = /^Quantity: ([\d.]+) ?(.*) x ₹([\d,.]+)$/m;

type Params = NonNullable<Routes['AddEntry']>;
/** What the person typed, still as text. */
export interface Form {
  kind: EntryKind;
  amount: string;
  description: string;
  category: string;
  personId: string | null;
  date: string;
  method: Method;
  note: string;
  photos: string[];
  qty: string;
  unit: string;
  rate: string;
  stageId: string | null;
}

/** What the form shows when it opens: empty, a saved entry, a copy of one, or the amount still to pay. */
export function firstForm(d: AppData, from: Entry | undefined, copy: boolean, p: Params): Form {
  // New entries belong to what is being built now.
  const wanted = p.stageId ?? d.house.stage;
  const now = stagesOf(d.house).some((x) => x.id === wanted) ? wanted! : null;
  const known = d.people.find((x) => x.id === p.personId);
  const empty: Form = {
    kind: p.kind ?? 'payment',
    amount: '',
    description: '',
    category: '',
    personId: known?.id ?? null,
    date: today(),
    method: '',
    note: '',
    photos: [],
    qty: '',
    unit: '',
    rate: '',
    stageId: now,
  };
  if (!from && known && p.settle) {
    const { agreement } = known;
    // For finished work the payment says which step it was for. Entries are newest first.
    const bill = agreement ? undefined : d.entries.find((e) => e.personId === known.id && e.kind === 'bill');
    return {
      ...empty,
      kind: 'payment',
      amount: String(round2(ledger(d, known).due)),
      description: agreement ? payingFor(d, known) : (bill?.description ?? ''),
      category: bill?.category ?? (agreement ? agreedCategory(d, known, agreement) : ''),
      stageId: (bill && stageOf(d.house, bill)?.id) ?? now,
    };
  }
  if (!from) return { ...empty, category: known ? usualCategory(d, known.id) : '' };
  const q = QTY.exec(from.note);
  // A copy starts today and without photos: a bill photo belongs to one entry only.
  return {
    kind: from.kind,
    amount: String(round2(from.amount)),
    description: from.description,
    category: from.category,
    personId: from.personId,
    date: copy ? today() : from.date,
    method: from.method,
    photos: copy ? [] : from.photos,
    note: q ? from.note.replace(q[0], '').trim() : from.note,
    qty: q?.[1] ?? '',
    unit: q?.[2] ?? '',
    rate: q?.[3].replace(/,/g, '') ?? '',
    stageId: copy ? now : (stageOf(d.house, from)?.id ?? null),
  };
}

/** A person's trade, else what they were last paid for. '' when neither is known. */
function usualCategory(d: AppData, personId: string | null): string {
  if (!personId) return '';
  const has = (n?: string) => (n && d.categories.some((c) => c.name === n) ? n : '');
  return (
    has(TRADES.find((t) => t.id === d.people.find((p) => p.id === personId)?.trade)?.category) ||
    has(d.entries.find((e) => e.personId === personId)?.category)
  );
}

/** The category a payment for finished work gets, so that it counts for the agreement. */
function agreedCategory(d: AppData, p: Person, a: Agreement): string {
  const usual = usualCategory(d, p.id);
  if (!a.only.length || a.only.includes(usual)) return usual;
  return a.only.find((n) => d.categories.some((c) => c.name === n)) ?? '';
}

/** Applies a change. Until the person picks a category, it keeps being guessed. */
export function changeForm(d: AppData, old: Form, ch: Partial<Form>, picked: boolean): Form {
  const x = { ...old, ...ch };
  if (!picked && ('description' in ch || 'personId' in ch))
    x.category = guessCategory(x.description, d.categories) || usualCategory(d, x.personId);
  return x;
}

/** Quantity and rate fill the amount once both are there. */
export function changeQuantity(old: Form, ch: Partial<Pick<Form, 'qty' | 'rate'>>): Form {
  const x = { ...old, ...ch };
  const qty = parseNumber(x.qty, 3);
  const rate = parseNumber(x.rate);
  return qty && rate ? { ...x, amount: String(round2(qty * rate)) } : x;
}

/** The typed text as values, with what is still wrong, and the entry to save when nothing is. */
export function readForm(d: AppData, f: Form) {
  const person = d.people.find((x) => x.id === f.personId);
  // It can be renamed or deleted from here through "Add or change categories"; then it must be chosen again.
  const category = d.categories.some((c) => c.name === f.category) ? f.category : '';
  const stage = stagesOf(d.house).find((x) => x.id === f.stageId);
  const what = f.description.trim();
  const amount = parseNumber(f.amount.replace(/\.$/, ''));
  const qty = parseNumber(f.qty, 3);
  const rate = parseNumber(f.rate);
  const hasQty = !!f.qty.trim() || !!f.rate.trim();
  const errors = {
    amount: !amount
      ? 'Type the amount first.'
      : amount > MAX
        ? 'This amount is too big. Check the number of zeros.'
        : undefined,
    person:
      f.kind !== 'payment' && !person
        ? f.kind === 'bill'
          ? 'Choose who gave the bill, so the app knows whom you owe.'
          : 'Choose who took the material back.'
        : undefined,
    category: category ? undefined : 'Choose who or what this was for.',
    qty: hasQty && !(qty && rate) ? 'Under For, fill in both quantity and rate, or clear both.' : undefined,
  };
  const problem = Object.values(errors).find(Boolean);
  const unit = f.unit.trim();
  const line = qty && rate ? `Quantity: ${qty}${unit ? ` ${unit}` : ''} x ${rupees(rate)}` : '';
  const entry: NewEntry | null =
    problem || !amount
      ? null
      : {
          kind: f.kind,
          date: f.date,
          // Without a description the category says what it was for, so lists, statements and the Excel never show an empty line.
          description: what || category,
          category,
          amount,
          method: f.kind === 'payment' ? f.method : '',
          personId: person?.id ?? null,
          note: [line, f.note.trim()].filter(Boolean).join('\n'),
          photos: f.photos,
          stageId: stage?.id ?? null,
        };
  return {
    person,
    category,
    stage,
    what,
    amount,
    product: qty && rate ? round2(qty * rate) : null,
    showQty: hasQty || (f.kind === 'bill' && person?.kind === 'material'),
    errors,
    problem,
    entry,
  };
}

/** Three quick choices: the chosen category first, then the ones used most. */
export function quickCategories(d: AppData, category: string): string[] {
  const names = d.categories.map((c) => c.name);
  const used = groupTotals(d.entries, (e) => e.category).map((x) => x.key);
  const base = [...new Set([...used, ...names])].filter((n) => names.includes(n)).slice(0, 3);
  return !category || base.includes(category) ? base : [category, ...base.slice(0, 2)];
}

export interface PayTile {
  id: string;
  label: string;
  icon: PicName;
  personId: string | null;
  category: string;
}
/** The people and things paid most often, one tap away. The chosen person always has a place. */
export function payTiles(d: AppData, kind: EntryKind, personId: string | null): PayTile[] {
  const isKnown = (id: string | null): id is string => d.people.some((x) => x.id === id);
  const ofPerson = (id: string): PayTile => {
    const x = d.people.find((y) => y.id === id)!;
    const icon = x.trade ? personIcon(x) : categoryIcon(usualCategory(d, id));
    return { id, label: x.name, icon, personId: id, category: '' };
  };
  const ofCategory = (id: string, label: string): PayTile => ({
    id,
    label,
    icon: categoryIcon(label),
    personId: null,
    category: label,
  });
  const paidOften = () => payAgain(d, 3).map((a) => (a.personId ? ofPerson(a.personId) : ofCategory(a.id, a.label)));
  // For a bill or a return: people who gave one before, then other shops.
  const billedBefore = () => {
    const billed = d.entries.filter((e) => e.kind !== 'payment');
    const shops = d.entries.filter((e) => d.people.some((x) => x.id === e.personId && x.kind === 'material'));
    const ids = new Set([...billed, ...shops].map((e) => e.personId));
    return [...ids].filter(isKnown).slice(0, 3).map(ofPerson);
  };
  const list = kind === 'payment' ? paidOften() : billedBefore();
  return isKnown(personId) && !list.some((x) => x.personId === personId)
    ? [ofPerson(personId), ...list.slice(0, 2)]
    : list;
}
