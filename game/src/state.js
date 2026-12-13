// Game state, movement ranges (Dijkstra over terrain costs), enemy intent
// computation and the full turn engine. Intent is the heart of LIVE BAIT:
// every enemy publicly declares who it will chase before you move, so the
// courier's position is a weapon you aim at the enemy formation.

import { COLS, ROWS, MAPS, KINDS, MAX_ROUNDS, inBoard, manhattan } from './config.js';

let nextId = 1;
export function makeUnit(kind, x, y, side) {
  const k = KINDS[kind];
  return { id: nextId++, kind, x, y, side, hp: k.hp, maxHp: k.hp,
           moved: false, acted: false, flash: 0, intent: null, dead: false };
}

export function newGame(mapIndex = 0, score = 0) {
  const map = MAPS[mapIndex];
  const g = {
    mapIndex, map, score, round: 1, phase: 'player', // player|enemy|won|lost
    terrain: map.rows.map(r => r.split('')),
    heroes: map.heroes.map(([k, x, y]) => makeUnit(k, x, y, 'hero')),
    foes: map.foes.map(([k, x, y]) => makeUnit(k, x, y, 'foe')),
    traps: [], selected: null, cursor: { x: 1, y: 3 }, hover: null,
    log: [], floats: [], particles: [], shake: 0, banner: null, bannerT: 0,
    kills: 0, baitKills: 0, muted: false, help: false, enemyQueue: [], enemyT: 0,
  };
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++)
    if (g.terrain[y][x] === '^') g.traps.push({ x, y, planted: false });
  g.selected = g.heroes[0];
  pushLog(g, map.brief);
  computeIntents(g);
  return g;
}

export function pushLog(g, text) {
  g.log.unshift(text);
  if (g.log.length > 6) g.log.pop();
}
export function courier(g) { return g.heroes.find(u => u.kind === 'courier'); }
export function allUnits(g) { return [...g.heroes, ...g.foes].filter(u => !u.dead); }
export function unitAt(g, x, y) { return allUnits(g).find(u => u.x === x && u.y === y) || null; }
export function terrainAt(g, x, y) { return inBoard(x, y) ? g.terrain[y][x] : '#'; }
export function trapAt(g, x, y) { return g.traps.find(t => t.x === x && t.y === y) || null; }

function stepCost(g, x, y) {
  const t = terrainAt(g, x, y);
  if (t === '#') return Infinity;
  return t === '~' ? 2 : 1;
}

// Dijkstra flood: every tile `unit` can reach this turn, with its path.
export function reachable(g, unit) {
  const budget = KINDS[unit.kind].move;
  const best = new Map([[unit.x + ',' + unit.y, { x: unit.x, y: unit.y, cost: 0, path: [] }]]);
  const queue = [best.get(unit.x + ',' + unit.y)];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBoard(nx, ny)) continue;
      const c = cur.cost + stepCost(g, nx, ny);
      if (c > budget) continue;
      const occ = unitAt(g, nx, ny);
      if (occ && occ !== unit) continue;
      const key = nx + ',' + ny;
      if (!best.has(key) || c < best.get(key).cost) {
        const node = { x: nx, y: ny, cost: c, path: [...cur.path, { x: nx, y: ny }] };
        best.set(key, node);
        queue.push(node);
      }
    }
  }
  best.delete(unit.x + ',' + unit.y);
  return best;
}

