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
import { C } from './theme';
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
  return (
    <Actionsheet isOpen={open} onClose={onClose}>
      <ActionsheetBackdrop />
      <ActionsheetContent
        style={{
          maxHeight: '85%',
          backgroundColor: C.ground,
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          paddingHorizontal: 18,
        }}
      >
        <ActionsheetDragIndicatorWrapper>
          <ActionsheetDragIndicator />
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
