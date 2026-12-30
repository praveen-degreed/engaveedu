import React from 'react';
import { Alert, View } from 'react-native';
import {
  backupNow,
  bringHouse,
  connect,
  disconnect,
  isBackedUp,
  ownFolder,
  PROBLEM,
  useBackup,
} from '../backup/manager';
import type { Found } from '../backup/sync';
import { when } from '../data/format';
import { useCurrentHouse, useData } from '../data/store';
import { Pic } from '../icons/Icon';
import { Bar, Btn, Card, Head, KV, Page, Row, Sub, T } from '../ui';
import { type Props, restart } from '../ui/nav';
import { useLook } from '../ui/look';

const count = (n: number) => `${n} ${n === 1 ? 'entry' : 'entries'}`;
const BUSY = {
  signin: 'Looking in your Google Drive',
  backup: 'Backing up',
  restore: 'Bringing your data back',
  photos: 'Bringing your photos back',
  copy: 'Saving your Excel copy',
  delete: 'Deleting',
};
export function Backup({ navigation, route }: Props<'Backup'>) {
  const look = useLook();
  const b = useBackup();
  const d = useData();
  const id = useCurrentHouse();
  const fresh = !!route.params?.fresh && !d.house.ready;
  const link = b.links[id];
  const clash = b.clash[id];
  const missing = b.missing[id] ?? 0;
  const bring = async (f: Found) => {
    if (await bringHouse(f)) restart(navigation, true);
  };
  const off = () =>
    Alert.alert(
      'Disconnect Google?',
      'New entries of every house will be only on this phone. What is already in your Drive stays there.',
      [
        { text: 'Stay connected', style: 'cancel' },
        {
          text: 'Disconnect',
          style: 'destructive',
          onPress: () => {
            disconnect().catch(() => Alert.alert('Not disconnected', 'Try again.'));
          },
        },
      ],
    );
  const problem = !!b.problem && (
    <View style={{ backgroundColor: look.badBg, borderRadius: look.round(16), padding: 14 }}>
      <T size={14} color={look.bad} accessibilityLiveRegion="polite">
        {PROBLEM[b.problem]}
      </T>
    </View>
  );
  const page = (children: React.ReactNode, footer?: React.ReactNode) => (
    <Page title="Google Drive backup" onBack={navigation.goBack} footer={footer}>
      {children}
    </Page>
  );

  if (b.busy === 'signin' || b.busy === 'restore')
    return page(
      <View style={{ alignItems: 'center', gap: 10, paddingVertical: 60 }}>
        <Pic name="cloud" size={110} />
        <T w="bold" size={19}>
          {BUSY[b.busy]}
        </T>
        <Sub>Keep the app open.</Sub>
      </View>,
    );

  const card = (f: Found, title: string) => (
    <Card key={f.folder} style={{ gap: 12 }}>
      <Row icon="cloud" title={f.house || 'My house'} sub={`${count(f.entries)} · ${when(f.at)}`} last />
      <Btn title={title} busy={!!b.busy} onPress={() => void bring(f)} />
    </Card>
  );
  if (fresh && b.found.length)
    return page(
      <>
        <Sub>{`Found in the Drive of ${b.email}. Choose one to start with. You can add the others later.`}</Sub>
        {problem}
        {b.found.map((f) => card(f, 'Open this house'))}
      </>,
    );
  if (b.on && clash)
    return page(
      <>
        <Sub>{`${d.house.name || 'This house'} was changed on another phone too. Nothing was replaced, and this phone stopped saving to that folder. Choose what to do.`}</Sub>
        {problem}
        {card(clash, 'Add that copy too')}
        <Sub>You will have both: the copy from Drive and this phone's own, each in its own folder.</Sub>
        <Card style={{ gap: 12 }}>
          <Row icon="phone" title="This phone" sub={count(d.entries.length)} last />
          <Btn kind="soft" title="Use only this phone's copy" busy={!!b.busy} onPress={() => void ownFolder(id)} />
          <Sub>It gets its own new folder. The other copy stays in your Drive.</Sub>
        </Card>
      </>,
    );

  if (!b.on || fresh)
    return page(
      <>
        <View style={{ alignItems: 'center', gap: 8, paddingVertical: 14 }}>
          <Pic name="cloud" size={110} />
          <T w="bold" size={22} style={{ textAlign: 'center' }}>
            {fresh ? 'Bring your house back' : 'Never lose your house data'}
          </T>
          <Sub style={{ textAlign: 'center' }}>
            {fresh
              ? 'Sign in with the same Google account you used before.'
              : 'If you lose this phone, sign in on a new one and everything comes back.'}
          </Sub>
        </View>
        {problem}
        {fresh && !!b.email && !b.problem && (
          <View style={{ backgroundColor: look.warnBg, borderRadius: look.round(16), padding: 14 }}>
            <T
              size={14}
              color={look.warn}
            >{`No EngaVeedu backup was found in the Drive of ${b.email}. Try another account, or go back and start a new house.`}</T>
          </View>
        )}
        <Card pad={0} style={{ paddingHorizontal: 14 }}>
          <Row icon="bill" title="Everything is saved" sub="Entries, people, prices and photos" />
          <Row icon="sheet" title="An Excel you can open" sub="Kept up to date in the same folder" />
          <Row icon="lock" title="Only its own files" sub="The app cannot see the rest of your Drive" last />
        </Card>
      </>,
      <Btn
        title="Sign in with Google"
        onPress={() => {
          const go = () => void connect(fresh);
          if (fresh && b.email) disconnect().then(go, go);
          else go();
        }}
        style={{ flex: 1 }}
      />,
    );

  const good = !b.problem && !b.busy && isBackedUp();
  return page(
    <>
      <View style={{ alignItems: 'center', gap: 6, paddingVertical: 14 }}>
        <Pic name={good ? 'check' : 'cloud'} size={100} />
        <T w="bold" size={22}>
          {b.busy
            ? BUSY[b.busy]
            : good
              ? 'Everything is backed up'
              : b.problem
                ? 'Backup did not finish'
                : 'New changes to back up'}
        </T>
        {!!b.busy && b.of > 0 && (
          <>
            <Sub>{`Photo ${b.done + 1} of ${b.of}`}</Sub>
            <View style={{ width: '70%' }}>
              <Bar value={b.done} of={b.of} />
            </View>
          </>
        )}
      </View>
      {problem}
      {missing > 0 && (
        <View style={{ backgroundColor: look.warnBg, borderRadius: look.round(16), padding: 14 }}>
          <T
            size={14}
            color={look.warn}
          >{`${missing} ${missing === 1 ? 'photo is' : 'photos are'} not in the backup and could not be brought back.`}</T>
        </View>
      )}
      <Card pad={0} style={{ paddingHorizontal: 14 }}>
        <KV k="Account" v={b.email} />
        <KV k="Last backup" v={link?.at ? when(link.at) : 'Not yet'} />
        <KV k="Folder in Drive" v={`EngaVeedu / ${d.house.name}`} last />
      </Card>
      {b.found.length > 0 && (
        <Card pad={0} style={{ paddingHorizontal: 14 }}>
          <Row
            icon="site"
            title={b.found.length === 1 ? '1 more house in your Drive' : `${b.found.length} more houses in your Drive`}
            sub="Open Houses to add"
            onPress={() => navigation.navigate('Houses')}
            last
          />
        </Card>
      )}
      <Sub>
        Every house on this phone is backed up, each in its own folder. It backs up by itself after each change. The
        Excel in Drive is a copy to read: changes you make there do not come into the app.
      </Sub>
      <Head title="More" />
      <Btn kind="danger" title="Disconnect Google" onPress={off} busy={!!b.busy} />
    </>,
    b.problem === 'signin' || b.problem === 'permission' ? (
      <Btn title="Sign in again" onPress={() => void connect(false)} style={{ flex: 1 }} />
    ) : (
      <Btn title="Back up now" onPress={() => void backupNow(true)} busy={!!b.busy} style={{ flex: 1 }} />
    ),
  );
}
