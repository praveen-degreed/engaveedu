import { File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { when } from '../data/format';
import { photosOf } from '../data/allPhotos';
import { copyPhotos, dropPhotoFolder, photoFiles } from '../data/photos';
import {
  addHouse,
  fillEmptyHouse,
  getData,
  getHouses,
  type HouseRef,
  newId,
  onChange,
  readHouse,
  removeHouse,
  sweepHouses,
  switchHouse,
} from '../data/store';
import type { AppData } from '../data/types';
import { writeWorkbook } from '../excel';
import { DriveError, type DriveProblem } from './drive';
import { drive, signIn, signOut } from './google';
import {
  backup,
  BadBackup,
  fetchPhotos,
  findBackups,
  type Found,
  hashOf,
  isSaved,
  type Link,
  OtherBackup,
  readBackup,
  saveCopy,
} from './sync';

/** Kept in a small file. One Google account for the phone, and one Drive folder for each house (by house id). */
interface Kept {
  email: string;
  on: boolean;
  links: Record<string, Link | null>;
}
export interface BackupState {
  email: string;
  on: boolean;
  links: Record<string, Link | null>;
  busy: '' | 'signin' | 'backup' | 'restore' | 'photos' | 'copy' | 'delete';
  done: number;
  of: number;
  problem: DriveProblem | 'phone' | '';
  /** houses in Drive that are not on this phone */ found: Found[];
  /** by house id: its folder in Drive was changed by another phone, so this phone stopped saving there */ clash: Record<
    string,
    Found
  >;
  /** by house id: photos that are not in the backup */ missing: Record<string, number>;
}
const file = () => new File(Paths.document, 'drive-backup.json');
let kept: Kept = { email: '', on: false, links: {} };
let state: BackupState = {
  email: '',
  on: false,
  links: {},
  busy: '',
  done: 0,
  of: 0,
  problem: '',
  found: [],
  clash: {},
  missing: {},
};
const subs = new Set<() => void>();
const show = (x: Partial<BackupState>) => {
  state = { ...state, ...x };
  subs.forEach((f) => f());
};
async function keep(x: Partial<Kept>) {
  kept = { ...kept, ...x };
  await file().write(JSON.stringify(kept));
  show({ email: kept.email, on: kept.on, links: kept.links });
}
const keepLink = (id: string, link: Link | null) => keep({ links: { ...kept.links, [id]: link } });
const without = <T>(all: Record<string, T>, id: string) => {
  const { [id]: _, ...rest } = all;
  return rest;
};
export const useBackup = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => {
        subs.delete(f);
      };
    },
    () => state,
  );
export const getBackup = () => state;

const problemOf = (e: unknown): BackupState['problem'] =>
  e instanceof DriveError ? e.problem : e instanceof BadBackup ? 'other' : 'phone';
const progress = (done: number, of: number) => show({ done, of });
const linkFrom = (f: Found): Link => ({ folder: f.folder, hash: f.hash, sending: '', at: f.at, excel: '' });
/** A house that was never started has nothing worth a folder. */
const started = (d: AppData) => d.house.ready || d.entries.length > 0 || d.posts.length > 0;
export const isBackedUp = () => isSaved(kept.links[getHouses().current], getData());
let again = false;
const photosTried = new Set<string>();

