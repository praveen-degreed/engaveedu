import '@/global.css';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, Pressable, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Splash from 'expo-splash-screen';
import { DefaultTheme, NavigationContainer, useNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { type BottomTabBarProps, createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { GluestackUIProvider } from '@/components/ui/gluestack-ui-provider';
import { getData, loadStore, useData } from './src/data/store';
import { forgetReceived, receivedKind } from './src/data/received';
import type { LineName } from './src/icons/names';
import { Line } from './src/icons/Icon';
import { Empty, T } from './src/ui';
import type { Routes } from './src/ui/nav';
import { useChosenLook, useLook } from './src/ui/look';
import { Start } from './src/screens/Start';
import { Home } from './src/screens/Home';
import { Entries } from './src/screens/Entries';
import { AddEntry } from './src/screens/add-entry/AddEntry';
import { CheckPayment } from './src/screens/check-payment/CheckPayment';
import { EntryDetail } from './src/screens/EntryDetail';
import { Reports } from './src/screens/Reports';
import { Categories } from './src/screens/Categories';
import { People } from './src/screens/People';
import { Person } from './src/screens/Person';
import { EditPerson } from './src/screens/EditPerson';
import { Agreement } from './src/screens/agreement/Agreement';
import { EditAgreement } from './src/screens/agreement/EditAgreement';
import { ExtraWork } from './src/screens/agreement/ExtraWork';
import { Statement } from './src/screens/Statement';
import { Houses } from './src/screens/Houses';
import { DeleteHouse } from './src/screens/DeleteHouse';
import { Stages } from './src/screens/Stages';
import { EditStages } from './src/screens/EditStages';
import { Stage } from './src/screens/Stage';
import { NoStage } from './src/screens/NoStage';
import { AddPost } from './src/screens/AddPost';
import { ImportExcel } from './src/screens/ImportExcel';
import { Export } from './src/screens/Export';
import { Settings } from './src/screens/Settings';
import { Backup } from './src/screens/Backup';
import { startBackups } from './src/backup/manager';
import { startUpdateChecks } from './src/update/check';

Splash.preventAutoHideAsync().catch(() => {});
const Stack = createNativeStackNavigator<Routes>();
const Tab = createBottomTabNavigator();
const TABS: Record<string, LineName> = { Home: 'home', Entries: 'list', People: 'users', Settings: 'settings' };

function TabBar({ state, navigation }: BottomTabBarProps) {
  const i = useSafeAreaInsets();
  const look = useLook();
  const tab = (n: number) => {
    const r = state.routes[n];
    const on = state.index === n;
    const color = on ? look.tab.onInk : look.tab.ink;
    return (
      <Pressable
        key={r.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        accessibilityLabel={r.name}
        style={{
          flex: 1,
          height: '100%',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 2,
          borderRadius: look.round(29),
          backgroundColor: on ? look.tab.on : 'transparent',
        }}
        onPress={() => {
          const e = navigation.emit({ type: 'tabPress', target: r.key, canPreventDefault: true });
          if (!on && !e.defaultPrevented) navigation.navigate(r.name);
        }}
      >
        <Line name={TABS[r.name]} size={23} color={color} />
        <T w="semi" size={12} color={color}>
          {r.name}
        </T>
      </Pressable>
    );
  };
  return (
    <View
      style={{
        position: 'absolute',
        left: 14,
        right: 14,
        bottom: i.bottom + 10,
        height: 68,
        padding: 4,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: look.tab.bg,
        borderWidth: 1,
        borderColor: look.tab.line,
        borderRadius: look.round(34),
      }}
    >
      {tab(0)}
      {tab(1)}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add entry"
        onPress={() => navigation.navigate('AddEntry')}
        style={({ pressed }) => ({
          width: 54,
          height: 54,
          borderRadius: look.round(27),
          marginHorizontal: 5,
          backgroundColor: look.tab.plus,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <Line name="plus" size={28} color={look.tab.onPlus} />
      </Pressable>
      {tab(2)}
      {tab(3)}
    </View>
  );
}
const Tabs = () => (
  <Tab.Navigator screenOptions={{ headerShown: false }} tabBar={(p) => <TabBar {...p} />}>
    <Tab.Screen name="Home" component={Home} />
    <Tab.Screen name="Entries" component={Entries} />
    <Tab.Screen name="People" component={People} />
    <Tab.Screen name="Settings" component={Settings} />
  </Tab.Navigator>
);

function Screens() {
  const { house } = useData();
  // Read once: Start itself moves on to Tabs when it is finished.
  const [first] = useState<keyof Routes>(house.ready ? 'Tabs' : 'Start');
  return (
    <Stack.Navigator initialRouteName={first} screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Start" component={Start} />
      <Stack.Screen name="Tabs" component={Tabs} />
      <Stack.Screen name="AddEntry" component={AddEntry} />
      {/* A second picture opens its own page, so the first one is not lost. */}
      <Stack.Screen name="CheckPayment" component={CheckPayment} getId={({ params }) => String(params.sent)} />
      <Stack.Screen name="Entry" component={EntryDetail} />
      <Stack.Screen name="Reports" component={Reports} />
      <Stack.Screen name="Categories" component={Categories} />
      <Stack.Screen name="Person" component={Person} />
      <Stack.Screen name="EditPerson" component={EditPerson} />
      <Stack.Screen name="Agreement" component={Agreement} />
      <Stack.Screen name="EditAgreement" component={EditAgreement} />
      <Stack.Screen name="ExtraWork" component={ExtraWork} />
      <Stack.Screen name="Statement" component={Statement} />
      <Stack.Screen name="AddPost" component={AddPost} />
      <Stack.Screen name="Houses" component={Houses} />
      <Stack.Screen name="DeleteHouse" component={DeleteHouse} />
      <Stack.Screen name="Stages" component={Stages} />
      <Stack.Screen name="EditStages" component={EditStages} />
      <Stack.Screen name="Stage" component={Stage} />
      <Stack.Screen name="NoStage" component={NoStage} />
      <Stack.Screen name="ImportExcel" component={ImportExcel} />
      <Stack.Screen name="Export" component={Export} />
      <Stack.Screen name="Backup" component={Backup} />
    </Stack.Navigator>
  );
}

export default function App() {
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const load = useCallback(() => {
    loadStore().then(
      () => setState('ready'),
      () => setState('failed'),
    );
  }, []);
  useEffect(load, [load]);
  useEffect(() => (state === 'ready' ? startBackups() : undefined), [state]);
  useEffect(startUpdateChecks, []);
  const look = useLook();
  const { mode } = useChosenLook();
  const nav = useNavigationContainerRef<Routes>();
  /** Another app sent an Excel or a payment picture: open it, ready to check. A house without a name gets its name first. */
  const openReceived = useCallback(() => {
    const kind = nav.isReady() ? receivedKind() : null;
    if (!kind) return;
    const { ready } = getData().house;
    if (kind === 'picture') {
      if (ready) return nav.navigate('CheckPayment', { sent: Date.now() });
      forgetReceived();
      Alert.alert('Name your house first', 'Then share the picture again, and the payment is filled in for you.');
    } else if (ready) nav.navigate('ImportExcel', { sent: Date.now() });
    else Alert.alert('Your Excel is ready to load', 'Name your house first, then tap Load my Excel.');
  }, [nav]);
  useEffect(() => {
    const l = Linking.addEventListener('url', openReceived);
    return () => l.remove();
  }, [openReceived]);
  const shown = state !== 'loading';
  useEffect(() => {
    if (shown) Splash.hideAsync().catch(() => {});
  }, [shown]);
  if (!shown) return null;
  return (
    // Sheets are drawn by the provider inside, so the screen edges must be known outside it.
    <SafeAreaProvider>
      <GluestackUIProvider mode={mode === 'phone' ? 'system' : mode} style={{ backgroundColor: look.ground }}>
        <StatusBar style={look.dark ? 'light' : 'dark'} />
        {state === 'failed' ? (
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <Empty
              icon="lock"
              title="Could not open your data"
              text="Nothing was deleted. Free some space on the phone, then try again."
              action="Try again"
              onAction={() => {
                setState('loading');
                load();
              }}
            />
          </View>
        ) : (
          <NavigationContainer
            ref={nav}
            onReady={openReceived}
            theme={{
              ...DefaultTheme,
              dark: look.dark,
              colors: { ...DefaultTheme.colors, background: look.ground, primary: look.accent, text: look.ink },
            }}
          >
            <Screens />
          </NavigationContainer>
        )}
      </GluestackUIProvider>
    </SafeAreaProvider>
  );
}
