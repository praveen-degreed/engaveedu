import { ledger } from './ledger';
import type { AppData, Entry, Person } from './types';
export interface Due {
  person: Person;
  due: number;
  /** the newest bill, when there is one */ bill?: Entry;
}
const newestFirst = (a: Entry, b: Entry) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
/** Who to pay, oldest bill first. Balances of an agreed price come after bills, because nobody asked for them yet. */
export function payNext(d: AppData): Due[] {
  return d.people
    .map((person): Due => ({
      person,
      due: ledger(d, person).due,
      bill: d.entries.filter((e) => e.personId === person.id && e.kind === 'bill').sort(newestFirst)[0],
    }))
    .filter((x) => x.due > 0)
    .sort(
      (a, b) =>
        (a.bill && b.bill ? a.bill.date.localeCompare(b.bill.date) : a.bill ? -1 : b.bill ? 1 : b.due - a.due) ||
        a.person.name.localeCompare(b.person.name),
    );
}
export interface Again {
  id: string;
  /** null: a category such as food, with nobody named */ personId: string | null;
  label: string;
  last: Entry;
}
/** Regular payments to repeat with one tap. Used most in the latest 60 payments first. */
export function payAgain(d: AppData, n: number): Again[] {
  const names = new Map(d.people.map((p) => [p.id, p.name]));
  const m = new Map<string, Again & { times: number }>();
  for (const e of d.entries
    .filter((x) => x.kind === 'payment')
    .sort(newestFirst)
    .slice(0, 60)) {
    const name = e.personId ? names.get(e.personId) : undefined;
    const label = name ?? e.category;
    if (!label) continue;
    const id = name ? `person ${e.personId}` : `category ${e.category}`;
    const x = m.get(id);
    if (x) x.times++;
    else m.set(id, { id, personId: name ? e.personId : null, label, last: e, times: 1 });
  }
  return [...m.values()]
    .sort((a, b) => b.times - a.times)
    .slice(0, n)
    .map(({ times: _, ...x }) => x); // same count: the later one stays first
}
