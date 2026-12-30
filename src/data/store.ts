import * as SQLite from 'expo-sqlite';
import { useSyncExternalStore } from 'react';
import { isSamePayee } from '../payments/names';
import { edited } from './history';
import { DEFAULT_CATEGORIES } from './seed';
import type { Agreement, AppData, Category, Entry, House, NewEntry, NewPerson, NewPost, Person, Post } from './types';

type Table = 'people' | 'entries' | 'posts';
/** A house with nothing in it yet. */
export const EMPTY: AppData = {
  house: { name: '', budget: 0, ready: false },
  people: [],
  entries: [],
  posts: [],
  categories: DEFAULT_CATEGORIES,
};
let db: SQLite.SQLiteDatabase;
let data: AppData = EMPTY;
const subs = new Set<() => void>();
const set = (next: AppData) => {
  data = next;
  subs.forEach((f) => f());
};
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const now = () => new Date().toISOString();
const byDate = (a: Entry | Post, b: Entry | Post) =>
  b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);

/** A house on this phone. Each one has its own database and its own photo folder, so nothing can mix. */
export interface HouseRef {
  id: string;
  file: string;
  photos: string;
  /** deleted, but its files are not removed yet */ gone?: boolean;
}
export interface Houses {
  current: string;
  list: HouseRef[];
}
let index: SQLite.SQLiteDatabase;
let houses: Houses = { current: '', list: [] };
/** Changes run one after another, so opening another house never lands in the middle of a save. */
let last: Promise<unknown> = Promise.resolve();
const inTurn = <T>(work: () => Promise<T>): Promise<T> => {
  const r = last.then(work, work);
  last = r.catch(() => {});
  return r;
};

async function openFile(file: string): Promise<SQLite.SQLiteDatabase> {
  const d = await SQLite.openDatabaseAsync(file);
  await d.execAsync(`PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS people (id TEXT PRIMARY KEY, json TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS entries (id TEXT PRIMARY KEY, json TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS posts (id TEXT PRIMARY KEY, json TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS settings (id TEXT PRIMARY KEY, json TEXT NOT NULL);`);
  return d;
}
async function readAll(d: SQLite.SQLiteDatabase): Promise<AppData> {
  const all = async <T>(t: Table) =>
    (await d.getAllAsync<{ json: string }>(`SELECT json FROM ${t}`)).map((r) => JSON.parse(r.json) as T);
  const one = async <T>(id: string, x: T) => {
    const r = await d.getFirstAsync<{ json: string }>('SELECT json FROM settings WHERE id = ?', id);
    return r ? (JSON.parse(r.json) as T) : x;
  };
  return {
    house: await one('house', EMPTY.house),
    categories: await one('categories', DEFAULT_CATEGORIES),
    people: await all<Person>('people'),
    entries: (await all<Entry>('entries')).sort(byDate),
    posts: (await all<Post>('posts')).sort(byDate),
  };
}
const refOf = (id: string) => {
  const r = houses.list.find((h) => h.id === id);
  if (!r) throw new Error('This house is not on the phone.');
  return r;
};
const putRef = (r: HouseRef) =>
  index.runAsync(
    'INSERT INTO houses (id, json) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET json = excluded.json',
    r.id,
    JSON.stringify(r),
  );
const newRef = (id: string): HouseRef => ({ id, file: `house-${id}.db`, photos: `photos-${id}` });
/** The new house is read before the old one is closed, so a problem leaves everything as it was. */
async function open(id: string) {
  const next = await openFile(refOf(id).file);
  const x = await readAll(next);
  await index.runAsync(
    "INSERT INTO state (id, value) VALUES ('current', ?) ON CONFLICT(id) DO UPDATE SET value = excluded.value",
    id,
  );
  const old = db;
  db = next;
  houses = { ...houses, current: id };
  set(x);
  if (old) await old.closeAsync().catch(() => {});
}
export const loadStore = () =>
  inTurn(async () => {
    index = await SQLite.openDatabaseAsync('houses.db');
    await index.execAsync(`PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS houses (id TEXT PRIMARY KEY, json TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS state (id TEXT PRIMARY KEY, value TEXT NOT NULL);`);
    let list = (await index.getAllAsync<{ json: string }>('SELECT json FROM houses ORDER BY rowid')).map(
      (r) => JSON.parse(r.json) as HouseRef,
    );
    if (!list.some((h) => !h.gone)) {
      // Until 2.0 the app had one house, in these places. It stays there.
      const first = list.length ? newRef(newId()) : { id: 'first', file: 'engaveedu.db', photos: 'photos' };
      await putRef(first);
      list = [...list, first];
    }
    houses = { current: '', list };
    const here = list.filter((h) => !h.gone);
    const want = (await index.getFirstAsync<{ value: string }>("SELECT value FROM state WHERE id = 'current'"))?.value;
    await open((here.find((h) => h.id === want) ?? here[0]).id);
  });
const live = () => houses.list.filter((h) => !h.gone);
export const getHouses = (): Houses => ({ current: houses.current, list: live() });
export const useCurrentHouse = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => houses.current,
  );
