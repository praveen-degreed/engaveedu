import React, { useState } from 'react';
import { Alert, Share } from 'react-native';
import { FinishSheet, type Finish } from '../../components/agreement/FinishSheet';
import { PriceCard } from '../../components/agreement/PriceCard';
import { WorkRow } from '../../components/agreement/WorkRow';
import { PhotoStrip } from '../../components/money/PhotoStrip';
import {
  agreementText,
  finishesOneByOne,
  isPartFinished,
  partInfo,
  partPrice,
  plain,
  progressOf,
  stepAmounts,
  totalArea,
  unpaidWork,
  worthOf,
} from '../../data/agreement';
import { agreementPhotos } from '../../data/allPhotos';
import { dateShort, rupees } from '../../data/format';
import { balance } from '../../data/ledger';
import { dropUnusedPhotos } from '../../data/photos';
import { saveAgreement, useData } from '../../data/store';
import type { AgreedPart, ExtraWork, PayStep } from '../../data/types';
import { Btn, Card, Empty, Head, Menu, Note, Page, saveFailed } from '../../ui';
import type { Props } from '../../ui/nav';

export function Agreement({ navigation, route }: Props<'Agreement'>) {
  const d = useData();
  const person = d.people.find((p) => p.id === route.params.personId);
  const a = person?.agreement;
  const [menu, setMenu] = useState(false);
  const [finish, setFinish] = useState<Finish | null>(null);
  if (!person || !a)
    return (
      <Page title="Agreement" onBack={navigation.goBack}>
        <Empty
          icon="sheet"
          title="No agreement"
          text="It was deleted. Payments and bills are still there."
          action={person ? 'Add an agreement' : undefined}
          onAction={person ? () => navigation.replace('EditAgreement', { personId: person.id }) : undefined}
        />
      </Page>
    );
  const { id: personId, name } = person;
  const b = balance(
    d.entries.filter((e) => e.personId === personId),
    person,
  );
  const worth = worthOf(a);
  const progress = progressOf(a);
  const amounts = stepAmounts(a);
  const unmeasured = a.pricing === 'items' && a.parts.some((p) => p.count === null);
  const info = [
    a.pricing === 'size' && `${plain(totalArea(a))} sq ft at ${rupees(a.rate)}`,
    worth.extra > 0 && `with extra work ${rupees(worth.extra)}`,
    unmeasured && 'and work not measured yet',
  ]
    .filter(Boolean)
    .join(' · ');

  const unpaid = new Set(unpaidWork(a, b.against).map((x) => x.id));
  const money = (id: string) => (unpaid.has(id) ? 'to pay' : 'paid');
  const nextStep = a.steps.find((s) => !s.doneOn)?.id;
  const nextPart = a.parts.find((p) => !isPartFinished(p))?.id;

  const stepRow = (s: PayStep, i: number) => {
    const isNext = s.id === nextStep;
    const isLast = s.kind === 'last';
    const open = () => setFinish({ kind: 'step', step: s, amount: amounts[i] });
    const sub = s.doneOn
      ? s.kind === 'advance'
        ? unpaid.has(s.id)
          ? 'To pay'
          : 'Paid'
        : `Finished ${dateShort(s.doneOn)} · ${money(s.id)}`
      : isLast
        ? 'Held back until all is checked'
        : isNext
          ? 'Going on now'
          : 'Not finished';
    return (
      <WorkRow
        key={s.id}
        state={s.doneOn ? 'done' : isLast ? 'held' : isNext ? 'now' : 'later'}
        title={`${s.name}, ${plain(s.percent)}%`}
        sub={sub}
        value={rupees(amounts[i])}
        action={isNext ? (isLast ? 'All is fine' : 'Mark finished') : undefined}
        onAction={open}
        onPress={open}
        last={i === a.steps.length - 1}
      />
    );
  };
  const partRow = (p: AgreedPart, i: number) => {
    const open = () => setFinish({ kind: 'part', part: p });
    const isDone = isPartFinished(p);
    const oneByOne = finishesOneByOne(p);
    const on = p.finished.at(-1);
    return (
      <WorkRow
        key={p.id}
        state={isDone ? 'done' : p.id === nextPart ? 'now' : 'later'}
        title={p.name}
        sub={
          isDone
            ? `Finished ${dateShort(on!)} · ${money(p.id)}`
            : oneByOne
              ? `${p.finished.length} of ${p.count} finished`
              : partInfo(a, p)
        }
        value={p.count === null ? undefined : rupees(partPrice(a, p))}
        tag={p.count === null ? 'Not measured' : undefined}
        action={isDone ? undefined : p.count === null ? 'Measure' : oneByOne ? 'Finish one' : 'Mark finished'}
        onAction={open}
        onPress={open}
        last={i === a.parts.length - 1}
      />
    );
  };
  const extraRow = (x: ExtraWork, i: number) => (
    <WorkRow
      key={x.id}
      state={x.doneOn ? 'done' : x.agreedOn ? 'now' : 'later'}
      title={x.name}
      sub={
        x.agreedOn
          ? x.doneOn
            ? `Finished ${dateShort(x.doneOn)} · ${money(x.id)}`
            : `Agreed ${dateShort(x.agreedOn)}`
          : `Asked ${dateShort(x.askedOn)}`
      }
      value={rupees(x.price)}
      tag={x.agreedOn ? undefined : 'Not agreed'}
      action={x.agreedOn && !x.doneOn ? 'Mark finished' : undefined}
      onAction={() => setFinish({ kind: 'extra', extra: x })}
      onPress={() => navigation.navigate('ExtraWork', { personId, id: x.id })}
      last={i === a.extras.length - 1}
    />
  );
  const remove = () =>
    Alert.alert('Delete this agreement?', `Payments and bills of ${name} stay. This cannot be undone.`, [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          const files = agreementPhotos(a);
          saveAgreement(personId, () => undefined).then(
            () => {
              dropUnusedPhotos(files);
              navigation.goBack();
            },
            () => saveFailed(),
          );
        },
      },
    ]);
  const edit = () => navigation.navigate('EditAgreement', { personId });
  return (
    <Page
      title="Agreement"
      onBack={navigation.goBack}
      more={() => setMenu(true)}
      footer={
        b.due > 0 ? (
          <Btn
            title={`Pay ${rupees(b.due)}`}
            onPress={() => navigation.navigate('AddEntry', { personId, settle: true })}
            style={{ flex: 1 }}
          />
        ) : undefined
      }
    >
      <PriceCard label={`Agreed with ${name}`} price={worth.agreed} info={info} now={b.due} left={b.left} />
      {b.early > 0 && (
        <Note>{`You paid ${rupees(b.early)} more than the work marked finished. Is that work done? Mark it finished below.`}</Note>
      )}
      {a.pricing === 'items' ? (
        <>
          <Head title="Work items" right={`${progress.done} of ${progress.of} finished`} />
          <Card pad={0} style={{ paddingHorizontal: 14 }}>
            {a.parts.map(partRow)}
          </Card>
        </>
      ) : (
        <>
          <Head
            title="Payment steps"
            right="Edit"
            onRight={() => navigation.navigate('EditAgreement', { personId, page: 'steps' })}
          />
          <Card pad={0} style={{ paddingHorizontal: 14 }}>
            {a.steps.map(stepRow)}
          </Card>
        </>
      )}
      <Head title="Extra work" right="+ Add" onRight={() => navigation.navigate('ExtraWork', { personId })} />
      {a.extras.length > 0 ? (
        <Card pad={0} style={{ paddingHorizontal: 14 }}>
          {a.extras.map(extraRow)}
        </Card>
      ) : (
        <Note>Something new was asked for? Add it here and agree the price before the work starts.</Note>
      )}
      {!!a.note && (
        <>
          <Head title="Not in the price" right="Edit" onRight={edit} />
          <Note>{a.note}</Note>
        </>
      )}
      {a.quote.length > 0 && (
        <>
          <Head title="Quote" right="Tap to open" />
          <PhotoStrip photos={a.quote} />
        </>
      )}
      <FinishSheet
        personId={personId}
        name={name}
        agreement={a}
        balance={b}
        finish={finish}
        onClose={() => setFinish(null)}
      />
      <Menu
        open={menu}
        onClose={() => setMenu(false)}
        title="Agreement"
        items={[
          {
            icon: 'sheet',
            title: 'Change',
            sub: a.pricing === 'items' ? 'Items, prices and quote' : 'Price, steps and quote',
            onPress: edit,
          },
          {
            icon: 'phone',
            title: `Send to ${name}`,
            sub: 'A message with the price and steps',
            onPress: () => void Share.share({ message: agreementText(person, a) }).catch(() => {}),
          },
          { icon: 'other', title: 'Delete', onPress: remove },
        ]}
      />
    </Page>
  );
}
