import { useNavigation } from '@react-navigation/native';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { rupees } from '../data/format';
import { ledger } from '../data/ledger';
import { useData } from '../data/store';
import { Card, Empty, Field, Head, Page, Row } from '../ui/kit';
import type { Nav } from '../ui/nav';
import { KINDS, describePerson } from './parts/people/people';

export function People() {
  const nav = useNavigation<Nav>();
  const d = useData();
  const [find, setFind] = useState('');
  const everyone = useMemo(
    () =>
      d.people
        .map((p) => ({ p, l: ledger(d, p), about: describePerson(p, d.entries) }))
        .sort((a, b) => b.l.paid - a.l.paid || a.p.name.localeCompare(b.p.name)),
    [d],
  );
  const searchable = d.people.length > 6;
  const q = searchable ? find.trim().toLowerCase() : '';
  const shown = everyone.filter(
    (x) => !q || x.p.name.toLowerCase().includes(q) || x.about.text.toLowerCase().includes(q),
  );
  const owed = shown.filter((x) => x.l.due > 0).sort((a, b) => b.l.due - a.l.due);
  const add = () => nav.navigate('EditPerson');
  if (!d.people.length)
    return (
      <Page title="People" tab action="+ Add" onAction={add}>
        <Empty
          icon="people"
          title="No people yet"
          text="Add the people you pay: contractor, electrician, painter, tile layer, shops and others."
          action="Add a person"
          onAction={add}
        />
      </Page>
    );
  const open = (id: string) => () => nav.navigate('Person', { id });
  return (
    <Page title="People" tab action="+ Add" onAction={add}>
      {searchable && (
        <Field
          value={find}
          onChangeText={setFind}
          placeholder="Search name or work"
          accessibilityLabel="Search people"
          autoCorrect={false}
        />
      )}
      {owed.length > 0 && (
        <>
          <Head title="To pay" right={rupees(owed.reduce((a, x) => a + x.l.due, 0))} />
          <View style={s.due}>
            {owed.map((x, i) => (
              <Row
                key={x.p.id}
                icon={x.about.icon}
                title={x.p.name}
                sub={x.l.paid > 0 ? `${x.about.text} · paid ${rupees(x.l.paid)}` : x.about.text}
                value={rupees(x.l.due)}
                tag={{ tone: 'warn', text: 'To pay' }}
                last={i === owed.length - 1}
                onPress={open(x.p.id)}
              />
            ))}
          </View>
        </>
      )}
      {KINDS.map((g) => {
        const list = shown.filter((x) => x.p.kind === g.value && x.l.due <= 0);
        return (
          list.length > 0 && (
            <React.Fragment key={g.value}>
              <Head title={g.group} right="paid" />
              <Card pad={0} style={{ paddingHorizontal: 14 }}>
                {list.map((x, i) => (
                  <Row
                    key={x.p.id}
                    icon={x.about.icon}
                    title={x.p.name}
                    sub={x.about.text}
                    value={rupees(x.l.paid)}
                    last={i === list.length - 1}
                    onPress={open(x.p.id)}
                  />
                ))}
              </Card>
            </React.Fragment>
          )
        );
      })}
      {!shown.length && <Empty icon="people" title="Nobody found" text="Try another name, or a shorter word." />}
    </Page>
  );
}
const s = StyleSheet.create({
  due: { backgroundColor: '#fff', borderRadius: 22, borderWidth: 2, borderColor: '#FFD98A', paddingHorizontal: 14 },
});
