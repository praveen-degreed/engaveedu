import React, { useRef } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { monthName, rupees, rupeesShort } from '../../data/format';
import { T } from '../../ui';
import { makeStyles, useLook } from '../../ui/look';

export interface MonthRow {
  month: string;
  labour: number;
  other: number;
}
const PLOT = 120;
/** Columns by month. With onSelect each column can be tapped and long histories scroll sideways. */
export function MonthColumns({
  rows,
  stacked,
  selected,
  onSelect,
}: {
  rows: MonthRow[];
  stacked?: boolean;
  selected?: string;
  onSelect?: (month: string) => void;
}) {
  const look = useLook();
  const s = useStyles();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const max = Math.max(1, ...rows.map((r) => r.labour + r.other));
  const years = new Set(rows.map((r) => r.month.slice(0, 4))).size > 1;
  const tall = (n: number) => (n > 0 ? Math.max(3, (n / max) * PLOT) : 0);
  const cols = rows.map((r, i) => {
    const total = r.labour + r.other;
    const on = selected === r.month;
    const body = (
      <>
        {on && !stacked && (
          <View style={s.value}>
            <T w="semi" size={12} numberOfLines={1}>
              {rupeesShort(total)}
            </T>
          </View>
        )}
        {stacked ? (
          <View style={[s.barBox, { opacity: selected && !on ? 0.55 : 1 }]}>
            <View style={[s.top, { height: tall(r.other) }]} />
            {r.labour > 0 && <View style={[s.lab, { height: tall(r.labour) }]} />}
          </View>
        ) : (
          <View
            style={[s.barBox, s.top, { height: tall(total), backgroundColor: look.chart[0], opacity: on ? 1 : 0.5 }]}
          />
        )}
        <T size={12} w={on ? 'semi' : 'medium'} color={on ? look.ink : look.sub} style={{ marginTop: 4 }}>
          {monthName(r.month)}
        </T>
        {years && (
          <T size={11} color={look.sub}>
            {i === 0 || r.month.endsWith('-01') ? r.month.slice(0, 4) : ' '}
          </T>
        )}
      </>
    );
    return onSelect ? (
      <Pressable
        key={r.month}
        onPress={() => onSelect(r.month)}
        accessibilityRole="button"
        accessibilityState={{ selected: on }}
        accessibilityLabel={`${monthName(r.month)} ${r.month.slice(0, 4)}, ${rupees(total)}`}
        style={[s.col, { minWidth: 44 }]}
      >
        {body}
      </Pressable>
    ) : (
      <View key={r.month} style={s.col}>
        {body}
      </View>
    );
  });
  if (!onSelect) return <View style={s.wrap}>{cols}</View>;
  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[s.wrap, { flexGrow: 1 }]}
      onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
    >
      {cols}
    </ScrollView>
  );
}
const useStyles = makeStyles((look) => ({
  wrap: { flexDirection: 'row', alignItems: 'flex-end', minHeight: PLOT + 48 },
  col: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', alignSelf: 'stretch' },
  value: { width: 72, alignItems: 'center', marginBottom: 3 },
  barBox: { width: '64%', maxWidth: 38 },
  top: { backgroundColor: look.chart[1], borderTopLeftRadius: look.round(6), borderTopRightRadius: look.round(6) },
  lab: {
    backgroundColor: look.chart[0],
    marginTop: 2,
    borderBottomLeftRadius: look.round(2),
    borderBottomRightRadius: look.round(2),
  },
}));
