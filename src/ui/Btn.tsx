import React from 'react';
import { ViewStyle } from 'react-native';
import { Button, ButtonSpinner, ButtonText } from '@/components/ui/button';
import { useLook } from './look';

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
  const look = useLook();
  const bg = { main: look.main, soft: look.soft, danger: look.badBg }[kind];
  const fg = { main: look.onMain, soft: look.ink, danger: look.bad }[kind];
  return (
    <Button
      onPress={onPress}
      isDisabled={busy}
      style={[{ height: 54, borderRadius: look.round(18), backgroundColor: bg }, style]}
    >
      {busy ? (
        <ButtonSpinner color={fg} />
      ) : (
        <ButtonText
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
          style={{ flexShrink: 1, fontFamily: look.font.semi, fontSize: 16, lineHeight: 26, color: fg }}
        >
          {title}
        </ButtonText>
      )}
    </Button>
  );
}
