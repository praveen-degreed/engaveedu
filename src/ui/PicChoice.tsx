import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Pic } from '../icons/Icon';
import type { PicName } from '../icons/names';
import { C } from './theme';
import { T } from './Text';

/** Picture choice in a grid (categories, trades). */
export function PicChoice({
  icon,
  label,
  on,
  onPress,
  width = '23%',
  flex,
}: {
  icon: PicName;
  label: string;
  on?: boolean;
  onPress: () => void;
  width?: `${number}%`;
  /** shares a row equally with the others */ flex?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!on }}
      style={[
        s.pick,
        flex ? { flex: 1, minWidth: 0 } : { width },
        on && { borderColor: C.blue, backgroundColor: C.pick },
      ]}
    >
      <Pic name={icon} size={46} />
      <T size={12} numberOfLines={2} style={{ textAlign: 'center' }}>
        {label}
      </T>
    </Pressable>
  );
}

const s = StyleSheet.create({
  pick: {
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#fff',
    borderRadius: 18,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: 'transparent',
  },
});
