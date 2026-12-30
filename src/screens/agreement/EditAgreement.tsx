import React, { useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, View } from 'react-native';
import { PartSheet } from '../../components/agreement/PartSheet';
import { PriceCard } from '../../components/agreement/PriceCard';
import { StepSheet } from '../../components/agreement/StepSheet';
import { PhotoStrip } from '../../components/money/PhotoStrip';
import {
  addStep,
  basePrice,
  isCounted,
  partInfo,
  partPrice,
  plain,
  priceProblem,
  stepAmounts,
  stepsProblem,
  stepTotal,
  totalArea,
  usualSteps,
} from '../../data/agreement';
import { rupees, today } from '../../data/format';
import { parseNumber, round2 } from '../../data/input';
import { payments } from '../../data/ledger';
import { getData, newId, saveAgreement } from '../../data/store';
import type { AgreedPart, Agreement, Entry, PayStep, Person, Pricing } from '../../data/types';
import {
  Btn,
  Card,
  Chips,
  DateField,
  Empty,
  Field,
  Head,
  Menu,
  MultiChips,
  Note,
  Page,
  Row,
  saveFailed,
  say,
  Sub,
  T,
  Tag,
  Toggle,
} from '../../ui';
import { useLeaveGuard } from '../../ui/leave';
import type { Props } from '../../ui/nav';
import { makeStyles, useLook } from '../../ui/look';
import { useEntryPhotos } from '../add-entry/useEntryPhotos';
import { emptyPart, firstAgreement, PRICINGS, readyToSave } from './form';

export function EditAgreement(props: Props<'EditAgreement'>) {
  // Looked up once: the form must not change under the person's fingers.
  const [person] = useState(() => getData().people.find((p) => p.id === props.route.params.personId));
  const [paid] = useState(() => payments(getData().entries.filter((e) => e.personId === person?.id)));
  if (!person)
    return (
      <Page title="Agreement" onBack={props.navigation.goBack}>
        <Empty icon="people" title="Not found" text="This person was deleted. Go back to see the others." />
      </Page>
    );
  return <AgreementForm {...props} person={person} paid={paid} />;
}

