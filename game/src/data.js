// Bannerfall Tactics — game data: 12 unit classes, 16 campaign battles,
// 6 terrain kinds, 18 promotion upgrades, medals and names. All original.
export const COLS = 14, ROWS = 10;

export const TERRAIN = {
  grass:   { name: 'Grassland', move: 1, def: 0,  color: '#7fae4c', dark: '#6d9a3e' },
  forest:  { name: 'Forest',    move: 2, def: 2,  color: '#4e7d3a', dark: '#3f6a2e' },
  hill:    { name: 'Hill',      move: 2, def: 1,  color: '#b8a05e', dark: '#a38c4c' },
  road:    { name: 'Road',      move: 1, def: 0,  color: '#c9b183', dark: '#b89e6e' },
  water:   { name: 'River',     move: 99, def: 0, color: '#3e7cb1', dark: '#356e9e' },
  fort:    { name: 'Fort',      move: 1, def: 3,  color: '#9a8f7a', dark: '#857a64' },
  village: { name: 'Village',   move: 1, def: 1,  color: '#a8b45e', dark: '#94a04e' },
  mountain:{ name: 'Mountain',  move: 99, def: 0, color: '#8d8577', dark: '#776f60' },
};

// hp, atk, def, move, range[min,max], cost(gold), ability
export const CLASSES = {
  knight:   { name: 'Knight',    hp: 34, atk: 11, def: 5, move: 4, range: [1, 1], cost: 220, color: '#3b6ea5', trim: '#ffd75e', ability: 'Shield Wall', abDesc: '+4 DEF to self and adjacent allies for 1 turn', glyph: 'shield' },
  spearman: { name: 'Spearman',  hp: 28, atk: 10, def: 3, move: 4, range: [1, 1], cost: 150, color: '#5b8c5a', trim: '#e8e3c8', ability: 'Brace', abDesc: 'Counterattacks deal double damage this turn', glyph: 'spear' },
  archer:   { name: 'Archer',    hp: 22, atk: 10, def: 2, move: 4, range: [2, 3], cost: 170, color: '#7a9e43', trim: '#f2d492', ability: 'Volley', abDesc: 'Rain arrows on a 3x3 area at range 3', glyph: 'bow' },
  crossbow: { name: 'Crossbowman', hp: 24, atk: 13, def: 2, move: 3, range: [2, 4], cost: 210, color: '#8a6d4b', trim: '#d9c9a3', ability: 'Piercing Bolt', abDesc: 'Shot ignores all DEF and terrain', glyph: 'crossbow' },
  mage:     { name: 'Mage',      hp: 20, atk: 14, def: 1, move: 4, range: [1, 3], cost: 260, color: '#6b4fa1', trim: '#ff9d5c', ability: 'Fireball', abDesc: 'Explodes for splash damage around target', glyph: 'hat' },
  cleric:   { name: 'Cleric',    hp: 24, atk: 6,  def: 2, move: 4, range: [1, 2], cost: 200, color: '#e8e0cc', trim: '#e0a83c', ability: 'Mend', abDesc: 'Heal an ally for 16 HP at range 2', glyph: 'cross' },
  cavalry:  { name: 'Cavalry',   hp: 30, atk: 12, def: 3, move: 7, range: [1, 1], cost: 280, color: '#a5523b', trim: '#ffd75e', ability: 'Charge', abDesc: '+6 ATK if it moved 4+ tiles this turn', glyph: 'horse' },
  rogue:    { name: 'Rogue',     hp: 24, atk: 12, def: 2, move: 6, range: [1, 1], cost: 190, color: '#3d3d4d', trim: '#b8e0c8', ability: 'Ambush', abDesc: 'First strike from forest deals +8 damage', glyph: 'hood' },
  catapult: { name: 'Catapult',  hp: 26, atk: 16, def: 1, move: 3, range: [3, 5], cost: 320, color: '#7d5a35', trim: '#c8b088', ability: 'Siege Stone', abDesc: 'Huge splash; cannot counterattack', glyph: 'catapult' },
  golem:    { name: 'Stone Golem', hp: 48, atk: 13, def: 7, move: 3, range: [1, 1], cost: 380, color: '#6e6e6e', trim: '#a8d8ea', ability: 'Slam', abDesc: 'Stuns target: it loses its next turn', glyph: 'golem' },
  ranger:   { name: 'Ranger',    hp: 26, atk: 11, def: 3, move: 6, range: [1, 2], cost: 230, color: '#2e6e5e', trim: '#f2d492', ability: 'Pathfinder', abDesc: 'Ignores forest and hill movement cost', glyph: 'leaf' },
  warlord:  { name: 'Warlord',   hp: 44, atk: 15, def: 5, move: 5, range: [1, 1], cost: 500, color: '#8e2f32', trim: '#ffd75e', ability: 'Rally', abDesc: 'Adjacent allies gain +3 ATK', glyph: 'crown' },
};

