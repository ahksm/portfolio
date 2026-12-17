// The mine is a lush cave: moss over the rock, vines with glowing berries that light it, spore blossoms, azaleas,
// dripleaves on clay by the lake, and galleries of dripstone with long stalactites over their stalagmites.
import { blend, chance } from "../map-lib.mjs";
import { old } from "../north.mjs";

const { COMMITS, DROPPER, MINE, TNTRUN } = old;
const LAKE = 4;
const NATURAL = /^(stone|andesite|granite|diorite|tuff|calcite|deepslate|cobbled_deepslate|polished_deepslate|cobblestone|mossy_cobblestone|dirt|coarse_dirt|clay|packed_ice|cyan_terracotta|cracked_stone_bricks|stone_bricks|.*_ore)$/;
const OPEN = /^(vine|glow_lichen|cobweb|brown_mushroom|red_mushroom|pointed_dripstone|amethyst_cluster|.*_amethyst_bud)$/;
const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]];
const key = (x, y, z) => `${x},${y},${z}`;

// Rooms that keep their own looks: [corner, corner].
const KEEP = [
  [[COMMITS.at[0] - 3, COMMITS.at[1] - 3, COMMITS.at[2] - 1], [COMMITS.at[0] + 56, COMMITS.at[1] + 10, COMMITS.at[2] + 4]],
  [[TNTRUN.floors[0].from[0] - 3, 14, TNTRUN.floors[0].from[2] - 3], [TNTRUN.floors[0].to[0] + 2, 33, TNTRUN.floors[0].to[2] + 2]],
  [[MINE.lift[0] - 2, 5, MINE.lift[1] - 2], [MINE.lift[0] + 2, 48, MINE.lift[1] + 2]],
  [[MINE.hole[0][0] - 1, 1, MINE.hole[0][2] - 1], [MINE.hole[1][0] + 1, 49, MINE.hole[1][2] + 1]],
  ...MINE.stations.map(({ set: [[a, b, c], [d, , f]], open }) => [[Math.min(a, d) - (open === "west" ? 5 : 0), b - 1, Math.min(c, f) - (open === "north" ? 5 : 0)], [Math.max(a, d) + (open === "east" ? 5 : 0), b + 7, Math.max(c, f) + (open === "south" ? 5 : 0)]])
];
const kept = (x, y, z) => KEEP.some(([a, b]) => x >= a[0] && x <= b[0] && y >= a[1] && y <= b[1] && z >= a[2] && z <= b[2]);

// The shaft of the dropper and the room one jumps from are open to the cave, but nothing may grow into them.
const [[SX0, SY0, SZ0], [SX1, SY1, SZ1]] = DROPPER.shaft;
const inShaft = ([x, y, z]) => (x >= SX0 && x <= SX1 && y >= SY0 - 4 && y <= SY1 && z >= SZ0 && z <= SZ1 && Math.abs(x - 1) + Math.abs(z - 4) <= 8) || // an octagon: its corners are cut
   (x >= -7 && x <= 5 && y >= 43 && z >= SZ1 + 1 && z <= SZ1 + 9);

