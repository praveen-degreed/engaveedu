/// <reference types="node" />
// Writes an Excel file with a made-up house, for trying the app and for the README pictures.
// Usage: npx tsx tools/make-sample.ts [file.xlsx]
import { writeFileSync } from 'node:fs';
import { DEFAULT_CATEGORIES } from '../src/data/seed';
import type { AppData, Entry, EntryKind, Method, Person, PersonKind } from '../src/data/types';
import { writeWorkbook } from '../src/excel';

const people: Person[] = (
  [
    ['Ravi Builders', 'work', 'main'],
    ['Selvam', 'work', 'electrician'],
    ['Anbu Tiles', 'work', 'tiles'],
    ['Mani Painters', 'work', 'painter'],
    ['Sri Lakshmi Steels', 'material', ''],
    ['Annai Cements', 'material', ''],
    ['Vetri Blue Metals', 'material', ''],
    ['Kumaran Bricks', 'material', ''],
    ['Arivu Architects', 'service', ''],
  ] as [string, PersonKind, string][]
).map(([name, kind, trade], i) => ({
  id: `p${i}`,
  name,
  kind,
  trade,
  phone: '',
  deal: null,
  createdAt: '2026-06-01T00:00:00.000Z',
}));

const rows: [string, string, string, number, Method, string, EntryKind?][] = [
  ['2026-06-03', 'Building plan and elevation', 'Design', 45000, 'Bank', 'Arivu Architects'],
  ['2026-06-12', 'Foundation digging', 'Labour', 60000, 'GPay', 'Ravi Builders'],
  ['2026-06-18', 'Cement 120 bags', 'Cement', 49200, 'GPay', 'Annai Cements'],
  ['2026-06-24', 'Rods 8 mm and 12 mm', 'Steel', 186000, 'Bank', 'Sri Lakshmi Steels'],
  ['2026-07-05', 'Column work', 'Labour', 85000, 'GPay', 'Ravi Builders'],
  ['2026-07-09', 'M-Sand 3 loads', 'Aggregates & M-Sand', 54000, 'GPay', 'Vetri Blue Metals'],
  ['2026-07-21', 'Bricks 6,000', 'Bricks', 57000, 'Cash', 'Kumaran Bricks'],
  ['2026-08-02', 'Ground floor walls', 'Labour', 110000, 'GPay', 'Ravi Builders'],
  ['2026-08-14', 'Cement 160 bags', 'Cement', 65600, 'GPay', 'Annai Cements'],
  ['2026-08-15', 'Tea and food for roof work', 'Refreshments', 2400, 'Cash', 'Ravi Builders'],
  ['2026-09-04', 'Ground floor roof', 'Labour', 140000, 'Bank', 'Ravi Builders'],
  ['2026-09-10', 'Rods for roof', 'Steel', 142000, 'Bank', 'Sri Lakshmi Steels'],
  ['2026-09-22', 'Wall pipes and boxes', 'Electrical', 28000, 'GPay', 'Selvam'],
  ['2026-10-06', 'First floor walls', 'Labour', 120000, 'GPay', 'Ravi Builders'],
  ['2026-10-19', 'Bricks 5,000', 'Bricks', 47500, 'Cash', 'Kumaran Bricks'],
  ['2026-11-03', 'First floor roof', 'Labour', 150000, 'Bank', 'Ravi Builders'],
  ['2026-11-12', 'Jally 2 loads', 'Aggregates & M-Sand', 31000, 'GPay', 'Vetri Blue Metals'],
  ['2026-11-25', 'Wiring', 'Electrical', 42000, 'GPay', 'Selvam'],
  ['2026-12-05', 'Plastering', 'Labour', 95000, 'GPay', 'Ravi Builders'],
  ['2026-12-11', 'Hall floor tiles', 'Tiles & Marbles', 88000, 'Bank', 'Anbu Tiles'],
  ['2026-12-18', 'Primer, first coat', 'Painting', 35000, 'GPay', 'Mani Painters'],
  ['2026-12-20', 'Rods for staircase', 'Steel', 64000, '', 'Sri Lakshmi Steels', 'bill'],
  ['2026-12-23', 'Tea and food', 'Refreshments', 1800, 'Cash', 'Ravi Builders'],
  ['2026-12-24', 'Cement 60 bags', 'Cement', 24600, 'GPay', 'Annai Cements'],
];
const entries: Entry[] = rows.map(([date, description, category, amount, method, who, kind = 'payment'], i) => ({
  id: `e${i}`,
  kind,
  date,
  description,
  category,
  amount,
  method,
  personId: people.find((p) => p.name === who)!.id,
  note: '',
  photos: [],
  createdAt: `${date}T09:00:00.000Z`,
  updatedAt: '',
}));
const posts = [
  ['2026-06-12', 'Foundation started'],
  ['2026-08-02', 'Ground floor started'],
  ['2026-10-06', 'First floor started'],
  ['2026-12-05', 'Plastering started'],
].map(([date, title], i) => ({
  id: `s${i}`,
  date,
  title,
  note: '',
  photos: [],
  isStage: true,
  createdAt: `${date}T10:00:00.000Z`,
}));
const data: AppData = {
  house: { name: 'Green Villa', budget: 3500000, ready: true },
  people,
  entries,
  posts,
  categories: DEFAULT_CATEGORIES,
};
const file = process.argv[2] ?? 'sample-house.xlsx';
writeFileSync(file, writeWorkbook(data));
console.log(`${file}: ${entries.length} entries`);
