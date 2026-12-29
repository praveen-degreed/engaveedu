import React from 'react';
import { StyleSheet, View } from 'react-native';
import { C } from './theme';
import { T } from './Text';

export type Tone = 'ok' | 'warn' | 'bad';

export function Tag({ tone, children }: { tone: Tone; children: string }) {
  const k = { ok: [C.okBg, C.ok], warn: [C.warnBg, C.warn], bad: [C.badBg, C.bad] }[tone];
  return (
    <View style={[s.tag, { backgroundColor: k[0] }]}>
      <T w="semi" size={12} color={k[1]}>
        {children}
      </T>
    </View>
  );
}

const s = StyleSheet.create({
  tag: { borderRadius: 9, alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2 },
});
