// RIMFALL — the entry program (Node 22+, standard library only).
//
// The game is the game/ folder beside this file: plain static files a desktop browser loads.
// This program hands the entry in: it copies game/ and screenshots/ from beside itself to
// /output and writes /output/dossier.json with the vendored make.fun library.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const SCREENSHOT_MAX_BYTES = 262144;
const IMAGE_NAME = /\.(?:png|jpe?g)$/i;

// Refuse here, loudly, what the gate would refuse: 3 or 4 renders, each a PNG/JPEG under 256 KiB.
const shotsDir = join(here, 'screenshots');
if (!existsSync(shotsDir)) {
  console.error('rimfall: screenshots/ is missing — the entry needs 3 or 4 renders of the game.');
  process.exit(1);
}
const shots = readdirSync(shotsDir, { withFileTypes: true })
  .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
  .map((entry) => entry.name)
  .sort();
if (shots.length < 3 || shots.length > 4) {
  console.error(`rimfall: screenshots/ holds ${shots.length} images — the entry needs 3 or 4.`);
  process.exit(1);
}
for (const name of shots) {
  if (!IMAGE_NAME.test(name)) {
    console.error(`rimfall: screenshots/${name} is not a PNG or JPEG.`);
    process.exit(1);
  }
  const bytes = statSync(join(shotsDir, name)).size;
  if (bytes > SCREENSHOT_MAX_BYTES) {
    console.error(`rimfall: screenshots/${name} is ${bytes} bytes — over the 256 KiB cap.`);
    process.exit(1);
  }
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the dossier's bytes;
// the rest refuse an entry the scorer would refuse — more than 4 screenshots or one over
// 256 KiB; more than 993 files in game/ or 48 MiB of game files in all, beside /output's own
// 1000-entry cap, its screenshots/ and dossier.json.
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: SCREENSHOT_MAX_BYTES },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);

console.log(`rimfall: handed in game/ + ${shots.length} screenshots -> ${out} (${shots.join(', ')})`);
