import { usePreventRemove } from '@react-navigation/native';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { rupees, today } from '../data/format';
import { groupTotals } from '../data/ledger';
import { getPhoto } from '../data/photos';
import { guessCategory } from '../data/seed';
import { addEntry, getData, updateEntry, useData } from '../data/store';
import type { AppData, Entry, EntryKind, Method, NewEntry } from '../data/types';
import { categoryIcon, TRADES } from '../icons/names';
import { Btn, Card, Chips, Empty, Field, Head, KV, Page, PicChoice, Sub, T } from '../ui/kit';
import type { Props } from '../ui/nav';
import { C, F } from '../ui/theme';
import { CategorySheet } from './parts/money/CategorySheet';
import { DateSheet } from './parts/money/DateSheet';
import { PersonSheet } from './parts/money/PersonSheet';
import { PhotoStrip } from './parts/money/Photos';
import { dayLabel, dropUnusedPhotos, KIND_LABEL, parseNumber, round2, saveFailed, say } from './parts/money/util';

const EXPLAIN: Record<EntryKind, string> = { payment: 'Money you paid. It counts in your total spent.', bill: 'Money you now owe. It is not spending until you pay it.', return: 'Material you sent back. It lowers what you owe.' };
const WHO: Record<EntryKind, { label: string; title: string }> = { payment: { label: 'Paid to', title: 'Who did you pay?' }, bill: { label: 'Bill from', title: 'Who gave the bill?' }, return: { label: 'Returned to', title: 'Who took it back?' } };
const METHODS: { value: Method; label: string }[] = [{ value: 'GPay', label: 'GPay' }, { value: 'Cash', label: 'Cash' }, { value: 'Bank', label: 'Bank' }, { value: '', label: 'Not sure' }];
const MAX = 1e10;
/** The quantity is kept as one line of the note, so it can be read back when the bill is changed. */
const QTY = /^Quantity: ([\d.]+) ?(.*) x ₹([\d,.]+)$/m;

interface Form { kind: EntryKind; amount: string; description: string; category: string; personId: string | null; date: string; method: Method; note: string; photos: string[]; qty: string; unit: string; rate: string }
function firstForm(d: AppData, from: Entry | undefined, copy: boolean, p: { personId?: string; kind?: EntryKind }): Form {
  if (!from) return { kind: p.kind ?? 'payment', amount: '', description: '', category: '', personId: d.people.some((x) => x.id === p.personId) ? p.personId! : null, date: today(), method: '', note: '', photos: [], qty: '', unit: '', rate: '' };
  const q = QTY.exec(from.note);
  // A copy starts today and without photos: a bill photo belongs to one entry only.
  return { kind: from.kind, amount: String(round2(from.amount)), description: from.description, category: from.category, personId: from.personId, date: copy ? today() : from.date, method: from.method, photos: copy ? [] : from.photos,
    note: q ? from.note.replace(q[0], '').trim() : from.note, qty: q?.[1] ?? '', unit: q?.[2] ?? '', rate: q?.[3].replace(/,/g, '') ?? '' };
}

export function AddEntry(props: Props<'AddEntry'>) {
  const p = props.route.params ?? {}; const id = p.id ?? p.copyOf;
  // Looked up once: the form must not change or vanish under the person's fingers.
  const [from] = useState(() => (id ? getData().entries.find((e) => e.id === id) : undefined));
  if (id && !from) return <Page title="Entry" onBack={props.navigation.goBack}><Empty icon="bill" title="This entry is gone" text="It was deleted. You can add it again as a new entry." action="Go back" onAction={props.navigation.goBack} /></Page>;
  return <EntryForm {...props} from={from} />;
}

