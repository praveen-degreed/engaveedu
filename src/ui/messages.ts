import { Alert, Platform, ToastAndroid } from 'react-native';

/** Shows what went wrong and what to do. The form behind it stays as it was. */
export const showError = (title: string, e: unknown) =>
  Alert.alert(title, e instanceof Error && e.message ? e.message : 'Please try again.');

export const say = (text: string) => {
  if (Platform.OS === 'android') ToastAndroid.show(text, ToastAndroid.SHORT);
};

export const saveFailed = (what = 'Nothing was changed. Check that your phone has free space, then try again.') =>
  Alert.alert('Could not save', what);
