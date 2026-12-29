import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Pic } from '../icons/Icon';
import type { PicName } from '../icons/names';
import { C } from './theme';

export function Tile({ name, size = 46 }: { name: PicName; size?: number }) {
  return (
    <View
      style={[
        s.tile,
        {
          width: size,
          height: size,
          borderRadius: size * 0.3,
          backgroundColor: ['labour', 'sand', 'electric'].includes(name)
            ? '#FFF3D6'
            : ['bricks', 'wood', 'tea', 'centring', 'carpenter'].includes(name)
              ? '#FDEBE1'
              : C.soft,
        },
      ]}
    >
      <Pic name={name} size={size * 0.8} />
    </View>
  );
}

const s = StyleSheet.create({ tile: { alignItems: 'center', justifyContent: 'center' } });
