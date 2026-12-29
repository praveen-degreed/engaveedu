import { dateShort } from '../../../data/format';
import type { StageView } from '../../../data/stages';
import type { PicName } from '../../../icons/names';

const PICS: [RegExp, PicName][] = [
  [/found|base|footing|earth|excavat/i, 'sand'],
  [/roof|shutter|centring|slab|concrete/i, 'centring'],
  [/plaster/i, 'mason'],
  [/tile|marble|flooring|granite/i, 'tiles'],
  [/paint|putty|primer/i, 'roller'],
  [/electri|wiring/i, 'electric'],
  [/plumb|water|pipe/i, 'plumber'],
  [/wood|door|window|carpent/i, 'wood'],
  [/interior|finish|ceiling/i, 'interior'],
  [/wall|brick|floor|storey/i, 'bricks'],
];
/** A picture that fits the name of a stage. */
export const stagePic = (name: string): PicName => PICS.find(([re]) => re.test(name))?.[1] ?? 'site';
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
export function stageText(x: StageView): string {
  const state = x.state === 'done' ? 'Done' : x.state === 'later' ? 'Later' : 'Building now';
  return [
    x.stage.from ? `${state} · from ${dateShort(x.stage.from)}` : state,
    x.photos.length > 0 && count(x.photos.length, 'photo'),
  ]
    .filter(Boolean)
    .join(' · ');
}
