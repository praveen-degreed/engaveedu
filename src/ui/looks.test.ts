import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Look, LOOKS } from './looks';

const light = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const part = parseInt(hex.slice(i, i + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [low, high] = [light(a), light(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};

function pairs(k: Look): [string, string, string][] {
  const all: [string, string, string][] = [
    ['ink on soft', k.ink, k.soft],
    ['accent on soft', k.accent, k.soft],
    ['ink in a field', k.ink, k.field],
    ['sub in a field', k.sub, k.field],
    ['ink on picked', k.ink, k.picked],
    ['sub on picked', k.sub, k.picked],
    ['ok on picked', k.ok, k.picked],
    ['accent on picked', k.accent, k.picked],
    ['main button', k.onMain, k.main],
    ['tick on a finished stage', k.ground, k.ok],
    ['ok tag', k.ok, k.okBg],
    ['warn tag', k.warn, k.warnBg],
    ['bad tag', k.bad, k.badBg],
    ['tab', k.tab.ink, k.tab.bg],
    ['open tab', k.tab.onInk, k.tab.on],
    ['plus', k.tab.onPlus, k.tab.plus],
  ];
  for (const [name, ground] of [
    ['ground', k.ground],
    ['card', k.card],
  ])
    for (const c of ['ink', 'sub', 'accent', 'ok', 'warn', 'bad'] as const) all.push([`${c} on ${name}`, k[c], ground]);
  for (const b of [k.hero, k.person, ...k.tiles])
    all.push([`text on ${b.bg}`, b.ink, b.bg], [`button on ${b.bg}`, b.onButton, b.button]);
  return all;
}

for (const { label, ...modes } of Object.values(LOOKS))
  for (const [mode, look] of Object.entries(modes))
    test(`${label}, ${mode}: all text can be read on what it stands on`, () => {
      const poor = pairs(look)
        .map(([what, a, b]) => `${what}: ${contrast(a, b).toFixed(2)}`)
        .filter((x) => Number(x.split(': ')[1]) < 4.5);
      assert.deepEqual(poor, []);
    });
