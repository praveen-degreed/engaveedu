import React from 'react';
import { rupees } from '../../../data/format';
import type { Entry } from '../../../data/types';
import { categoryIcon } from '../../../icons/names';
import { Row } from '../../../ui/kit';

export const EntryRow = React.memo(function EntryRow({
  entry: e,
  person,
  when,
  onOpen,
  last,
}: {
  entry: Entry;
  person?: string;
  when?: string;
  onOpen: (id: string) => void;
  last?: boolean;
}) {
  const sub = [when, person, e.method].filter(Boolean).join(' · ') || e.category;
  return (
    <Row
      icon={categoryIcon(e.category)}
      title={e.description || e.category || 'No description'}
      sub={sub}
      last={last}
      value={rupees(e.kind === 'return' ? -e.amount : e.amount)}
      tag={
        e.kind === 'bill'
          ? { tone: 'warn', text: 'Bill' }
          : e.kind === 'return'
            ? { tone: 'ok', text: 'Return' }
            : undefined
      }
      onPress={() => onOpen(e.id)}
    />
  );
});
