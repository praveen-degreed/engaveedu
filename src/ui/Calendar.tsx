import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { dateLong, isoDate, monthLong, today } from '../data/format';
import { Card } from './Card';
import { IconBtn } from './IconBtn';
import { T } from './Text';
import { makeStyles, useLook } from './look';

const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** The weeks of a month, Sunday first. Days of other months are null. */
function weeksOf(year: number, month: number): (number | null)[][] {
  const blanks = new Date(year, month - 1, 1).getDay();
  const count = new Date(year, month, 0).getDate();
  const cells = [...Array<null>(blanks).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

/** One month at a time, starting at the chosen day. Days after `latest` are off. */
export function Calendar({ value, onPick, latest }: { value: string; onPick: (iso: string) => void; latest?: string }) {
  const look = useLook();
  const s = useStyles();
  const [view, setView] = useState(() => {
    const [year, month] = value.split('-').map(Number);
    return { year, month };
  });
  const move = (by: number) =>
    setView((v) => {
      const d = new Date(v.year, v.month - 1 + by, 1);
      return { year: d.getFullYear(), month: d.getMonth() + 1 };
    });
  const monthKey = `${view.year}-${String(view.month).padStart(2, '0')}`;
  const hasNext = !latest || isoDate(new Date(view.year, view.month, 1)) <= latest;

  const day = (d: number | null, key: number) => {
    if (d === null) return <View key={key} style={s.day} />;
    const iso = isoDate(new Date(view.year, view.month - 1, d));
    const on = iso === value;
    const off = !!latest && iso > latest;
    return (
      <Pressable
        key={key}
        disabled={off}
        onPress={() => onPick(iso)}
        accessibilityRole="button"
        accessibilityLabel={dateLong(iso)}
        accessibilityState={{ selected: on, disabled: off }}
        style={s.day}
      >
        <View style={[s.dot, on && s.chosen, !on && iso === today() && s.today]}>
          <T w={on ? 'bold' : 'medium'} color={on ? look.onMain : off ? look.edge : look.ink}>
            {d}
          </T>
        </View>
      </Pressable>
    );
  };

  return (
    <Card pad={6}>
      <View style={s.top}>
        <IconBtn name="back" label="Month before" onPress={() => move(-1)} />
        <T w="semi" size={16} accessibilityLiveRegion="polite">
          {monthLong(monthKey)}
        </T>
        {hasNext ? <IconBtn name="right" label="Next month" onPress={() => move(1)} /> : <View style={{ width: 44 }} />}
      </View>
      <View style={s.week}>
        {WEEK.map((d) => (
          <View key={d} style={s.head}>
            <T size={12} color={look.sub}>
              {d}
            </T>
          </View>
        ))}
      </View>
      {weeksOf(view.year, view.month).map((week, i) => (
        <View key={i} style={s.week}>
          {week.map(day)}
        </View>
      ))}
    </Card>
  );
}

const useStyles = makeStyles((look) => ({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  week: { flexDirection: 'row' },
  head: { flex: 1, alignItems: 'center', paddingVertical: 4 },
  day: { flex: 1, height: 46, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 40, height: 40, borderRadius: look.round(20), alignItems: 'center', justifyContent: 'center' },
  chosen: { backgroundColor: look.main },
  today: { borderWidth: 1.5, borderColor: look.main },
}));
