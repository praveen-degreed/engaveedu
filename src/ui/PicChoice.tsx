import React from 'react';
import { Pressable } from 'react-native';
import { Pic } from '../icons/Icon';
import type { PicName } from '../icons/names';
import { makeStyles, useLook } from './look';
import { T } from './Text';

/** Picture choice in a grid (categories, trades). */
export function PicChoice({
  icon,
  label,
  on,
  onPress,
  width = '23%',
  flex,
}: {
  icon: PicName;
  label: string;
  on?: boolean;
  onPress: () => void;
  width?: `${number}%`;
  /** shares a row equally with the others */ flex?: boolean;
}) {
  const look = useLook();
  const s = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!on }}
      style={[
        s.pick,
        flex ? { flex: 1, minWidth: 0 } : { width },
        on && { borderColor: look.main, backgroundColor: look.picked },
      ]}
    >
      <Pic name={icon} size={46} />
      <T size={12} numberOfLines={2} style={{ textAlign: 'center' }}>
        {label}
      </T>
    </Pressable>
  );
}

const useStyles = makeStyles((look) => ({
  pick: {
    alignItems: 'center',
    gap: 4,
    backgroundColor: look.card,
    borderRadius: look.round(18),
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: 'transparent',
  },
}));
