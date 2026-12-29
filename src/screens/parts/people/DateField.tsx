import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { dateLong, isoDate, monthName, today } from '../../../data/format';
import { Btn, IconBtn, KV, Sheet, Sub, T } from '../../../ui/kit';
import { C } from '../../../ui/theme';

/** A line with a date that opens a small month calendar. */
export function DateField({
  label,
  value,
  onChange,
  last,
}: {
  label: string;
  value: string;
  onChange: (d: string) => void;
  last?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [y, m] = value.split('-').map(Number);
  const [view, setView] = useState({ y, m });
  const first = new Date(view.y, view.m - 1, 1);
  const count = new Date(view.y, view.m, 0).getDate();
  const cells: (number | null)[] = [
    ...Array<null>(first.getDay()).fill(null),
    ...Array.from({ length: count }, (_, i) => i + 1),
  ];
  while (cells.length % 7) cells.push(null);
  const move = (by: number) => {
    const d = new Date(view.y, view.m - 1 + by, 1);
    setView({ y: d.getFullYear(), m: d.getMonth() + 1 });
  };
  const choose = (d: string) => {
    onChange(d);
    setOpen(false);
  };
  return (
    <>
      <KV
        k={label}
        v={value === today() ? 'Today' : dateLong(value)}
        last={last}
        onPress={() => {
          setView({ y, m });
          setOpen(true);
        }}
      />
      <Sheet open={open} onClose={() => setOpen(false)} title={label}>
        <View style={s.top}>
          <IconBtn name="back" label="Month before" onPress={() => move(-1)} />
          <T
            w="bold"
            size={17}
            accessibilityLiveRegion="polite"
          >{`${monthName(`${view.y}-${String(view.m).padStart(2, '0')}`)} ${view.y}`}</T>
          <IconBtn name="right" label="Next month" onPress={() => move(1)} />
        </View>
        <View style={s.week}>
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
            <Sub key={i} style={s.name}>
              {d}
            </Sub>
          ))}
        </View>
        <View>
          {Array.from({ length: cells.length / 7 }, (_, r) => (
            <View key={r} style={s.week}>
              {cells.slice(r * 7, r * 7 + 7).map((d, i) => {
                if (!d) return <View key={i} style={s.cell} />;
                const iso = isoDate(new Date(view.y, view.m - 1, d));
                const on = iso === value;
                return (
                  <Pressable
                    key={i}
                    onPress={() => choose(iso)}
                    accessibilityRole="button"
                    accessibilityLabel={dateLong(iso)}
                    accessibilityState={{ selected: on }}
                    style={[s.cell, on && { backgroundColor: C.blue }]}
                  >
                    <T
                      w={on || iso === today() ? 'bold' : 'medium'}
                      color={on ? '#fff' : iso === today() ? C.blue : C.ink}
                    >
                      {d}
                    </T>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
        <Btn title="Today" kind="soft" onPress={() => choose(today())} />
      </Sheet>
    </>
  );
}
const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  week: { flexDirection: 'row' },
  name: { flex: 1, textAlign: 'center' },
  cell: { flex: 1, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
