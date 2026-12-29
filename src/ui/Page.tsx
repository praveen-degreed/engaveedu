import React from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from './theme';
import { IconBtn } from './IconBtn';
import { T } from './Text';

/** Page with a title bar. onBack shows the arrow. footer stays above the keyboard. tab leaves room for the floating bar. */
export function Page({
  title,
  onBack,
  close,
  more,
  action,
  onAction,
  children,
  footer,
  tab,
}: {
  title: string;
  onBack?: () => void;
  /** a cross instead of the arrow */ close?: boolean;
  /** shows the three dots */ more?: () => void;
  action?: string;
  onAction?: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  tab?: boolean;
}) {
  const i = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: C.ground }}>
      <View style={[s.bar, { paddingTop: i.top + 8 }]}>
        {onBack && <IconBtn name={close ? 'cross' : 'back'} label={close ? 'Close' : 'Back'} onPress={onBack} />}
        <T w="semi" size={21} style={{ flex: 1 }} numberOfLines={1}>
          {title}
        </T>
        {!!action && onAction && (
          <Pressable onPress={onAction} accessibilityRole="button" style={s.pill}>
            <T w="semi" size={14} color="#fff">
              {action}
            </T>
          </Pressable>
        )}
        {more && <IconBtn name="more" label="More" onPress={more} />}
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, paddingTop: 6, gap: 14, paddingBottom: tab ? 130 : 28 }}
      >
        {children}
      </ScrollView>
      {footer && (
        <View
          style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingTop: 10, paddingBottom: i.bottom + 14 }}
        >
          {footer}
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 16, paddingBottom: 8 },
  pill: { backgroundColor: C.blue, borderRadius: 22, paddingHorizontal: 16, height: 42, justifyContent: 'center' },
});