export const NAMES = ['Aldric','Bryn','Corin','Dalia','Edric','Freya','Garrick','Hilda','Ivo','Juna','Kael','Lira','Marek','Nessa','Orin','Petra','Quinn','Rhea','Soren','Tamsin','Ulric','Vera','Wren','Yara','Zephyr','Ansel','Bodhi','Cressa','Dorian','Elowen'];

// 16 named battles. biome drives terrain generation; foe = enemy roster;
// reward = gold; par = medal turn target.
export const BATTLES = [
  { name: 'Emberford Crossing', region: 'Ashen Marches', biome: 'river',  foe: ['spearman','archer','spearman','knight'], reward: 300, par: 6,  brief: 'Hold the ford against the first raiders.' },
  { name: 'Whisperwood Ambush', region: 'Ashen Marches', biome: 'forest', foe: ['rogue','archer','rogue','spearman','archer'], reward: 340, par: 7, brief: 'Shadows move between the pines.' },
  { name: 'Village of Millbrook', region: 'Green Vale', biome: 'village', foe: ['spearman','spearman','cavalry','archer','cleric'], reward: 380, par: 7, brief: 'Defend the mill and its people.' },
  { name: 'Hills of the Old Kings', region: 'Green Vale', biome: 'hills', foe: ['knight','archer','crossbow','spearman','knight'], reward: 420, par: 8, brief: 'High ground decides this fight.' },
  { name: 'Fort Cindergate', region: 'Ashen Marches', biome: 'fort', foe: ['knight','crossbow','mage','spearman','crossbow','knight'], reward: 500, par: 9, brief: 'Storm the gate before dusk.' },
  { name: 'The Sunken Causeway', region: 'Mistfen', biome: 'river', foe: ['ranger','archer','rogue','mage','ranger','spearman'], reward: 520, par: 9, brief: 'One road through the flood.' },
  { name: 'Mistfen Shrine', region: 'Mistfen', biome: 'forest', foe: ['mage','cleric','rogue','archer','mage','knight'], reward: 560, par: 9, brief: 'Break the cult at the shrine.' },
  { name: 'Bannerfall Bridge', region: 'Mistfen', biome: 'river', foe: ['cavalry','cavalry','crossbow','knight','archer','spearman'], reward: 620, par: 10, brief: 'Where the old banner fell.' },
  { name: 'Granite Pass', region: 'Stonewake Peaks', biome: 'mountain', foe: ['golem','crossbow','spearman','catapult','knight','archer'], reward: 700, par: 10, brief: 'Stone giants guard the pass.' },
  { name: 'Siege of Thornwall', region: 'Stonewake Peaks', biome: 'fort', foe: ['catapult','knight','crossbow','mage','knight','cleric','spearman'], reward: 780, par: 11, brief: 'Walls of thorn, hearts of iron.' },
  { name: 'The Gilded Fields', region: 'Green Vale', biome: 'village', foe: ['cavalry','ranger','archer','cavalry','mage','rogue'], reward: 820, par: 10, brief: 'Harvest gold, or blood.' },
  { name: 'Ravenscar Hollow', region: 'Stonewake Peaks', biome: 'forest', foe: ['rogue','rogue','mage','ranger','crossbow','warlord'], reward: 900, par: 11, brief: 'The Raven Warlord waits.' },
  { name: 'Twin Rivers Confluence', region: 'Mistfen', biome: 'river', foe: ['knight','mage','cavalry','archer','golem','cleric','crossbow'], reward: 980, par: 12, brief: 'Two rivers, one last stand.' },
  { name: 'Ashes of Emberford', region: 'Ashen Marches', biome: 'fort', foe: ['warlord','knight','catapult','mage','cavalry','crossbow','cleric'], reward: 1100, par: 12, brief: 'Return to where it began.' },
  { name: 'The Bannerfall Plain', region: 'Ashen Marches', biome: 'hills', foe: ['cavalry','knight','mage','golem','archer','ranger','warlord','cleric'], reward: 1300, par: 13, brief: 'Every banner on one field.' },
  { name: 'Throne of Cinders', region: 'Stonewake Peaks', biome: 'mountain', foe: ['warlord','golem','mage','catapult','knight','cavalry','crossbow','cleric'], reward: 1800, par: 14, brief: 'End the war. Raise the banner.' },
];

