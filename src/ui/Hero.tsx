import React from 'react';
import { ScrollView, View, ViewStyle } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from './theme';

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