// Greedy path toward a target tile, honouring terrain cost and bodies.
// Used for enemy movement AND for drawing the predicted intent path.
export function pathToward(g, unit, tx, ty, budget) {
  const start = { x: unit.x, y: unit.y, cost: 0, path: [] };
  const seen = new Map([[unit.x + ',' + unit.y, start]]);
  const queue = [start];
  let bestNode = start, bestDist = Math.abs(tx - unit.x) + Math.abs(ty - unit.y);
  while (queue.length) {
    queue.sort((a, b) => (a.cost + Math.abs(tx - a.x) + Math.abs(ty - a.y)) -
                         (b.cost + Math.abs(tx - b.x) + Math.abs(ty - b.y)));
    const cur = queue.shift();
    const d = Math.abs(tx - cur.x) + Math.abs(ty - cur.y);
    if (d < bestDist || (d === bestDist && cur.cost < bestNode.cost)) { bestDist = d; bestNode = cur; }
    if (cur.x === tx && cur.y === ty) break;
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBoard(nx, ny)) continue;
      const c = cur.cost + stepCost(g, nx, ny);
      if (c > budget) continue;
      const occ = unitAt(g, nx, ny);
      if (occ && occ !== unit && !(nx === tx && ny === ty)) continue;
      if (nx === tx && ny === ty) continue; // stop beside the target, never on it
      const key = nx + ',' + ny;
      if (!seen.has(key) || c < seen.get(key).cost) {
        const node = { x: nx, y: ny, cost: c, path: [...cur.path, { x: nx, y: ny }] };
        seen.set(key, node);
        queue.push(node);
      }
    }
  }
  return bestNode.path;
}

// THE BAIT RULE. Baited enemies always target the courier. Hunters ignore
// the courier and target the nearest armed hero. Intent is recomputed after
// every player action, so moving Pip visibly re-aims every red arrow.
export function computeIntents(g) {
  const pip = courier(g);
  for (const foe of g.foes) {
    if (foe.dead) { foe.intent = null; continue; }
    const k = KINDS[foe.kind];
    let target;
    if (k.baited && pip && !pip.dead) target = pip;
    else {
      const armed = g.heroes.filter(u => !u.dead && u.kind !== 'courier');
      target = armed.sort((a, b) => manhattan(foe, a) - manhattan(foe, b))[0] || pip;
    }
    if (!target) { foe.intent = null; continue; }
    const path = manhattan(foe, target) <= k.range ? [] :
      pathToward(g, foe, target.x, target.y, k.move);
    const end = path.length ? path[path.length - 1] : foe;
    const willHit = Math.abs(end.x - target.x) + Math.abs(end.y - target.y) <= k.range;
    const trapOnPath = path.some(p => trapAt(g, p.x, p.y));
    foe.intent = { targetId: target.id, baited: !!k.baited, path, willHit, trapOnPath };
  }
}

export function addFloat(g, x, y, text, color) {
  g.floats.push({ x, y, text, color, t: 0 });
}
export function burst(g, x, y, color, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = 0.6 + Math.random() * 2.2;
    g.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, t: 0, color });
  }
}

export function damage(g, unit, amount, cause) {
  if (unit.dead) return;
  unit.hp -= amount;
  unit.flash = 1;
  addFloat(g, unit.x, unit.y, '-' + amount, unit.side === 'hero' ? '#ff8fa3' : '#ffd166');
  burst(g, unit.x, unit.y, unit.side === 'hero' ? '#e5484d' : '#f2b544', 10);
  if (unit.hp <= 0) {
    unit.dead = true;
    burst(g, unit.x, unit.y, '#ffffff', 26);
    pushLog(g, KINDS[unit.kind].name + ' is down (' + cause + ').');
    if (unit.side === 'foe') {
      g.kills++;
      g.score += cause === 'trap' || cause === 'friendly fire' ? 150 : 100;
      if (cause === 'trap' || cause === 'friendly fire') g.baitKills++;
    }
  }
  checkEnd(g);
}

export function checkEnd(g) {
  if (g.phase === 'won' || g.phase === 'lost') return;
  const pip = courier(g);
  if (!pip || pip.dead) { g.phase = 'lost'; g.banner = 'THE PARCEL IS LOST'; return; }
  if (terrainAt(g, pip.x, pip.y) === 'X') {
    g.phase = 'won';
    g.score += 300 + Math.max(0, (MAX_ROUNDS - g.round)) * 25 + pip.hp * 20;
    g.banner = 'DELIVERED! Pip slips through the gate.';
    return;
  }
  if (g.foes.every(f => f.dead)) {
    g.phase = 'won';
    g.score += 250 + pip.hp * 20;
    g.banner = 'ALL CLEAR — the yard is yours.';
    return;
  }
  if (g.heroes.every(h => h.dead || h.kind === 'courier') && g.round > 2) {
    // Courier alone can still win by extraction, so this is not a loss.
  }
  if (g.round > MAX_ROUNDS) { g.phase = 'lost'; g.banner = 'TOO LATE — the gate has closed.'; }
}

