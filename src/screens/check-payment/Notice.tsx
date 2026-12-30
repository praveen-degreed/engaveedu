import React from 'react';
import { View } from 'react-native';
import { Pic } from '../../icons/Icon';
import type { PicName } from '../../icons/names';
import { T } from '../../ui';
import { C } from '../../ui/theme';

/** Something to look at before saving. */
export function Notice({ icon, title, text }: { icon: PicName; title: string; text: string }) {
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
      </View>
    </View>
  );
}
