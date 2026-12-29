import { dateLong, rupees } from './format';
import type { Change, Entry, NewEntry, Person, Stage } from './types';
const KIND = { payment: 'Payment', bill: 'Bill', return: 'Return' } as const;
const count = (n: number) => (n ? `${n} ${n === 1 ? 'photo' : 'photos'}` : 'None');
/**
 * What an edit changed, in the words the person saw. Text is stored, not ids, so it stays readable
 * after a person or a category gets another name. Null when nothing changed.
 */
export function changeOf(
  old: NewEntry,
  next: NewEntry,
  people: Person[],
  at: string,
  stages: Stage[] = [],
): Change | null {
  const who = (id: string | null) => people.find((p) => p.id === id)?.name ?? 'Not named';
  const all: [string, string, string][] = [
    ['Type', KIND[old.kind], KIND[next.kind]],
    ['Amount', rupees(old.amount), rupees(next.amount)],
    ['Date', dateLong(old.date), dateLong(next.date)],
    ['Description', old.description || 'None', next.description || 'None'],
    ['Category', old.category || 'None', next.category || 'None'],
    ['Person', who(old.personId), who(next.personId)],
    ['Method', old.method || 'Not given', next.method || 'Not given'],
    ['Note', old.note || 'None', next.note || 'None'],
  ];
  // Giving an entry its first stage is filling in, not a correction.
  const stage = (x: NewEntry) => stages.find((s) => s.id === x.stageId)?.name ?? 'No stage';
  if (stages.some((s) => s.id === old.stageId)) all.push(['Stage', stage(old), stage(next)]);
  const what = all.filter(([, a, b]) => a !== b).map(([field, from, to]) => ({ field, from, to }));
  if (old.photos.join() !== next.photos.join()) {
    const [from, to] = [count(old.photos.length), count(next.photos.length)];
    what.push(from === to ? { field: 'Photos', from, to: 'Replaced or moved' } : { field: 'Photos', from, to });
  }
  return what.length ? { at, what } : null;
}
/** The entry after an edit, with the edit added to its history. Newest first. */
export function edited(old: Entry, ch: Partial<NewEntry>, people: Person[], at: string, stages: Stage[] = []): Entry {
  const next: Entry = { ...old, ...ch, updatedAt: at };
  const c = changeOf(old, next, people, at, stages);
  return c ? { ...next, history: [c, ...(old.history ?? [])] } : next;
}
