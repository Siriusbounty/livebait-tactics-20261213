// LIVE BAIT — Courier Tactics: constants, unit kinds and the three courier maps.
// The whole game turns on one idea: your courier is unarmed, visible, and
// delicious. Most enemies cannot resist chasing the parcel. You read their
// intent arrows, park the courier where their own feet, traps and friendly
// fire will ruin them, then walk the parcel out through the extraction gate.

export const COLS = 11;
export const ROWS = 8;
export const TILE = 62;
export const BOARD_X = 34;
export const BOARD_Y = 118;
export const MAX_ROUNDS = 12;

export const COLORS = {
  ink: '#1d2338', paper: '#f4e7c8', gold: '#f2b544', red: '#e5484d',
  teal: '#2ec4b6', violet: '#8b6fd8', courier: '#ffb703', hero: '#3a86ff',
  enemy: '#d64550', hunter: '#ff7b00', trap: '#ff3860', extract: '#38d977',
};

export const KINDS = {
  courier: { name: 'Pip the Courier', short: 'PIP', hp: 15, move: 4, range: 0, dmg: 0, icon: '✉', blurb: 'Unarmed, tough little legs. Everyone wants Pip.' },
  warden:  { name: 'Warden Branka', short: 'BRK', hp: 16, move: 3, range: 1, dmg: 6, icon: '⚔', blurb: 'Melee wall. Shoves enemies one tile.' },
  archer:  { name: 'Archer Sef', short: 'SEF', hp: 10, move: 3, range: 3, dmg: 5, icon: '➶', blurb: 'Range 3. Punishes baited enemies.' },
  sapper:  { name: 'Sapper Juno', short: 'JUN', hp: 11, move: 3, range: 2, dmg: 3, icon: '✸', blurb: 'Plants a spike trap instead of attacking.' },
  brute:   { name: 'Parcel Brute', short: 'BRT', hp: 12, move: 2, range: 1, dmg: 3, icon: '♟', baited: true, blurb: 'Chases Pip. Slam hurts its own allies too.' },
  skitter: { name: 'Parcel Skitter', short: 'SKT', hp: 7, move: 4, range: 1, dmg: 2, icon: '♞', baited: true, blurb: 'Fast. Cannot resist the parcel.' },
  spitter: { name: 'Parcel Spitter', short: 'SPT', hp: 8, move: 2, range: 3, dmg: 2, icon: '♜', baited: true, blurb: 'Shoots Pip from range 3.' },
  hunter:  { name: 'HUNTER Vex', short: 'VEX', hp: 12, move: 3, range: 2, dmg: 4, icon: '◎', baited: false, blurb: 'IGNORES the bait. Hunts your heroes.' },
};

// Terrain legend: . floor  # wall  ~ marsh (costs 2)  ^ spikes  X extraction
export const MAPS = [
  {
    name: 'Map 1 · The Tollbridge Yard',
    brief: 'Walk Pip to the green gate. Let the red arrows do the killing.',
    rows: [
      '....#......',
      '..~~...^^..',
      '....##.....',
      '.^^....#..X',
      '.....~~...X',
      '..#....^^..',
      '....##.....',
      '..~~.......',
    ],
    heroes: [['courier',1,3],['warden',1,2],['archer',0,5],['sapper',1,5]],
    foes: [['brute',7,3],['skitter',8,1],['spitter',9,5],['brute',6,6],['hunter',9,2]],
  },
  {
    name: 'Map 2 · The Flooded Market',
    brief: 'Marsh slows everyone. Bait the brutes into their own slam radius.',
    rows: [
      '..~~..#....',
      '.#..~~..^^.',
      '....##.....',
      '^^...~~...X',
      '.....#....X',
      '..~~...^^..',
      '.#....##...',
      '....~~.....',
    ],
    heroes: [['courier',1,4],['warden',0,3],['archer',1,6],['sapper',0,5]],
    foes: [['brute',6,3],['brute',7,5],['skitter',9,1],['spitter',8,6],['hunter',9,3],['skitter',5,0]],
  },
  {
    name: 'Map 3 · The Parcel Vault',
    brief: 'Two hunters ignore Pip entirely. Bait the rest, duel the hunters.',
    rows: [
      '....#..^^..',
      '.^^...#....',
      '..#..~~..#.',
      '.....##...X',
      '.~~.......X',
      '....#..^^..',
      '..^^...#...',
      '.....~~....',
    ],
    heroes: [['courier',1,3],['warden',1,4],['archer',0,2],['sapper',1,6]],
    foes: [['hunter',8,1],['hunter',8,6],['brute',6,3],['skitter',7,4],['spitter',9,3],['brute',5,6]],
  },
];

export function tileCenter(x, y) {
  return { px: BOARD_X + x * TILE + TILE / 2, py: BOARD_Y + y * TILE + TILE / 2 };
}
export function inBoard(x, y) { return x >= 0 && y >= 0 && x < COLS && y < ROWS; }
export function manhattan(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