function AgreementForm({
  navigation,
  route,
  person,
  paid,
}: Props<'EditAgreement'> & { person: Person; paid: Entry[] }) {
  const look = useLook();
  const st = useStyles();
  const isNew = !person.agreement;
  const [first] = useState(() => firstAgreement(person));
  const [a, setA] = useState(first);
  /** Sizes and items are different lists, so looking at the other choice loses nothing. */
  const [lists, setLists] = useState<Record<Pricing, AgreedPart[]>>({
    size: first.pricing === 'size' ? first.parts : [],
    items: first.pricing === 'items' ? first.parts : [],
    stages: [],
  });
  const [rate, setRate] = useState(first.rate ? String(first.rate) : '');
  const [amount, setAmount] = useState(first.amount ? String(first.amount) : '');
  const [page, setPage] = useState<'price' | 'steps'>(route.params.page ?? 'price');
  const [part, setPart] = useState<AgreedPart | null>(null);
  const [step, setStep] = useState<PayStep | null>(null);
  const [isAddingQuote, setIsAddingQuote] = useState(false);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const photos = useEntryPhotos(first.quote, (name) => setA((o) => ({ ...o, quote: [...o.quote, name] })));

  const now: Agreement = {
    ...a,
    parts: lists[a.pricing],
    rate: parseNumber(rate) ?? 0,
    amount: parseNumber(amount) ?? 0,
  };
  const [start] = useState(() => JSON.stringify(now));
  const close = useLeaveGuard(JSON.stringify(now) !== start);
  const isSteps = page === 'steps';
  const byItems = now.pricing === 'items';
  const problem = isSteps ? stepsProblem(now) : priceProblem(now);
  const amounts = stepAmounts(now);
  const startedOnSteps = route.params.page === 'steps';

  const back = () => (isSteps && !startedOnSteps ? setPage('price') : navigation.goBack());
  useEffect(() => {
    if (!isSteps || startedOnSteps) return;
    const s = BackHandler.addEventListener('hardwareBackPress', () => {
      setPage('price');
      return true;
    });
    return () => s.remove();
  }, [isSteps, startedOnSteps]);

  const change = (ch: Partial<Agreement>) => setA((o) => ({ ...o, ...ch }));
  const choosePricing = (pricing: Pricing) => {
    setTried(false);
    // The usual steps differ, so they follow the choice until the person changes one.
    const isUntouched = isNew && JSON.stringify(a.steps) === JSON.stringify(first.steps);
    change({ pricing, ...(isUntouched || !a.steps.length ? { steps: usualSteps(person, pricing, newId) } : {}) });
  };
  const putPart = (p: AgreedPart) => {
    setLists((o) => {
      const list = o[a.pricing];
      return {
        ...o,
        [a.pricing]: list.some((x) => x.id === p.id) ? list.map((x) => (x.id === p.id ? p : x)) : [...list, p],
      };
    });
    setPart(null);
  };
  const removePart = () => {
    setLists((o) => ({ ...o, [a.pricing]: o[a.pricing].filter((x) => x.id !== part?.id) }));
    setPart(null);
  };
  const putStep = (s: PayStep) => {
    setA((o) => ({
      ...o,
      steps: o.steps.some((x) => x.id === s.id) ? o.steps.map((x) => (x.id === s.id ? s : x)) : addStep(o.steps, s),
    }));
    setStep(null);
  };
  const next = async () => {
    setTried(true);
    if (problem || saving.current || photos.isTaking()) return;
    if (!isSteps && !byItems) {
      setTried(false);
      setPage('steps');
      return;
    }
    saving.current = true;
    setBusy(true);
    try {
      await saveAgreement(person.id, (saved) => ({ ...readyToSave(now), extras: saved?.extras ?? [] }));
      say('Agreement saved');
      close();
    } catch {
      saving.current = false;
      setBusy(false);
      saveFailed('Your typing is still here. Check that your phone has free space, then press Save again.');
    }
  };

  const footer = (
    <View style={{ flex: 1, gap: 8 }}>
      {tried && !!problem && (
        <T size={14} color={look.bad} accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>
          {problem}
        </T>
      )}
      <Btn title={isSteps || byItems ? 'Save agreement' : 'Next'} onPress={next} busy={busy || photos.busy} />
    </View>
  );
  if (isSteps) {
    const sum = stepTotal(now.steps);
    const isWhole = sum === 100;
    return (
      <Page title="When to pay" onBack={back} footer={footer}>
        <PriceCard
          label={`Agreed with ${person.name}`}
          price={basePrice(now)}
          info={now.pricing === 'size' ? `${plain(totalArea(now))} sq ft at ${rupees(now.rate)}` : undefined}
        />
        <Head title="Payment steps" right={`Total ${plain(sum)}%${isWhole ? ' ✓' : ''}`} />
        <Card pad={0} style={{ paddingHorizontal: 14 }}>
          {now.steps.map((s, i) => (
            <Pressable
              key={s.id}
              onPress={() => setStep(s)}
              accessibilityRole="button"
              accessibilityLabel={`${s.name}, ${plain(s.percent)}%, ${rupees(amounts[i])}. Change`}
              style={({ pressed }) => [st.step, pressed && { opacity: 0.6 }]}
            >
              <T w="semi" style={{ flex: 1 }} numberOfLines={2}>
                {s.name}
              </T>
              <View style={st.percent}>
                <T w="semi" size={14} color={look.accent}>
                  {`${plain(s.percent)}%`}
                </T>
              </View>
              <T w="semi" style={{ minWidth: 92, textAlign: 'right' }}>
                {isWhole ? rupees(amounts[i]) : rupees(Math.round((basePrice(now) * s.percent) / 100))}
              </T>
            </Pressable>
          ))}
          <AddLine
            title="Add a step"
            onPress={() =>
              setStep({
                id: newId(),
                name: '',
                percent: Math.max(0, round2(100 - sum)),
                kind: 'work',
                doneOn: '',
                photos: [],
              })
            }
          />
        </Card>
        <Note>{`These are common steps, only to start from. Change them to what you agreed with ${person.name}.`}</Note>
        <StepSheet
          step={step}
          isNew={!now.steps.some((x) => x.id === step?.id)}
          rest={round2(100 - stepTotal(now.steps.filter((x) => x.id !== step?.id)))}
          onClose={() => setStep(null)}
          onSave={putStep}
          onRemove={() => {
            change({ steps: a.steps.filter((x) => x.id !== step?.id) });
            setStep(null);
          }}
        />
      </Page>
    );
  }
  const categories = [...new Set([...paid.map((e) => e.category), ...now.only])].filter(Boolean);
  const counted = paid.reduce((s, e) => (isCounted(now, e) ? s + e.amount : s), 0);
  return (
    <Page title={isNew ? 'New agreement' : 'Change agreement'} close onBack={back} footer={footer}>
      <Head title="How is it priced?" />
      <Chips value={now.pricing} onChange={choosePricing} options={PRICINGS} />
      <Sub>{PRICINGS.find((x) => x.value === now.pricing)!.text}</Sub>
      {now.pricing === 'stages' && (
        <Field
          label="Agreed amount in rupees"
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          hint={now.amount ? rupees(now.amount) : undefined}
          error={tried && !now.amount ? 'Type the agreed amount.' : undefined}
        />
      )}
      {now.pricing === 'size' && (
        <Field
          label="Rate for one sq ft, in rupees"
          value={rate}
          onChangeText={setRate}
          keyboardType="decimal-pad"
          error={tried && !now.rate ? 'Type the rate.' : undefined}
        />
      )}
      {now.pricing !== 'stages' && (
        <>
          <View style={st.total}>
            <T w="semi" size={16}>
              {byItems
                ? `${now.parts.length} ${now.parts.length === 1 ? 'item' : 'items'}`
                : `${plain(totalArea(now))} sq ft`}
            </T>
            <T w="bold" size={16} color={look.accent}>
              {rupees(basePrice(now))}
            </T>
          </View>
          <Card pad={0} style={{ paddingHorizontal: 14 }}>
            {now.parts.map((p) => (
              <Pressable
                key={p.id}
                onPress={() => setPart(p)}
                accessibilityRole="button"
                accessibilityLabel={`${p.name}, ${partInfo(now, p)}. Change`}
                style={({ pressed }) => [st.step, pressed && { opacity: 0.6 }]}
              >
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T w="semi" numberOfLines={2}>
                    {p.name}
                  </T>
                  <Sub>{partInfo(now, p)}</Sub>
                </View>
                {p.count === null ? <Tag tone="warn">Measure later</Tag> : <T w="semi">{rupees(partPrice(now, p))}</T>}
              </Pressable>
            ))}
            <AddLine
              title={byItems ? 'Add an item' : 'Add a room or piece'}
              onPress={() => setPart(emptyPart(now.pricing))}
            />
          </Card>
        </>
      )}
      <Card pad={0} style={{ paddingHorizontal: 14 }}>
        <Row
          icon="camera"
          title={now.quote.length ? 'Add more of the quote' : 'Add the quote'}
          sub="Photo or PDF · optional"
          onPress={() => setIsAddingQuote(true)}
          last
        />
      </Card>
      <PhotoStrip photos={now.quote} onRemove={(n) => setA((o) => ({ ...o, quote: o.quote.filter((x) => x !== n) }))} />
      <Field
        label="Not in the price (optional)"
        value={now.note}
        onChangeText={(note) => change({ note })}
        placeholder="Core cutting, waterproofing"
        multiline
        maxLength={1000}
      />
      {categories.length > 1 && (
        <>
          <Head title="Which payments count?" />
          <MultiChips all="All" value={now.only} options={categories} onChange={(only) => change({ only })} />
        </>
      )}
      {paid.length > 0 && (
        <Card pad={0} style={{ paddingHorizontal: 14 }}>
          <Toggle
            label="Count earlier payments"
            text={now.from ? 'Only payments from the day below count' : `${rupees(counted)} paid so far counts`}
            value={!now.from}
            onChange={(all) => change({ from: all ? '' : today() })}
            last={!now.from}
          />
          {!!now.from && (
            <DateField label="Count payments from" value={now.from} onChange={(from) => change({ from })} last />
          )}
        </Card>
      )}
      <PartSheet
        part={part}
        isNew={!part?.id}
        pricing={now.pricing === 'items' ? 'items' : 'size'}
        rate={now.rate}
        onClose={() => setPart(null)}
        onSave={putPart}
        onRemove={removePart}
      />
      <Menu
        open={isAddingQuote}
        onClose={() => setIsAddingQuote(false)}
        title="Add the quote"
        items={[
          { icon: 'camera', title: 'Take a photo', onPress: () => void photos.take('camera') },
          { icon: 'phone', title: 'Choose from the gallery', onPress: () => void photos.take('gallery') },
          { icon: 'bill', title: 'Choose a PDF', sub: 'Kept as pictures', onPress: () => void photos.take('pdf') },
        ]}
      />
    </Page>
  );
}

const AddLine = ({ title, onPress }: { title: string; onPress: () => void }) => {
  const look = useLook();
  const st = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [st.add, pressed && { opacity: 0.6 }]}
    >
      <T w="semi" color={look.accent}>{`+ ${title}`}</T>
    </Pressable>
  );
};

const useStyles = makeStyles((look) => ({
  total: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: -4 },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 56,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: look.line,
  },
  percent: { backgroundColor: look.soft, borderRadius: look.round(10), paddingHorizontal: 10, paddingVertical: 4 },
  add: { minHeight: 52, justifyContent: 'center' },
}));
