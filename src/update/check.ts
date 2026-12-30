import { File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import app from '../../app.json';
import { dropDownloads } from './install';
import { isNewer, readRelease, type Release } from './release';

/** The version on this phone. A release is built only when its tag matches this one. */
export const version = app.expo.version;
const LATEST = 'https://api.github.com/repos/praveen-degreed/engaveedu/releases/latest';
const DAY = 24 * 60 * 60 * 1000;

interface Saved {
  /** when GitHub last answered */ at: number;
  release: Release | null;
  /** the version the person chose Later for */ later?: string;
}
const file = () => new File(Paths.document, 'update.json');

function read(): Saved {
  try {
    const f = file();
    if (f.exists) return JSON.parse(f.textSync()) as Saved;
  } catch {
    // A broken file only means asking GitHub again.
  }
  return { at: 0, release: null };
}

let saved = read();
const subs = new Set<() => void>();
function keep(next: Saved) {
  saved = next;
  subs.forEach((f) => f());
  try {
    file().write(JSON.stringify(next));
  } catch {
    // Not kept: the app asks again next time it opens.
  }
}

/** Asks GitHub for the latest version. Sends nothing about the person or the house. */
export async function checkNow(): Promise<void> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 15_000);
  try {
    const r = await fetch(LATEST, { headers: { Accept: 'application/vnd.github+json' }, signal: stop.signal });
    if (!r.ok) throw new Error(`GitHub answered ${r.status}`);
    keep({ ...saved, at: Date.now(), release: readRelease(await r.json()) });
  } finally {
    clearTimeout(timer);
  }
}

const checkDaily = () => {
  // A clock that was moved back must not stop the checks.
  if (Math.abs(Date.now() - saved.at) > DAY) checkNow().catch(() => {}); // offline: asks again when the app is opened
};

/** Looks when the app opens or comes back, at most once a day. */
export function startUpdateChecks() {
  if (!getUpdate()) dropDownloads();
  checkDaily();
  const s = AppState.addEventListener('change', (now) => now === 'active' && checkDaily());
  return () => s.remove();
}

export const remindLater = () => keep({ ...saved, later: saved.release?.version });

/** The newer version, if there is one. hidden: the person chose Later for it. */
export const getUpdate = () =>
  saved.release && isNewer(saved.release.version, version)
    ? { ...saved.release, hidden: saved.later === saved.release.version }
    : null;

export function useUpdate() {
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => saved,
  );
  return getUpdate();
}
