import { useNavigation } from '@react-navigation/native';
import React, { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { Pressable, SectionList, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dateShort, monthLong, rupees } from '../data/format';
import { useData } from '../data/store';
import type { Entry } from '../data/types';
import { Line } from '../icons/Icon';
import { Btn, Chips, Empty, IconBtn, Sub, T } from '../ui';
import type { Nav } from '../ui/nav';
import { makeStyles, useLook } from '../ui/look';
import { CategorySheet } from '../components/money/CategorySheet';
import { EntryRow } from '../components/money/EntryRow';
import { searchText, type Way, wayFits, WAYS, wordsOf } from '../reports/filter';
import { PersonSheet } from '../components/people/PersonSheet';

interface Month {
  key: string;
  month: string;
  paid: number;
  other: string;
  data: Entry[];
}
/** Bills and returns are named apart, because they are not money spent. */
function sums(list: Entry[]) {
  const t = { payment: 0, bill: 0, return: 0 };
  for (const e of list) t[e.kind] += e.amount;
  return {
    paid: t.payment,
    other: [t.bill > 0 && `Bills ${rupees(t.bill)}`, t.return > 0 && `Returns ${rupees(t.return)}`]
      .filter(Boolean)
      .join(' · '),
  };
}
export function Entries() {
  const look = useLook();
  const s = useStyles();
  const nav = useNavigation<Nav>();
  const i = useSafeAreaInsets();
  const { entries, people, categories } = useData();
  const [q, setQ] = useState('');
  const [way, setWay] = useState<Way>('all');
  const [chosen, setChosen] = useState('');
  const [sheet, setSheet] = useState<'' | 'cat' | 'who'>('');
  const [whose, setWhose] = useState<string | null>(null);
  const query = useDeferredValue(q);
  const names = useMemo(() => new Map(people.map((p) => [p.id, p.name])), [people]);
  const cats = useMemo(
    () => [...new Set([...categories.map((c) => c.name), ...entries.map((e) => e.category)])].filter(Boolean),
    [categories, entries],
  );
  const cat = cats.includes(chosen) ? chosen : ''; // a renamed or deleted category must not leave the list empty
  const who = whose && names.has(whose) ? whose : null;
  const index = useMemo(
    () => entries.map((e) => ({ e, text: searchText(e, names.get(e.personId ?? '')) })),
    [entries, names],
  );
  const shown = useMemo(() => {
    const words = wordsOf(query);
    return index
      .filter(
        ({ e, text }) =>
          wayFits(e, way) &&
          (!cat || e.category === cat) &&
          (!who || e.personId === who) &&
          words.every((w) => text.includes(w)),
      )
      .map((x) => x.e);
  }, [index, query, way, cat, who]);
  const months = useMemo(() => {
    const m = new Map<string, Entry[]>();
    for (const e of shown) {
      const k = e.date.slice(0, 7);
      const l = m.get(k);
      if (l) l.push(e);
      else m.set(k, [e]);
    }
    return [...m].map(([month, data]): Month => ({ key: month, month, data, ...sums(data) }));
  }, [shown]);
  const total = useMemo(() => sums(shown), [shown]);
  const open = useCallback((id: string) => nav.navigate('Entry', { id }), [nav]);
  const clear = () => {
    setQ('');
    setWay('all');
    setChosen('');
    setWhose(null);
  };
  return (
    <View style={{ flex: 1, backgroundColor: look.ground, paddingTop: i.top + 8 }}>
      <View style={s.bar}>
        <T w="bold" size={32} accessibilityRole="header" style={{ flex: 1 }}>
          Entries
        </T>
        {entries.length > 0 && (
          <Pressable
            onPress={() => nav.navigate('Export', { who, cats: cat ? [cat] : [], way, q: q.trim() })}
            accessibilityRole="button"
            hitSlop={8}
            style={s.export}
          >
            <T w="semi" size={14} color={look.onMain}>
              Export
            </T>
          </Pressable>
        )}
      </View>
      {entries.length === 0 ? (
        <>
          <Empty
            icon="bill"
            title="No entries yet"
            text="Every payment, bill and return you add shows here, month by month."
            action="Add an entry"
            onAction={() => nav.navigate('AddEntry')}
          />
          <Btn
            title="Load my Excel"
            kind="soft"
            onPress={() => nav.navigate('ImportExcel')}
            style={{ alignSelf: 'center', paddingHorizontal: 28 }}
          />
        </>
      ) : (
        <>
          <View style={s.search}>
            <Line name="search" size={20} color={look.sub} />
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder="Search name, item or amount"
              placeholderTextColor={look.sub}
              cursorColor={look.accent}
              selectionHandleColor={look.accent}
              accessibilityLabel="Search entries"
              returnKeyType="search"
              autoCorrect={false}
              style={s.input}
            />
            {!!q && <IconBtn name="cross" label="Clear search" color={look.sub} onPress={() => setQ('')} />}
          </View>
          <View style={s.filters}>
            <Pressable
              onPress={() => setSheet('who')}
              accessibilityRole="button"
              accessibilityLabel={who ? `Person: ${names.get(who)}. Change` : 'Choose a person'}
              hitSlop={4}
              style={[s.chip, !!who && { backgroundColor: look.main }]}
            >
              <T w="semi" size={14} numberOfLines={1} color={who ? look.onMain : look.ink}>
                {(who && names.get(who)) || 'Person'}
              </T>
            </Pressable>
            <Pressable
              onPress={() => setSheet('cat')}
              accessibilityRole="button"
              accessibilityLabel={cat ? `Category: ${cat}. Change` : 'Choose a category'}
              hitSlop={4}
              style={[s.chip, !!cat && { backgroundColor: look.main }]}
            >
              <T w="semi" size={14} numberOfLines={1} color={cat ? look.onMain : look.ink}>
                {cat || 'Category'}
              </T>
            </Pressable>
            <View style={{ flex: 1 }}>
              <Chips value={way} options={WAYS} onChange={setWay} />
            </View>
          </View>
          <View style={s.total} accessibilityLiveRegion="polite">
            <Sub>
              {shown.length === 1 ? '1 entry' : `${shown.length} entries`}
              {total.other ? ` · ${total.other}` : ''}
            </Sub>
            <T w="semi" size={14}>
              Paid {rupees(total.paid)}
            </T>
          </View>
          <SectionList
            sections={months}
            keyExtractor={(e) => e.id}
            stickySectionHeadersEnabled={false}
            initialNumToRender={14}
            maxToRenderPerBatch={14}
            windowSize={9}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 130 }}
            renderSectionHeader={({ section: d }) => (
              <View style={s.month}>
                <T w="semi" size={16} accessibilityRole="header">
                  {monthLong(d.month)}
                </T>
                <Sub style={{ flexShrink: 1, textAlign: 'right' }}>
                  {[d.paid > 0 && rupees(d.paid), d.other].filter(Boolean).join(' · ')}
                </Sub>
              </View>
            )}
            renderItem={({ item, index: n, section }) => {
              const last = n === section.data.length - 1;
              return (
                <View style={[s.item, n === 0 && s.first, last && s.last]}>
                  <EntryRow
                    entry={item}
                    when={dateShort(item.date)}
                    person={names.get(item.personId ?? '')}
                    onOpen={open}
                    last={last}
                  />
                </View>
              );
            }}
            ListEmptyComponent={
              <Empty
                icon="other"
                title="Nothing found"
                text="Try a shorter word, or show all entries again."
                action="Show all"
                onAction={clear}
              />
            }
          />
        </>
      )}
      <CategorySheet
        open={sheet === 'cat'}
        onClose={() => setSheet('')}
        value={cat}
        names={cats}
        onPick={setChosen}
        onClear={() => setChosen('')}
      />
      <PersonSheet
        open={sheet === 'who'}
        onClose={() => setSheet('')}
        value={who}
        onPick={setWhose}
        title="Whose entries?"
        newKind="work"
        allowNone
        filter
      />
    </View>
  );
}
const useStyles = makeStyles((look) => ({
  bar: { minHeight: 44, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' },
  export: {
    height: 38,
    borderRadius: look.round(19),
    paddingHorizontal: 18,
    backgroundColor: look.main,
    justifyContent: 'center',
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 4,
    paddingLeft: 14,
    paddingRight: 4,
    height: 52,
    borderRadius: look.round(18),
    backgroundColor: look.card,
  },
  input: { flex: 1, height: 52, fontFamily: look.font.medium, fontSize: 16, color: look.ink, paddingVertical: 0 },
  filters: { flexDirection: 'row', gap: 8, paddingLeft: 16, marginTop: 12 },
  chip: {
    height: 40,
    maxWidth: 124,
    borderRadius: look.round(20),
    paddingHorizontal: 16,
    backgroundColor: look.card,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: look.edge,
  },
  total: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 2,
  },
  month: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    paddingTop: 14,
    paddingBottom: 8,
    paddingHorizontal: 2,
  },
  item: { backgroundColor: look.card, paddingHorizontal: 14 },
  first: { borderTopLeftRadius: look.cardCorner, borderTopRightRadius: look.cardCorner, paddingTop: 2 },
  last: { borderBottomLeftRadius: look.cardCorner, borderBottomRightRadius: look.cardCorner, paddingBottom: 2 },
}));
