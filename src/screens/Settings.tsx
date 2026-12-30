import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { Alert } from 'react-native';
import { rupees, when } from '../data/format';
import { totalSpent } from '../data/ledger';
import { getData, getHouses, saveHouse, useCurrentHouse, useData } from '../data/store';
import * as excel from '../excel';
import { Btn, Card, Field, Head, KV, Page, Row, showError, Sub } from '../ui';
import { useLeaveGuard } from '../ui/leave';
import type { Nav } from '../ui/nav';
import { getBackup, PROBLEM, saveExcelCopy, statusLine, useBackup } from '../backup/manager';
import { fileName, letScreenDraw, share, writeTemp, XLSX } from '../data/files';
import { readLastSave, writeLastSave } from '../backup/lastSave';
import { LookPicker } from '../components/house/LookPicker';
import { VersionCard } from '../components/update/VersionCard';
import { readNumber } from '../data/input';

/** Starts again for another house, so what was typed for one can never be saved on the other. */
export const Settings = () => <HouseSettings key={useCurrentHouse()} />;
function HouseSettings() {
  const navigation = useNavigation<Nav>();
  const b = useBackup();
  const line = statusLine(b, useCurrentHouse());
  const d = useData();
  const [name, setName] = useState(d.house.name);
  const [budget, setBudget] = useState(d.house.budget ? String(d.house.budget) : '');
  const [saving, setSaving] = useState(false);
  const [tried, setTried] = useState(false);
  const [making, setMaking] = useState(false);
  const [last, setLast] = useState(readLastSave);
  const amount = readNumber(budget);
  const changed = name.trim() !== d.house.name || amount !== d.house.budget;
  useLeaveGuard(changed);
  const save = async () => {
    setTried(true);
    if (!name.trim() || amount === null) return;
    setSaving(true);
    try {
      await saveHouse({ name: name.trim(), budget: amount });
    } catch (e) {
      showError('Not saved. Your typing is still here', e);
    } finally {
      setSaving(false);
    }
  };
  const file = fileName(d.house.name, 'xlsx');
  const saveExcel = async () => {
    setMaking(true);
    try {
      await letScreenDraw();
      const now = getData();
      const x = { at: new Date().toISOString(), entries: now.entries.length };
      await share(await writeTemp(file, excel.writeWorkbook(now)), XLSX, file);
      await writeLastSave(x);
      setLast(x);
    } catch (e) {
      showError('Could not save the Excel', e);
    } finally {
      setMaking(false);
    }
  };
  const [copying, setCopying] = useState(false);
  const driveCopy = async () => {
    if (!b.on) return navigation.navigate('Backup');
    setCopying(true);
    await letScreenDraw();
    const saved = await saveExcelCopy();
    setCopying(false);
    if (saved)
      Alert.alert(
        'Excel saved in Drive',
        `${saved}\n\nIt is in the folder "Excel copies". Later changes in the app do not touch it.`,
      );
    else
      Alert.alert(
        'Not saved',
        getBackup().clash[getHouses().current]
          ? 'First choose what to keep, in Google Drive backup.'
          : getBackup().problem
            ? PROBLEM[getBackup().problem as keyof typeof PROBLEM]
            : 'A backup is running. Try again in a moment.',
      );
  };
  return (
    <Page title="Settings" tab>
      <Head title="Look" />
      <LookPicker />
      <Head title="Your house" />
      <Card style={{ gap: 14 }}>
        <Field
          label="House name"
          value={name}
          onChangeText={setName}
          error={tried && !name.trim() ? 'Type a name for the house.' : undefined}
        />
        <Field
          label="Budget in rupees (optional)"
          value={budget}
          onChangeText={setBudget}
          keyboardType="decimal-pad"
          error={amount === null ? 'Type only numbers, or leave it empty.' : undefined}
          hint={amount ? rupees(amount) : undefined}
        />
        {changed && <Btn title="Save changes" busy={saving} onPress={save} />}
      </Card>
      <Card pad={0} style={{ paddingHorizontal: 14 }}>
        <Row
          icon="site"
          title="All houses"
          sub="Open another one, or add one"
          onPress={() => navigation.navigate('Houses')}
          last
        />
      </Card>
      <Head title="Keep your data safe" />
      <Card pad={0} style={{ paddingHorizontal: 14 }}>
        <Row
          icon="cloud"
          title="Google Drive backup"
          sub={line.text}
          tag={{ tone: line.tone, text: line.tag }}
          onPress={() => navigation.navigate('Backup')}
          last
        />
      </Card>
      <Head title="Excel copy" />
      <Card style={{ gap: 12 }}>
        <Row
          icon="sheet"
          title={file}
          sub={`${d.entries.length} ${d.entries.length === 1 ? 'entry' : 'entries'} · ${rupees(totalSpent(d))}`}
          last
        />
        <Btn title="Save my Excel" kind="soft" busy={making} onPress={saveExcel} />
        <Btn title="Save a dated copy in Drive" kind="soft" busy={copying} onPress={driveCopy} />
        <Btn title="Choose what to export" kind="soft" onPress={() => navigation.navigate('Export')} />
        <Sub>
          {last
            ? `Last shared ${when(last.at)}, with ${last.entries} ${last.entries === 1 ? 'entry' : 'entries'}.`
            : 'Send your entries as an Excel file to anyone.'}
        </Sub>
      </Card>
      <Head title="More" />
      <Card pad={0} style={{ paddingHorizontal: 14 }}>
        <KV k="Categories" v={String(d.categories.length)} onPress={() => navigation.navigate('Categories')} />
        <KV k="Load Excel" v="Add rows from a file" onPress={() => navigation.navigate('ImportExcel')} last />
      </Card>
      <Head title="App version" />
      <VersionCard />
      <Btn kind="danger" title="Delete this house" onPress={() => navigation.navigate('DeleteHouse')} />
    </Page>
  );
}
