import type { Agreement, AppData } from './types';

export const agreementPhotos = (a?: Agreement) =>
  a ? [...a.quote, ...a.steps.flatMap((s) => s.photos), ...a.extras.flatMap((x) => x.photos)] : [];
/** Every photo the house uses. A photo missing here is not backed up, and is removed as left over. */
export const photosOf = (d: AppData) => [
  ...new Set([
    ...[...d.entries, ...d.posts].flatMap((x) => x.photos),
    ...d.people.flatMap((p) => agreementPhotos(p.agreement)),
  ]),
];
