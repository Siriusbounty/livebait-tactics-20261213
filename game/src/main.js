// LIVE BAIT entry point: input (mouse + keyboard), the animation loop,
// enemy-phase pacing, and deterministic ?shot= scenes used for the entry's
// screenshots. Shot scenes are real game states posed through the same
// engine functions a player triggers — never composited images.

import { TILE, BOARD_X, BOARD_Y, COLS, ROWS, KINDS } from './config.js';
import {
  newGame, reachable, moveHero, heroAttack, plantTrap, startEnemyPhase,
  stepEnemy, startPlayerPhase, unitAt, trapAt, computeIntents, pushLog,
} from './state.js';
import { render, BUTTONS, inButton } from './render.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let g = newGame(0);
let lastPhase = g.phase;

function selectHero(unit) {
  if (!unit || unit.dead) return;
  g.selected = unit;
  g.cursor = { x: unit.x, y: unit.y };
  sfx.select(g.muted);
}

function endTurn() {
  if (g.phase !== 'player') return;
  sfx.turn(g.muted);
  startEnemyPhase(g);
}

function advance() {
  if (g.phase === 'won') {
    const next = g.mapIndex < 2 ? g.mapIndex + 1 : 0;
    const score = g.mapIndex < 2 ? g.score : 0;
    g = newGame(next, score);
  } else {
    g = newGame(g.mapIndex, 0);
  }
  lastPhase = g.phase;
}

// One click (or Enter on the cursor tile) does the obvious thing:
// select a hero, move to a glowing tile, strike a ringed foe, or — for
// Sapper Juno — plant spikes on an empty tile in range.
function activateTile(x, y) {
  if (g.help) { g.help = false; return; }
  if (g.phase === 'won' || g.phase === 'lost') return;
  if (g.phase !== 'player') return;
  g.cursor = { x, y };
  const clicked = unitAt(g, x, y);
  const sel = g.selected;
  if (clicked && clicked.side === 'hero') { selectHero(clicked); return; }
  if (!sel || sel.dead) return;
  if (clicked && clicked.side === 'foe' && !sel.acted && sel.kind !== 'courier') {
    const d = Math.abs(clicked.x - sel.x) + Math.abs(clicked.y - sel.y);
    if (d <= KINDS[sel.kind].range) {
      heroAttack(g, sel, clicked);
      if (sel.kind === 'archer') sfx.bow(g.muted); else sfx.hit(g.muted);
      if (clicked.dead) sfx.down(g.muted);
      return;
    }
  }
  if (!sel.moved) {
    const node = reachable(g, sel).get(x + ',' + y);
    if (node) {
      moveHero(g, sel, x, y);
      sfx.step(g.muted);
      if (trapAt(g, x, y) && sel.kind !== 'sapper') sfx.trap(g.muted);
      if (g.phase === 'won') sfx.win(g.muted);
      return;
    }
  }
  if (sel.kind === 'sapper' && !sel.acted && !clicked && !trapAt(g, x, y)) {
    const d = Math.abs(x - sel.x) + Math.abs(y - sel.y);
    if (d >= 1 && d <= 2 && g.terrain[y][x] !== '#' && g.terrain[y][x] !== 'X') {
      plantTrap(g, sel, x, y);
      sfx.plant(g.muted);
    }
  }
}

function canvasPos(evt) {
  const r = canvas.getBoundingClientRect();
  return {
    px: (evt.clientX - r.left) * (1280 / r.width),
    py: (evt.clientY - r.top) * (720 / r.height),
  };
}

canvas.addEventListener('click', (evt) => {
  const { px, py } = canvasPos(evt);
  if (g.help) { g.help = false; return; }
  if ((g.phase === 'won' || g.phase === 'lost') && inButton(BUTTONS.overlay, px, py)) { advance(); return; }
  if (inButton(BUTTONS.endTurn, px, py)) { endTurn(); return; }
  if (inButton(BUTTONS.help, px, py)) { g.help = true; return; }
  if (inButton(BUTTONS.sound, px, py)) { g.muted = !g.muted; return; }
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  if (x >= 0 && y >= 0 && x < COLS && y < ROWS) activateTile(x, y);
});

window.addEventListener('keydown', (evt) => {
  const key = evt.key.toLowerCase();
  if (key === '?' || key === 'h') { g.help = !g.help; return; }
  if (g.help) { g.help = false; return; }
  if (key === 'm') { g.muted = !g.muted; return; }
  if (key === 'r') { g = newGame(g.mapIndex, 0); lastPhase = g.phase; return; }
  if (g.phase === 'won' || g.phase === 'lost') {
    if (key === 'enter' || key === ' ') advance();
    return;
  }
  if (key >= '1' && key <= '4') { selectHero(g.heroes[Number(key) - 1]); return; }
  if (key === 'tab') {
    evt.preventDefault();
    const alive = g.heroes.filter(h => !h.dead);
    const i = alive.indexOf(g.selected);
    selectHero(alive[(i + 1) % alive.length]);
    return;
  }
  const dirs = { arrowup: [0,-1], w: [0,-1], arrowdown: [0,1], s: [0,1],
                 arrowleft: [-1,0], a: [-1,0], arrowright: [1,0], d: [1,0] };
  if (dirs[key]) {
    evt.preventDefault();
    g.cursor.x = Math.max(0, Math.min(COLS - 1, g.cursor.x + dirs[key][0]));
    g.cursor.y = Math.max(0, Math.min(ROWS - 1, g.cursor.y + dirs[key][1]));
    return;
  }
  if (key === 'enter') { activateTile(g.cursor.x, g.cursor.y); return; }
  if (key === ' ' || key === 'e') { evt.preventDefault(); endTurn(); }
});

