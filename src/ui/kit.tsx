import React from 'react';
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextProps,
  View,
  ViewStyle,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, ButtonSpinner, ButtonText } from '@/components/ui/button';
import { Input, InputField } from '@/components/ui/input';
import {
  Actionsheet,
  ActionsheetBackdrop,
  ActionsheetContent,
  ActionsheetDragIndicator,
  ActionsheetDragIndicatorWrapper,
  ActionsheetScrollView,
} from '@/components/ui/actionsheet';
import { Line, Pic } from '../icons/Icon';
import type { LineName, PicName } from '../icons/names';
import { C, F } from './theme';

type W = keyof typeof F;
/** All text goes through here so font, colour and size stay consistent. */
export function T({
  w = 'medium',
  size = 15,
  color = C.ink,
  style,
  ...p
}: TextProps & { w?: W; size?: number; color?: string }) {
  return (
    <Text {...p} style={[{ fontFamily: F[w], fontSize: size, color, lineHeight: Math.round(size * 1.42) }, style]} />
  );
}
export const Sub = (p: TextProps & { size?: number; color?: string }) => <T size={13} color={C.sub} {...p} />;
export function Card({ children, style, pad = 14 }: { children: React.ReactNode; style?: ViewStyle; pad?: number }) {
  return <View style={[s.card, { padding: pad }, style]}>{children}</View>;
}
export function Tile({ name, size = 46 }: { name: PicName; size?: number }) {
  return (
    <View
      style={[
        s.tile,
        {
          width: size,
          height: size,
          borderRadius: size * 0.3,
          backgroundColor: ['labour', 'sand', 'electric'].includes(name)
            ? '#FFF3D6'
            : ['bricks', 'wood', 'tea', 'centring', 'carpenter'].includes(name)
              ? '#FDEBE1'
              : C.soft,
        },
      ]}
    >
      <Pic name={name} size={size * 0.8} />
    </View>
  );
}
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
/** A list line: picture, title, subtitle, value on the right. */
export function Row({
  icon,
  title,
  sub,
  value,
  tag,
  onPress,
  last,
}: {
  icon?: PicName;
  title: string;
  sub?: string;
  value?: string;
  tag?: { tone: Tone; text: string };
  onPress?: () => void;
  last?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [s.row, !last && s.line, pressed && { opacity: 0.6 }]}
    >
      {icon && <Tile name={icon} />}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T w="semi" numberOfLines={1}>
          {title}
        </T>
        {!!sub && <Sub numberOfLines={1}>{sub}</Sub>}
      </View>
      <View style={{ alignItems: 'flex-end', gap: 3 }}>
        {!!value && <T w="semi">{value}</T>}
        {tag && (
          <View>
            <Tag tone={tag.tone}>{tag.text}</Tag>
          </View>
        )}
      </View>
    </Pressable>
  );
}
/** A label on the left with a value or control on the right. */
export function KV({
  k,
  v,
  children,
  onPress,
  last,
}: {
  k: string;
  v?: string;
  children?: React.ReactNode;
  onPress?: () => void;
  last?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={[s.kv, !last && s.line]}
    >
      <Sub>{k}</Sub>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
        {children ?? (
          <T w="semi" numberOfLines={2} style={{ textAlign: 'right', flexShrink: 1 }}>
            {v}
          </T>
        )}
        {onPress && <Line name="right" size={16} color={C.sub} />}
      </View>
    </Pressable>
  );
}
export function Head({ title, right, onRight }: { title: string; right?: string; onRight?: () => void }) {
  return (
    <View style={s.head}>
      <T w="semi" size={16}>
        {title}
      </T>
      {!!right &&
        (onRight ? (
          <Pressable onPress={onRight} hitSlop={12} accessibilityRole="button">
            <T w="semi" size={14} color={C.blue}>
              {right}
            </T>
          </Pressable>
        ) : (
          <Sub>{right}</Sub>
        ))}
    </View>
  );
}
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
export function Chips<V extends string>({
  value,
  options,
  onChange,
}: {
  value: V;
  options: { value: V; label: string }[];
  onChange: (v: V) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8 }}
      style={{ flexGrow: 0 }}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={[s.chip, on && { backgroundColor: C.navy }]}
          >
            <T w="semi" size={14} color={on ? '#fff' : C.ink}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
