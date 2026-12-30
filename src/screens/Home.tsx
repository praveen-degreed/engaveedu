import { useNavigation } from '@react-navigation/native';
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { statusLine, useBackup } from '../backup/manager';
import { dateShort, rupees, today } from '../data/format';
import { payingFor, payments, totalSpent } from '../data/ledger';
import { type Due, payAgain, payNext } from '../data/next';
import { stageTotals } from '../data/stages';
import { useCurrentHouse, useData } from '../data/store';
import { HouseArt, Line, Pic } from '../icons/Icon';
import { categoryIcon } from '../icons/names';
import { Btn, Card, Empty, Head, Hero, HeroScroll, Row, Sub, T } from '../ui';
import { type Nav, openTab } from '../ui/nav';
import { C } from '../ui/theme';
import { UpdateCard } from '../components/update/UpdateCard';
import { StageStrip } from '../components/house/StageStrip';
import { EntryRow } from '../components/money/EntryRow';
import { personIcon } from '../data/people';

const DUE = 3;
const payLabel = (x: Due) => (x.person.agreement ? 'Pay' : x.bill ? 'Mark as paid' : 'Add payment');
export function Home() {
  const backup = statusLine(useBackup(), useCurrentHouse());
  const nav = useNavigation<Nav>();
  const d = useData();
  const { house, entries } = d;
  const month = today().slice(0, 7);
  const spent = useMemo(() => totalSpent(d), [d]);
  const next = useMemo(() => payNext(d), [d]);
  const again = useMemo(() => payAgain(d, 4), [d]);
  const stages = useMemo(() => stageTotals(d).list, [d]);
  const thisMonth = useMemo(
    () => payments(entries).reduce((a, e) => (e.date.startsWith(month) ? a + e.amount : a), 0),
    [entries, month],
  );
  const people = useMemo(() => new Map(d.people.map((p) => [p.id, p])), [d.people]);
  const art = Math.min(232, useWindowDimensions().width * 0.56);
  const over = house.budget > 0 && spent > house.budget;
  const at = stages.findIndex((x) => x.state === 'now');
  const due = next.reduce((a, x) => a + x.due, 0);
  return (
    <HeroScroll bottom={130}>
      <Hero>
        <View style={s.top}>
          <Pressable
            onPress={() => nav.navigate('Houses')}
            accessibilityRole="button"
            accessibilityLabel={`${house.name || 'My house'}. See all houses`}
            style={({ pressed }) => ({
              flex: 1,
              minHeight: 44,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <T w="semi" size={19} color="#fff" numberOfLines={1} style={{ flexShrink: 1 }}>
              {house.name || 'My house'}
            </T>
            <Line name="down" size={20} color="#fff" />
          </Pressable>
        </View>
        <Pressable
          onPress={() => nav.navigate('Reports')}
          accessibilityRole="button"
          accessibilityLabel={`Total spent ${rupees(spent)}. See where the money went`}
          style={{ alignSelf: 'flex-start', maxWidth: '100%' }}
        >
          <View style={s.label}>
            <Sub color={C.onNavy}>Total spent</Sub>
            <Line name="right" size={14} color={C.onNavy} />
          </View>
          <T w="bold" size={34} color="#fff" numberOfLines={1} adjustsFontSizeToFit>
            {rupees(spent)}
          </T>
        </Pressable>
        <Pressable
          onPress={() => openTab(nav, 'Settings')}
          accessibilityRole="button"
          hitSlop={8}
          style={[s.pill, over && { backgroundColor: '#FFE4DE' }]}
        >
          <T w="medium" size={13} color={over ? C.bad : '#fff'}>
            {!house.budget
              ? 'Set a budget'
              : over
                ? `${rupees(spent - house.budget)} over budget`
                : `${Math.floor((spent / house.budget) * 100)}% of ${rupees(house.budget)}`}
          </T>
        </Pressable>
        <View pointerEvents="none" style={{ alignItems: 'flex-end', marginTop: -26, marginRight: -8 }}>
          <HouseArt width={art} />
        </View>
      </Hero>
      <View style={s.body}>
        <UpdateCard />
        {stages.length > 0 ? (
          <Pressable
            onPress={() => nav.navigate('Stages')}
            accessibilityRole="button"
            style={({ pressed }) => pressed && { opacity: 0.8 }}
          >
            <Card style={{ gap: 10 }}>
              <View style={s.between}>
                <T w="semi" numberOfLines={1} style={{ flex: 1 }}>
                  {at < 0 ? 'Choose the stage being built' : `Now: ${stages[at].stage.name}`}
                </T>
                {at >= 0 && <Sub>{`${at + 1} of ${stages.length}`}</Sub>}
              </View>
              <StageStrip list={stages} />
              <View style={s.label}>
                <Sub>Costs and site photos</Sub>
                <Line name="right" size={14} color={C.sub} />
              </View>
            </Card>
          </Pressable>
        ) : (
          <Card pad={2} style={{ paddingHorizontal: 14 }}>
            <Row
              icon="site"
              title="Which stage is your house at?"
              sub="Stage costs and site photos"
              onPress={() => nav.navigate('Stages')}
              last
            />
          </Card>
        )}
        {!entries.length && (
          <Card>
            <Empty
              icon="wallet"
              title="No entries yet"
              text="Add your first payment, or load the Excel you already keep."
              action="Add an entry"
              onAction={() => nav.navigate('AddEntry')}
            />
            <Btn title="Load my Excel" kind="soft" onPress={() => nav.navigate('ImportExcel')} />
          </Card>
        )}
        {entries.length > 0 && backup.warn && (
          <Card pad={2} style={{ paddingHorizontal: 14 }}>
            <Row
              icon="cloud"
              title={backup.title}
              sub={backup.text}
              tag={{ tone: backup.tone, text: backup.tag }}
              onPress={() => nav.navigate('Backup')}
              last
            />
          </Card>
        )}
        {next.length > 0 && (
          <>
            <Head
              title="Pay next"
              right={next.length > DUE ? `See all ${rupees(due)}` : rupees(due)}
              onRight={next.length > DUE ? () => openTab(nav, 'People') : undefined}
            />
            {next.slice(0, DUE).map((x) => (
              <View key={x.person.id} style={s.due}>
                <Row
                  icon={x.bill ? categoryIcon(x.bill.category) : personIcon(x.person)}
                  title={x.person.name}
                  sub={
                    x.person.agreement
                      ? 'For finished work'
                      : x.bill
                        ? `Bill from ${dateShort(x.bill.date)}`
                        : 'Left of the agreed price'
                  }
                  value={rupees(x.due)}
                  onPress={() => nav.navigate('Person', { id: x.person.id })}
                  last
                />
                <View style={[s.between, { paddingBottom: 12 }]}>
                  <Sub numberOfLines={1} style={{ flex: 1 }}>
                    {x.person.agreement ? payingFor(d, x.person) : (x.bill?.description ?? '')}
                  </Sub>
                  <Pressable
                    onPress={() =>
                      nav.navigate(
                        'AddEntry',
                        x.bill || x.person.agreement
                          ? { personId: x.person.id, settle: true }
                          : { personId: x.person.id },
                      )
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`${payLabel(x)}, ${x.person.name}`}
                    style={({ pressed }) => [s.pay, pressed && { opacity: 0.8 }]}
                  >
                    <T w="semi" size={14} color="#fff">
                      {payLabel(x)}
                    </T>
                  </Pressable>
                </View>
              </View>
            ))}
          </>
        )}
        {again.length > 0 && (
          <>
            <Head title="Pay again" />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {again.map((x) => {
                const p = people.get(x.last.personId ?? '');
                return (
                  <Pressable
                    key={x.id}
                    onPress={() => nav.navigate('AddEntry', { copyOf: x.last.id })}
                    accessibilityRole="button"
                    accessibilityLabel={`Pay ${x.label} again, last time ${rupees(x.last.amount)}`}
                    style={({ pressed }) => [s.again, pressed && { opacity: 0.6 }]}
                  >
                    <Pic name={p?.trade ? personIcon(p) : categoryIcon(x.last.category)} size={40} />
                    <T w="semi" size={13} numberOfLines={1}>
                      {x.label}
                    </T>
                    <Sub size={12} numberOfLines={1} adjustsFontSizeToFit>
                      {rupees(x.last.amount)}
                    </Sub>
                  </Pressable>
                );
              })}
              {Array.from({ length: 4 - again.length }, (_, k) => (
                <View key={k} style={{ flex: 1 }} />
              ))}
            </View>
          </>
        )}
        {entries.length > 0 && (
          <>
            <Head title="Latest" right={`This month ${rupees(thisMonth)}`} />
            <Card pad={4} style={{ paddingHorizontal: 14 }}>
              {entries.slice(0, 3).map((e, i, a) => (
                <EntryRow
                  key={e.id}
                  entry={e}
                  when={dateShort(e.date)}
                  person={people.get(e.personId ?? '')?.name}
                  onOpen={(id) => nav.navigate('Entry', { id })}
                  last={i === a.length - 1}
                />
              ))}
            </Card>
          </>
        )}
      </View>
    </HeroScroll>
  );
}
const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', marginRight: -10 },
  label: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  pill: {
    alignSelf: 'flex-start',
    minHeight: 30,
    justifyContent: 'center',
    paddingHorizontal: 13,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,.16)',
    marginTop: 4,
  },
  body: { marginTop: -36, paddingHorizontal: 16, gap: 14 },
  due: { backgroundColor: '#fff', borderRadius: 22, borderWidth: 2, borderColor: '#FFD98A', paddingHorizontal: 14 },
  pay: { backgroundColor: C.navy, borderRadius: 16, height: 44, paddingHorizontal: 18, justifyContent: 'center' },
  again: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#fff',
    borderRadius: 20,
    paddingVertical: 12,
    paddingHorizontal: 4,
  },
});
