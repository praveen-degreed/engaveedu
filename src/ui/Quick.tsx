import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import type { PicName } from '../icons/names';
import { Pic } from '../icons/Icon';
import { Card } from './Card';
import { T } from './Text';

/** Three big picture buttons in one card. */
export function Quick({ items }: { items: { icon: PicName; label: string; onPress: () => void }[] }) {
  return (
    <Card pad={8} style={{ flexDirection: 'row' }}>
      {items.map((x) => (
        <Pressable
          key={x.label}
          onPress={x.onPress}
          accessibilityRole="button"
          style={({ pressed }) => [s.quick, pressed && { opacity: 0.6 }]}
        >
          <Pic name={x.icon} size={50} />
          <T w="semi" size={13} style={{ textAlign: 'center' }}>
            {x.label}
          </T>
        </Pressable>
      ))}
    </Card>
  );
}

const s = StyleSheet.create({ quick: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 8, minHeight: 80 } });
