// Writes the app icon SVGs to assets/src and renders them to assets/*.png with headless Chrome and sips (macOS).
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const assets = join(dirname(fileURLToPath(import.meta.url)), '../assets');
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const defs = `<defs>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#16337A"/><stop offset="1" stop-color="#0A1838"/></linearGradient>
<linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E3EDFF"/><stop offset="1" stop-color="#A9C4F5"/></linearGradient>
<linearGradient id="side" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6F96E6"/><stop offset="1" stop-color="#4469BB"/></linearGradient>
<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFD66B"/><stop offset="1" stop-color="#F5A524"/></linearGradient>
</defs>`;
// Walls start a little lower in the one colour icon, so a gap shows where each roof ends.
const walls = (drop) => ({
  front: `M-210 ${20 + drop}H90V205H-210zM-150 ${-158 + drop}H70V-4H-150z`,
  side: `M90 ${20 + drop} 210 ${44 + drop}V205H90zM70 ${-158 + drop} 170 ${-136 + drop}V18L94-4H70z`,
});
const slabs = 'M-232-6H94L234 24V54L94 26H-232zM-174-186H74L194-158V-128L74-154H-174z';
const windows = 'M-120-118h62v80h-62zM-22-118h62v80h-62zM-172 62h108v84h-108z';
const door = 'M-22 62h72v143h-72z';
// The house is drawn around 0,0 and is about 470 by 390.
const full = walls(0);
const cut = walls(18);
const house = `<path d="${full.side}" fill="url(#side)"/><path d="${full.front}" fill="url(#wall)"/><path d="${slabs}" fill="#fff"/><path d="${windows}" fill="url(#gold)"/><path d="${door}" fill="#16337A"/>`;
const mono = `<path d="${cut.side}" fill="#fff" opacity=".55"/><path fill-rule="evenodd" d="${cut.front}${windows}${door}" fill="#fff"/><path d="${slabs}" fill="#fff"/>`;
const at = (scale, art) => `<g transform="translate(512 ${512 - 9.5 * scale}) scale(${scale})">${art}</g>`;
const svg = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${defs}${body}</svg>`;
const square = '<rect width="1024" height="1024" fill="url(#bg)"/>';
const tile = '<rect width="1024" height="1024" rx="224" fill="url(#bg)"/>';

// Launchers may crop the Android layers to a circle 626 wide, so their scale stays near 1.
const files = {
  icon: [svg(square + at(1.6, house)), 1024],
  'android-icon-background': [svg(square), 1024],
  'android-icon-foreground': [svg(at(1.03, house)), 1024],
  'android-icon-monochrome': [svg(at(1.03, mono)), 1024],
  'splash-icon': [svg(tile + at(1.6, house)), 1024],
  favicon: [svg(tile + at(1.8, house)), 48],
};
mkdirSync(join(assets, 'src'), { recursive: true });
for (const [name, [content, size]] of Object.entries(files)) {
  const src = join(assets, 'src', `${name}.svg`);
  const png = join(assets, `${name}.png`);
  const profile = mkdtempSync(join(tmpdir(), 'icons-'));
  const shot = join(profile, 'shot.png');
  writeFileSync(src, content);
  // On a busy Mac Chrome can write the picture and then exit with an error while closing, so the picture decides.
  const run = spawnSync(
    chrome,
    [
      '--headless',
      '--disable-gpu',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      '--default-background-color=00000000',
      '--window-size=1024,1024',
      `--user-data-dir=${profile}`,
      `--screenshot=${shot}`,
      `file://${src}`,
    ],
    { encoding: 'utf8', timeout: 60000 },
  );
  if (!existsSync(shot)) throw new Error(`${name} was not rendered: ${run.error ?? run.stderr}`);
  if (size !== 1024) execFileSync('sips', ['-z', String(size), String(size), shot], { stdio: 'ignore' });
  copyFileSync(shot, png);
  rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
