import React from 'react';
import { View } from 'react-native';
import { useLook } from './look';
import type { Block } from './looks';

/** How much of something is reached. `on` is the block it stands on, when that is not a card. */
export function Bar({ value, of, on }: { value: number; of: number; on?: Block }) {
  const look = useLook();
  const p = of > 0 ? Math.min(100, (value / of) * 100) : 0;
  const round = { height: 8, borderRadius: look.round(4) };
  return (
    <View style={[round, { backgroundColor: on ? on.track : look.soft, overflow: 'hidden' }]}>
      <View
        style={[
          round,
          { width: `${p}%`, backgroundColor: on ? on.button : value > of && of > 0 ? look.bad : look.main },
        ]}
      />
    </View>
  );
}
