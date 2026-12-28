import { File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { when } from '../data/format';
import { photoFiles } from '../data/photos';
import { getData, onChange, replaceAll } from '../data/store';
import { writeWorkbook } from '../excel';
import type { Tone } from '../ui/kit';
import { DriveError, type DriveProblem } from './drive';
import { drive, signIn, signOut } from './google';
import { BadBackup, backup, fetchPhotos, findBackups, hashOf, OtherBackup, photosOf, readBackup, saveCopy, type Found, type Link } from './sync';

/** Kept in a small file. on is false until the person has chosen what to do with a backup that was already in Drive. */
interface Kept { email: string; on: boolean; link: Link | null }
export interface BackupState { email: string; on: boolean; at: string; busy: '' | 'signin' | 'backup' | 'restore' | 'photos' | 'copy'; done: number; of: number; problem: DriveProblem | 'phone' | ''; /** backups in Drive that this phone did not make: the person must choose */ found: Found[]; missing: number }
const file = () => new File(Paths.document, 'drive-backup.json');
let kept: Kept = { email: '', on: false, link: null };
let state: BackupState = { email: '', on: false, at: '', busy: '', done: 0, of: 0, problem: '', found: [], missing: 0 };
const subs = new Set<() => void>();
const show = (x: Partial<BackupState>) => { state = { ...state, ...x }; subs.forEach((f) => f()); };
async function keep(x: Partial<Kept>) { kept = { ...kept, ...x }; await file().write(JSON.stringify(kept)); show({ email: kept.on || kept.email ? kept.email : '', on: kept.on, at: kept.link?.at ?? '' }); }
export const useBackup = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => state);

export const getBackup = () => state;

const problemOf = (e: unknown): BackupState['problem'] => (e instanceof DriveError ? e.problem : 'phone');
const progress = (done: number, of: number) => show({ done, of });
export const isBackedUp = () => !!kept.link && kept.link.excel === kept.link.hash && kept.link.hash === hashOf(getData());
let again = false; let photosTried = false;

/** Backs up now if anything changed. Never throws: the result is in the state. */
export async function backupNow(): Promise<void> {
  if (!kept.on || state.found.length) return; if (state.busy) { again = true; return; }
  show({ busy: 'backup', problem: '', done: 0, of: 0 });
  try {
    do {
      again = false; const data = getData();
      await backup(drive, { data, link: kept.link, photos: photoFiles, excel: () => writeWorkbook(data), remember: (link) => keep({ link }), progress, now: new Date().toISOString() });
    } while (again);
    if (!photosTried) { photosTried = true; await bringPhotos(); }
    show({ busy: '' });
  } catch (e) { if (e instanceof OtherBackup) show({ busy: '', found: [e.found] }); else show({ busy: '', problem: problemOf(e) }); }
}
/** Backs up, then saves a dated Excel beside the backup. Returns its name, or null when it was not saved: the reason is in the state. */
export async function saveExcelCopy(): Promise<string | null> {
  if (!kept.on || state.busy) return null;
  await backupNow(); // makes sure the folder is there and that the copy matches the backup
  if (state.busy || state.problem || state.found.length || !kept.link) return null;
  show({ busy: 'copy', done: 0, of: 0 });
  try {
    const now = getData(); const stamp = when(new Date().toISOString()).replace(',', '').replace(':', '.');
    const name = await saveCopy(drive, kept.link.folder, now.house.name, stamp, new Uint8Array(writeWorkbook(now)));
    show({ busy: '' }); if (again) void backupNow(); return name;
  } catch (e) { show({ busy: '', problem: problemOf(e) }); return null; }
}
async function bringPhotos() {
  const data = getData(); if (!kept.link || !photosOf(data).some((n) => !photoFiles.has(n))) return show({ missing: 0 });
  show({ busy: 'photos', done: 0, of: 0 }); show({ missing: await fetchPhotos(drive, kept.link.folder, data, photoFiles, progress) });
}
/** Signs in, then either starts the backup or shows what is already in Drive. */
export async function connect(fresh: boolean): Promise<void> {
  if (state.busy) return; show({ busy: 'signin', problem: '', found: [] });
  try {
    const email = await signIn(); if (!email) return show({ busy: '' });
    if (email !== kept.email) await keep({ email, on: false, link: null });
    const list = await findBackups(drive); const now = hashOf(getData());
    const mine = list.find((f) => f.folder === kept.link?.folder && (f.hash === kept.link.hash || f.hash === kept.link.sending)) ?? (fresh ? undefined : list.find((f) => f.hash === now));
    if (mine || (!list.length && !fresh)) { await keep({ on: true, link: mine ? { folder: mine.folder, hash: mine.hash, sending: '', at: mine.at, excel: '' } : null }); show({ busy: '' }); return backupNow(); }
    show({ busy: '', found: list });
  } catch (e) { show({ busy: '', problem: problemOf(e) }); }
}
/** Replaces what is on the phone with a backup. Returns true when the data is in place; photos may still be coming. */
export async function restore(f: Found): Promise<boolean> {
  if (state.busy) return false; show({ busy: 'restore', problem: '', done: 0, of: 0 });
  try {
    const data = await readBackup(drive, f); const old = getData();
    if (old.entries.length || old.posts.length) await new File(Paths.document, 'before-restore.json').write(JSON.stringify({ app: 'engaveedu', version: 1, savedAt: new Date().toISOString(), data: old }));
    await keep({ on: false }); await replaceAll(data);
    await keep({ on: true, link: { folder: f.folder, hash: f.hash, sending: '', at: f.at, excel: '' } }); show({ busy: '', found: [] }); photosTried = false; void backupNow(); return true;
  } catch (e) { show({ busy: '', problem: e instanceof BadBackup ? 'other' : problemOf(e) }); return false; }
}
/** Keeps the phone's data and starts a new folder. The backup already in Drive stays as it is. */
export async function keepPhone() { if (state.busy) return; try { await keep({ on: true, link: null }); show({ found: [] }); await backupNow(); } catch (e) { show({ problem: problemOf(e) }); } }
export async function disconnect() { if (state.busy) return; await signOut(); await keep({ on: false }); show({ found: [], problem: '' }); }

