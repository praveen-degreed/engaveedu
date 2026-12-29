import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { C } from './theme';
import { Sub, T } from './Text';

export function Head({ title, right, onRight }: { title: string; right?: string; onRight?: () => void }) {
  return (
    <View style={s.head}>
      <T w="semi" size={16}>
        {title}
      </T>
      {!!right &&
        (onRight ? (
          <Pressable onPress={onRight} hitSlop={12} accessibilityRole="button">
            <T w="semi" size={14} color={C.blue}>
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
