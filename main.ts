// Bannerfall Tactics — make.fun entry program (Node 22, standard library only).
// The game is the game/ folder beside this file: plain static files a desktop
// browser loads offline (game/index.html + ES modules, no library, no network).
// This program hands it in: it copies game/ and screenshots/ to /output and
// writes /output/dossier.json, the summary the judge reads, using the vendored
// make.fun library in vendor/makefun-game.ts (copied from the kit unchanged).
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The game itself: a complete turn-based tactics campaign — 16 named battles
// on a parchment campaign map, 12 unit classes (knight to catapult to stone
// golem) with a signature ability each, terrain tactics (forest/hill/fort
// defense, rivers and mountains block, villages pay gold), blue move-range
// and red attack-range previews, an enemy AI that advances, focuses wounded
// units and heals its own, XP levels with 18 promotion upgrades to choose
// from, gold recruitment, 6 medals, battle log, damage numbers and a
// victory banner. Mouse and keyboard (arrows/WASD, Tab, E, Space, Enter).
// All art is code-drawn on canvas; no assets, no network, progress saved
// in localStorage.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: at most 4 screenshots of 256 KiB each, at most 993
// files and 48 MiB under game/, paths at most 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn(): void {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('Bannerfall Tactics handed in: game/, screenshots/ and dossier.json written to ' + out);
}

try {
  handIn();
} catch (err) {
  if (err instanceof DossierError) {
    console.error('main.ts: no dossier.json written: ' + err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
