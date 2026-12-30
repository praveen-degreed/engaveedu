import React from 'react';
import { View } from 'react-native';
import {
  Actionsheet,
  ActionsheetBackdrop,
  ActionsheetContent,
  ActionsheetDragIndicator,
  ActionsheetDragIndicatorWrapper,
  ActionsheetScrollView,
} from '@/components/ui/actionsheet';
import { useLook } from './look';
import { T } from './Text';

export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const look = useLook();
  return (
    <Actionsheet isOpen={open} onClose={onClose}>
      <ActionsheetBackdrop />
      <ActionsheetContent
        style={{
          maxHeight: '85%',
          borderWidth: 0,
          backgroundColor: look.ground,
          borderTopLeftRadius: look.round(28),
          borderTopRightRadius: look.round(28),
          paddingHorizontal: 18,
        }}
      >
        <ActionsheetDragIndicatorWrapper>
          <ActionsheetDragIndicator style={{ backgroundColor: look.edge }} />
        </ActionsheetDragIndicatorWrapper>
        <T w="bold" size={19} style={{ alignSelf: 'flex-start', marginVertical: 10 }}>
          {title}
        </T>
        <ActionsheetScrollView style={{ width: '100%' }} keyboardShouldPersistTaps="handled">
          <View style={{ gap: 12, paddingBottom: 28 }}>{children}</View>
        </ActionsheetScrollView>
      </ActionsheetContent>
    </Actionsheet>
  );
}
