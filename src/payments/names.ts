import type { Person } from '../data/types';

/**
 * The same key for one name read from different pictures. Spaces get lost ("SELVAMK"), and a big I looks like a small L.
 */
const keyOf = (name: string) =>
  name
    .toUpperCase()
    .replace(/[^\p{L}\p{M}\d]/gu, '')
    .replace(/[IL1|]/g, 'I');

export const isSamePayee = (a: string, b: string) => !!keyOf(a) && keyOf(a) === keyOf(b);

/** The person behind a name in a payment app: remembered from before, else one with the same name or first name. */
export function findPayee(people: Person[], name: string): Person | undefined {
  if (!keyOf(name)) return undefined;
  const remembered = people.find((p) => p.payNames?.some((n) => isSamePayee(n, name)));
  if (remembered) return remembered;
  const same = people.find((p) => isSamePayee(p.name, name));
  if (same) return same;
  // "SELVAM K" can be "Selvam", but only when no one else fits as well.
  const near = people.filter((p) => keyOf(p.name).length >= 4 && keyOf(name).startsWith(keyOf(p.name)));
  return near.length === 1 ? near[0] : undefined;
}

/** Nothing to remember: the names are the same, or this one was remembered before. */
export const isKnownAs = (p: Person, name: string) => [p.name, ...(p.payNames ?? [])].some((n) => isSamePayee(n, name));

/** "SELVAM K" as people write it: "Selvam K". Names that are not all capitals stay as they are. */
export const niceName = (name: string) =>
  name === name.toUpperCase() ? name.toLowerCase().replace(/(^|[\s.])\p{L}/gu, (c) => c.toUpperCase()) : name;
