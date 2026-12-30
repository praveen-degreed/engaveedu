import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { monthLong, rupees } from '../data/format';
import { byMonth, groupTotals, totalSpent } from '../data/ledger';
import { stageTotals } from '../data/stages';
import { useData } from '../data/store';
import { Pic } from '../icons/Icon';
import { categoryIcon } from '../icons/items';
import { type PicName } from '../icons/names';
import { Bar, Btn, Card, Empty, Head, Page, Segments, Sub, T } from '../ui';
import type { Props } from '../ui/nav';
import { makeStyles, useLook } from '../ui/look';
import { stagePic } from '../components/house/look';
import { MonthColumns } from '../components/money/MonthColumns';
import { percent } from '../data/input';
import { describePerson } from '../data/people';

type By = 'category' | 'month' | 'stage' | 'people';
const BY: { value: By; label: string }[] = [
  { value: 'category', label: 'Category' },
  { value: 'month', label: 'Month' },
  { value: 'stage', label: 'Stage' },
  { value: 'people', label: 'People' },
];
/** Each way to pay keeps its own chart colour. The last one is for payments without a method. */
const METHODS = ['GPay', 'PhonePe', 'Cash', 'Bank', ''];
const Swatch = ({ color, text }: { color: string; text: string }) => {
  const s = useStyles();
  return (
    <View style={s.legend}>
      <View style={[s.swatch, { backgroundColor: color }]} />
      <Sub>{text}</Sub>
    </View>
  );
};
interface Item {
  id: string;
  icon: PicName;
  name: string;
  amount: number;
  onPress?: () => void;
}
/** Amounts with a bar each, biggest bar full. */
function Amounts({ items, total }: { items: Item[]; total: number }) {
  const s = useStyles();
  const top = Math.max(1, ...items.map((x) => x.amount));
  return (
    <Card style={{ gap: 16 }}>
      {items.map((x) => (
        <Pressable
          key={x.id}
          disabled={!x.onPress}
          onPress={x.onPress}
          accessibilityRole={x.onPress ? 'button' : undefined}
          accessible
          accessibilityLabel={`${x.name}, ${rupees(x.amount)}, ${percent(x.amount, total)}`}
          style={({ pressed }) => [s.item, pressed && { opacity: 0.6 }]}
        >
          <Pic name={x.icon} size={38} />
          <View style={{ flex: 1, gap: 5 }}>
            <View style={s.between}>
              <T w="semi" size={14} numberOfLines={1} style={{ flex: 1 }}>
                {x.name}
              </T>
              <T w="semi" size={14}>
                {rupees(x.amount)}
              </T>
            </View>
            <View style={s.barRow}>
              <View style={{ flex: 1 }}>
                <Bar value={x.amount} of={top} />
              </View>
              <Sub style={{ minWidth: 46, textAlign: 'right' }}>{percent(x.amount, total)}</Sub>
            </View>
          </View>
        </Pressable>
      ))}
    </Card>
  );
}
export function Reports({ navigation }: Props<'Reports'>) {
  const look = useLook();
  const s = useStyles();
  const d = useData();
  const { entries } = d;
  const [by, setBy] = useState<By>('category');
  const [month, setMonth] = useState('');
  const total = useMemo(() => totalSpent(d), [d]);
  const months = useMemo(() => byMonth(entries), [entries]);
  const stages = useMemo(() => stageTotals(d), [d]);
  const cats = useMemo(() => groupTotals(entries, (e) => e.category), [entries]);
  const methods = useMemo(() => groupTotals(entries, (e) => e.method), [entries]);
  const people = useMemo(() => groupTotals(entries, (e) => e.personId ?? ''), [entries]);
  const sel = months.find((m) => m.month === month) ?? months[months.length - 1];
  if (!sel)
    return (
      <Page title="Where the money went" onBack={navigation.goBack}>
        <Empty
          icon="sheet"
          title="No payments yet"
          text="Reports fill in by themselves once you add a payment. Bills count only when you pay them."
          action="Add a payment"
          onAction={() => navigation.navigate('AddEntry', { kind: 'payment' })}
        />
      </Page>
    );
  const stageItems: Item[] = [
    ...stages.list
      .filter((x) => x.spent > 0)
      .map((x) => ({
        id: x.stage.id,
        icon: stagePic(x.stage.name),
        name: x.stage.name,
        amount: x.spent,
        onPress: () => navigation.navigate('Stage', { id: x.stage.id }),
      })),
    ...(stages.none.spent > 0
      ? [
          {
            id: 'none',
            icon: 'bill' as PicName,
            name: 'No stage yet',
            amount: stages.none.spent,
            onPress: () => navigation.navigate('NoStage'),
          },
        ]
      : []),
  ];
  return (
    <Page title="Where the money went" onBack={navigation.goBack}>
      <View style={{ alignItems: 'center' }}>
        <Sub>Total spent</Sub>
        <T w="bold" size={32} numberOfLines={1} adjustsFontSizeToFit>
          {rupees(total)}
        </T>
      </View>
      <Segments value={by} options={BY} onChange={setBy} />
      {by === 'category' && (
        <Amounts
          total={total}
          items={cats.map((c) => ({
            id: c.key || 'none',
            icon: categoryIcon(c.key),
            name: c.key || 'No category',
            amount: c.total,
          }))}
        />
      )}
      {by === 'month' && (
        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', gap: 14, justifyContent: 'flex-end' }}>
            <Swatch color={look.chart[0]} text="Labour" />
            <Swatch color={look.chart[1]} text="Other" />
          </View>
          <MonthColumns rows={months} stacked selected={sel.month} onSelect={setMonth} />
          <View style={s.picked} accessibilityLiveRegion="polite">
            <View style={s.between}>
              <T w="semi">{monthLong(sel.month)}</T>
              <T w="semi">{rupees(sel.labour + sel.other)}</T>
            </View>
            <View style={s.between}>
              <Sub>Labour {rupees(sel.labour)}</Sub>
              <Sub>Other {rupees(sel.other)}</Sub>
            </View>
          </View>
        </Card>
      )}
      {by === 'stage' &&
        (stages.list.length ? (
          <Amounts total={total} items={stageItems} />
        ) : (
          <Card style={{ gap: 12 }}>
            <T>Set up the stages of your house to see what each one cost.</T>
            <Btn title="Set up the stages" onPress={() => navigation.navigate('EditStages')} />
          </Card>
        ))}
      {by === 'people' && (
        <Amounts
          total={total}
          items={people.map((x) => {
            const p = d.people.find((y) => y.id === x.key);
            return {
              id: x.key || 'none',
              icon: p ? describePerson(p, entries).icon : 'people',
              name: p?.name ?? 'No one named',
              amount: x.total,
              onPress: p ? () => navigation.navigate('Person', { id: p.id }) : undefined,
            };
          })}
        />
      )}
      <Card style={{ gap: 10 }}>
        <Head title="How you paid" />
        <View style={s.split}>
          {methods.map((m) => (
            <View
              key={m.key}
              style={{ flex: m.total, backgroundColor: look.chart[METHODS.indexOf(m.key)] ?? look.sub }}
            />
          ))}
        </View>
        {methods.map((m) => (
          <View key={m.key} style={s.between}>
            <Swatch
              color={look.chart[METHODS.indexOf(m.key)] ?? look.sub}
              text={`${m.key || 'No method'} · ${percent(m.total, total)}`}
            />
            <T w="semi" size={14}>
              {rupees(m.total)}
            </T>
          </View>
        ))}
      </Card>
    </Page>
  );
}
const useStyles = makeStyles((look) => ({
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 11, height: 11, borderRadius: look.round(3) },
  picked: { backgroundColor: look.ground, borderRadius: look.round(14), padding: 12, gap: 4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  split: { flexDirection: 'row', gap: 2, height: 14, borderRadius: look.round(7), overflow: 'hidden' },
}));
