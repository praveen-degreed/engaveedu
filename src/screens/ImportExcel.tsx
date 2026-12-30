import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import React, { useEffect, useMemo, useState } from 'react';
import { BackHandler, Pressable, View } from 'react-native';
import { dateLong, rupees } from '../data/format';
import { getData, importAll, saveHouse, useData } from '../data/store';
import * as excel from '../excel';
import { receivedKind, takeExcel } from '../data/received';
import type { FieldKey, ImportResult, Problem, SheetInfo } from '../excel/api';
import { Line, Pic } from '../icons/Icon';
import type { PicName } from '../icons/names';
import { Btn, Busy, Card, Head, KV, Page, Row, Sheet, showError, Sub, T, Tag, Toggle } from '../ui';
import type { Props } from '../ui/nav';
import { useLook } from '../ui/look';
import { letScreenDraw, share, writeTemp, XLSX } from '../data/files';
import { findSame, rowsToLoad } from '../excel/importRows';

const FIELDS: { key: FieldKey; label: string; must?: boolean }[] = [
  { key: 'date', label: 'Date', must: true },
  { key: 'amount', label: 'Amount', must: true },
  { key: 'description', label: 'Description' },
  { key: 'category', label: 'Category' },
  { key: 'method', label: 'Payment method' },
  { key: 'person', label: 'Paid to' },
  { key: 'note', label: 'Notes' },
];
const PROBLEM: Record<Problem['kind'], [string, PicName]> = {
  'no-date': ['No date', 'bill'],
  'no-amount': ['No amount', 'wallet'],
  'no-method': ['No method given', 'wallet'],
  duplicate: ['Added twice?', 'bill'],
  'bad-row': ['Could not read this row', 'sheet'],
};
const letter = (i: number): string =>
  (i >= 26 ? letter(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));
const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const SHOW = 30;

