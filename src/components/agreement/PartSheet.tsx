import React, { useState } from 'react';
import { View } from 'react-native';
import { UNITS, unitOf } from '../../data/agreement';
import { rupees } from '../../data/format';
import { cleanName, parseNumber, round2 } from '../../data/input';
import { newId } from '../../data/store';
import type { AgreedPart, Pricing, Unit } from '../../data/types';
import { Btn, Card, Chips, Field, KeyboardSpace, KV, Segments, Sheet, Toggle } from '../../ui';

const text = (n?: number | null) => (n ? String(n) : '');

/** Adds or changes one room, window or work item. */
export function PartSheet({
  part,
  isNew,
  pricing,
  rate,
  onClose,
  onSave,
  onRemove,
}: {
  /** null: closed */ part: AgreedPart | null;
  isNew: boolean;
  pricing: Exclude<Pricing, 'stages'>;
  /** for one sq ft, when priced by size */ rate: number;
  onClose: () => void;
  onSave: (p: AgreedPart) => void;
  onRemove: () => void;
}) {
  const bySize = pricing === 'size';
  return (
    <Sheet
      open={!!part}
      onClose={onClose}
      title={isNew ? (bySize ? 'Add a room or piece' : 'Add an item') : part?.name || 'Change'}
    >
      {part && (
        <PartForm
          key={part.id}
          part={part}
          isNew={isNew}
          bySize={bySize}
          rate={rate}
          onSave={onSave}
          onRemove={onRemove}
        />
      )}
      <KeyboardSpace />
    </Sheet>
  );
}

function PartForm({
  part,
  isNew,
  bySize,
  rate,
  onSave,
  onRemove,
}: {
  part: AgreedPart;
  isNew: boolean;
  bySize: boolean;
  rate: number;
  onSave: (p: AgreedPart) => void;
  onRemove: () => void;
}) {
  const [name, setName] = useState(part.name);
  const [by, setBy] = useState<'sides' | 'area'>(part.size && !part.sides ? 'area' : 'sides');
  const [length, setLength] = useState(text(part.sides?.[0]));
  const [width, setWidth] = useState(text(part.sides?.[1]));
  const [area, setArea] = useState(text(part.size));
  const [unit, setUnit] = useState<Unit>(part.unit);
  const [count, setCount] = useState(isNew ? '1' : text(part.count));
  const [price, setPrice] = useState(text(part.rate));
  const [isLater, setIsLater] = useState(!isNew && part.count === null);
  const [tried, setTried] = useState(false);

  const read = (t: string) => parseNumber(t) || 0;
  const [l, w] = [read(length), read(width)];
  const size = by === 'sides' ? round2(l * w) : read(area);
  const many = read(count);
  const each = read(price);
  const canWait = !bySize && unit !== 'item';
  const later = canWait && isLater;
  const need = (isFine: boolean) => (tried && !isFine ? 'Type a number.' : undefined);
  const isReady =
    !!cleanName(name) && (bySize ? size > 0 && many > 0 && Number.isInteger(many) : each > 0 && (later || many > 0));
  const save = () => {
    setTried(true);
    if (!isReady) return;
    onSave({
      id: part.id || newId(),
      name: cleanName(name),
      unit: bySize ? 'sqft' : unit,
      count: later ? null : many,
      rate: bySize ? 0 : each,
      ...(bySize ? { size, ...(by === 'sides' ? { sides: [l, w] as [number, number] } : {}) } : {}),
      finished: later ? [] : part.finished,
    });
  };
  return (
    <>
      <Field
        label="Name"
        value={name}
        onChangeText={setName}
        placeholder={bySize ? 'Hall, bedroom, kitchen window' : 'Ground floor bathroom'}
        autoCapitalize="sentences"
        maxLength={80}
        error={tried && !cleanName(name) ? 'Type a name.' : undefined}
      />
      {bySize ? (
        <>
          <Segments
            value={by}
            onChange={setBy}
            options={[
              { value: 'sides', label: 'Length and width' },
              { value: 'area', label: 'I know the sq ft' },
            ]}
          />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {by === 'sides' ? (
              <>
                <View style={{ flex: 1 }}>
                  <Field
                    label="Length, ft"
                    value={length}
                    onChangeText={setLength}
                    keyboardType="decimal-pad"
                    error={need(l > 0)}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Field
                    label="Width, ft"
                    value={width}
                    onChangeText={setWidth}
                    keyboardType="decimal-pad"
                    error={need(w > 0)}
                  />
                </View>
              </>
            ) : (
              <View style={{ flex: 2 }}>
                <Field
                  label="Sq ft of one"
                  value={area}
                  onChangeText={setArea}
                  keyboardType="decimal-pad"
                  error={need(size > 0)}
                />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Field
                label="How many"
                value={count}
                onChangeText={setCount}
                keyboardType="number-pad"
                error={need(many > 0 && Number.isInteger(many))}
              />
            </View>
          </View>
        </>
      ) : (
        <>
          <Chips value={unit} onChange={setUnit} options={UNITS.map(({ value, label }) => ({ value, label }))} />
          <Field
            label={`Price ${unitOf(unit).one}, in rupees`}
            value={price}
            onChangeText={setPrice}
            keyboardType="decimal-pad"
            error={need(each > 0)}
          />
          {canWait && (
            <Card pad={0} style={{ paddingHorizontal: 14 }}>
              <Toggle
                label="Measure later"
                text="Nothing is owed for it until you measure it"
                value={isLater}
                onChange={setIsLater}
                last
              />
            </Card>
          )}
          {!later && (
            <Field
              label={unitOf(unit).count}
              value={count}
              onChangeText={setCount}
              keyboardType="decimal-pad"
              error={need(many > 0)}
            />
          )}
        </>
      )}
      <Card pad={0} style={{ paddingHorizontal: 14 }}>
        {bySize && <KV k="Size" v={`${round2(size * many)} sq ft`} />}
        <KV k="Comes to" v={later ? 'Measure later' : rupees(round2(bySize ? size * many * rate : each * many))} last />
      </Card>
      <Btn title={isNew ? 'Add' : 'Done'} onPress={save} />
      {!isNew && <Btn title="Remove" kind="danger" onPress={onRemove} />}
    </>
  );
}
