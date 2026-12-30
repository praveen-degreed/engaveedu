import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, SectionList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dateShort, monthLong, rupees } from '../data/format';
import { stageOf, stagesByDate, stagesOf } from '../data/stages';
import { setStages, useData } from '../data/store';
import type { Entry } from '../data/types';
import { Line } from '../icons/Icon';
import { Btn, Card, Empty, IconBtn, Row, saveFailed, say, Sheet, Sub, T } from '../ui';
import type { Props } from '../ui/nav';
import { makeStyles, useLook } from '../ui/look';
import { stagePic } from '../components/house/look';

const Tick = ({ on }: { on: boolean }) => {
  const look = useLook();
  const s = useStyles();
  return (
    <View style={[s.tick, on && { backgroundColor: look.main, borderColor: look.main }]}>
      {on && <Line name="tick" size={16} color={look.onMain} />}
    </View>
  );
};
const Item = React.memo(function Item({
  e,
  person,
  on,
  last,
  onToggle,
}: {
  e: Entry;
  person?: string;
  on: boolean;
  last: boolean;
  onToggle: (id: string) => void;
}) {
  const s = useStyles();
  return (
    <Pressable
      onPress={() => onToggle(e.id)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={`${e.description || e.category}, ${rupees(e.amount)}, ${dateShort(e.date)}`}
      style={[s.item, !last && s.line]}
    >
      <Tick on={on} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T w="semi" numberOfLines={1}>
          {e.description || e.category}
        </T>
        <Sub numberOfLines={1}>{[dateShort(e.date), person].filter(Boolean).join(' · ')}</Sub>
      </View>
      <T w="semi">{rupees(e.amount)}</T>
    </Pressable>
  );
});
/** Entries without a stage, to put into one many at a time. The person decides: dates are only an offer. */
export function NoStage({ navigation }: Props<'NoStage'>) {
  const look = useLook();
  const s = useStyles();
  const i = useSafeAreaInsets();
  const d = useData();
  const [on, setOn] = useState<Set<string>>(new Set());
  const [sheet, setSheet] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const list = useMemo(() => d.entries.filter((e) => !stageOf(d.house, e)), [d.entries, d.house]);
  const names = useMemo(() => new Map(d.people.map((p) => [p.id, p.name])), [d.people]);
  const months = useMemo(() => {
    const m = new Map<string, Entry[]>();
    for (const e of list) m.set(e.date.slice(0, 7), [...(m.get(e.date.slice(0, 7)) ?? []), e]);
    return [...m].map(([month, data]) => ({ month, data }));
  }, [list]);
  const byDate = useMemo(() => stagesByDate(d.house, list), [d.house, list]);
  const chosen = list.filter((e) => on.has(e.id));
  const toggle = useCallback(
    (id: string) =>
      setOn((o) => {
        const n = new Set(o);
        if (!n.delete(id)) n.add(id);
        return n;
      }),
    [],
  );
  const toggleAll = (data: Entry[], all: boolean) =>
    setOn((o) => {
      const n = new Set(o);
      for (const e of data)
        if (all) n.delete(e.id);
        else n.add(e.id);
      return n;
    });
  const put = async (to: Map<string, string>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await setStages(to);
      setOn(new Set());
      setSheet(false);
      say(`${to.size} ${to.size === 1 ? 'entry' : 'entries'} updated`);
    } catch {
      saveFailed();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const askDates = () => {
    const lines = stagesOf(d.house)
      .map((x) => ({ x, n: [...byDate.values()].filter((v) => v === x.id).length }))
      .filter((l) => l.n)
      .map(({ x, n }) => `${x.name}, from ${dateShort(x.from)}: ${n}`);
    const rest = list.length - byDate.size;
    Alert.alert(
      'Use the start dates?',
      `${lines.join('\n')}${rest ? `\n\n${rest} earlier ${rest === 1 ? 'entry stays' : 'entries stay'} without a stage.` : ''}\n\nYou can change any of them later.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Use dates', onPress: () => void put(byDate) },
      ],
    );
  };
  return (
    <View style={{ flex: 1, backgroundColor: look.ground, paddingTop: i.top + 8 }}>
      <View style={s.bar}>
        <IconBtn name="back" label="Back" onPress={navigation.goBack} />
        <T w="bold" size={22} accessibilityRole="header" style={{ flex: 1 }}>
          No stage yet
        </T>
      </View>
      <SectionList
        sections={months}
        keyExtractor={(e) => e.id}
        stickySectionHeadersEnabled={false}
        initialNumToRender={16}
        windowSize={9}
        extraData={on}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 20 }}
        ListHeaderComponent={
          list.length ? (
            <View style={{ gap: 12 }}>
              <Sub>Tick entries, or a whole month, then choose their stage.</Sub>
              {byDate.size > 0 && (
                <Card pad={2} style={{ paddingHorizontal: 14 }}>
                  <Row
                    icon="site"
                    title="Fill in by start dates"
                    sub={`${byDate.size} of ${list.length} fit the dates of your stages`}
                    onPress={askDates}
                    last
                  />
                </Card>
              )}
            </View>
          ) : undefined
        }
        renderSectionHeader={({ section }) => {
          const all = section.data.every((e) => on.has(e.id));
          return (
            <Pressable
              onPress={() => toggleAll(section.data, all)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: all }}
              accessibilityLabel={`All of ${monthLong(section.month)}`}
              style={s.month}
            >
              <Tick on={all} />
              <T w="semi" size={16} style={{ flex: 1 }}>
                {monthLong(section.month)}
              </T>
              <Sub>
                {section.data.length} {section.data.length === 1 ? 'entry' : 'entries'}
              </Sub>
            </Pressable>
          );
        }}
        renderItem={({ item, index: n, section }) => (
          <View style={[s.box, n === 0 && s.first, n === section.data.length - 1 && s.last]}>
            <Item
              e={item}
              person={names.get(item.personId ?? '')}
              on={on.has(item.id)}
              last={n === section.data.length - 1}
              onToggle={toggle}
            />
          </View>
        )}
        ListEmptyComponent={
          <Empty
            icon="check"
            title="Every entry has a stage"
            text="You can still change the stage of an entry with Edit."
            action="Done"
            onAction={navigation.goBack}
          />
        }
      />
      {list.length > 0 && (
        <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: i.bottom + 14 }}>
          {chosen.length ? (
            <Btn title={`Choose the stage for ${chosen.length}`} busy={busy} onPress={() => setSheet(true)} />
          ) : (
            <Btn title="Not now" kind="soft" busy={busy} onPress={navigation.goBack} />
          )}
        </View>
      )}
      <Sheet
        open={sheet}
        onClose={() => setSheet(false)}
        title={`Stage for ${chosen.length} ${chosen.length === 1 ? 'entry' : 'entries'}`}
      >
        <Card pad={2} style={{ paddingHorizontal: 14 }}>
          {stagesOf(d.house).map((x, n, a) => (
            <Row
              key={x.id}
              icon={stagePic(x.name)}
              title={x.name}
              sub={x.from ? `From ${dateShort(x.from)}` : undefined}
              onPress={() => void put(new Map(chosen.map((e) => [e.id, x.id])))}
              last={n === a.length - 1}
            />
          ))}
        </Card>
      </Sheet>
    </View>
  );
}
const useStyles = makeStyles((look) => ({
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 8 },
  month: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, marginTop: 10, paddingHorizontal: 14 },
  tick: {
    width: 26,
    height: 26,
    borderRadius: look.round(9),
    borderWidth: 2,
    borderColor: look.edge,
    backgroundColor: look.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingVertical: 8 },
  line: { borderBottomWidth: 1, borderBottomColor: look.line },
  box: { backgroundColor: look.card, paddingHorizontal: 14 },
  first: { borderTopLeftRadius: look.cardCorner, borderTopRightRadius: look.cardCorner },
  last: { borderBottomLeftRadius: look.cardCorner, borderBottomRightRadius: look.cardCorner },
}));
