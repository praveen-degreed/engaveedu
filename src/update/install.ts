import { Directory, File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { canInstall, installUpdate, openInstallSetting } from '../../modules/app-update';
import type { Release } from './release';

// Downloads the new version into the app's temporary folder and hands it to Android.

const folder = () => new Directory(Paths.cache, 'update');
const appFile = (r: Release) => new File(folder(), `EngaVeedu-${r.version}.apk`);

/** The app can install it alone only when the file can be checked. */
export const isInstallable = (r: Release): r is Required<Release> => !!r.size && !!r.sha256;
/** Downloaded completely, maybe in an earlier visit. */
export function isDownloaded(r: Release): boolean {
  const f = appFile(r);
  return f.exists && f.size === r.size;
}
/** Files of versions that are installed by now, or of a download that was cut off. */
export function dropDownloads() {
  try {
    if (percent === null && folder().exists) folder().delete();
  } catch {
    // Android clears this folder by itself when space is needed.
  }
}

/** 0 to 100 while downloading. */
let percent: number | null = null;
const subs = new Set<() => void>();
function show(p: number | null) {
  if (p === percent) return;
  percent = p;
  subs.forEach((f) => f());
}
export const usePercent = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => percent,
  );

export async function download(r: Required<Release>): Promise<void> {
  if (percent !== null || isDownloaded(r)) return;
  dropDownloads();
  show(0);
  try {
    folder().create({ intermediates: true, idempotent: true });
    const part = new File(folder(), 'part');
    await File.createDownloadTask(r.url, part, {
      onProgress: ({ bytesWritten }) => show(Math.min(99, Math.floor((bytesWritten / r.size) * 100))),
    }).downloadAsync();
    if (part.size !== r.size) throw new Error('The file is not complete.');
    part.rename(appFile(r).name);
  } finally {
    show(null);
  }
}

export const isAllowed = canInstall;
/** Opens Android's setting and waits until the person is back. True when they allowed it. */
export function askToAllow(): Promise<boolean> {
  return new Promise((done) => {
    const s = AppState.addEventListener('change', (now) => {
      if (now !== 'active') return;
      s.remove();
      done(canInstall());
    });
    openInstallSetting();
  });
}

/** The app closes when this works. False: the person said no. A file that does not work is thrown away. */
export async function install(r: Required<Release>): Promise<boolean> {
  try {
    return await installUpdate(appFile(r).uri, r.sha256);
  } catch (e) {
    dropDownloads();
    throw e;
  }
}
