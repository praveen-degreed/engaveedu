import React from 'react';
import { View } from 'react-native';
import { C } from './theme';

export function Bar({ value, of, dark }: { value: number; of: number; dark?: boolean }) {
  const p = of > 0 ? Math.min(100, (value / of) * 100) : 0;
  return (
    <View
      style={{
        height: 8,
        borderRadius: 4,
        backgroundColor: dark ? 'rgba(255,255,255,.18)' : C.soft,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          height: 8,
          borderRadius: 4,
          width: `${p}%`,
          backgroundColor: value > of && of > 0 ? '#FF7A66' : dark ? C.sky : C.blue,
        }}
      />
    </View>
  );
}
