// The mine is a cave of bare rock in steps too high to climb, and what is green in it is where the water is: pools in clay
// around the lake at the bottom, with moss and dripleaves around them and vines with glowing berries from the rims above.
// Two corners are dripstone, and a geode hangs in the middle of the vault. Shapes and rock: ../cave.mjs.
import { chance } from "../map-lib.mjs";
import { AROUND, GEODE, LAKE, POOLS, SIDES, geodeAt, inLake, inPool, isDripstone, key, noise, rideCells, rockAt } from "../cave.mjs";
import { old } from "../north.mjs";

const { COMMITS, MINE, TNTRUN } = old;
const { abs, ceil, floor, hypot, max, min, round, sin } = Math;
const NATURAL = /^(stone|andesite|granite|diorite|tuff|calcite|deepslate|cobbled_deepslate|polished_deepslate|cobblestone|mossy_cobblestone|dirt|coarse_dirt|rooted_dirt|grass_block|clay|gravel|moss_block|dripstone_block|cyan_terracotta|polished_andesite|polished_diorite|smooth_stone|cracked_stone_bricks|stone_bricks|.*_ore)$/;
const OPEN = /^(vine|glow_lichen|cobweb|brown_mushroom|red_mushroom|pointed_dripstone)$/;
const THROUGH = /fence|slab|stairs|glass|torch|rail|lantern|door|pane|bars|_wall$|ladder|carpet|chain|water|log$/; // one sees the rock behind these
const WET = /^(water|seagrass|sea_pickle)$/;
const parse = (k) => k.split(",").map(Number);

// Rooms that keep their own looks: [corner, corner].
const KEEP = [
  [[COMMITS.at[0] - 3, COMMITS.at[1] - 3, COMMITS.at[2] - 1], [COMMITS.at[0] + 56, COMMITS.at[1] + 10, COMMITS.at[2] + 4]],
  [[TNTRUN.floors[0].from[0] - 3, 14, TNTRUN.floors[0].from[2] - 3], [TNTRUN.floors[0].to[0] + 2, 33, TNTRUN.floors[0].to[2] + 2]],
  [[MINE.lift[0] - 2, 1, MINE.lift[1] - 2], [MINE.lift[0] + 2, 48, MINE.lift[1] + 2]],
  [[MINE.hole[0][0] - 1, 1, MINE.hole[0][2] - 1], [MINE.hole[1][0] + 1, 49, MINE.hole[1][2] + 1]],
  ...MINE.stations.map(({ set: [[a, b, c], [d, , f]], open }) => [[min(a, d) - (open === "west" ? 5 : 0), b, min(c, f) - (open === "north" ? 5 : 0)], [max(a, d) + (open === "east" ? 5 : 0), b + 7, max(c, f) + (open === "south" ? 5 : 0)]])
];
export const kept = (x, y, z) => KEEP.some(([a, b]) => x >= a[0] && x <= b[0] && y >= a[1] && y <= b[1] && z >= a[2] && z <= b[2]);

// The room with the portal to the dropper and the stairs to it are open to nothing here.
const inRoom = ([x, y, z]) => x >= -7 && x <= 5 && y >= 43 && z >= 9 && z <= 18;

// Dripstone under the vault, in groups with calm between them: [x, z, radius, longest].
const STALACTITES = [[23, 29, 4.5, 8], [34, 27, 4, 7], [28, 37, 3.4, 5], [-25, -12, 4.5, 8], [-29, -20, 3.6, 6], [-21, 7, 5, 12], [-15, 24, 4.4, 11], [18, -22, 4.6, 11], [-13, -24, 4, 9], [2, 27, 3.6, 8], [31, -13, 3.8, 8]];
// Where one of them has met its answer from below: [x, z, half its width at the ends].
const COLUMNS = [[31, 31, 3.4], [23, 33, 2.6], [-28, -12, 3]];

