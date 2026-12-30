import React from 'react';
import { View } from 'react-native';
import { openUpdate } from './openUpdate';
import { remindLater, useUpdate } from '../../update/check';
import { Btn, Card, Row } from '../../ui';

/** Tells that a newer version is ready. Hidden once Later is tapped, until the next version. */
export function UpdateCard() {
  const u = useUpdate();
  if (!u || u.hidden) return null;
  return (
    <Card style={{ gap: 12 }}>
      <Row icon="phone" title="New version is ready" sub={`EngaVeedu ${u.version}. Your data stays.`} last />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Btn title="Later" kind="soft" onPress={remindLater} style={{ flex: 1 }} />
        <Btn title="Update" onPress={() => openUpdate(u)} style={{ flex: 1 }} />
      </View>
    </Card>
  );
}
