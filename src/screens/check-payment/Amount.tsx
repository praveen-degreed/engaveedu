import React from 'react';
import { Pressable } from 'react-native';
import { showAmount } from '../../data/amount';
import { Sub, T } from '../../ui';
import { useLook } from '../../ui/look';

/** The big amount. With onPress it can be changed. */
export function Amount({ text, caption, onPress }: { text: string; caption?: string; onPress?: () => void }) {
  const look = useLook();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`Amount ${showAmount(text)}${onPress ? '. Change' : ''}`}
      style={{ alignItems: 'center' }}
    >
      {!!caption && <Sub>{caption}</Sub>}
      <T w="bold" size={42} color={text ? look.ink : look.edge} numberOfLines={1} adjustsFontSizeToFit>
        {showAmount(text)}
      </T>
      {!!onPress && (
        <T w="semi" size={14} color={look.accent}>
          {text ? 'Change' : 'Type the amount'}
        </T>
      )}
    </Pressable>
  );
}
