import React from 'react';
import { Pressable, View } from 'react-native';
import { Line } from '../icons/Icon';
import { makeStyles, useLook } from './look';
import { Sub, T } from './Text';

/** A label on the left with a value or control on the right. */
export function KV({
  k,
  v,
  children,
  onPress,
  last,
}: {
  k: string;
  v?: string;
  children?: React.ReactNode;
  onPress?: () => void;
  last?: boolean;
}) {
  const look = useLook();
  const s = useStyles();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={[s.kv, !last && s.line]}
    >
      <Sub>{k}</Sub>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
        {children ?? (
          <T w="semi" numberOfLines={2} style={{ textAlign: 'right', flexShrink: 1 }}>
            {v}
          </T>
        )}
        {onPress && <Line name="right" size={16} color={look.sub} />}
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((look) => ({
  line: { borderBottomWidth: 1, borderBottomColor: look.line },
  kv: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    minHeight: 50,
    paddingVertical: 10,
  },
}));