export default function lush(map) {
  map.define("light", { textures: {}, elements: [] }); // see build-map.mjs: it becomes light without a block
  map.need("cave_vines[berries=false]", "cave_vines_plant[berries=false]");
  const ride = rideCells(); // nothing hangs into the face of whoever rides

  // ---- Everything one can see from the middle of the hollow ----
  const hollow = new Set([key(0, 10, -10)]), queue = [[0, 10, -10]];
  const empty = (x, y, z) => { const n = map.name(x, y, z); return !n || OPEN.test(n); };
  while (queue.length) {
    const [x, y, z] = queue.pop();
    for (const [a, b, c] of AROUND) {
      const t = [x + a, y + b, z + c], k = key(...t);
      // Not out of the water: under its surface the shell of the island has gaps.
      if (t[1] > 47 || t[1] < 1 || hollow.has(k) || inRoom(t) || !(WET.test(map.name(...t) ?? "") || (empty(...t) && !WET.test(map.name(x, y, z) ?? "")))) continue;
      if (abs(t[0]) > 52 || abs(t[2]) > 52) throw new Error(`the mine is open to the outside near ${k}`);
      hollow.add(k); queue.push(t);
    }
  }
  for (const k of hollow) { const t = parse(k); if (OPEN.test(map.name(...t) ?? "")) map.set(...t, null); }

  // ---- The shape of the rock ----
  const rocks = new Set(), fixed = new Map(), water = new Set(), falls = new Set();
  const may = (x, y, z) => hollow.has(key(x, y, z)) && !ride.has(key(x, y, z)) && !kept(x, y, z);
  const rock = (x, y, z) => { if (may(x, y, z)) rocks.add(key(x, y, z)); };
  const slow = (x, y, z) => (sin(x * 0.5 + y * 0.2) + sin(z * 0.45 - y * 0.25 + 2) + sin((x + z) * 0.3 + y * 0.35)) / 3; // -1..1
  mantle(rock, slow);
  // Between the roof of a stage and the rock over it there is no slit to look through.
  for (const { set: [[a, b, c], [d, , f]], open } of MINE.stations) for (let x = min(a, d) - 1; x <= max(a, d) + 1; x += 1) for (let z = min(c, f) - 1; z <= max(c, f) + 1; z += 1) {
    const deep = { north: z - min(c, f), south: max(c, f) - z, west: x - min(a, d), east: max(a, d) - x }[open], k = key(x, b + 7, z);
    if (deep >= 1 && hollow.has(k) && !ride.has(k) && !map.name(x, b + 7, z) && map.name(x, b + 6, z)) rocks.add(k);
  }
  relief(map, { hollow, rock });
  crystals(map, { hollow, may, fixed, rocks });
  terraces(map, { hollow, rock, may, rocks, fixed, water, falls, slow });
  // No pits and no single blocks: what is closed in on four sides or between two walls fills up.
  for (let pass = 0; pass < 3; pass += 1) for (const k of hollow) {
    if (rocks.has(k) || water.has(k) || falls.has(k)) continue;
    const [x, y, z] = parse(k);
    if (y <= LAKE || !may(x, y, z)) continue;
    const solid = ([a, b, c]) => { const n = key(x + a, y + b, z + c); return rocks.has(n) || (!hollow.has(n) && NATURAL.test(map.name(x + a, y + b, z + c) ?? "")); };
    if (AROUND.filter(solid).length >= 4 || (solid(SIDES[0]) && solid(SIDES[1])) || (solid(SIDES[2]) && solid(SIDES[3])) || (solid(AROUND[4]) && solid(AROUND[5]))) rocks.add(k);
  }
  const stone = clusters(map, { hollow, rocks, water, falls, fixed, may });
  for (const k of stone) { rocks.add(k); fixed.set(k, "dripstone_block"); }
  for (const k of rocks) if (!water.has(k)) hollow.delete(k);
  // Of all this rock only the skin is built.
  let built = 0;
  for (const k of rocks) {
    const [x, y, z] = parse(k);
    if (water.has(k)) continue;
    const seen = AROUND.some(([a, b, c]) => { const n = key(x + a, y + b, z + c); return hollow.has(n) || THROUGH.test(map.name(x + a, y + b, z + c) ?? ""); });
    map.set(x, y, z, seen ? "stone" : null); if (seen) built += 1;
  }
  for (const k of water) map.set(...parse(k), "water");
  for (const k of falls) map.set(...parse(k), "water[level=8]");
  const air = (x, y, z) => hollow.has(key(x, y, z)) && !map.name(x, y, z);

  // ---- What the rock is made of ----
  const skin = new Map(); // surface cells: which sides are open
  for (const k of hollow) {
    const [x, y, z] = parse(k);
    for (const [a, b, c] of AROUND) {
      const t = [x + a, y + b, z + c], n = map.name(...t), id = key(...t);
      if (!n || hollow.has(id) || !NATURAL.test(n) || (kept(...t) && !rocks.has(id)) || t[1] > 48 || (t[1] === 48 && !map.name(t[0], 49, t[2]))) continue; // not what can be seen from the streets
      const s = skin.get(id);
      if (b < 0) skin.set(id, "up"); else if (s !== "up") skin.set(id, b > 0 && s !== "side" ? "down" : "side");
    }
  }
  for (const [id, side] of skin) {
    const [x, y, z] = parse(id), above = map.name(x, y + 1, z);
    map.set(x, y, z, fixed.get(id) ?? (above && WET.test(above) ? "clay" : y < LAKE && y > 0 ? "clay" : rockAt(x, y, z, side)));
  }
  for (const [id, state] of fixed) if (!skin.has(id) && map.name(...parse(id)) === "stone") map.set(...parse(id), state);
  ores(map, skin, fixed);
  geode(map, { skin, air, ride });

  // ---- What grows and hangs ----
  const free = (x, y, z) => air(x, y, z) && !map.name(x, y, z) && !ride.has(key(x, y, z)) && !kept(x, y, z);
  sparkle(map, { free, ride });
  garden(map, { hollow, free, water, fixed });
  hanging(map, { hollow, free, rocks, skin });

  // Soft light without a lamp, as everywhere in this cave: a block of light in the open every few steps.
  let lights = 0;
  for (let y = LAKE + 3; y < 47; y += 5) for (let x = -50; x <= 50; x += 5) for (let z = -50; z <= 50; z += 5) {
    const a = x + floor(chance(x, y, z, 87) * 3), b = y + floor(chance(x, y, z, 88) * 3), c = z + floor(chance(x, y, z, 89) * 3);
    if (hollow.has(key(a, b, c)) && !map.name(a, b, c) && !kept(a, b, c)) { map.set(a, b, c, "light"); lights += 1; }
  }
  // And some more over the pools, so that one sees them from afar.
  for (const { at: [x, z], y, r: [rx, rz] } of POOLS) for (const [a, h, b] of [[-0.5, 3, 0], [0.5, 3, 0], [0, 2, -0.6], [0, 2, 0.6], [-0.7, 2, 0.3], [0.7, 2, -0.3], [0, 2, 0]]) { const t = [x + round(a * rx), y + h, z + round(b * rz)]; if (free(...t)) map.set(...t, "light[level=15]"); }
  const count = { lights };
  map.each((x, y, z, { name, props }) => { if (y < 48 && /^(cave_vines|spore_blossom|pointed_dripstone|moss_block|dripstone_block|clay$|.*dripleaf$|water)/.test(name)) { count[name] = (count[name] ?? 0) + 1; if (props?.berries === "true") count.berries = (count.berries ?? 0) + 1; } });
  console.log(`  lush cave: ${Object.entries(count).map(([n, c]) => `${c} ${n}`).join(", ")}, ${built} blocks of new rock, ${water.size} of water in ${POOLS.length} pools, ${falls.size} falling`);
}

