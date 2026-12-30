import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { CategorySheet } from '../../components/money/CategorySheet';
import { Keypad } from '../../components/money/Keypad';
import { PhotoStrip } from '../../components/money/PhotoStrip';
import { PersonSheet } from '../../components/people/PersonSheet';
import { typeDigit } from '../../data/amount';
import { dateLong, rupees, today } from '../../data/format';
import { personIcon } from '../../data/people';
import { deletePhoto, keepPicture } from '../../data/photos';
import { overpayOf } from '../../data/overpay';
import { dropPicture } from '../../data/received';
import { addEntry, rememberPayee, switchHouse, useCurrentHouse, useData } from '../../data/store';
import { METHODS } from '../../data/types';
import { categoryIcon } from '../../icons/names';
import { isKnownAs, niceName } from '../../payments/names';
import type { PaymentRead } from '../../payments/readPayment';
import {
  Btn,
  Card,
  Chips,
  DateSheet,
  Head,
  KV,
  Notice,
  Page,
  Row,
  saveFailed,
  say,
  Sheet,
  showError,
  T,
  Toggle,
} from '../../ui';
import { useLeaveGuard } from '../../ui/leave';
import type { Props } from '../../ui/nav';
import { useLook } from '../../ui/look';
import { changeForm, changeQuantity, quickCategories, readForm, type Form } from '../add-entry/form';
import { WhatSheet } from '../add-entry/WhatSheet';
import { Amount } from './Amount';
import { findInHouses, formFrom, noticeFor, type HouseData } from './check';

/** Screens that can hold typing that was not saved. The house cannot be changed under them. */
const FORMS = ['AddEntry', 'EditPerson', 'EditAgreement', 'ExtraWork', 'AddPost', 'EditStages', 'ImportExcel', 'Start'];
type Open = 'amount' | 'person' | 'what' | 'category' | 'date' | 'method' | 'house';

