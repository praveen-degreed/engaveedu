export const METHODS = ['GPay', 'PhonePe', 'Cash', 'Bank'] as const;
/** '' when it is not known. */
export type Method = (typeof METHODS)[number] | '';
/** payment: money paid out. bill: money now owed. return: material sent back, which lowers what is owed. */
export type EntryKind = 'payment' | 'bill' | 'return';
export interface Entry {
  id: string;
  kind: EntryKind;
  date: string /* YYYY-MM-DD */;
  description: string;
  category: string;
  amount: number /* rupees, always positive */;
  method: Method;
  personId: string | null;
  note: string;
  photos: string[] /* file names, see data/photos.ts */;
  createdAt: string;
  updatedAt: string;
  stageId?: string | null /* Stage.id. Missing or unknown: no stage */;
  upiRef?: string /* the 12 digit number of a UPI payment, read from its picture */;
  history?: Change[] /* edits, newest first. Missing when never edited since 1.5 */;
}
/** One edit of an entry. */
export interface Change {
  at: string;
  what: { field: string; from: string; to: string }[];
}
export type PersonKind = 'work' | 'material' | 'service';
export type PayBasis = 'fixed' | 'sqft' | 'day' | 'point';
export interface Deal {
  basis: PayBasis;
  units: number;
  rate: number;
  agreed: number;
}
/** size: rooms or windows at one rate. items: a list with its own prices. stages: one amount, paid in parts. */
export type Pricing = 'size' | 'items' | 'stages';
export type Unit = 'item' | 'sqft' | 'foot' | 'point' | 'day';
export interface AgreedPart {
  id: string;
  name: string;
  unit: Unit;
  /** pieces, or feet and days. null: measure later */ count: number | null;
  rate: number /* only for items; sizes share the rate of the agreement */;
  /** sq ft of one piece */ size?: number;
  /** length and width in feet, when the size came from them */ sides?: [number, number];
  finished: string[] /* the day each piece was finished, or one day for the whole */;
}
export interface PayStep {
  id: string;
  name: string;
  percent: number;
  /** last: held back until everything is checked */ kind: 'advance' | 'work' | 'last';
  doneOn: string /* '' until it can be paid */;
  photos: string[];
}
export interface ExtraWork {
  id: string;
  name: string;
  price: number;
  askedOn: string;
  agreedOn: string /* '' until both agree */;
  doneOn: string;
  photos: string[];
}
export interface Agreement {
  pricing: Pricing;
  rate: number /* for one sq ft, when priced by size */;
  amount: number /* when paid in stages */;
  parts: AgreedPart[];
  steps: PayStep[] /* empty for items: each item is paid when it is finished */;
  extras: ExtraWork[];
  quote: string[] /* pictures of the paper quote */;
  note: string /* what is not in the price */;
  from: string /* payments from this day count. '' counts all */;
  only: string[] /* categories that count. Empty counts all */;
  madeOn: string;
}
export interface Person {
  id: string;
  name: string;
  kind: PersonKind;
  trade: string /* TradeId or '' */;
  phone: string;
  deal: Deal | null;
  agreement?: Agreement /* takes the place of deal */;
  payNames?: string[] /* what payment apps call this person, such as SELVAM K */;
  createdAt: string;
}
export interface Post {
  id: string;
  date: string;
  title: string;
  note: string;
  photos: string[];
  isStage: boolean /* until 1.5: marked the start of a stage */;
  stageId?: string | null;
  createdAt: string;
}
export interface Category {
  name: string;
  hint: string;
}
export interface House {
  name: string;
  budget: number /* 0 = not set */;
  ready: boolean /* onboarding finished */;
  stages?: Stage[] /* in building order. Missing until set up */;
  stage?: string; /* the one being built now */
}
export interface Stage {
  id: string;
  name: string;
  from: string; /* YYYY-MM-DD, or '' when not known */
}
export interface AppData {
  house: House;
  people: Person[];
  entries: Entry[];
  posts: Post[];
  categories: Category[];
}
export type NewEntry = Omit<Entry, 'id' | 'createdAt' | 'updatedAt' | 'history'>;
export type NewPerson = Omit<Person, 'id' | 'createdAt'>;
export type NewPost = Omit<Post, 'id' | 'createdAt'>;
