// World generation: a seeded pass of nine connected regions (3x3), exactly
// one quest per seed, a true clue, and gear that gates the hazards.
import { makeRng, randInt, pick } from './random.js';

export const W = 34, H = 16;
export const REGION_NAMES = [
  'Trailhead Pines', 'Goat Steps', 'Clue Stone Hollow',
  'Wind Shelf', 'The Narrow Waist', 'Lantern Dark',
  'Icefall', 'Chasm Teeth', 'Summit Shrine',
];
export const GEAR = {
  r: { name: 'climbing rope', gates: '~', hint: 'cross chasms (~)' },
  L: { name: 'storm lantern', gates: ':', hint: 'enter the dark (:)' },
  c: { name: 'iron crampons', gates: '%', hint: 'walk ice (%)' },
  w: { name: 'ward charm', gates: null, hint: 'Q: shield one blow' },
};
const QUESTS = [
  { kind: 'relic', label: 'Recover the sun relic (R) in region 9', glyph: 'R',
    clue: 'The clue stone is true: the relic glints in region 9, past ice and chasm. Carry crampons and rope.' },
  { kind: 'curse', label: 'Break the curse at the shrine (S) in region 9', glyph: 'S',
    clue: 'The clue stone is true: the curse knots at the shrine in region 9. A ward charm will hold its backlash.' },
  { kind: 'beast', label: 'Drive out the summit beast (B) in region 9', glyph: 'B',
    clue: 'The clue stone is true: the beast dens in region 9 and telegraphs its lunge. Sidestep, then strike.' },
];

function blankRegion(rng, idx) {
  const tiles = [];
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) {
      let t = '.';
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) t = '#';
      else if (rng() < 0.05) t = '#';
      else if (rng() < 0.05) t = 'T';
      else if (rng() < 0.04) t = '*';
      row.push(t);
    }
    tiles.push(row);
  }
  // Exits on shared edges connect the 3x3 pass.
  const col = idx % 3, rowIdx = Math.floor(idx / 3);
  const midX = Math.floor(W / 2), midY = Math.floor(H / 2);
  if (col < 2) tiles[midY][W - 1] = '+';
  if (col > 0) tiles[midY][0] = '+';
  if (rowIdx < 2) tiles[H - 1][midX] = '+';
  if (rowIdx > 0) tiles[0][midX] = '+';
  // Keep the cross through the middle walkable so regions always connect.
  for (let x = 1; x < W - 1; x++) if (tiles[midY][x] === '#' || tiles[midY][x] === 'T') tiles[midY][x] = '.';
  for (let y = 1; y < H - 1; y++) if (tiles[y][midX] === '#' || tiles[y][midX] === 'T') tiles[y][midX] = '.';
  return tiles;
}

function scatter(rng, tiles, glyph, count) {
  let placed = 0, guard = 0;
  while (placed < count && guard++ < 400) {
    const x = randInt(rng, 2, W - 3), y = randInt(rng, 2, H - 3);
    if (tiles[y][x] === '.') { tiles[y][x] = glyph; placed++; }
  }
}

export function generateWorld(seed) {
  const rng = makeRng(seed);
  const quest = pick(rng, QUESTS);
  const regions = [];
  for (let i = 0; i < 9; i++) regions.push(blankRegion(rng, i));
  // Hazards gate later regions; the gear that opens them lies earlier.
  scatter(rng, regions[5], ':', 26);          // Lantern Dark
  scatter(rng, regions[6], '%', 26);          // Icefall
  scatter(rng, regions[7], '~', 24);          // Chasm Teeth
  scatter(rng, regions[8], '%', 10);
  scatter(rng, regions[8], '~', 8);
  scatter(rng, regions[3], '*', 14);
  // Gear placement: rope and lantern early, crampons and ward mid-pass.
  const gearSpots = [[1, 'r'], [2, 'L'], [4, 'c'], [5, 'w']];
  for (const [region, glyph] of gearSpots) scatter(rng, regions[region], glyph, 1);
  scatter(rng, regions[0], 'o', 3);           // throwable stones
  scatter(rng, regions[3], 'o', 2);
  scatter(rng, regions[4], '!', 2);           // trail rations (heal)
  // Clue stone in region 3, home exit in region 1, quest in region 9.
  regions[2][3][6] = '?';
  regions[0][Math.floor(H / 2)][2] = '>';
  regions[8][3][W - 5] = quest.glyph;
  // Enemies thicken toward the summit.
  const enemies = [];
  const kinds = [
    { glyph: 'W', name: 'ridge wolf', hp: 4, dmg: 2, lunges: true },
    { glyph: 'b', name: 'toll bandit', hp: 5, dmg: 2, lunges: false },
    { glyph: 'Y', name: 'pass wraith', hp: 4, dmg: 3, lunges: false },
  ];
  for (let region = 1; region < 9; region++) {
    const count = region < 4 ? 1 : region < 7 ? 2 : 3;
    for (let i = 0; i < count; i++) {
      const kind = kinds[Math.min(kinds.length - 1, Math.floor(region / 3))];
      enemies.push({
        ...kind, region,
        x: randInt(rng, 4, W - 5), y: randInt(rng, 3, H - 4),
        maxHp: kind.hp, telegraph: false, blind: 0,
      });
    }
  }
  if (quest.kind === 'beast') {
    enemies.push({ glyph: 'B', name: 'summit beast', hp: 12, maxHp: 12, dmg: 3,
      lunges: true, region: 8, x: W - 8, y: 3, telegraph: false, blind: 0, boss: true });
  }
  return { seed, quest, regions, enemies, changed: false };
}

// The pass changes behind you once the quest is settled: rockfalls seal old
// shortcuts, storm wolves move in, and snow fills the low trail.
export function changePass(world) {
  if (world.changed) return;
  world.changed = true;
  const rng = makeRng(world.seed * 7 + 13);
  for (let region = 0; region < 9; region++) {
    scatter(rng, world.regions[region], 'X', 7);   // rockfall
    scatter(rng, world.regions[region], '*', 10);  // fresh snow
  }
  for (const region of [2, 4, 6]) {
    world.enemies.push({ glyph: 'W', name: 'storm wolf', hp: 4, maxHp: 4, dmg: 2,
      lunges: true, region, x: randInt(rng, 5, W - 6), y: randInt(rng, 3, H - 4),
      telegraph: false, blind: 0 });
  }
}
