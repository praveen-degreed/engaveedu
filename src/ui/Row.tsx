import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { PicName } from '../icons/names';
import { Tag, Tone } from './Tag';
import { Tile } from './Tile';
import { Sub, T } from './Text';
import { C } from './theme';

/** A list line: picture, title, subtitle, value on the right. */
export function Row({
  icon,
  title,
  sub,
  value,
  tag,
  onPress,
  last,
}: {
  icon?: PicName;
  title: string;
  sub?: string;
  value?: string;
  tag?: { tone: Tone; text: string };
  onPress?: () => void;
  last?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [s.row, !last && s.line, pressed && { opacity: 0.6 }]}
    >
      {icon && <Tile name={icon} />}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T w="semi" numberOfLines={1}>
          {title}
        </T>
        {!!sub && <Sub numberOfLines={1}>{sub}</Sub>}
      </View>
      <View style={{ alignItems: 'flex-end', gap: 3 }}>
        {!!value && <T w="semi">{value}</T>}
        {tag && (
          <View>
            <Tag tone={tag.tone}>{tag.text}</Tag>
          </View>
        )}
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, minHeight: 52 },
  line: { borderBottomWidth: 1, borderBottomColor: C.line },
});
