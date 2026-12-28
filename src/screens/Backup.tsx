import React from 'react';
import { Alert, View } from 'react-native';
import { backupNow, connect, disconnect, isBackedUp, keepPhone, PROBLEM, restore, useBackup } from '../backup/manager';
import type { Found } from '../backup/sync';
import { when } from '../data/format';
import { useData } from '../data/store';
import { Pic } from '../icons/Icon';
import { Bar, Btn, Card, Head, KV, Page, Row, Sub, T } from '../ui/kit';
import type { Props } from '../ui/nav';
import { C } from '../ui/theme';

const count = (n: number) => `${n} ${n === 1 ? 'entry' : 'entries'}`;
const BUSY = { signin: 'Looking in your Google Drive', backup: 'Backing up', restore: 'Bringing your data back', photos: 'Bringing your photos back', copy: 'Saving your Excel copy' };
export function Backup({ navigation, route }: Props<'Backup'>) {
  const b = useBackup(); const d = useData(); const fresh = !!route.params?.fresh && !d.house.ready; const hasData = d.entries.length > 0 || d.posts.length > 0;
  const bring = async (f: Found) => { if (await restore(f)) navigation.reset({ index: 0, routes: [{ name: 'Tabs' }] }); };
  const ask = (f: Found) => (hasData ? Alert.alert('Replace what is on this phone?', `This phone has ${count(d.entries.length)}. They will be replaced by the backup with ${count(f.entries)} from ${when(f.at)}.`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Replace', style: 'destructive', onPress: () => void bring(f) }]) : void bring(f));
  const off = () => Alert.alert('Turn off backup?', 'New entries will be only on this phone. What is already in your Drive stays there.', [{ text: 'Keep it on', style: 'cancel' }, { text: 'Turn off', style: 'destructive', onPress: () => { disconnect().catch(() => Alert.alert('Not turned off', 'Try again.')); } }]);
  const problem = !!b.problem && <View style={{ backgroundColor: C.badBg, borderRadius: 16, padding: 14 }}><T size={14} color={C.bad} accessibilityLiveRegion="polite">{PROBLEM[b.problem]}</T></View>;
  const page = (children: React.ReactNode, footer?: React.ReactNode) => <Page title="Google Drive backup" onBack={navigation.goBack} footer={footer}>{children}</Page>;

  if (b.busy === 'signin' || b.busy === 'restore') return page(<View style={{ alignItems: 'center', gap: 10, paddingVertical: 60 }}><Pic name="cloud" size={110} /><T w="bold" size={19}>{BUSY[b.busy]}</T><Sub>Keep the app open.</Sub></View>);

  if (b.found.length) return page(<>
    <Sub>{fresh ? `Found in the Drive of ${b.email}.` : 'Your Drive has a backup that this phone did not make. Nothing was changed. Choose which one to keep using.'}</Sub>{problem}
    {b.found.map((f) => <Card key={f.folder} style={{ gap: 12 }}><Row icon="cloud" title={f.house || 'My house'} sub={`${count(f.entries)} · ${when(f.at)}`} last /><Btn title="Use this backup" onPress={() => ask(f)} /></Card>)}
    {!fresh && <Card style={{ gap: 12 }}><Row icon="phone" title="This phone" sub={count(d.entries.length)} last /><Btn kind="soft" title="Keep this phone's data" onPress={() => void keepPhone()} /><Sub>It gets its own new folder. The backup above stays in your Drive.</Sub></Card>}
  </>);

  if (!b.on) return page(<>
    <View style={{ alignItems: 'center', gap: 8, paddingVertical: 14 }}><Pic name="cloud" size={110} /><T w="bold" size={22} style={{ textAlign: 'center' }}>{fresh ? 'Bring your house back' : 'Never lose your house data'}</T><Sub style={{ textAlign: 'center' }}>{fresh ? 'Sign in with the same Google account you used before.' : 'If you lose this phone, sign in on a new one and everything comes back.'}</Sub></View>
    {problem}{fresh && !!b.email && !b.problem && <View style={{ backgroundColor: C.warnBg, borderRadius: 16, padding: 14 }}><T size={14} color={C.warn}>{`No EngaVeedu backup was found in the Drive of ${b.email}. Try another account, or go back and start a new house.`}</T></View>}
    <Card pad={0} style={{ paddingHorizontal: 14 }}><Row icon="bill" title="Everything is saved" sub="Entries, people, prices and photos" /><Row icon="sheet" title="An Excel you can open" sub="Kept up to date in the same folder" /><Row icon="lock" title="Only its own files" sub="The app cannot see the rest of your Drive" last /></Card>
  </>, <Btn title="Sign in with Google" onPress={() => { const go = () => void connect(fresh); if (fresh && b.email) disconnect().then(go, go); else go(); }} style={{ flex: 1 }} />);

  const good = !b.problem && !b.busy && isBackedUp();
  return page(<>
    <View style={{ alignItems: 'center', gap: 6, paddingVertical: 14 }}><Pic name={good ? 'check' : 'cloud'} size={100} /><T w="bold" size={22}>{b.busy ? BUSY[b.busy] : good ? 'Everything is backed up' : b.problem ? 'Backup did not finish' : 'New changes to back up'}</T>{!!b.busy && b.of > 0 && <><Sub>{`Photo ${b.done + 1} of ${b.of}`}</Sub><View style={{ width: '70%' }}><Bar value={b.done} of={b.of} /></View></>}</View>
    {problem}{b.missing > 0 && <View style={{ backgroundColor: C.warnBg, borderRadius: 16, padding: 14 }}><T size={14} color={C.warn}>{`${b.missing} ${b.missing === 1 ? 'photo is' : 'photos are'} not in the backup and could not be brought back.`}</T></View>}
    <Card pad={0} style={{ paddingHorizontal: 14 }}><KV k="Account" v={b.email} /><KV k="Last backup" v={b.at ? when(b.at) : 'Not yet'} /><KV k="Folder in Drive" v={`EngaVeedu ${d.house.name}`} last /></Card>
    <Sub>It backs up by itself after each change. The Excel in Drive is a copy to read: changes you make there do not come into the app.</Sub>
    <Head title="More" /><Btn kind="danger" title="Turn off backup" onPress={off} busy={!!b.busy} />
  </>, b.problem === 'signin' || b.problem === 'permission' ? <Btn title="Sign in again" onPress={() => void connect(false)} style={{ flex: 1 }} /> : <Btn title="Back up now" onPress={() => void backupNow()} busy={!!b.busy} style={{ flex: 1 }} />);
}
