import React from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { Line } from '../../icons/Icon';
import { T } from '../../ui';
import type { Digit } from '../../data/amount';
import { makeStyles, useLook } from '../../ui/look';

const ROWS: Digit[][] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['.', '0', 'back'],
];
/** Number buttons for an amount. Holding the last one clears it all. */
export function Keypad({ onDigit, onClear }: { onDigit: (k: Digit) => void; onClear: () => void }) {
  const look = useLook();
  const s = useStyles();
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
              style={({ pressed }) => [s.button, small && { height: 40 }, pressed && { backgroundColor: look.soft }]}
            >
              {k === 'back' ? <Line name="erase" size={26} /> : <T size={23}>{k}</T>}
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}
const useStyles = makeStyles((look) => ({
  button: {
    flex: 1,
    height: 50,
    borderRadius: look.round(16),
    backgroundColor: look.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
