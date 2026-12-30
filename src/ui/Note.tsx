import React from 'react';
import { View } from 'react-native';
import { T } from './Text';
import { C } from './theme';

/** A short explanation on a pale blue ground. */
export const Note = ({ children }: { children: React.ReactNode }) => (
  <View style={{ backgroundColor: C.soft, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 12 }}>
    <T size={14}>{children}</T>
  </View>
);
