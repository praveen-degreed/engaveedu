import React from 'react';
import { Pressable } from 'react-native';
import { Line } from '../icons/Icon';
import type { LineName } from '../icons/names';
import { C } from './theme';

export function IconBtn({
  name,
  label,
  onPress,
  color = C.ink,
}: {
  name: LineName;
  label: string;
  onPress: () => void;
  color?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
    >
      <Line name={name} size={24} color={color} />
    </Pressable>
  );
}