/** Starts automatic backups: shortly after a change, and at once when the app goes to the background. */
export function startBackups(): () => void {
  try { if (file().exists) kept = JSON.parse(file().textSync()) as Kept; } catch { /* unreadable: the person signs in again and nothing in Drive is overwritten */ }
  show({ email: kept.email, on: kept.on, at: kept.link?.at ?? '' });
  let timer: ReturnType<typeof setTimeout> | undefined; const run = () => { clearTimeout(timer); if (kept.on && !isBackedUp()) void backupNow(); };
  const off = onChange(() => { clearTimeout(timer); timer = setTimeout(run, 10000); });
  const app = AppState.addEventListener('change', run); timer = setTimeout(() => { run(); if (kept.on && !state.busy && !photosTried) { photosTried = true; bringPhotos().then(() => show({ busy: '' }), (e) => show({ busy: '', problem: problemOf(e) })); } }, 3000);
  return () => { off(); app.remove(); clearTimeout(timer); };
}
export const PROBLEM: Record<Exclude<BackupState['problem'], ''>, string> = {
  offline: 'No internet. The backup will run by itself when you are online and open the app.', signin: 'Google asks you to sign in again.', permission: 'EngaVeedu was not allowed to save in Drive. Sign in again and keep the Drive box ticked.',
  full: 'Your Google Drive is full. Free some space, then try again.', setup: 'Google does not know this app yet. The app must be registered in Google Cloud first.', busy: 'Google Drive is busy. Try again in a few minutes.',
  missing: 'A file was not found in Drive. Try again.', other: 'Google Drive could not do this. Try again.', phone: 'The phone could not read or save a file. Check that it has free space, then try again.',
};
export function statusLine(b: BackupState): { title: string; text: string; tag: string; tone: Tone; /** worth showing on Home */ warn: boolean } {
  if (b.found.length) return { title: 'Choose your backup', text: 'Another backup is in Drive', tag: 'Choose', tone: 'warn', warn: true };
  if (!b.on) return { title: 'Data is only on this phone', text: 'Turn on Google Drive backup', tag: 'Off', tone: 'warn', warn: true };
  if (b.busy === 'copy') return { title: 'Saving your Excel', text: 'Saving a copy in Drive', tag: 'Working', tone: 'ok', warn: false };
  if (b.busy) return { title: 'Backing up', text: b.of ? `Photo ${b.done + 1} of ${b.of}` : 'Working', tag: 'Working', tone: 'ok', warn: false };
  if (b.problem) return { title: 'Backup did not finish', text: b.at ? `Last backup ${when(b.at)}` : 'Tap to see why', tag: 'Check', tone: 'bad', warn: b.problem !== 'offline' };
  return { title: 'Backed up', text: b.at ? `Last backup ${when(b.at)}` : 'Starting', tag: 'On', tone: 'ok', warn: false };
}
