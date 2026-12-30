import { usePreventRemove } from '@react-navigation/native';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { CategorySheet } from '../../components/money/CategorySheet';
import { Keypad } from '../../components/money/Keypad';
import { PhotoStrip } from '../../components/money/PhotoStrip';
import { PersonSheet } from '../../components/people/PersonSheet';
import { showAmount, typeDigit, type Digit } from '../../data/amount';
import { dayLabel } from '../../data/days';
import { rupees, today } from '../../data/format';
import { KIND_LABEL } from '../../data/ledger';
import { overpayOf } from '../../data/overpay';
import { addEntry, getData, updateEntry, useData } from '../../data/store';
import { METHODS, type Entry, type EntryKind } from '../../data/types';
import { Line } from '../../icons/Icon';
import {
  Btn,
  DateSheet,
  Empty,
  Field,
  KeyboardSpace,
  Notice,
  Page,
  saveFailed,
  say,
  Segments,
  Sheet,
  Sub,
  T,
} from '../../ui';
import type { Props } from '../../ui/nav';
import { makeStyles, useLook } from '../../ui/look';
import { Chip } from './Chip';
import {
  changeForm,
  changeQuantity,
  firstForm,
  payTiles,
  quickCategories,
  readForm,
  type Form,
  type PayTile,
} from './form';
import { useEntryPhotos } from './useEntryPhotos';
import { WhatSheet } from './WhatSheet';
import { WhoRow } from './WhoRow';

const KINDS: { value: EntryKind; label: string }[] = [
  { value: 'payment', label: 'I paid' },
  { value: 'bill', label: 'I got a bill' },
  { value: 'return', label: 'Return' },
];
const ASK: Record<EntryKind, { amount: string; who: string; saved: string }> = {
  payment: { amount: 'How much did you pay?', who: 'Who did you pay?', saved: ' to ' },
  bill: { amount: 'How much do you owe now?', who: 'Who gave the bill?', saved: ' bill from ' },
  return: { amount: 'How much was sent back?', who: 'Who took it back?', saved: ' return to ' },
};

export function AddEntry(props: Props<'AddEntry'>) {
  const p = props.route.params ?? {};
  const id = p.id ?? p.copyOf;
  // Looked up once: the form must not change or vanish under the person's fingers.
  const [from] = useState(() => (id ? getData().entries.find((e) => e.id === id) : undefined));
  if (id && !from)
    return (
      <Page title="Entry" onBack={props.navigation.goBack}>
        <Empty
          icon="bill"
          title="This entry is gone"
          text="It was deleted. You can add it again as a new entry."
          action="Go back"
          onAction={props.navigation.goBack}
        />
      </Page>
    );
  return <EntryForm {...props} from={from} />;
}

