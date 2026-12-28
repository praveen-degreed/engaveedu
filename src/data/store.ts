import * as SQLite from 'expo-sqlite';
import { useSyncExternalStore } from 'react';
import { edited } from './history';
import { DEFAULT_CATEGORIES } from './seed';
import type { AppData, Category, Entry, House, NewEntry, NewPerson, NewPost, Person, Post } from './types';

type Table = 'people' | 'entries' | 'posts';
const EMPTY: AppData = { house: { name: '', budget: 0, ready: false }, people: [], entries: [], posts: [], categories: DEFAULT_CATEGORIES };
let db: SQLite.SQLiteDatabase;
let data: AppData = EMPTY;
const subs = new Set<() => void>();
const set = (next: AppData) => { data = next; subs.forEach((f) => f()); };
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const now = () => new Date().toISOString();
const byDate = (a: Entry | Post, b: Entry | Post) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);

export async function loadStore(): Promise<void> {
  db = await SQLite.openDatabaseAsync('engaveedu.db');
  await db.execAsync(`PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS people (id TEXT PRIMARY KEY, json TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS entries (id TEXT PRIMARY KEY, json TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS posts (id TEXT PRIMARY KEY, json TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS settings (id TEXT PRIMARY KEY, json TEXT NOT NULL);`);
  const all = async <T,>(t: Table) => (await db.getAllAsync<{ json: string }>(`SELECT json FROM ${t}`)).map((r) => JSON.parse(r.json) as T);
  const one = async <T,>(id: string, d: T) => { const r = await db.getFirstAsync<{ json: string }>('SELECT json FROM settings WHERE id = ?', id); return r ? (JSON.parse(r.json) as T) : d; };
  set({ house: await one('house', EMPTY.house), categories: await one('categories', DEFAULT_CATEGORIES), people: await all<Person>('people'),
    entries: (await all<Entry>('entries')).sort(byDate), posts: (await all<Post>('posts')).sort(byDate) });
}
// Every change is written to the phone first, then shown, so the screen never shows something that was not saved.
const put = (t: Table | 'settings', id: string, v: unknown) => db.runAsync(`INSERT INTO ${t} (id, json) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET json = excluded.json`, id, JSON.stringify(v));
const del = (t: Table, id: string) => db.runAsync(`DELETE FROM ${t} WHERE id = ?`, id);

export const useData = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => data);
export const getData = () => data;
/** Calls f after every saved change. Returns the function that stops it. */
export const onChange = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export async function saveHouse(h: Partial<House>) { const house = { ...data.house, ...h }; await put('settings', 'house', house); set({ ...data, house }); }
export async function saveCategories(categories: Category[]) { await put('settings', 'categories', categories); set({ ...data, categories }); }
/** Renames everywhere, so entries never point at a category that is gone. */
export async function renameCategory(from: string, to: string) {
  const entries = data.entries.map((e) => (e.category === from ? { ...e, category: to, updatedAt: now() } : e));
  const categories = data.categories.map((c) => (c.name === from ? { ...c, name: to } : c));
  await db.withTransactionAsync(async () => { for (const e of entries) if (e.category === to) await put('entries', e.id, e); await put('settings', 'categories', categories); });
  set({ ...data, entries, categories });
}
export async function addEntry(e: NewEntry): Promise<Entry> { const x = { ...e, id: newId(), createdAt: now(), updatedAt: now() }; await put('entries', x.id, x); set({ ...data, entries: [...data.entries, x].sort(byDate) }); return x; }
export async function updateEntry(id: string, ch: Partial<NewEntry>) {
  const old = data.entries.find((e) => e.id === id); if (!old) return; const x = edited(old, ch, data.people, now(), data.house.stages);
  await put('entries', id, x); set({ ...data, entries: data.entries.map((e) => (e.id === id ? x : e)).sort(byDate) });
}
/** Gives many entries a stage at once. All are saved or none are. */
export async function setStages(to: Map<string, string>) {
  const at = now(); const entries = data.entries.map((e) => (to.has(e.id) ? edited(e, { stageId: to.get(e.id)! }, data.people, at, data.house.stages) : e));
  await db.withTransactionAsync(async () => { for (const e of entries) if (to.has(e.id)) await put('entries', e.id, e); });
  set({ ...data, entries });
}
export async function deleteEntry(id: string) { await del('entries', id); set({ ...data, entries: data.entries.filter((e) => e.id !== id) }); }
export async function addPerson(p: NewPerson): Promise<Person> { const x = { ...p, id: newId(), createdAt: now() }; await put('people', x.id, x); set({ ...data, people: [...data.people, x] }); return x; }
export async function updatePerson(id: string, ch: Partial<NewPerson>) {
  const old = data.people.find((p) => p.id === id); if (!old) return; const x = { ...old, ...ch }; await put('people', id, x); set({ ...data, people: data.people.map((p) => (p.id === id ? x : p)) });
}
/** Refuses while entries still name this person: returns false and changes nothing. */
export async function deletePerson(id: string): Promise<boolean> { if (data.entries.some((e) => e.personId === id)) return false; await del('people', id); set({ ...data, people: data.people.filter((p) => p.id !== id) }); return true; }
export async function addPost(p: NewPost): Promise<Post> { const x = { ...p, id: newId(), createdAt: now() }; await put('posts', x.id, x); set({ ...data, posts: [...data.posts, x].sort(byDate) }); return x; }
export async function deletePost(id: string) { await del('posts', id); set({ ...data, posts: data.posts.filter((p) => p.id !== id) }); }
/** Replaces everything with a backup. All of it is saved or nothing changes. */
export async function replaceAll(x: AppData) {
  const house = { ...x.house, ready: true };
  await db.withTransactionAsync(async () => {
    await db.execAsync('DELETE FROM people; DELETE FROM entries; DELETE FROM posts;');
    for (const p of x.people) await put('people', p.id, p); for (const e of x.entries) await put('entries', e.id, e); for (const p of x.posts) await put('posts', p.id, p);
    await put('settings', 'house', house); await put('settings', 'categories', x.categories);
  });
  set({ house, categories: x.categories, people: x.people, entries: [...x.entries].sort(byDate), posts: [...x.posts].sort(byDate) });
}
/** Adds many rows at once (Excel import). All are saved or none are. */
export async function importAll(x: { people: Person[]; entries: Entry[]; posts: Post[]; categories: Category[] }) {
  const categories = [...data.categories, ...x.categories.filter((c) => !data.categories.some((k) => k.name === c.name))];
  await db.withTransactionAsync(async () => {
    for (const p of x.people) await put('people', p.id, p); for (const e of x.entries) await put('entries', e.id, e);
    for (const p of x.posts) await put('posts', p.id, p); await put('settings', 'categories', categories);
  });
  set({ ...data, categories, people: [...data.people, ...x.people], entries: [...data.entries, ...x.entries].sort(byDate), posts: [...data.posts, ...x.posts].sort(byDate) });
}