function EntryForm({ navigation, route, from }: Props<'AddEntry'> & { from?: Entry }) {
  const p = route.params ?? {}; const editId = p.id; const d = useData();
  const [first] = useState(() => firstForm(getData(), from, !editId, p));
  const [f, setF] = useState(first); const [picked, setPicked] = useState(!!first.category);
  const [tried, setTried] = useState(false); const [busy, setBusy] = useState(false); const [photoBusy, setPhotoBusy] = useState(false); const [done, setDone] = useState(false);
  const [sheet, setSheet] = useState<'person' | 'date' | 'category' | null>(null);
  const saving = useRef(false); const taking = useRef(false); const alive = useRef(true); const touched = useRef(new Set(first.photos));
  const person = d.people.find((x) => x.id === f.personId); const dirty = JSON.stringify(f) !== JSON.stringify(first);
  const close = () => setSheet(null);
  // It can be renamed or deleted from here through "Add or change categories"; then it must be chosen again.
  const category = d.categories.some((c) => c.name === f.category) ? f.category : '';

  // When the form closes, by saving or by leaving, photo files that no saved entry uses are removed.
  useEffect(() => { alive.current = true; const files = touched.current; return () => { alive.current = false; dropUnusedPhotos(files); }; }, []);
  usePreventRemove((dirty || busy) && !done, ({ data }) => {
    if (saving.current) return;
    Alert.alert('Leave without saving?', 'What you typed here will be lost.', [{ text: 'Stay', style: 'cancel' }, { text: 'Leave', style: 'destructive', onPress: () => navigation.dispatch(data.action) }]);
  });
  useEffect(() => { if (done) navigation.goBack(); }, [done, navigation]);

  /** Applies a change and, until the person picks a category, keeps guessing it. */
  const change = (ch: Partial<Form>) => setF((old) => {
    const x = { ...old, ...ch };
    if (!picked && ('description' in ch || 'personId' in ch)) {
      const trade = TRADES.find((t) => t.id === d.people.find((y) => y.id === x.personId)?.trade)?.category;
      x.category = guessCategory(x.description, d.categories) || (d.categories.some((c) => c.name === trade) ? trade! : '');
    }
    return x;
  });
  const pickCategory = (category: string) => { setPicked(true); setF((o) => ({ ...o, category })); };

  const amount = parseNumber(f.amount); const qty = parseNumber(f.qty, 3); const rate = parseNumber(f.rate);
  const hasQty = !!f.qty.trim() || !!f.rate.trim(); const showQty = hasQty || (f.kind === 'bill' && person?.kind === 'material');
  const product = qty && rate ? round2(qty * rate) : null;
  const changeQty = (ch: Partial<Pick<Form, 'qty' | 'rate'>>) => setF((o) => {
    const x = { ...o, ...ch }; const a = parseNumber(x.qty, 3); const b = parseNumber(x.rate);
    return a && b ? { ...x, amount: String(round2(a * b)) } : x;
  });
  const errors = {
    amount: !f.amount.trim() ? 'Type the amount.' : amount === null ? 'Type the amount in numbers only, like 16250 or 16250.50.' : amount <= 0 ? 'The amount must be more than zero.' : amount > MAX ? 'This amount is too big. Check the number of zeros.' : undefined,
    description: f.description.trim() ? undefined : 'Write what this was for, like Cement 50 bags.',
    category: category ? undefined : 'Choose a category.',
    qty: hasQty && !(qty && rate) ? 'Fill in both quantity and rate in numbers, or clear both.' : undefined,
    person: f.kind !== 'payment' && !person ? (f.kind === 'bill' ? 'Choose who gave the bill, so the app knows whom you owe.' : 'Choose who took the material back.') : undefined,
  };
  const problem = tried ? Object.values(errors).find(Boolean) : undefined;

  const save = async () => {
    if (saving.current || taking.current || done) return;
    setTried(true); if (Object.values(errors).some(Boolean) || amount === null) return;
    if (editId && !dirty) { setDone(true); return; }
    saving.current = true; setBusy(true);
    const line = qty && rate ? `Quantity: ${qty}${f.unit.trim() ? ` ${f.unit.trim()}` : ''} x ${rupees(rate)}` : '';
    const e: NewEntry = { kind: f.kind, date: f.date, description: f.description.trim(), category, amount, method: f.kind === 'payment' ? f.method : '', personId: person?.id ?? null, note: [line, f.note.trim()].filter(Boolean).join('\n'), photos: f.photos };
    try { if (editId) await updateEntry(editId, e); else await addEntry(e); say(editId ? 'Changes saved' : `${KIND_LABEL[f.kind]} saved`); setDone(true); }
    catch { setBusy(false); saveFailed('Your entry is still here. Check that your phone has free space, then press Save again.'); }
    finally { saving.current = false; }
  };
  const takePhoto = async (where: 'camera' | 'gallery') => {
    if (taking.current || saving.current) return; taking.current = true; setPhotoBusy(true);
    try {
      const r = await getPhoto(where);
      if ('name' in r) { touched.current.add(r.name); if (alive.current) setF((o) => ({ ...o, photos: [...o.photos, r.name] })); else dropUnusedPhotos([r.name]); }
      else if (r.problem === 'denied') Alert.alert('The camera is not allowed', 'Allow the camera for EngaVeedu in phone settings, or pick a photo from the gallery.', [{ text: 'Not now', style: 'cancel' }, { text: 'Open settings', onPress: () => { Linking.openSettings().catch(() => {}); } }]);
    } catch { Alert.alert('Could not add the photo', 'Your entry is not affected. Try again, or save without a photo.'); }
    finally { taking.current = false; if (alive.current) setPhotoBusy(false); }
  };

  // Three quick choices: the chosen category first, then the ones used most.
  const quick = useMemo(() => {
    const names = d.categories.map((c) => c.name);
    const base = [...new Set([...groupTotals(d.entries, (e) => e.category).map((x) => x.key), ...names])].filter((n) => names.includes(n)).slice(0, 3);
    return !category || base.includes(category) ? base : [category, ...base.slice(0, 2)];
  }, [d.categories, d.entries, category]);

  return <Page title={editId ? 'Change entry' : p.copyOf ? 'Copy entry' : 'Add entry'} onBack={navigation.goBack}
    footer={<View style={{ flex: 1, gap: 8 }}>{!!problem && <T size={14} color={C.bad} accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>{problem}</T>}<Btn title={editId ? 'Save changes' : 'Save entry'} onPress={save} busy={busy || photoBusy} /></View>}>
    <View style={s.seg}>{(['payment', 'bill', 'return'] as const).map((k) => <Pressable key={k} onPress={() => change({ kind: k })} accessibilityRole="button" accessibilityState={{ selected: f.kind === k }} style={[s.segItem, f.kind === k && { backgroundColor: '#fff' }]}><T w={f.kind === k ? 'bold' : 'medium'}>{KIND_LABEL[k]}</T></Pressable>)}</View>
    <Sub style={{ textAlign: 'center' }}>{EXPLAIN[f.kind]}</Sub>
    <View style={{ alignItems: 'center' }}><Sub>Amount</Sub>
      <View style={s.amountRow}><T w="bold" size={38}>₹</T><TextInput value={f.amount} onChangeText={(amountText) => change({ amount: amountText })} autoFocus={!from} keyboardType="decimal-pad" maxLength={14} placeholder="0" placeholderTextColor={C.edge} accessibilityLabel="Amount in rupees" style={s.amount} /></View>
      {tried && errors.amount ? <T size={13} color={C.bad}>{errors.amount}</T> : amount !== null && amount >= 1000 ? <Sub>{rupees(amount)}</Sub> : null}</View>
    <Field label="Description" value={f.description} onChangeText={(description) => change({ description })} placeholder="What was it for?" maxLength={Math.max(200, first.description.length)} error={tried ? errors.description : undefined} />
    <Head title="Category" right={!picked && category ? 'Picked for you' : undefined} />
    <View style={{ flexDirection: 'row', gap: 8 }}>{quick.map((c) => <PicChoice key={c} width="23%" icon={categoryIcon(c)} label={c} on={c === category} onPress={() => pickCategory(c)} />)}<PicChoice width="23%" icon="other" label={`All ${d.categories.length}`} onPress={() => setSheet('category')} /></View>
    {tried && !!errors.category && <T size={13} color={C.bad}>{errors.category}</T>}
    <Card pad={2} style={{ paddingHorizontal: 14 }}><KV k={WHO[f.kind].label} v={person?.name ?? (f.kind === 'payment' ? 'Choose (optional)' : 'Choose')} onPress={() => setSheet('person')} /><KV k="Date" v={dayLabel(f.date)} onPress={() => setSheet('date')} last /></Card>
    {tried && !!errors.person && <T size={13} color={C.bad}>{errors.person}</T>}
    {f.kind === 'payment' && <><Head title="How did you pay?" /><Chips value={f.method} options={METHODS} onChange={(method) => change({ method })} /></>}
    {showQty && <Card style={{ gap: 10 }}><Head title="Quantity and rate" right="Optional" />
      <View style={{ flexDirection: 'row', gap: 8 }}><View style={{ flex: 1 }}><Field label="Quantity" value={f.qty} onChangeText={(v) => changeQty({ qty: v })} keyboardType="decimal-pad" placeholder="50" maxLength={9} /></View><View style={{ flex: 1 }}><Field label="Unit" value={f.unit} onChangeText={(unit) => change({ unit })} placeholder="bags" maxLength={12} autoCapitalize="none" /></View><View style={{ flex: 1 }}><Field label="Rate ₹" value={f.rate} onChangeText={(v) => changeQty({ rate: v })} keyboardType="decimal-pad" placeholder="325" maxLength={10} /></View></View>
      {tried && errors.qty ? <T size={13} color={C.bad}>{errors.qty}</T> : <Sub>{product === null ? 'Fills the amount for you and is kept in the note.' : product === amount ? `Comes to ${rupees(product)}.` : `Comes to ${rupees(product)}, but the amount above is different.`}</Sub>}</Card>}
    <Field label="Note (optional)" value={f.note} onChangeText={(note) => change({ note })} placeholder="Only you see this" multiline maxLength={Math.max(2000, first.note.length)} />
    <Head title={f.kind === 'payment' ? 'Photos' : 'Bill photos'} right="Optional" />
    <PhotoStrip photos={f.photos} onRemove={(n) => setF((o) => ({ ...o, photos: o.photos.filter((x) => x !== n) }))} />
    <View style={{ flexDirection: 'row', gap: 12 }}><Btn title="Take photo" kind="soft" onPress={() => takePhoto('camera')} busy={photoBusy} style={{ flex: 1 }} /><Btn title="From gallery" kind="soft" onPress={() => takePhoto('gallery')} busy={photoBusy} style={{ flex: 1 }} /></View>
    <PersonSheet open={sheet === 'person'} onClose={close} value={f.personId} onPick={(personId) => change({ personId })} title={WHO[f.kind].title} newKind={f.kind === 'payment' ? 'work' : 'material'} allowNone={f.kind === 'payment'} />
    <DateSheet open={sheet === 'date'} onClose={close} value={f.date} onPick={(date) => change({ date })} />
    <CategorySheet open={sheet === 'category'} onClose={close} value={category} names={d.categories.map((c) => c.name)} onPick={pickCategory} onManage={() => navigation.navigate('Categories')} />
  </Page>;
}
const s = StyleSheet.create({
  seg: { flexDirection: 'row', backgroundColor: '#DFE7F6', borderRadius: 18, padding: 4 }, segItem: { flex: 1, minHeight: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  amountRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }, amount: { fontFamily: F.bold, fontSize: 38, color: C.ink, minWidth: 90, minHeight: 60, paddingVertical: 0, paddingHorizontal: 4 },
});