/** Backs up every house that changed. One house with a problem does not stop the others. Never throws: the result is in the state. */
export async function backupNow(asked = false): Promise<void> {
  if (!kept.on) return;
  if (state.busy) {
    again = true;
    return;
  }
  let problem: BackupState['problem'] = '';
  let first = true;
  do {
    again = false;
    for (const h of getHouses().list)
      try {
        const data = await readHouse(h.id);
        if (!started(data) || state.clash[h.id]) continue;
        const files = photoFiles(h.photos);
        if (!isSaved(kept.links[h.id], data) || (asked && first && h.id === getHouses().current)) {
          show({ busy: 'backup', problem: '', done: 0, of: 0 });
          await backup(drive, {
            data,
            link: kept.links[h.id] ?? null,
            photos: files,
            excel: () => writeWorkbook(data),
            remember: (link) => keepLink(h.id, link),
            progress,
            now: new Date().toISOString(),
          });
        }
        const link = kept.links[h.id];
        if (link && !photosTried.has(h.id)) {
          if (photosOf(data).some((n) => !files.has(n))) {
            show({ busy: 'photos', problem: '', done: 0, of: 0 });
            show({
              missing: { ...state.missing, [h.id]: await fetchPhotos(drive, link.folder, data, files, progress) },
            });
          }
          photosTried.add(h.id);
        }
      } catch (e) {
        if (e instanceof OtherBackup) show({ clash: { ...state.clash, [h.id]: e.found } });
        else {
          problem = problemOf(e);
          if (problem === 'offline' || problem === 'signin') break;
        }
      }
    first = false;
  } while (again && !problem);
  if (getBackup().busy) show({ busy: '', problem });
  else if (problem) show({ problem });
}
/** Backs up, then saves a dated Excel beside the backup. Returns its name, or null when it was not saved: the reason is in the state. */
export async function saveExcelCopy(): Promise<string | null> {
  if (!kept.on || state.busy) return null;
  const id = getHouses().current;
  await backupNow(true); // makes sure the folder is there and that the copy matches the backup
  const link = kept.links[id];
  if (state.busy || state.problem || state.clash[id] || !link) return null;
  show({ busy: 'copy', done: 0, of: 0 });
  try {
    const now = await readHouse(id);
    const stamp = when(new Date().toISOString()).replace(',', '').replace(':', '.');
    const name = await saveCopy(drive, link.folder, now.house.name, stamp, new Uint8Array(writeWorkbook(now)));
    show({ busy: '' });
    if (again) void backupNow();
    return name;
  } catch (e) {
    show({ busy: '', problem: problemOf(e) });
    return null;
  }
}
const notHere = (list: Found[]) => {
  const mine = new Set(getHouses().list.map((h) => kept.links[h.id]?.folder));
  return list.filter((f) => !mine.has(f.folder));
};
/** Signs in and turns the backup on. Houses on the phone are never changed by this: each one gets, or keeps, its own folder. fresh: only look, because no house was started yet. */
export async function connect(fresh: boolean): Promise<void> {
  if (state.busy) return;
  show({ busy: 'signin', problem: '', found: [] });
  try {
    const email = await signIn();
    if (!email) return show({ busy: '' });
    if (email !== kept.email) {
      await keep({ email, on: false, links: {} });
      show({ clash: {}, missing: {} });
    }
    const list = await findBackups(drive);
    const links = { ...kept.links };
    for (const h of getHouses().list) {
      if (links[h.id]) continue;
      const now = hashOf(await readHouse(h.id));
      const same = list.find((f) => f.hash === now && !Object.values(links).some((l) => l?.folder === f.folder));
      if (same) links[h.id] = linkFrom(same);
    }
    await keep({ links, on: kept.on || !fresh });
    show({ busy: '', found: notHere(list) });
    void backupNow();
  } catch (e) {
    show({ busy: '', problem: problemOf(e) });
  }
}
/** Looks again for houses in Drive that are not on this phone. */
export async function lookInDrive(): Promise<void> {
  if (!kept.on || state.busy) return;
  try {
    show({ found: notHere(await findBackups(drive)) });
  } catch (e) {
    show({ problem: problemOf(e) });
  }
}

/** Puts a house from Drive on the phone, beside the ones already here, and opens it. Photos may still be coming when it returns true. */
export async function bringHouse(f: Found): Promise<boolean> {
  if (state.busy) return false;
  show({ busy: 'restore', problem: '', done: 0, of: 0 });
  try {
    const data = await readBackup(drive, f);
    const here = getHouses().current;
    const empty = !started(getData());
    const id = empty ? here : newId();
    await keepLink(id, linkFrom(f)); // first, so that a stop in between never makes a second folder for this house
    if (empty) await fillEmptyHouse(data);
    else {
      await addHouse(data, id);
      await switchHouse(id);
    }
    // The house that was linked to this folder before, if any, gets a folder of its own.
    const old = getHouses().list.find((h) => h.id !== id && kept.links[h.id]?.folder === f.folder);
    if (old) {
      await keepLink(old.id, null);
      show({ clash: without(state.clash, old.id) });
    }
    await keep({ on: true });
    photosTried.delete(id);
    show({ busy: '', found: state.found.filter((x) => x.folder !== f.folder) });
    void backupNow();
    return true;
  } catch (e) {
    show({ busy: '', problem: problemOf(e) });
    return false;
  }
}
/** This phone's copy gets a new folder. The one changed by another phone stays in Drive. */
export async function ownFolder(id: string) {
  if (state.busy) return;
  try {
    await keepLink(id, null);
    show({ clash: without(state.clash, id) });
    await backupNow();
    void lookInDrive();
  } catch (e) {
    show({ problem: problemOf(e) });
  }
}
export async function disconnect() {
  if (state.busy) return;
  await signOut();
  await keep({ on: false });
  show({ found: [], problem: '' });
}

const dropFiles = (h: HouseRef) => {
  dropPhotoFolder(h.photos);
  const x = lastExcel(h.id);
  if (x.exists) x.delete();
};
/** The last time an Excel of this house was shared. */
export const lastExcel = (id = getHouses().current) =>
  new File(Paths.document, id === 'first' ? 'last-excel.json' : `last-excel-${id}.json`);
