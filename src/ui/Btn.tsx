import React from 'react';
import { ViewStyle } from 'react-native';
import { Button, ButtonSpinner, ButtonText } from '@/components/ui/button';
import { C, F } from './theme';

export function Btn({
  title,
  onPress,
  kind = 'main',
  busy,
  style,
}: {
  title: string;
  onPress: () => void;
  kind?: 'main' | 'soft' | 'danger';
  busy?: boolean;
  style?: ViewStyle;
}) {
  const bg = { main: C.blue, soft: '#DFE7F6', danger: C.badBg }[kind];
  const fg = { main: '#fff', soft: C.ink, danger: C.bad }[kind];
  return (
    <Button onPress={onPress} isDisabled={busy} style={[{ height: 54, borderRadius: 18, backgroundColor: bg }, style]}>
      {busy ? (
        <ButtonSpinner color={fg} />
      ) : (
        <ButtonText
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
          style={{ flexShrink: 1, fontFamily: F.semi, fontSize: 16, lineHeight: 26, color: fg }}
        >
          {title}
        </ButtonText>
      )}
    </Button>
  );
}
