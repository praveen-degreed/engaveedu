import { CATEGORY_ICONS, type PicName } from './names';

/**
 * [words in a description, picture]. First match wins: mixed loads first, then things, then plain material.
 * Work words like labour are left out, so "Labour" keeps the picture of its category.
 */
const ITEMS: [RegExp, PicName][] = [
  [/cement.*(rod|steel|iron|kambi)|(rod|steel|iron|kambi).*cement/i, 'cementsteel'],
  [/(m[ -]?sand|river sand).*jall?[iy]|jall?[iy].*sand/i, 'sand'],
  [/white cement|putty|tile (adhesive|gum)|grout/i, 'putty'],
  [/paver|paving/i, 'paver'],
  [/block|(ash|cement|aac|solid|hollow) ?bricks?/i, 'block'],
  [/brick|sengal/i, 'bricks'],
  [/river sand|aatru manal/i, 'riversand'],
  [/m[ -]?sand|p[ -]?sand/i, 'msand'],
  [/jall?[iy]|aggregate|blue metal|gravel/i, 'jalli'],
  [/\bsand\b|manal/i, 'sand'],
  [/tractor/i, 'tractor'],
  [/\bjcb\b|excavat|digging|earth ?work|hitachi/i, 'jcb'],
  [/\bsoil\b|\bmud\b|\bmann\b|filling|gardens?\b|plants?\b/i, 'soil'],
  [/mixer|mixing|ready ?mix|\brmc\b|concrete/i, 'mixer'],
  [/bore ?well|\bbore\b/i, 'borewell'],
  [/motor|\bpump\b/i, 'motor'],
  [/fixit|waterproof|leak|water solution|chemical|sealant/i, 'chemical'],
  [/water tank|sintex|\bsump\b|septic|\btanks?\b/i, 'tank'],
  [/\bsolar\b/i, 'solar'],
  [/cctv|camera/i, 'cctv'],
  [/\blift\b|elevator/i, 'lift'],
  [/switch|socket|\bmcb\b|\bdb box/i, 'switches'],
  [/\bfans?\b/i, 'fan'],
  [/electri|\blights?\b|\bbulbs?\b|\bled\b/i, 'electric'],
  [/\bwires?\b|wiring|cable/i, 'wire'],
  [/granite/i, 'granite'],
  [/marble/i, 'marble'],
  [/toilet|closet|\bewc\b|commode|sanitary|bathroom fitting/i, 'toilet'],
  [/basin|\bsink\b/i, 'basin'],
  [/kitchen|chimney|\bhob\b/i, 'kitchen'],
  [/plumber|\btaps?\b|shower/i, 'plumber'],
  [/pipe|plumb|\bpvc\b/i, 'pipe'],
  [/grill/i, 'grill'],
  [/\bgates?\b|shutter door|rolling shutter/i, 'gate'],
  [/railing|handrail|hand rail/i, 'railing'],
  [/weld/i, 'welder'],
  [/\bdoors?\b/i, 'door'],
  [/upvc|alumini?um|sliding window/i, 'upvc'],
  [/plywood|laminate|veneer|\bmica\b/i, 'plywood'],
  [/window|\bwood|carpenter|\bteak\b/i, 'wood'],
  [/\bglass\b|mirror/i, 'glass'],
  [/ceiling|gypsum|\bpop\b/i, 'ceiling'],
  [/roof(ing)? sheet|\bsheets\b/i, 'roofsheet'],
  [/centring|centering|shuttering|scaffold/i, 'centring'],
  [/\bcolumns?\b|\bpillars?\b|\bfooting/i, 'column'],
  [/\brings?\b|stirrup/i, 'rings'],
  [/\bnails?\b|screw|\bbolts?\b|hardware|hinge|binding wire/i, 'nails'],
  [/\btiles?\b|flooring/i, 'tiles'],
  [/steel|\biron\b|\brods?\b|kambi|\btmt\b/i, 'steel'],
  [/cement/i, 'cement'],
  [/plaster|\bmason\b/i, 'mason'],
  [/painting|painter|primer|\bcoat\b/i, 'roller'],
  [/paint|varnish/i, 'paint'],
  [/sofa|interior|furniture|wardrobe|cupboard/i, 'interior'],
  [/elevation|structural|design|drawing|\bplan\b|architect/i, 'plan'],
  [/permit|approval|\bfees?\b|\btax\b|panchayat|\beb\b|registration/i, 'permit'],
  [/pooja|puja/i, 'pooja'],
  [/\bfood\b|lunch|meals?\b|breakfast|dinner|biryani|tiffin/i, 'food'],
  [/\btea\b|coffee|snacks?\b|juice/i, 'tea'],
  [/lorry|transport|\bload(ing)?\b|unloading|\bauto\b/i, 'truck'],
];
const find = (words: string): PicName | undefined => ITEMS.find(([re]) => re.test(words))?.[1];

/** The picture of a category. One that the user added gets a picture from the words in its name. */
export const categoryIcon = (name: string): PicName => CATEGORY_ICONS[name] ?? find(name) ?? 'other';

/** The picture of what was bought or paid for. When the words say nothing, it is the one of the category. */
export const entryIcon = (e: { description: string; category: string }): PicName =>
  find(e.description) ?? categoryIcon(e.category);
