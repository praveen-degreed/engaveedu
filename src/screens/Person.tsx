import React, { useMemo, useState } from 'react';
import { Alert, FlatList, Image, Linking, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { rupees } from '../data/format';
import { progressOf } from '../data/agreement';
import { agreementPhotos } from '../data/allPhotos';
import { ledger } from '../data/ledger';
import { dropUnusedPhotos, photoUri } from '../data/photos';
import { deletePerson, useData } from '../data/store';
import type { Entry, EntryKind } from '../data/types';
import { Line } from '../icons/Icon';
import { Avatar, Bar, Block, Btn, Chips, Empty, IconBtn, Menu, Page, Row, showError, Sub, T } from '../ui';
import type { Props } from '../ui/nav';
import { makeStyles, useLook } from '../ui/look';
import { dayLabel } from '../data/days';
import { describePerson } from '../data/people';
import { categoryOf, paidFor } from '../reports/statement';

/** What was given is on the right, what they asked for is on the left, like a chat. */
const Bubble = React.memo(function Bubble({
  e,
  showCategory,
  onOpen,
}: {
  e: Entry;
  showCategory: boolean;
  onOpen: (id: string) => void;
}) {
  const look = useLook();
  const s = useStyles();
  const bill = e.kind === 'bill';
  const what = e.description || e.category || 'Payment';
  const state = bill ? 'Bill' : e.kind === 'return' ? 'Returned' : e.method ? `Paid by ${e.method}` : 'Paid';
  const color = bill ? look.warn : look.ok;
  return (
    <Pressable
      onPress={() => onOpen(e.id)}
      accessibilityRole="button"
      accessibilityLabel={`${what}, ${rupees(e.amount)}, ${state}`}
      style={({ pressed }) => [s.bubble, bill ? s.theirs : s.mine, pressed && { opacity: 0.7 }]}
    >
      <Sub numberOfLines={2}>{what}</Sub>
      <T w="semi" size={22}>
        {rupees(e.amount)}
      </T>
      <View style={s.state}>
        <Line name={bill ? 'list' : 'tick'} size={15} color={color} />
        <T size={13} color={color} style={{ flexShrink: 1 }}>
          {state}
          {showCategory && e.category && e.category !== what ? ` · ${e.category}` : ''}
        </T>
      </View>
      {!!e.note && (
        <T size={13} style={{ marginTop: 4 }} numberOfLines={3}>
          {e.note}
        </T>
      )}
      {e.photos.length > 0 && (
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
          {e.photos.slice(0, 3).map((p) => (
            <Image key={p} source={{ uri: photoUri(p) }} style={s.thumb} resizeMethod="resize" />
          ))}
        </View>
      )}
    </Pressable>
  );
});

type Item = { id: string; day?: string; entry?: Entry };
export function Person({ navigation, route }: Props<'Person'>) {
  const look = useLook();
  const s = useStyles();
  const i = useSafeAreaInsets();
  const d = useData();
  const p = d.people.find((x) => x.id === route.params.id);
  const [cat, setCat] = useState('');
  const [menu, setMenu] = useState(false);
  const [busy, setBusy] = useState(false);
  const mine = useMemo(() => d.entries.filter((e) => e.personId === route.params.id), [d.entries, route.params.id]);
  const kinds = useMemo(() => paidFor(mine), [mine]);
  const only = kinds.some((k) => k.name === cat) ? cat : '';
  // The list is drawn from the bottom, so the newest comes first here and each day's name after its entries.
  const items = useMemo(() => {
    const out: Item[] = [];
    const list = only ? mine.filter((e) => categoryOf(e) === only) : mine;
    list.forEach((e, n) => {
      out.push({ id: e.id, entry: e });
      if (list[n + 1]?.date !== e.date) out.push({ id: `day ${e.date}`, day: e.date });
    });
    return out;
  }, [mine, only]);
  const open = React.useCallback((id: string) => navigation.navigate('Entry', { id }), [navigation]);
  if (!p)
    return (
      <Page title="Person" onBack={navigation.goBack}>
        <Empty icon="people" title="Not found" text="This person was deleted. Go back to see the others." />
      </Page>
    );
  const l = ledger(d, p);
  const about = describePerson(p, d.entries);
  const agreed = p.deal?.agreed ?? 0;
  const a = p.agreement;
  const progress = a && progressOf(a);
  const canSettle = l.due > 0 && (!!a || mine.some((e) => e.kind === 'bill'));
  const add = (kind: EntryKind) => navigation.navigate('AddEntry', { personId: p.id, kind });
  const call = () =>
    Linking.openURL(`tel:${p.phone.replace(/[^\d+]/g, '')}`).catch(() =>
      Alert.alert('Could not open the phone', `Call ${p.phone} from your phone app.`),
    );
  const remove = () => {
    if (mine.length)
      return Alert.alert(
        `${p.name} cannot be deleted`,
        `${mine.length} ${mine.length === 1 ? 'entry is' : 'entries are'} saved under this name, so deleting would break your totals. Change the person on those entries, or delete them first.`,
      );
    Alert.alert(`Delete ${p.name}?`, 'This cannot be undone.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            if (await deletePerson(p.id)) {
              dropUnusedPhotos(agreementPhotos(a));
              navigation.goBack();
            } else {
              setBusy(false);
              Alert.alert('Not deleted', 'An entry uses this name now. Change that entry first.');
            }
          } catch (e) {
            setBusy(false);
            showError('Could not delete', e);
          }
        },
      },
    ]);
  };
  const paid = only ? kinds.find((k) => k.name === only)!.paid : l.paid;
  return (
    <View style={{ flex: 1, backgroundColor: look.ground, paddingTop: i.top + 8 }}>
      <View style={s.top}>
        <IconBtn name="back" label="Back" onPress={navigation.goBack} />
        <Avatar name={p.name} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T w="semi" size={18} numberOfLines={1} accessibilityRole="header">
            {p.name}
          </T>
          <Sub numberOfLines={1}>{about.text}</Sub>
        </View>
        {!!p.phone && <IconBtn name="call" label={`Call ${p.name}`} color={look.accent} onPress={call} />}
        <IconBtn name="more" label="More" onPress={() => setMenu(true)} />
      </View>
      <Block on={look.person} style={s.sums}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Sub color={look.person.ink} numberOfLines={1}>
              {only ? `Paid for ${only}` : 'Paid so far'}
            </Sub>
            <T w="bold" size={22} color={look.person.ink} numberOfLines={1} adjustsFontSizeToFit>
              {rupees(paid)}
            </T>
          </View>
          <View style={{ flex: 1 }}>
            <Sub color={look.person.ink}>{a ? 'To pay now' : 'To pay'}</Sub>
            <T w="bold" size={22} color={look.person.ink} numberOfLines={1} adjustsFontSizeToFit>
              {rupees(l.due)}
            </T>
          </View>
        </View>
        {a && (
          <>
            <Bar on={look.person} value={l.against} of={l.billed} />
            <Sub color={look.person.ink}>
              {l.early > 0
                ? `${rupees(l.early)} paid early · ${rupees(l.left)} left in total`
                : `Work finished ${rupees(l.finished)} · ${rupees(l.left)} left in total`}
            </Sub>
          </>
        )}
        {!a && agreed > 0 && (
          <>
            <Bar on={look.person} value={l.against} of={l.billed} />
            <Sub color={look.person.ink}>
              {l.billed === agreed
                ? `Agreed ${rupees(agreed)}`
                : `Agreed ${rupees(agreed)}, with bills ${rupees(l.billed)}`}
            </Sub>
          </>
        )}
      </Block>
      <View style={s.deal}>
        <Row
          icon="sheet"
          title={a ? 'Agreement' : 'Add an agreement'}
          sub={
            progress
              ? `${progress.now ? `${progress.now} · ` : ''}${progress.done} of ${progress.of} finished`
              : 'The price, and when to pay it · optional'
          }
          onPress={() => navigation.navigate(a ? 'Agreement' : 'EditAgreement', { personId: p.id })}
          last
        />
      </View>
      {kinds.length > 1 && (
        <View style={{ paddingLeft: 16, paddingTop: 12 }}>
          <Chips
            value={only}
            onChange={setCat}
            options={[{ value: '', label: 'All' }, ...kinds.map((k) => ({ value: k.name, label: k.name }))]}
          />
        </View>
      )}
      {/* turned over: "end" is the top, so a short history starts under the totals */}
      <FlatList
        data={items}
        inverted
        keyExtractor={(x) => x.id}
        style={{ flex: 1 }}
        contentContainerStyle={s.list}
        initialNumToRender={16}
        windowSize={9}
        renderItem={({ item }) =>
          item.entry ? (
            <Bubble e={item.entry} showCategory={!only && kinds.length > 1} onOpen={open} />
          ) : (
            <Sub size={12} style={s.day}>
              {dayLabel(item.day!)}
            </Sub>
          )
        }
        ListEmptyComponent={
          <View style={s.turn}>
            <Empty icon="wallet" title="Nothing yet" text={`Payments to ${p.name} and bills from them show here.`} />
          </View>
        }
      />
      <View style={[s.foot, { paddingBottom: i.bottom + 14 }]}>
        <Btn
          title="Send statement"
          kind="soft"
          onPress={() => navigation.navigate('Statement', { personId: p.id, ...(only && { only: [only] }) })}
          style={{ flex: 1 }}
        />
        <Btn
          title={!canSettle ? 'Add payment' : a ? `Pay ${rupees(l.due)}` : 'Mark as paid'}
          busy={busy}
          onPress={() =>
            canSettle ? navigation.navigate('AddEntry', { personId: p.id, settle: true }) : add('payment')
          }
          style={{ flex: 1 }}
        />
      </View>
      <Menu
        open={menu}
        onClose={() => setMenu(false)}
        title={p.name}
        items={[
          { icon: 'wallet', title: 'Add a payment', onPress: () => add('payment') },
          { icon: 'bill', title: 'Add a bill', sub: 'Money you owe them', onPress: () => add('bill') },
          { icon: 'truck', title: 'Add a return', sub: 'Material you sent back', onPress: () => add('return') },
          {
            icon: 'people',
            title: 'Edit',
            sub: 'Name, phone and work',
            onPress: () => navigation.navigate('EditPerson', { id: p.id }),
          },
          { icon: 'other', title: 'Delete', onPress: remove },
        ]}
      />
    </View>
  );
}
const useStyles = makeStyles((look) => ({
  top: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingBottom: 10 },
  sums: { marginHorizontal: 16, paddingVertical: 14, gap: 8 },
  deal: {
    marginHorizontal: 16,
    marginTop: 10,
    backgroundColor: look.card,
    borderRadius: look.cardCorner,
    paddingHorizontal: 14,
  },
  list: { flexGrow: 1, justifyContent: 'flex-end', paddingHorizontal: 16, paddingVertical: 10 },
  turn: { transform: [{ scaleY: -1 }] },
  day: { textAlign: 'center', marginTop: 12, marginBottom: 6 },
  bubble: {
    maxWidth: '82%',
    minWidth: 190,
    borderRadius: look.round(22),
    paddingHorizontal: 16,
    paddingVertical: 11,
    marginBottom: 8,
  },
  mine: { alignSelf: 'flex-end', backgroundColor: look.picked, borderBottomRightRadius: look.round(6) },
  theirs: { alignSelf: 'flex-start', backgroundColor: look.card, borderBottomLeftRadius: look.round(6) },
  state: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  thumb: { width: 64, height: 64, borderRadius: look.round(12), backgroundColor: look.soft },
  foot: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingTop: 10 },
}));