// --- Player actions -------------------------------------------------------
export function moveHero(g, unit, x, y) {
  unit.x = x; unit.y = y; unit.moved = true;
  const trap = trapAt(g, x, y);
  if (trap && unit.kind !== 'sapper') { damage(g, unit, 3, 'trap'); pushLog(g, 'Spikes! ' + KINDS[unit.kind].name + ' takes 3.'); }
  computeIntents(g);
  checkEnd(g);
}

export function heroAttack(g, unit, foe) {
  const k = KINDS[unit.kind];
  unit.acted = true;
  damage(g, foe, k.dmg, 'attack');
  pushLog(g, k.name + ' hits ' + KINDS[foe.kind].name + ' for ' + k.dmg + '.');
  if (unit.kind === 'warden' && !foe.dead) {
    const dx = Math.sign(foe.x - unit.x), dy = Math.sign(foe.y - unit.y);
    const nx = foe.x + dx, ny = foe.y + dy;
    if (inBoard(nx, ny) && terrainAt(g, nx, ny) !== '#' && !unitAt(g, nx, ny)) {
      foe.x = nx; foe.y = ny;
      pushLog(g, 'Shoved! ' + (trapAt(g, nx, ny) ? 'Straight onto the spikes.' : ''));
      if (trapAt(g, nx, ny)) damage(g, foe, 3, 'trap');
    }
  }
  computeIntents(g);
}

export function plantTrap(g, unit, x, y) {
  unit.acted = true;
  g.traps.push({ x, y, planted: true });
  pushLog(g, 'Juno plants spikes. Now bait someone across them.');
  computeIntents(g);
}

// --- Enemy phase ----------------------------------------------------------
export function startEnemyPhase(g) {
  g.phase = 'enemy';
  g.enemyQueue = g.foes.filter(f => !f.dead);
  g.enemyT = 0;
  pushLog(g, '— Enemy turn: the arrows come true —');
}

export function stepEnemy(g) {
  const foe = g.enemyQueue.shift();
  if (!foe || foe.dead) return g.enemyQueue.length > 0;
  computeIntents(g);
  const intent = foe.intent;
  if (!intent) return g.enemyQueue.length > 0;
  const target = allUnits(g).find(u => u.id === intent.targetId);
  if (!target) return g.enemyQueue.length > 0;
  const k = KINDS[foe.kind];
  // Follow the declared path, tile by tile; traps bite on the way.
  for (const step of intent.path) {
    if (unitAt(g, step.x, step.y)) break;
    foe.x = step.x; foe.y = step.y;
    if (trapAt(g, step.x, step.y)) {
      damage(g, foe, 3, 'trap');
      pushLog(g, KINDS[foe.kind].name + ' chases the parcel onto spikes (-3).');
      if (foe.dead) break;
    }
  }
  if (!foe.dead && manhattan(foe, target) <= k.range) {
    damage(g, target, k.dmg, 'attack');
    g.shake = Math.max(g.shake, 4);
    pushLog(g, KINDS[foe.kind].name + ' hits ' + KINDS[target.kind].name + ' for ' + k.dmg + '.');
    if (foe.kind === 'brute') {
      // The slam is indiscriminate: allies beside the brute suffer too.
      for (const other of allUnits(g)) {
        if (other !== foe && other !== target && manhattan(foe, other) === 1) {
          damage(g, other, 2, other.side === 'foe' ? 'friendly fire' : 'attack');
          if (other.side === 'foe') pushLog(g, 'Friendly fire! The slam clips ' + KINDS[other.kind].name + '.');
        }
      }
    }
  }
  computeIntents(g);
  checkEnd(g);
  return g.enemyQueue.length > 0;
}

export function startPlayerPhase(g) {
  g.round++;
  g.phase = 'player';
  for (const h of g.heroes) { h.moved = false; h.acted = false; }
  pushLog(g, 'Round ' + g.round + ' — reposition the bait.');
  computeIntents(g);
  checkEnd(g);
}
