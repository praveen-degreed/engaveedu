import React from 'react';
import { View } from 'react-native';
import { rupees } from '../../data/format';
import { Block, Sub, T } from '../../ui';
import { makeStyles, useLook } from '../../ui/look';

/** The strong card with the agreed price. now and left are shown once the agreement is saved. */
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
  const look = useLook();
  const s = useStyles();
  return (
    <Block on={look.hero}>
      <Sub color={look.hero.ink} numberOfLines={1}>
        {label}
      </Sub>
      <T w="bold" size={32} color={look.hero.ink} numberOfLines={1} adjustsFontSizeToFit>
        {rupees(price)}
      </T>
      {!!info && <Sub color={look.hero.ink}>{info}</Sub>}
      {now !== undefined && left !== undefined && (
        <View style={s.sums}>
          <View style={{ flex: 1 }}>
            <Sub color={look.hero.ink}>To pay now</Sub>
            <T w="bold" size={21} color={look.hero.ink} numberOfLines={1} adjustsFontSizeToFit>
              {rupees(now)}
            </T>
          </View>
          <View style={{ flex: 1 }}>
            <Sub color={look.hero.ink}>Left in total</Sub>
            <T w="bold" size={21} color={look.hero.ink} numberOfLines={1} adjustsFontSizeToFit>
              {rupees(left)}
            </T>
          </View>
        </View>
      )}
    </Block>
  );
}

const useStyles = makeStyles((look) => ({
  sums: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: look.hero.track,
  },
}));