/** Folder of the open house's photos. */
export const photoFolder = () => refOf(houses.current).photos;
/** Reads a house without opening it for work. */
export const readHouse = (id: string): Promise<AppData> =>
  inTurn(async () => {
    if (id === houses.current) return data;
    const d = await openFile(refOf(id).file);
    try {
      return await readAll(d);
    } finally {
      await d.closeAsync().catch(() => {});
    }
  });
export const switchHouse = (id: string) =>
  inTurn(async () => {
    if (id !== houses.current) await open(id);
  });
/** Puts a whole house on the phone beside the others. It joins the list only when all of it is saved. */
export const addHouse = (x: AppData, id = newId()): Promise<HouseRef> =>
  inTurn(async () => {
    const ref = newRef(id);
    const d = await openFile(ref.file);
    try {
      await writeAll(d, x);
    } finally {
      await d.closeAsync().catch(() => {});
    }
    await putRef(ref);
    houses = { ...houses, list: [...houses.list, ref] };
    set({ ...data });
    return ref;
  });
/** Takes a house off the phone. Another one is opened when it was the open one, or an empty one when it was the last. */
export const removeHouse = (id: string) =>
  inTurn(async () => {
    const ref = refOf(id);
    if (id === houses.current) {
      let next = live().find((h) => h.id !== id);
      if (!next) {
        next = newRef(newId());
        await putRef(next);
        houses = { ...houses, list: [...houses.list, next] };
      }
      await open(next.id);
    }
    await putRef({ ...ref, gone: true });
    houses = { ...houses, list: houses.list.map((h) => (h.id === id ? { ...h, gone: true } : h)) };
    set({ ...data });
  });
/** Removes the files of deleted houses. What could not be removed is tried again when the app starts. */
export const sweepHouses = (dropFiles: (h: HouseRef) => void) =>
  inTurn(async () => {
    for (const h of houses.list.filter((x) => x.gone))
      try {
        dropFiles(h);
        await SQLite.deleteDatabaseAsync(h.file).catch((e) => {
          if (!/not found|does not exist|no such/i.test(String(e))) throw e;
        });
        await index.runAsync('DELETE FROM houses WHERE id = ?', h.id);
        houses = { ...houses, list: houses.list.filter((x) => x.id !== h.id) };
      } catch {
        /* next start */
      }
  });
// Every change is written to the phone first, then shown, so the screen never shows something that was not saved.
const putIn = (d: SQLite.SQLiteDatabase, t: Table | 'settings', id: string, v: unknown) =>
  d.runAsync(
    `INSERT INTO ${t} (id, json) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET json = excluded.json`,
    id,
    JSON.stringify(v),
  );
const put = (t: Table | 'settings', id: string, v: unknown) => putIn(db, t, id, v);
const del = (t: Table, id: string) => db.runAsync(`DELETE FROM ${t} WHERE id = ?`, id);

export const useData = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => data,
  );
export const getData = () => data;
/** Calls f after every saved change. Returns the function that stops it. */
export const onChange = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};
export const saveHouse = (h: Partial<House>) =>
  inTurn(async () => {
    const house = { ...data.house, ...h };
    await put('settings', 'house', house);
    set({ ...data, house });
  });
export const saveCategories = (categories: Category[]) =>
  inTurn(async () => {
    await put('settings', 'categories', categories);
    set({ ...data, categories });
  });
/** Renames everywhere, so entries never point at a category that is gone. */
export const renameCategory = (from: string, to: string) =>
  inTurn(async () => {
    const entries = data.entries.map((e) => (e.category === from ? { ...e, category: to, updatedAt: now() } : e));
    const categories = data.categories.map((c) => (c.name === from ? { ...c, name: to } : c));
    const people = data.people.map((p) =>
      p.agreement?.only.includes(from)
        ? { ...p, agreement: { ...p.agreement, only: p.agreement.only.map((n) => (n === from ? to : n)) } }
        : p,
    );
    await db.withTransactionAsync(async () => {
      for (const e of entries) if (e.category === to) await put('entries', e.id, e);
      for (const [i, p] of people.entries()) if (p !== data.people[i]) await put('people', p.id, p);
      await put('settings', 'categories', categories);
    });
    set({ ...data, entries, people, categories });
  });
export const addEntry = (e: NewEntry): Promise<Entry> =>
  inTurn(async () => {
    const x = { ...e, id: newId(), createdAt: now(), updatedAt: now() };
    await put('entries', x.id, x);
    set({ ...data, entries: [...data.entries, x].sort(byDate) });
    return x;
  });
export const updateEntry = (id: string, ch: Partial<NewEntry>) =>
  inTurn(async () => {
    const old = data.entries.find((e) => e.id === id);
    if (!old) return;
    const x = edited(old, ch, data.people, now(), data.house.stages);
    await put('entries', id, x);
    set({ ...data, entries: data.entries.map((e) => (e.id === id ? x : e)).sort(byDate) });
  });
