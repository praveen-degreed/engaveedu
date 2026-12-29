import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { C } from './theme';
import { T } from './Text';

export function Chips<V extends string>({
  value,
  options,
  onChange,
}: {
  value: V;
  options: { value: V; label: string }[];
  onChange: (v: V) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8 }}
      style={{ flexGrow: 0 }}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={[s.chip, on && { backgroundColor: C.navy }]}
          >
            <T w="semi" size={14} color={on ? '#fff' : C.ink}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Several can be on at once. Nothing on means all. */
export function MultiChips({
  all,
  value,
  options,
  onChange,
}: {
  all: string;
  value: string[];
  options: string[];
  onChange: (v: string[]) => void;
}) {
  const chip = (label: string, on: boolean, press: () => void) => (
    <Pressable
      key={label}
      onPress={press}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      style={[s.chip, on && { backgroundColor: C.navy }]}
    >
      <T w="semi" size={14} color={on ? '#fff' : C.ink}>
        {label}
      </T>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {chip(all, !value.length, () => onChange([]))}
      {options.map((o) =>
        chip(o, value.includes(o), () => onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o])),
      )}
    </View>
  );
}

const s = StyleSheet.create({
  chip: { paddingHorizontal: 16, height: 40, borderRadius: 20, backgroundColor: '#fff', justifyContent: 'center' },
});
