import React, { useState } from 'react';
import { plain } from '../../data/agreement';
import { cleanName, parseNumber } from '../../data/input';
import type { PayStep } from '../../data/types';
import { Btn, Card, Field, KeyboardSpace, Sheet, Toggle } from '../../ui';

/** Adds or changes one payment step. */
export function StepSheet({
  step,
  isNew,
  rest,
  onClose,
  onSave,
  onRemove,
}: {
  /** null: closed */ step: PayStep | null;
  isNew: boolean;
  /** percent the other steps leave for this one */ rest: number;
  onClose: () => void;
  onSave: (s: PayStep) => void;
  onRemove: () => void;
}) {
  return (
    <Sheet open={!!step} onClose={onClose} title={isNew ? 'Add a step' : 'Change the step'}>
      {step && <StepForm key={step.id} step={step} isNew={isNew} rest={rest} onSave={onSave} onRemove={onRemove} />}
      <KeyboardSpace />
    </Sheet>
  );
}

function StepForm({
  step,
  isNew,
  rest,
  onSave,
  onRemove,
}: {
  step: PayStep;
  isNew: boolean;
  rest: number;
  onSave: (s: PayStep) => void;
  onRemove: () => void;
}) {
  const [name, setName] = useState(step.name);
  const [percent, setPercent] = useState(step.percent ? String(step.percent) : '');
  const [kind, setKind] = useState(step.kind);
  const [tried, setTried] = useState(false);
  const p = parseNumber(percent) ?? 0;
  const isFine = p > 0 && p <= 100;
  const save = () => {
    setTried(true);
    if (cleanName(name) && isFine) onSave({ ...step, name: cleanName(name), percent: p, kind });
  };
  return (
    <>
      <Field
        label="When is it paid?"
        value={name}
        onChangeText={setName}
        placeholder="Roof finished"
        maxLength={60}
        error={tried && !cleanName(name) ? 'Type when it is paid.' : undefined}
      />
      <Field
        label="Percent of the price"
        value={percent}
        onChangeText={setPercent}
        keyboardType="decimal-pad"
        hint={rest > 0 ? `The other steps leave ${plain(rest)}%.` : undefined}
        error={tried && !isFine ? 'Type a number from 1 to 100.' : undefined}
      />
      <Card pad={0} style={{ paddingHorizontal: 14 }}>
        <Toggle
          label="Paid before the work starts"
          text="An advance"
          value={kind === 'advance'}
          onChange={(on) => setKind(on ? 'advance' : 'work')}
        />
        <Toggle
          label="Hold back until the end"
          text="Pay it after everything is checked"
          value={kind === 'last'}
          onChange={(on) => setKind(on ? 'last' : 'work')}
          last
        />
      </Card>
      <Btn title={isNew ? 'Add' : 'Done'} onPress={save} />
      {!isNew && <Btn title="Remove" kind="danger" onPress={onRemove} />}
    </>
  );
}
