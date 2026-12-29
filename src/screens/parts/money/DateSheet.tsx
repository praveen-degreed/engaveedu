import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { dateLong, isoDate, today } from '../../../data/format';
import { Btn, Card, IconBtn, Sheet, T } from '../../../ui/kit';
import { C } from '../../../ui/theme';
import { yesterday } from './util';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** Pick a day. Later days are off, because an entry records something that already happened. */
export function DateSheet({
  open,
  onClose,
  value,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  value: string;
  onPick: (iso: string) => void;
}) {
  const parts = value.split('-').map(Number);
  const [view, setView] = useState({ y: parts[0], m: parts[1] });
  useEffect(() => {
    if (open) {
      const [y, m] = value.split('-').map(Number);
      setView({ y, m });
    }
  }, [open, value]);
  const now = today();
  const pick = (iso: string) => {
    onPick(iso);
    onClose();
  };
  const move = (by: number) =>
    setView((v) => {
      const d = new Date(v.y, v.m - 1 + by, 1);
      return { y: d.getFullYear(), m: d.getMonth() + 1 };
    });
  const blanks = new Date(view.y, view.m - 1, 1).getDay();
  const count = new Date(view.y, view.m, 0).getDate();
  const cells: (number | null)[] = [
    ...Array<null>(blanks).fill(null),
    ...Array.from({ length: count }, (_, i) => i + 1),
  ];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const hasNext = isoDate(new Date(view.y, view.m, 1)) <= now;
  return (
    <Sheet open={open} onClose={onClose} title="Which day?">
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Btn title="Today" kind={value === now ? 'main' : 'soft'} onPress={() => pick(today())} style={{ flex: 1 }} />
        <Btn
          title="Yesterday"
          kind={value === yesterday() ? 'main' : 'soft'}
          onPress={() => pick(yesterday())}
          style={{ flex: 1 }}
        />
      </View>
      <Card pad={6}>
        <View style={s.top}>
          <IconBtn name="back" label="Month before" onPress={() => move(-1)} />
          <T w="semi" size={16} accessibilityLiveRegion="polite">
            {MONTHS[view.m - 1]} {view.y}
          </T>
          {hasNext ? (
            <IconBtn name="right" label="Next month" onPress={() => move(1)} />
          ) : (
            <View style={{ width: 44 }} />
          )}
        </View>
        <View style={s.week}>
          {WEEK.map((d) => (
            <View key={d} style={s.head}>
              <T size={12} color={C.sub}>
                {d}
              </T>
            </View>
          ))}
        </View>
        {weeks.map((w, i) => (
          <View key={i} style={s.week}>
            {w.map((d, j) => {
              if (d === null) return <View key={j} style={s.day} />;
              const iso = isoDate(new Date(view.y, view.m - 1, d));
              const on = iso === value;
              const off = iso > now;
              return (
                <Pressable
                  key={j}
                  disabled={off}
                  onPress={() => pick(iso)}
                  accessibilityRole="button"
                  accessibilityLabel={dateLong(iso)}
                  accessibilityState={{ selected: on, disabled: off }}
                  style={s.day}
                >
                  <View
                    style={[
                      s.dot,
                      on && { backgroundColor: C.blue },
                      !on && iso === now && { borderWidth: 1.5, borderColor: C.blue },
                    ]}
                  >
                    <T w={on ? 'bold' : 'medium'} color={on ? '#fff' : off ? C.edge : C.ink}>
                      {d}
                    </T>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </Card>
    </Sheet>
  );
}
const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  week: { flexDirection: 'row' },
  head: { flex: 1, alignItems: 'center', paddingVertical: 4 },
  day: { flex: 1, height: 46, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
