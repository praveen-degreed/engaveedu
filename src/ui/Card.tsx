import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { C } from './theme';

export function Card({ children, style, pad = 14 }: { children: React.ReactNode; style?: ViewStyle; pad?: number }) {
  return <View style={[s.card, { padding: pad }, style]}>{children}</View>;
}

const s = StyleSheet.create({
  card: {
    backgroundColor: C.card,
    borderRadius: 22,
    shadowColor: C.navy,
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
});
