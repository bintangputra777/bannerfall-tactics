// Bannerfall Tactics — a complete turn-based tactics game.
// 16 campaign battles, 12 unit classes, terrain tactics, enemy AI,
// recruitment, promotions, medals. Mouse + keyboard, all art code-drawn.
import { COLS, ROWS, TERRAIN, CLASSES, NAMES, BATTLES, UPGRADES, MEDALS } from './data.js';

const cv = document.getElementById('game'), ctx = cv.getContext('2d');
const W = 1280, H = 720, TILE = 60, BX = 16, BY = 72;
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
let seed = (parseInt(params.get('seed') || '7', 10) >>> 0) || 7;
function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
function ri(a, b) { return a + Math.floor(rnd() * (b - a + 1)); }
function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }
const key = (x, y) => x + ',' + y;
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- persistent campaign ----------
let save = { gold: 650, unlocked: 1, medals: {}, roster: null, wins: 0 };
try { const s = JSON.parse(localStorage.getItem('bannerfall') || 'null'); if (s && !SHOT) save = s; } catch (e) { /* fresh */ }
function persist() { if (!SHOT) try { localStorage.setItem('bannerfall', JSON.stringify(save)); } catch (e) {} }

let uid = 1;
function makeUnit(cls, side, x, y, level) {
  const c = CLASSES[cls];
  const u = { id: uid++, cls, side, x, y, name: pick(NAMES), level: level || 1, xp: 0,
    maxHp: c.hp, hp: c.hp, atk: c.atk, def: c.def, move: c.move, range: [...c.range],
    acted: false, moved: false, cd: 0, stunned: false, upgrades: [], kills: 0, movedTiles: 0 };
  for (let i = 1; i < u.level; i++) { u.maxHp += 3; u.hp += 3; u.atk += 1; if (i % 2) u.def += 1; }
  return u;
}
if (!save.roster) {
  save.roster = [['knight', 3], ['archer', 2], ['mage', 2], ['cleric', 2], ['cavalry', 2], ['spearman', 1], ['rogue', 1]]
    .map(([c, l]) => { const u = makeUnit(c, 'player', 0, 0, l); return u; });
  persist();
}

// ---------- battle state ----------
let screen = 'campaign'; // battle | campaign | roster | victory
let battle = null, log = [], floaters = [], particles = [], buttons = [];
let hover = null, cursor = { x: 3, y: 5 }, animT = 0, aiQueue = [], aiTimer = 0;
let victoryInfo = null, recruitSel = 'archer', promoQueue = [];

function genTerrain(biome, bseed) {
  seed = bseed >>> 0;
  const g = [];
  for (let y = 0; y < ROWS; y++) { g.push([]); for (let x = 0; x < COLS; x++) g[y].push('grass'); }
  const blob = (t, n, x0, x1) => { for (let i = 0; i < n; i++) { let x = ri(x0, x1), y = ri(0, ROWS - 1); for (let j = 0; j < ri(2, 5); j++) { if (x >= 0 && x < COLS && y >= 0 && y < ROWS) g[y][x] = t; x += ri(-1, 1); y += ri(-1, 1); } } };
  if (biome === 'river') { const rx = ri(6, 8); for (let y = 0; y < ROWS; y++) { g[y][rx] = 'water'; if (rnd() < 0.4) g[y][rx + 1] = 'water'; } const by = ri(2, 7); g[by][rx] = 'road'; g[by][rx + 1] = 'road'; g[by - 1][rx] = 'road'; blob('forest', 3, 0, 12); blob('hill', 2, 0, 12); }
  else if (biome === 'forest') { blob('forest', 9, 2, 12); blob('hill', 2, 0, 12); blob('village', 1, 4, 9); }
  else if (biome === 'hills') { blob('hill', 8, 2, 12); blob('forest', 3, 0, 12); blob('mountain', 2, 5, 9); }
  else if (biome === 'fort') { for (let y = 1; y < ROWS - 1; y++) g[y][10] = 'fort'; g[4][10] = 'road'; g[5][10] = 'road'; blob('forest', 3, 0, 8); blob('hill', 2, 0, 8); g[2][12] = 'fort'; g[7][12] = 'fort'; }
  else if (biome === 'village') { blob('village', 5, 3, 10); blob('forest', 3, 0, 12); for (let x = 0; x < COLS; x++) g[5][x] = 'road'; blob('hill', 1, 0, 12); }
  else if (biome === 'mountain') { blob('mountain', 7, 4, 10); blob('hill', 5, 0, 12); blob('forest', 2, 0, 12); for (let x = 0; x < COLS; x++) if (g[5][x] === 'mountain') g[5][x] = 'road'; }
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < 2; x++) if (g[y][x] === 'water' || g[y][x] === 'mountain') g[y][x] = 'grass';
  return g;
}

function startBattle(idx) {
  const b = BATTLES[idx];
  seed = 1000 + idx * 77;
  const grid = genTerrain(b.biome, 5000 + idx * 131);
  const units = [];
  const squad = save.roster.slice(0, 8).map(r => { const u = { ...r, range: [...r.range], upgrades: [...(r.upgrades || [])], side: 'player', acted: false, moved: false, cd: 0, stunned: false, movedTiles: 0 }; return u; });
  const spots = [[1,1],[1,3],[1,5],[1,7],[2,2],[2,4],[2,6],[0,4]];
  squad.forEach((u, i) => { u.x = spots[i][0]; u.y = spots[i][1]; units.push(u); });
  const espots = [[12,1],[12,3],[12,5],[12,7],[11,2],[11,4],[11,6],[13,4]];
  b.foe.forEach((cls, i) => { const lvl = 1 + Math.floor(idx / 3) + (cls === 'warlord' || cls === 'golem' ? 2 : 0); const u = makeUnit(cls, 'enemy', espots[i][0], espots[i][1], lvl); units.push(u); });
  battle = { idx, def: b, grid, units, turn: 1, phase: 'player', sel: null, moveTiles: null, atkTiles: null, mode: 'idle', goldEarned: 0, fallen: 0, slainBig: false };
  log = [`Battle ${idx + 1}: ${b.name}`, b.brief, 'Select a unit — blue tiles move, red tiles strike.'];
  screen = 'battle';
}
function unitAt(x, y) { return battle.units.find(u => u.hp > 0 && u.x === x && u.y === y); }
function terrainAt(x, y) { return TERRAIN[battle.grid[y][x]]; }

function moveRange(u) {
  const cost = { [key(u.x, u.y)]: 0 }, q = [[u.x, u.y]];
  while (q.length) {
    const [x, y] = q.shift(), c0 = cost[key(x, y)];
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      let step = terrainAt(nx, ny).move;
      if (u.pathfinder || u.cls === 'ranger') step = Math.min(step, 1);
      if (step > 50) continue;
      const occ = unitAt(nx, ny);
      if (occ && occ.side !== u.side && !u.ghost) continue;
      const nc = c0 + step;
      if (nc <= u.move && (cost[key(nx, ny)] === undefined || nc < cost[key(nx, ny)])) { cost[key(nx, ny)] = nc; q.push([nx, ny]); }
    }
  }
  for (const k in cost) { const [x, y] = k.split(',').map(Number); if (unitAt(x, y) && !(x === u.x && y === u.y)) delete cost[k]; }
  return cost;
}
function attackTiles(u) {
  const out = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const d = Math.abs(x - u.x) + Math.abs(y - u.y); if (d >= u.range[0] && d <= u.range[1]) out.push([x, y]); }
  return out;
}
function addLog(s) { log.push(s); if (log.length > 40) log.shift(); }
function floater(x, y, text, color, big) { floaters.push({ x: BX + x * TILE + TILE / 2, y: BY + y * TILE + 14, text, color, t: 0, big: !!big }); }
function burst(x, y, color, n) { for (let i = 0; i < (n || 14); i++) particles.push({ x: BX + x * TILE + 30, y: BY + y * TILE + 30, vx: (rnd() - 0.5) * 5, vy: -rnd() * 4 - 1, t: 0, color }); }

