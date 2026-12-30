import React from 'react';
import { View } from 'react-native';
import { remindLater, useUpdate } from '../../update/check';
import { Bar, Btn, Card, Row } from '../../ui';
import { useInstall } from './useInstall';

/** Tells that a newer version is ready. Hidden once Later is tapped, until the next version. */
export function UpdateCard() {
  const u = useUpdate();
  const { percent, isReady, busy, press } = useInstall(u);
  if (!u || (u.hidden && percent === null)) return null;
  const size = u.size ? ` · ${Math.ceil(u.size / 1e6)} MB` : '';
  return (
    <Card style={{ gap: 12 }}>
      <Row
        icon="phone"
        title={
          percent !== null ? `Downloading ${percent}%` : isReady ? 'New version is downloaded' : 'New version is ready'
        }
        sub={
          percent !== null
            ? 'You can keep using the app'
            : isReady
              ? 'The app closes. Then open it again.'
              : `EngaVeedu ${u.version}${size}. Your data stays.`
        }
        last
      />
      {percent !== null ? (
        <Bar value={percent} of={100} />
      ) : (
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Btn title="Later" kind="soft" onPress={remindLater} style={{ flex: 1 }} />
          <Btn title={isReady ? 'Install now' : 'Update'} busy={busy} onPress={press} style={{ flex: 1 }} />
        </View>
      )}
    </Card>
  );
}
