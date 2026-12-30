import React, { useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { addPerson, useData } from '../../data/store';
import type { PersonKind } from '../../data/types';
import { Btn, Card, Chips, Field, KeyboardSpace, Row, saveFailed, Sheet, Sub, T } from '../../ui';
import { cleanName, sameName } from '../../data/input';
import { personIcon, personSub } from '../../data/people';

const KINDS: { value: PersonKind; label: string }[] = [
  { value: 'work', label: 'For work' },
  { value: 'material', label: 'For material' },
  { value: 'service', label: 'One time or service' },
];
interface Props {
  onClose: () => void;
  value: string | null;
  onPick: (id: string | null) => void;
  /** how a new person is paid, until changed */
  newKind: PersonKind;
  allowNone?: boolean;
  /** a name to add with one tap, such as the one in a payment picture */
  suggest?: string;
  /** only for choosing whose entries to show: no new names */
  filter?: boolean;
}
/** Choose a person, or add a new one by typing the name. */
export function PersonSheet({ open, title, ...p }: Props & { open: boolean; title: string }) {
  return (
    <Sheet open={open} onClose={p.onClose} title={title}>
      <PersonList {...p} />
    </Sheet>
  );
}

function PersonList({ onClose, value, onPick, newKind, allowNone, filter, suggest = '' }: Props) {
  const d = useData();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<PersonKind>(newKind);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const name = cleanName(q);
  // People used most recently come first; entries are already newest first.
  const people = useMemo(() => {
    const rank = new Map<string, number>();
    d.entries.forEach((e, i) => {
      if (e.personId && !rank.has(e.personId)) rank.set(e.personId, i);
    });
    return [...d.people].sort(
      (a, b) => (rank.get(a.id) ?? 1e9) - (rank.get(b.id) ?? 1e9) || a.name.localeCompare(b.name),
    );
  }, [d.people, d.entries]);
  const shown = people.filter((p) => p.name.toLowerCase().includes(name.toLowerCase()));
  const newName = name || suggest;
  const canAdd = !filter && !!newName && !d.people.some((p) => sameName(p.name, newName));
  const pick = (id: string | null) => {
    onPick(id);
    onClose();
  };
  const add = async () => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      pick((await addPerson({ name: newName, kind, trade: '', phone: '', deal: null })).id);
    } catch {
      saveFailed('This person was not added. Check that your phone has free space, then try again.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return (
    <>
      <Field
        accessibilityLabel={filter ? 'Search a name' : 'Search or type a new name'}
        placeholder={filter ? 'Search a name' : 'Search or type a new name'}
        value={q}
        onChangeText={setQ}
        autoCorrect={false}
        autoCapitalize="words"
      />
      {canAdd && (
        <Card style={{ gap: 12 }}>
          <View>
            <T w="semi">Add {newName} as a new person</T>
            <Sub>How do you pay them? You can change this later.</Sub>
          </View>
          <Chips value={kind} options={KINDS} onChange={setKind} />
          <Btn title="Add this person" onPress={add} busy={busy} />
        </Card>
      )}
      {!name && allowNone && value !== null && (
        <Card pad={4} style={{ paddingHorizontal: 14 }}>
          <Row
            title={filter ? 'Everyone' : 'Leave empty'}
            sub={filter ? 'Show all people' : 'Do not name anyone'}
            onPress={() => pick(null)}
            last
          />
        </Card>
      )}
      {shown.length > 0 && (
        <Card pad={4} style={{ paddingHorizontal: 14 }}>
          {shown.map((p, i) => (
            <Row
              key={p.id}
              icon={personIcon(p)}
              title={p.name}
              sub={personSub(p)}
              tag={p.id === value ? { tone: 'ok', text: 'Chosen' } : undefined}
              onPress={() => pick(p.id)}
              last={i === shown.length - 1}
            />
          ))}
        </Card>
      )}
      {filter && !!name && !shown.length && <Sub>No one with this name.</Sub>}
      {!d.people.length && !newName && <Sub>No people yet. Type a name above to add the first one.</Sub>}
      <KeyboardSpace />
    </>
  );
}
