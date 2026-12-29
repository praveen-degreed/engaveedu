import React, { useState } from 'react';
import { dateLong, today } from '../data/format';
import { DateSheet } from './DateSheet';
import { KV } from './KV';

/** A line with a date that opens the calendar. */
export function DateField({
  label,
  value,
  onChange,
  last,
}: {
  label: string;
  value: string;
  onChange: (iso: string) => void;
  last?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <KV k={label} v={value === today() ? 'Today' : dateLong(value)} last={last} onPress={() => setOpen(true)} />
      <DateSheet open={open} onClose={() => setOpen(false)} title={label} value={value} onPick={onChange} />
    </>
  );
}