/** Two to four choices side by side, one always on. */
export function Segments<V extends string>({
  value,
  options,
  onChange,
}: {
  value: V;
  options: { value: V; label: string }[];
  onChange: (v: V) => void;
}) {
  return (
    <View style={s.seg}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={[s.segItem, on && { backgroundColor: '#fff' }]}
          >
            <T w={on ? 'semi' : 'medium'} size={14} numberOfLines={1} adjustsFontSizeToFit>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}
const FACES = ['#FFC94D', '#FFB3A3', '#9CC4FF', '#A6E3C4', '#D0BCFF'];
/** First letter of a name on a colour that stays the same for that name. */
export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  const n = name.trim();
  const k = Array.from(n).reduce((a, c) => a + c.codePointAt(0)!, 0) % FACES.length;
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: FACES[k],
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <T w="semi" size={Math.round(size * 0.42)}>
        {(Array.from(n)[0] ?? '?').toUpperCase()}
      </T>
    </View>
  );
}
/** Less used actions, behind the three dots. */
export function Menu({
  open,
  onClose,
  title,
  items,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  items: { icon: PicName; title: string; sub?: string; onPress: () => void }[];
}) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <Card pad={2} style={{ paddingHorizontal: 14 }}>
        {items.map((x, i) => (
          <Row
            key={x.title}
            icon={x.icon}
            title={x.title}
            sub={x.sub}
            onPress={() => {
              onClose();
              x.onPress();
            }}
            last={i === items.length - 1}
          />
        ))}
      </Card>
    </Sheet>
  );
}
/** Several can be on at once. Nothing on means all. */
export function MultiChips({
  all,
  value,
  options,
  onChange,
}: {
  all: string;
  value: string[];
  options: string[];
  onChange: (v: string[]) => void;
}) {
  const chip = (label: string, on: boolean, press: () => void) => (
    <Pressable
      key={label}
      onPress={press}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      style={[s.chip, on && { backgroundColor: C.navy }]}
    >
      <T w="semi" size={14} color={on ? '#fff' : C.ink}>
        {label}
      </T>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {chip(all, !value.length, () => onChange([]))}
      {options.map((o) =>
        chip(o, value.includes(o), () => onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o])),
      )}
    </View>
  );
}
/** Picture choice in a grid (categories, trades). */
export function PicChoice({
  icon,
  label,
  on,
  onPress,
  width = '23%',
  flex,
}: {
  icon: PicName;
  label: string;
  on?: boolean;
  onPress: () => void;
  width?: `${number}%`;
  /** shares a row equally with the others */ flex?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!on }}
      style={[
        s.pick,
        flex ? { flex: 1, minWidth: 0 } : { width },
        on && { borderColor: C.blue, backgroundColor: C.pick },
      ]}
    >
      <Pic name={icon} size={46} />
      <T size={12} numberOfLines={2} style={{ textAlign: 'center' }}>
        {label}
      </T>
    </Pressable>
  );
}
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Actionsheet isOpen={open} onClose={onClose}>
      <ActionsheetBackdrop />
      <ActionsheetContent
        style={{
          maxHeight: '85%',
          backgroundColor: C.ground,
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          paddingHorizontal: 18,
        }}
      >
        <ActionsheetDragIndicatorWrapper>
          <ActionsheetDragIndicator />
        </ActionsheetDragIndicatorWrapper>
        <T w="bold" size={19} style={{ alignSelf: 'flex-start', marginVertical: 10 }}>
          {title}
        </T>
        <ActionsheetScrollView style={{ width: '100%' }} keyboardShouldPersistTaps="handled">
          <View style={{ gap: 12, paddingBottom: 28 }}>{children}</View>
        </ActionsheetScrollView>
      </ActionsheetContent>
    </Actionsheet>
  );
}
export function Empty({
  icon,
  title,
  text,
  action,
  onAction,
}: {
  icon: PicName;
  title: string;
  text: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={{ alignItems: 'center', padding: 28, gap: 8 }}>
      <Pic name={icon} size={88} />
      <T w="bold" size={18}>
        {title}
      </T>
      <Sub style={{ textAlign: 'center' }}>{text}</Sub>
      {!!action && onAction && (
        <Btn title={action} onPress={onAction} style={{ marginTop: 10, paddingHorizontal: 28 }} />
      )}
    </View>
  );
}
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
export function IconBtn({
  name,
  label,
  onPress,
  color = C.ink,
}: {
  name: LineName;
  label: string;
  onPress: () => void;
  color?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
    >
      <Line name={name} size={24} color={color} />
    </Pressable>
  );
}
/** Navy page top used by Home and Person. */
export function Hero({ children }: { children: React.ReactNode }) {
  const i = useSafeAreaInsets();
  const front = useIsFocused();
  return (
    <View
      style={
        {
          experimental_backgroundImage: `linear-gradient(200deg, #2C5BD0 0%, ${C.mid} 38%, ${C.deep} 100%)`,
          backgroundColor: C.navy,
          paddingTop: i.top + 8,
          paddingHorizontal: 20,
          paddingBottom: 52,
          borderBottomLeftRadius: 30,
          borderBottomRightRadius: 30,
        } as ViewStyle
      }
    >
      {front && <StatusBar style="light" />}
      {children}
    </View>
  );
}
/** Scrolling page that starts with a Hero. Once the hero is scrolled away, a navy strip keeps the clock and battery readable. */
export function HeroScroll({ children, bottom }: { children: React.ReactNode; bottom: number }) {
  const i = useSafeAreaInsets();
  const [away, setAway] = React.useState(false);
  return (
    <View style={{ flex: 1, backgroundColor: C.ground }}>
      <ScrollView
        onScroll={(e) => setAway(e.nativeEvent.contentOffset.y > 90)}
        scrollEventThrottle={32}
        contentContainerStyle={{ paddingBottom: bottom }}
      >
        {children}
      </ScrollView>
      {away && (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: i.top, backgroundColor: C.navy }} />
      )}
    </View>
  );
}
export function Bar({ value, of, dark }: { value: number; of: number; dark?: boolean }) {
  const p = of > 0 ? Math.min(100, (value / of) * 100) : 0;
  return (
    <View
      style={{
        height: 8,
        borderRadius: 4,
        backgroundColor: dark ? 'rgba(255,255,255,.18)' : C.soft,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          height: 8,
          borderRadius: 4,
          width: `${p}%`,
          backgroundColor: value > of && of > 0 ? '#FF7A66' : dark ? C.sky : C.blue,
        }}
      />
    </View>
  );
}
const s = StyleSheet.create({
  card: {
    backgroundColor: C.card,
    borderRadius: 22,
    shadowColor: C.navy,
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  tile: { alignItems: 'center', justifyContent: 'center' },
  tag: { borderRadius: 9, alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, minHeight: 52 },
  line: { borderBottomWidth: 1, borderBottomColor: C.line },
  kv: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    minHeight: 50,
    paddingVertical: 10,
  },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: -4 },
  chip: { paddingHorizontal: 16, height: 40, borderRadius: 20, backgroundColor: '#fff', justifyContent: 'center' },
  pick: {
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#fff',
    borderRadius: 18,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  seg: { flexDirection: 'row', backgroundColor: '#DFE7F6', borderRadius: 18, padding: 4 },
  segItem: {
    flex: 1,
    minHeight: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 16, paddingBottom: 8 },
  pill: { backgroundColor: C.blue, borderRadius: 22, paddingHorizontal: 16, height: 42, justifyContent: 'center' },
});
