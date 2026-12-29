import React from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Line } from '../../../icons/Icon';
import { T } from '../../../ui/kit';
import type { Digit } from './amount';

const ROWS: Digit[][] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['.', '0', 'back'],
];
/** Number buttons for an amount. Holding the last one clears it all. */
export function Keypad({ onDigit, onClear }: { onDigit: (k: Digit) => void; onClear: () => void }) {
  const small = useWindowDimensions().height < 700; // leaves room for the rest of the form
  return (
    <View style={{ gap: 6 }}>
      {ROWS.map((r) => (
        <View key={r[0]} style={{ flexDirection: 'row', gap: 6 }}>
          {r.map((k) => (
            <Pressable
              key={k}
              onPress={() => onDigit(k)}
              onLongPress={k === 'back' ? onClear : undefined}
              accessibilityRole="button"
              accessibilityLabel={k === 'back' ? 'Delete the last number' : k === '.' ? 'Point' : k}
              style={({ pressed }) => [s.button, small && { height: 40 }, pressed && { backgroundColor: '#D5E1F9' }]}
            >
              {k === 'back' ? <Line name="erase" size={26} /> : <T size={23}>{k}</T>}
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}
const s = StyleSheet.create({
  button: {
    flex: 1,
    height: 50,
    borderRadius: 16,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