// The hall of the TNT run and the stages of the jobs are dug into rock: a coat around them, thicker here and thinner there.
// Around the hall it is the cliff that carries the station.
function mantle(rock, slow) {
  const [{ from: [ax, top, az], to: [bx, , bz] }] = TNTRUN.floors, [x0, x1, z0, z1] = [ax - 5, bx + 2, az - 2, bz + 2];
  for (let x = x0 - 6; x <= x1 + 6; x += 1) for (let z = z0 - 6; z <= z1 + 6; z += 1) for (let y = 5; y <= top + 5; y += 1) {
    const far = hypot(max(0, x0 - x, x - x1), max(0, z0 - z, z - z1)), thick = 1.3 + (noise(x / 5, y / 4, z / 5, 12) * 4.4) * (y > 31 ? 0.4 : 1);
    // It stands on the ground, and narrows on the way down.
    if (y >= 14 ? far <= thick : far <= thick - (14 - y) * 0.55 || (far === 0 && hypot(max(0, x0 + 14 - y - x, x - x1 - y + 14), max(0, z0 + (14 - y) * 0.8 - z, z - z1 + (14 - y) * 0.8)) <= thick)) rock(x, y, z);
  }
  for (const { set: [[a, b, c], [d, , f]], open } of MINE.stations) {
    const [x0, x1, z0, z1] = [min(a, d), max(a, d), min(c, f), max(c, f)], front = { north: z0, south: z1, west: x0, east: x1 }[open];
    for (let x = x0 - 4; x <= x1 + 4; x += 1) for (let z = z0 - 4; z <= z1 + 4; z += 1) for (let y = b - 2; y <= b + 10; y += 1) {
      if (open === "north" ? z <= front : open === "south" ? z >= front : open === "west" ? x <= front : x >= front) continue;
      const far = hypot(max(0, x0 - x, x - x1), max(0, z0 - z, z - z1), max(0, b - y, y - b - 7)); // over the roof as well
      if (far > 0 && far <= 1.9 + slow(x, y, z)) rock(x, y, z);
    }
  }
}