function damage(attacker, defender, opts) {
  opts = opts || {};
  let atk = attacker.atk + (opts.bonus || 0);
  for (const a of battle.units) if (a.hp > 0 && a.side === attacker.side && a !== attacker && dist(a, attacker) === 1) atk += (a.aura || 0) + (a.cls === 'warlord' ? 3 : 0);
  let def = opts.pierce ? 0 : defender.def + terrainAt(defender.x, defender.y).def + (defender.shieldWall ? 4 : 0);
  let dmg = Math.max(1, atk - def + ri(-2, 2));
  if (defender.ward && (attacker.cls === 'mage' || attacker.cls === 'catapult')) dmg = Math.ceil(dmg / 2);
  const crit = rnd() * 100 < (attacker.crit || 10);
  if (crit) dmg = Math.round(dmg * 1.6);
  defender.hp -= dmg;
  floater(defender.x, defender.y, '-' + dmg + (crit ? ' CRIT!' : ''), crit ? '#ffd75e' : '#ff6b5e', crit);
  burst(defender.x, defender.y, crit ? '#ffd75e' : '#ff8a75', crit ? 22 : 12);
  addLog(`${attacker.name} the ${CLASSES[attacker.cls].name} hits ${defender.name} for ${dmg}${crit ? ' (critical!)' : ''}.`);
  if (defender.thorns && attacker.hp > 0) { attacker.hp -= defender.thorns; floater(attacker.x, attacker.y, '-' + defender.thorns, '#b8e0c8'); }
  if (defender.hp <= 0) killUnit(attacker, defender);
  else if (!opts.noCounter && defender.range[0] <= dist(attacker, defender) && dist(attacker, defender) <= defender.range[1] && defender.cls !== 'catapult') {
    let cd = Math.max(1, Math.round((defender.atk - attacker.def) * (defender.braced ? 1.4 : 0.7)));
    attacker.hp -= cd; floater(attacker.x, attacker.y, '-' + cd, '#ffb35e');
    addLog(`${defender.name} counterattacks for ${cd}.`);
    if (attacker.hp <= 0) killUnit(defender, attacker);
  }
  checkEnd();
}
function killUnit(killer, victim) {
  if (victim.secondWind && !victim.windUsed) { victim.hp = 1; victim.windUsed = true; floater(victim.x, victim.y, 'SECOND WIND!', '#b8e0c8', true); addLog(`${victim.name} refuses to fall!`); return; }
  victim.hp = 0; burst(victim.x, victim.y, '#ffffff', 26);
  floater(victim.x, victim.y, 'FALLEN', '#ffffff', true);
  addLog(`${victim.name} the ${CLASSES[victim.cls].name} has fallen!`);
  if (victim.side === 'player') battle.fallen++;
  if (victim.cls === 'warlord' || victim.cls === 'golem') battle.slainBig = true;
  if (killer && killer.side === 'player') {
    killer.kills++; gainXp(killer, 34);
    const g = 30 + (killer.plunder || 0); battle.goldEarned += g; save.gold += g;
    if (killer.vamp) killer.hp = Math.min(killer.maxHp, killer.hp + killer.vamp);
  }
}
function gainXp(u, amt) {
  u.xp += amt;
  while (u.xp >= 100) { u.xp -= 100; u.level++; u.maxHp += 3; u.hp = Math.min(u.maxHp, u.hp + 6); u.atk += 1; if (u.level % 2) u.def += 1;
    floater(u.x, u.y, 'LEVEL ' + u.level + '!', '#ffd75e', true); addLog(`${u.name} reached level ${u.level}!`);
    if (u.level % 3 === 0) promoQueue.push(u); }
}
function checkEnd() {
  if (!battle || battle.over) return;
  const foes = battle.units.filter(u => u.side === 'enemy' && u.hp > 0).length;
  const mine = battle.units.filter(u => u.side === 'player' && u.hp > 0).length;
  if (foes === 0) endBattle(true);
  else if (mine === 0) endBattle(false);
}
function endBattle(won) {
  battle.over = true;
  // write survivors back to roster
  for (const u of battle.units) if (u.side === 'player') { const r = save.roster.find(r => r.id === u.id); if (r) Object.assign(r, { ...u, hp: Math.max(1, u.hp) }); }
  const medals = [];
  if (won) {
    save.wins++; save.gold += battle.def.reward; battle.goldEarned += battle.def.reward;
    save.unlocked = Math.max(save.unlocked, Math.min(16, battle.idx + 2));
    const award = (id) => { if (!save.medals[id]) { save.medals[id] = true; } medals.push(MEDALS.find(m => m.id === id)); };
    if (battle.turn <= battle.def.par) award('swift');
    if (battle.fallen === 0) award('flawless');
    if (save.gold >= 1500) award('rich');
    if (battle.units.some(u => u.side === 'player' && u.level >= 6)) award('veteran');
    if (battle.slainBig) award('slayer');
    if (save.unlocked >= 16 && battle.idx === 15) award('campaign');
  }
  victoryInfo = { won, medals, turns: battle.turn, gold: battle.goldEarned, fallen: battle.fallen, name: battle.def.name, idx: battle.idx };
  persist();
  setTimeout(() => { screen = 'victory'; }, SHOT ? 0 : 900);
}

