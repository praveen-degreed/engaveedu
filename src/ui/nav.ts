import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { EntryKind } from '../data/types';
export type Routes = {
  Start: undefined; Tabs: undefined;
  AddEntry: { id?: string /* edit */; copyOf?: string; personId?: string; kind?: EntryKind } | undefined;
  Entry: { id: string }; Reports: undefined; Categories: undefined;
  Person: { id: string }; Statement: { personId: string; only?: string[] /* categories */ }; EditPerson: { id?: string } | undefined; AddPost: undefined;
  ImportExcel: { sent?: number /* when another app sent a file */ } | undefined; Export: { who?: string | null; cats?: string[]; way?: 'all' | 'Cash' | 'GPay' | 'Bank' | 'none'; q?: string } | undefined; Settings: undefined; Backup: { fresh?: boolean /* from the start screens, before a house exists */ } | undefined;
};
export type Props<K extends keyof Routes> = NativeStackScreenProps<Routes, K>;
/** Tab screens (Home, Entries, People, Site) call useNavigation<Nav>() to open the screens above. */
export type Nav = Props<'Tabs'>['navigation'];
