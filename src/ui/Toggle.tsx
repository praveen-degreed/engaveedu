import React from 'react';
import { Pressable, Switch, View } from 'react-native';
import { Sub, T } from './Text';
import { makeStyles, useLook } from './look';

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
  const look = useLook();
  const s = useStyles();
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
        <Switch value={value} trackColor={{ true: look.switchOn, false: look.edge }} thumbColor="#fff" />
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((look) => ({
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8 },
  line: { borderBottomWidth: 1, borderBottomColor: look.line },
}));
