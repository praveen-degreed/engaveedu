import React, { useRef, useState } from 'react';
import { Alert, Share, View } from 'react-native';
import { PhotoStrip } from '../../components/money/PhotoStrip';
import { extraText } from '../../data/agreement';
import { rupees, today } from '../../data/format';
import { cleanName, parseNumber } from '../../data/input';
import { getData, newId, saveAgreement } from '../../data/store';
import type { ExtraWork as Extra } from '../../data/types';
import { Btn, Card, DateField, Empty, Field, Head, Note, Page, Row, saveFailed, say, Segments } from '../../ui';
import { useLeaveGuard } from '../../ui/leave';
import type { Props } from '../../ui/nav';
import { useEntryPhotos } from '../add-entry/useEntryPhotos';

/** Work that was not in the first agreement. It counts only after both agree to the price. */
export function ExtraWork({ navigation, route }: Props<'ExtraWork'>) {
  const [person] = useState(() => getData().people.find((p) => p.id === route.params.personId));
  const [first] = useState<Extra>(
    () =>
      person?.agreement?.extras.find((x) => x.id === route.params.id) ?? {
        id: newId(),
        name: '',
        price: 0,
        askedOn: today(),
        agreedOn: '',
        doneOn: '',
        photos: [],
      },
  );
  const [x, setX] = useState(first);
  const [price, setPrice] = useState(first.price ? String(first.price) : '');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const photos = useEntryPhotos(first.photos, (n) => setX((o) => ({ ...o, photos: [...o.photos, n] })));
  const now: Extra = { ...x, price: parseNumber(price) ?? 0 };
  const close = useLeaveGuard(JSON.stringify(now) !== JSON.stringify(first));
  if (!person?.agreement)
    return (
      <Page title="Extra work" onBack={navigation.goBack}>
        <Empty icon="sheet" title="Not found" text="This agreement was deleted." />
      </Page>
    );
  const isNew = !person.agreement.extras.some((e) => e.id === first.id);
  const isReady = !!cleanName(now.name) && now.price > 0;
  const keep = async (change: (list: Extra[]) => Extra[], done: string) => {
    if (saving.current || photos.isTaking()) return;
    saving.current = true;
    setBusy(true);
    try {
      await saveAgreement(person.id, (a) => a && { ...a, extras: change(a.extras) });
      say(done);
      close();
    } catch {
      saving.current = false;
      setBusy(false);
      saveFailed('Your typing is still here. Check that your phone has free space, then try again.');
    }
  };
  const save = () => {
    setTried(true);
    if (!isReady) return;
    const ready = { ...now, name: cleanName(now.name) };
    void keep(
      (l) => (l.some((e) => e.id === ready.id) ? l.map((e) => (e.id === ready.id ? ready : e)) : [...l, ready]),
      'Extra work saved',
    );
  };
  const send = () => {
    setTried(true);
    if (isReady) Share.share({ message: extraText({ ...now, name: cleanName(now.name) }) }).catch(() => {});
  };
  const remove = () =>
    Alert.alert(`Delete ${first.name}?`, 'It is taken out of the agreement. Payments stay.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => void keep((l) => l.filter((e) => e.id !== first.id), 'Deleted'),
      },
    ]);
  const isAgreed = !!now.agreedOn;
  return (
    <Page
      title="Extra work"
      close
      onBack={navigation.goBack}
      footer={
        <View style={{ flex: 1 }}>
          <Btn title="Save extra work" onPress={save} busy={busy || photos.busy} />
        </View>
      }
    >
      <Field
        label="What is it?"
        value={now.name}
        onChangeText={(name) => setX((o) => ({ ...o, name }))}
        placeholder="Bigger front gate"
        maxLength={80}
        error={tried && !cleanName(now.name) ? 'Type what it is.' : undefined}
      />
      <Field
        label="Price in rupees"
        value={price}
        onChangeText={setPrice}
        keyboardType="decimal-pad"
        hint={now.price ? rupees(now.price) : undefined}
        error={tried && !now.price ? 'Type the price.' : undefined}
      />
      <Head title="Did you both agree?" />
      <Segments
        value={isAgreed ? 'yes' : 'no'}
        onChange={(v) =>
          setX((o) => ({
            ...o,
            agreedOn: v === 'yes' ? o.agreedOn || today() : '',
            doneOn: v === 'yes' ? o.doneOn : '',
          }))
        }
        options={[
          { value: 'no', label: 'Not yet' },
          { value: 'yes', label: 'Yes, agreed' },
        ]}
      />
      {isAgreed ? (
        <Card pad={0} style={{ paddingHorizontal: 14 }}>
          <DateField
            label="Agreed on"
            value={now.agreedOn}
            onChange={(agreedOn) => setX((o) => ({ ...o, agreedOn }))}
            last
          />
        </Card>
      ) : (
        <Note>It is not added to the price or to what you owe until you both agree.</Note>
      )}
      <Head title="Proof" right="optional" />
      <PhotoStrip
        photos={now.photos}
        onAdd={() => photos.ask('Photo of the note, or a screenshot of the chat')}
        onRemove={(n) => setX((o) => ({ ...o, photos: o.photos.filter((p) => p !== n) }))}
      />
      <Card pad={0} style={{ paddingHorizontal: 14 }}>
        <Row
          icon="phone"
          title={`Send to ${person.name}`}
          sub="A message with the work and price"
          onPress={send}
          last
        />
      </Card>
      {!isNew && <Btn title="Delete" kind="danger" onPress={remove} />}
    </Page>
  );
}
