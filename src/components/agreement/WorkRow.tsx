import React from 'react';
import { Pressable, View } from 'react-native';
import { Line } from '../../icons/Icon';
import { Sub, T, Tag } from '../../ui';
import { makeStyles, useLook } from '../../ui/look';

export type WorkState = 'done' | 'now' | 'later' | 'held';

/** One payment step, item or extra work: how far it is, its price and what to do next. */
export function WorkRow({
  state,
  title,
  sub,
  value,
  tag,
  action,
  onAction,
  onPress,
  last,
}: {
  state: WorkState;
  title: string;
  sub: string;
  value?: string;
  tag?: string;
  action?: string;
  onAction?: () => void;
  onPress: () => void;
  last?: boolean;
}) {
  const look = useLook();
  const s = useStyles();
  return (
    <View style={[s.row, !last && s.line]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${sub}${value ? `, ${value}` : ''}`}
        style={({ pressed }) => [s.main, pressed && { opacity: 0.6 }]}
      >
        <View style={[s.dot, s[state]]}>
          {state === 'done' && <Line name="tick" size={16} color={look.ground} />}
          {state === 'now' && <View style={s.eye} />}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T w="semi" numberOfLines={2}>
            {title}
          </T>
          <Sub numberOfLines={2}>{sub}</Sub>
        </View>
        {!!value && !action && <T w="semi">{value}</T>}
        {!!tag && !action && <Tag tone="warn">{tag}</Tag>}
      </Pressable>
      {!!action && (
        <View style={{ alignItems: 'flex-end', gap: 5 }}>
          {!!value && <T w="semi">{value}</T>}
          {!!tag && <Tag tone="warn">{tag}</Tag>}
          <Pressable
            onPress={onAction}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`${action}: ${title}`}
            style={({ pressed }) => [s.action, pressed && { opacity: 0.7 }]}
          >
            <T w="semi" size={13} color={look.onMain}>
              {action}
            </T>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles((look) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60, paddingVertical: 10 },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  line: { borderBottomWidth: 1, borderBottomColor: look.line },
  dot: { width: 28, height: 28, borderRadius: look.round(14), alignItems: 'center', justifyContent: 'center' },
  done: { backgroundColor: look.ok },
  now: { backgroundColor: look.main },
  later: { borderWidth: 2, borderColor: look.edge },
  held: { borderWidth: 2, borderColor: look.warn, borderStyle: 'dashed' },
  eye: { width: 11, height: 11, borderRadius: look.round(6), backgroundColor: look.onMain },
  action: { backgroundColor: look.main, borderRadius: look.round(12), paddingHorizontal: 12, paddingVertical: 6 },
}));
