import React from 'react';
import { View } from 'react-native';
import { makeStyles, useLook } from './look';
import { T } from './Text';

export type Tone = 'ok' | 'warn' | 'bad';

export function Tag({ tone, children }: { tone: Tone; children: string }) {
  const look = useLook();
  const s = useStyles();
  const k = { ok: [look.okBg, look.ok], warn: [look.warnBg, look.warn], bad: [look.badBg, look.bad] }[tone];
  return (
    <View style={[s.tag, { backgroundColor: k[0] }]}>
      <T w="semi" size={12} color={k[1]}>
        {children}
      </T>
    </View>
  );
}

const useStyles = makeStyles((look) => ({
  tag: { borderRadius: look.round(9), alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2 },
}));