export function ImportExcel({ navigation, route }: Props<'ImportExcel'>) {
  const look = useLook();
  const d = useData();
  const [busy, setBusy] = useState('');
  const [step, setStep] = useState<'start' | 'match' | 'check' | 'done'>('start');
  const [file, setFile] = useState<{ name: string; bytes: Uint8Array; sheets: SheetInfo[] } | null>(null);
  const [sheet, setSheet] = useState<SheetInfo | null>(null);
  const [map, setMap] = useState<SheetInfo['mapping']>({});
  const [pick, setPick] = useState<FieldKey | 'sheet' | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [skipSame, setSkipSame] = useState(true);
  const [loaded, setLoaded] = useState(0);
  const same = useMemo(() => (result && step === 'check' ? findSame(result, d) : new Set<string>()), [result, d, step]);
  const load = useMemo(
    () => (result ? rowsToLoad(result, d, skipSame ? same : new Set()) : null),
    [result, d, same, skipSame],
  );
  /** Shows the busy text first, because reading a big Excel stops the screen until it is done. */
  const work = async (text: string, title: string, f: () => Promise<void>) => {
    setBusy(text);
    try {
      await letScreenDraw();
      await f();
    } catch (e) {
      showError(title, e);
    } finally {
      setBusy('');
    }
  };

  const choose = async () => {
    let r: DocumentPicker.DocumentPickerResult;
    // Some phones report an Excel file as a plain unknown file, so that type is allowed too and the content is checked.
    try {
      r = await DocumentPicker.getDocumentAsync({
        type: [XLSX, 'application/vnd.ms-excel', 'application/octet-stream'],
        copyToCacheDirectory: true,
      });
    } catch (e) {
      return showError('Could not open your files', e);
    }
    if (r.canceled) return;
    const a = r.assets[0];
    await read(async () => ({ name: a.name, bytes: await new File(a.uri).bytes() }));
  };
  const read = (get: () => Promise<{ name: string; bytes: Uint8Array }>) =>
    work('Reading your Excel', 'Could not read this file', async () => {
      const { name, bytes } = await get();
      const sheets = excel.readWorkbook(bytes);
      if (!sheets.some((x) => x.columns.length)) throw new Error('This Excel has no rows. Choose another file.');
      setFile({ name, bytes, sheets });
      setSheet(sheets[0]);
      setMap(sheets[0].mapping);
      setStep('match');
    });
  // A file sent from another app opens by itself. While rows are being saved it waits.
  const sent = route.params?.sent;
  useEffect(() => {
    if (!busy && receivedKind() === 'excel') void read(takeExcel);
    // Only a new file or the end of a save may start this, not every new `read`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sent, busy]);
  const template = () =>
    work('Making the template', 'Could not make the template', async () =>
      share(
        await writeTemp('EngaVeedu template.xlsx', excel.writeTemplate(getData().categories)),
        XLSX,
        'Excel template',
      ),
    );
  const check = () =>
    work('Checking your rows', 'Could not check the rows', async () => {
      setResult(excel.buildImport(file!.bytes, sheet!.name, map, getData()));
      setSkipSame(true);
      setStep('check');
    });
  const save = () =>
    work('Saving your rows', 'Nothing was loaded', async () => {
      const n = load!.entries.length;
      await importAll(load!);
      setLoaded(n);
      setStep('done');
    });
  const finish = async () => {
    try {
      if (!getData().house.ready) await saveHouse({ ready: true });
      navigation.reset({ index: 0, routes: [{ name: 'Tabs' }] });
    } catch (e) {
      showError('Could not finish', e);
    }
  };
  const back = () => {
    if (busy) return;
    if (step === 'check') setStep('match');
    else if (step === 'match') setStep('start');
    else if (step === 'done') finish();
    else navigation.goBack();
  };

  // The phone's back button goes one step back, not out of the import.
  useEffect(() => {
    const b = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step === 'start' && !busy) return false;
      if (pick) setPick(null);
      else back();
      return true;
    });
    return () => b.remove();
  });

  if (busy)
    return (
      <Page title="Load Excel">
        <Busy text={busy} />
      </Page>
    );
  if (step === 'done')
    return (
      <Page title="Load Excel" footer={<Btn title="See my house" onPress={finish} style={{ flex: 1 }} />}>
        <View style={{ alignItems: 'center', gap: 8, paddingVertical: 40 }}>
          <Pic name="check" size={96} />
          <T w="bold" size={22}>{`${many(loaded, 'row')} loaded`}</T>
          <Sub style={{ textAlign: 'center' }}>Your entries and people are saved on this phone.</Sub>
        </View>
      </Page>
    );

  if (step === 'check' && result && load) {
    const total = load.entries.reduce((a, e) => a + (e.kind === 'payment' ? e.amount : 0), 0); // Rows already in the app have their own card above, with the choice to skip them.
    const inApp = (p: Problem) => p.kind === 'duplicate' && p.text.includes('already in the app');
    const covered = result.problems.filter(inApp).length <= same.size;
    const problems = result.problems
      .filter((p) => !(covered && inApp(p)))
      .sort((a, b) => Number(b.blocking) - Number(a.blocking) || a.row - b.row);
    const out = new Set(problems.filter((p) => p.blocking).map((p) => p.row)).size;
    const names = [...new Set(result.entries.map((e) => e.personId).filter(Boolean))]
      .map((id) => (result.people.find((p) => p.id === id) ?? d.people.find((p) => p.id === id))?.name)
      .filter((x): x is string => !!x);
    return (
      <Page
        title="Check rows"
        onBack={back}
        footer={
          <>
            <Btn kind="soft" title="Cancel" onPress={() => navigation.goBack()} style={{ flex: 1 }} />
            {load.entries.length > 0 && (
              <Btn title={`Load ${many(load.entries.length, 'row')}`} onPress={save} style={{ flex: 1.6 }} />
            )}
          </>
        }
      >
        <Card style={{ backgroundColor: look.hero.bg, flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1.3 }}>
            <Sub color={look.hero.ink}>Total</Sub>
            <T w="bold" size={20} color={look.hero.ink}>
              {rupees(total)}
            </T>
          </View>
          <View style={{ flex: 1 }}>
            <Sub color={look.hero.ink}>Rows ready</Sub>
            <T w="bold" size={20} color={look.hero.ink}>
              {String(load.entries.length)}
            </T>
          </View>
        </Card>
        <Sub>
          {!load.entries.length
            ? 'There is nothing new to load from this file.'
            : same.size > 0 && skipSame
              ? `Nothing is saved yet. With the skipped rows, the total in this Excel is ${rupees(result.total)}.`
              : 'Nothing is saved yet. Check that the total matches your Excel.'}
        </Sub>
        {same.size > 0 && (
          <Card style={{ backgroundColor: look.warnBg, gap: 6 }}>
            <T w="bold" color={look.warn}>{`${many(same.size, 'row is', 'rows are')} already in the app`}</T>
            <T size={14} color={look.warn}>
              They have the same date, amount, person and description. Loading them again would count that money twice.
            </T>
            <Toggle label="Skip these rows" value={skipSame} onChange={setSkipSame} last />
          </Card>
        )}
        {problems.length > 0 && (
          <>
            <Head title="Please check these" right={String(problems.length)} />
            {out > 0 && (
              <Sub>{`${many(out, 'row')} will be left out. Fix the Excel and load again to include them.`}</Sub>
            )}
            <Card pad={0} style={{ paddingHorizontal: 14 }}>
              {problems.slice(0, SHOW).map((p, i, l) => (
                <View
                  key={i}
                  style={{
                    flexDirection: 'row',
                    gap: 12,
                    paddingVertical: 11,
                    borderBottomWidth: i === l.length - 1 ? 0 : 1,
                    borderBottomColor: look.line,
                  }}
                >
                  <Pic name={PROBLEM[p.kind][1]} size={40} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <T w="semi">{PROBLEM[p.kind][0]}</T>
                    <Sub>{p.text}</Sub>
                  </View>
                  <Tag tone={p.blocking ? 'bad' : 'warn'}>{p.blocking ? 'Left out' : 'Check'}</Tag>
                </View>
              ))}
            </Card>
            {problems.length > SHOW && <Sub>{`And ${problems.length - SHOW} more.`}</Sub>}
            {problems.some((p) => !p.blocking) && (
              <Sub>Rows marked Check are saved as they are. You can correct or delete them later in Entries.</Sub>
            )}
          </>
        )}
        <Head title="People found" right={String(names.length)} />
        <Card>
          <T>
            {names.length
              ? names.slice(0, 6).join(', ') + (names.length > 6 ? ` and ${names.length - 6} more` : '')
              : 'No names in this Excel. You can add people later.'}
          </T>
          {load.people.length > 0 && (
            <Sub>{`${many(load.people.length, 'new person', 'new people')} will be added.`}</Sub>
          )}
        </Card>
        {load.entries.length > 0 && (
          <>
            <Head title="First rows" />
            <Card pad={0} style={{ paddingHorizontal: 14 }}>
              {load.entries.slice(0, 3).map((e, i, l) => (
                <Row
                  key={e.id}
                  title={e.description || e.category || 'Payment'}
                  sub={dateLong(e.date)}
                  value={rupees(e.amount)}
                  last={i === l.length - 1}
                />
              ))}
            </Card>
          </>
        )}
      </Page>
    );
  }

  if (step === 'match' && file && sheet) {
    const colName = (i: number) => sheet.columns[i]?.trim() || `Column ${letter(i)}`;
    const missing = FIELDS.filter((f) => f.must && !map[f.key]?.length);
    const field = FIELDS.find((f) => f.key === pick);
    const setColumn = (i: number | null) => {
      if (!field) return;
      const now = map[field.key] ?? [];
      if (field.key === 'note' && i !== null)
        return setMap({ ...map, note: now.includes(i) ? now.filter((x) => x !== i) : [...now, i] });
      setMap({ ...map, [field.key]: i === null ? [] : [i] });
      setPick(null);
    };
    return (
      <Page
        title="Match columns"
        onBack={back}
        footer={
          <View style={{ flex: 1, gap: 8 }}>
            {missing.length > 0 && (
              <T size={13} color={look.bad}>{`Choose the column for ${missing.map((f) => f.label).join(' and ')}.`}</T>
            )}
            {!missing.length && <Btn title="Next, check rows" onPress={check} />}
          </View>
        }
      >
        <Card pad={0} style={{ paddingHorizontal: 14 }}>
          <Row icon="sheet" title={file.name} sub={many(sheet.rowCount, 'row')} />
          <KV k="Sheet" v={sheet.name} onPress={file.sheets.length > 1 ? () => setPick('sheet') : undefined} last />
        </Card>
        <Head title="In the app" right="Your column" />
        <Card pad={0} style={{ paddingHorizontal: 14 }}>
          {FIELDS.map((f, i) => {
            const c = map[f.key] ?? [];
            return (
              <KV key={f.key} k={f.label} last={i === FIELDS.length - 1} onPress={() => setPick(f.key)}>
                {c.length ? (
                  <T w="semi" numberOfLines={2} style={{ flexShrink: 1, textAlign: 'right' }}>
                    {c.map(colName).join(', ')}
                  </T>
                ) : (
                  <Tag tone={f.must ? 'bad' : 'warn'}>{f.must ? 'Choose' : 'Not used'}</Tag>
                )}
              </KV>
            );
          })}
        </Card>
        <Sub style={{ textAlign: 'center' }}>We matched these for you. Tap to change.</Sub>
        <Sheet
          open={pick !== null}
          onClose={() => setPick(null)}
          title={pick === 'sheet' ? 'Which sheet?' : field ? `Column for ${field.label}` : ''}
        >
          {pick === 'sheet' &&
            file.sheets.map((x) => (
              <Choice
                key={x.name}
                title={x.name}
                text={many(x.rowCount, 'row')}
                on={x.name === sheet.name}
                onPress={() => {
                  setSheet(x);
                  setMap(x.mapping);
                  setPick(null);
                }}
              />
            ))}
          {field && (
            <>
              {field.key === 'note' && <Sub>You can choose more than one.</Sub>}
              {sheet.columns.map((_, i) => (
                <Choice
                  key={i}
                  title={colName(i)}
                  text={`Column ${letter(i)}`}
                  on={!!map[field.key]?.includes(i)}
                  onPress={() => setColumn(i)}
                />
              ))}
              {!field.must && field.key !== 'note' && (
                <Choice title="Not used" on={!map[field.key]?.length} onPress={() => setColumn(null)} />
              )}
              {field.key === 'note' && <Btn title="Done" onPress={() => setPick(null)} />}
            </>
          )}
        </Sheet>
      </Page>
    );
  }

  return (
    <Page
      title="Load Excel"
      onBack={back}
      footer={<Btn title="Choose Excel file" onPress={choose} style={{ flex: 1 }} />}
    >
      <Card pad={0} style={{ paddingHorizontal: 14 }}>
        <Row icon="sheet" title="1. Choose your Excel" sub="Any sheet with dates and amounts" />
        <Row icon="bill" title="2. Match the columns" sub="We guess them, you can change them" />
        <Row icon="check" title="3. Check, then load" sub="Nothing is saved before you say so" last />
      </Card>
      <Head title="Is it a Google Sheet?" />
      <Card style={{ gap: 6 }}>
        <T w="semi">Send it from Google Sheets</T>
        <Sub>
          Google Drive does not let other apps open a Google Sheet. Open it in the Google Sheets app, tap the three
          dots, Share & export, Send a copy, Excel, then choose EngaVeedu.
        </Sub>
      </Card>
      <Head title="No Excel yet?" />
      <Card style={{ gap: 12 }}>
        <T w="semi">Use our template</T>
        <Sub>
          Fill one row for each payment on a phone or computer, then load it here. Lists to pick from are built in. The
          two yellow sample rows are never loaded.
        </Sub>
        <Btn kind="soft" title="Get the template" onPress={template} />
      </Card>
    </Page>
  );
}
function Choice({ title, text, on, onPress }: { title: string; text?: string; on: boolean; onPress: () => void }) {
  const look = useLook();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 54,
        borderRadius: look.round(16),
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderWidth: 2,
        backgroundColor: on ? look.picked : look.card,
        borderColor: on ? look.main : 'transparent',
      }}
    >
      <View style={{ flex: 1 }}>
        <T w="semi">{title}</T>
        {!!text && <Sub>{text}</Sub>}
      </View>
      {on && <Line name="tick" size={20} color={look.accent} />}
    </Pressable>
  );
}