/** Gives many entries a stage at once. All are saved or none are. */
export const setStages = (to: Map<string, string>) =>
  inTurn(async () => {
    const at = now();
    const entries = data.entries.map((e) =>
      to.has(e.id) ? edited(e, { stageId: to.get(e.id)! }, data.people, at, data.house.stages) : e,
    );
    await db.withTransactionAsync(async () => {
      for (const e of entries) if (to.has(e.id)) await put('entries', e.id, e);
    });
    set({ ...data, entries });
  });
export const deleteEntry = (id: string) =>
  inTurn(async () => {
    await del('entries', id);
    set({ ...data, entries: data.entries.filter((e) => e.id !== id) });
  });
export const addPerson = (p: NewPerson): Promise<Person> =>
  inTurn(async () => {
    const x = { ...p, id: newId(), createdAt: now() };
    await put('people', x.id, x);
    set({ ...data, people: [...data.people, x] });
    return x;
  });
export const updatePerson = (id: string, ch: Partial<NewPerson>) =>
  inTurn(async () => {
    const old = data.people.find((p) => p.id === id);
    if (!old) return;
    const x = { ...old, ...ch };
    await put('people', id, x);
    set({ ...data, people: data.people.map((p) => (p.id === id ? x : p)) });
  });
/** Changes a person's agreement from how it is saved now, so two quick taps never undo each other. It takes the place of a plain agreed price. */
export const saveAgreement = (id: string, change: (now: Agreement | undefined) => Agreement | undefined) =>
  inTurn(async () => {
    const old = data.people.find((p) => p.id === id);
    if (!old) throw new Error('This person was deleted.');
    const x: Person = { ...old, deal: null, agreement: change(old.agreement) };
    await put('people', id, x);
    set({ ...data, people: data.people.map((p) => (p.id === id ? x : p)) });
  });
/** Remembers what a payment app calls this person. A name belongs to one person only, so the last choice wins. */
export const rememberPayee = (id: string, name: string) =>
  inTurn(async () => {
    const people = data.people.map((p) => {
      const others = p.payNames?.filter((n) => !isSamePayee(n, name)) ?? [];
      if (p.id === id) return { ...p, payNames: [...others, name] };
      return others.length === (p.payNames?.length ?? 0) ? p : { ...p, payNames: others };
    });
    await db.withTransactionAsync(async () => {
      for (const [i, p] of people.entries()) if (p !== data.people[i]) await put('people', p.id, p);
    });
    set({ ...data, people });
  });
/** Refuses while entries still name this person: returns false and changes nothing. */
export const deletePerson = (id: string): Promise<boolean> =>
  inTurn(async () => {
    if (data.entries.some((e) => e.personId === id)) return false;
    await del('people', id);
    set({ ...data, people: data.people.filter((p) => p.id !== id) });
    return true;
  });
export const addPost = (p: NewPost): Promise<Post> =>
  inTurn(async () => {
    const x = { ...p, id: newId(), createdAt: now() };
    await put('posts', x.id, x);
    set({ ...data, posts: [...data.posts, x].sort(byDate) });
    return x;
  });
export const deletePost = (id: string) =>
  inTurn(async () => {
    await del('posts', id);
    set({ ...data, posts: data.posts.filter((p) => p.id !== id) });
  });
/** Replaces everything in a database. All of it is saved or nothing changes. */
async function writeAll(d: SQLite.SQLiteDatabase, x: AppData): Promise<AppData> {
  const house = { ...x.house, ready: true };
  await d.withTransactionAsync(async () => {
    await d.execAsync('DELETE FROM people; DELETE FROM entries; DELETE FROM posts;');
    for (const p of x.people) await putIn(d, 'people', p.id, p);
    for (const e of x.entries) await putIn(d, 'entries', e.id, e);
    for (const p of x.posts) await putIn(d, 'posts', p.id, p);
    await putIn(d, 'settings', 'house', house);
    await putIn(d, 'settings', 'categories', x.categories);
  });
  return {
    house,
    categories: x.categories,
    people: x.people,
    entries: [...x.entries].sort(byDate),
    posts: [...x.posts].sort(byDate),
  };
}
/** Fills a house that was not started yet with a backup. A house in use is never replaced. */
export const fillEmptyHouse = (x: AppData) =>
  inTurn(async () => {
    if (data.house.ready || data.entries.length || data.posts.length) throw new Error('This house is in use.');
    set(await writeAll(db, x));
  });
/** Adds many rows at once (Excel import). All are saved or none are. */
export const importAll = (x: { people: Person[]; entries: Entry[]; posts: Post[]; categories: Category[] }) =>
  inTurn(async () => {
    const categories = [
      ...data.categories,
      ...x.categories.filter((c) => !data.categories.some((k) => k.name === c.name)),
    ];
    await db.withTransactionAsync(async () => {
      for (const p of x.people) await put('people', p.id, p);
      for (const e of x.entries) await put('entries', e.id, e);
      for (const p of x.posts) await put('posts', p.id, p);
      await put('settings', 'categories', categories);
    });
    set({
      ...data,
      categories,
      people: [...data.people, ...x.people],
      entries: [...data.entries, ...x.entries].sort(byDate),
      posts: [...data.posts, ...x.posts].sort(byDate),
    });
  });
