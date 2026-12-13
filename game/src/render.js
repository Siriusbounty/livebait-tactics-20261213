// Canvas rendering for LIVE BAIT. Screenshot-first art direction: huge
// readable units, thick red intent arrows converging on the golden courier,
// magenta trap zones, orange HUNTER markers for enemies who ignore the bait,
// a turn-order strip across the top and a parcel-extraction gate that glows.
// A judge shrinking this to a thumbnail must still read the whole idea.

import { COLS, ROWS, TILE, BOARD_X, BOARD_Y, COLORS, KINDS, tileCenter } from './config.js';
import { courier, reachable, terrainAt, trapAt, unitAt, allUnits } from './state.js';

const W = 1280, H = 720;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function text(ctx, s, x, y, size, color, align = 'left', weight = 'bold') {
  ctx.font = weight + ' ' + size + 'px Georgia, serif';
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

function drawBackdrop(ctx, g, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#232a4a');
  grad.addColorStop(0.55, '#1a1f38');
  grad.addColorStop(1, '#12162a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Rooftop silhouettes and hanging lanterns behind the yard.
  ctx.fillStyle = 'rgba(10,12,26,0.85)';
  for (let i = 0; i < 9; i++) {
    const bw = 120 + (i % 3) * 55, bh = 70 + ((i * 37) % 60);
    ctx.fillRect(i * 150 - 30, 118 - bh, bw, bh);
    ctx.beginPath();
    ctx.moveTo(i * 150 - 38, 118 - bh);
    ctx.lineTo(i * 150 - 30 + bw / 2, 88 - bh);
    ctx.lineTo(i * 150 - 22 + bw, 118 - bh);
    ctx.fill();
  }
  for (let i = 0; i < 14; i++) {
    const lx = 40 + i * 92, ly = 26 + Math.sin(t / 900 + i) * 3;
    ctx.strokeStyle = 'rgba(244,231,200,0.35)';
    ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx, ly); ctx.stroke();
    const glow = ctx.createRadialGradient(lx, ly + 8, 1, lx, ly + 8, 26);
    glow.addColorStop(0, 'rgba(255,183,3,0.85)');
    glow.addColorStop(1, 'rgba(255,183,3,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(lx, ly + 8, 26, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffb703';
    ctx.beginPath(); ctx.arc(lx, ly + 8, 5, 0, 7); ctx.fill();
  }
}

function drawHeader(ctx, g) {
  text(ctx, 'LIVE BAIT', 34, 52, 44, COLORS.gold);
  text(ctx, 'COURIER TACTICS — the unarmed courier IS the weapon', 36, 86, 17, COLORS.paper, 'left', 'normal');
  text(ctx, g.map.name, 760, 44, 21, COLORS.paper, 'right');
  text(ctx, 'Round ' + Math.min(g.round, 12) + ' / 12   ·   Score ' + g.score +
       '   ·   Bait kills ' + g.baitKills, 760, 74, 18, '#aeb8dd', 'right', 'normal');
  // Turn-order strip: heroes then foes, spent units dimmed, hunters ringed.
  const order = [...g.heroes, ...g.foes];
  order.forEach((u, i) => {
    const x = 800 + i * 50, y = 46;
    const spent = u.dead || (u.side === 'hero' && u.moved && u.acted);
    ctx.globalAlpha = spent ? 0.32 : 1;
    ctx.fillStyle = u.kind === 'courier' ? COLORS.courier :
      u.side === 'hero' ? COLORS.hero : (KINDS[u.kind].baited ? COLORS.enemy : COLORS.hunter);
    roundRect(ctx, x, y - 19, 42, 38, 9); ctx.fill();
    if (!KINDS[u.kind].baited && u.side === 'foe') {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
      roundRect(ctx, x + 2, y - 17, 38, 34, 7); ctx.stroke();
    }
    text(ctx, KINDS[u.kind].icon, x + 21, y - 4, 19, '#141830', 'center');
    text(ctx, KINDS[u.kind].short, x + 21, y + 11, 10, '#141830', 'center');
    ctx.globalAlpha = 1;
  });
  text(ctx, g.phase === 'player' ? '▶ YOUR TURN — move the bait, aim the arrows' :
       g.phase === 'enemy' ? '▶ ENEMY TURN — the arrows come true' :
       g.phase === 'won' ? '▶ DELIVERED' : '▶ LOST',
       800, 86, 17, g.phase === 'player' ? COLORS.teal : COLORS.red);
}

function drawBoard(ctx, g, t) {
  // Board frame and drop shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, BOARD_X - 10, BOARD_Y - 6, COLS * TILE + 20, ROWS * TILE + 22, 16); ctx.fill();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
    const terr = terrainAt(g, x, y);
    const checker = (x + y) % 2 === 0;
    if (terr === '#') ctx.fillStyle = '#3d4468';
    else if (terr === '~') ctx.fillStyle = checker ? '#1f5f6e' : '#256b7a';
    else if (terr === 'X') ctx.fillStyle = checker ? '#1e7a46' : '#239653';
    else ctx.fillStyle = checker ? '#e8d5a8' : '#dfc491';
    ctx.fillRect(px, py, TILE, TILE);
    if (terr === '#') {
      ctx.fillStyle = '#565f8c';
      ctx.fillRect(px + 5, py + 8, TILE - 10, 16);
      ctx.fillRect(px + 5, py + 32, TILE - 10, 16);
      ctx.fillStyle = '#2c3352';
      ctx.fillRect(px + 5, py + 24, TILE - 10, 4);
    }
    if (terr === '~') {
      ctx.strokeStyle = 'rgba(160,230,240,0.75)'; ctx.lineWidth = 3;
      for (let i = 0; i < 2; i++) {
        ctx.beginPath();
        const wy = py + 20 + i * 22 + Math.sin(t / 500 + x + y) * 2;
        ctx.moveTo(px + 8, wy);
        ctx.quadraticCurveTo(px + TILE / 2, wy - 8, px + TILE - 8, wy);
        ctx.stroke();
      }
    }
    if (terr === 'X') {
      const pulse = 0.55 + Math.sin(t / 280) * 0.3;
      ctx.strokeStyle = 'rgba(120,255,170,' + pulse + ')'; ctx.lineWidth = 5;
      ctx.strokeRect(px + 5, py + 5, TILE - 10, TILE - 10);
      text(ctx, 'EXIT', px + TILE / 2, py + TILE / 2 - 8, 17, '#eafff1', 'center');
      text(ctx, '➜', px + TILE / 2, py + TILE / 2 + 15, 22, '#eafff1', 'center');
    }
    ctx.strokeStyle = 'rgba(29,35,56,0.28)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  }
  // Trap zones: magenta hatched squares with white spikes — unmissable.
  for (const trap of g.traps) {
    const px = BOARD_X + trap.x * TILE, py = BOARD_Y + trap.y * TILE;
    ctx.fillStyle = 'rgba(255,56,96,0.42)';
    ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
    ctx.strokeStyle = COLORS.trap; ctx.lineWidth = 3.5;
    ctx.strokeRect(px + 4, py + 4, TILE - 8, TILE - 8);
    ctx.fillStyle = '#fff0f4';
    for (let i = 0; i < 4; i++) {
      const sx = px + 12 + i * 13;
      ctx.beginPath();
      ctx.moveTo(sx, py + TILE - 12);
      ctx.lineTo(sx + 6, py + 16);
      ctx.lineTo(sx + 12, py + TILE - 12);
      ctx.fill();
    }
    text(ctx, 'TRAP', px + TILE / 2, py + 11, 11, '#ffffff', 'center');
  }
}

function drawMoveRange(ctx, g) {
  const sel = g.selected;
  if (!sel || sel.dead || g.phase !== 'player' || sel.moved) return;
  for (const node of reachable(g, sel).values()) {
    const px = BOARD_X + node.x * TILE, py = BOARD_Y + node.y * TILE;
    const danger = g.foes.some(f => !f.dead && f.intent && f.intent.willHit &&
      f.intent.targetId === sel.id);
    ctx.fillStyle = sel.kind === 'courier' ? 'rgba(255,183,3,0.34)' : 'rgba(58,134,255,0.3)';
    roundRect(ctx, px + 6, py + 6, TILE - 12, TILE - 12, 10); ctx.fill();
    ctx.strokeStyle = sel.kind === 'courier' ? '#fff3c4' : '#bcd6ff';
    ctx.lineWidth = 2;
    roundRect(ctx, px + 6, py + 6, TILE - 12, TILE - 12, 10); ctx.stroke();
    if (danger && node.cost > 0) text(ctx, '·', px + TILE / 2, py + TILE / 2, 20, '#fff', 'center');
  }
  // Attack / plant targets ringed in white-red.
  if (!sel.acted && sel.kind !== 'courier') {
    const k = KINDS[sel.kind];
    for (const foe of g.foes) {
      if (foe.dead) continue;
      const d = Math.abs(foe.x - sel.x) + Math.abs(foe.y - sel.y);
      if (d <= k.range) {
        const c = tileCenter(foe.x, foe.y);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(c.px, c.py, 30, 0, 7); ctx.stroke();
        text(ctx, 'HIT ' + k.dmg, c.px, c.py - 40, 14, '#ffffff', 'center');
      }
    }
  }
}

// Thick intent arrows: baited foes point at Pip in red; hunters point at a
// hero in orange with an eye badge. Predicted paths are dotted; a path that
// crosses a trap gets a magenta skull marker where it will bleed.
function drawIntents(ctx, g, t) {
  const pip = courier(g);
  for (const foe of g.foes) {
    if (foe.dead || !foe.intent) continue;
    const target = allUnits(g).find(u => u.id === foe.intent.targetId);
    if (!target) continue;
    const from = tileCenter(foe.x, foe.y);
    const to = tileCenter(target.x, target.y);
    const baited = foe.intent.baited;
    const color = baited ? COLORS.red : COLORS.hunter;
    // Dotted predicted path.
    ctx.fillStyle = color;
    for (const step of foe.intent.path) {
      const c = tileCenter(step.x, step.y);
      ctx.globalAlpha = 0.75;
      ctx.beginPath(); ctx.arc(c.px, c.py, 6, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
      if (trapAt(g, step.x, step.y)) {
        text(ctx, '☠', c.px, c.py - 20, 24, COLORS.trap, 'center');
        text(ctx, 'TRAP!', c.px, c.py + 24, 13, COLORS.trap, 'center');
      }
    }
    // Arrow shaft, shortened so heads never hide the target's face.
    const ang = Math.atan2(to.py - from.py, to.px - from.px);
    const sx = from.px + Math.cos(ang) * 30, sy = from.py + Math.sin(ang) * 30;
    const ex = to.px - Math.cos(ang) * 36, ey = to.py - Math.sin(ang) * 36;
    ctx.strokeStyle = 'rgba(20,24,48,0.75)'; ctx.lineWidth = 11; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = 6.5;
    ctx.setLineDash([16, 9]);
    ctx.lineDashOffset = -t / 28;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.setLineDash([]);
    // Arrow head.
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(to.px - Math.cos(ang) * 24, to.py - Math.sin(ang) * 24);
    ctx.lineTo(ex + Math.cos(ang + 2.55) * 20, ey + Math.sin(ang + 2.55) * 20);
    ctx.lineTo(ex + Math.cos(ang - 2.55) * 20, ey + Math.sin(ang - 2.55) * 20);
    ctx.fill();
    if (foe.intent.willHit) {
      const mx = (sx + ex) / 2, my = (sy + ey) / 2;
      ctx.fillStyle = color;
      roundRect(ctx, mx - 30, my - 14, 60, 26, 13); ctx.fill();
      text(ctx, 'HITS ' + KINDS[foe.kind].dmg, mx, my, 15, '#ffffff', 'center');
    }
  }
  // Courier danger halo: how many arrows currently land on Pip.
  if (pip && !pip.dead) {
    const hits = g.foes.filter(f => !f.dead && f.intent && f.intent.targetId === pip.id && f.intent.willHit).length;
    const c = tileCenter(pip.x, pip.y);
    ctx.strokeStyle = hits ? COLORS.red : COLORS.gold;
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 7]); ctx.lineDashOffset = -t / 40;
    ctx.beginPath(); ctx.arc(c.px, c.py, 34 + Math.sin(t / 300) * 3, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = hits ? COLORS.red : '#8a6d00';
    roundRect(ctx, c.px - 52, c.py - 66, 104, 28, 14); ctx.fill();
    text(ctx, hits ? '⚠ ' + hits + ' WILL HIT PIP' : '✉ THE BAIT', c.px, c.py - 52, 14, '#ffffff', 'center');
  }
}

function drawUnit(ctx, g, u, t) {
  if (u.dead) return;
  const c = tileCenter(u.x, u.y);
  const k = KINDS[u.kind];
  const bob = Math.sin(t / 420 + u.id * 1.7) * 2.5;
  const isCourier = u.kind === 'courier';
  const isHunter = u.side === 'foe' && !k.baited;
  // Shadow + body disc.
  ctx.fillStyle = 'rgba(20,24,48,0.35)';
  ctx.beginPath(); ctx.ellipse(c.px, c.py + 24, 24, 8, 0, 0, 7); ctx.fill();
  const body = u.flash > 0 ? '#ffffff' :
    isCourier ? COLORS.courier : u.side === 'hero' ? COLORS.hero :
    isHunter ? COLORS.hunter : COLORS.enemy;
  ctx.fillStyle = body;
  ctx.strokeStyle = '#141830'; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(c.px, c.py + bob, 25, 0, 7); ctx.fill(); ctx.stroke();
  if (isHunter) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(c.px, c.py + bob, 29, 0, 7); ctx.stroke();
  }
  if (g.selected === u && g.phase === 'player') {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(c.px, c.py + bob, 31, 0, 7); ctx.stroke();
  }
  text(ctx, k.icon, c.px, c.py + bob - 6, 26, '#141830', 'center');
  text(ctx, k.short, c.px, c.py + bob + 13, 12, '#141830', 'center');
  // Priority badge: baited foes wear a parcel tag, hunters an eye.
  if (u.side === 'foe') {
    ctx.fillStyle = isHunter ? '#141830' : '#ffffff';
    ctx.beginPath(); ctx.arc(c.px + 24, c.py + bob - 22, 13, 0, 7); ctx.fill();
    ctx.strokeStyle = isHunter ? COLORS.hunter : COLORS.red; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(c.px + 24, c.py + bob - 22, 13, 0, 7); ctx.stroke();
    text(ctx, isHunter ? '◎' : '✉', c.px + 24, c.py + bob - 21, 15,
         isHunter ? COLORS.hunter : COLORS.red, 'center');
  }
  if (isCourier) text(ctx, '✉', c.px + 26, c.py + bob - 24, 24, '#ffffff', 'center');
  // HP bar.
  const w = 46, frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = 'rgba(20,24,48,0.8)';
  roundRect(ctx, c.px - w / 2, c.py + 27, w, 9, 4); ctx.fill();
  ctx.fillStyle = frac > 0.45 ? COLORS.extract : frac > 0.22 ? COLORS.gold : COLORS.red;
  if (frac > 0) { roundRect(ctx, c.px - w / 2 + 1, c.py + 28, (w - 2) * frac, 7, 3); ctx.fill(); }
  text(ctx, u.hp + '', c.px, c.py + 31.5, 10, '#ffffff', 'center');
  if (u.side === 'hero' && u.moved && u.acted) text(ctx, '✓', c.px - 26, c.py + bob - 22, 20, COLORS.teal, 'center');
}

function drawSidebar(ctx, g) {
  const x = 742, w = 504;
  ctx.fillStyle = 'rgba(244,231,200,0.97)';
  roundRect(ctx, x, 118, w, 496, 16); ctx.fill();
  ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 3;
  roundRect(ctx, x, 118, w, 496, 16); ctx.stroke();
  text(ctx, 'HOW THE BAIT WORKS', x + 24, 146, 24, COLORS.ink);
  const lines = [
    ['✉ red arrows', 'baited foes ALWAYS chase Pip'],
    ['◎ orange eye', 'HUNTERS ignore Pip, hunt heroes'],
    ['☠ TRAP zones', 'bait foes across spikes: -3'],
    ['♟ brute slam', 'clips its own allies — friendly fire!'],
    ['➜ green EXIT', 'Pip reaches it = delivered'],
  ];
  lines.forEach(([a, b], i) => {
    text(ctx, a, x + 24, 182 + i * 30, 18, i === 1 ? '#c25700' : COLORS.red);
    text(ctx, b, x + 190, 182 + i * 30, 17, COLORS.ink, 'left', 'normal');
  });
  // Selected unit card.
  const sel = g.selected;
  ctx.fillStyle = '#fff8e6';
  roundRect(ctx, x + 18, 342, w - 36, 104, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(29,35,56,0.35)'; ctx.lineWidth = 2;
  roundRect(ctx, x + 18, 342, w - 36, 104, 12); ctx.stroke();
  if (sel) {
    const k = KINDS[sel.kind];
    text(ctx, k.icon + '  ' + k.name, x + 36, 368, 23, COLORS.ink);
    text(ctx, 'HP ' + sel.hp + '/' + sel.maxHp + '   Move ' + k.move +
         (k.range ? '   Range ' + k.range + '   Dmg ' + k.dmg : '   UNARMED'),
         x + 36, 396, 18, '#5a4a1f');
    text(ctx, k.blurb, x + 36, 424, 17, COLORS.ink, 'left', 'normal');
  }
  // Log.
  text(ctx, 'BATTLE LOG', x + 24, 472, 17, '#8a6d00');
  g.log.slice(0, 4).forEach((line, i) =>
    text(ctx, '· ' + line, x + 24, 498 + i * 26, 16.5, COLORS.ink, 'left', 'normal'));
  // End-turn button.
  const canEnd = g.phase === 'player';
  ctx.fillStyle = canEnd ? COLORS.red : '#9aa0b5';
  roundRect(ctx, x + 18, 548, 220, 52, 14); ctx.fill();
  text(ctx, 'END TURN  ⏎', x + 128, 575, 23, '#ffffff', 'center');
  ctx.fillStyle = COLORS.ink;
  roundRect(ctx, x + 254, 548, 104, 52, 14); ctx.fill();
  text(ctx, 'HELP ?', x + 306, 575, 20, COLORS.paper, 'center');
  ctx.fillStyle = '#5a6285';
  roundRect(ctx, x + 372, 548, 114, 52, 14); ctx.fill();
  text(ctx, g.muted ? 'SOUND ✕' : 'SOUND ♪', x + 429, 575, 18, '#ffffff', 'center');
}

function drawFooter(ctx, g) {
  text(ctx, 'Click a hero, click a glowing tile to move, click a ringed foe to strike.  ' +
       'Keys: 1–4 select · WASD/arrows cursor · Enter confirm/end turn · Tab cycle · R restart · M mute',
       34, 648, 17, '#c9d2f2', 'left', 'normal');
  text(ctx, 'Sapper Juno: click an empty tile in range 2 to plant spikes.  Warden shoves foes — shove them onto traps!',
       34, 678, 17, '#8f9ac4', 'left', 'normal');
  text(ctx, 'LIVE BAIT', 1246, 678, 17, COLORS.gold, 'right');
}

function drawEffects(ctx, g) {
  for (const p of g.particles) {
    const c = tileCenter(p.x, p.y);
    ctx.globalAlpha = Math.max(0, 1 - p.t / 34);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(c.px + p.vx * p.t * 2.4, c.py + p.vy * p.t * 2.4 + p.t * p.t * 0.06, 4, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of g.floats) {
    const c = tileCenter(f.x, f.y);
    ctx.globalAlpha = Math.max(0, 1 - f.t / 55);
    text(ctx, f.text, c.px, c.py - 34 - f.t * 0.9, 26, f.color, 'center');
  }
  ctx.globalAlpha = 1;
}

function drawOverlay(ctx, g) {
  if (g.help) {
    ctx.fillStyle = 'rgba(10,12,26,0.88)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = COLORS.paper;
    roundRect(ctx, 240, 90, 800, 540, 20); ctx.fill();
    text(ctx, 'LIVE BAIT — how to play', 640, 140, 36, COLORS.ink, 'center');
    const rows = [
      'Pip the courier is unarmed and carries the parcel.',
      'Every baited enemy (✉ badge) will chase Pip on its turn.',
      'Their red arrows and dotted paths show exactly where.',
      'Move Pip so their chase crosses TRAP spikes, ends beside',
      'a brute whose slam clips its own allies, or walks into',
      'Sef’s arrows. HUNTERS (◎) ignore Pip — duel them directly.',
      '',
      'Each hero: move once + act once, in any order.',
      'Win: Pip reaches a green EXIT tile, or defeat every foe.',
      'Lose: Pip falls, or round 12 ends. Three maps, one parcel.',
      '',
      'Mouse: click hero → glowing tile / ringed foe / END TURN.',
      'Keys: 1–4, WASD + Enter, Tab, Space = end turn, R, M.',
      '',
      'Click anywhere or press ? to close.',
    ];
    rows.forEach((r, i) => text(ctx, r, 640, 196 + i * 30, 21, COLORS.ink, 'center', 'normal'));
    return;
  }
  if (g.phase === 'won' || g.phase === 'lost') {
    ctx.fillStyle = 'rgba(10,12,26,0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = COLORS.paper;
    roundRect(ctx, 290, 190, 700, 330, 22); ctx.fill();
    ctx.strokeStyle = g.phase === 'won' ? COLORS.extract : COLORS.red;
    ctx.lineWidth = 6;
    roundRect(ctx, 290, 190, 700, 330, 22); ctx.stroke();
    text(ctx, g.phase === 'won' ? '✉ DELIVERED!' : '☠ THE PARCEL IS LOST',
         640, 258, 46, COLORS.ink, 'center');
    text(ctx, g.banner || '', 640, 312, 22, '#5a4a1f', 'center', 'normal');
    text(ctx, 'Score ' + g.score + '   ·   Foes down ' + g.kills +
         '   ·   Bait kills ' + g.baitKills + '   ·   Round ' + Math.min(g.round, 12),
         640, 362, 22, COLORS.ink, 'center');
    ctx.fillStyle = COLORS.red;
    roundRect(ctx, 470, 404, 340, 62, 16); ctx.fill();
    text(ctx, g.phase === 'won' && g.mapIndex < 2 ? 'NEXT MAP  ➜' : 'PLAY AGAIN  (R)',
         640, 436, 26, '#ffffff', 'center');
  }
}

export function render(ctx, g, t) {
  ctx.save();
  if (g.shake > 0.2) ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
  drawBackdrop(ctx, g, t);
  drawHeader(ctx, g);
  drawBoard(ctx, g, t);
  drawMoveRange(ctx, g);
  drawIntents(ctx, g, t);
  for (const u of [...g.foes, ...g.heroes]) drawUnit(ctx, g, u, t);
  // Keyboard cursor.
  if (g.phase === 'player') {
    const px = BOARD_X + g.cursor.x * TILE, py = BOARD_Y + g.cursor.y * TILE;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.setLineDash([7, 6]);
    ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
    ctx.setLineDash([]);
  }
  drawEffects(ctx, g);
  drawSidebar(ctx, g);
  drawFooter(ctx, g);
  drawOverlay(ctx, g);
  ctx.restore();
}

export const BUTTONS = {
  endTurn: { x: 760, y: 548, w: 220, h: 52 },
  help: { x: 996, y: 548, w: 104, h: 52 },
  sound: { x: 1114, y: 548, w: 114, h: 52 },
  overlay: { x: 470, y: 404, w: 340, h: 62 },
};
export function inButton(b, px, py) {
  return px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h;
}
export { unitAt };
