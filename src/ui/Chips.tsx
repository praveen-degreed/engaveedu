import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { makeStyles, useLook } from './look';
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
  const look = useLook();
  const s = useStyles();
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
            style={[s.chip, on && { backgroundColor: look.main }]}
          >
            <T w="semi" size={14} color={on ? look.onMain : look.ink}>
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
  const look = useLook();
  const s = useStyles();
  const chip = (label: string, on: boolean, press: () => void) => (
    <Pressable
      key={label}
      onPress={press}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      style={[s.chip, on && { backgroundColor: look.main }]}
    >
      <T w="semi" size={14} color={on ? look.onMain : look.ink}>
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

const useStyles = makeStyles((look) => ({
  chip: {
    paddingHorizontal: 16,
    height: 40,
    borderRadius: look.round(20),
    backgroundColor: look.card,
    justifyContent: 'center',
  },
}));