// --- Screenshot scenes ----------------------------------------------------
// ?shot=1 opening bait (cover) · 2 mid-battle trap kill · 3 hunter duel on
// map 3 · 4 delivery at the gate. Each poses real units through the engine.
function poseShot(n) {
  if (n === 1) {
    g = newGame(0);
    moveHero(g, g.heroes[0], 3, 3);           // Pip steps into the open…
    g.heroes[0].moved = false;                // …still showing his move glow
    g.selected = g.heroes[0];
    pushLog(g, 'Pip steps out. Watch every red arrow re-aim.');
    computeIntents(g);
  } else if (n === 2) {
    g = newGame(0);
    g.round = 3; g.score = 420; g.baitKills = 1; g.kills = 1;
    const [pip, warden, archer, sapper] = g.heroes;
    pip.x = 5; pip.y = 3;
    warden.x = 4; warden.y = 2;
    archer.x = 3; archer.y = 5;
    sapper.x = 4; sapper.y = 5;
    g.traps.push({ x: 6, y: 3, planted: true });
    const brute = g.foes[0]; brute.x = 7; brute.y = 3; brute.hp = 6;
    const skitter = g.foes[1]; skitter.x = 8; skitter.y = 2; skitter.hp = 4;
    const spitter = g.foes[2]; spitter.x = 9; spitter.y = 5;
    const brute2 = g.foes[3]; brute2.x = 6; brute2.y = 6; brute2.hp = 9;
    const hunter = g.foes[4]; hunter.x = 8; hunter.y = 4; hunter.hp = 12;
    g.selected = archer;
    g.cursor = { x: archer.x, y: archer.y };
    pushLog(g, 'Brute baited across Juno’s spikes — TRAP kill brewing.');
    pushLog(g, 'HUNTER Vex ignores Pip, closing on Sef.');
    computeIntents(g);
  } else if (n === 3) {
    g = newGame(2, 980);
    g.round = 5; g.baitKills = 3; g.kills = 4;
    const [pip, warden, archer, sapper] = g.heroes;
    pip.x = 6; pip.y = 4; pip.hp = 7;
    warden.x = 5; warden.y = 5;
    archer.x = 4; archer.y = 3;
    sapper.x = 5; sapper.y = 6;
    g.traps.push({ x: 7, y: 4, planted: true });
    const spots = [[8,2],[8,6],[7,3],[8,4],[9,3],[6,7]];
    g.foes.forEach((f, i) => { f.x = spots[i][0]; f.y = spots[i][1]; });
    g.foes[2].hp = 5; g.foes[3].hp = 3;
    g.selected = warden;
    g.cursor = { x: warden.x, y: warden.y };
    pushLog(g, 'Two hunters ignore the bait. Duel them, bait the rest.');
    computeIntents(g);
  } else if (n === 4) {
    g = newGame(0, 760);
    g.round = 6; g.baitKills = 2; g.kills = 3;
    const [pip, warden, archer, sapper] = g.heroes;
    pip.x = 9; pip.y = 3; pip.hp = 6;
    warden.x = 8; warden.y = 2;
    archer.x = 7; archer.y = 5;
    sapper.x = 8; sapper.y = 5;
    g.foes[0].dead = true; g.foes[1].x = 8; g.foes[1].y = 1; g.foes[1].hp = 2;
    g.foes[2].x = 9; g.foes[2].y = 6;
    g.foes[3].dead = true;
    g.foes[4].x = 7; g.foes[4].y = 3;
    g.selected = pip;
    g.cursor = { x: pip.x, y: pip.y };
    pushLog(g, 'One step from the gate — every arrow still on Pip.');
    computeIntents(g);
  }
  lastPhase = g.phase;
}
const shotParam = new URLSearchParams(location.search).get('shot');
if (shotParam) poseShot(Number(shotParam));

// --- Loop -----------------------------------------------------------------
let enemyTimer = 0;
function frame(t) {
  if (g.phase === 'enemy') {
    enemyTimer++;
    if (enemyTimer > 42) {
      enemyTimer = 0;
      const before = g.foes.map(f => f.hp).join(',');
      const more = stepEnemy(g);
      sfx.slam(g.muted);
      if (g.foes.map(f => f.hp).join(',') !== before) sfx.trap(g.muted);
      if (!more && g.phase === 'enemy') {
        startPlayerPhase(g);
        sfx.turn(g.muted);
        const next = g.heroes.find(h => !h.dead);
        if (next) g.selected = next;
      }
    }
  }
  if (g.phase !== lastPhase) {
    if (g.phase === 'won') sfx.win(g.muted);
    if (g.phase === 'lost') sfx.lose(g.muted);
    lastPhase = g.phase;
  }
  for (const u of [...g.heroes, ...g.foes]) if (u.flash > 0) u.flash -= 0.06;
  g.floats = g.floats.filter(f => ++f.t < 56);
  g.particles = g.particles.filter(p => ++p.t < 36);
  g.shake *= 0.88;
  render(ctx, g, t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
