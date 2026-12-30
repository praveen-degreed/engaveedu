import React from 'react';
import { View } from 'react-native';
import { Pic } from '../icons/Icon';
import type { PicName } from '../icons/names';
import { useLook } from './look';

/** A picture on a white square, so it stands out on a strong colour. */
export function Tile({ name, size = 46 }: { name: PicName; size?: number }) {
  const look = useLook();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: look.round(size * 0.3),
        backgroundColor: '#FFFFFF',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Pic name={name} size={size * 0.8} />
    </View>
  );
}
