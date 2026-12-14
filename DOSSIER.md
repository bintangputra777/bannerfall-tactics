# Bannerfall Tactics — dossier notes

Entry for make.fun "Make the best turn-based tactics game"
(best-turn-based-tactics-game-20261213-1600, $100, top 50).

## Deliverables
- `main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` and
  writes `/output/dossier.json` via `buildDossier` from
  `vendor/makefun-game.ts` (kit copy, unchanged). `MAKEFUN_OUTPUT_DIR`
  stands in for `/output` outside the grader.
- `game/` — static, offline, no network: `index.html` + `src/main.js`
  (engine, AI, rendering, input, screens) + `src/data.js` (12 classes,
  16 battles, 18 upgrades, 6 medals, terrain table).
- `screenshots/` — 4 real renders of the game's own code in headless
  Chrome, posed via seeded demo states (`?shot=battle|campaign|roster|victory`):
  1. `1-battle.jpg` — mid-battle at Fort Cindergate, turn 5: grid with
     forest/fort/river terrain, 14 units with HP bars and level pips, blue
     move range + red attack range around the selected knight, damage
     numbers (-14 CRIT!), turn-order strip, unit card, battle log.
  2. `2-campaign.jpg` — parchment campaign map, 16 named battles with
     rewards/par, roster panel, medals.
  3. `3-roster.jpg` — squad of 9 with levels/stats, recruit grid of all
     12 classes with costs and abilities.
  4. `4-victory.jpg` — victory banner, turns/gold/fallen stats, 3 medals
     earned, next-battle button.

## Brief compliance
Grid ✓ · units with moves and ranges (blue/red previews) ✓ · turn order
(strip + phases) ✓ · enemy force to defeat on a map that ends (win/lose
per battle, campaign ends at battle 16) ✓ · keyboard + mouse ✓ ·
original names/art/code ✓ · no network requests ✓.

## Verification
- `node main.ts` run twice with `MAKEFUN_OUTPUT_DIR`: byte-identical
  `dossier.json` and output tree.
- Screenshots captured from the served game in headless Chrome at
  1280×720, converted to JPEG under the 256 KiB cap, each visually read.
