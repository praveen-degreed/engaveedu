import React from 'react';
import { Pressable, View } from 'react-native';
import { Segments, T } from '../../ui';
import { chooseLook, type Mode, useChosenLook, useIsDark, useLook } from '../../ui/look';
import { type LookName, LOOKS } from '../../ui/looks';

const MODES: { value: Mode; label: string }[] = [
  { value: 'phone', label: 'Same as phone' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

/** The looks side by side, each as a small picture of Home. A tap changes the app at once. */
export function LookPicker() {
  const look = useLook();
  const { name, mode } = useChosenLook();
  const shown = useIsDark() ? 'dark' : 'light';
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {(Object.keys(LOOKS) as LookName[]).map((n) => {
          const x = LOOKS[n][shown];
          const on = n === name;
          const corner = { borderRadius: x.round(6) };
          return (
            <Pressable
              key={n}
              onPress={() => chooseLook({ name: n })}
              accessibilityRole="button"
              accessibilityLabel={`${LOOKS[n].label} look`}
              accessibilityState={{ selected: on }}
              style={{
                flex: 1,
                padding: 6,
                gap: 6,
                alignItems: 'center',
                borderWidth: 3,
                borderColor: on ? look.ink : 'transparent',
                borderRadius: look.round(20),
                backgroundColor: look.card,
              }}
            >
              <View
                style={{
                  alignSelf: 'stretch',
                  gap: 6,
                  padding: 9,
                  borderRadius: look.round(13),
                  backgroundColor: x.ground,
                }}
              >
                <View style={[corner, { width: '60%', height: 7, backgroundColor: x.main }]} />
                <View style={[corner, { height: 22, backgroundColor: x.hero.bg }]} />
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {[0, 1].map((k) => (
                    <View
                      key={k}
                      style={[corner, { flex: 1, height: 24, backgroundColor: x.tiles[k % x.tiles.length].bg }]}
                    />
                  ))}
                </View>
              </View>
              <T w="semi" size={14}>
                {LOOKS[n].label}
              </T>
            </Pressable>
          );
        })}
      </View>
      <Segments value={mode} options={MODES} onChange={(m) => chooseLook({ mode: m })} />
    </View>
  );
}