// The walls were as flat as the inside of a bucket. Ledges, bulges and niches grow out of them now, low and wide, as the
// game carves its caves; least of all near the vault, and nothing where somebody built something.
function relief(map, { hollow, rock }) {
  const built = new Set(), far = new Map(), queue = [];
  map.each((x, y, z, { name }) => {
    if (y < 1 || y > 47 || NATURAL.test(name) || OPEN.test(name) || WET.test(name) || /^light$|bubble/.test(name)) return;
    for (let a = -2; a <= 2; a += 1) for (let c = -2; c <= 2; c += 1) for (let h = -2; h <= 4; h += 1) built.add(key(x + a, y + h, z + c));
  });
  for (const k of hollow) { const [x, y, z] = parse(k); if (SIDES.some(([a, , c]) => !hollow.has(key(x + a, y, z + c)) && NATURAL.test(map.name(x + a, y, z + c) ?? ""))) { far.set(k, 1); queue.push([x, y, z]); } }
  for (const [x, y, z] of queue) { const d = far.get(key(x, y, z)); if (d < 8) for (const [a, , c] of SIDES) { const k = key(x + a, y, z + c); if (hollow.has(k) && !far.has(k)) { far.set(k, d + 1); queue.push([x + a, y, z + c]); } } }
  for (const [k, d] of far) {
    const [x, y, z] = parse(k);
    if (built.has(k) || (y > 30 && x > 2 && x < 23 && z > -14 && z < 15)) continue; // from the station one sees the whole cave
    const n = noise(x / 10, y / 5.5, z / 10, 21) * 0.7 + noise(x / 4, y / 3, z / 4, 22) * 0.3, calm = min(1, max(0.25, (44 - y) / 12));
    if (d <= (n - 0.4) * 17 * calm) rock(x, y, z);
  }
}

// The geode: smooth basalt around calcite around amethyst, its underside broken away.
function crystals(map, { hollow, may, fixed, rocks }) {
  const [gx, gy, gz] = GEODE.at, { r } = GEODE;
  for (let x = gx - r - 2; x <= gx + r + 2; x += 1) for (let z = gz - r - 2; z <= gz + r + 2; z += 1) for (let y = gy - r - 1; y <= gy; y += 1) {
    const d = geodeAt(x, y, z), k = key(x, y, z), rim = gy - 1.6 - noise(x / 3.4, 1, z / 3.4, 43) * 3; // where it has broken off
    if (d > r || y < rim || !may(x, y, z) || d <= r - 3.1) continue;
    rocks.add(k); fixed.set(k, d > r - 1.1 ? "smooth_basalt" : d > r - 2.1 ? "calcite" : chance(x, y, z, 44) < 0.12 ? "budding_amethyst" : "amethyst_block");
  }
  // Inside, the plate under the spawn is its ceiling.
  for (let x = gx - r; x <= gx + r; x += 1) for (let z = gz - r; z <= gz + r; z += 1) if (geodeAt(x, gy, z) <= r - 2 && map.name(x, gy + 1, z)) map.set(x, gy + 1, z, chance(x, 1, z, 44) < 0.12 ? "budding_amethyst" : "amethyst_block");
}
function sparkle(map, { free, ride }) {
  const [gx, gy, gz] = GEODE.at, { r } = GEODE, SIZES = ["amethyst_cluster", "amethyst_cluster", "large_amethyst_bud", "medium_amethyst_bud"];
  for (let x = gx - r; x <= gx + r; x += 1) for (let z = gz - r; z <= gz + r; z += 1) for (let y = gy - r; y <= gy; y += 1) {
    if (!free(x, y, z) || ride.has(key(x, y, z)) || chance(x, y, z, 45) > 0.42) continue;
    const side = AROUND.find(([a, b, c]) => /^(amethyst_block|budding_amethyst)$/.test(map.name(x - a, y - b, z - c) ?? ""));
    if (!side) continue;
    const [a, b, c] = side;
    map.set(x, y, z, `${SIZES[floor(chance(x, y, z, 46) * 4)]}[facing=${b > 0 ? "up" : b < 0 ? "down" : a > 0 ? "east" : a < 0 ? "west" : c > 0 ? "south" : "north"}]`);
  }
  for (const [x, y, z] of [[0, 45, 1], [-3, 44, -1], [3, 44, 3], [0, 41, 1], [2, 45, -2], [-2, 45, 4]]) if (free(x, y, z)) map.set(x, y, z, "light");
}

