// The cave of the mine: what its rock is made of, the vault over it and the terraces with pools in it.
// work/map/66-ceiling.mjs builds the vault, 67-lush.mjs the rest; 68-forge.mjs and 69-entrance.mjs take the rock from here.
import { inNorth, old } from "./north.mjs";

const { MINE } = old;
const { sin, cos, hypot, atan2, sqrt, min, max, floor } = Math;
export const key = (x, y, z) => `${x},${y},${z}`;
export const LAKE = 4; // the height of the water at the bottom
export const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]];
export const AROUND = [...SIDES, [0, 1, 0], [0, -1, 0]];

// ---- The rock: large soft patches, no grain ----
const wave = (x, y, z, s) => sin(x * 0.16 + s) + sin(z * 0.18 - s * 1.7) + sin((x - z) * 0.1 + y * 0.12 + s * 0.6); // -3..3, slow
// Two corners of the cave are dripstone, as where the two biomes meet: [x, z, radius, lowest height].
export const DRIPSTONE = [[28, 33, 11, 17], [-28, -16, 8.5, 21]];
export const isDripstone = (x, y, z) => DRIPSTONE.some(([a, b, r, low]) => y >= low && hypot(x - a, z - b) + wave(x, y, z, 5) * 1.3 < r);
// side: "up" for what one can stand on, "down" for what hangs over one, "side" for a wall.
export function rockAt(x, y, z, side) {
  if (isDripstone(x, y, z)) return "dripstone_block";
  // Moss only where it is wet: on the ground around the pools and on the shore of the lake. Walls are bare rock.
  if (side === "up" && isDamp(x, y, z)) return "moss_block";
  // Layers, as rock lies: deepslate at the bottom, stone above, between them and high up a band of tuff.
  const layer = y + wave(x, y, z, 3) * 0.9;
  // Lumps of other stone as everywhere under the ground, as large as a room.
  if (layer > 16.5) { const lump = noise(x / 7, y / 6, z / 7, 61); if (lump > 0.7) return side === "up" ? "gravel" : ["andesite", "granite", "tuff", "andesite"][floor(noise(x / 26, y / 26, z / 26, 62) * 3.99)]; }
  return layer < 13 ? "deepslate" : layer < 16.5 || (layer > 30 && layer < 32.5) ? "tuff" : "stone";
}

export const isDamp = (x, y, z) => POOLS.some((p) => Math.abs(p.y - y) < 3 && inPool(p, x, z) < 1.6 + wave(x, y, z, 0.9) * 0.12) || (y <= LAKE + 2 && inLake(x, z) > -2.6 + wave(x, y, z, 2) * 0.4);

// Soft noise, 0..1, without the grain of chance().
const { imul } = Math;
const spot = (x, y, z, s) => { let h = (x * 374761393 + y * 668265263 + z * 1440662683 + s * 1274126177) | 0; h = imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y, z, s = 0) {
  const X = floor(x), Y = floor(y), Z = floor(z), ease = (t) => t * t * (3 - 2 * t), u = ease(x - X), v = ease(y - Y), w = ease(z - Z);
  let sum = 0;
  for (let i = 0; i < 8; i += 1) { const a = i & 1, b = (i >> 1) & 1, c = i >> 2; sum += spot(X + a, Y + b, Z + c, s) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w); }
  return sum;
}

// The geode in the middle of the vault, right under the pavilion of the spawn: a shell that is broken open below.
export const GEODE = { at: [0, 47, 1], r: 9 };
export const geodeAt = (x, y, z) => hypot(x - GEODE.at[0], (y - GEODE.at[1]) * 1.18, z - GEODE.at[2]) + (noise(x / 3, y / 3, z / 3, 41) - 0.5) * 1.1;

// ---- What nothing may grow into ----
// The cart and whoever sits in it.
export function rideCells() {
  const ride = new Set();
  for (const [x, y, z] of MINE.path) for (let a = -1; a <= 1; a += 1) for (let b = -1; b <= 1; b += 1) for (let h = -1; h <= (a || b ? 3 : 5); h += 1) ride.add(key(x + a, y + h, z + b));
  return ride;
}

