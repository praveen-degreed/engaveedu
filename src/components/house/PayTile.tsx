import React from 'react';
import { Pressable, View } from 'react-native';
import type { PicName } from '../../icons/names';
import { Pic } from '../../icons/Icon';
import { T, Tile } from '../../ui';
import { useLook } from '../../ui/look';
import type { Block } from '../../ui/looks';

/** Someone to pay: tap the tile to open them, or the button to pay. */
export function PayTile({
  on,
  icon,
  name,
  about,
  amount,
  action,
  onOpen,
  onPay,
}: {
  on: Block;
  icon: PicName;
  name: string;
  about: string;
  amount: string;
  action: string;
  onOpen: () => void;
  onPay: () => void;
}) {
  const look = useLook();
  return (
    <View style={{ flex: 1, minWidth: 0, backgroundColor: on.bg, borderRadius: look.cardCorner, padding: 14, gap: 10 }}>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${about}, ${amount}`}
        style={({ pressed }) => ({ flex: 1, gap: 2, opacity: pressed ? 0.6 : 1 })}
      >
        <View style={{ marginBottom: 6 }}>
          {on.bg === look.card ? <Pic name={icon} size={46} /> : <Tile name={icon} />}
        </View>
        <T w="bold" size={16} color={on.ink} numberOfLines={1}>
          {name}
        </T>
        <T size={13} color={on.ink} numberOfLines={2}>
          {about}
        </T>
        <T w="bold" size={20} color={on.ink} numberOfLines={1} adjustsFontSizeToFit>
          {amount}
        </T>
      </Pressable>
      <Pressable
        onPress={onPay}
        accessibilityRole="button"
        accessibilityLabel={`${action}, ${name}`}
        style={({ pressed }) => ({
          height: 44,
          borderRadius: look.round(22),
          backgroundColor: on.button,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <T w="semi" size={14} color={on.onButton} numberOfLines={1}>
          {action}
        </T>
      </Pressable>
    </View>
  );
}
