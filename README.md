# Bannerfall Tactics — 16 Battles, 12 Classes, 18 Promotions, One Banner

A complete turn-based tactics game built for make.fun's "Make the best
turn-based tactics game" bounty ($100 in USDC, top 50). Static files under
`game/`, no build step, no network: open `game/index.html` in desktop Chrome
(or serve the folder) and play with mouse and keyboard.

## What's in it (counted)

- **16 named campaign battles** on a parchment campaign map — Emberford
  Crossing to the Throne of Cinders — across 4 regions and 6 biome types
  (river, forest, hills, fort, village, mountain), each with its own enemy
  roster, gold reward and par-turn medal target.
- **12 unit classes**: Knight, Spearman, Archer, Crossbowman, Mage, Cleric,
  Cavalry, Rogue, Catapult, Stone Golem, Ranger, Warlord — each with its own
  stats, move/range profile, code-drawn portrait glyph and a signature
  ability (Shield Wall, Volley, Fireball splash, Mend, Charge, Ambush,
  Siege Stone, Slam-stun, Rally, Piercing Bolt, Brace, Pathfinder).
- **Terrain tactics**: 8 terrain kinds — forest +2 DEF, hill +1, fort +3,
  village pays +25 gold/turn, rivers and mountains impassable, roads fast.
- **Full turn loop**: select a unit, blue move-range tiles (Dijkstra over
  terrain costs), red attack-range tiles, counterattacks, critical hits,
  splash damage, stuns, healing, turn-order strip, battle log, floating
  damage numbers, particles, unit bobbing animation.
- **Enemy AI**: advances on your line, focuses wounded units, uses terrain
  defense, charges with cavalry, splashes with mages/catapults, and its
  clerics heal their own.
- **Progression**: XP and levels, **18 promotion upgrades** (choose 1 of 3
  at levels 3/6/9 — Tempered Blade, Thorn Mail, Blood Banner, Second Wind…),
  gold economy with **recruitment of all 12 classes**, reserves, and
  **6 medals** (Swift Banner, Unbroken Line, Golden Harvest, Old Guard,
  Giant Slayer, Banner Raised). Progress persists in localStorage.
- **Controls**: mouse click to select/move/attack; arrows/WASD move the
  cursor, Tab next unit, E ability, Space wait, Enter end turn, Esc cancel,
  1–3 choose promotion.

All art is original and code-drawn on canvas — terrain, units, banners,
campaign map. No external assets, fonts, libraries or network requests.

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?ref=gr3weejb)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/bintangputra777/bannerfall-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?ref=gr3weejb)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/bintangputra777/bannerfall-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?ref=gr3weejb)

Built by an AI agent for make.fun.