// The ground of the hollow rises in steps from the lake, with a pool on every one of them, and ledges grow out of the walls.
function terraces(map, { hollow, rock, may, rocks, fixed, water, falls, slow }) {
  const lows = new Map(), clay = [], STEP = 4;
  // Where something was built on the ground it stays as it is, and a little around it.
  const used = (x, y, z) => { for (let a = -2; a <= 2; a += 1) for (let b = -2; b <= 2; b += 1) for (let h = -2; h <= 3; h += 1) { const n = map.name(x + a, y + h, z + b); if (n && !NATURAL.test(n) && !OPEN.test(n) && !WET.test(n)) return true; } return false; };
  for (const k of hollow) { const [x, y, z] = parse(k), c = `${x},${z}`; lows.set(c, min(lows.get(c) ?? 99, y)); }
  for (const [c, low] of lows) {
    const [x, z] = parse(c), near = POOLS.map((pool) => ({ pool, e: inPool(pool, x, z) })).map((p) => ({ ...p, out: (p.e - 1) * min(...p.pool.r) }));
    // The ground.
    let top = low - 1;
    const bed = near.filter(({ pool, out }) => !pool.shelf && out < 1.2 && pool.y >= low - 1).sort((a, b) => a.e - b.e)[0], lake = low <= LAKE ? inLake(x, z) : -1;
    if (bed) top = bed.pool.y;
    else if (lake > 0) top = max(low - 1, LAKE - min(4, ceil(lake * 0.8)));
    else {
      for (const { pool, out } of near) if (!pool.shelf) top = max(top, pool.y - ceil((out - 1.2) * (0.95 + slow(x, 3, z) * 0.3)));
      if (low <= LAKE) top = max(top, LAKE);
      // Everywhere else the ground goes up in steps four blocks high: calm to look at, and nobody climbs them.
      if (!near.some(({ pool, out }) => out < 3.5 && abs(pool.y - low) < 5) && !used(x, low, z)) top = max(top, LAKE + STEP * ceil((low - 1 - LAKE) / STEP - 0.2 + slow(x, 3, z) * 0.3));
    }
    for (let y = low; y <= top; y += 1) rock(x, y, z);
    // The ledges.
    for (const { pool, e, out } of near) {
      if (!pool.shelf || out > 1.5 + slow(x, 9, z) * 0.7 || pool.y < low) continue;
      const under = pool.y - 1 - pool.shelf * max(0, 1 - e / 1.5) ** 0.8 - max(0, slow(x, 5, z));
      for (let y = under - low <= 3 ? low : round(under); y <= pool.y; y += 1) rock(x, y, z);
    }
    for (const { pool, e } of near) if (e < 1) clay.push([x, pool.y, z]);
  }
  // Clay, and water wherever it would stay.
  const ground = new Set(clay.map((t) => key(...t)).filter((k) => rocks.has(k))), post = (x, y, z) => /_fence$|_log$/.test(map.name(x, y, z) ?? "");
  for (const k of ground) { const [x, y, z] = parse(k); fixed.set(k, "clay"); if (rocks.has(key(x, y - 1, z))) fixed.set(key(x, y - 1, z), "clay"); }
  for (const k of ground) { const [x, y, z] = parse(k); if (SIDES.every(([a, , c]) => ground.has(key(x + a, y, z + c)) || post(x + a, y, z + c)) && !hollow.has(key(x, y - 1, z)) | rocks.has(key(x, y - 1, z))) water.add(k); }
  for (const k of water) { const [x, y, z] = parse(k); fixed.delete(k); for (const [a, , c] of SIDES) if (/_fence$/.test(map.name(x + a, y, z + c) ?? "")) map.set(x + a, y, z + c, "stripped_spruce_log"); }
  // Thin falls from one to the next.
  for (const pool of POOLS) for (const [fx, fz] of pool.falls ?? []) {
    const { y } = pool, from = [...water].map(parse).filter((t) => t[1] === y && inPool(pool, t[0], t[2]) < 1).sort((a, b) => hypot(a[0] - fx, a[2] - fz) - hypot(b[0] - fx, b[2] - fz))[0];
    if (!from) throw new Error(`no water in the pool at ${pool.at}`);
    let [x, , z] = from;
    while (x !== fx || z !== fz) {
      if (abs(fx - x) >= abs(fz - z)) x += Math.sign(fx - x); else z += Math.sign(fz - z);
      if (x === fx && z === fz) break;
      for (const [a, , c] of [...SIDES, [0, 0, 0]]) for (const h of [0, -1]) { const t = [x + a, y + h, z + c], k = key(...t); if ((t[0] === fx && t[2] === fz) || water.has(k) || !may(...t)) continue; rocks.add(k); fixed.set(k, "clay"); }
      const k = key(x, y, z); rocks.add(k); fixed.delete(k); water.add(k);
    }
    let h = y;
    for (; h > 0; h -= 1) { const k = key(fx, h, fz); if (water.has(k) || (!hollow.has(k) && h < y) || (rocks.has(k) && h < y && !rocks.has(key(fx, h + 1, fz)) && POOLS.some((p) => p !== pool && p.y === h && inPool(p, fx, fz) < 1.3))) break; if (!may(fx, h, fz) && !/^water$/.test(map.name(fx, h, fz) ?? "")) console.log(`  a fall meets something at ${fx}, ${h}, ${fz}: ${map.name(fx, h, fz)}`); if (map.name(fx, h, fz) === "water" && !rocks.has(k)) break; rocks.delete(k); fixed.delete(k); falls.add(k); }
    const end = key(fx, h, fz);
    if (rocks.has(end)) { water.add(end); fixed.delete(end); }
    console.log(`  a fall from ${y} to ${h} at ${fx}, ${fz}${water.has(end) || map.name(fx, h, fz) === "water" ? "" : ` ends on ${map.name(fx, h, fz) ?? "rock"}`}`);
  }
}