export default function lush(map) {
  map.define("light", { textures: {}, elements: [] }); // see build-map.mjs: it becomes light without a block
  map.need("cave_vines[berries=false]", "cave_vines_plant[berries=false]");
  // Nothing hangs into the face of whoever rides, and there is something to see ahead.
  const ride = new Set();
  for (const [x, y, z] of MINE.path) for (let a = -1; a <= 1; a += 1) for (let b = -1; b <= 1; b += 1) for (let h = -1; h <= (a || b ? 3 : 5); h += 1) ride.add(key(x + a, y + h, z + b));

  // ---- Everything one can see from the middle of the hollow ----
  const hollow = new Set([key(0, 10, -10)]), queue = [[0, 10, -10]];
  const empty = (x, y, z) => { const n = map.name(x, y, z); return !n || OPEN.test(n); };
  while (queue.length) {
    const [x, y, z] = queue.pop();
    for (const [a, b, c] of [...SIDES, [0, 1, 0], [0, -1, 0]]) {
      const t = [x + a, y + b, z + c], k = key(...t);
      const wet = /^(water|packed_ice)$/;
      // Not out of the water: under its surface the shell of the island has gaps.
      if (t[1] > 47 || t[1] < 1 || hollow.has(k) || inShaft(t) || !(wet.test(map.name(...t) ?? "") || (empty(...t) && !wet.test(map.name(x, y, z) ?? "")))) continue;
      if (Math.abs(t[0]) > 52 || Math.abs(t[2]) > 52) throw new Error(`the mine is open to the outside near ${k}`);
      hollow.add(k); queue.push(t);
    }
  }
  const air = (x, y, z) => hollow.has(key(x, y, z)) && empty(x, y, z);

  // ---- The shaft of the dropper gets a coat of rock: from the cave it is a pillar, not a wall of sandstone ----
  const coat = [];
  for (let x = -6; x <= 8; x += 1) for (let z = -4; z <= 12; z += 1) for (let y = 12; y <= 47; y += 1) {
    if (!air(x, y, z) || ride.has(key(x, y, z)) || kept(x, y, z)) continue;
    const near = [...SIDES, [0, 1, 0]].some(([a, b, c]) => /^(red_sandstone|dark_oak_planks|glowstone|clay|polished_andesite|polished_deepslate|light_blue_concrete|blue_concrete|sea_lantern)$/.test(map.name(x + a, y + b, z + c) ?? "") && Math.max(Math.abs(x + a - 1), Math.abs(z + c - 4)) < 6.1);
    if (near) coat.push([x, y, z]);
  }
  // So do the stages of the jobs, behind and above: they are dug into rock.
  for (const { set: [[a, b, c], [d, , f]], open } of MINE.stations) {
    const [x0, x1, z0, z1] = [Math.min(a, d), Math.max(a, d), Math.min(c, f), Math.max(c, f)], out = { north: z0, south: z1, west: x0, east: x1 }[open];
    for (let x = x0 - 2; x <= x1 + 2; x += 1) for (let z = z0 - 2; z <= z1 + 2; z += 1) for (let y = b - 1; y <= b + 9; y += 1) {
      const front = open === "north" ? z <= out : open === "south" ? z >= out : open === "west" ? x <= out : x >= out;
      const far = Math.max(x0 - x, x - x1, z0 - z, z - z1, y - b - 6);
      if (front || far < 1 || far > (chance(x, y, z, 70) < 0.5 ? 2 : 1) || !air(x, y, z) || ride.has(key(x, y, z)) || kept(x, y, z)) continue;
      coat.push([x, y, z]);
    }
  }
  for (const t of coat) { map.set(...t, "stone"); hollow.delete(key(...t)); }

  // ---- The rock ----
  // Where moss grows and where water drips: slow waves through the cave.
  const wave = (x, y, z, s) => Math.sin(x * 0.17 + s) + Math.sin(z * 0.21 - s * 1.7) + Math.sin((x - z) * 0.11 + y * 0.13 + s * 0.6);
  const drips = (x, y, z) => wave(x, y, z, 2.1) > 0.95;
  const deep = blend({ deepslate: 5, tuff: 3, cobbled_deepslate: 1, mossy_cobblestone: 1, deepslate_coal_ore: 0.15, deepslate_iron_ore: 0.12, deepslate_gold_ore: 0.1, deepslate_diamond_ore: 0.08, deepslate_emerald_ore: 0.05, deepslate_lapis_ore: 0.06 });
  const high = blend({ stone: 6, andesite: 2, tuff: 2, mossy_cobblestone: 1.2, coal_ore: 0.15, iron_ore: 0.15, copper_ore: 0.2, gold_ore: 0.06, emerald_ore: 0.05 });
  const bare = (x, y, z) => (y + chance(x, y, z, 5) * 8 - 4 < 22 ? deep(x, y, z) : high(x, y, z));
  const skin = new Map(); // surface cells: which sides are open
  for (const k of hollow) {
    const [x, y, z] = k.split(",").map(Number);
    for (const [a, b, c] of [...SIDES, [0, 1, 0], [0, -1, 0]]) {
      const t = [x + a, y + b, z + c], n = map.name(...t), id = key(...t);
      if (!n || hollow.has(id) || !NATURAL.test(n) || kept(...t) || t[1] > 48 || (t[1] === 48 && !map.name(t[0], 49, t[2]))) continue; // not what can be seen from the streets

      const s = skin.get(id) ?? { up: false, down: false, side: false }; // up: open above
      if (b < 0) s.up = true; else if (b > 0) s.down = true; else s.side = true;
      skin.set(id, s);
    }
  }
  for (const [id, s] of skin) {
    const [x, y, z] = id.split(",").map(Number), r = chance(x, y, z, 71), green = wave(x, y, z, 0) + chance(x, y, z, 72) * 1.4 - 0.7;
    let what = bare(x, y, z);
    if (y <= LAKE) what = r < 0.55 ? "clay" : r < 0.8 ? "gravel" : "moss_block";
    else if (drips(x, y, z) && r < 0.82) what = "dripstone_block";
    else if (s.up) { if (green > -1.6) what = y < LAKE + 4 && wave(x, y, z, 4.2) > 0.9 ? "clay" : r < 0.94 ? "moss_block" : "rooted_dirt"; }
    else if (s.down) { if (green > -0.9) what = r < 0.84 ? "moss_block" : "rooted_dirt"; }
    else if (green > -0.15) what = r < 0.93 ? "moss_block" : "rooted_dirt";
    map.set(x, y, z, what);
  }

  // ---- The lake: no ice, a shore of clay and moss, a garden at the bottom ----
  for (const k of hollow) {
    const [x, y, z] = k.split(",").map(Number);
    if (map.name(x, y, z) === "packed_ice") map.set(x, y, z, "water");
  }
  const shore = [];
  for (const k of hollow) {
    const [x, y, z] = k.split(",").map(Number);
    if (y !== LAKE || map.name(x, y, z) !== "water" || kept(x, y, z) || ride.has(key(x, y + 1, z))) continue;
    const rock = Math.min(...[1, 2, 3].map((d) => (SIDES.some(([a, , c]) => !hollow.has(key(x + a * d, y, z + c * d))) ? d : 9)));
    if (rock < 9 && chance(x >> 1, 1, z >> 1, 73) < [0, 0.75, 0.45, 0.2][rock]) shore.push([x, z]);
  }
  for (const [x, z] of shore) for (let y = LAKE; y >= 1; y -= 1) if (map.name(x, y, z) === "water") { map.set(x, y, z, y === LAKE ? (chance(x, y, z, 74) < 0.6 ? "moss_block" : "clay") : "clay"); hollow.delete(key(x, y, z)); }
  for (const k of hollow) {
    const [x, y, z] = k.split(",").map(Number);
    if (y > LAKE || map.name(x, y, z) !== "water" || kept(x, y, z) || ride.has(key(x, y + 1, z))) continue;
    const r = chance(x, y, z, 75), below = map.name(x, y - 1, z);
    if (below && below !== "water" && !/seagrass|sea_pickle|kelp/.test(below)) {
      if (r < 0.2) map.set(x, y, z, "seagrass");
      else if (r < 0.25 && y < LAKE) map.set(x, y, z, `sea_pickle[pickles=${1 + Math.floor(r * 400) % 4},waterlogged=true]`);
    }
    if (y === LAKE && chance(x, y, z, 76) < 0.05 && empty(x, y + 1, z)) map.set(x, y + 1, z, "lily_pad");
  }

  // ---- What grows and hangs ----
  giants(map, { hollow, ride, kept, air });
  const free = (x, y, z) => air(x, y, z) && !map.name(x, y, z) && !ride.has(key(x, y, z)) && !kept(x, y, z);
  const room = (x, y, z) => { let n = 0; while (n < 16 && free(x, y - n, z)) n += 1; return n; }; // free blocks from here down
  for (const k of hollow) { const [x, y, z] = k.split(",").map(Number); if (OPEN.test(map.name(x, y, z) ?? "") && !/amethyst/.test(map.name(x, y, z))) map.set(x, y, z, null); }
  const cells = [...hollow].map((k) => k.split(",").map(Number)).filter(([, y]) => y > LAKE);
  for (const [x, y, z] of cells) {
    if (!free(x, y, z)) continue;
    const over = map.name(x, y + 1, z), under = map.name(x, y - 1, z), r = chance(x, y, z, 81), q = chance(x, y, z, 82);
    if (/^(moss_block|rooted_dirt)$/.test(over ?? "")) {
      const deepness = room(x, y, z);
      if (over === "rooted_dirt" && r < 0.7) map.set(x, y, z, "hanging_roots");
      else if (r < 0.15 && deepness > 4) {
        const long = Math.min(deepness - 3, 2 + Math.floor(q * q * 12));
        for (let h = 0; h < long; h += 1) map.set(x, y - h, z, `${h === long - 1 ? "cave_vines" : "cave_vines_plant"}[berries=${chance(x, y - h, z, 83) < 0.42}]`);
      } else if (r < 0.172 && deepness > 3) map.set(x, y, z, "spore_blossom");
      else if (r < 0.2) map.set(x, y, z, "hanging_roots");
    } else if (over === "dripstone_block" && r < 0.34) {
      const deepness = room(x, y, z), long = Math.min(Math.max(1, deepness - 3), 1 + Math.floor(q * q * 7));
      if (deepness > 1) spike(map, x, y, z, long, "down");
      // Its stalagmite, where the water has been falling all the time.
      let floor = y - long; while (floor > LAKE && free(x, floor, z)) floor -= 1;
      if (map.name(x, floor, z) === "dripstone_block" && long > 1 && y - long - floor > 5) spike(map, x, floor + 1, z, Math.max(1, Math.ceil(long * 0.6)), "up");
    } else if (under === "dripstone_block" && r < 0.1) { if (free(x, y + 1, z) && free(x, y + 2, z)) spike(map, x, y, z, q < 0.5 ? 1 : 2, "up"); }
    else if (/^(moss_block|clay)$/.test(under ?? "")) {
      if (y === LAKE + 1 && r < 0.13) { const tall = q < 0.4 && free(x, y + 1, z) && free(x, y + 2, z), facing = ["north", "south", "west", "east"][Math.floor(q * 40) % 4]; if (tall) map.set(x, y, z, `big_dripleaf_stem[facing=${facing}]`); map.set(x, y + (tall ? 1 : 0), z, `big_dripleaf[facing=${facing},tilt=none]`); }
      else if (under !== "moss_block") continue;
      else if (r < 0.16) map.set(x, y, z, "short_grass");
      else if (r < 0.3) map.set(x, y, z, "moss_carpet");
      else if (r < 0.335) map.set(x, y, z, r < 0.318 ? "azalea" : "flowering_azalea");
      else if (r < 0.36) map.set(x, y, z, "fern");
    } else if (r < 0.03 && SIDES.some(([a, , c]) => map.name(x + a, y, z + c) === "moss_block")) {
      // Vines down the walls.
      const [a, , c] = SIDES.find(([d, , e]) => map.name(x + d, y, z + e) === "moss_block"), side = a > 0 ? "east" : a < 0 ? "west" : c > 0 ? "south" : "north";
      for (let h = 0; h < 2 + q * 6 && free(x, y - h, z); h += 1) map.set(x, y - h, z, `vine[${side}=true]`);
    }
  }

  // Wooden piers and beams are old: moss on them and vines from them.
  let wood = 0;
  for (const [x, y, z] of cells) {
    if (!free(x, y, z) || y < LAKE + 2) continue;
    const r = chance(x, y, z, 84), over = map.name(x, y + 1, z) ?? "";
    if (/^(spruce_planks|oak_planks|dark_oak_planks|stripped_spruce_log|spruce_slab)$/.test(over) && r < 0.07 && room(x, y, z) > 5) { const long = 1 + Math.floor(chance(x, y, z, 85) * 3); for (let h = 0; h < long; h += 1) map.set(x, y - h, z, `${h === long - 1 ? "cave_vines" : "cave_vines_plant"}[berries=${chance(x, y - h, z, 86) < 0.4}]`); wood += 1; }
  }
  // Soft light without a lamp, as everywhere in this cave: a block of light in the open every few steps.
  let lights = 0;
  for (let y = LAKE + 3; y < 47; y += 5) for (let x = -50; x <= 50; x += 5) for (let z = -50; z <= 50; z += 5) {
    const a = x + Math.floor(chance(x, y, z, 87) * 3), b = y + Math.floor(chance(x, y, z, 88) * 3), c = z + Math.floor(chance(x, y, z, 89) * 3);
    if (hollow.has(key(a, b, c)) && !map.name(a, b, c) && !kept(a, b, c)) { map.set(a, b, c, "light"); lights += 1; }
  }
  const count = { lights };
  map.each((x, y, z, { name, props }) => { if (y < 48 && /^(cave_vines|spore_blossom|pointed_dripstone|moss_block|dripstone_block)/.test(name)) { count[name] = (count[name] ?? 0) + 1; if (props?.berries === "true") count.berries = (count.berries ?? 0) + 1; } });
  console.log(`  lush cave: ${Object.entries(count).map(([n, c]) => `${c} ${n}`).join(", ")}, ${coat.length} blocks around the shaft, ${shore.length} of shore, ${wood} vines from wood`);
}

