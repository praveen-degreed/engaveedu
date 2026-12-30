import { useState } from 'react';
import { Alert, Linking } from 'react-native';
import {
  askToAllow,
  download,
  install,
  isAllowed,
  isDownloaded,
  isInstallable,
  usePercent,
} from '../../update/install';
import type { Release } from '../../update/release';

const openBrowser = (url: string) =>
  Linking.openURL(url).catch(() =>
    Alert.alert('Could not open the browser', 'Check that your phone has a browser, then try again.'),
  );
const offerBrowser = (title: string, text: string, url: string) =>
  Alert.alert(title, `${text} You can also download it in your browser, then open the file.`, [
    { text: 'Close', style: 'cancel' },
    { text: 'Use browser', onPress: () => void openBrowser(url) },
  ]);

/** Updating in two taps: download, then install. The app closes to install, so it never starts by itself. */
export function useInstall(r: Release | null) {
  const percent = usePercent();
  const [busy, setBusy] = useState(false);
  const isReady = !!r && percent === null && isDownloaded(r);

  const startInstall = async (x: Required<Release>) => {
    setBusy(true);
    try {
      await install(x);
    } catch {
      offerBrowser('Could not install', 'Check that your phone has free space, then try again.', x.url);
    } finally {
      setBusy(false);
    }
  };
  const press = () => {
    if (!r || busy) return;
    if (!isInstallable(r)) {
      void openBrowser(r.url);
    } else if (!isReady) {
      download(r).catch(() =>
        offerBrowser('Could not download', 'Check your internet and free space, then try again.', r.url),
      );
    } else if (isAllowed()) {
      void startInstall(r);
    } else {
      Alert.alert(
        'Allow updates',
        'On the next page, turn on the switch for EngaVeedu, then come back. You do this once.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open', onPress: () => void askToAllow().then((yes) => (yes ? startInstall(r) : undefined)) },
        ],
      );
    }
  };
  return { percent, isReady, busy, press };
}
