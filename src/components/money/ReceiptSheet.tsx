import * as Sharing from 'expo-sharing';
import React, { useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { dateLong, rupees } from '../../data/format';
import type { Entry } from '../../data/types';
import { Btn, KV, Sheet, Sub, T } from '../../ui';
import { LookOf } from '../../ui/look';
import { PAPER, PAPER_BAND } from '../../ui/looks';

/** Shows the receipt first, so the owner sees exactly what is sent. The private note is never on it. */
export function ReceiptSheet({
  open,
  onClose,
  entry: e,
  person,
  house,
}: {
  open: boolean;
  onClose: () => void;
  entry: Entry;
  person?: string;
  house: string;
}) {
  const paper = useRef<React.ComponentRef<typeof View>>(null);
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const share = async () => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert('Sharing is not available', 'This phone has no app that can share pictures.');
        return;
      }
      const uri = await captureRef(paper, { format: 'png', result: 'tmpfile', fileName: `receipt-${e.date}-` });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Share receipt' });
    } catch {
      Alert.alert('Could not share the receipt', 'Please try again. If it still fails, restart the app.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const lines = [
    { k: 'Date', v: dateLong(e.date) },
    ...(person ? [{ k: 'Paid to', v: person }] : []),
    { k: 'For', v: e.description || e.category },
    ...(e.method ? [{ k: 'Method', v: e.method }] : []),
  ];
  return (
    <Sheet open={open} onClose={onClose} title="Share receipt">
      <LookOf look={PAPER}>
        <View ref={paper} collapsable={false} style={s.paper}>
          <View style={s.top}>
            <T w="semi" size={16} color={PAPER_BAND.ink}>
              {house || 'My house'}
            </T>
            <Sub color={PAPER_BAND.sub}>Payment receipt</Sub>
          </View>
          <View style={{ alignItems: 'center', paddingVertical: 18 }}>
            <Sub>Amount paid</Sub>
            <T w="bold" size={34} numberOfLines={1} adjustsFontSizeToFit>
              {rupees(e.amount)}
            </T>
          </View>
          <View style={{ paddingHorizontal: 18 }}>
            {lines.map((l, i) => (
              <KV key={l.k} k={l.k} last={i === lines.length - 1}>
                <T w="semi" style={{ textAlign: 'right', flexShrink: 1 }}>
                  {l.v}
                </T>
              </KV>
            ))}
          </View>
          <Sub size={12} style={{ textAlign: 'center', paddingVertical: 14 }}>
            Recorded by the house owner in EngaVeedu
          </Sub>
        </View>
      </LookOf>
      <Btn title="Share picture" onPress={share} busy={busy} />
    </Sheet>
  );
}
const s = StyleSheet.create({
  paper: { backgroundColor: PAPER.card, borderWidth: 1, borderColor: PAPER.line },
  top: { backgroundColor: PAPER_BAND.bg, paddingHorizontal: 18, paddingVertical: 16 },
});
