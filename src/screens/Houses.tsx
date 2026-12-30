import React, { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import {
  bringHouse,
  bringSavedCopy,
  dropSavedCopy,
  eraseAll,
  lookInDrive,
  PROBLEM,
  savedCopy,
  statusLine,
  useBackup,
} from '../backup/manager';
import type { Found } from '../backup/sync';
import { rupees, when } from '../data/format';
import { totalSpent } from '../data/ledger';
import { getData, getHouses, readHouse, switchHouse, useCurrentHouse, useData } from '../data/store';
import { Btn, Card, Head, Page, Row, showError, Sub, T } from '../ui';
import { type Props, restart } from '../ui/nav';
import { useLook } from '../ui/look';

const count = (n: number) => `${n} ${n === 1 ? 'entry' : 'entries'}`;
interface Line {
  id: string;
  name: string;
  entries: number;
  spent: number;
}
export function Houses({ navigation }: Props<'Houses'>) {
  const look = useLook();
  const b = useBackup();
  const d = useData();
  const current = useCurrentHouse();
  const [list, setList] = useState<Line[]>([]);
  const [old, setOld] = useState(savedCopy);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let on = true;
    void (async () => {
      const out: Line[] = [];
      for (const h of getHouses().list) {
        const x = await readHouse(h.id);
        out.push({ id: h.id, name: x.house.name || 'My house', entries: x.entries.length, spent: totalSpent(x) });
      }
      if (on) setList(out);
    })().catch((e) => showError('Could not read your houses', e));
    return () => {
      on = false;
    };
  }, [d]);
  useEffect(() => {
    void lookInDrive();
  }, []);
  const go = () => restart(navigation, getData().house.ready);
  const work = async (title: string, f: () => Promise<boolean>) => {
    if (busy) return;
    setBusy(true);
    try {
      if (await f()) go();
    } catch (e) {
      showError(title, e);
    } finally {
      setBusy(false);
    }
  };
  const open = (id: string) =>
    id === current
      ? navigation.goBack()
      : void work('Could not open this house', async () => {
          await switchHouse(id);
          return true;
        });
  const add = (f: Found) => void work('Could not add this house', () => bringHouse(f));
  const drop = () =>
    Alert.alert('Delete this copy?', 'It is only on this phone and cannot be brought back.', [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          try {
            dropSavedCopy();
            setOld(null);
          } catch (e) {
            showError('Not deleted', e);
          }
        },
      },
    ]);
  const erase = () =>
    Alert.alert(
      'Erase everything on this phone?',
      `${list.length === 1 ? 'Your house' : `All ${list.length} houses`}, with all entries and photos, will be deleted from this phone, and Google will be disconnected.\n\n${b.on ? 'Folders in your Google Drive stay there. Changes that were not backed up yet will be lost.' : 'Backup is off, so what is not in your Drive cannot be brought back.'}`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Continue',
          style: 'destructive',
          onPress: () =>
            Alert.alert('Are you sure?', 'This cannot be undone.', [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Erase everything',
                style: 'destructive',
                onPress: () => void work('Could not erase everything', eraseAll),
              },
            ]),
        },
      ],
    );
  return (
    <Page
      title="Houses"
      onBack={navigation.goBack}
      footer={
        <Btn title="Add a house" onPress={() => navigation.navigate('Start', { add: true })} style={{ flex: 1 }} />
      }
    >
      {!!b.problem && (
        <View style={{ backgroundColor: look.badBg, borderRadius: look.round(16), padding: 14 }}>
          <T size={14} color={look.bad} accessibilityLiveRegion="polite">
            {PROBLEM[b.problem]}
          </T>
        </View>
      )}
      <Head title="On this phone" />
      <Card pad={0} style={{ paddingHorizontal: 14 }}>
        {list.map((h, i) => (
          <Row
            key={h.id}
            icon="site"
            title={h.name}
            sub={`${count(h.entries)} · ${rupees(h.spent)}`}
            tag={
              h.id === current
                ? { tone: 'ok', text: 'Open' }
                : b.clash[h.id]
                  ? { tone: 'warn', text: statusLine(b, h.id).tag }
                  : undefined
            }
            onPress={() => open(h.id)}
            last={i === list.length - 1}
          />
        ))}
      </Card>
      {old && (
        <>
          <Head title="Saved before a restore" />
          <Card style={{ gap: 12 }}>
            <Row
              icon="phone"
              title={old.data.house.name || 'My house'}
              sub={`${count(old.data.entries.length)} · ${rupees(totalSpent(old.data))}`}
              last
            />
            <Sub>{`This was on the phone until ${when(old.at)}, when a backup replaced it.`}</Sub>
            <Btn title="Add it back" busy={busy} onPress={() => void work('Could not add it back', bringSavedCopy)} />
            <Btn kind="soft" title="Delete this copy" onPress={drop} />
          </Card>
        </>
      )}
      {b.found.length > 0 && (
        <>
          <Head title="Only in your Google Drive" />
          {b.found.map((f) => (
            <Card key={f.folder} style={{ gap: 12 }}>
              <Row icon="cloud" title={f.house || 'My house'} sub={`${count(f.entries)} · ${when(f.at)}`} last />
              <Btn kind="soft" title="Add to this phone" busy={busy || !!b.busy} onPress={() => add(f)} />
            </Card>
          ))}
          <Sub>It is added as one more house. The houses on this phone stay as they are.</Sub>
        </>
      )}
      <Head title="More" />
      <Card pad={0} style={{ paddingHorizontal: 14 }}>
        <Row
          icon="cloud"
          title="Google Drive backup"
          sub={b.on ? b.email : 'Off'}
          onPress={() => navigation.navigate('Backup')}
          last
        />
      </Card>
      <Btn kind="danger" title="Erase everything on this phone" onPress={erase} busy={busy || !!b.busy} />
    </Page>
  );
}
