import React from 'react';
import { Pressable } from 'react-native';
import { Pic } from '../../icons/Icon';
import type { PicName } from '../../icons/names';
import { T } from '../../ui';
import { makeStyles, useLook } from '../../ui/look';

/** A small choice that shares its row equally with the others. */
export function Chip({
  label,
  on = false,
  onPress,
  icon,
}: {
  label: string;
  on?: boolean;
  onPress: () => void;
  icon?: PicName;
}) {
  const look = useLook();
  const s = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[s.chip, on && { backgroundColor: look.main }]}
    >
      {icon && <Pic name={icon} size={22} />}
      <T w="semi" size={14} color={on ? look.onMain : look.ink} numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
}

const useStyles = makeStyles((look) => ({
  chip: {
    flex: 1,
    height: 42,
    borderRadius: look.round(16),
    backgroundColor: look.card,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
}));