// 18 promotion upgrades (choose 1 of 3 at levels 3, 6, 9...)
export const UPGRADES = [
  { id: 'blade',   name: 'Tempered Blade',  desc: '+3 ATK',            apply: u => u.atk += 3 },
  { id: 'plate',   name: 'Riveted Plate',   desc: '+3 DEF',            apply: u => u.def += 3 },
  { id: 'boots',   name: 'Swift Boots',     desc: '+1 Move',           apply: u => u.move += 1 },
  { id: 'heart',   name: 'Iron Heart',      desc: '+12 Max HP, heal 12', apply: u => { u.maxHp += 12; u.hp += 12; } },
  { id: 'scope',   name: 'Far Scope',       desc: '+1 max range',      apply: u => u.range = [u.range[0], u.range[1] + 1] },
  { id: 'vamp',    name: 'Blood Banner',    desc: 'Heal 4 HP on kill', apply: u => u.vamp = (u.vamp || 0) + 4 },
  { id: 'thorn',   name: 'Thorn Mail',      desc: 'Attackers take 3',  apply: u => u.thorns = (u.thorns || 0) + 3 },
  { id: 'crit',    name: 'Keen Edge',       desc: '+15% crit (x1.6)',  apply: u => u.crit = (u.crit || 10) + 15 },
  { id: 'regen',   name: 'Field Dressing',  desc: 'Regen 3 HP / turn', apply: u => u.regen = (u.regen || 0) + 3 },
  { id: 'ward',    name: 'Aegis Charm',     desc: 'Magic damage halved', apply: u => u.ward = true },
  { id: 'stride',  name: 'Pathfinder Kit',  desc: 'Terrain cost = 1',  apply: u => u.pathfinder = true },
  { id: 'banner',  name: 'War Banner',      desc: 'Adjacent allies +2 ATK', apply: u => u.aura = (u.aura || 0) + 2 },
  { id: 'second',  name: 'Second Wind',     desc: 'Survive a fatal blow at 1 HP (once)', apply: u => u.secondWind = true },
  { id: 'greed',   name: 'Plunderer',       desc: '+40 gold per kill', apply: u => u.plunder = (u.plunder || 0) + 40 },
  { id: 'focus',   name: 'Battle Focus',    desc: 'Ability cooldown -1', apply: u => u.focus = true },
  { id: 'giant',   name: 'Giant Strength',  desc: '+2 ATK, +6 HP',    apply: u => { u.atk += 2; u.maxHp += 6; u.hp += 6; } },
  { id: 'ghost',   name: 'Ghost Step',      desc: 'Move through enemies', apply: u => u.ghost = true },
  { id: 'veteran', name: 'Veteran',         desc: '+1 ATK +1 DEF +4 HP', apply: u => { u.atk += 1; u.def += 1; u.maxHp += 4; u.hp += 4; } },
];

export const MEDALS = [
  { id: 'swift',  name: 'Swift Banner',  desc: 'Win within par turns' },
  { id: 'flawless', name: 'Unbroken Line', desc: 'Win with no unit fallen' },
  { id: 'rich',   name: 'Golden Harvest', desc: 'Win holding 1,500+ gold' },
  { id: 'veteran', name: 'Old Guard',     desc: 'Win with a level 6+ unit' },
  { id: 'slayer', name: 'Giant Slayer',  desc: 'Defeat a Warlord or Golem' },
  { id: 'campaign', name: 'Banner Raised', desc: 'Complete all 16 battles' },
];