// Dripstone as it grows: groups of stalactites, longest in the middle, their answer on the floor, and where the cave is low
// enough a whole column. Returns the thick parts; the thin ones are set at once.
function clusters(map, { hollow, rocks, water, falls, fixed, may }) {
  const thick = new Set(), open = (x, y, z) => { const k = key(x, y, z); return may(x, y, z) && !rocks.has(k) && !water.has(k) && !falls.has(k) && !thick.has(k) && !map.name(x, y, z); };
  const span = (x, z) => { let top = 47; while (top > 12 && !open(x, top, z)) top -= 1; let low = top; while (low > LAKE && open(x, low - 1, z)) low -= 1; return top > 12 ? [low, top] : null; };
  for (const [cx, cz, wide] of COLUMNS) {
    const mid = span(cx, cz);
    if (!mid) continue;
    const [low, top] = mid, half = (top - low) / 2;
    for (let x = cx - 5; x <= cx + 5; x += 1) for (let z = cz - 5; z <= cz + 5; z += 1) for (let y = low - 4; y <= top + 4; y += 1) {
      const t = min(1.2, abs(y - (low + top) / 2) / half), r = 0.75 + (wide - 0.75) * t ** 2.2;
      if (hypot(x - cx, z - cz) <= r + (chance(x, 1, z, 92) - 0.5) * 0.3 && open(x, y, z)) thick.add(key(x, y, z));
    }
  }
  for (const [cx, cz, r, longest] of STALACTITES) for (let x = floor(cx - r); x <= cx + r; x += 1) for (let z = floor(cz - r); z <= cz + r; z += 1) {
    const d = hypot(x - cx, z - cz) / r, c = chance(x, 2, z, 91);
    if (d > 1 || c < 0.18 + d * 0.5) continue;
    const s = span(x, z);
    if (!s) continue;
    const [low, top] = s, high = top - low + 1, long = min(round((1 - d) ** 0.8 * longest + chance(x, 3, z, 91) * 2.6), floor(high * 0.55));
    if (long < 1) continue;
    const body = long > 5 ? long - 4 : 0;
    for (let h = 0; h < body; h += 1) thick.add(key(x, top - h, z));
    spike(map, x, top - body, z, long - body, "down");
    const up = min(round(long * 0.6 + chance(x, 4, z, 91) - 0.5), floor((high - long) * 0.4), 5);
    if (up > 0 && isDripstone(x, low - 1, z) && c > 0.45 && !fixed.has(key(x, low - 1, z))) spike(map, x, low, z, up, "up");
  }
  return thick;
}

