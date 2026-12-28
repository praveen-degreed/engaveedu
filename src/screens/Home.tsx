import { useNavigation } from '@react-navigation/native';
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { dateShort, rupees, rupeesShort, today } from '../data/format';
import { byMonth, groupTotals, payments, totalDue, totalSpent } from '../data/ledger';
import { statusLine, useBackup } from '../backup/manager';
import { useData } from '../data/store';
import { Pic } from '../icons/Icon';
import { categoryIcon, type PicName } from '../icons/names';
import { Bar, Btn, Card, Empty, Head, Hero, HeroScroll, IconBtn, Row, Sub, T, Tile } from '../ui/kit';
import type { Nav } from '../ui/nav';
import { C } from '../ui/theme';
import { EntryRow } from './parts/money/EntryRow';
import { MonthColumns } from './parts/money/MonthColumns';

function Stat({ icon, label, value, onPress }: { icon: PicName; label: string; value: string; onPress: () => void }) {
  return <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}, ${value}`} style={({ pressed }) => [s.stat, pressed && { opacity: 0.6 }]}><Pic name={icon} size={42} /><View style={{ flex: 1, minWidth: 0 }}><Sub>{label}</Sub><T w="semi" size={16} numberOfLines={1} adjustsFontSizeToFit>{value}</T></View></Pressable>;
}
export function Home() {
  const backup = statusLine(useBackup()); const nav = useNavigation<Nav>(); const d = useData(); const { house, entries } = d; const month = today().slice(0, 7);
  // Tab names are not part of Routes, so the People tab is opened by name.
  const openPeople = () => (nav as unknown as { navigate: (tab: string) => void }).navigate('People');
  const spent = useMemo(() => totalSpent(d), [d]); const due = useMemo(() => totalDue(d), [d]);
  const top = useMemo(() => groupTotals(entries, (e) => e.category).slice(0, 4), [entries]);
  const months = useMemo(() => byMonth(entries).slice(-8), [entries]);
  const thisMonth = useMemo(() => payments(entries).reduce((a, e) => (e.date.startsWith(month) ? a + e.amount : a), 0), [entries, month]);
  const names = useMemo(() => new Map(d.people.map((p) => [p.id, p.name])), [d.people]);
  const over = house.budget > 0 && spent > house.budget;
  return <HeroScroll bottom={130}>
    <Hero>
      <View style={s.hi}><View style={s.av}><T w="bold" size={18}>{(Array.from(house.name.trim())[0] ?? 'E').toUpperCase()}</T></View><T w="semi" size={18} color="#fff" numberOfLines={1} style={{ flex: 1 }}>{house.name || 'My house'}</T><IconBtn name="more" label="Settings" color="#fff" onPress={() => nav.navigate('Settings')} /></View>
      <Sub color={C.onNavy} style={{ marginTop: 12 }}>Total spent</Sub>
      <T w="bold" size={40} color="#fff" numberOfLines={1} adjustsFontSizeToFit>{rupees(spent)}</T>
      {house.budget > 0
        ? <View style={{ marginTop: 12, gap: 8 }}><Bar dark value={spent} of={house.budget} /><View style={s.between}><Sub color={C.onNavy}>{over ? `${rupees(spent - house.budget)} over budget` : `${Math.floor((spent / house.budget) * 100)}% used`}</Sub><Sub color={C.onNavy}>Budget {rupees(house.budget)}</Sub></View></View>
        : <Pressable onPress={() => nav.navigate('Settings')} accessibilityRole="button" style={s.budget}><T w="semi" size={14} color="#fff">Set a budget</T></Pressable>}
    </Hero>
    <View style={s.body}>
      <Card pad={8} style={{ flexDirection: 'row' }}><Stat icon="wallet" label="To pay" value={rupees(due)} onPress={openPeople} /><Stat icon="bill" label="This month" value={rupees(thisMonth)} onPress={() => nav.navigate('Reports')} /></Card>
      {!entries.length && <Card><Empty icon="site" title="No entries yet" text="Add your first payment, or load the Excel you already keep." action="Add an entry" onAction={() => nav.navigate('AddEntry')} /><Btn title="Load my Excel" kind="soft" onPress={() => nav.navigate('ImportExcel')} /></Card>}
      {entries.length > 0 && backup.warn && <Card pad={2} style={{ paddingHorizontal: 14 }}><Row icon="cloud" title={backup.title} sub={backup.text} tag={{ tone: backup.tone, text: backup.tag }} onPress={() => nav.navigate('Backup')} last /></Card>}
      {top.length > 0 && <><Head title="Where the money went" right="See all" onRight={() => nav.navigate('Reports')} />
        <View style={{ flexDirection: 'row', gap: 8 }}>{top.map((c) => <Pressable key={c.key} onPress={() => nav.navigate('Reports')} accessibilityRole="button" accessibilityLabel={`${c.key || 'No category'}, ${rupees(c.total)}`} style={s.cat}><Tile name={categoryIcon(c.key)} size={64} /><T w="semi" size={14} numberOfLines={1} adjustsFontSizeToFit>{rupeesShort(c.total)}</T><Sub size={12} numberOfLines={1}>{c.key || 'No category'}</Sub></Pressable>)}{Array.from({ length: 4 - top.length }, (_, k) => <View key={k} style={s.cat} />)}</View></>}
      {months.length > 0 && <Pressable onPress={() => nav.navigate('Reports')} accessibilityRole="button" accessibilityLabel="Spending by month, open reports"><Card style={{ gap: 8 }}><Head title="By month" right={months.length === 8 ? 'Last 8 months' : undefined} /><MonthColumns rows={months} selected={months[months.length - 1].month} /></Card></Pressable>}
      {entries.length > 0 && <><Head title="Latest entries" /><Card pad={4} style={{ paddingHorizontal: 14 }}>{entries.slice(0, 5).map((e, i, a) => <EntryRow key={e.id} entry={e} when={dateShort(e.date)} person={names.get(e.personId ?? '')} onOpen={(id) => nav.navigate('Entry', { id })} last={i === a.length - 1} />)}</Card></>}
    </View>
  </HeroScroll>;
}
const s = StyleSheet.create({
  hi: { flexDirection: 'row', alignItems: 'center', gap: 12 }, av: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#FFC94D', alignItems: 'center', justifyContent: 'center' },
  between: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }, budget: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingHorizontal: 18, borderRadius: 22, backgroundColor: 'rgba(255,255,255,.16)', marginTop: 10 },
  body: { marginTop: -34, paddingHorizontal: 16, gap: 16 }, stat: { flex: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4 }, cat: { flex: 1, minWidth: 0, alignItems: 'center', gap: 2 },
});
