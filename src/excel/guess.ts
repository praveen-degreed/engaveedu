import type { PersonKind } from '../data/types';
import type { FieldKey } from './api';

/** Header words for each field. Strong words name the field on their own; weak words only win when nothing better is there. */
const WORDS: Record<FieldKey, { strong: string[]; weak: string[] }> = {
  date: { strong: ['date', 'paid on', 'தேதி'], weak: ['day', 'when', 'dt'] },
  amount: {
    strong: ['amount', 'amt', 'rupees', 'தொகை'],
    weak: ['rs', 'inr', 'cost', 'spend', 'spent', 'paid', 'debit', 'total', 'value', 'price', 'expense', 'charges'],
  },
  method: {
    strong: ['payment method', 'payment mode', 'mode', 'method', 'payment type', 'paid via', 'paid through'],
    weak: ['via', 'paid by', 'payment'],
  },
  person: {
    strong: [
      'paid to',
      'given to',
      'vendor',
      'payee',
      'supplier',
      'party',
      'contractor',
      'shop',
      'person',
      'received by',
      'பெயர்',
    ],
    weak: ['name', 'to', 'worker', 'dealer', 'company'],
  },
  description: {
    strong: ['description', 'particulars', 'particular', 'item', 'items', 'details', 'purpose', 'paid for', 'விவரம்'],
    weak: ['work', 'material', 'materials', 'for', 'expense', 'product', 'narration', 'reason'],
  },
  category: {
    strong: ['category', 'classification', 'expense type', 'expense head', 'வகை'],
    weak: ['type', 'head', 'group'],
  },
  note: { strong: ['note', 'notes', 'remark', 'remarks', 'comment', 'comments', 'memo', 'குறிப்பு'], weak: [] },
};
const FIELDS = Object.keys(WORDS) as FieldKey[];
/** Money still owed, counts and rates are not the amount paid; bill numbers are not anything we keep. */
const NOT_A_FIELD = /\b(balance|due|pending|qty|quantity|rate|unit|no|number|month|photos?|gst|tax|phone|mobile)\b/;
/** Keeps letters of every language. Written without \p{L}, which some Hermes versions do not know. */
const clean = (h: string) =>
  h
    .toLowerCase()
    .replace(/[\s\u0000-\u002f\u003a-\u0060\u007b-\u00bf\u2000-\u20cf]+/g, ' ')
    .trim();

function scoreHeader(header: string, field: FieldKey): number {
  const h = clean(header);
  if (!h || h.length > 40) return 0;
  if (field === 'note' && /^column \d+$/.test(h)) return 3; // the name Google Sheets gives to an added column
  if (NOT_A_FIELD.test(h)) return 0;
  const has = (w: string) => ` ${h} `.includes(` ${w} `);
  const { strong, weak } = WORDS[field];
  if (strong.includes(h)) return 6;
  const phrase = strong.filter(has).sort((a, b) => b.length - a.length)[0];
  if (phrase) return phrase.includes(' ') ? 5 : 4;
  return weak.includes(h) ? 3 : weak.some(has) ? 1 : 0;
}

export type Mapping = Partial<Record<FieldKey, number[]>>;
/** Gives each field its best column. Only notes may use several columns. */
export function guessMapping(headers: string[]): { mapping: Mapping; score: number } {
  const all = headers
    .flatMap((h, col) => FIELDS.map((field) => ({ field, col, score: scoreHeader(h, field) })))
    .filter((x) => x.score > 0);
  all.sort((a, b) => b.score - a.score || a.col - b.col);
  const mapping: Mapping = {};
  const used = new Set<number>();
  let score = 0;
  for (const x of all) {
    if (used.has(x.col) || (mapping[x.field] && x.field !== 'note')) continue;
    used.add(x.col);
    (mapping[x.field] ??= []).push(x.col);
    score += x.score;
  }
  mapping.note?.sort((a, b) => a - b);
  return { mapping, score };
}

const SERVICE =
  /\b(jcb|tractor|lorry|tempo|transports?|crane|excavator|earth ?movers?|machines?|hire|rent|tea|food|snacks?|lunch|meals|catering|elevation|structural|architects?|drawings?|plan approval|survey|design(er)?s?|borewell|drilling)\b/i;
const SERVICE_CATEGORY = /^(design|refreshments|equipment)/i;
const WORK =
  /\b(labour|labor|wages|works?|workers?|installation|laying|fixing|mason|carpenter|electrician|plumber|painter|painting|welder|centring|shuttering)\b/i;
const MATERIAL = /\b(materials?|items?|fittings?|purchased?|bags?|loads?)\b/i;
/** Trades by category or description. The first match wins. */
const TRADE: [RegExp, string][] = [
  [/electric/i, 'electrician'],
  [/plumb/i, 'plumber'],
  [/wood|carpent|door|window/i, 'carpenter'],
  [/tile|marble|granite/i, 'tiles'],
  [/paint|putty|primer/i, 'painter'],
  [/weld|grill|gate/i, 'welder'],
  [/waterproof/i, 'waterproof'],
  [/false ceiling|gypsum/i, 'ceiling'],
  [/interior/i, 'interior'],
  [/centring|shuttering/i, 'centring'],
  [/bar ?bend/i, 'barbender'],
  [/mason/i, 'mason'],
];
const findTrade = (s: string) => TRADE.find(([re]) => re.test(s))?.[1];

export interface PaidFor {
  description: string;
  category: string;
  amount: number;
}
function lineKind(name: string, { description, category }: PaidFor): PersonKind {
  if (SERVICE_CATEGORY.test(category)) return 'service';
  // "Labour" and "Other Materials" are often used for anything, so the words are believed first.
  if (/^(labour|other|borewell|$)/i.test(category) && SERVICE.test(`${description} ${name}`)) return 'service';
  if (/^(labour|painting|plumber|centring|interior)/i.test(category)) return 'work';
  if (/^(electrical|woodwork)/i.test(category))
    return MATERIAL.test(description) && !WORK.test(description) ? 'material' : 'work';
  if (/^other/i.test(category)) return 'material';
  return WORK.test(description) ? 'work' : 'material';
}
/** Guesses what a person does from what most of their money was for. */
export function guessPerson(name: string, lines: PaidFor[]): { kind: PersonKind; trade: string } {
  const top = (pairs: [string, number][]) => {
    const m = new Map<string, number>();
    for (const [k, n] of pairs) m.set(k, (m.get(k) ?? 0) + n);
    return [...m].sort((a, b) => b[1] - a[1])[0]?.[0];
  };
  const kinds = lines.map((l) => [lineKind(name, l), l.amount] as [PersonKind, number]);
  const kind = (top(kinds) as PersonKind | undefined) ?? 'material';
  if (kind !== 'work') return { kind, trade: '' };
  const trade = top(
    lines
      .filter((_, i) => kinds[i][0] === 'work')
      .map((l) => [
        (/^labour/i.test(l.category) ? undefined : findTrade(l.category)) ?? findTrade(l.description) ?? 'main',
        l.amount,
      ]),
  );
  return { kind, trade: trade ?? 'main' };
}
