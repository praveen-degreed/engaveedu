import React from 'react';
import { Text, TextProps } from 'react-native';
import { C, F } from './theme';

type W = keyof typeof F;

/** All text goes through here so font, colour and size stay consistent. */
export function T({
  w = 'medium',
  size = 15,
  color = C.ink,
  style,
  ...p
}: TextProps & { w?: W; size?: number; color?: string }) {
  return (
    <Text {...p} style={[{ fontFamily: F[w], fontSize: size, color, lineHeight: Math.round(size * 1.42) }, style]} />
  );
}

export const Sub = (p: TextProps & { size?: number; color?: string }) => <T size={13} color={C.sub} {...p} />;
