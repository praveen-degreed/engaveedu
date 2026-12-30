import { useEffect, useRef, useState } from 'react';
import { Alert, Linking } from 'react-native';
import { dropUnusedPhotos, getPdfPages, getPhoto } from '../../data/photos';

const showDenied = () =>
  Alert.alert(
    'The camera is not allowed',
    'Allow the camera for EngaVeedu in phone settings, or pick a photo from the gallery.',
    [
      { text: 'Not now', style: 'cancel' },
      { text: 'Open settings', onPress: () => void Linking.openSettings().catch(() => {}) },
    ],
  );

/** Adds photos to a form. When the form closes, by saving or by leaving, photo files that no saved entry uses are removed. */
export function useEntryPhotos(first: string[], onAdd: (name: string) => void) {
  const [busy, setBusy] = useState(false);
  const taking = useRef(false);
  const alive = useRef(true);
  const touched = useRef(new Set(first));

  useEffect(() => {
    alive.current = true;
    const files = touched.current;
    return () => {
      alive.current = false;
      dropUnusedPhotos(files);
    };
  }, []);

  /** Checked when Save is pressed, because the button may not be drawn as busy yet. */
  const isTaking = () => taking.current;
  const take = async (where: 'camera' | 'gallery' | 'pdf') => {
    if (taking.current) return;
    taking.current = true;
    setBusy(true);
    try {
      const r = where === 'pdf' ? await getPdfPages() : await getPhoto(where);
      if ('problem' in r) {
        if (r.problem === 'denied') showDenied();
        return;
      }
      const names = 'name' in r ? [r.name] : r;
      for (const n of names) touched.current.add(n);
      if (alive.current) names.forEach(onAdd);
      else dropUnusedPhotos(names);
    } catch {
      if (where === 'pdf')
        Alert.alert('Could not open this PDF', 'It may have a password. Add a screenshot of it instead.');
      else
        Alert.alert('Could not add the photo', 'What you typed is not affected. Try again, or save without a photo.');
    } finally {
      taking.current = false;
      if (alive.current) setBusy(false);
    }
  };
  const ask = (title: string) =>
    Alert.alert(
      title,
      'Take it now, or choose one you already have.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Gallery', onPress: () => void take('gallery') },
        { text: 'Camera', onPress: () => void take('camera') },
      ],
      { cancelable: true },
    );
  return { busy, ask, take, isTaking };
}
