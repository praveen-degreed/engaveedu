import type { AppData, Category, Entry, Person, Post } from '../data/types';
export type FieldKey = 'date' | 'description' | 'category' | 'amount' | 'method' | 'person' | 'note';
export interface SheetInfo {
  name: string;
  headerRow: number;
  columns: string[];
  mapping: Partial<Record<FieldKey, number[]>> /* column indexes; note may have several */;
  rowCount: number;
}
export interface Problem {
  row: number /* Excel row number */;
  kind: 'no-date' | 'no-amount' | 'no-method' | 'duplicate' | 'bad-row';
  text: string;
  blocking: boolean; /* true: this row is left out */
}
export interface ImportResult {
  people: Person[];
  entries: Entry[];
  posts: Post[];
  categories: Category[];
  problems: Problem[];
  total: number;
}
export interface ExcelApi {
  /** Lists sheets, best candidate first, with a guessed header row and column mapping. Throws a plain-English Error for a file that is not Excel. */
  readWorkbook(bytes: Uint8Array): SheetInfo[];
  buildImport(bytes: Uint8Array, sheet: string, mapping: SheetInfo['mapping'], existing: AppData): ImportResult;
  /** Full workbook in the owner's layout: Transactions, Dashboard, Reference. */
  writeWorkbook(data: AppData, only?: string): Uint8Array;
  /** Empty Transactions sheet with drop-down lists for Category and Payment Method, two sample rows and a Reference sheet. */
  writeTemplate(categories: Category[]): Uint8Array;
}
