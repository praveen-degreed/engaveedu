import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Pic } from '../../icons/Icon';
import type { PicName } from '../../icons/names';
import { T } from '../../ui';
import { C } from '../../ui/theme';

/** A small choice that shares its row equally with the others. */
export function Chip({
  label,
  on = false,
  onPress,
  icon,
}: {
  label: string;
  on?: boolean;
  onPress: () => void;
  icon?: PicName;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[s.chip, on && { backgroundColor: C.navy }]}
    >
      {icon && <Pic name={icon} size={22} />}
      <T w="semi" size={14} color={on ? '#fff' : C.ink} numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
}

const s = StyleSheet.create({
  chip: {
    flex: 1,
    height: 42,
    borderRadius: 16,
    backgroundColor: '#fff',
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
});
