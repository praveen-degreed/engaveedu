import React from 'react';
import { View } from 'react-native';
import { categoryIcon } from '../../../icons/names';
import { Btn, PicChoice, Sheet, Sub } from '../../../ui/kit';

export function CategorySheet({
  open,
  onClose,
  value,
  names,
  onPick,
  onClear,
  onManage,
}: {
  open: boolean;
  onClose: () => void;
  value: string;
  names: string[];
  onPick: (name: string) => void;
  onClear?: () => void;
  onManage?: () => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Category">
      {onClear && !!value && (
        <Btn
          title="Show all categories"
          kind="soft"
          onPress={() => {
            onClear();
            onClose();
          }}
        />
      )}
      {!names.length && <Sub>There are no categories yet.</Sub>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: '2%', rowGap: 8 }}>
        {names.map((n) => (
          <PicChoice
            key={n}
            width="31.5%"
            icon={categoryIcon(n)}
            label={n}
            on={n === value}
            onPress={() => {
              onPick(n);
              onClose();
            }}
          />
        ))}
      </View>
      {onManage && (
        <Btn
          title="Add or change categories"
          kind="soft"
          onPress={() => {
            onClose();
            onManage();
          }}
        />
      )}
    </Sheet>
  );
}
