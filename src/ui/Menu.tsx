import React from 'react';
import type { PicName } from '../icons/names';
import { Sheet } from './Sheet';
import { Card } from './Card';
import { Row } from './Row';

/** Less used actions, behind the three dots. */
export function Menu({
  open,
  onClose,
  title,
  items,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  items: { icon: PicName; title: string; sub?: string; onPress: () => void }[];
}) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <Card pad={2} style={{ paddingHorizontal: 14 }}>
        {items.map((x, i) => (
          <Row
            key={x.title}
            icon={x.icon}
            title={x.title}
            sub={x.sub}
            onPress={() => {
              onClose();
              x.onPress();
            }}
            last={i === items.length - 1}
          />
        ))}
      </Card>
    </Sheet>
  );
}
