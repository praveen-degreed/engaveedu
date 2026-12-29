import { usePreventRemove } from '@react-navigation/native';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';
import { rupees, today } from '../data/format';
import { groupTotals, ledger } from '../data/ledger';
import { payAgain } from '../data/next';
import { getPhoto } from '../data/photos';
import { guessCategory } from '../data/seed';
import { stageOf, stagesOf } from '../data/stages';
import { addEntry, getData, updateEntry, useData } from '../data/store';
import type { AppData, Entry, EntryKind, Method, NewEntry } from '../data/types';
import { Line, Pic } from '../icons/Icon';
import { categoryIcon, TRADES, type PicName } from '../icons/names';
import { Btn, Card, Chips, Empty, Field, Head, Page, PicChoice, Segments, Sheet, Sub, T } from '../ui/kit';
import type { Props } from '../ui/nav';
import { C } from '../ui/theme';
import { showAmount, typeDigit, type Digit } from './parts/money/amount';
import { CategorySheet } from './parts/money/CategorySheet';
import { DateSheet } from './parts/money/DateSheet';
import { KeyboardSpace } from './parts/money/KeyboardSpace';
import { Keypad } from './parts/money/Keypad';
import { PersonSheet } from './parts/money/PersonSheet';
import { PhotoStrip } from './parts/money/Photos';
import {
  dayLabel,
  dropUnusedPhotos,
  KIND_LABEL,
  parseNumber,
  personIcon,
  round2,
  saveFailed,
  say,
} from './parts/money/util';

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
const METHODS: Method[] = ['GPay', 'Cash', 'Bank'];
const MAX = 1e10;
/** The quantity is kept as one line of the note, so it can be read back when the bill is changed. */
const QTY = /^Quantity: ([\d.]+) ?(.*) x ₹([\d,.]+)$/m;

