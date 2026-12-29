import { useNavigation, usePreventRemove } from '@react-navigation/native';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
/** Asks before a form with unsaved typing is closed. Returns the function that closes it after a successful save. */
export function useLeaveGuard(dirty: boolean): () => void {
  const nav = useNavigation();
  const [done, setDone] = useState(false);
  usePreventRemove(dirty && !done, ({ data }) =>
    Alert.alert('Leave without saving?', 'What you typed here will be lost.', [
      { text: 'Stay', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: () => nav.dispatch(data.action) },
    ]),
  );
  useEffect(() => {
    if (done) nav.goBack();
  }, [done, nav]);
  return () => setDone(true);
}
