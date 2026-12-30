import React, { useState } from 'react';
import { checkNow, getUpdate, useUpdate, version } from '../../update/check';
import { Bar, Btn, Card, KV, say, showError, Sub } from '../../ui';
import { useInstall } from './useInstall';

/** The version on this phone, and a way to look for a newer one. */
export function VersionCard() {
  const u = useUpdate();
  const update = useInstall(u);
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
      {u && update.percent !== null ? (
        <>
          <Sub>{`Downloading ${u.version} · ${update.percent}%`}</Sub>
          <Bar value={update.percent} of={100} />
        </>
      ) : u ? (
        <>
          {update.isReady && <Sub>The app closes. Then open it again.</Sub>}
          <Btn
            title={`${update.isReady ? 'Install' : 'Update to'} ${u.version}`}
            busy={update.busy}
            onPress={update.press}
          />
        </>
      ) : (
        <Btn title="Check for a new version" kind="soft" busy={busy} onPress={look} />
      )}
    </Card>
  );
}
