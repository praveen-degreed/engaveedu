import { Alert, Linking } from 'react-native';
import type { Release } from '../../update/release';

/** Android installs only what the person opens, so the browser downloads the file and they tap it. */
export const openUpdate = ({ version, url }: Release) =>
  Alert.alert(
    `Update to ${version}`,
    'Your browser downloads the new app. When it is done, open the file and tap Update. Your data stays.',
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Download',
        onPress: () =>
          Linking.openURL(url).catch(() =>
            Alert.alert('Could not open the browser', 'Check that your phone has a browser, then try again.'),
          ),
      },
    ],
  );