// ---------- actions ----------
function select(u) {
  battle.sel = u; battle.mode = 'move';
  battle.moveTiles = u.moved ? { [key(u.x, u.y)]: 0 } : moveRange(u);
  battle.atkTiles = attackTiles(u);
}
function deselect() { battle.sel = null; battle.mode = 'idle'; battle.moveTiles = null; battle.atkTiles = null; }
function finishUnit(u) { u.acted = true; if (battle.sel === u) deselect(); checkEnd(); }
function doAttack(u, target) {
  let bonus = 0;
  if (u.cls === 'cavalry' && u.movedTiles >= 4) { bonus += 6; addLog('Charge! +6 ATK.'); }
  if (u.cls === 'rogue' && battle.grid[u.y][u.x] === 'forest') { bonus += 8; addLog('Ambush from the trees! +8.'); }
  damage(u, target, { bonus });
  if (u.cls === 'mage' || u.cls === 'catapult') splash(u, target, u.cls === 'catapult' ? 8 : 5);
  gainXp(u, 12);
  finishUnit(u);
}
function splash(u, center, amt) {
  for (const t of battle.units) if (t.hp > 0 && t !== center && t.side !== u.side && dist(t, center) === 1) {
    t.hp -= amt; floater(t.x, t.y, '-' + amt, '#ff9d5c'); burst(t.x, t.y, '#ff9d5c', 8);
    if (t.hp <= 0) killUnit(u, t);
  }
}
function useAbility(u) {
  if (u.cd > 0 || u.acted) return;
  const foes = battle.units.filter(t => t.hp > 0 && t.side !== u.side);
  const allies = battle.units.filter(t => t.hp > 0 && t.side === u.side);
  u.cd = u.focus ? 2 : 3;
  if (u.cls === 'cleric') { const t = allies.filter(a => dist(a, u) <= 2).sort((a, b) => a.hp - b.hp)[0] || u;
    t.hp = Math.min(t.maxHp, t.hp + 16); floater(t.x, t.y, '+16', '#8fe388', true); burst(t.x, t.y, '#8fe388'); addLog(`${u.name} mends ${t.name} for 16 HP.`); }
  else if (u.cls === 'knight') { u.shieldWall = true; allies.filter(a => dist(a, u) === 1).forEach(a => a.shieldWall = true);
    floater(u.x, u.y, 'SHIELD WALL', '#a8d8ea', true); addLog(`${u.name} raises a shield wall.`); }
  else if (u.cls === 'spearman') { u.braced = true; floater(u.x, u.y, 'BRACED', '#b8e0c8', true); addLog(`${u.name} braces for counterattacks.`); }
  else if (u.cls === 'warlord') { allies.filter(a => dist(a, u) <= 2).forEach(a => { a.atk += 2; floater(a.x, a.y, '+2 ATK', '#ffd75e'); }); addLog(`${u.name} rallies the line! +2 ATK.`); }
  else if (u.cls === 'golem') { const t = foes.filter(f => dist(f, u) === 1)[0]; if (!t) { u.cd = 0; addLog('No enemy beside the golem.'); return; }
    t.stunned = true; damage(u, t, { bonus: 2, noCounter: true }); floater(t.x, t.y, 'STUNNED', '#a8d8ea', true); }
  else { // ranged abilities hit nearest foe in extended range
    const t = foes.filter(f => dist(f, u) <= u.range[1] + 1).sort((a, b) => dist(a, u) - dist(b, u))[0];
    if (!t) { u.cd = 0; addLog('No enemy in ability range.'); return; }
    if (u.cls === 'archer') { damage(u, t, { bonus: 2, noCounter: true }); splash(u, t, 5); addLog('Volley rains down!'); }
    else if (u.cls === 'crossbow') { damage(u, t, { bonus: 3, pierce: true, noCounter: true }); addLog('Piercing bolt ignores armor!'); }
    else if (u.cls === 'mage') { damage(u, t, { bonus: 4, noCounter: true }); splash(u, t, 7); addLog('Fireball!'); }
    else if (u.cls === 'catapult') { damage(u, t, { bonus: 4, noCounter: true }); splash(u, t, 10); addLog('Siege stone crashes down!'); }
    else if (u.cls === 'cavalry') { damage(u, t, { bonus: 6 }); }
    else if (u.cls === 'rogue') { damage(u, t, { bonus: 8, noCounter: true }); addLog('Ambush strike!'); }
    else if (u.cls === 'ranger') { damage(u, t, { bonus: 3, noCounter: true }); u.hp = Math.min(u.maxHp, u.hp + 5); }
  }
  gainXp(u, 10); finishUnit(u);
}
function endTurn() {
  if (!battle || battle.phase !== 'player' || battle.over) return;
  deselect(); battle.phase = 'enemy';
  for (const u of battle.units) if (u.side === 'player') { u.shieldWall = false; u.braced = false; }
  aiQueue = battle.units.filter(u => u.side === 'enemy' && u.hp > 0);
  aiTimer = 500; addLog(`— Enemy turn ${battle.turn} —`);
}
function aiStep(u) {
  if (u.hp <= 0) return;
  if (u.stunned) { u.stunned = false; floater(u.x, u.y, 'STUNNED', '#a8d8ea'); return; }
  const targets = battle.units.filter(t => t.side === 'player' && t.hp > 0);
  if (!targets.length) return;
  const inRange = targets.filter(t => { const d = dist(u, t); return d >= u.range[0] && d <= u.range[1]; })
    .sort((a, b) => a.hp - b.hp)[0];
  if (u.cls === 'cleric') { const hurt = battle.units.filter(t => t.side === 'enemy' && t.hp > 0 && t.hp < t.maxHp * 0.6)[0];
    if (hurt) { hurt.hp = Math.min(hurt.maxHp, hurt.hp + 14); floater(hurt.x, hurt.y, '+14', '#8fe388', true); addLog(`Enemy cleric mends ${hurt.name}.`); return; } }
  if (inRange && rnd() < 0.85) { damage(u, inRange, {}); if ((u.cls === 'mage' || u.cls === 'catapult') && inRange.hp > 0) splash(u, inRange, 5); return; }
  const range = moveRange(u);
  let best = null, bestScore = 1e9;
  for (const k in range) { const [x, y] = k.split(',').map(Number);
    const d = Math.min(...targets.map(t => Math.abs(t.x - x) + Math.abs(t.y - y)));
    const canHit = d >= u.range[0] && d <= u.range[1] ? 0 : 100;
    const score = canHit + d * 2 - terrainAt(x, y).def;
    if (score < bestScore) { bestScore = score; best = [x, y]; } }
  if (best) { u.movedTiles = Math.abs(best[0] - u.x) + Math.abs(best[1] - u.y); u.x = best[0]; u.y = best[1]; }
  const t2 = targets.filter(t => t.hp > 0 && dist(u, t) >= u.range[0] && dist(u, t) <= u.range[1]).sort((a, b) => a.hp - b.hp)[0];
  if (t2) { let bonus = (u.cls === 'cavalry' && u.movedTiles >= 4) ? 6 : 0; damage(u, t2, { bonus }); if (u.cls === 'mage' || u.cls === 'catapult') splash(u, t2, 5); }
}
function startPlayerTurn() {
  battle.turn++; battle.phase = 'player';
  for (const u of battle.units) { u.acted = false; u.moved = false; u.movedTiles = 0; if (u.cd > 0) u.cd--;
    if (u.hp > 0 && u.regen) u.hp = Math.min(u.maxHp, u.hp + u.regen);
    if (u.hp > 0 && battle.grid[u.y][u.x] === 'village' && u.side === 'player') { save.gold += 25; floater(u.x, u.y, '+25g', '#ffd75e'); } }
  addLog(`— Turn ${battle.turn}: your move —`);
}

