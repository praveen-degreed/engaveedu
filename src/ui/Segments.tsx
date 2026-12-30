import React from 'react';
import { Pressable, View } from 'react-native';
import { T } from './Text';
import { makeStyles, useLook } from './look';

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
  const look = useLook();
  const s = useStyles();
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
            style={[s.segItem, on && { backgroundColor: look.main }]}
          >
            <T
              w={on ? 'semi' : 'medium'}
              size={14}
              color={on ? look.onMain : look.ink}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((look) => ({
  seg: { flexDirection: 'row', backgroundColor: look.card, borderRadius: look.round(18), padding: 4 },
  segItem: {
    flex: 1,
    minHeight: 44,
    borderRadius: look.round(14),
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
}));
