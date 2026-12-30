import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { EntryKind } from '../data/types';
import type { Way } from '../reports/filter';
export type Routes = {
  Start: { add?: boolean /* one more house */ } | undefined;
  Tabs: undefined;
  AddEntry:
    | {
        id?: string /* edit */;
        copyOf?: string;
        personId?: string;
        kind?: EntryKind;
        stageId?: string;
        /** starts as the payment of what this person is owed */ settle?: boolean;
      }
    | undefined;
  CheckPayment: { sent: number; picture?: string /* already taken, after another house was opened */ };
  Entry: { id: string };
  Reports: undefined;
  Categories: undefined;
  Person: { id: string };
  Statement: { personId: string; only?: string[] /* categories */ };
  EditPerson: { id?: string } | undefined;
  Agreement: { personId: string };
  EditAgreement: { personId: string; page?: 'steps' };
  ExtraWork: { personId: string; id?: string };
  AddPost: { stageId?: string } | undefined;
  Houses: undefined;
  DeleteHouse: undefined;
  Stages: undefined;
  EditStages: undefined;
  Stage: { id: string };
  NoStage: undefined;
  ImportExcel: { sent?: number /* when another app sent a file */ } | undefined;
  Export: { who?: string | null; cats?: string[]; way?: Way; q?: string } | undefined;
  Backup: { fresh?: boolean /* from the start screens, before a house exists */ } | undefined;
};
export type Props<K extends keyof Routes> = NativeStackScreenProps<Routes, K>;
/** Tab screens (Home, Entries, People, Settings) call useNavigation<Nav>() to open the screens above. */
export type Nav = Props<'Tabs'>['navigation'];
/** Tab names are not part of Routes, so a tab is opened by name. */
export const openTab = (nav: Nav, tab: 'Entries' | 'People' | 'Settings') =>
  (nav as unknown as { navigate: (tab: string) => void }).navigate(tab);

/** After another house was opened or one was deleted: every screen starts again, so none still shows the old house. */
export const restart = (
  nav: { reset: (s: { index: number; routes: { name: 'Start' | 'Tabs' }[] }) => void },
  ready: boolean,
) => nav.reset({ index: 0, routes: [{ name: ready ? 'Tabs' : 'Start' }] });
