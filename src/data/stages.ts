import { payments } from './ledger';
import type { AppData, Entry, House, Post, Stage } from './types';
const NAMES = ['Foundation', 'Walls', 'Roof', 'Plastering', 'Tiles', 'Painting', 'Finishing'];
export const stagesOf = (h: House): Stage[] => h.stages ?? [];
export const currentStage = (h: House): Stage | undefined => stagesOf(h).find((s) => s.id === h.stage);
/** The stage of an entry or a post. A stage that was removed counts as none. */
export const stageOf = (h: House, x: { stageId?: string | null }): Stage | undefined =>
  x.stageId ? stagesOf(h).find((s) => s.id === x.stageId) : undefined;

/**
 * A first list to look over, never saved without a yes. Stages the person already noted, in posts or in
 * an Excel ("First Floor Started"), come with their own dates. The usual ones fill in what comes before and after.
 */
export function suggestStages(posts: Post[], makeId: () => string): { stages: Stage[]; stage: string } {
  const seen = new Set<string>();
  const own = posts
    .filter((p) => p.isStage && p.title.trim())
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
    .map((p) => ({
      id: makeId(),
      name:
        p.title.trim().replace(/\s+(work\s+)?(has\s+)?(started|starts|start|begins|began)\.?$/i, '') || p.title.trim(),
      from: p.date,
    }))
    .filter((s) => {
      const k = s.name.toLowerCase();
      return !seen.has(k) && !!seen.add(k);
    });
  if (!own.length) return { stages: NAMES.map((name) => ({ id: makeId(), name, from: '' })), stage: '' }; // nothing says which one is being built, so the person is asked
  const has = (re: RegExp) => own.some((s) => re.test(s.name));
  const make = (name: string): Stage => ({ id: makeId(), name, from: '' });
  const later: [string, RegExp][] = [
    ['Plastering', /plaster/i],
    ['Tiles', /tile|floor(ing)\b/i],
    ['Painting', /paint/i],
    ['Finishing', /finish/i],
  ];
  return {
    stages: [
      ...(has(/found|base|footing/i) ? [] : [make('Foundation')]),
      ...own,
      ...later.filter(([, re]) => !has(re)).map(([n]) => make(n)),
    ],
    stage: own[own.length - 1].id,
  };
}
/** Makes a stage the one being built now. Its start date is kept when it already has one. */
export const startStage = (stages: Stage[], id: string, date: string): Stage[] =>
  stages.map((s) => (s.id === id && !s.from ? { ...s, from: date } : s));

export interface StageView {
  stage: Stage;
  state: 'done' | 'now' | 'later';
  spent: number;
  count: number;
  photos: string[];
}
export interface StageTotals {
  list: StageView[];
  none: { spent: number; count: number };
}
/** Every stage with what was paid in it. Bills count when they are paid, as in every other total. */
export function stageTotals(d: AppData): StageTotals {
  const stages = stagesOf(d.house);
  const at = stages.findIndex((s) => s.id === d.house.stage);
  const paid = payments(d.entries);
  const sum = (l: Entry[]) => l.reduce((a, e) => a + e.amount, 0);
  const list = stages.map((stage, i): StageView => {
    const mine = paid.filter((e) => e.stageId === stage.id);
    return {
      stage,
      state: i === at ? 'now' : i < at ? 'done' : 'later',
      spent: sum(mine),
      count: mine.length,
      photos: d.posts.filter((p) => p.stageId === stage.id).flatMap((p) => p.photos),
    };
  });
  const ids = new Set(stages.map((s) => s.id));
  const rest = paid.filter((e) => !e.stageId || !ids.has(e.stageId));
  return { list, none: { spent: sum(rest), count: rest.length } };
}
/** Which stage each entry without one falls in, going only by the start dates. Entries before the first date are left out: nothing says where they belong. */
export function stagesByDate(h: House, entries: Entry[]): Map<string, string> {
  const dated = stagesOf(h)
    .filter((s) => s.from)
    .sort((a, b) => a.from.localeCompare(b.from));
  const out = new Map<string, string>();
  for (const e of entries) {
    if (stageOf(h, e)) continue;
    const s = dated.filter((x) => x.from <= e.date).pop();
    if (s) out.set(e.id, s.id);
  }
  return out;
}
