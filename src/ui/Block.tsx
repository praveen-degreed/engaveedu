import React from 'react';
import { View, type ViewStyle } from 'react-native';
import { useLook } from './look';
import type { Block as Colours } from './looks';

/** A filled card in one of the strong colours of the look. */
export function Block({ on, children, style }: { on: Colours; children: React.ReactNode; style?: ViewStyle }) {
  const look = useLook();
  return (
    <View style={[{ backgroundColor: on.bg, borderRadius: look.cardCorner, padding: 18 }, style]}>{children}</View>
  );
}