// ---------- drawing helpers ----------
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function panel(x, y, w, h, fill) { rr(x, y, w, h, 12); ctx.fillStyle = fill || 'rgba(24,28,40,0.92)'; ctx.fill(); ctx.strokeStyle = '#c9a44c'; ctx.lineWidth = 2; ctx.stroke(); }
function text(s, x, y, size, color, align, weight) { ctx.font = `${weight || 700} ${size}px Georgia, 'Times New Roman', serif`; ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y); }
function sans(s, x, y, size, color, align, weight) { ctx.font = `${weight || 600} ${size}px 'Segoe UI', Arial, sans-serif`; ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y); }
function button(x, y, w, h, label, action, opts) {
  opts = opts || {};
  const hov = hover && hover.x >= x && hover.x <= x + w && hover.y >= y && hover.y <= y + h;
  rr(x, y, w, h, 9); ctx.fillStyle = opts.disabled ? '#3a3f4d' : hov ? '#e0b34c' : (opts.color || '#8e2f32'); ctx.fill();
  ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 1.5; ctx.stroke();
  sans(label, x + w / 2, y + h / 2 + 1, opts.size || 16, opts.disabled ? '#8a8f9d' : hov ? '#241a08' : '#fff6e0', 'center', 800);
  if (!opts.disabled) buttons.push({ x, y, w, h, action });
}
function drawGlyph(g, cx, cy, s, trim) {
  ctx.strokeStyle = trim; ctx.fillStyle = trim; ctx.lineWidth = 3; ctx.lineCap = 'round';
  if (g === 'shield') { ctx.beginPath(); ctx.moveTo(cx, cy - s); ctx.lineTo(cx + s * 0.8, cy - s * 0.6); ctx.lineTo(cx + s * 0.8, cy + s * 0.2); ctx.quadraticCurveTo(cx + s * 0.8, cy + s * 0.9, cx, cy + s); ctx.quadraticCurveTo(cx - s * 0.8, cy + s * 0.9, cx - s * 0.8, cy + s * 0.2); ctx.lineTo(cx - s * 0.8, cy - s * 0.6); ctx.closePath(); ctx.fill(); }
  else if (g === 'spear') { ctx.beginPath(); ctx.moveTo(cx - s * 0.6, cy + s); ctx.lineTo(cx + s * 0.5, cy - s * 0.5); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx + s * 0.5, cy - s); ctx.lineTo(cx + s * 0.9, cy - s * 0.3); ctx.lineTo(cx + s * 0.2, cy - s * 0.2); ctx.closePath(); ctx.fill(); }
  else if (g === 'bow') { ctx.beginPath(); ctx.arc(cx - s * 0.2, cy, s, -1.2, 1.2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx - s * 0.2 + Math.cos(-1.2) * s, cy + Math.sin(-1.2) * s); ctx.lineTo(cx - s * 0.2 + Math.cos(1.2) * s, cy + Math.sin(1.2) * s); ctx.lineWidth = 1.5; ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx - s * 0.5, cy); ctx.lineTo(cx + s, cy); ctx.lineWidth = 2.5; ctx.stroke(); }
  else if (g === 'crossbow') { ctx.beginPath(); ctx.moveTo(cx - s, cy - s * 0.5); ctx.quadraticCurveTo(cx, cy + s * 0.2, cx + s, cy - s * 0.5); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx, cy - s * 0.2); ctx.lineTo(cx, cy + s); ctx.stroke(); }
  else if (g === 'hat') { ctx.beginPath(); ctx.moveTo(cx, cy - s * 1.2); ctx.lineTo(cx + s * 0.55, cy + s * 0.3); ctx.lineTo(cx - s * 0.55, cy + s * 0.3); ctx.closePath(); ctx.fill(); ctx.fillRect(cx - s, cy + s * 0.3, s * 2, s * 0.28); ctx.beginPath(); ctx.arc(cx + s * 0.75, cy - s * 0.7, s * 0.3, 0, 7); ctx.fillStyle = '#ff9d5c'; ctx.fill(); }
  else if (g === 'cross') { ctx.fillRect(cx - s * 0.28, cy - s, s * 0.56, s * 2); ctx.fillRect(cx - s * 0.8, cy - s * 0.35, s * 1.6, s * 0.56); }
  else if (g === 'horse') { ctx.beginPath(); ctx.ellipse(cx - s * 0.1, cy + s * 0.25, s * 0.95, s * 0.5, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(cx + s * 0.5, cy); ctx.lineTo(cx + s, cy - s * 0.9); ctx.lineTo(cx + s * 1.15, cy - s * 0.55); ctx.lineTo(cx + s * 0.85, cy + s * 0.1); ctx.closePath(); ctx.fill(); ctx.fillRect(cx - s * 0.8, cy + s * 0.6, s * 0.22, s * 0.6); ctx.fillRect(cx + s * 0.45, cy + s * 0.6, s * 0.22, s * 0.6); }
  else if (g === 'hood') { ctx.beginPath(); ctx.arc(cx, cy - s * 0.1, s * 0.85, Math.PI, 0); ctx.quadraticCurveTo(cx + s * 0.9, cy + s, cx, cy + s); ctx.quadraticCurveTo(cx - s * 0.9, cy + s, cx - s * 0.85, cy - s * 0.1); ctx.fill(); ctx.fillStyle = '#1c1c26'; ctx.beginPath(); ctx.arc(cx, cy, s * 0.45, 0, 7); ctx.fill(); }
  else if (g === 'catapult') { ctx.beginPath(); ctx.arc(cx - s * 0.55, cy + s * 0.65, s * 0.38, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(cx + s * 0.6, cy + s * 0.65, s * 0.38, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(cx - s * 0.7, cy + s * 0.5); ctx.lineTo(cx + s * 0.7, cy + s * 0.5); ctx.lineTo(cx, cy - s * 0.2); ctx.closePath(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx, cy - s * 0.2); ctx.lineTo(cx + s * 0.8, cy - s); ctx.stroke(); ctx.beginPath(); ctx.arc(cx + s * 0.85, cy - s * 1.05, s * 0.3, 0, 7); ctx.fill(); }
  else if (g === 'golem') { rr(cx - s * 0.8, cy - s * 0.7, s * 1.6, s * 1.5, 6); ctx.fill(); ctx.fillStyle = '#2c2c2c'; ctx.fillRect(cx - s * 0.45, cy - s * 0.25, s * 0.28, s * 0.28); ctx.fillRect(cx + s * 0.2, cy - s * 0.25, s * 0.28, s * 0.28); ctx.fillStyle = trim; ctx.fillRect(cx - s * 1.15, cy - s * 0.4, s * 0.35, s * 1.1); ctx.fillRect(cx + s * 0.8, cy - s * 0.4, s * 0.35, s * 1.1); }
  else if (g === 'leaf') { ctx.beginPath(); ctx.moveTo(cx, cy - s); ctx.quadraticCurveTo(cx + s, cy - s * 0.2, cx, cy + s); ctx.quadraticCurveTo(cx - s, cy - s * 0.2, cx, cy - s); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.moveTo(cx, cy - s); ctx.lineTo(cx, cy + s); ctx.stroke(); }
  else if (g === 'crown') { ctx.beginPath(); ctx.moveTo(cx - s, cy + s * 0.7); ctx.lineTo(cx - s, cy - s * 0.4); ctx.lineTo(cx - s * 0.4, cy + s * 0.1); ctx.lineTo(cx, cy - s); ctx.lineTo(cx + s * 0.4, cy + s * 0.1); ctx.lineTo(cx + s, cy - s * 0.4); ctx.lineTo(cx + s, cy + s * 0.7); ctx.closePath(); ctx.fill(); }
}
function drawUnit(u, px, py, scale) {
  const c = CLASSES[u.cls], s = scale || 1;
  const bob = Math.sin(animT / 380 + u.id * 1.7) * 2 * s;
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(px, py + 20 * s, 20 * s, 7 * s, 0, 0, 7); ctx.fill();
  // banner pole + pennant (side color)
  ctx.strokeStyle = '#4a3826'; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(px + 17 * s, py + 18 * s); ctx.lineTo(px + 17 * s, py - 30 * s); ctx.stroke();
  ctx.fillStyle = u.side === 'player' ? '#2e7cd6' : '#d63a2e';
  ctx.beginPath(); ctx.moveTo(px + 17 * s, py - 30 * s); ctx.lineTo(px + 34 * s, py - 24 * s); ctx.lineTo(px + 17 * s, py - 18 * s); ctx.closePath(); ctx.fill();
  // body
  const grad = ctx.createLinearGradient(px, py - 22 * s, px, py + 20 * s);
  grad.addColorStop(0, c.color); grad.addColorStop(1, '#22242e');
  rr(px - 17 * s, py - 20 * s + bob, 34 * s, 40 * s, 10 * s); ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = u.side === 'player' ? '#7db8f0' : '#f08a7d'; ctx.lineWidth = 2.5 * s; ctx.stroke();
  drawGlyph(c.glyph, px - 2 * s, py + bob, 11 * s, c.trim);
  // level pips
  for (let i = 0; i < Math.min(5, u.level); i++) { ctx.fillStyle = '#ffd75e'; ctx.beginPath(); ctx.arc(px - 12 * s + i * 6 * s, py + 25 * s, 2.2 * s, 0, 7); ctx.fill(); }
  // HP bar + numbers
  const w = 44 * s, frac = clamp(u.hp / u.maxHp, 0, 1);
  rr(px - w / 2, py - 40 * s, w, 9 * s, 4); ctx.fillStyle = 'rgba(10,10,16,0.8)'; ctx.fill();
  rr(px - w / 2 + 1, py - 39 * s, (w - 2) * frac, 7 * s, 3); ctx.fillStyle = frac > 0.5 ? '#5ec95e' : frac > 0.25 ? '#e0b34c' : '#e04c3c'; ctx.fill();
  sans(`${u.hp}`, px, py - 35.5 * s, 9 * s, '#ffffff', 'center', 800);
  if (u.acted && u.side === 'player') { ctx.fillStyle = 'rgba(16,18,26,0.45)'; rr(px - 19 * s, py - 42 * s, 48 * s, 70 * s, 10 * s); ctx.fill(); }
  if (u.stunned) sans('STUN', px, py - 50 * s, 11 * s, '#a8d8ea', 'center', 800);
}
function drawTerrainTile(t, x, y) {
  const px = BX + x * TILE, py = BY + y * TILE, info = TERRAIN[t];
  ctx.fillStyle = (x + y) % 2 ? info.color : info.dark; ctx.fillRect(px, py, TILE, TILE);
  const h = ((x * 73856093) ^ (y * 19349663)) >>> 0;
  if (t === 'grass') { ctx.strokeStyle = 'rgba(46,90,30,0.5)'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { const gx = px + 10 + (h >> (i * 4)) % 40, gy = py + 16 + (h >> (i * 6)) % 34; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 8); ctx.moveTo(gx + 4, gy); ctx.lineTo(gx + 6, gy - 9); ctx.stroke(); } }
  else if (t === 'forest') { for (const [ox, oy, s] of [[18, 24, 15], [40, 20, 12], [29, 42, 14]]) { ctx.fillStyle = '#5a4028'; ctx.fillRect(px + ox - 2, py + oy + s * 0.6, 4, 8); ctx.fillStyle = '#2e5d2a'; ctx.beginPath(); ctx.moveTo(px + ox, py + oy - s); ctx.lineTo(px + ox + s * 0.75, py + oy + s * 0.75); ctx.lineTo(px + ox - s * 0.75, py + oy + s * 0.75); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#3f7d38'; ctx.beginPath(); ctx.moveTo(px + ox, py + oy - s); ctx.lineTo(px + ox + s * 0.45, py + oy + s * 0.2); ctx.lineTo(px + ox - s * 0.45, py + oy + s * 0.2); ctx.closePath(); ctx.fill(); } }
  else if (t === 'hill') { ctx.fillStyle = '#cbb877'; ctx.beginPath(); ctx.ellipse(px + 30, py + 40, 24, 13, 0, Math.PI, 0); ctx.fill(); ctx.strokeStyle = '#8a743c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(px + 30, py + 40, 15, 8, 0, Math.PI, 0); ctx.stroke(); }
  else if (t === 'water') { ctx.strokeStyle = 'rgba(200,230,255,0.75)'; ctx.lineWidth = 2.5; for (let i = 0; i < 2; i++) { const wy = py + 18 + i * 22 + Math.sin(animT / 500 + x + y) * 2; ctx.beginPath(); ctx.moveTo(px + 6, wy); ctx.quadraticCurveTo(px + 18, wy - 6, px + 30, wy); ctx.quadraticCurveTo(px + 42, wy + 6, px + 54, wy); ctx.stroke(); } }
  else if (t === 'road') { ctx.fillStyle = 'rgba(140,110,70,0.55)'; ctx.fillRect(px, py + 22, TILE, 16); ctx.fillStyle = 'rgba(90,70,45,0.6)'; for (let i = 0; i < 3; i++) ctx.beginPath(), ctx.arc(px + 12 + i * 18, py + 30 + ((h >> i) % 5) - 2, 3, 0, 7), ctx.fill(); }
  else if (t === 'fort') { ctx.fillStyle = '#7d7260'; ctx.fillRect(px + 6, py + 14, 48, 38); ctx.fillStyle = '#958a72'; for (let i = 0; i < 4; i++) ctx.fillRect(px + 6 + i * 13, py + 6, 9, 12); ctx.fillStyle = '#4a4234'; ctx.fillRect(px + 24, py + 32, 12, 20); ctx.fillStyle = '#d63a2e'; ctx.beginPath(); ctx.moveTo(px + 30, py + 6); ctx.lineTo(px + 44, py + 10); ctx.lineTo(px + 30, py + 14); ctx.fill(); }
  else if (t === 'village') { ctx.fillStyle = '#e8dcc0'; ctx.fillRect(px + 14, py + 26, 32, 24); ctx.fillStyle = '#a5523b'; ctx.beginPath(); ctx.moveTo(px + 10, py + 27); ctx.lineTo(px + 30, py + 10); ctx.lineTo(px + 50, py + 27); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#5a4028'; ctx.fillRect(px + 26, py + 36, 9, 14); ctx.fillStyle = '#ffd75e'; ctx.fillRect(px + 17, py + 33, 7, 7); ctx.fillRect(px + 38, py + 33, 7, 7); }
  else if (t === 'mountain') { ctx.fillStyle = '#6e675a'; ctx.beginPath(); ctx.moveTo(px + 4, py + 54); ctx.lineTo(px + 30, py + 6); ctx.lineTo(px + 56, py + 54); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#f4f6f8'; ctx.beginPath(); ctx.moveTo(px + 21, py + 22); ctx.lineTo(px + 30, py + 6); ctx.lineTo(px + 39, py + 22); ctx.lineTo(px + 33, py + 18); ctx.lineTo(px + 30, py + 24); ctx.lineTo(px + 26, py + 18); ctx.closePath(); ctx.fill(); }
  ctx.strokeStyle = 'rgba(30,34,24,0.35)'; ctx.lineWidth = 1; ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}
function topBar(title, sub) {
  const g = ctx.createLinearGradient(0, 0, 0, 60); g.addColorStop(0, '#2b2118'); g.addColorStop(1, '#191410');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 60);
  ctx.fillStyle = '#c9a44c'; ctx.fillRect(0, 58, W, 2);
  text('⚑ BANNERFALL TACTICS', 18, 30, 25, '#ffd75e');
  text(title, 430, 30, 24, '#fff6e0');
  if (sub) sans(sub, 430, 50, 13, '#cbb98a');
  sans(`◉ ${save.gold.toLocaleString()} gold`, 1080, 30, 21, '#ffd75e', 'right', 800);
  sans(`★ ${Object.keys(save.medals).length}/${MEDALS.length} medals`, 1262, 30, 16, '#e8e3c8', 'right', 700);
}

// ---------- screens ----------
function drawBattle() {
  const b = battle;
  const bg = ctx.createLinearGradient(0, 60, 0, H); bg.addColorStop(0, '#26301f'); bg.addColorStop(1, '#141a12');
  ctx.fillStyle = bg; ctx.fillRect(0, 60, W, H - 60);
  topBar(`Battle ${b.idx + 1}/16 — ${b.def.name}`, `${b.def.region} · ${b.def.brief}`);
  // board frame
  rr(BX - 6, BY - 6, COLS * TILE + 12, ROWS * TILE + 12, 10); ctx.fillStyle = '#3a2c1c'; ctx.fill(); ctx.strokeStyle = '#c9a44c'; ctx.lineWidth = 2; ctx.stroke();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTerrainTile(b.grid[y][x], x, y);
  // range highlights
  if (b.sel && b.phase === 'player') {
    for (const k in b.moveTiles || {}) { const [x, y] = k.split(',').map(Number);
      ctx.fillStyle = 'rgba(46,124,214,0.42)'; ctx.fillRect(BX + x * TILE + 2, BY + y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(150,200,255,0.95)'; ctx.lineWidth = 2; ctx.strokeRect(BX + x * TILE + 2, BY + y * TILE + 2, TILE - 4, TILE - 4); }
    for (const [x, y] of b.atkTiles || []) { ctx.fillStyle = 'rgba(214,58,46,0.38)'; ctx.fillRect(BX + x * TILE + 2, BY + y * TILE + 2, TILE - 4, TILE - 4); ctx.strokeStyle = 'rgba(255,120,95,0.95)'; ctx.lineWidth = 2; ctx.strokeRect(BX + x * TILE + 2, BY + y * TILE + 2, TILE - 4, TILE - 4); }
  }
  // cursor + hover
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.strokeRect(BX + cursor.x * TILE + 3, BY + cursor.y * TILE + 3, TILE - 6, TILE - 6);
  // units
  const sorted = [...b.units].filter(u => u.hp > 0).sort((a, c) => a.y - c.y);
  for (const u of sorted) {
    const px = BX + u.x * TILE + 30, py = BY + u.y * TILE + 32;
    if (b.sel === u) { ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.ellipse(px, py + 20, 27, 11, 0, 0, 7); ctx.stroke(); }
    drawUnit(u, px, py, 1);
  }
  // particles + floaters
  for (const p of particles) { ctx.globalAlpha = 1 - p.t / 40; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
  for (const f of floaters) { ctx.globalAlpha = clamp(1.4 - f.t / 55, 0, 1); sans(f.text, f.x, f.y - f.t * 0.9, f.big ? 24 : 19, f.color, 'center', 900); }
  ctx.globalAlpha = 1;
  // log strip
  panel(BX - 6, BY + ROWS * TILE + 12, COLS * TILE + 12, 40);
  sans(log.slice(-2).join('   ·   '), BX + 8, BY + ROWS * TILE + 32, 14.5, '#e8e3c8');
  drawSidePanel();
  if (promoQueue.length && screen === 'battle') drawPromotion();
}
function drawSidePanel() {
  const b = battle, x = 884, w = 380;
  panel(x, BY - 6, w, 612);
  const mine = b.units.filter(u => u.side === 'player' && u.hp > 0).length;
  const foes = b.units.filter(u => u.side === 'enemy' && u.hp > 0).length;
  text(`TURN ${b.turn}`, x + 18, BY + 22, 30, '#ffd75e');
  sans(b.phase === 'player' ? 'YOUR MOVE' : 'ENEMY TURN…', x + 150, BY + 22, 17, b.phase === 'player' ? '#8fe388' : '#ff8a75', 'left', 800);
  sans(`Par ${b.def.par} turns · Reward ${b.def.reward}g`, x + 18, BY + 48, 14, '#cbb98a');
  // force bars
  sans(`Your banner ${mine}`, x + 18, BY + 74, 15, '#7db8f0', 'left', 800);
  rr(x + 130, BY + 67, 220, 13, 6); ctx.fillStyle = '#2e7cd6'; ctx.fillRect(x + 130, BY + 67, 220 * mine / 8, 13);
  sans(`Enemy ${foes}`, x + 18, BY + 96, 15, '#f08a7d', 'left', 800);
  rr(x + 130, BY + 89, 220, 13, 6); ctx.fillStyle = '#d63a2e'; ctx.fillRect(x + 130, BY + 89, 220 * foes / Math.max(1, b.def.foe.length), 13);
  // turn order strip
  sans('TURN ORDER', x + 18, BY + 124, 13, '#cbb98a', 'left', 800);
  const order = [...b.units].filter(u => u.hp > 0).sort((a, c) => (a.side === c.side ? c.move - a.move : a.side === 'player' ? -1 : 1));
  order.slice(0, 12).forEach((u, i) => {
    const ox = x + 18 + i * 30, oy = BY + 152;
    rr(ox, oy - 15, 27, 30, 6); ctx.fillStyle = u.acted ? '#333845' : CLASSES[u.cls].color; ctx.fill();
    ctx.strokeStyle = u.side === 'player' ? '#7db8f0' : '#f08a7d'; ctx.lineWidth = 2; ctx.stroke();
    drawGlyph(CLASSES[u.cls].glyph, ox + 13, oy, 7.5, CLASSES[u.cls].trim);
  });
  // selected / hovered unit card
  const focus = b.sel || unitAt(cursor.x, cursor.y);
  let cy = BY + 196;
  if (focus) {
    const c = CLASSES[focus.cls];
    rr(x + 14, cy, w - 28, 168, 10); ctx.fillStyle = focus.side === 'player' ? 'rgba(46,124,214,0.16)' : 'rgba(214,58,46,0.16)'; ctx.fill();
    ctx.strokeStyle = focus.side === 'player' ? '#7db8f0' : '#f08a7d'; ctx.stroke();
    drawUnit(focus, x + 58, cy + 62, 1.25);
    text(`${focus.name}`, x + 104, cy + 26, 24, '#fff6e0');
    sans(`${c.name} · Level ${focus.level} · ${focus.side === 'player' ? 'Your banner' : 'Enemy'}`, x + 104, cy + 52, 14.5, '#cbb98a');
    sans(`HP ${focus.hp}/${focus.maxHp}    ATK ${focus.atk}    DEF ${focus.def}`, x + 104, cy + 80, 17, '#ffffff', 'left', 800);
    sans(`Move ${focus.move}    Range ${focus.range[0]}–${focus.range[1]}    Kills ${focus.kills}`, x + 104, cy + 104, 15, '#e8e3c8');
    // xp bar
    rr(x + 104, cy + 118, 220, 10, 5); ctx.fillStyle = '#333845'; ctx.fill();
    rr(x + 104, cy + 118, 220 * focus.xp / 100, 10, 5); ctx.fillStyle = '#ffd75e'; ctx.fill();
    sans(`XP ${focus.xp}/100`, x + 214, cy + 123, 11.5, '#ffffff', 'center', 800);
    sans(`✦ ${c.ability}: ${c.abDesc}`.slice(0, 54), x + 18, cy + 148, 13.5, '#a8d8ea');
    cy += 182;
  } else {
    sans('Select a blue-banner unit.', x + 18, cy + 30, 16, '#e8e3c8');
    sans('Blue tiles = move · Red tiles = attack range', x + 18, cy + 56, 14, '#cbb98a');
    sans('Forest +2 DEF · Hill +1 · Fort +3 · Village +25g/turn', x + 18, cy + 80, 14, '#cbb98a');
    cy += 110;
  }
  // terrain readout
  const tt = TERRAIN[b.grid[cursor.y][cursor.x]];
  sans(`Tile: ${tt.name}${tt.def ? ` (+${tt.def} DEF)` : ''}${tt.move > 50 ? ' (impassable)' : ` · move cost ${tt.move}`}`, x + 18, cy + 6, 14.5, '#b8e0c8');
  cy += 26;
  if (b.sel && b.phase === 'player' && !b.sel.acted) {
    button(x + 14, cy, 172, 44, `✦ ${CLASSES[b.sel.cls].ability}${b.sel.cd ? ' (' + b.sel.cd + ')' : ''}`, () => useAbility(b.sel), { size: 14.5, color: '#6b4fa1', disabled: b.sel.cd > 0 });
    button(x + 194, cy, 172, 44, 'Wait (Space)', () => finishUnit(b.sel), { color: '#3d5a80' });
    cy += 56;
  }
  button(x + 14, cy, 352, 50, b.phase === 'player' ? '▶  END TURN  (Enter)' : 'Enemy is moving…', endTurn, { size: 19, disabled: b.phase !== 'player' });
  cy += 62;
  // battle log
  sans('BATTLE LOG', x + 18, cy, 13, '#cbb98a', 'left', 800); cy += 18;
  for (const line of log.slice(-6)) { sans(line.length > 52 ? line.slice(0, 52) + '…' : line, x + 18, cy, 13.5, '#d8d2bc'); cy += 19; }
}
function drawPromotion() {
  const u = promoQueue[0];
  ctx.fillStyle = 'rgba(10,10,16,0.72)'; ctx.fillRect(0, 0, W, H);
  panel(240, 150, 800, 400);
  text(`★ PROMOTION — ${u.name} the ${CLASSES[u.cls].name} reached level ${u.level}!`, W / 2, 205, 27, '#ffd75e', 'center');
  sans('Choose one upgrade (click or press 1–3):', W / 2, 242, 16, '#e8e3c8', 'center');
  const opts = [0, 1, 2].map(i => UPGRADES[(u.id * 5 + u.level * 3 + i * 6) % UPGRADES.length]);
  opts.forEach((up, i) => {
    const x = 290 + i * 250;
    rr(x, 280, 220, 190, 12); ctx.fillStyle = 'rgba(201,164,76,0.14)'; ctx.fill(); ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 2; ctx.stroke();
    text(`${i + 1}`, x + 110, 318, 34, '#ffd75e', 'center');
    text(up.name, x + 110, 362, 20, '#fff6e0', 'center');
    sans(up.desc, x + 110, 398, 15, '#b8e0c8', 'center');
    buttons.push({ x, y: 280, w: 220, h: 190, action: () => { up.apply(u); u.upgrades.push(up.id); addLog(`${u.name} gains ${up.name}!`); promoQueue.shift(); } });
  });
}
function drawCampaign() {
  const bg = ctx.createLinearGradient(0, 60, 0, H); bg.addColorStop(0, '#33402a'); bg.addColorStop(1, '#1c2618');
  ctx.fillStyle = bg; ctx.fillRect(0, 60, W, H - 60);
  topBar('Campaign Map — 16 Battles', 'Raise the banner from Emberford to the Throne of Cinders');
  // parchment map
  rr(30, 84, 860, 600, 16); const pg = ctx.createLinearGradient(30, 84, 890, 684); pg.addColorStop(0, '#e6d3a3'); pg.addColorStop(1, '#cbb27c'); ctx.fillStyle = pg; ctx.fill();
  ctx.strokeStyle = '#8a6d3b'; ctx.lineWidth = 3; ctx.stroke();
  // rivers + forests deco
  ctx.strokeStyle = 'rgba(62,124,177,0.65)'; ctx.lineWidth = 13; ctx.beginPath(); ctx.moveTo(120, 684); ctx.bezierCurveTo(300, 480, 420, 560, 560, 380); ctx.bezierCurveTo(680, 230, 760, 260, 880, 120); ctx.stroke();
  seed = 42;
  for (let i = 0; i < 46; i++) { const fx = 60 + rnd() * 800, fy = 110 + rnd() * 540; ctx.fillStyle = 'rgba(62,107,46,0.75)'; ctx.beginPath(); ctx.moveTo(fx, fy - 13); ctx.lineTo(fx + 9, fy + 8); ctx.lineTo(fx - 9, fy + 8); ctx.fill(); }
  for (let i = 0; i < 12; i++) { const mx = 620 + rnd() * 230, my = 110 + rnd() * 200; ctx.fillStyle = 'rgba(110,103,90,0.8)'; ctx.beginPath(); ctx.moveTo(mx - 17, my + 13); ctx.lineTo(mx, my - 15); ctx.lineTo(mx + 17, my + 13); ctx.fill(); }
  const pos = BATTLES.map((b, i) => [110 + (i % 4) * 215 + (Math.floor(i / 4) % 2) * 60, 600 - Math.floor(i / 4) * 150]);
  ctx.strokeStyle = '#8e2f32'; ctx.lineWidth = 3.5; ctx.setLineDash([9, 7]); ctx.beginPath();
  pos.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); ctx.setLineDash([]);
  BATTLES.forEach((b, i) => {
    const [x, y] = pos[i], unlocked = i < save.unlocked, done = i < save.unlocked - 1 || (save.wins > i);
    ctx.beginPath(); ctx.arc(x, y, 27, 0, 7); ctx.fillStyle = done ? '#5ec95e' : unlocked ? '#e0b34c' : '#8a8578'; ctx.fill();
    ctx.strokeStyle = '#4a3826'; ctx.lineWidth = 3; ctx.stroke();
    text(done ? '★' : unlocked ? '⚑' : '🔒', x, y + 1, 21, '#2b2118', 'center');
    sans(`${i + 1}. ${b.name}`, x, y + 42, 14.5, '#3a2c1c', 'center', 800);
    sans(`${b.reward}g · par ${b.par}`, x, y + 59, 12, '#6e5a38', 'center', 700);
    if (unlocked) buttons.push({ x: x - 70, y: y - 30, w: 140, h: 92, action: () => startBattle(i) });
  });
  // right panel: roster summary + medals
  panel(912, 84, 338, 600);
  text('YOUR BANNER', 932, 116, 23, '#ffd75e');
  save.roster.slice(0, 8).forEach((u, i) => {
    const y = 152 + i * 44;
    rr(928, y - 19, 306, 40, 8); ctx.fillStyle = 'rgba(255,246,224,0.07)'; ctx.fill();
    drawUnit({ ...u, acted: false }, 958, y + 2, 0.62);
    sans(`${u.name} — ${CLASSES[u.cls].name}`, 992, y - 6, 15, '#fff6e0', 'left', 700);
    sans(`Lv ${u.level} · HP ${u.hp}/${u.maxHp} · ATK ${u.atk} DEF ${u.def}`, 992, y + 12, 12.5, '#cbb98a');
  });
  button(928, 516, 306, 46, '⚔  Roster, Recruit & Upgrades', () => screen = 'roster', { size: 16 });
  sans('MEDALS', 932, 592, 14, '#cbb98a', 'left', 800);
  MEDALS.forEach((m, i) => { const got = save.medals[m.id];
    sans(`${got ? '★' : '☆'} ${m.name}`, 932 + (i % 2) * 160, 616 + Math.floor(i / 2) * 22, 13.5, got ? '#ffd75e' : '#7a7f8d', 'left', 700); });
}
function drawRoster() {
  const bg = ctx.createLinearGradient(0, 60, 0, H); bg.addColorStop(0, '#2a2438'); bg.addColorStop(1, '#171422');
  ctx.fillStyle = bg; ctx.fillRect(0, 60, W, H - 60);
  topBar('Roster, Recruitment & Upgrades', '12 classes to recruit · promotions at levels 3, 6, 9 · squad of 8 marches to battle');
  panel(24, 84, 720, 600);
  text('YOUR SQUAD', 44, 114, 22, '#ffd75e');
  save.roster.slice(0, 10).forEach((u, i) => {
    const y = 150 + i * 52, c = CLASSES[u.cls];
    rr(40, y - 23, 688, 47, 9); ctx.fillStyle = i < 8 ? 'rgba(46,124,214,0.13)' : 'rgba(255,255,255,0.04)'; ctx.fill();
    drawUnit({ ...u, acted: false }, 76, y + 3, 0.72);
    sans(`${u.name} — ${c.name}${i >= 8 ? ' (reserve)' : ''}`, 112, y - 8, 16.5, '#fff6e0', 'left', 800);
    sans(`Lv ${u.level} · HP ${u.hp}/${u.maxHp} · ATK ${u.atk} · DEF ${u.def} · Move ${u.move} · Range ${u.range[0]}–${u.range[1]} · ✦ ${c.ability}`, 112, y + 13, 13.5, '#cbb98a');
    sans(`XP ${u.xp}/100`, 700, y, 13, '#ffd75e', 'right', 700);
  });
  panel(764, 84, 492, 600);
  text('RECRUIT — 12 CLASSES', 784, 114, 22, '#ffd75e');
  Object.keys(CLASSES).forEach((cls, i) => {
    const c = CLASSES[cls], col = i % 2, row = Math.floor(i / 2);
    const x = 780 + col * 238, y = 140 + row * 74;
    const sel = recruitSel === cls;
    rr(x, y, 226, 66, 9); ctx.fillStyle = sel ? 'rgba(224,179,76,0.22)' : 'rgba(255,246,224,0.06)'; ctx.fill();
    ctx.strokeStyle = sel ? '#ffd75e' : '#4a4f5d'; ctx.lineWidth = sel ? 2.5 : 1.2; ctx.stroke();
    drawUnit({ cls, side: 'player', id: 90 + i, level: 1, hp: c.hp, maxHp: c.hp, acted: false }, x + 34, y + 36, 0.66);
    sans(c.name, x + 66, y + 16, 15.5, '#fff6e0', 'left', 800);
    sans(`HP ${c.hp} ATK ${c.atk} DEF ${c.def} MV ${c.move}`, x + 66, y + 35, 12, '#cbb98a');
    sans(`✦ ${c.ability} · ${c.cost}g`, x + 66, y + 52, 12, '#a8d8ea');
    buttons.push({ x, y, w: 226, h: 66, action: () => recruitSel = cls });
  });
  const c = CLASSES[recruitSel];
  sans(`${c.name}: ${c.abDesc}`, 784, 596, 14, '#e8e3c8');
  button(784, 618, 220, 48, `Recruit for ${c.cost}g`, () => {
    if (save.gold >= c.cost && save.roster.length < 10) { save.gold -= c.cost; save.roster.push(makeUnit(recruitSel, 'player', 0, 0, 1)); persist(); }
  }, { size: 16, disabled: save.gold < c.cost || save.roster.length >= 10 });
  button(1020, 618, 220, 48, '← Campaign Map', () => screen = 'campaign', { color: '#3d5a80' });
}
function drawVictory() {
  const v = victoryInfo || { won: true, medals: [], turns: 7, gold: 640, fallen: 0, name: 'Fort Cindergate', idx: 4 };
  const bg = ctx.createLinearGradient(0, 60, 0, H); bg.addColorStop(0, v.won ? '#3a3420' : '#2e1c1c'); bg.addColorStop(1, '#14110a');
  ctx.fillStyle = bg; ctx.fillRect(0, 60, W, H - 60);
  topBar(v.won ? 'Victory!' : 'Defeat', v.name);
  // banner + confetti stars
  seed = 99;
  for (let i = 0; i < 70; i++) { ctx.fillStyle = ['#ffd75e', '#e0b34c', '#fff6e0', '#8fe388'][i % 4]; const sx = rnd() * W, sy = 90 + rnd() * 480; ctx.save(); ctx.translate(sx, sy); ctx.rotate(rnd() * 3); ctx.fillRect(-4, -2, 8, 4); ctx.restore(); }
  ctx.strokeStyle = '#4a3826'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(W / 2 - 130, 560); ctx.lineTo(W / 2 - 130, 150); ctx.stroke();
  ctx.fillStyle = v.won ? '#2e7cd6' : '#555'; ctx.beginPath(); ctx.moveTo(W / 2 - 130, 155); ctx.quadraticCurveTo(W / 2 + 30, 130 + Math.sin(animT / 300) * 8, W / 2 + 170, 175); ctx.quadraticCurveTo(W / 2 + 30, 225, W / 2 - 130, 245); ctx.closePath(); ctx.fill();
  text('⚑', W / 2 + 10, 192, 54, '#ffd75e', 'center');
  text(v.won ? 'THE BANNER STANDS!' : 'THE BANNER FALLS…', W / 2, 300, 46, v.won ? '#ffd75e' : '#f08a7d', 'center');
  panel(W / 2 - 330, 340, 660, 210);
  sans(`Battle ${v.idx + 1}/16 — ${v.name}`, W / 2, 372, 19, '#fff6e0', 'center', 800);
  sans(`Turns taken: ${v.turns}      Gold earned: +${v.gold}g      Units fallen: ${v.fallen}`, W / 2, 406, 17, '#e8e3c8', 'center');
  sans(`Treasury: ${save.gold.toLocaleString()} gold · Battles unlocked: ${save.unlocked}/16 · Medals: ${Object.keys(save.medals).length}/${MEDALS.length}`, W / 2, 436, 15.5, '#cbb98a', 'center');
  if (v.medals.length) { text('★ MEDALS EARNED ★', W / 2, 472, 20, '#ffd75e', 'center');
    sans(v.medals.map(m => `★ ${m.name}`).join('      '), W / 2, 500, 17, '#ffe9a8', 'center', 800);
    sans(v.medals.map(m => m.desc).join('  ·  '), W / 2, 524, 13.5, '#cbb98a', 'center'); }
  else sans(v.won ? 'No new medals — win faster, or without losses, for Swift Banner & Unbroken Line.' : 'Regroup at the campaign map and try again, commander.', W / 2, 486, 15, '#cbb98a', 'center');
  if (v.won && v.idx < 15) button(W / 2 - 320, 580, 300, 54, `▶ Next: ${BATTLES[v.idx + 1].name}`, () => startBattle(v.idx + 1), { size: 16.5 });
  button(W / 2 + 20, 580, 300, 54, 'Campaign Map', () => screen = 'campaign', { color: '#3d5a80', size: 17 });
  if (!v.won) button(W / 2 - 320, 580, 300, 54, '↻ Retry Battle', () => startBattle(v.idx), { size: 17 });
}

// ---------- input ----------
function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = W * dpr; cv.height = H * dpr;
  cv.style.width = '100vw'; cv.style.height = '100vh';
  ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
}
window.addEventListener('resize', fitCanvas); fitCanvas();
function toGame(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; }
cv.addEventListener('mousemove', e => { hover = toGame(e);
  if (screen === 'battle') { const tx = Math.floor((hover.x - BX) / TILE), ty = Math.floor((hover.y - BY) / TILE);
    if (tx >= 0 && tx < COLS && ty >= 0 && ty < ROWS) cursor = { x: tx, y: ty }; } });
cv.addEventListener('click', e => {
  const p = toGame(e);
  for (let i = buttons.length - 1; i >= 0; i--) { const b = buttons[i];
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { b.action(); return; } }
  if (screen !== 'battle' || !battle || battle.phase !== 'player' || battle.over || promoQueue.length) return;
  const tx = Math.floor((p.x - BX) / TILE), ty = Math.floor((p.y - BY) / TILE);
  if (tx < 0 || tx >= COLS || ty < 0 || ty >= ROWS) return;
  cursor = { x: tx, y: ty };
  clickTile(tx, ty);
});
function clickTile(tx, ty) {
  const b = battle, target = unitAt(tx, ty);
  if (b.sel && target && target.side === 'enemy') {
    const d = dist(b.sel, target);
    if (d >= b.sel.range[0] && d <= b.sel.range[1]) { doAttack(b.sel, target); return; }
    addLog(`${target.name} is out of range (${b.sel.range[0]}–${b.sel.range[1]}).`); return;
  }
  if (target && target.side === 'player' && !target.acted) { select(target); return; }
  if (b.sel && !b.sel.moved && b.moveTiles && b.moveTiles[key(tx, ty)] !== undefined && !(tx === b.sel.x && ty === b.sel.y)) {
    b.sel.movedTiles = Math.abs(tx - b.sel.x) + Math.abs(ty - b.sel.y);
    b.sel.x = tx; b.sel.y = ty; b.sel.moved = true;
    burst(tx, ty, '#cbb98a', 6);
    b.moveTiles = { [key(tx, ty)]: 0 }; b.atkTiles = attackTiles(b.sel);
    const foesInRange = b.units.some(u => u.side === 'enemy' && u.hp > 0 && dist(b.sel, u) >= b.sel.range[0] && dist(b.sel, u) <= b.sel.range[1]);
    if (!foesInRange && b.sel.cd > 0) { /* keep selected so player can Wait */ }
    return;
  }
  if (!target) deselect();
}
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (promoQueue.length && ['1', '2', '3'].includes(k)) { const u = promoQueue[0];
    const up = UPGRADES[(u.id * 5 + u.level * 3 + (Number(k) - 1) * 6) % UPGRADES.length];
    up.apply(u); u.upgrades.push(up.id); promoQueue.shift(); return; }
  if (screen === 'battle' && battle) {
    if (k === 'arrowleft' || k === 'a') cursor.x = clamp(cursor.x - 1, 0, COLS - 1);
    else if (k === 'arrowright' || k === 'd') cursor.x = clamp(cursor.x + 1, 0, COLS - 1);
    else if (k === 'arrowup' || k === 'w') cursor.y = clamp(cursor.y - 1, 0, ROWS - 1);
    else if (k === 'arrowdown' || k === 's') cursor.y = clamp(cursor.y + 1, 0, ROWS - 1);
    else if (k === 'enter' && battle.phase === 'player') endTurn();
    else if (k === ' ' && battle.sel) { e.preventDefault(); finishUnit(battle.sel); }
    else if (k === 'e' && battle.sel) useAbility(battle.sel);
    else if (k === 'escape') deselect();
    else if ((k === 'x' || k === 'z') && battle.phase === 'player' && !promoQueue.length) clickTile(cursor.x, cursor.y);
    else if (k === 'tab') { e.preventDefault();
      const ready = battle.units.filter(u => u.side === 'player' && u.hp > 0 && !u.acted);
      if (ready.length) { const u = ready[0]; select(u); cursor = { x: u.x, y: u.y }; } }
  } else if (k === 'escape') screen = 'campaign';
});

// ---------- main loop ----------
let lastT = performance.now();
function frame(now) {
  animT = now;
  const dt = Math.min(50, now - lastT); lastT = now;
  buttons = [];
  if (screen === 'battle') drawBattle();
  else if (screen === 'campaign') drawCampaign();
  else if (screen === 'roster') drawRoster();
  else if (screen === 'victory') drawVictory();
  for (const f of floaters) f.t += dt / 16.7;
  floaters = floaters.filter(f => f.t < 80);
  for (const p of particles) { p.t += dt / 16.7; p.x += p.vx; p.y += p.vy; p.vy += 0.18; }
  particles = particles.filter(p => p.t < 42);
  if (battle && battle.phase === 'enemy' && !battle.over && !SHOT) {
    aiTimer -= dt;
    if (aiTimer <= 0) {
      const u = aiQueue.shift();
      if (u) { aiStep(u); aiTimer = 620; }
      else if (!battle.over) startPlayerTurn();
    }
  }
  requestAnimationFrame(frame);
}

// ---------- seeded demo states for screenshots (real game code, posed) ----------
function demoBattle() {
  save.gold = 1240; save.unlocked = 9; save.medals = { swift: true, flawless: true, slayer: true };
  save.roster = [['knight',5],['archer',4],['mage',4],['cleric',3],['cavalry',4],['golem',3],['rogue',3],['catapult',2]]
    .map(([c, l]) => makeUnit(c, 'player', 0, 0, l));
  save.roster.forEach((u,i)=>u.name=['Aldric','Corin','Freya','Hilda','Petra','Nessa','Quinn','Soren'][i]);
  startBattle(4); // Fort Cindergate
  battle.turn = 5;
  const posP = [[5,2],[4,4],[5,6],[4,7],[6,8],[6,3],[7,5],[3,5]];
  const posE = [[9,2],[10,4],[9,6],[11,3],[10,7],[12,5]];
  battle.units.filter(u => u.side === 'player').forEach((u, i) => { u.x = posP[i][0]; u.y = posP[i][1]; u.hp = Math.round(u.maxHp * [0.82,0.64,0.9,1,0.55,0.78,0.7,1][i]); u.xp = [40,75,20,55,88,30,62,10][i]; });
  battle.units.filter(u => u.side === 'enemy').forEach((u, i) => { if (posE[i]) { u.x = posE[i][0]; u.y = posE[i][1]; } u.hp = Math.round(u.maxHp * [0.6,0.45,0.8,0.35,0.7,0.9][i % 6]); });
  const mage = battle.units.find(u => u.cls === 'mage' && u.side === 'player');
  select(mage); cursor = { x: 9, y: 2 };
  log = ['Aldric the Knight hits Bram for 9 (critical!).', 'Enemy Crossbowman counterattacks for 4.',
    'Freya the Mage casts Fireball — splash burns 2 foes!', 'Village tithe: +25 gold. Turn 5 — your move.'];
  floater(9, 2, '-14 CRIT!', '#ffd75e', true);
  floater(10, 4, '-9', '#ff6b5e', true);
  floater(5, 6, '+16', '#8fe388', true);
  floater(7, 5, 'LEVEL 4!', '#ffd75e', true);
  floaters.forEach(f => f.t = -28);
  burst(9, 2, '#ffd75e', 16); burst(10, 4, '#ff8a75', 12);
}
if (SHOT === 'battle') demoBattle();
else if (SHOT === 'campaign') { save.gold = 1240; save.unlocked = 9; save.wins = 8; save.medals = { swift: true, flawless: true, slayer: true };
  save.roster = [['knight',5],['archer',4],['mage',4],['cleric',3],['cavalry',4],['golem',3],['rogue',3],['catapult',2]].map(([c,l]) => makeUnit(c,'player',0,0,l)); screen = 'campaign'; }
else if (SHOT === 'roster') { save.gold = 1240; save.unlocked = 9; save.medals = { swift: true, flawless: true };
  save.roster = [['knight',5],['archer',4],['mage',4],['cleric',3],['cavalry',4],['golem',3],['rogue',3],['catapult',2],['ranger',2]].map(([c,l]) => makeUnit(c,'player',0,0,l));
  save.roster.forEach((u,i) => u.xp = [40,75,20,55,88,30,62,10,45][i]); recruitSel = 'warlord'; screen = 'roster'; }
else if (SHOT === 'victory') { save.gold = 1880; save.unlocked = 6; save.medals = { swift: true, flawless: true, slayer: true, rich: true };
  victoryInfo = { won: true, idx: 4, name: 'Fort Cindergate', turns: 7, gold: 740, fallen: 0,
    medals: [MEDALS[0], MEDALS[1], MEDALS[4]] }; screen = 'victory'; }
requestAnimationFrame(frame);
