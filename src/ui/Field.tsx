import React from 'react';
import { View } from 'react-native';
import { Input, InputField } from '@/components/ui/input';
import { useLook } from './look';
import { Sub, T } from './Text';

export function Field({
  label,
  error,
  hint,
  style,
  ...p
}: React.ComponentProps<typeof InputField> & { label?: string; error?: string; hint?: string }) {
  const look = useLook();
  return (
    <View style={{ gap: 6 }}>
      {!!label && (
        <T w="semi" size={14}>
          {label}
        </T>
      )}
      <Input
        style={{
          height: p.multiline ? 96 : 54,
          borderRadius: look.round(16),
          borderWidth: 1.5,
          borderColor: error ? look.bad : look.edge,
          backgroundColor: look.field,
        }}
      >
        <InputField
          aria-label={label ?? p.placeholder}
          placeholderTextColor={look.sub}
          cursorColor={look.accent}
          selectionHandleColor={look.accent}
          {...p}
          style={[
            {
              fontFamily: look.font.medium,
              fontSize: 16,
              color: look.ink,
              textAlignVertical: p.multiline ? 'top' : 'center',
            },
            style,
          ]}
        />
      </Input>
      {error ? (
        <T size={13} color={look.bad} accessibilityLiveRegion="polite">
          {error}
        </T>
      ) : hint ? (
        <Sub>{hint}</Sub>
      ) : null}
    </View>
  );
}
