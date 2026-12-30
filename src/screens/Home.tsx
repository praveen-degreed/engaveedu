import { useNavigation } from '@react-navigation/native';
import React, { useMemo } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pressable, ScrollView, View } from 'react-native';
import { statusLine, useBackup } from '../backup/manager';
import { dateShort, rupees, today } from '../data/format';
import { payingFor, payments, totalSpent } from '../data/ledger';
import { type Due, payAgain, payNext } from '../data/next';
import { stageTotals } from '../data/stages';
import { useCurrentHouse, useData } from '../data/store';
import { Line, Pic } from '../icons/Icon';
import { categoryIcon } from '../icons/names';
import { Bar, Block, Btn, Card, Empty, Head, Row, Sub, T } from '../ui';
import { type Nav, openTab } from '../ui/nav';
import { makeStyles, useLook } from '../ui/look';
import { UpdateCard } from '../components/update/UpdateCard';
import { StageBar } from '../components/house/StageBar';
import { PayTile } from '../components/house/PayTile';
import { EntryRow } from '../components/money/EntryRow';
import { personIcon } from '../data/people';

const DUE = 2;
const payLabel = (x: Due) => (x.person.agreement ? 'Pay' : x.bill ? 'Mark as paid' : 'Add payment');
export function Home() {
  const look = useLook();
  const s = useStyles();
  const backup = statusLine(useBackup(), useCurrentHouse());
  const i = useSafeAreaInsets();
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
  const over = house.budget > 0 && spent > house.budget;
  const at = stages.findIndex((x) => x.state === 'now');
  const due = next.reduce((a, x) => a + x.due, 0);
  return (
    <View style={{ flex: 1, backgroundColor: look.ground }}>
      <ScrollView contentContainerStyle={{ paddingTop: i.top + 8, paddingBottom: 130, paddingHorizontal: 16, gap: 14 }}>
        <Pressable
          onPress={() => nav.navigate('Houses')}
          accessibilityRole="button"
          accessibilityLabel={`${house.name || 'My house'}. See all houses`}
          style={({ pressed }) => [s.name, pressed && { opacity: 0.6 }]}
        >
          <T w="bold" size={32} numberOfLines={1} style={{ flexShrink: 1 }}>
            {house.name || 'My house'}
          </T>
          <Line name="down" size={22} color={look.ink} />
        </Pressable>
        <Block on={look.hero}>
          <Pressable
            onPress={() => nav.navigate('Reports')}
            accessibilityRole="button"
            accessibilityLabel={`Total spent ${rupees(spent)}. See where the money went`}
            style={({ pressed }) => pressed && { opacity: 0.7 }}
          >
            <View style={s.between}>
              <Sub size={14} color={look.hero.ink}>
                Total spent
              </Sub>
              <Line name="right" size={18} color={look.hero.ink} />
            </View>
            <T w="bold" size={36} color={look.hero.ink} numberOfLines={1} adjustsFontSizeToFit>
              {rupees(spent)}
            </T>
          </Pressable>
          <Pressable
            onPress={() => openTab(nav, 'Settings')}
            accessibilityRole="button"
            hitSlop={8}
            style={{ marginTop: 10, gap: 8 }}
          >
            {house.budget > 0 && <Bar on={look.hero} value={spent} of={house.budget} />}
            <View style={over ? s.over : undefined}>
              <T w="semi" size={14} color={over ? look.bad : look.hero.ink}>
                {!house.budget
                  ? 'Set a budget'
                  : over
                    ? `${rupees(spent - house.budget)} over budget`
                    : `${Math.floor((spent / house.budget) * 100)}% of ${rupees(house.budget)}`}
              </T>
            </View>
          </Pressable>
        </Block>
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
              <StageBar list={stages} />
              <View style={s.link}>
                <T w="semi" size={14} color={look.accent}>
                  Costs and site photos
                </T>
                <Line name="right" size={14} color={look.accent} />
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
            <View style={{ flexDirection: 'row', gap: 12 }}>
              {next.slice(0, DUE).map((x, k) => (
                <PayTile
                  key={x.person.id}
                  on={look.tiles[k % look.tiles.length]}
                  icon={x.bill ? categoryIcon(x.bill.category) : personIcon(x.person)}
                  name={x.person.name}
                  about={
                    x.person.agreement
                      ? payingFor(d, x.person) || 'For finished work'
                      : x.bill
                        ? x.bill.description || `Bill from ${dateShort(x.bill.date)}`
                        : 'Left of the agreed price'
                  }
                  amount={rupees(x.due)}
                  action={payLabel(x)}
                  onOpen={() => nav.navigate('Person', { id: x.person.id })}
                  onPay={() =>
                    nav.navigate(
                      'AddEntry',
                      x.bill || x.person.agreement
                        ? { personId: x.person.id, settle: true }
                        : { personId: x.person.id },
                    )
                  }
                />
              ))}
            </View>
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
      </ScrollView>
      {/* The page scrolls under this, so the clock and battery stay readable. */}
      <View pointerEvents="none" style={[s.clock, { height: i.top }]} />
    </View>
  );
}
const useStyles = makeStyles((look) => ({
  clock: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: look.ground },
  name: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 4 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  over: {
    alignSelf: 'flex-start',
    backgroundColor: look.badBg,
    borderRadius: look.round(14),
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  again: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: 2,
    backgroundColor: look.card,
    borderRadius: look.round(20),
    paddingVertical: 12,
    paddingHorizontal: 4,
  },
}));
