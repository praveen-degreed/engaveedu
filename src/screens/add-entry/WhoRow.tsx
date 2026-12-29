import React from 'react';
import { View } from 'react-native';
import { categoryIcon } from '../../icons/names';
import { PicChoice } from '../../ui';
import type { PayTile } from './form';

/** One tap for the people and things paid most often. A new house has none, and shows categories here instead. */
export function WhoRow({
  tiles,
  isOn,
  onTile,
  categories,
  category,
  onCategory,
  onMore,
}: {
  tiles: PayTile[];
  isOn: (x: PayTile) => boolean;
  onTile: (x: PayTile) => void;
  categories: string[];
  category: string;
  onCategory: (name: string) => void;
  onMore: () => void;
}) {
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {tiles.map((x) => (
        <PicChoice key={x.id} flex icon={x.icon} label={x.label} on={isOn(x)} onPress={() => onTile(x)} />
      ))}
      {!tiles.length &&
        categories.map((c) => (
          <PicChoice key={c} flex icon={categoryIcon(c)} label={c} on={c === category} onPress={() => onCategory(c)} />
        ))}
      <PicChoice flex icon="people" label={tiles.length ? 'More' : 'Person'} onPress={onMore} />
    </View>
  );
}