// ---- The vault ----
// hollow: every cell of the cave below 48 ("x,y,z"). Returns top(x, z): the last free height under the vault.
const R = 54;
export function vaultOver(hollow) {
  const has = (x, y, z) => hollow.has(key(x, y, z)), id = (x, z) => (x + R) * (2 * R + 1) + z + R, N = 2 * R + 1;
  // What is no cave at the height of the springing: the walls of the island, and pillars that stand in the hollow.
  const kind = new Int8Array(N * N).fill(-1), at = [];
  for (let x = -R; x <= R; x += 1) for (let z = -R; z <= R; z += 1) if (has(x, 37, z)) kind[id(x, z)] = 0;
  for (let x = -R; x <= R; x += 1) for (let z = -R; z <= R; z += 1) {
    if (kind[id(x, z)] !== -1) continue;
    const group = [[x, z]]; let outside = false;
    kind[id(x, z)] = 1;
    for (const [a, b] of group) { if (Math.abs(a) === R || Math.abs(b) === R) outside = true; for (const [c, , d] of SIDES) if (Math.abs(a + c) <= R && Math.abs(b + d) <= R && kind[id(a + c, b + d)] === -1) { kind[id(a + c, b + d)] = 1; group.push([a + c, b + d]); } }
    if (outside || group.length >= 12) at.push({ outside, cells: group.filter(([a, b]) => SIDES.some(([c, , d]) => Math.abs(a + c) <= R && Math.abs(b + d) <= R && !kind[id(a + c, b + d)])) });
  }
  const walls = at.filter((g) => g.outside).flatMap((g) => g.cells), pillars = at.filter((g) => !g.outside).flatMap((g) => g.cells);
  const away = (list, x, z) => { let d = 1e9; for (const [a, b] of list) d = min(d, hypot(a - x, b - z)); return d; };
  const arch = (d, wide, low, high) => low + (high - low) * sqrt(1 - (1 - min(1, d / wide)) ** 2);
  // What already hangs from above: one layer of rock has to fit under it, and the vault comes down to it gently.
  const hangs = [];
  for (let x = -R; x <= R; x += 1) for (let z = -R; z <= R; z += 1) { if (!has(x, 37, z)) continue; let y = 38; while (y < 48 && has(x, y, z)) y += 1; let over = y + 1; while (over < 47 && !has(x, over, z)) over += 1; if (over < 47) continue; /* a roof that stands in the cave hangs from nothing */ const limit = min(y - 2, inNorth(x, 48, z) ? 45 : 46); if (limit < 46) hangs.push([x, z, limit]); }
  const high = MINE.path.filter(([, y]) => y > 30);
  const tops = new Map();
  for (let x = -R; x <= R; x += 1) for (let z = -R; z <= R; z += 1) {
    if (!has(x, 37, z) && !has(x, 33, z)) continue;
    const a = arch(away(walls, x, z), 27, 35.5, 47.2), b = arch(away(pillars, x, z), 8, 41, 47.2);
    let h = min(a, b) - max(0, 1.6 - Math.abs(a - b)) ** 2 * 0.12; // the two meet without an edge
    h += (sin(x * 0.21 + 1) + sin(z * 0.17 + 2.2) + sin((x + z) * 0.12)) * 0.35;
    for (const [c, d, limit] of hangs) { const far = hypot(c - x, d - z); if (far < 9) h = min(h, limit + far * 0.55 - (far ? 0.2 : 0)); }
    for (const [c, y, d] of high) h = max(h, y + 4.4 - max(0, hypot(c - x, d - z) - 1.5) * 1.15);
    h = max(h, domeAt(x, z) ?? 0);
    tops.set(`${x},${z}`, floor(h));
  }
  return (x, z) => tops.get(`${x},${z}`) ?? 35;
}

// Over the station and the square before the forge the rock is cut back: a dome that the sign over the arch fits under.
// How high it is open over a place there, or null. It falls off to the north, where it meets the vault.
export function domeAt(x, z) {
  if (x < 9 || x > 20 || z < -8 || z > (x < 16 ? 4 : 6)) return null;
  const side = min(x - 8, 24 - x, (x < 16 ? 5 : 7) - z) , out = max(0, -2 - z);
  return floor(min(44.6, 40.2 + side * 1.5) - out * 0.9 + (sin(x * 0.7) + sin(z * 0.8 + 1)) * 0.35);
}

// ---- The pools: the lush part of the cave is its bottom, around the lake; above it there is only rock ----
// As the game makes them (clay_pool_with_dripleaves): clay on the ground with a ragged outline, and one block of water
// wherever there is clay on all four sides of it. at: the middle, y: the height of the water, r: half its width in x and z,
// shelf: how thick the ledge is that carries it out of the wall (the others lie on the ground), turn: how its outline turns,
// falls: where its water runs over the rim, as [x, z] of the falling column.
export const POOLS = [
  { at: [8, 11], y: 5, r: [5.6, 5], turn: 1 },
  { at: [9, -17], y: 8, r: [5.6, 4.6], turn: 2.2 },
  { at: [23, 13], y: 11, r: [6, 4.8], turn: 4 },
  { at: [20, -13], y: 13, r: [5.4, 4.4], turn: 0.4, falls: [[14, -15]] },
  { at: [-15, 0], y: 13, r: [4.6, 4.6], turn: 3.1, shelf: 1.5, falls: [[-9, 0]] },
  { at: [-9, 18], y: 10, r: [3.4, 2.8], turn: 2, falls: [[-7, 14]] }
];
// How far a place is from the middle of a pool: below 1 there is clay.
export function inPool({ at: [a, b], r: [rx, rz], turn }, x, z) {
  const dx = (x - a) / rx, dz = (z - b) / rz, way = atan2(dz, dx);
  return hypot(dx, dz) / (1 + 0.15 * sin(2 * way + turn) + 0.09 * sin(3 * way + turn * 2.3) + 0.06 * cos(5 * way - turn));
}
// The deep water in the middle: under the western plaza, and where the axolotls live; the lift stands in a grotto behind its western shore (work/map/87-well.mjs). Distance to its shore, inside > 0.
const BASIN = [[-10, 5, 7.5, 12.5], [-3, -4, 7, 4.6], [-5, 13, 6, 4]];
export const inLake = (x, z) => max(...BASIN.map(([a, b, rx, rz]) => (1 - hypot((x - a) / rx, (z - b) / rz)) * min(rx, rz))) + (sin(x * 0.7 + 1) + sin(z * 0.6 + 2) + sin((x + z) * 0.45)) * 0.35;