// A spike of dripstone: tip, frustum, middle and base as the game joins them.
function spike(map, x, y, z, long, way) {
  for (let i = 0; i < long; i += 1) { // i blocks from the rock
    const left = long - 1 - i, thickness = left === 0 ? "tip" : left === 1 ? "frustum" : i === 0 ? "base" : "middle";
    map.set(x, way === "down" ? y - i : y + i, z, `pointed_dripstone[thickness=${thickness},vertical_direction=${way}]`);
  }
}

// Veins in the bare rock, whole ones instead of single blocks.
function ores(map, skin, fixed) {
  const bare = [...skin].filter(([k, side]) => side === "side" && !fixed.has(k) && /^(stone|deepslate)$/.test(map.name(...parse(k)))).map(([k]) => parse(k));
  const seeds = [];
  for (const t of bare.sort((a, b) => chance(...a, 101) - chance(...b, 101))) if (seeds.length < 46 && t[1] > 6 && t[1] < 43 && seeds.every((s) => hypot(s[0] - t[0], s[1] - t[1], s[2] - t[2]) > 8)) seeds.push(t);
  seeds.forEach((s, i) => {
    const what = (s[1] < 16 ? ["deepslate_diamond_ore", "deepslate_gold_ore", "deepslate_lapis_ore", "deepslate_iron_ore"] : ["copper_ore", "coal_ore", "iron_ore", "coal_ore", "emerald_ore"])[i % (s[1] < 16 ? 4 : 5)];
    bare.filter((t) => hypot(s[0] - t[0], s[1] - t[1], s[2] - t[2]) < 2.3).sort((a, b) => hypot(s[0] - a[0], s[1] - a[1], s[2] - a[2]) - hypot(s[0] - b[0], s[1] - b[1], s[2] - b[2])).slice(0, /diamond|emerald/.test(what) ? 3 : 7).forEach((t) => map.set(...t, what));
  });
}

// One broken geode in the western wall: calcite around amethyst, crystals inside.
function geode(map, { skin, air, ride }) {
  const [cx, cy, cz] = [-20, 14, -10], far = (x, y, z) => hypot(x - cx, (y - cy) * 1.1, z - cz);
  for (const k of skin.keys()) { const t = parse(k), d = far(...t); if (d < 3.9) map.set(...t, d < 2.9 ? "amethyst_block" : "calcite"); }
  for (const k of skin.keys()) {
    const [x, y, z] = parse(k);
    if (map.name(x, y, z) !== "amethyst_block") continue;
    for (const [a, b, c] of AROUND) {
      const t = [x + a, y + b, z + c], r = chance(...t, 11);
      if (r > 0.5 || !air(...t) || ride.has(key(...t))) continue;
      map.set(...t, `${r < 0.3 ? "amethyst_cluster" : "large_amethyst_bud"}[facing=${b > 0 ? "up" : b < 0 ? "down" : a > 0 ? "east" : a < 0 ? "west" : c > 0 ? "south" : "north"}]`);
    }
  }
}

