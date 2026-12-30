import { File, Paths } from 'expo-file-system';
import React, { createContext, useContext, useSyncExternalStore } from 'react';
import { type ImageStyle, StyleSheet, type TextStyle, useColorScheme, type ViewStyle } from 'react-native';
import { type Look, type LookName, LOOKS } from './looks';

/** Light or dark, or whatever the phone is set to. */
export type Mode = 'phone' | 'light' | 'dark';
interface Choice {
  name: LookName;
  mode: Mode;
}
const MODES: Mode[] = ['phone', 'light', 'dark'];
const file = () => new File(Paths.document, 'look.json');

function read(): Choice {
  try {
    const f = file();
    const c = f.exists ? (JSON.parse(f.textSync()) as Choice) : null;
    if (c && c.name in LOOKS && MODES.includes(c.mode)) return c;
  } catch {
    // A broken file only means starting with the usual look.
  }
  return { name: 'colour', mode: 'phone' };
}

let chosen = read();
const subs = new Set<() => void>();

/** Belongs to this phone, not to a house: it is not in the backup. */
export function chooseLook(change: Partial<Choice>) {
  chosen = { ...chosen, ...change };
  subs.forEach((f) => f());
  try {
    file().write(JSON.stringify(chosen));
  } catch {
    // Not kept: the app starts with the look before this one.
  }
}

export const useChosenLook = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => chosen,
  );

const Fixed = createContext<Look | null>(null);
/** Everything inside keeps this look, whatever the person chose. */
export const LookOf = ({ look, children }: { look: Look; children: React.ReactNode }) => (
  <Fixed.Provider value={look}>{children}</Fixed.Provider>
);

export function useIsDark() {
  const { mode } = useChosenLook();
  const phone = useColorScheme();
  return mode === 'phone' ? phone === 'dark' : mode === 'dark';
}

/** The colours, fonts and corners to draw with. */
export function useLook(): Look {
  const { name } = useChosenLook();
  const now = LOOKS[name][useIsDark() ? 'dark' : 'light'];
  return useContext(Fixed) ?? now;
}

type Styles = Record<string, ViewStyle | TextStyle | ImageStyle>;
/** Like StyleSheet.create, for styles that depend on the look. Gives a hook; each look is worked out once. */
export function makeStyles<S extends Styles>(make: (look: Look) => S) {
  const made = new Map<Look, S>();
  return function useStyles(): S {
    const look = useLook();
    let s = made.get(look);
    if (!s) {
      s = StyleSheet.create(make(look)) as S;
      made.set(look, s);
    }
    return s;
  };
}