type Params = NonNullable<Props<'AddEntry'>['route']['params']>;
interface Form {
  kind: EntryKind;
  amount: string;
  description: string;
  category: string;
  personId: string | null;
  date: string;
  method: Method;
  note: string;
  photos: string[];
  qty: string;
  unit: string;
  rate: string;
  stageId: string | null;
}
function firstForm(d: AppData, from: Entry | undefined, copy: boolean, p: Params): Form {
  // New entries belong to what is being built now.
  const wanted = p.stageId ?? d.house.stage;
  const now = stagesOf(d.house).some((x) => x.id === wanted) ? wanted! : null;
  const known = d.people.find((x) => x.id === p.personId);
  const empty: Form = {
    kind: p.kind ?? 'payment',
    amount: '',
    description: '',
    category: '',
    personId: known?.id ?? null,
    date: today(),
    method: '',
    note: '',
    photos: [],
    qty: '',
    unit: '',
    rate: '',
    stageId: now,
  };
  if (!from && known && p.settle) {
    const bill = d.entries.find((e) => e.personId === known.id && e.kind === 'bill'); // entries are newest first
    return {
      ...empty,
      kind: 'payment',
      amount: String(round2(ledger(d, known).due)),
      description: bill?.description ?? '',
      category: bill?.category ?? '',
      stageId: (bill && stageOf(d.house, bill)?.id) ?? now,
    };
  }
  if (!from) return { ...empty, category: known ? usualCategory(d, known.id) : '' };
  const q = QTY.exec(from.note);
  // A copy starts today and without photos: a bill photo belongs to one entry only.
  return {
    kind: from.kind,
    amount: String(round2(from.amount)),
    description: from.description,
    category: from.category,
    personId: from.personId,
    date: copy ? today() : from.date,
    method: from.method,
    photos: copy ? [] : from.photos,
    note: q ? from.note.replace(q[0], '').trim() : from.note,
    qty: q?.[1] ?? '',
    unit: q?.[2] ?? '',
    rate: q?.[3].replace(/,/g, '') ?? '',
    stageId: copy ? now : (stageOf(d.house, from)?.id ?? null),
  };
}
/** A person's trade, else what they were last paid for. '' when neither is known. */
function usualCategory(d: AppData, personId: string | null): string {
  if (!personId) return '';
  const has = (n?: string) => (n && d.categories.some((c) => c.name === n) ? n : '');
  return (
    has(TRADES.find((t) => t.id === d.people.find((p) => p.id === personId)?.trade)?.category) ||
    has(d.entries.find((e) => e.personId === personId)?.category)
  );
}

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
  const p = route.params ?? {};
  const editId = p.id;
  const d = useData();
  const [first] = useState(() => firstForm(getData(), from, !editId, p));
  const [f, setF] = useState(first);
  const [picked, setPicked] = useState(!!from || (!!p.settle && !!first.category));
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [sheet, setSheet] = useState<'person' | 'date' | 'category' | 'what' | 'note' | null>(null);
  /** An amount that was filled in is typed over by the first number. */
  const [filled, setFilled] = useState(!!first.amount);
  const saving = useRef(false);
  const taking = useRef(false);
  const alive = useRef(true);
  const touched = useRef(new Set(first.photos));
  const person = d.people.find((x) => x.id === f.personId);
  const dirty = JSON.stringify(f) !== JSON.stringify(first);
  const close = () => setSheet(null);
  // It can be renamed or deleted from here through "Add or change categories"; then it must be chosen again.
  const category = d.categories.some((c) => c.name === f.category) ? f.category : '';
  const stage = stagesOf(d.house).find((x) => x.id === f.stageId);
  const what = f.description.trim();

  // When the form closes, by saving or by leaving, photo files that no saved entry uses are removed.
  useEffect(() => {
    alive.current = true;
    const files = touched.current;
    return () => {
      alive.current = false;
      dropUnusedPhotos(files);
    };
  }, []);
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

  /** Applies a change and, until the person picks a category, keeps guessing it. */
  const change = (ch: Partial<Form>) =>
    setF((old) => {
      const x = { ...old, ...ch };
      if (!picked && ('description' in ch || 'personId' in ch))
        x.category = guessCategory(x.description, d.categories) || usualCategory(d, x.personId);
      return x;
    });
  const pickCategory = (name: string) => {
    setPicked(true);
    setF((o) => ({ ...o, category: name }));
  };
  const press = (k: Digit) => {
    setF((o) => ({ ...o, amount: typeDigit(o.amount, k, filled) }));
    setFilled(false);
  };

  const amount = parseNumber(f.amount.replace(/\.$/, ''));
  const qty = parseNumber(f.qty, 3);
  const rate = parseNumber(f.rate);
  const hasQty = !!f.qty.trim() || !!f.rate.trim();
  const showQty = hasQty || (f.kind === 'bill' && person?.kind === 'material');
  const product = qty && rate ? round2(qty * rate) : null;
  const changeQty = (ch: Partial<Pick<Form, 'qty' | 'rate'>>) =>
    setF((o) => {
      const x = { ...o, ...ch };
      const a = parseNumber(x.qty, 3);
      const b = parseNumber(x.rate);
      return a && b ? { ...x, amount: String(round2(a * b)) } : x;
    });
  const errors = {
    amount: !amount
      ? 'Type the amount first.'
      : amount > MAX
        ? 'This amount is too big. Check the number of zeros.'
        : undefined,
    person:
      f.kind !== 'payment' && !person
        ? f.kind === 'bill'
          ? 'Choose who gave the bill, so the app knows whom you owe.'
          : 'Choose who took the material back.'
        : undefined,
    category: category ? undefined : 'Choose who or what this was for.',
    qty: hasQty && !(qty && rate) ? 'Under For, fill in both quantity and rate, or clear both.' : undefined,
  };
  const problem = tried ? Object.values(errors).find(Boolean) : undefined;

  const save = async () => {
    if (saving.current || taking.current || done) return;
    setTried(true);
    if (Object.values(errors).some(Boolean) || !amount) return;
    if (editId && !dirty) {
      setDone(true);
      return;
    }
    saving.current = true;
    setBusy(true);
    const line = qty && rate ? `Quantity: ${qty}${f.unit.trim() ? ` ${f.unit.trim()}` : ''} x ${rupees(rate)}` : '';
    // Without a description the category says what it was for, so lists, statements and the Excel never show an empty line.
    const e: NewEntry = {
      kind: f.kind,
      date: f.date,
      description: what || category,
      category,
      amount,
      method: f.kind === 'payment' ? f.method : '',
      personId: person?.id ?? null,
      note: [line, f.note.trim()].filter(Boolean).join('\n'),
      photos: f.photos,
      stageId: stage?.id ?? null,
    };
    try {
      if (editId) await updateEntry(editId, e);
      else await addEntry(e);
      say(editId ? 'Changes saved' : `${KIND_LABEL[f.kind]} saved`);
      setDone(true);
    } catch {
      setBusy(false);
      saveFailed('Your entry is still here. Check that your phone has free space, then press Save again.');
    } finally {
      saving.current = false;
    }
  };
  const takePhoto = async (where: 'camera' | 'gallery') => {
    if (taking.current || saving.current) return;
    taking.current = true;
    setPhotoBusy(true);
    try {
      const r = await getPhoto(where);
      if ('name' in r) {
        touched.current.add(r.name);
        if (alive.current) setF((o) => ({ ...o, photos: [...o.photos, r.name] }));
        else dropUnusedPhotos([r.name]);
      } else if (r.problem === 'denied')
        Alert.alert(
          'The camera is not allowed',
          'Allow the camera for EngaVeedu in phone settings, or pick a photo from the gallery.',
          [
            { text: 'Not now', style: 'cancel' },
            {
              text: 'Open settings',
              onPress: () => {
                Linking.openSettings().catch(() => {});
              },
            },
          ],
        );
    } catch {
      Alert.alert('Could not add the photo', 'Your entry is not affected. Try again, or save without a photo.');
    } finally {
      taking.current = false;
      if (alive.current) setPhotoBusy(false);
    }
  };
  const askPhoto = () =>
    Alert.alert(
      f.kind === 'payment' ? 'Add a photo' : 'Add the bill photo',
      'Take it now, or choose one you already have.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Gallery', onPress: () => void takePhoto('gallery') },
        { text: 'Camera', onPress: () => void takePhoto('camera') },
      ],
      { cancelable: true },
    );

  // Three quick choices: the chosen category first, then the ones used most.
  const quick = useMemo(() => {
    const names = d.categories.map((c) => c.name);
    const base = [...new Set([...groupTotals(d.entries, (e) => e.category).map((x) => x.key), ...names])]
      .filter((n) => names.includes(n))
      .slice(0, 3);
    return !category || base.includes(category) ? base : [category, ...base.slice(0, 2)];
  }, [d.categories, d.entries, category]);
  // The people and things paid most often, one tap away. The chosen person always has a place.
  const tiles = useMemo(() => {
    const ofPerson = (id: string) => {
      const x = d.people.find((y) => y.id === id)!;
      return {
        id,
        label: x.name,
        icon: x.trade ? personIcon(x) : categoryIcon(usualCategory(d, id)),
        personId: id as string | null,
        category: '',
      };
    };
    const recent =
      f.kind === 'payment'
        ? []
        : [
            ...new Set(
              [
                ...d.entries.filter((e) => e.kind !== 'payment'),
                ...d.entries.filter((e) => d.people.some((x) => x.id === e.personId && x.kind === 'material')),
              ].map((e) => e.personId),
            ),
          ].filter((id): id is string => d.people.some((x) => x.id === id));
    const list =
      f.kind === 'payment'
        ? payAgain(d, 3).map((a) =>
            a.personId
              ? ofPerson(a.personId)
              : { id: a.id, label: a.label, icon: categoryIcon(a.label) as PicName, personId: null, category: a.label },
          )
        : recent.slice(0, 3).map(ofPerson);
    return f.personId && d.people.some((x) => x.id === f.personId) && !list.some((x) => x.personId === f.personId)
      ? [ofPerson(f.personId), ...list.slice(0, 2)]
      : list;
  }, [d, f.kind, f.personId]);
  const isOn = (x: { personId: string | null; category: string }) =>
    x.personId ? x.personId === f.personId : !f.personId && x.category === category;
  const pickTile = (x: { personId: string | null; category: string }) => {
    if (x.personId) change({ personId: isOn(x) ? null : x.personId });
    else {
      setPicked(!isOn(x));
      setF((o) => ({ ...o, personId: null, category: isOn(x) ? '' : x.category }));
    }
  };
  const chip = (label: string, on: boolean, onPress: () => void, icon?: PicName) => (
    <Pressable
      key={label}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[s.chip, on && { backgroundColor: C.navy }]}
    >
      {icon && <Pic name={icon} size={22} />}
      <T w="semi" size={14} color={on ? '#fff' : C.ink} numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
  const button = editId
    ? 'Save changes'
    : !amount
      ? 'Save'
      : `Save ${rupees(amount)}${person ? ASK[f.kind].saved + person.name : ''}`;

  return (
    <Page
      title={editId ? 'Change entry' : p.copyOf ? 'Pay again' : p.settle ? 'Mark as paid' : 'Add'}
      close
      onBack={navigation.goBack}
      footer={
        <View style={{ flex: 1, gap: 8 }}>
          <Keypad onDigit={press} onClear={() => setF((o) => ({ ...o, amount: '' }))} />
          {!!problem && (
            <T size={14} color={C.bad} accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>
              {problem}
            </T>
          )}
          <Btn title={button} onPress={save} busy={busy || photoBusy} />
        </View>
      }
    >
      {!p.settle && <Segments value={f.kind} options={KINDS} onChange={(kind) => change({ kind })} />}
      <View style={{ alignItems: 'center', marginVertical: -4 }}>
        <Sub>{ASK[f.kind].amount}</Sub>
        <T
          w="bold"
          size={42}
          color={f.amount ? C.ink : C.edge}
          numberOfLines={1}
          adjustsFontSizeToFit
          accessibilityLabel={`Amount ${showAmount(f.amount)}`}
          accessibilityLiveRegion="polite"
        >
          {showAmount(f.amount)}
        </T>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {tiles.map((x) => (
          <PicChoice key={x.id} flex icon={x.icon} label={x.label} on={isOn(x)} onPress={() => pickTile(x)} />
        ))}
        {!tiles.length &&
          f.kind === 'payment' &&
          quick.map((c) => (
            <PicChoice
              key={c}
              flex
              icon={categoryIcon(c)}
              label={c}
              on={c === category}
              onPress={() => pickCategory(c)}
            />
          ))}
        <PicChoice flex icon="people" label={tiles.length ? 'More' : 'Person'} onPress={() => setSheet('person')} />
      </View>
      <Pressable
        onPress={() => setSheet('what')}
        accessibilityRole="button"
        accessibilityLabel={`For ${[what, category, stage?.name].filter(Boolean).join(', ') || 'nothing chosen yet'}. Change`}
        style={({ pressed }) => [
          s.what,
          tried && !!(errors.category || errors.qty) && { borderColor: C.bad },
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
        <Line name="right" size={18} color={C.sub} />
      </Pressable>
      <View style={s.chips}>
        {f.kind === 'payment' &&
          METHODS.map((m) => chip(m, f.method === m, () => change({ method: f.method === m ? '' : m })))}
        {chip(dayLabel(f.date), f.date !== today(), () => setSheet('date'))}
      </View>
      <View style={s.chips}>
        {chip(f.photos.length ? 'Add photo' : 'Photo', false, askPhoto, 'camera')}
        {chip(f.note.trim() ? 'Note added' : 'Note', false, () => setSheet('note'), 'bill')}
      </View>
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
      <DateSheet open={sheet === 'date'} onClose={close} value={f.date} onPick={(date) => change({ date })} />
      <Sheet
        open={sheet === 'what'}
        onClose={() => setSheet((x) => (x === 'what' ? null : x))}
        title="What was it for?"
      >
        <Field
          label="Description (optional)"
          value={f.description}
          onChangeText={(description) => change({ description })}
          placeholder="Like Cement 50 bags"
          maxLength={Math.max(200, first.description.length)}
        />
        <Head title="Category" right={!picked && category ? 'Picked for you' : undefined} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {quick.map((c) => (
            <PicChoice
              key={c}
              flex
              icon={categoryIcon(c)}
              label={c}
              on={c === category}
              onPress={() => pickCategory(c)}
            />
          ))}
          <PicChoice flex icon="other" label={`All ${d.categories.length}`} onPress={() => setSheet('category')} />
        </View>
        {stagesOf(d.house).length > 0 && (
          <>
            <Head title="Stage of the house" />
            <Chips
              value={stage?.id ?? ''}
              options={[
                ...[...stagesOf(d.house)]
                  .sort((a, b) => Number(b.id === first.stageId) - Number(a.id === first.stageId))
                  .map((x) => ({ value: x.id, label: x.name })),
                { value: '', label: 'No stage' },
              ]}
              onChange={(id) => change({ stageId: id || null })}
            />
          </>
        )}
        {showQty && (
          <Card style={{ gap: 10 }}>
            <Head title="Quantity and rate" right="Optional" />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Field
                  label="Quantity"
                  value={f.qty}
                  onChangeText={(v) => changeQty({ qty: v })}
                  keyboardType="decimal-pad"
                  placeholder="50"
                  maxLength={9}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Field
                  label="Unit"
                  value={f.unit}
                  onChangeText={(unit) => change({ unit })}
                  placeholder="bags"
                  maxLength={12}
                  autoCapitalize="none"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Field
                  label="Rate ₹"
                  value={f.rate}
                  onChangeText={(v) => changeQty({ rate: v })}
                  keyboardType="decimal-pad"
                  placeholder="325"
                  maxLength={10}
                />
              </View>
            </View>
            <Sub>
              {product === null
                ? 'Fills the amount for you and is kept in the note.'
                : product === amount
                  ? `Comes to ${rupees(product)}.`
                  : `Comes to ${rupees(product)}, but the amount is ${rupees(amount ?? 0)}.`}
            </Sub>
          </Card>
        )}
        <Btn title="Done" onPress={close} />
        <KeyboardSpace />
      </Sheet>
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
    </Page>
  );
}
const s = StyleSheet.create({
  what: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 54,
    borderRadius: 18,
    backgroundColor: '#fff',
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  chips: { flexDirection: 'row', gap: 8, marginVertical: -3 },
  chip: {
    flex: 1,
    height: 42,
    borderRadius: 16,
    backgroundColor: '#fff',
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
});
