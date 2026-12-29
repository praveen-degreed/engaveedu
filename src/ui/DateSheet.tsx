import React from 'react';
import { View } from 'react-native';
import { yesterday } from '../data/days';
import { today } from '../data/format';
import { Btn } from './Btn';
import { Calendar } from './Calendar';
import { Sheet } from './Sheet';

/** Pick a day. `latest` turns later days off, for things that already happened. */
export function DateSheet({
  open,
  onClose,
  value,
  onPick,
  title = 'Which day?',
  latest,
}: {
  open: boolean;
  onClose: () => void;
  value: string;
  onPick: (iso: string) => void;
  title?: string;
  latest?: string;
}) {
  const pick = (iso: string) => {
    onPick(iso);
    onClose();
  };
  const quick = (label: string, iso: string) => (
    <Btn title={label} kind={value === iso ? 'main' : 'soft'} onPress={() => pick(iso)} style={{ flex: 1 }} />
  );
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {quick('Today', today())}
        {quick('Yesterday', yesterday())}
      </View>
      <Calendar value={value} onPick={pick} latest={latest} />
    </Sheet>
  );
}
