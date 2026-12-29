import React from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Switch, View } from 'react-native';
import type { PicName } from '../../../icons/names';
import { Pic } from '../../../icons/Icon';
import { Card, Sub, T } from '../../../ui/kit';
import { C } from '../../../ui/theme';

/** Shows what went wrong and what to do. The form behind it stays as it was. */
export const showError = (title: string, e: unknown) =>
  Alert.alert(title, e instanceof Error && e.message ? e.message : 'Please try again.');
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
/** Three big picture buttons in one card. */
export function Quick({ items }: { items: { icon: PicName; label: string; onPress: () => void }[] }) {
  return (
    <Card pad={8} style={{ flexDirection: 'row' }}>
      {items.map((x) => (
        <Pressable
          key={x.label}
          onPress={x.onPress}
          accessibilityRole="button"
          style={({ pressed }) => [s.quick, pressed && { opacity: 0.6 }]}
        >
          <Pic name={x.icon} size={50} />
          <T w="semi" size={13} style={{ textAlign: 'center' }}>
            {x.label}
          </T>
        </Pressable>
      ))}
    </Card>
  );
}
export function Busy({ text }: { text: string }) {
  return (
    <View style={s.busy} accessibilityLiveRegion="polite">
      <ActivityIndicator size="large" color={C.blue} />
      <T w="semi">{text}</T>
      <Sub>Please keep the app open.</Sub>
    </View>
  );
}
const s = StyleSheet.create({
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8 },
  line: { borderBottomWidth: 1, borderBottomColor: C.line },
  quick: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 8, minHeight: 80 },
  busy: { alignItems: 'center', gap: 10, paddingVertical: 60 },
});
