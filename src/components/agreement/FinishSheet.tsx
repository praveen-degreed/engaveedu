import React, { useRef, useState } from 'react';
import { finishesOneByOne, isPartFinished, partPrice, unitOf, worthOf } from '../../data/agreement';
import { dateLong, rupees, today } from '../../data/format';
import { parseNumber, round2 } from '../../data/input';
import type { Balance } from '../../data/ledger';
import { saveAgreement } from '../../data/store';
import type { AgreedPart, Agreement, ExtraWork, PayStep } from '../../data/types';
import { useEntryPhotos } from '../../screens/add-entry/useEntryPhotos';
import { Btn, Card, DateField, Field, Head, KeyboardSpace, KV, Note, saveFailed, say, Sheet } from '../../ui';
import { PhotoStrip } from '../money/PhotoStrip';

export type Finish =
  | { kind: 'step'; step: PayStep; amount: number }
  | { kind: 'part'; part: AgreedPart }
  | { kind: 'extra'; extra: ExtraWork };

interface Shared {
  personId: string;
  name: string;
  agreement: Agreement;
  balance: Balance;
  onClose: () => void;
}
const nameOf = (f: Finish) => (f.kind === 'step' ? f.step.name : f.kind === 'part' ? f.part.name : f.extra.name);

/** Marks work as finished, or measures it. Finishing never pays anything; it only changes what can be paid. */
export function FinishSheet({ finish, ...p }: Shared & { finish: Finish | null }) {
  return (
    <Sheet open={!!finish} onClose={p.onClose} title={finish ? nameOf(finish) : ''}>
      {finish?.kind === 'part' && finish.part.count === null ? (
        <Measure {...p} part={finish.part} />
      ) : finish ? (
        <FinishForm {...p} finish={finish} />
      ) : null}
      <KeyboardSpace />
    </Sheet>
  );
}

function useSave({ personId, onClose }: Shared) {
  const saving = useRef(false);
  const [busy, setBusy] = useState(false);
  const save = async (change: (a: Agreement) => Agreement, done: string) => {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    try {
      await saveAgreement(personId, (a) => a && change(a));
      say(done);
      onClose();
    } catch {
      saveFailed();
      setBusy(false);
    } finally {
      saving.current = false;
    }
  };
  return { busy, save };
}

function Measure(p: Shared & { part: AgreedPart }) {
  const { part } = p;
  const { busy, save } = useSave(p);
  const [typed, setTyped] = useState('');
  const [tried, setTried] = useState(false);
  const count = parseNumber(typed) || 0;
  const unit = unitOf(part.unit);
  const press = () => {
    setTried(true);
    if (count)
      void save(
        (a) => ({ ...a, parts: a.parts.map((x) => (x.id === part.id ? { ...x, count } : x)) }),
        'Measurement saved',
      );
  };
  return (
    <>
      <Field
        label={unit.count}
        value={typed}
        onChangeText={setTyped}
        keyboardType="decimal-pad"
        error={tried && !count ? 'Type a number.' : undefined}
      />
      <Card pad={0} style={{ paddingHorizontal: 14 }}>
        <KV k="Rate" v={`${rupees(part.rate)} ${unit.one}`} />
        <KV k="Comes to" v={rupees(round2(count * part.rate))} last />
      </Card>
      <Note>Measure it together before you pay.</Note>
      <Btn title="Save" onPress={press} busy={busy} />
    </>
  );
}

function FinishForm(p: Shared & { finish: Finish }) {
  const { finish: f, agreement, balance: b, name } = p;
  const { busy, save } = useSave(p);
  const oneByOne = f.kind === 'part' && finishesOneByOne(f.part);
  const doneOn =
    f.kind === 'step'
      ? f.step.doneOn
      : f.kind === 'extra'
        ? f.extra.doneOn
        : isPartFinished(f.part)
          ? f.part.finished.at(-1)!
          : '';
  const [date, setDate] = useState(today());
  const [photos, setPhotos] = useState(f.kind === 'step' ? f.step.photos : []);
  const taking = useEntryPhotos(photos, (n) => setPhotos((o) => [...o, n]));

  /** The agreement with this work finished on a day, or not finished any more with ''. */
  const after = (a: Agreement, day: string): Agreement => {
    if (f.kind === 'step')
      return { ...a, steps: a.steps.map((x) => (x.id === f.step.id ? { ...x, doneOn: day, photos } : x)) };
    if (f.kind === 'extra')
      return { ...a, extras: a.extras.map((x) => (x.id === f.extra.id ? { ...x, doneOn: day } : x)) };
    const finished = day ? [...f.part.finished, day] : f.part.finished.slice(0, -1);
    return { ...a, parts: a.parts.map((x) => (x.id === f.part.id ? { ...x, finished } : x)) };
  };
  const amount =
    f.kind === 'step'
      ? f.amount
      : f.kind === 'extra'
        ? f.extra.price
        : round2(partPrice(agreement, f.part) / (oneByOne ? f.part.count! : 1));
  const due = Math.max(
    0,
    round2(worthOf(after(agreement, date)).finished - worthOf(agreement).finished + b.finished - b.against),
  );
  const undo = f.kind === 'part' && oneByOne ? f.part.finished.length > 0 : !!doneOn;
  return (
    <>
      <Card pad={0} style={{ paddingHorizontal: 14 }}>
        <KV k={oneByOne ? 'For one' : 'Amount'} v={rupees(amount)} />
        {doneOn ? (
          <KV k="Finished on" v={dateLong(doneOn)} last />
        ) : (
          <DateField label="Finished on" value={date} onChange={setDate} last />
        )}
      </Card>
      {f.kind === 'step' && (
        <>
          <Head title="Photos of the work" right="optional" />
          <PhotoStrip
            photos={photos}
            onAdd={() => taking.ask('Photo of the work')}
            onRemove={(n) => setPhotos((o) => o.filter((x) => x !== n))}
          />
        </>
      )}
      {doneOn ? (
        f.kind === 'step' &&
        photos.join() !== f.step.photos.join() && (
          <Btn
            title="Save photos"
            busy={busy || taking.busy}
            onPress={() => void save((a) => after(a, doneOn), 'Saved')}
          />
        )
      ) : (
        <>
          <Note>{`You then owe ${name} ${rupees(due)}. Nothing is paid by itself.`}</Note>
          <Btn
            title={oneByOne ? 'Yes, one is finished' : 'Yes, it is finished'}
            busy={busy || taking.busy}
            onPress={() => void save((a) => after(a, date), 'Marked as finished')}
          />
        </>
      )}
      {undo && (
        <Btn
          title={oneByOne ? 'Take the last one back' : 'It is not finished'}
          kind="soft"
          busy={busy}
          onPress={() => void save((a) => after(a, ''), 'Changed')}
        />
      )}
    </>
  );
}
