import { File, Paths } from 'expo-file-system';
import { useIsFocused } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import * as Sharing from 'expo-sharing';
import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  BackHandler,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addHouse, EMPTY, getData, saveHouse, switchHouse, useData } from '../data/store';
import { writeTemplate } from '../excel';
import { HouseArt, Line, Pic } from '../icons/Icon';
import type { PicName } from '../icons/names';
import { Btn, Card, Field, Row, saveFailed, Sheet, Sub, T } from '../ui';
import type { Props } from '../ui/nav';
import { makeStyles, useLook } from '../ui/look';
import { cleanName, parseNumber } from '../data/input';

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
type ChoiceId = 'empty' | 'excel' | 'template';
const CHOICES: { id: ChoiceId; icon: PicName; title: string; sub: string }[] = [
  { id: 'empty', icon: 'site', title: 'Start empty', sub: 'Add your first payment' },
  { id: 'excel', icon: 'sheet', title: 'Load my Excel', sub: 'From this phone or Google Drive' },
  { id: 'template', icon: 'bill', title: 'Use our template', sub: 'Fill it in, then load it' },
];

export function Start({ navigation, route }: Props<'Start'>) {
  const look = useLook();
  const s = useStyles();
  /** One more house: it is made only when its name is given, so leaving this page changes nothing. */
  const [adding, setAdding] = useState(!!route.params?.add);
  const front = useIsFocused();
  const { house } = useData();
  const i = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [step, setStep] = useState<'name' | 'choose'>('name');
  const [name, setName] = useState(adding ? '' : house.name);
  const [budget, setBudget] = useState(!adding && house.budget ? String(house.budget) : '');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [template, setTemplate] = useState(false);
  const lock = useRef(false);
  useEffect(() => {
    if (step !== 'choose' || template) return;
    const b = BackHandler.addEventListener('hardwareBackPress', () => {
      setStep('name');
      return true;
    });
    return () => b.remove();
  }, [step, template]);

  const amount = budget.trim() ? parseNumber(budget) : 0;
  const nameError = cleanName(name) ? undefined : 'Type a name for your house, for example the street or area.';
  const budgetError = amount === null ? 'Type the budget in numbers only, or leave it empty.' : undefined;
  const once = async (work: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await work();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const next = () => {
    setTried(true);
    if (nameError || amount === null) return;
    void once(async () => {
      try {
        const h = { name: cleanName(name), budget: amount };
        if (adding) {
          await switchHouse((await addHouse({ ...EMPTY, house: { ...h, ready: true } })).id);
          setAdding(false);
        } else await saveHouse(h);
        setStep('choose');
      } catch {
        saveFailed();
      }
    });
  };
  const finish = (load: boolean) =>
    void once(async () => {
      try {
        await saveHouse({ ready: true });
      } catch {
        saveFailed();
        return;
      }
      setTemplate(false);
      navigation.reset(
        load
          ? { index: 1, routes: [{ name: 'Tabs' }, { name: 'ImportExcel' }] }
          : { index: 0, routes: [{ name: 'Tabs' }] },
      );
    });
  const getTemplate = () =>
    void once(async () => {
      try {
        if (!(await Sharing.isAvailableAsync())) {
          Alert.alert('Sharing is not available', 'This phone has no app that can save or send files.');
          return;
        }
        const f = new File(Paths.cache, 'EngaVeedu template.xlsx');
        f.create({ overwrite: true });
        await f.write(writeTemplate(getData().categories));
        await Sharing.shareAsync(f.uri, { mimeType: XLSX, dialogTitle: 'Save or send the template' });
      } catch {
        Alert.alert('Could not make the template', 'Check that your phone has free space, then try again.');
      }
    });
  const choose = (id: ChoiceId) => (id === 'template' ? setTemplate(true) : finish(id === 'excel'));
  return (
    <KeyboardAvoidingView behavior="padding" style={s.top}>
      {front && <StatusBar style={look.hero.ink === '#FFFFFF' ? 'light' : 'dark'} />}
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingTop: i.top + 24 }}>
        <View style={{ paddingHorizontal: 26, gap: 4 }}>
          <T w="bold" size={32} color={look.hero.ink}>
            {step === 'name' ? 'Name your house' : 'Start your house'}
          </T>
          <T color={look.hero.ink}>
            {step === 'name' ? 'You can change this later.' : 'You can load an Excel later too.'}
          </T>
        </View>
        <View style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center' }}>
          <HouseArt width={width} />
        </View>
        <View style={[s.sheet, { paddingBottom: i.bottom + 22 }]}>
          {step === 'name' ? (
            <>
              <Field
                label="House name"
                value={name}
                onChangeText={setName}
                placeholder="Name of your house"
                maxLength={40}
                autoCapitalize="words"
                error={tried ? nameError : undefined}
              />
              <Field
                label="Budget (optional)"
                value={budget}
                onChangeText={setBudget}
                placeholder="₹ Add it now or later"
                keyboardType="decimal-pad"
                maxLength={16}
                error={tried ? budgetError : undefined}
              />
              <Btn title="Next" onPress={next} busy={busy} />
              {route.params?.add ? (
                <Pressable onPress={navigation.goBack} accessibilityRole="button" style={s.link}>
                  <T w="semi" size={14} color={look.accent}>
                    Cancel
                  </T>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => navigation.navigate('Backup', { fresh: true })}
                  accessibilityRole="button"
                  style={s.link}
                >
                  <T w="semi" size={14} color={look.accent}>
                    I already have a backup in Google Drive
                  </T>
                </Pressable>
              )}
            </>
          ) : (
            <>
              {CHOICES.map((c) => (
                <Pressable
                  key={c.id}
                  disabled={busy}
                  onPress={() => choose(c.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`${c.title}. ${c.sub}`}
                  style={({ pressed }) => [s.choice, c.id === 'empty' && s.main, pressed && { opacity: 0.6 }]}
                >
                  <Pic name={c.icon} size={52} />
                  <View style={{ flex: 1 }}>
                    <T w="semi" size={17}>
                      {c.title}
                    </T>
                    <Sub>{c.sub}</Sub>
                  </View>
                  <Line name="right" size={20} color={look.sub} />
                </Pressable>
              ))}
              <Pressable onPress={() => setStep('name')} accessibilityRole="button" style={s.link}>
                <T w="semi" size={14} color={look.accent}>
                  Change the name or budget
                </T>
              </Pressable>
            </>
          )}
        </View>
      </ScrollView>
      <Sheet open={template} onClose={() => setTemplate(false)} title="Excel template">
        <Card pad={4} style={{ paddingHorizontal: 14 }}>
          <Row icon="sheet" title="1. Get the template" sub="Lists to pick from are built in" />
          <Row icon="people" title="2. Fill it in" sub="One row for each payment" />
          <Row icon="check" title="3. Load it back" sub="You check it before saving" last />
        </Card>
        <Btn title="Get the template" onPress={getTemplate} busy={busy} />
        <Btn title="Load the filled file" kind="soft" onPress={() => finish(true)} busy={busy} />
        <Btn title="Open my house, load it later" kind="soft" onPress={() => finish(false)} busy={busy} />
      </Sheet>
    </KeyboardAvoidingView>
  );
}
const useStyles = makeStyles((look) => ({
  top: { flex: 1, backgroundColor: look.hero.bg },
  sheet: {
    backgroundColor: look.ground,
    borderTopLeftRadius: look.round(32),
    borderTopRightRadius: look.round(32),
    padding: 22,
    gap: 14,
  },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: look.card,
    borderRadius: look.round(20),
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  main: { backgroundColor: look.picked, borderColor: look.main },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
}));
