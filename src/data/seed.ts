import type { Category } from './types';
export const DEFAULT_CATEGORIES: Category[] = [
  ['Labour', 'Labour and column-work wages'],
  ['Steel', 'Iron, rods, rings and kambi'],
  ['Aggregates & M-Sand', 'Jally, sand and M-Sand'],
  ['Bricks', 'Cement, ash and other bricks'],
  ['Borewell & Electrical', 'Borewell, motor, wiring and installation'],
  ['Other Materials', 'Material not specified'],
  ['Cement', 'Cement and cement bags'],
  ['Cement & Steel (Mixed)', 'Bills with both cement and rods'],
  ['Equipment & Transport', 'JCB, tractor and hired machines'],
  ['Centring', 'Centring works'],
  ['Waterproofing & Chemicals', 'Dr. Fixit and water solution'],
  ['Paint', 'Paint'],
  ['Refreshments', 'Tea and food'],
  ['Plumbing', 'Pipes'],
  ['Design', 'Elevation, structural'],
  ['Electrical', 'Wiring, electrician'],
  ['Woodwork', 'Doors and windows'],
  ['Interior', 'Interior design'],
  ['Painting', 'Wall painting, primer and finishes'],
  ['Tiles & Marbles', 'Tiles, marbles and flooring'],
  ['Plumber', 'Plumbing labour, fittings and pipes'],
].map(([name, hint]) => ({ name, hint }));
/** [words found in the description, category]. First match wins, so narrow words come first. */
const RULES: [RegExp, string][] = [
  [/cement.*(rod|steel|iron|kambi)|(rod|steel|iron).*cement/i, 'Cement & Steel (Mixed)'],
  [/brick/i, 'Bricks'],
  [/cement/i, 'Cement'],
  [/centring|shuttering/i, 'Centring'],
  [/labour|column work|mason|wages/i, 'Labour'],
  [/steel|iron|\brods?\b|rings?\b|kambi/i, 'Steel'],
  [/sand|jall?[iy]|aggregate/i, 'Aggregates & M-Sand'],
  [/borewell|motor/i, 'Borewell & Electrical'],
  [/jcb|tractor|transport|lorry/i, 'Equipment & Transport'],
  [/fixit|waterproof|water solution/i, 'Waterproofing & Chemicals'],
  [/\btea\b|food|snack/i, 'Refreshments'],
  [/plumber/i, 'Plumber'],
  [/pipe|plumb|\btaps?\b|toilet|basin/i, 'Plumbing'],
  [/electri|wiring|switch|\bfans?\b|\blights?\b/i, 'Electrical'],
  [/door|window|upvc|wood|carpenter/i, 'Woodwork'],
  [/tile|marble|granite|floor/i, 'Tiles & Marbles'],
  [/painting|primer|putty|painter/i, 'Painting'],
  [/paint/i, 'Paint'],
  [/interior|sofa|ceiling/i, 'Interior'],
  [/elevation|structural|design/i, 'Design'],
];
/** Best category for a description, or '' when nothing fits or that category was removed. */
export function guessCategory(description: string, categories: Category[]): string {
  const hit = RULES.find(([re]) => re.test(description))?.[1];
  return hit && categories.some((c) => c.name === hit) ? hit : '';
}
