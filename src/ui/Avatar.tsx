import React from 'react';
import { View } from 'react-native';
import { useLook } from './look';
import { T } from './Text';

const FACES = ['#FFC94D', '#FFB3A3', '#9CC4FF', '#A6E3C4', '#D0BCFF'];

/** First letter of a name on a colour that stays the same for that name. */
export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  const look = useLook();
  const n = name.trim();
  const k = Array.from(n).reduce((a, c) => a + c.codePointAt(0)!, 0) % FACES.length;
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: look.round(size / 2),
        backgroundColor: FACES[k],
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <T w="semi" size={Math.round(size * 0.42)} color="#14151A">
        {(Array.from(n)[0] ?? '?').toUpperCase()}
      </T>
    </View>
  );
}
