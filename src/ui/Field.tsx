import React from 'react';
import { View } from 'react-native';
import { Input, InputField } from '@/components/ui/input';
import { C, F } from './theme';
import { Sub, T } from './Text';

export function Field({
  label,
  error,
  hint,
  style,
  ...p
}: React.ComponentProps<typeof InputField> & { label?: string; error?: string; hint?: string }) {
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
          borderRadius: 16,
          borderWidth: 1.5,
          borderColor: error ? C.bad : C.edge,
          backgroundColor: '#fff',
        }}
      >
        <InputField
          aria-label={label ?? p.placeholder}
          placeholderTextColor={C.sub}
          {...p}
          style={[
            { fontFamily: F.medium, fontSize: 16, color: C.ink, textAlignVertical: p.multiline ? 'top' : 'center' },
            style,
          ]}
        />
      </Input>
      {error ? (
        <T size={13} color={C.bad} accessibilityLiveRegion="polite">
          {error}
        </T>
      ) : hint ? (
        <Sub>{hint}</Sub>
      ) : null}
    </View>
  );
}