/** What was read from the picture, ready to change and save. */
export function CheckForm({
  navigation,
  route,
  picture,
  read: found,
  houses,
}: Props<'CheckPayment'> & { picture: string; read: PaymentRead; houses: HouseData[] }) {
  const look = useLook();
  const d = useData();
  const open = useCurrentHouse();
  const [first] = useState(() => formFrom(d, found));
  const [f, setF] = useState(first);
  /** the category was chosen by the person, so it is not guessed any more */
  const [picked, setPicked] = useState(false);
  /** An amount that was filled in is typed over by the first number. */
  const [filled, setFilled] = useState(!!first.amount);
  const [remember, setRemember] = useState(true);
  const [anyway, setAnyway] = useState(false);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState<Open | null>(null);
  // Looked up once: saving this payment must not make it a repeat of itself.
  const [saved] = useState(() => findInHouses(open, houses, found));
  const isRepeat = !!saved && !anyway;
  const lock = useRef(false);
  const isMoving = useRef(false);
  const [moved, setMoved] = useState(false);
  const close = useLeaveGuard(!isRepeat && !moved);
  useEffect(
    () => () => {
      if (!isMoving.current) dropPicture(picture);
    },
    [picture],
  );
  useEffect(() => {
    // Every screen behind starts again, so none still shows the other house.
    if (moved)
      navigation.reset({
        index: 1,
        routes: [{ name: 'Tabs' }, { name: 'CheckPayment', params: { sent: route.params.sent + 1, picture } }],
      });
  }, [moved, navigation, picture, route.params.sent]);

  const read = readForm(d, f);
  const { amount, person, category, what, stage } = read;
  const quick = quickCategories(d, category);
  const notice = noticeFor(found, f.method);
  const over = overpayOf(d, { ...f, amount, category });
  const severalHouses = houses.length > 1;
  const canChangeHouse = severalHouses && !navigation.getState().routes.some((r) => FORMS.includes(r.name));
  const askRemember = !!person && !!found.name && !isKnownAs(person, found.name);
  const shut = () => setSheet(null);
  const change = (ch: Partial<Form>) => setF((old) => changeForm(d, old, ch, picked));
  const pickCategory = (name: string) => {
    setPicked(true);
    setF((o) => ({ ...o, category: name }));
  };

  const save = async () => {
    if (lock.current) return;
    setTried(true);
    if (!read.entry) return;
    lock.current = true;
    setBusy(true);
    let photo = '';
    try {
      photo = await keepPicture(picture);
      await addEntry({ ...read.entry, photos: [photo], ...(found.upiRef ? { upiRef: found.upiRef } : {}) });
    } catch {
      try {
        if (photo) deletePhoto(photo);
      } catch {
        /* a leftover file does no harm */
      }
      lock.current = false;
      setBusy(false);
      saveFailed('Your payment is still here. Check that your phone has free space, then press Save again.');
      return;
    }
    // The payment is saved. A name that could not be remembered is only asked again next time.
    if (askRemember && remember) await rememberPayee(person.id, found.name).catch(() => {});
    say('Payment saved');
    close();
  };
  const openHouse = async (id: string) => {
    shut();
    if (id === open || lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await switchHouse(id);
      isMoving.current = true;
      setMoved(true);
    } catch (e) {
      lock.current = false;
      setBusy(false);
      showError('Could not open this house', e);
    }
  };

  const proof = (
    <>
      <Head title="Proof" right="Tap to open" />
      <PhotoStrip photos={[picture]} toUri={(uri) => uri} />
    </>
  );
  if (isRepeat)
    return (
      <Page
        title="Check payment"
        close
        onBack={navigation.goBack}
        footer={
          <>
            <Btn title="Add anyway" kind="soft" onPress={() => setAnyway(true)} style={{ flex: 1 }} />
            {saved.house ? (
              <Btn title="Close" onPress={navigation.goBack} style={{ flex: 1 }} />
            ) : (
              <Btn
                title="Open saved one"
                onPress={() => navigation.replace('Entry', { id: saved.entryId })}
                style={{ flex: 1 }}
              />
            )}
          </>
        }
      >
        <Amount text={f.amount} caption="Read from your picture" />
        <Notice icon="bill" title={saved.title} text={saved.text} />
        {proof}
      </Page>
    );
  return (
    <Page
      title="Check payment"
      close
      onBack={navigation.goBack}
      footer={
        <View style={{ flex: 1, gap: 8 }}>
          {tried && !!read.problem && (
            <T size={14} color={look.bad} accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>
              {read.problem}
            </T>
          )}
          <Btn
            title={amount ? `Save ${rupees(amount)}${person ? ` to ${person.name}` : ''}` : 'Save'}
            onPress={save}
            busy={busy}
          />
        </View>
      }
    >
      <Amount
        text={f.amount}
        caption={f.amount && f.amount === first.amount ? 'Read from your picture' : 'How much did you pay?'}
        onPress={() => setSheet('amount')}
      />
      {notice && <Notice {...notice} />}
      {over && (
        <Notice
          icon="bill"
          title={over.title}
          text={`${over.text} If you already paid, save it. It is shown as paid early.`}
        />
      )}
      <Card pad={0} style={{ paddingHorizontal: 14 }}>
        <Row
          icon={person ? personIcon(person) : 'people'}
          title={person?.name ?? 'Who did you pay?'}
          sub={found.name ? `${person ? 'Paid to' : 'New here:'} ${found.name}` : 'The name could not be read'}
          tag={person ? undefined : { tone: 'warn', text: 'Choose' }}
          onPress={() => setSheet('person')}
        />
        <Row
          icon={categoryIcon(category)}
          title={what || category || 'What was it for?'}
          sub={[what && what !== category && category, stage?.name].filter(Boolean).join(' · ') || 'Tap to change'}
          tag={category ? undefined : { tone: 'warn', text: 'Choose' }}
          onPress={() => setSheet('what')}
          last={!askRemember}
        />
        {askRemember && (
          <Toggle
            label={`Remember ${found.name}`}
            text={`Next time, choose ${person.name} for me`}
            value={remember}
            onChange={setRemember}
            last
          />
        )}
      </Card>
      <Card pad={2} style={{ paddingHorizontal: 14 }}>
        <KV k="Date" v={dateLong(f.date)} onPress={() => setSheet('date')} />
        <KV
          k="Paid by"
          v={f.method || 'Choose'}
          onPress={() => setSheet('method')}
          last={!found.upiRef && !severalHouses}
        />
        {!!found.upiRef && <KV k="UPI number" v={found.upiRef} last={!severalHouses} />}
        {severalHouses && (
          <KV
            k="House"
            v={d.house.name || 'My house'}
            onPress={canChangeHouse ? () => setSheet('house') : undefined}
            last
          />
        )}
      </Card>
      {proof}

      <Sheet open={sheet === 'amount'} onClose={shut} title="How much did you pay?">
        <Amount text={f.amount} />
        <Keypad
          onDigit={(k) => {
            setF((o) => ({ ...o, amount: typeDigit(o.amount, k, filled) }));
            setFilled(false);
          }}
          onClear={() => setF((o) => ({ ...o, amount: '' }))}
        />
        <Btn title="Done" onPress={shut} />
      </Sheet>
      <PersonSheet
        open={sheet === 'person'}
        onClose={shut}
        value={f.personId}
        onPick={(personId) => change({ personId })}
        title="Who did you pay?"
        newKind="work"
        suggest={person ? '' : niceName(found.name)}
        allowNone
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
          shut();
          navigation.navigate('Categories');
        }}
      />
      <DateSheet
        open={sheet === 'date'}
        onClose={shut}
        value={f.date}
        onPick={(date) => change({ date })}
        latest={today()}
      />
      <Sheet open={sheet === 'method'} onClose={shut} title="How did you pay?">
        <Chips
          value={f.method}
          options={METHODS.map((m) => ({ value: m, label: m }))}
          onChange={(method) => {
            change({ method });
            shut();
          }}
        />
      </Sheet>
      <Sheet open={sheet === 'house'} onClose={shut} title="Which house is it for?">
        <Card pad={0} style={{ paddingHorizontal: 14 }}>
          {houses.map((h, i) => (
            <Row
              key={h.id}
              icon="site"
              title={h.data.house.name || 'My house'}
              tag={h.id === open ? { tone: 'ok', text: 'Chosen' } : undefined}
              onPress={() => void openHouse(h.id)}
              last={i === houses.length - 1}
            />
          ))}
        </Card>
      </Sheet>
    </Page>
  );
}
