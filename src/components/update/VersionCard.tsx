import React, { useState } from 'react';
import { openUpdate } from './openUpdate';
import { checkNow, getUpdate, useUpdate, version } from '../../update/check';
import { Btn, Card, KV, say, showError } from '../../ui';

/** The version on this phone, and a way to look for a newer one. */
export function VersionCard() {
  const u = useUpdate();
  const [busy, setBusy] = useState(false);
  const look = async () => {
    setBusy(true);
    try {
      await checkNow();
      if (!getUpdate()) say('You have the latest version');
    } catch {
      showError('Could not check', new Error('Check your internet, then try again.'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card style={{ gap: 12 }}>
      <KV k="Version on this phone" v={version} last />
      {u ? (
        <Btn title={`Update to ${u.version}`} onPress={() => openUpdate(u)} />
      ) : (
        <Btn title="Check for a new version" kind="soft" busy={busy} onPress={look} />
      )}
    </Card>
  );
}
