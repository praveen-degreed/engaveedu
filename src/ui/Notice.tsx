import React from 'react';
import { Pressable, View } from 'react-native';
import { Pic } from '../icons/Icon';
import type { PicName } from '../icons/names';
import { T } from './Text';
import { C } from './theme';

/** Something to look at before saving. */
export function Notice({
  icon,
  title,
  text,
  action,
  onAction,
}: {
  icon: PicName;
  title: string;
  text: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{ flexDirection: 'row', gap: 12, padding: 14, borderRadius: 20, backgroundColor: C.warnBg }}
    >
      <Pic name={icon} size={40} />
      <View style={{ flex: 1 }}>
        <T w="semi" color={C.warn}>
          {title}
        </T>
        <T size={14} color={C.warn}>
          {text}
        </T>
        {!!action && (
          <Pressable onPress={onAction} hitSlop={8} accessibilityRole="button" style={{ paddingTop: 6 }}>
            <T w="semi" size={14} color={C.blue}>
              {action}
            </T>
          </Pressable>
        )}
      </View>
    </View>
  );
}
