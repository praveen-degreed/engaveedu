import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Sub, T } from './Text';
import { C } from './theme';

export function Busy({ text }: { text: string }) {
  return (
    <View style={s.busy} accessibilityLiveRegion="polite">
      <ActivityIndicator size="large" color={C.blue} />
      <T w="semi">{text}</T>
      <Sub>Please keep the app open.</Sub>
    </View>
  );
}

const s = StyleSheet.create({ busy: { alignItems: 'center', gap: 10, paddingVertical: 60 } });
