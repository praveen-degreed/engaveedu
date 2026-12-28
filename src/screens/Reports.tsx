import React, { useMemo, useState } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { monthName, rupees, rupeesShort } from '../data/format';
import { byMonth, groupTotals, totalSpent } from '../data/ledger';
import { useData } from '../data/store';
import { Pic } from '../icons/Icon';
import { categoryIcon } from '../icons/names';
import { Bar, Card, Empty, Head, Page, Row, Sub, T } from '../ui/kit';
import type { Props } from '../ui/nav';
import { C } from '../ui/theme';
import { MonthColumns } from './parts/money/MonthColumns';
import { percent, personIcon, personSub } from './parts/money/util';

const METHOD_COLOR: Record<string, string> = { GPay: C.blue, Cash: '#A9C1F5', Bank: C.navy, '': '#F2A31B' };
const Key = ({ color, text }: { color: string; text: string }) => <View style={s.key}><View style={[s.swatch, { backgroundColor: color }]} /><Sub>{text}</Sub></View>;
const Figure = ({ label, value }: { label: string; value: string }) => <View style={{ flex: 1 }}><Sub color={C.onNavy}>{label}</Sub><T w="semi" size={20} color="#fff" numberOfLines={1} adjustsFontSizeToFit>{value}</T></View>;
export function Reports({ navigation }: Props<'Reports'>) {
  const d = useData(); const { entries } = d; const [month, setMonth] = useState('');
  const total = useMemo(() => totalSpent(d), [d]); const months = useMemo(() => byMonth(entries), [entries]);
  const cats = useMemo(() => groupTotals(entries, (e) => e.category), [entries]); const methods = useMemo(() => groupTotals(entries, (e) => e.method), [entries]); const people = useMemo(() => groupTotals(entries, (e) => e.personId ?? ''), [entries]);
  const labour = cats.find((c) => c.key === 'Labour')?.total ?? 0; const sel = months.find((m) => m.month === month) ?? months[months.length - 1];
  return <Page title="Reports" onBack={navigation.goBack}>
    <View style={s.navy}><Figure label="Total spent" value={rupeesShort(total)} /><Figure label="Labour" value={percent(labour, total)} /><Figure label="Entries" value={String(entries.length)} /></View>
    {!sel ? <Empty icon="sheet" title="No payments yet" text="Reports fill in by themselves once you add a payment. Bills count only when you pay them." action="Add a payment" onAction={() => navigation.navigate('AddEntry', { kind: 'payment' })} /> : <>
      <Card style={{ gap: 12 }}><View style={s.between}><T w="semi" size={16}>By month</T><View style={{ flexDirection: 'row', gap: 12 }}><Key color={C.blue} text="Labour" /><Key color="#A9C1F5" text="Other" /></View></View>
        <MonthColumns rows={months} stacked selected={sel.month} onSelect={setMonth} />
        <View style={s.picked} accessibilityLiveRegion="polite"><View style={s.between}><T w="semi">{monthName(sel.month)} {sel.month.slice(0, 4)}</T><T w="semi">{rupees(sel.labour + sel.other)}</T></View><View style={s.between}><Sub>Labour {rupees(sel.labour)}</Sub><Sub>Other {rupees(sel.other)}</Sub></View></View></Card>
      <Card style={{ gap: 14 }}><Head title="By category" right={String(cats.length)} />{cats.map((c) => <View key={c.key} style={s.cat} accessible accessibilityLabel={`${c.key || 'No category'}, ${rupees(c.total)}, ${percent(c.total, total)}`}><Pic name={categoryIcon(c.key)} size={38} /><View style={{ flex: 1, gap: 5 }}><View style={s.between}><T w="semi" size={14} style={{ flexShrink: 1 }}>{c.key || 'No category'}</T><T w="semi" size={14}>{rupees(c.total)}</T></View><View style={s.barRow}><View style={{ flex: 1 }}><Bar value={c.total} of={cats[0].total} /></View><Sub style={{ minWidth: 46, textAlign: 'right' }}>{percent(c.total, total)}</Sub></View></View></View>)}</Card>
      <Card style={{ gap: 10 }}><Head title="By method" /><View style={s.split}>{methods.map((m) => <View key={m.key} style={{ flex: m.total, backgroundColor: METHOD_COLOR[m.key] ?? C.sub }} />)}</View>
        {methods.map((m) => <View key={m.key} style={s.between}><Key color={METHOD_COLOR[m.key] ?? C.sub} text={`${m.key || 'No method'} · ${percent(m.total, total)}`} /><T w="semi" size={14}>{rupees(m.total)}</T></View>)}</Card>
      <Card pad={4} style={{ paddingHorizontal: 14, paddingTop: 14 }}><Head title="By person" right="Paid" />{people.map((x, i) => { const p = d.people.find((y) => y.id === x.key); return <Row key={x.key} icon={p ? personIcon(p) : 'people'} title={p?.name ?? 'No one named'} sub={[p && personSub(p), percent(x.total, total)].filter(Boolean).join(' · ')} value={rupees(x.total)} onPress={p ? () => navigation.navigate('Person', { id: p.id }) : undefined} last={i === people.length - 1} />; })}</Card>
    </>}
  </Page>;
}
const s = StyleSheet.create({
  navy: { flexDirection: 'row', gap: 12, borderRadius: 22, padding: 16, backgroundColor: C.navy, experimental_backgroundImage: `linear-gradient(120deg, ${C.mid}, ${C.deep})` } as ViewStyle,
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }, key: { flexDirection: 'row', alignItems: 'center', gap: 6 }, swatch: { width: 11, height: 11, borderRadius: 3 },
  picked: { backgroundColor: C.ground, borderRadius: 14, padding: 12, gap: 4 }, cat: { flexDirection: 'row', alignItems: 'center', gap: 12 }, barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 }, split: { flexDirection: 'row', gap: 2, height: 14, borderRadius: 7, overflow: 'hidden' },
});