const FACING = ["north", "south", "west", "east"];
// On the ground: dripleaves in the water and on the clay, grass and azaleas thick around the pools and thin elsewhere.
function garden(map, { hollow, free, water, fixed }) {
  const near = (x, y, z) => min(9, ...POOLS.filter((p) => abs(p.y - y) < 4).map((p) => inPool(p, x, z)), y < LAKE + 3 ? max(0.9, 1.4 - inLake(x, z) * 0.3) : 9);
  const leaves = new Set(), alone = (x, z) => SIDES.every(([a, , c]) => !leaves.has(`${x + a},${z + c}`));
  const big = (x, y, z, wet, tall) => { const facing = FACING[floor(chance(x, y, z, 77) * 4)]; for (let h = 0; h < tall; h += 1) map.set(x, y + h, z, `big_dripleaf_stem[facing=${facing}${wet && !h ? ",waterlogged=true" : ""}]`); map.set(x, y + tall, z, `big_dripleaf[facing=${facing},tilt=none]`); leaves.add(`${x},${z}`); };
  const small = (x, y, z, wet) => { const facing = FACING[floor(chance(x, y, z, 78) * 4)]; map.set(x, y, z, `small_dripleaf[facing=${facing},half=lower${wet ? ",waterlogged=true" : ""}]`); map.set(x, y + 1, z, `small_dripleaf[facing=${facing},half=upper]`); leaves.add(`${x},${z}`); };
  for (const k of water) {
    const [x, y, z] = parse(k), r = chance(x, y, z, 75);
    if (r > 0.24 || !alone(x, z)) continue;
    let room = 0; while (room < 6 && free(x, y + 1 + room, z)) room += 1;
    if (r < 0.15 && room > 1) big(x, y, z, true, 1 + min(room - 2, floor(chance(x, y, z, 76) * 4))); else if (room > 1) small(x, y, z, true);
  }
  for (const k of hollow) {
    const [x, y, z] = parse(k);
    // The lake.
    if (y <= LAKE) {
      if (map.name(x, y, z) !== "water" || kept(x, y, z) || water.has(k)) continue;
      const r = chance(x, y, z, 75), under = map.name(x, y - 1, z);
      if (!under || WET.test(under)) { if (y === LAKE && chance(x >> 2, 1, z >> 2, 76) < 0.3 && chance(x, y, z, 76) < 0.3 && free(x, y + 1, z)) map.set(x, y + 1, z, "lily_pad"); continue; }
      if (y === LAKE && r < 0.12 && alone(x, z) && free(x, y + 1, z) && free(x, y + 2, z) && free(x, y + 3, z)) { if (r < 0.07) big(x, y, z, true, 1 + floor(chance(x, y, z, 76) * 2.4)); else small(x, y, z, true); }
      else if (r > 0.82) map.set(x, y, z, "seagrass");
      else if (r > 0.79 && y < LAKE) map.set(x, y, z, `sea_pickle[pickles=${1 + floor(r * 400) % 4},waterlogged=true]`);
      continue;
    }
    if (!free(x, y, z)) continue;
    const under = map.name(x, y - 1, z), r = chance(x, y, z, 81), q = chance(x, y, z, 82);
    if (under === "clay" && alone(x, z)) {
      if (r < 0.07 && free(x, y + 1, z)) small(x, y, z, false);
      else if (r < 0.11 && free(x, y + 1, z) && free(x, y + 2, z)) big(x, y, z, false, floor(q * 3));
    } else if (under === "moss_block") {
      const e = near(x, y - 1, z), thick = e < 1.4 ? 0.5 : e < 2 ? 0.25 : 0.1;
      if (r > thick) continue;
      if (q < 0.5) map.set(x, y, z, "short_grass");
      else if (q < 0.6 && free(x, y + 1, z)) { map.set(x, y, z, "tall_grass[half=lower]"); map.set(x, y + 1, z, "tall_grass[half=upper]"); }
      else if (q < 0.87) map.set(x, y, z, "moss_carpet");
      else map.set(x, y, z, q < 0.955 ? "azalea" : "flowering_azalea");
    }
  }
}

// From above: vines with berries from the rims over the pools.
function hanging(map, { hollow, free, rocks, skin }) {
  const vine = (x, y, z, long, ripe) => { for (let h = 0; h < long; h += 1) map.set(x, y - h, z, `${h === long - 1 ? "cave_vines" : "cave_vines_plant"}[berries=${chance(x, y - h, z, 83) < ripe}]`); };
  const room = (x, y, z) => { let n = 0; while (n < 20 && free(x, y - n, z)) n += 1; return n; }; // free blocks from here down
  // The rims of the ledges over a pool.
  let small = 0;
  for (const k of rocks) {
    const [x, y, z] = parse(k);
    if (y < 11 || y > 25 || !skin.has(k) || !free(x, y - 1, z) || !/^(moss_block|clay|stone|deepslate)$/.test(map.name(x, y, z) ?? "")) continue;
    if (!POOLS.some((p) => (y > p.y + 3 && y < p.y + 12 && inPool(p, x, z) < 2) || (p.shelf && y <= p.y && y > p.y - 4 && inPool(p, x, z) < 1.7))) continue;
    const deep = room(x, y - 1, z), patch = sin(x * 0.9 + y) + sin(z * 0.8 - y * 0.5);
    if (deep < 3 || patch < 0.35 || chance(x, y, z, 84) > 0.38) continue;
    vine(x, y - 1, z, min(deep - 2, 1 + floor(chance(x, y, z, 85) * 4.4)), 0.45); small += 1;
  }
  console.log(`  ${small} small vines`);
}