// The big ones: cones of dripstone from the ceiling, as thick as a tree, with a point of real dripstone, and their
// answer from below. Never over the railway.
function giants(map, { hollow, ride, kept, air }) {
  for (let i = -8; i <= 8; i += 1) for (let j = -8; j <= 8; j += 1) {
    const x = i * 6 + Math.floor(chance(i, 1, j, 91) * 4), z = j * 6 + Math.floor(chance(i, 2, j, 91) * 4);
    let top = 47; while (top > 24 && !hollow.has(key(x, top, z))) top -= 1;
    if (top <= 24 || kept(x, top, z) || !/moss_block|dripstone_block|rooted_dirt|stone|tuff/.test(map.name(x, top + 1, z) ?? "")) continue;
    let low = top; while (low > LAKE && air(x, low, z)) low -= 1;
    const high = top - low, long = Math.min(Math.floor(high * 0.55), 5 + Math.floor(chance(i, 3, j, 91) * 10)), wide = 1.2 + chance(i, 4, j, 91) * 1.3;
    const clear = (y0, y1, r) => { for (let y = y0; y <= y1; y += 1) for (let a = -r; a <= r; a += 1) for (let b = -r; b <= r; b += 1) if (ride.has(key(x + a, y, z + b)) || kept(x + a, y, z + b)) return false; return true; };
    if (high < 10 || long < 5 || !clear(top - long - 4, top, 2)) continue;
    const cone = (from, length, dir, width) => {
      for (let k = -1; k < length; k += 1) { const r = width * (1 - (k + 1) / (length + 1)) ** 0.8; for (let a = -3; a <= 3; a += 1) for (let b = -3; b <= 3; b += 1) { const t = [x + a, from + dir * k, z + b]; if (Math.hypot(a, b) <= r - 0.25 + (chance(...t, 92) - 0.5) * 0.5 && air(...t)) map.set(...t, "dripstone_block"); } }
      let end = from + dir * length; if (air(x, end, z) && map.name(x, end - dir, z) !== "dripstone_block") map.set(x, end - dir, z, "dripstone_block");
      if (air(x, end, z) && air(x, end + dir, z) && air(x, end + dir * 2, z)) spike(map, x, end, z, 3, dir < 0 ? "down" : "up");
    };
    cone(top, long, -1, wide);
    const up = Math.floor(long * 0.45);
    if (up >= 2 && map.name(x, low, z) !== "water" && clear(low, low + up + 4, 2) && high - long - up > 7) cone(low + 1, up, 1, wide * 0.9);
  }
}

// A spike of dripstone: tip, frustum, middle and base as the game joins them.
function spike(map, x, y, z, long, way) {
  for (let i = 0; i < long; i += 1) { // i blocks from the rock
    const left = long - 1 - i, thickness = left === 0 ? "tip" : left === 1 ? "frustum" : i === 0 ? "base" : "middle";
    map.set(x, way === "down" ? y - i : y + i, z, `pointed_dripstone[thickness=${thickness},vertical_direction=${way}]`);
  }
}
