import React, { useState } from 'react';
import { Alert, Linking, Pressable, View } from 'react-native';
import { dateLong, rupees } from '../data/format';
import { ledger } from '../data/ledger';
import { deletePerson, useData } from '../data/store';
import type { EntryKind } from '../data/types';
import { Pic } from '../icons/Icon';
import { categoryIcon } from '../icons/names';
import { Bar, Btn, Card, Empty, Head, Hero, HeroScroll, IconBtn, Page, Row, Sub, T } from '../ui/kit';
import type { Props } from '../ui/nav';
import { C } from '../ui/theme';
import { Quick, showError } from './parts/people/bits';
import { describePerson } from './parts/people/people';
import { paidFor } from './parts/people/statement';

const FIRST = 40;
export function Person({ navigation, route }: Props<'Person'>) {
  const d = useData(); const p = d.people.find((x) => x.id === route.params.id); const [all, setAll] = useState(false); const [busy, setBusy] = useState(false);
  if (!p) return <Page title="Person" onBack={navigation.goBack}><Empty icon="people" title="Not found" text="This person was deleted. Go back to see the others." /></Page>;
  const l = ledger(d, p); const mine = d.entries.filter((e) => e.personId === p.id); const about = describePerson(p, d.entries);
  const kinds = paidFor(mine);
  const add = (kind: EntryKind) => navigation.navigate('AddEntry', { personId: p.id, kind });
  const call = () => Linking.openURL(`tel:${p.phone.replace(/[^\d+]/g, '')}`).catch(() => Alert.alert('Could not open the phone', `Call ${p.phone} from your phone app.`));
  const remove = () => {
    if (mine.length) return Alert.alert(`${p.name} cannot be deleted`, `${mine.length} ${mine.length === 1 ? 'entry is' : 'entries are'} saved under this name, so deleting would break your totals. Change the person on those entries, or delete them first.`);
    Alert.alert(`Delete ${p.name}?`, 'This cannot be undone.', [{ text: 'Keep', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: async () => {
      setBusy(true);
      try { if (await deletePerson(p.id)) navigation.goBack(); else { setBusy(false); Alert.alert('Not deleted', 'An entry uses this name now. Change that entry first.'); } } catch (e) { setBusy(false); showError('Could not delete', e); }
    } }]);
  };
  const list = all ? mine : mine.slice(0, FIRST);
  return <HeroScroll bottom={48}>
    <Hero>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: -10 }}><IconBtn name="back" label="Back" color="#fff" onPress={navigation.goBack} /><View style={{ flex: 1 }}><T w="bold" size={20} color="#fff" numberOfLines={1}>{p.name}</T><Sub color={C.onNavy} numberOfLines={1}>{about.text}</Sub></View>
        {!!p.phone && <IconBtn name="call" label={`Call ${p.name}`} color="#fff" onPress={call} />}</View>
      <Sub color={C.onNavy} style={{ marginTop: 12 }}>{l.due > 0 ? 'Still to pay' : 'Paid so far'}</Sub><T w="bold" size={36} color="#fff" numberOfLines={1} adjustsFontSizeToFit>{rupees(l.due > 0 ? l.due : l.paid)}</T>
      {l.billed > 0 && <View style={{ marginTop: 10, gap: 6 }}>{!!p.deal && p.deal.agreed > 0 && <Bar dark value={l.paid} of={l.billed} />}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Sub color={C.onNavy}>{l.against === l.paid ? `Paid ${rupees(l.paid)}` : `Paid after the bill ${rupees(l.against)}`}</Sub><Sub color={C.onNavy}>{p.deal && p.deal.agreed > 0 ? (l.billed === p.deal.agreed ? `Agreed ${rupees(p.deal.agreed)}` : `Agreed and billed ${rupees(l.billed)}`) : `Billed ${rupees(l.billed)}`}</Sub></View></View>}
    </Hero>
    <View style={{ marginTop: -34, paddingHorizontal: 16, gap: 14 }}>
      <Quick items={[{ icon: 'wallet', label: 'Pay', onPress: () => add('payment') }, { icon: 'bill', label: 'Add bill', onPress: () => add('bill') }, ...(p.kind === 'material' ? [{ icon: 'truck' as const, label: 'Return', onPress: () => add('return') }] : [])]} />
      <Pressable onPress={() => navigation.navigate('Statement', { personId: p.id })} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 22, backgroundColor: C.blue, opacity: pressed ? 0.8 : 1 })}>
        <Pic name="invite" size={46} /><View style={{ flex: 1 }}><T w="bold" size={17} color="#fff">Send statement</T><T size={13} color="#E5EEFF">Every payment, day by day, as a picture or PDF</T></View></Pressable>
      {kinds.length > 1 && <><Head title="What the money was for" right="Tap to see each" /><Card pad={0} style={{ paddingHorizontal: 14 }}>{kinds.map((c, i) => <Row key={c.name} icon={categoryIcon(c.name)} title={c.name} sub={`${c.count} ${c.count === 1 ? 'payment' : 'payments'}`} value={rupees(c.paid)} last={i === kinds.length - 1} onPress={() => navigation.navigate('Statement', { personId: p.id, only: [c.name] })} />)}</Card></>}
      <Head title="History" right={`${mine.length} ${mine.length === 1 ? 'entry' : 'entries'}`} />
      {mine.length ? <Card pad={0} style={{ paddingHorizontal: 14 }}>{list.map((e, i) => <Row key={e.id} icon={categoryIcon(e.category)} title={e.description || e.category || 'Payment'} sub={[dateLong(e.date), e.description && e.category !== e.description ? e.category : '', e.method, e.photos.length ? `${e.photos.length} ${e.photos.length === 1 ? 'photo' : 'photos'}` : ''].filter(Boolean).join(' · ')}
        value={rupees(e.kind === 'return' ? -e.amount : e.amount)} tag={e.kind === 'bill' ? { tone: 'warn', text: 'Bill' } : e.kind === 'return' ? { tone: 'ok', text: 'Return' } : undefined} last={i === list.length - 1} onPress={() => navigation.navigate('Entry', { id: e.id })} />)}</Card>
        : <Card><Sub>Nothing yet. Tap Pay or Add bill to start.</Sub></Card>}
      {list.length < mine.length && <Btn kind="soft" title={`Show all ${mine.length}`} onPress={() => setAll(true)} />}
      <View style={{ flexDirection: 'row', gap: 12, marginTop: 6 }}><Btn kind="danger" title="Delete" busy={busy} onPress={remove} style={{ flex: 1 }} /><Btn kind="soft" title="Edit" onPress={() => navigation.navigate('EditPerson', { id: p.id })} style={{ flex: 1 }} /></View>
    </View></HeroScroll>;
}
