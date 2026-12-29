import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { T } from './Text';

/** Two to four choices side by side, one always on. */
export function Segments<V extends string>({
  value,
  options,
  onChange,
}: {
  value: V;
  options: { value: V; label: string }[];
  onChange: (v: V) => void;
}) {
  return (
    <View style={s.seg}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={[s.segItem, on && { backgroundColor: '#fff' }]}
          >
            <T w={on ? 'semi' : 'medium'} size={14} numberOfLines={1} adjustsFontSizeToFit>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  seg: { flexDirection: 'row', backgroundColor: '#DFE7F6', borderRadius: 18, padding: 4 },
  segItem: {
    flex: 1,
    minHeight: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
});
