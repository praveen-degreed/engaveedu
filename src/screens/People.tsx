import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { View } from 'react-native';
import { rupees } from '../data/format';
import { ledger } from '../data/ledger';
import { useData } from '../data/store';
import type { PersonKind } from '../data/types';
import { Card, Chips, Empty, Field, Head, Page, Row, Sub, T } from '../ui/kit';
import type { Nav } from '../ui/nav';
import { C } from '../ui/theme';
import { KINDS, describePerson } from './parts/people/people';

export function People() {
  const nav = useNavigation<Nav>(); const d = useData();
  const [kind, setKind] = useState<'all' | PersonKind>('all'); const [find, setFind] = useState('');
  const everyone = d.people.map((p) => ({ p, l: ledger(d, p), about: describePerson(p, d.entries) }));
  const searchable = d.people.length > 12; const q = searchable ? find.trim().toLowerCase() : '';
  const shown = everyone.filter((x) => (kind === 'all' || x.p.kind === kind) && (!q || x.p.name.toLowerCase().includes(q) || x.about.text.toLowerCase().includes(q)))
    .sort((a, b) => b.l.paid - a.l.paid || a.p.name.localeCompare(b.p.name));
  const total = (k: 'paid' | 'due') => shown.reduce((a, x) => a + x.l[k], 0);
  const add = () => nav.navigate('EditPerson');
  if (!d.people.length) return <Page title="People" tab action="+ Add" onAction={add}><Empty icon="people" title="No people yet" text="Add the people you pay: contractor, electrician, painter, tile layer, shops and others." action="Add a person" onAction={add} /></Page>;
  return <Page title="People" tab action="+ Add" onAction={add}>
    <Card style={{ backgroundColor: C.navy, flexDirection: 'row', gap: 12 }}>
      <View style={{ flex: 1 }}><Sub color={C.onNavy}>Paid</Sub><T w="bold" size={19} color="#fff">{rupees(total('paid'))}</T></View>
      <View style={{ flex: 1 }}><Sub color={C.onNavy}>Still to pay</Sub><T w="bold" size={19} color="#fff">{rupees(total('due'))}</T></View></Card>
    <Chips value={kind} onChange={setKind} options={[{ value: 'all', label: 'All' }, { value: 'work', label: 'Work' }, { value: 'material', label: 'Material' }, { value: 'service', label: 'Services' }]} />
    {searchable && <Field value={find} onChangeText={setFind} placeholder="Search name or work" accessibilityLabel="Search people" autoCorrect={false} />}
    {KINDS.map((g) => { const list = shown.filter((x) => x.p.kind === g.value); return list.length > 0 && <React.Fragment key={g.value}><Head title={g.group} right="paid" />
      <Card pad={0} style={{ paddingHorizontal: 14 }}>{list.map((x, i) => <Row key={x.p.id} icon={x.about.icon} title={x.p.name} sub={x.about.text} value={rupees(x.l.paid)} tag={x.l.due > 0 ? { tone: 'warn', text: `${rupees(x.l.due)} to pay` } : undefined} last={i === list.length - 1} onPress={() => nav.navigate('Person', { id: x.p.id })} />)}</Card></React.Fragment>; })}
    {!shown.length && <Empty icon="people" title="Nobody found" text={q ? 'Try another name, or choose All above.' : 'Nobody of this kind yet. Tap Add to add one.'} />}
  </Page>;
}