/** Deletes a house from the phone. With drive, its folder goes to Drive's bin first; if that fails nothing is deleted. Returns false and sets the problem when it did not work. */
export async function deleteHouse(id: string, inDrive: boolean): Promise<boolean> {
  if (state.busy) return false;
  show({ busy: 'delete', problem: '' });
  try {
    const link = kept.links[id];
    if (inDrive && link) await drive.bin(link.folder);
    await removeHouse(id);
    await keep({ links: without(kept.links, id) });
    await sweepHouses(dropFiles);
    show({ busy: '', clash: without(state.clash, id), missing: without(state.missing, id) });
    void lookInDrive();
    return true;
  } catch (e) {
    show({ busy: '', problem: problemOf(e) });
    return false;
  }
}
/** Everything of this app goes from the phone. Drive stays as it is. */
export async function eraseAll(): Promise<boolean> {
  if (state.busy) return false;
  show({ busy: 'delete', problem: '' });
  try {
    await signOut();
    await keep({ email: '', on: false, links: {} });
    for (const h of getHouses().list) await removeHouse(h.id);
    await sweepHouses(dropFiles);
    dropSavedCopy();
    show({ busy: '', found: [], clash: {}, missing: {} });
    return true;
  } catch (e) {
    show({ busy: '', problem: problemOf(e) });
    return false;
  }
}

/** Until 2.0 a restore replaced the house on the phone and left the old one in this file. */
const before = () => new File(Paths.document, 'before-restore.json');
export interface SavedCopy {
  at: string;
  data: AppData;
}
export function savedCopy(): SavedCopy | null {
  try {
    const f = before();
    if (!f.exists) return null;
    const x = JSON.parse(f.textSync()) as { savedAt: string; data: AppData };
    return Array.isArray(x.data?.entries) ? { at: x.savedAt, data: x.data } : null;
  } catch {
    return null;
  }
}
export function dropSavedCopy() {
  const f = before();
  if (f.exists) f.delete();
}
/** Puts that old house back, beside the others, and opens it. Its photos were left in the first photo folder. */
export async function bringSavedCopy(): Promise<boolean> {
  const x = savedCopy();
  if (!x) return false;
  const id = newId();
  await copyPhotos('photos', `photos-${id}`, photosOf(x.data));
  await addHouse(x.data, id);
  dropSavedCopy();
  await switchHouse(id);
  return true;
}

function readKept(): Kept {
  const x = JSON.parse(file().textSync()) as Kept & { link?: Link | null };
  return { email: x.email, on: x.on, links: x.links ?? { first: x.link ?? null } }; // until 2.0 there was one house and one link
}
/** Starts automatic backups: shortly after a change, and at once when the app goes to the background. */
export function startBackups(): () => void {
  try {
    if (file().exists) kept = readKept();
  } catch {
    /* unreadable: the person signs in again and nothing in Drive is overwritten */
  }
  show({ email: kept.email, on: kept.on, links: kept.links });
  void sweepHouses(dropFiles);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const run = () => {
    clearTimeout(timer);
    void backupNow();
  };
  const off = onChange(() => {
    clearTimeout(timer);
    timer = setTimeout(run, 10000);
  });
  const app = AppState.addEventListener('change', run);
  timer = setTimeout(run, 3000);
  return () => {
    off();
    app.remove();
    clearTimeout(timer);
  };
}
export const PROBLEM: Record<Exclude<BackupState['problem'], ''>, string> = {
  offline: 'No internet. The backup will run by itself when you are online and open the app.',
  signin: 'Google asks you to sign in again.',
  permission: 'EngaVeedu was not allowed to save in Drive. Sign in again and keep the Drive box ticked.',
  full: 'Your Google Drive is full. Free some space, then try again.',
  setup: 'Google does not know this app yet. The app must be registered in Google Cloud first.',
  busy: 'Google Drive is busy. Try again in a few minutes.',
  missing: 'A file was not found in Drive. Try again.',
  other: 'Google Drive could not do this. Try again.',
  phone: 'The phone could not read or save a file. Check that it has free space, then try again.',
};
/** One line about the backup of a house. */
export function statusLine(
  b: BackupState,
  id: string,
): {
  title: string;
  text: string;
  tag: string;
  tone: 'ok' | 'warn' | 'bad';
  /** worth showing on Home */ warn: boolean;
} {
  const at = b.links[id]?.at;
  const last = at ? `Last backup ${when(at)}` : '';
  if (!b.on)
    return {
      title: 'Data is only on this phone',
      text: 'Turn on Google Drive backup',
      tag: 'Off',
      tone: 'warn',
      warn: true,
    };
  if (b.clash[id])
    return { title: 'Changed on another phone', text: 'Choose what to keep', tag: 'Choose', tone: 'warn', warn: true };
  if (b.busy === 'copy')
    return { title: 'Saving your Excel', text: 'Saving a copy in Drive', tag: 'Working', tone: 'ok', warn: false };
  if (b.busy)
    return {
      title: 'Backing up',
      text: b.of ? `Photo ${b.done + 1} of ${b.of}` : 'Working',
      tag: 'Working',
      tone: 'ok',
      warn: false,
    };
  if (b.problem)
    return {
      title: 'Backup did not finish',
      text: last || 'Tap to see why',
      tag: 'Check',
      tone: 'bad',
      warn: b.problem !== 'offline',
    };
  return { title: 'Backed up', text: last || 'Starting', tag: 'On', tone: 'ok', warn: false };
}
