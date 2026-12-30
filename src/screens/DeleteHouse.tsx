import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { deleteHouse, getBackup, isBackedUp, PROBLEM, useBackup } from '../backup/manager';
import { photosOf } from '../data/allPhotos';
import { when } from '../data/format';
import { getData, useCurrentHouse, useData } from '../data/store';
import { Btn, Card, Field, KV, Page, Segments, Sub, T } from '../ui';
import { type Props, restart } from '../ui/nav';
import { useLook } from '../ui/look';

const plain = (t: string) => t.trim().replace(/\s+/g, ' ').toLowerCase();
export function DeleteHouse({ navigation }: Props<'DeleteHouse'>) {
  const look = useLook();
  const b = useBackup();
  const id = useCurrentHouse();
  const d = useData();
  const [typed, setTyped] = useState('');
  const [tried, setTried] = useState(false);
  const [from, setFrom] = useState<'phone' | 'both'>('phone');
  const name = d.house.name || 'My house';
  const link = b.links[id];
  const canDrive = b.on && !!link && !b.clash[id];
  const both = canDrive && from === 'both';
  const safe = b.on && isBackedUp();
  const photos = photosOf(d).length;
  const right = plain(typed) === plain(name);
  const go = async () => {
    setTried(true);
    if (!right) return;
    if (await deleteHouse(id, both)) restart(navigation, getData().house.ready);
    else
      Alert.alert(
        'Not deleted',
        getBackup().problem
          ? PROBLEM[getBackup().problem as keyof typeof PROBLEM]
          : 'A backup is running. Try again in a moment.',
      );
  };
  return (
    <Page
      title="Delete this house"
      onBack={navigation.goBack}
      footer={
        <>
          <Btn kind="soft" title="Cancel" onPress={navigation.goBack} style={{ flex: 1 }} />
          <Btn kind="danger" title="Delete" busy={!!b.busy} onPress={() => void go()} style={{ flex: 1 }} />
        </>
      }
    >
      <Card pad={0} style={{ paddingHorizontal: 14 }}>
        <KV k="House" v={name} />
        <KV k="Entries" v={String(d.entries.length)} />
        <KV k="People" v={String(d.people.length)} />
        <KV k="Photos" v={String(photos)} />
        <KV k="Last backup" v={link?.at ? when(link.at) : 'Never'} last />
      </Card>
      {canDrive && (
        <>
          <Segments
            value={from}
            onChange={setFrom}
            options={[
              { value: 'phone', label: 'From this phone' },
              { value: 'both', label: 'Phone and Drive' },
            ]}
          />
          <Sub>
            {both
              ? 'Its folder goes to the bin in your Google Drive. You can take it back from there for 30 days.'
              : 'Its folder stays in your Google Drive. You can add the house again from Houses.'}
          </Sub>
        </>
      )}
      {!both && !safe && (
        <View style={{ backgroundColor: look.badBg, borderRadius: look.round(16), padding: 14 }}>
          <T size={14} color={look.bad}>
            {link?.at
              ? 'Some changes are not in the backup. They will be lost.'
              : 'This house has no backup. It cannot be brought back.'}
          </T>
        </View>
      )}
      <Field
        label={`Type ${name} to delete it`}
        value={typed}
        onChangeText={setTyped}
        autoCapitalize="words"
        autoCorrect={false}
        error={tried && !right ? 'This is not the name of the house.' : undefined}
      />
    </Page>
  );
}
