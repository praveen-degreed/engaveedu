import React from 'react';
import { View } from 'react-native';
import type { StageView } from '../../data/stages';
import { useLook } from '../../ui/look';

/** One piece for each stage: done, the one being built, and what comes next. */
export function StageBar({ list }: { list: StageView[] }) {
  const look = useLook();
  const color = { done: look.ok, now: look.main, later: look.edge };
  return (
    <View
      accessible
      accessibilityLabel={`${list.filter((x) => x.state === 'done').length} of ${list.length} stages finished`}
      style={{ flexDirection: 'row', gap: 4 }}
    >
      {list.map((x) => (
        <View
          key={x.stage.id}
          style={{
            flex: x.state === 'now' ? 1.6 : 1,
            height: 8,
            borderRadius: look.round(4),
            backgroundColor: color[x.state],
          }}
        />
      ))}
    </View>
  );
}
