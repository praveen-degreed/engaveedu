import type { ImportResult } from '../../../excel/api';
import type { AppData, Entry, Person } from '../../../data/types';

const norm = (t: string) => t.trim().replace(/\s+/g, ' ').toLowerCase();
/** Finds rows that look the same as entries already in the app: same date, amount, person and description.
 *  Counts them, so two equal rows in the file and one in the app leave one row that is new. */
export function findSame(r: ImportResult, d: AppData): Set<string> {
  const names = new Map([...d.people, ...r.people].map((p: Person) => [p.id, norm(p.name)]));
  const key = (e: Entry) =>
    [
      e.kind,
      e.date,
      Math.round(e.amount * 100),
      e.personId ? (names.get(e.personId) ?? '') : '',
      norm(e.description),
    ].join('|');
  const have = new Map<string, number>();
  for (const e of d.entries) have.set(key(e), (have.get(key(e)) ?? 0) + 1);
  const same = new Set<string>();
  for (const e of r.entries) {
    const n = have.get(key(e)) ?? 0;
    if (n > 0) {
      same.add(e.id);
      have.set(key(e), n - 1);
    }
  }
  return same;
}
/** What will be saved. Without the skipped rows, new people who had only those rows are left out too. */
export function rowsToLoad(
  r: ImportResult,
  d: AppData,
  skip: Set<string>,
): Pick<ImportResult, 'people' | 'entries' | 'posts' | 'categories'> {
  const entries = r.entries.filter((e) => !skip.has(e.id));
  const kept = new Set(entries.map((e) => e.personId));
  const named = new Set(r.entries.map((e) => e.personId));
  const posts = r.posts.filter((p) => !d.posts.some((x) => x.date === p.date && norm(x.title) === norm(p.title)));
  return {
    entries,
    posts,
    categories: r.categories,
    people: r.people.filter((p) => kept.has(p.id) || !named.has(p.id)),
  };
}