function EntryForm({ navigation, route, from }: Props<'AddEntry'> & { from?: Entry }) {
  const look = useLook();
  const s = useStyles();
  const p = route.params ?? {};
  const editId = p.id;
  const d = useData();
  const [first] = useState(() => firstForm(getData(), from, !editId, p));
  const [f, setF] = useState(first);
  const [picked, setPicked] = useState(!!from || (!!p.settle && !!first.category));
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [sheet, setSheet] = useState<'person' | 'date' | 'category' | 'what' | 'note' | null>(null);
  /** An amount that was filled in is typed over by the first number. */
  const [filled, setFilled] = useState(!!first.amount);
  const saving = useRef(false);
  const photos = useEntryPhotos(first.photos, (name) => setF((o) => ({ ...o, photos: [...o.photos, name] })));

  const read = readForm(d, f);
  const { amount, category, errors, person, stage, what } = read;
  const problem = tried ? read.problem : undefined;
  const over = f.kind === 'payment' ? overpayOf(d, { ...f, amount, category, entryId: editId }) : null;
  const dirty = JSON.stringify(f) !== JSON.stringify(first);
  const quick = quickCategories(d, category);
  const tiles = useMemo(() => payTiles(d, f.kind, f.personId), [d, f.kind, f.personId]);

  usePreventRemove((dirty || busy) && !done, ({ data }) => {
    if (saving.current) return;
    Alert.alert('Leave without saving?', 'What you typed here will be lost.', [
      { text: 'Stay', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: () => navigation.dispatch(data.action) },
    ]);
  });
  useEffect(() => {
    if (done) navigation.goBack();
  }, [done, navigation]);

  const close = () => setSheet(null);
  const change = (ch: Partial<Form>) => setF((old) => changeForm(d, old, ch, picked));
  const pickCategory = (name: string) => {
    setPicked(true);
    setF((o) => ({ ...o, category: name }));
  };
  const press = (k: Digit) => {
    setF((o) => ({ ...o, amount: typeDigit(o.amount, k, filled) }));
    setFilled(false);
  };
  const isOn = (x: PayTile) => (x.personId ? x.personId === f.personId : !f.personId && x.category === category);
  const pickTile = (x: PayTile) => {
    if (x.personId) change({ personId: isOn(x) ? null : x.personId });
    else {
      setPicked(!isOn(x));
      setF((o) => ({ ...o, personId: null, category: isOn(x) ? '' : x.category }));
    }
  };
  const askPhoto = () => {
    if (!saving.current) photos.ask(f.kind === 'payment' ? 'Add a photo' : 'Add the bill photo');
  };
  const save = async () => {
    if (saving.current || photos.isTaking() || done) return;
    setTried(true);
    if (!read.entry) return;
    if (editId && !dirty) {
      setDone(true);
      return;
    }
    saving.current = true;
    setBusy(true);
    try {
      if (editId) await updateEntry(editId, read.entry);
      else await addEntry(read.entry);
      say(editId ? 'Changes saved' : `${KIND_LABEL[f.kind]} saved`);
      setDone(true);
    } catch {
      setBusy(false);
      saveFailed('Your entry is still here. Check that your phone has free space, then press Save again.');
    } finally {
      saving.current = false;
    }
  };

  const title = editId ? 'Change entry' : p.copyOf ? 'Pay again' : p.settle ? 'Mark as paid' : 'Add';
  const button = editId
    ? 'Save changes'
    : !amount
      ? 'Save'
      : `Save ${rupees(amount)}${person ? ASK[f.kind].saved + person.name : ''}`;
  return (
    <Page
      title={title}
      close
      onBack={navigation.goBack}
      footer={
        <View style={{ flex: 1, gap: 8 }}>
          <Keypad onDigit={press} onClear={() => setF((o) => ({ ...o, amount: '' }))} />
          {!!problem && (
            <T size={14} color={look.bad} accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>
              {problem}
            </T>
          )}
          <Btn title={button} onPress={save} busy={busy || photos.busy} />
        </View>
      }
    >
      {!p.settle && <Segments value={f.kind} options={KINDS} onChange={(kind) => change({ kind })} />}
      <View style={{ alignItems: 'center', marginVertical: -4 }}>
        <Sub>{ASK[f.kind].amount}</Sub>
        <T
          w="bold"
          size={42}
          color={f.amount ? look.ink : look.edge}
          numberOfLines={1}
          adjustsFontSizeToFit
          accessibilityLabel={`Amount ${showAmount(f.amount)}`}
          accessibilityLiveRegion="polite"
        >
          {showAmount(f.amount)}
        </T>
      </View>
      <WhoRow
        tiles={tiles}
        isOn={isOn}
        onTile={pickTile}
        categories={f.kind === 'payment' ? quick : []}
        category={category}
        onCategory={pickCategory}
        onMore={() => setSheet('person')}
      />
      <Pressable
        onPress={() => setSheet('what')}
        accessibilityRole="button"
        accessibilityLabel={`For ${[what, category, stage?.name].filter(Boolean).join(', ') || 'nothing chosen yet'}. Change`}
        style={({ pressed }) => [
          s.what,
          tried && !!(errors.category || errors.qty) && { borderColor: look.bad },
          pressed && { opacity: 0.6 },
        ]}
      >
        <Sub>For</Sub>
        <View style={{ flex: 1 }}>
          <T w="semi" size={14} numberOfLines={1}>
            {what || category || 'Choose what it was for'}
          </T>
          {(!!what || !!stage) && (
            <Sub size={12} numberOfLines={1}>
              {[what && what !== category && category, stage?.name].filter(Boolean).join(' · ')}
            </Sub>
          )}
        </View>
        <Line name="right" size={18} color={look.sub} />
      </Pressable>
      {f.kind === 'payment' && (
        <View style={s.chips}>
          {METHODS.map((m) => (
            <Chip key={m} label={m} on={f.method === m} onPress={() => change({ method: f.method === m ? '' : m })} />
          ))}
        </View>
      )}
      <View style={s.chips}>
        <Chip label={dayLabel(f.date)} on={f.date !== today()} onPress={() => setSheet('date')} />
        <Chip icon="camera" label={f.photos.length ? 'Add photo' : 'Photo'} onPress={askPhoto} />
        <Chip icon="bill" label={f.note.trim() ? 'Note added' : 'Note'} onPress={() => setSheet('note')} />
      </View>
      {over && (
        <Notice
          icon="bill"
          title={over.title}
          text={`${over.text} You can still save it.`}
          action={over.now > 0 && !editId ? `Not paid yet? Change it to ${rupees(over.now)}` : undefined}
          onAction={() => {
            setF((o) => ({ ...o, amount: String(over.now) }));
            setFilled(true);
          }}
        />
      )}
      <PhotoStrip
        photos={f.photos}
        onRemove={(n) => setF((o) => ({ ...o, photos: o.photos.filter((x) => x !== n) }))}
      />

      <PersonSheet
        open={sheet === 'person'}
        onClose={close}
        value={f.personId}
        onPick={(personId) => change({ personId })}
        title={ASK[f.kind].who}
        newKind={f.kind === 'payment' ? 'work' : 'material'}
        allowNone={f.kind === 'payment'}
      />
      {/* An entry records something that already happened, so later days are off. */}
      <DateSheet
        open={sheet === 'date'}
        onClose={close}
        value={f.date}
        onPick={(date) => change({ date })}
        latest={today()}
      />
      <WhatSheet
        open={sheet === 'what'}
        onClose={() => setSheet((x) => (x === 'what' ? null : x))}
        d={d}
        first={first}
        form={f}
        read={read}
        onChange={change}
        onQuantity={(ch) => setF((o) => changeQuantity(o, ch))}
        quick={quick}
        guessed={!picked}
        onCategory={pickCategory}
        onAllCategories={() => setSheet('category')}
      />
      <CategorySheet
        open={sheet === 'category'}
        onClose={() => setSheet((x) => (x === 'category' ? 'what' : x))}
        value={category}
        names={d.categories.map((c) => c.name)}
        onPick={pickCategory}
        onManage={() => {
          setSheet(null);
          navigation.navigate('Categories');
        }}
      />
      <Sheet open={sheet === 'note'} onClose={close} title="Note">
        <Field
          accessibilityLabel="Note"
          value={f.note}
          onChangeText={(note) => change({ note })}
          placeholder="Only you see this"
          multiline
          maxLength={Math.max(2000, first.note.length)}
        />
        <Btn title="Done" onPress={close} />
        <KeyboardSpace />
      </Sheet>
    </Page>
  );
}

const useStyles = makeStyles((look) => ({
  what: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 54,
    borderRadius: look.round(18),
    backgroundColor: look.card,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  chips: { flexDirection: 'row', gap: 8, marginVertical: -3 },
}));
