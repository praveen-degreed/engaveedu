/** Picture icons (coloured objects). */
export type PicName =
  | 'labour'
  | 'steel'
  | 'sand'
  | 'bricks'
  | 'cement'
  | 'wood'
  | 'electric'
  | 'truck'
  | 'tea'
  | 'paint'
  | 'other'
  | 'sheet'
  | 'camera'
  | 'wallet'
  | 'bill'
  | 'check'
  | 'people'
  | 'cloud'
  | 'phone'
  | 'lock'
  | 'invite'
  | 'site'
  | 'tiles'
  | 'roller'
  | 'plumber'
  | 'mason'
  | 'carpenter'
  | 'centring'
  | 'welder'
  | 'water'
  | 'ceiling'
  | 'interior'
  | 'riversand'
  | 'msand'
  | 'jalli'
  | 'soil'
  | 'rings'
  | 'cementsteel'
  | 'block'
  | 'column'
  | 'mixer'
  | 'jcb'
  | 'tractor'
  | 'borewell'
  | 'motor'
  | 'pipe'
  | 'tank'
  | 'wire'
  | 'switches'
  | 'fan'
  | 'granite'
  | 'marble'
  | 'paver'
  | 'putty'
  | 'chemical'
  | 'nails'
  | 'door'
  | 'upvc'
  | 'glass'
  | 'gate'
  | 'grill'
  | 'railing'
  | 'plywood'
  | 'roofsheet'
  | 'toilet'
  | 'basin'
  | 'kitchen'
  | 'solar'
  | 'cctv'
  | 'plan'
  | 'permit'
  | 'pooja'
  | 'food'
  | 'lift';
/** Line icons for controls. */
export type LineName =
  | 'home'
  | 'list'
  | 'plus'
  | 'users'
  | 'settings'
  | 'back'
  | 'bell'
  | 'search'
  | 'call'
  | 'tick'
  | 'cross'
  | 'more'
  | 'right'
  | 'down'
  | 'erase';
/** The categories the app starts with. Ask categoryIcon in items.ts, which also knows the user's own. */
export const CATEGORY_ICONS: Record<string, PicName> = {
  Labour: 'labour',
  Steel: 'steel',
  'Aggregates & M-Sand': 'sand',
  Bricks: 'bricks',
  'Borewell & Electrical': 'borewell',
  'Other Materials': 'other',
  Cement: 'cement',
  'Cement & Steel (Mixed)': 'cementsteel',
  'Equipment & Transport': 'truck',
  Centring: 'centring',
  'Waterproofing & Chemicals': 'water',
  Paint: 'paint',
  Refreshments: 'tea',
  Plumbing: 'pipe',
  Design: 'plan',
  Electrical: 'electric',
  Woodwork: 'wood',
  Interior: 'interior',
  Painting: 'roller',
  'Tiles & Marbles': 'tiles',
  Plumber: 'plumber',
};
export const TRADES: { id: string; label: string; icon: PicName; category: string }[] = [
  { id: 'main', label: 'Main contractor', icon: 'labour', category: 'Labour' },
  { id: 'mason', label: 'Mason', icon: 'mason', category: 'Labour' },
  { id: 'centring', label: 'Centring', icon: 'centring', category: 'Centring' },
  { id: 'barbender', label: 'Bar bender', icon: 'steel', category: 'Labour' },
  { id: 'electrician', label: 'Electrician', icon: 'electric', category: 'Electrical' },
  { id: 'plumber', label: 'Plumber', icon: 'plumber', category: 'Plumber' },
  { id: 'carpenter', label: 'Carpenter', icon: 'carpenter', category: 'Woodwork' },
  { id: 'tiles', label: 'Tile layer', icon: 'tiles', category: 'Tiles & Marbles' },
  { id: 'painter', label: 'Painter', icon: 'roller', category: 'Painting' },
  { id: 'welder', label: 'Grill, gate', icon: 'welder', category: 'Other Materials' },
  { id: 'waterproof', label: 'Waterproofing', icon: 'water', category: 'Waterproofing & Chemicals' },
  { id: 'ceiling', label: 'False ceiling', icon: 'ceiling', category: 'Interior' },
  { id: 'interior', label: 'Interior', icon: 'interior', category: 'Interior' },
];
