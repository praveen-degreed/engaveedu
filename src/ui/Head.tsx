import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useLook } from './look';
import { Sub, T } from './Text';

export function Head({ title, right, onRight }: { title: string; right?: string; onRight?: () => void }) {
  const look = useLook();
  return (
    <View style={s.head}>
      <T w="bold" size={18}>
        {title}
      </T>
      {!!right &&
        (onRight ? (
          <Pressable onPress={onRight} hitSlop={12} accessibilityRole="button">
            <T w="semi" size={14} color={look.accent}>
              {right}
            </T>
          </Pressable>
        ) : (
          <Sub>{right}</Sub>
        ))}
    </View>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: -4 },
});
