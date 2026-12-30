import React from 'react';
import { View } from 'react-native';
import { T } from './Text';
import { useLook } from './look';

/** A short explanation on a pale blue ground. */
export const Note = ({ children }: { children: React.ReactNode }) => {
  const look = useLook();
  return (
    <View
      style={{ backgroundColor: look.soft, borderRadius: look.round(18), paddingHorizontal: 14, paddingVertical: 12 }}
    >
      <T size={14}>{children}</T>
    </View>
  );
};
