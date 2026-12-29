import React from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { Sub, T } from './Text';
import { C } from './theme';

export function Toggle({
  label,
  text,
  value,
  onChange,
  last,
}: {
  label: string;
  text?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  last?: boolean;
}) {
  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      style={[s.toggle, !last && s.line]}
    >
      <View style={{ flex: 1 }}>
        <T w="semi">{label}</T>
        {!!text && <Sub>{text}</Sub>}
      </View>
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
        <Switch value={value} trackColor={{ true: C.blue, false: C.edge }} thumbColor="#fff" />
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8 },
  line: { borderBottomWidth: 1, borderBottomColor: C.line },
});
