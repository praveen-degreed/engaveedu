import React from 'react';
import { View } from 'react-native';
import { Pic } from '../icons/Icon';
import type { PicName } from '../icons/names';
import { Sub, T } from './Text';
import { Btn } from './Btn';

export function Empty({
  icon,
  title,
  text,
  action,
  onAction,
}: {
  icon: PicName;
  title: string;
  text: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={{ alignItems: 'center', padding: 28, gap: 8 }}>
      <Pic name={icon} size={88} />
      <T w="bold" size={18}>
        {title}
      </T>
      <Sub style={{ textAlign: 'center' }}>{text}</Sub>
      {!!action && onAction && (
        <Btn title={action} onPress={onAction} style={{ marginTop: 10, paddingHorizontal: 28 }} />
      )}
    </View>
  );
}
