import React from 'react';
import { Text, TextProps } from 'react-native';
import { useLook } from './look';
import type { Look } from './looks';

/** All text goes through here so font, colour and size stay consistent. */
export function T({
  w = 'medium',
  size = 15,
  color,
  style,
  ...p
}: TextProps & { w?: keyof Look['font']; size?: number; color?: string }) {
  const look = useLook();
  const title = w === 'bold';
  const px = title ? Math.round(size * look.boldScale) : size;
  return (
    <Text
      {...p}
      style={[
        {
          fontFamily: look.font[w],
          fontSize: px,
          color: color ?? look.ink,
          lineHeight: Math.round(px * (title ? 1.25 : 1.42)),
          letterSpacing: title && px >= 26 ? -0.5 : 0,
        },
        style,
      ]}
    />
  );
}

export function Sub(p: TextProps & { size?: number; color?: string }) {
  const look = useLook();
  return <T size={13} color={look.sub} {...p} />;
}
