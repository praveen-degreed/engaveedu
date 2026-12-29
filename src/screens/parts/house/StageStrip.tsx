import React, { useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import type { StageView } from '../../../data/stages';
import { Line } from '../../../icons/Icon';
import { T } from '../../../ui/kit';
import { C } from '../../../ui/theme';

const W = 72;
/** The stages in a line: done, the one being built, and what comes next. Long lists scroll and start near the current one. */
export function StageStrip({ list }: { list: StageView[] }) {
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const at = list.findIndex((x) => x.state === 'now');
  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between' }}
      onContentSizeChange={() => scroll.current?.scrollTo({ x: Math.max(0, (at - 2) * W), animated: false })}
    >
      {list.map((x, i) => {
        const now = x.state === 'now';
        const done = x.state === 'done';
        return (
          <View
            key={x.stage.id}
            accessible
            accessibilityLabel={`${x.stage.name}, ${now ? 'building now' : done ? 'done' : 'later'}`}
            style={{ width: W, alignItems: 'center', gap: 3 }}
          >
            <View style={[s.dot, done && { backgroundColor: '#12925A' }, now && { backgroundColor: C.blue }]}>
              {done ? (
                <Line name="tick" size={16} color="#fff" />
              ) : (
                <T w="semi" size={14} color={now ? '#fff' : C.sub}>
                  {i + 1}
                </T>
              )}
            </View>
            <T
              w={now ? 'semi' : 'medium'}
              size={11}
              maxFontSizeMultiplier={1}
              color={now ? C.ink : C.sub}
              numberOfLines={2}
              style={{ textAlign: 'center' }}
            >
              {x.stage.name}
            </T>
          </View>
        );
      })}
    </ScrollView>
  );
}
const s = StyleSheet.create({
  dot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: C.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
