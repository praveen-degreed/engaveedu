import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { rupees } from '../data/format';
import { addPerson, updatePerson, useData } from '../data/store';
import type { Deal, PayBasis, PersonKind } from '../data/types';
import { Line, Pic } from '../icons/Icon';
import { TRADES } from '../icons/names';
import { Btn, Card, Chips, Empty, Field, Head, KV, Page, PicChoice, showError, Sub, T, Toggle } from '../ui';
import { useLeaveGuard } from '../ui/leave';
import type { Props } from '../ui/nav';
import { useLook } from '../ui/look';
import { BASES, KINDS } from '../data/people';
import { cleanName, readNumber, sameName } from '../data/input';

const text = (n?: number) => (n ? String(n) : '');
export function EditPerson({ navigation, route }: Props<'EditPerson'>) {
  const look = useLook();
  const d = useData();
  const id = route.params?.id;
  const [old] = useState(() => d.people.find((p) => p.id === id));
  const [name, setName] = useState(old?.name ?? '');
  const [phone, setPhone] = useState(old?.phone ?? '');
  const [kind, setKind] = useState<PersonKind>(old?.kind ?? 'work');
  const [trade, setTrade] = useState(old?.trade ?? '');
  const [hasDeal, setHasDeal] = useState(!!old?.deal);
  const [basis, setBasis] = useState<PayBasis>(old?.deal?.basis ?? 'fixed');
  const [units, setUnits] = useState(old?.deal?.basis === 'fixed' ? '' : text(old?.deal?.units));
  const [rate, setRate] = useState(old?.deal?.basis === 'fixed' ? '' : text(old?.deal?.rate));
  const [amount, setAmount] = useState(old?.deal?.basis === 'fixed' ? text(old.deal.agreed) : '');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const typed = JSON.stringify([name, phone, kind, trade, hasDeal, basis, units, rate, amount]);
  const [first] = useState(typed);
  const close = useLeaveGuard(typed !== first);
  if (id && !old)
    return (
      <Page title="Edit person" onBack={navigation.goBack}>
        <Empty icon="people" title="Not found" text="This person was deleted. Go back to see the others." />
      </Page>
    );

  const twin = d.people.find((p) => p.id !== id && sameName(p.name, name));
  const nameError = !cleanName(name)
    ? 'Type a name.'
    : twin
      ? `${twin.name} is already in your list. Use another name, for example with the shop or area.`
      : '';
  const phoneError =
    phone.trim() && (!/^[+\d\s()-]+$/.test(phone.trim()) || phone.replace(/\D/g, '').length < 6)
      ? 'Check the phone number, or leave it empty.'
      : '';
  // A price is agreed on the person's own page now. One from before can still be changed here.
  const showDeal = !!old?.deal;
  const b = BASES.find((x) => x.value === basis)!;
  const fixed = basis === 'fixed';
  const u = readNumber(units);
  const r = readNumber(rate);
  const a = readNumber(amount);
  const agreed = fixed ? (a ?? 0) : Math.round((u ?? 0) * (r ?? 0) * 100) / 100;
  const need = (n: number | null) => (n ? '' : 'Type a number more than 0.');
  const deal = showDeal && hasDeal;
  const dealError = deal && (fixed ? !!need(a) : !!need(u) || !!need(r));
  const save = async () => {
    setTried(true);
    if (nameError || phoneError || dealError) return;
    const made: Deal | null = deal ? { basis, units: fixed ? 1 : u!, rate: fixed ? agreed : r!, agreed } : null;
    const x = { name: cleanName(name), phone: phone.trim(), kind, trade: kind === 'work' ? trade : '', deal: made };
    setBusy(true);
    try {
      if (old) await updatePerson(old.id, x);
      else await addPerson(x);
      close();
    } catch (e) {
      setBusy(false);
      showError('Not saved. Your typing is still here', e);
    }
  };
  const bad = tried && (nameError || phoneError || dealError);
  return (
    <Page
      title={old ? 'Edit person' : 'Add person'}
      onBack={navigation.goBack}
      footer={
        <View style={{ flex: 1, gap: 8 }}>
          {!!bad && (
            <T size={13} color={look.bad} accessibilityLiveRegion="polite">
              {nameError || phoneError || 'Fill in the agreed price, or turn it off.'}
            </T>
          )}
          <Btn title="Save person" busy={busy} onPress={save} />
        </View>
      }
    >
      <Field
        label="Name"
        value={name}
        onChangeText={setName}
        placeholder="Person or shop"
        autoCapitalize="words"
        error={(tried || twin) && nameError ? nameError : undefined}
      />
      <Field
        label="Phone (optional)"
        value={phone}
        onChangeText={setPhone}
        placeholder="Add a number to call"
        keyboardType="phone-pad"
        error={tried ? phoneError || undefined : undefined}
      />
      <Head title="How do you pay them?" />
      <View style={{ gap: 10 }}>
        {KINDS.map((k) => {
          const on = k.value === kind;
          return (
            <Pressable
              key={k.value}
              onPress={() => setKind(k.value)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                padding: 12,
                borderRadius: look.round(20),
                borderWidth: 2,
                backgroundColor: on ? look.picked : look.card,
                borderColor: on ? look.main : 'transparent',
              }}
            >
              <Pic name={k.icon} size={46} />
              <View style={{ flex: 1 }}>
                <T w="semi">{k.title}</T>
                <Sub>{k.text}</Sub>
              </View>
              {on && <Line name="tick" size={20} color={look.accent} />}
            </Pressable>
          );
        })}
      </View>
      {kind === 'work' && (
        <>
          <Head title="What work?" right="optional" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {TRADES.map((t) => (
              <PicChoice
                key={t.id}
                width="31%"
                icon={t.icon}
                label={t.label}
                on={t.id === trade}
                onPress={() => setTrade(t.id === trade ? '' : t.id)}
              />
            ))}
          </View>
        </>
      )}
      {showDeal && (
        <Card pad={0} style={{ paddingHorizontal: 14 }}>
          <Toggle
            label="We agreed a price"
            text="Shows how much is still to pay."
            value={hasDeal}
            onChange={setHasDeal}
            last
          />
        </Card>
      )}
      {deal && (
        <>
          <Head title="How is it paid?" />
          <Chips value={basis} onChange={setBasis} options={BASES} />
          {fixed ? (
            <Field
              label="Agreed amount in rupees"
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              error={tried ? need(a) || undefined : undefined}
            />
          ) : (
            <>
              <Field
                label={b.units}
                value={units}
                onChangeText={setUnits}
                keyboardType="decimal-pad"
                error={tried ? need(u) || undefined : undefined}
              />
              <Field
                label={`${b.rate} in rupees`}
                value={rate}
                onChangeText={setRate}
                keyboardType="decimal-pad"
                error={tried ? need(r) || undefined : undefined}
              />
            </>
          )}
          <Card pad={0} style={{ paddingHorizontal: 14 }}>
            <KV k="Agreed total" last>
              <T w="bold" size={18} color={look.accent}>
                {rupees(agreed)}
              </T>
            </KV>
          </Card>
        </>
      )}
    </Page>
  );
}
