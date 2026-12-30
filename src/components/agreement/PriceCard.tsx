import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { rupees } from '../../data/format';
import { Sub, T } from '../../ui';
import { C } from '../../ui/theme';

/** The navy card with the agreed price. now and left are shown once the agreement is saved. */
export function PriceCard({
  label,
  price,
  info,
  now,
  left,
}: {
  label: string;
  price: number;
  info?: string;
  now?: number;
  left?: number;
}) {
  return (
    <View style={s.card}>
      <Sub color={C.onNavy} numberOfLines={1}>
        {label}
      </Sub>
      <T w="bold" size={32} color="#fff" numberOfLines={1} adjustsFontSizeToFit>
        {rupees(price)}
      </T>
      {!!info && <Sub color={C.onNavy}>{info}</Sub>}
      {now !== undefined && left !== undefined && (
        <View style={s.sums}>
          <View style={{ flex: 1 }}>
            <Sub color={C.onNavy}>To pay now</Sub>
            <T w="semi" size={19} color={now > 0 ? '#FFD98A' : '#fff'} numberOfLines={1} adjustsFontSizeToFit>
              {rupees(now)}
            </T>
          </View>
          <View style={{ flex: 1 }}>
            <Sub color={C.onNavy}>Left in total</Sub>
            <T w="semi" size={19} color="#fff" numberOfLines={1} adjustsFontSizeToFit>
              {rupees(left)}
            </T>
          </View>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: C.navy,
    experimental_backgroundImage: `linear-gradient(200deg, #2C5BD0 0%, ${C.mid} 38%, ${C.deep} 100%)`,
    borderRadius: 24,
    padding: 18,
  } as ViewStyle,
  sums: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,.16)',
  },
});
