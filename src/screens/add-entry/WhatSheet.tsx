import React from 'react';
import { View } from 'react-native';
import { rupees } from '../../data/format';
import { stagesOf } from '../../data/stages';
import type { AppData } from '../../data/types';
import { categoryIcon } from '../../icons/names';
import { Btn, Card, Chips, Field, Head, KeyboardSpace, PicChoice, Sheet, Sub } from '../../ui';
import type { Form, readForm } from './form';

interface FormProps {
  form: Form;
  read: ReturnType<typeof readForm>;
  onChange: (ch: Partial<Form>) => void;
  onQuantity: (ch: Partial<Pick<Form, 'qty' | 'rate'>>) => void;
}

/** What it was for: description, category, stage of the house, and quantity for material. */
export function WhatSheet({
  open,
  onClose,
  d,
  first,
  quick,
  guessed,
  onCategory,
  onAllCategories,
  ...p
}: FormProps & {
  open: boolean;
  onClose: () => void;
  d: AppData;
  /** the form as it opened */
  first: Form;
  quick: string[];
  /** the category was filled in by the app */
  guessed: boolean;
  onCategory: (name: string) => void;
  onAllCategories: () => void;
}) {
  const { form, read, onChange } = p;
  const stages = stagesOf(d.house);
  // The stage the form opened with comes first.
  const inOrder = [...stages].sort((a, b) => Number(b.id === first.stageId) - Number(a.id === first.stageId));
  return (
    <Sheet open={open} onClose={onClose} title="What was it for?">
      <Field
        label="Description (optional)"
        value={form.description}
        onChangeText={(description) => onChange({ description })}
        placeholder="Like Cement 50 bags"
        maxLength={Math.max(200, first.description.length)}
      />
      <Head title="Category" right={guessed && read.category ? 'Picked for you' : undefined} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {quick.map((c) => (
          <PicChoice
            key={c}
            flex
            icon={categoryIcon(c)}
            label={c}
            on={c === read.category}
            onPress={() => onCategory(c)}
          />
        ))}
        <PicChoice flex icon="other" label={`All ${d.categories.length}`} onPress={onAllCategories} />
      </View>
      {stages.length > 0 && (
        <>
          <Head title="Stage of the house" />
          <Chips
            value={read.stage?.id ?? ''}
            options={[...inOrder.map((x) => ({ value: x.id, label: x.name })), { value: '', label: 'No stage' }]}
            onChange={(id) => onChange({ stageId: id || null })}
          />
        </>
      )}
      {read.showQty && <Quantity {...p} />}
      <Btn title="Done" onPress={onClose} />
      <KeyboardSpace />
    </Sheet>
  );
}

function Quantity({ form, read, onChange, onQuantity }: FormProps) {
  const { amount, product } = read;
  return (
    <Card style={{ gap: 10 }}>
      <Head title="Quantity and rate" right="Optional" />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Field
            label="Quantity"
            value={form.qty}
            onChangeText={(qty) => onQuantity({ qty })}
            keyboardType="decimal-pad"
            placeholder="50"
            maxLength={9}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Field
            label="Unit"
            value={form.unit}
            onChangeText={(unit) => onChange({ unit })}
            placeholder="bags"
            maxLength={12}
            autoCapitalize="none"
          />
        </View>
        <View style={{ flex: 1 }}>
          <Field
            label="Rate ₹"
            value={form.rate}
            onChangeText={(rate) => onQuantity({ rate })}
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
  );
}
