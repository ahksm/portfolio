// A quiet place at the south-eastern edge of the island: a hot spring over the void, a wooden bathhouse beside it, an old
// pine under its winter ropes, and a path with stone lanterns that leads there from the plaza under the great cherry.
// [warm=true] on a block: no snow stays on it; on water: it does not freeze and it steams (src/world.js).
// What moves here is in src/features/onsen.js.
import { ONSEN, PRESENTS } from "../../src/places.js";
import { chance } from "../map-lib.mjs";

const G = 49; // the ground of the garden
// What the hill is made of and what grew on it; everything else belongs to a house.
const NATURE = /^(stone|cobblestone|andesite|tuff|cyan_terracotta|polished_andesite|cracked_stone_bricks|grass_block|dirt|coarse_dirt|clay|short_grass|tall_grass|fern|poppy|dandelion|azure_bluet|oxeye_daisy|spruce_(log|leaves)|jungle_leaves|mossy_cobblestone(_slab)?|sweet_berry_bush|lantern|snow)$/;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Patches instead of salt and pepper: neighbours mostly get the same stone.
const patches = (weights, salt) => {
  const list = Object.entries(weights), sum = list.reduce((s, [, w]) => s + w, 0);
  return (x, y, z) => {
    let r = (chance(x >> 1, y >> 1, z >> 1, salt) * 0.62 + chance(x, y, z, salt + 1) * 0.38) * sum;
    for (const [state, w] of list) { r -= w; if (r < 0) return state; }
    return list[0][0];
  };
};
const rock = patches({ cobblestone: 3, mossy_cobblestone: 2, andesite: 3, stone: 2, tuff: 1 }, 301);
const wall = patches({ cobblestone: 5, mossy_cobblestone: 2, andesite: 2, stone: 1 }, 302);
const paved = patches({ polished_andesite: 3, stone: 2, smooth_stone: 2, andesite: 1 }, 303);
const step = patches({ stone_brick_stairs: 5, mossy_stone_brick_stairs: 2, andesite_stairs: 1 }, 305);
const wet = patches({ andesite: 3, tuff: 2, mossy_cobblestone: 2, stone: 2, moss_block: 1 }, 307);

export default function garden(map) {
  models(map);
  const tools = ground(map);
  path(map, tools);
  terrace(map, tools);
  pool(map, tools);
  bathhouse(map, tools);
  gate(map);
  pine(map);
  things(map, tools);
  tools.dress();
  const [x, y, z] = PRESENTS[7].at;
  if (map.name(x, y, z) || !map.name(x, y - 1, z)) throw new Error(`no room for the present at ${x}, ${y}, ${z}`);
}

// ---- The ground ----
function ground(map) {
  const cut = new Set(), top = new Map();
  const clear = (x, z, from, to = from + 6) => { for (let y = from; y <= to; y += 1) { const n = map.name(x, y, z); if (n && NATURE.test(n)) { map.set(x, y, z, null); cut.add(`${x},${y},${z}`); } } };
  return {
    // A column that ends at y with this state: nothing above it, rock below it down to the hill, or a few blocks over the void.
    column(x, z, y, state, { room = 6, deep = 3 } = {}) {
      clear(x, z, y + 1, y + room);
      map.set(x, y, z, state);
      for (let k = 0; k < room; k += 1) cut.add(`${x},${y + 1 + k},${z}`);
      const least = deep + chance(x, 1, z, 311) * 2;
      for (let h = y - 1, n = 0; n < least && !map.name(x, h, z); h -= 1, n += 1) map.set(x, h, z, rock(x, h, z));
      top.set(`${x},${z}`, y);
    },
    clear, top,
    // Where the hill was cut it is held by a wall of field stones.
    dress() {
      let walls = 0;
      for (const k of cut) {
        const [x, y, z] = k.split(",").map(Number);
        if (map.name(x, y, z)) continue;
        for (const [a, b] of SIDES) if (/^(stone|andesite|tuff|cyan_terracotta|polished_andesite|cracked_stone_bricks|dirt|grass_block|clay)$/.test(map.name(x + a, y, z + b) ?? "") && !top.has(`${x + a},${z + b}`)) {
          if (map.name(x + a, y, z + b) === "grass_block") continue;
          map.set(x + a, y, z + b, wall(x + a, y, z + b)); walls += 1;
        }
      }
      console.log(`  ${walls} stones in the walls beside the path`);
    }
  };
}

// ---- The way there ----
function path(map, { column }) {
  // The part that was there already, up from the plaza: swept in the middle.
  for (let z = 12; z <= 25; z += 1) for (let x = 15; x <= 18; x += 1) {
    const y = z < 16 ? 50 : 51, n = map.name(x, y, z);
    if (!n || !/^(coarse_dirt|podzol|gravel|rooted_dirt|dirt_path)$/.test(n)) continue;
    if (chance(x >> 1, 0, z >> 1, 313) < 0.8) map.set(x, y, z, chance(x, 1, z, 314) < 0.45 ? `${paved(x, y, z)}[warm=true]` : `${n}[warm=true]`);
  }
  // Stepping stones, left, right, left, with snow between them.
  const flat = (x0, x1, z0, z1, y) => { for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) column(x, z, y, (x + z) % 2 === 0 || chance(x, y, z, 316) < 0.3 ? `${paved(x, y, z)}[warm=true]` : chance(x, y, z, 317) < 0.5 ? "gravel" : "coarse_dirt"); };
  const stairs = (x0, x1, z0, z1, y, up) => { for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) column(x, z, y, `${step(x, y, z)}[facing=${up}]`); };
  flat(17, 20, 26, 27, 51);
  stairs(19, 20, 28, 28, 52, "south"); stairs(19, 20, 29, 29, 53, "south");
  flat(19, 20, 30, 31, 53);
  stairs(21, 21, 30, 31, 54, "east"); flat(22, 24, 30, 31, 54);
  stairs(25, 25, 30, 31, 55, "east"); flat(26, 30, 30, 31, 55); flat(28, 30, 29, 29, 55);
  stairs(31, 31, 29, 30, 55, "west"); flat(32, 35, 29, 30, 54);
  stairs(36, 36, 29, 30, 54, "west"); stairs(37, 37, 29, 30, 53, "west");
  flat(38, 38, 28, 30, 52);
  // The bed between the steps and the bathhouse goes down with them.
  for (let x = 37; x <= 41; x += 1) for (const z of [26, 27]) column(x, z, 90 - x - (z === 26 && x < 41 ? 1 : 0), z === 26 && chance(x, 8, z, 318) < 0.5 ? "moss_block" : "grass_block");
  stairs(39, 39, 28, 29, 52, "west"); stairs(40, 40, 28, 29, 51, "west"); stairs(41, 41, 28, 29, 50, "west");
}

// ---- The garden ----
// One letter for a column, west to east from x = 41, north to south from z = 17.
//   ~ water, d the swept stones along the bathhouse, s ground with snow on it, p stepping stone, m moss and gravel near the water,
//   0 1 2 3 a rock of the rim as high above the ground, a b the same with half a block on top, o a ledge lower down
const PLAN = {
  x: 41, z: 16, rows: [
    "...2b3b1..", // 16
    ".d23321b1.", // 17
    ".d1~~a1b1o", // 18
    ".d~~~~0bao", // 19
    ".d~~~~~0oo", // 20
    ".d~~~~~0o.", // 21
    ".d~~~~~0o.", // 22
    ".d~~~~~aoo", // 23
    ".dm~~~1bao", // 24
    ".dmm0aasso", // 25
    ".dpsspsso.", // 26
    ".dspsspso.", // 27
    ".psssso...", // 28
    ".ssooo...." // 29
  ]
};
const plan = (fn) => PLAN.rows.forEach((row, j) => [...row].forEach((c, i) => { if (!/[ .]/.test(c)) fn(c, PLAN.x + i, PLAN.z + j); }));
// Is this the last column before the void?
const around = (x, z) => [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => /[o. ]/.test(PLAN.rows[z + b - PLAN.z]?.[x + a - PLAN.x] ?? " ")));

function terrace(map, { column, clear }) {
  // The fir that a storm of chance had put in the middle of the garden, and the one on the path.
  for (const [a, b] of [[44, 15], [39, 28]]) map.fill([a - 3, 50, b - 3], [a + 3, 56, b + 3], (x, y, z) => (/^spruce_(leaves|log)$/.test(map.name(x, y, z) ?? "") ? null : undefined));
  plan((c, x, z) => {
    const warm = (state) => `${state}[warm=true]`;
    if (c === "~") { clear(x, z, G, G + 6); map.set(x, G - 1, z, null); return; }
    if (c === "o") { const y = G - 1 - Math.floor(chance(x, 0, z, 321) * 2); column(x, z, y, rock(x, y, z), { deep: 2 }); return; }
    if (/[\dab]/.test(c)) {
      const half = c === "a" || c === "b", high = half ? "ab".indexOf(c) : Number(c), y = G + high, beside = SIDES.some(([a, b]) => PLAN.rows[z + b - PLAN.z]?.[x + a - PLAN.x] === "~");
      column(x, z, y, beside && high < 2 ? warm(wet(x, y, z)) : rock(x, y, z), { deep: 4 });
      for (let h = G; h < y; h += 1) map.set(x, h, z, beside ? wet(x, h, z) : rock(x, h, z));
      if (half) map.set(x, y + 1, z, `${chance(x >> 1, 5, z >> 1, 324) < 0.5 ? "andesite" : "mossy_cobblestone"}_slab[type=bottom${beside ? ",warm=true" : ""}]`);
      return;
    }
    const state = c === "d" ? (chance(x, 2, z, 322) < 0.2 ? "gravel" : paved(x, G, z)) : c === "p" ? paved(x, G, z) : c === "m" ? (chance(x, 3, z, 323) < 0.5 ? "moss_block" : "gravel") : null;
    column(x, z, G, state ? warm(state) : "grass_block", { deep: 4 });
    if (!state && !around(x, z)) map.set(x, G - 1, z, "dirt"); // at the edge one sees the rock
  });
}

function pool(map) {
  const bed = patches({ gravel: 2, sand: 3, calcite: 1, andesite: 2, tuff: 1 }, 331);
  plan((c, x, z) => {
    if (c !== "~") return;
    map.set(x, G, z, "water[warm=true]");
    map.set(x, G - 1, z, bed(x, 0, z));
    if (!map.name(x, G - 2, z)) map.set(x, G - 2, z, rock(x, G - 2, z));
  });
  // The spring: it falls out of a cleft between the rocks.
  map.set(44, 50, 18, "water[level=8,warm=true]"); map.set(44, 51, 18, "water[level=8,warm=true]");
  map.set(44, 52, 18, "mossy_cobblestone_slab[type=bottom]"); map.set(43, 51, 18, "mossy_cobblestone[warm=true]"); map.set(45, 50, 18, "andesite[warm=true]"); map.set(45, 51, 18, "mossy_cobblestone_slab[warm=true]");
}

// ---- The bathhouse: dark posts, pale walls, open to the water ----
function bathhouse(map, { clear, top }) {
  for (let x = 36; x <= 42; x += 1) for (let z = 17; z <= 25; z += 1) { clear(x, z, x === 36 ? 53 : 50, 58); if (x > 36 && x < 42) { map.set(x, G, z, rock(x, G, z)); if (!map.name(x, G - 1, z)) map.set(x, G - 1, z, rock(x, G - 1, z)); top.set(`${x},${z}`, G); } }
  const plaster = patches({ smooth_sandstone: 3, calcite: 2, white_terracotta: 1 }, 341);
  const post = "stripped_dark_oak_log", beam = (axis) => `stripped_dark_oak_log[axis=${axis}]`;
  for (const x of [37, 40]) for (const z of [18, 24]) { map.set(x, 50, z, "polished_andesite"); map.fill([x, 51, z], [x, 53, z], post); }
  // Floor, veranda, back and sides.
  map.fill([38, 50, 19], [40, 50, 23], "birch_planks"); map.fill([41, 50, 18], [41, 50, 24], "spruce_slab[type=bottom]");
  map.fill([37, 50, 19], [37, 50, 23], "spruce_planks"); map.fill([37, 51, 19], [37, 51, 23], "spruce_planks"); map.fill([37, 52, 19], [37, 52, 23], plaster); map.fill([37, 53, 19], [37, 53, 23], beam("z")); map.fill([40, 53, 19], [40, 53, 23], beam("z"));
  for (const z of [18, 24]) { // a window of paper under the gable, above the snow
    map.fill([38, 50, z], [39, 51, z], "spruce_planks"); map.fill([38, 52, z], [39, 52, z], plaster); map.fill([38, 53, z], [39, 53, z], "white_stained_glass_pane");
    map.set(39, 54, z, beam("x"));
  }
  // The roof: half a block a step, its corners lifted; where the snow has slid off one sees the shingles.
  const bare = (x, z) => (chance(x >> 1, 7, z >> 1, 343) < 0.3 ? ",warm=true" : "");
  for (let z = 17; z <= 25; z += 1) {
    const end = z === 17 || z === 25;
    for (const [eave, low, high] of [[42, 41, 40], [36, 37, 38]]) {
      map.set(eave, end ? 54 : 53, z, `spruce_slab[type=${end ? "bottom" : "top"}${bare(eave, z)}]`);
      map.set(low, 54, z, `dark_oak_slab[type=${end ? "top" : "bottom"}${bare(low, z)}]`);
      map.set(high, 54, z, end ? "dark_oak_slab[type=top]" : `dark_oak_planks${bare(high, z) ? "[warm=true]" : ""}`);
      if (end) map.set(high, 55, z, "dark_oak_slab[type=bottom]");
    }
    map.set(39, 55, z, "dark_oak_log[axis=z]");
  }
  for (const z of [16, 26]) map.set(39, 55, z, "dark_oak_stairs[facing=" + (z === 16 ? "south" : "north") + ",half=top]");
  // Inside.
  map.set(39, 54, 21, "lantern[hanging=true]");
  map.fill([38, 51, 20], [38, 51, 22], "spruce_stairs[facing=west]");
  map.fill([38, 52, 20], [38, 52, 22], "onsen_shelf[facing=east]");
  map.set(38, 51, 23, "barrel[facing=up]"); map.set(38, 52, 23, "onsen_towels[facing=east]"); map.set(39, 51, 23, "onsen_buckets[facing=north]");
  map.set(38, 51, 19, "barrel[facing=east]"); map.set(38, 52, 19, "potted_bamboo"); map.set(39, 51, 19, "water_cauldron[level=3]");
  map.set(42, 50, 22, "onsen_geta[facing=east]"); map.set(42, 50, 20, "onsen_geta_red[facing=east]");
  map.set(42, 52, 18, "lantern[hanging=true]"); map.set(42, 52, 24, "lantern[hanging=true]");
}

// ---- The gate over the steps, with the curtain of a bathhouse ----
function gate(map) {
  const beam = "stripped_dark_oak_log[axis=z]";
  for (const z of [28, 31]) { map.fill([35, 55, z], [35, 58, z], null); map.set(35, 54, z, "polished_andesite"); map.set(35, 55, z, "stone_brick_wall"); map.fill([35, 56, z], [35, 57, z], "dark_oak_log"); }
  map.fill([35, 58, 27], [35, 58, 32], beam);
  map.set(35, 57, 29, "onsen_noren_left[facing=west]"); map.set(35, 57, 30, "onsen_noren_right[facing=west]");
  for (let z = 26; z <= 33; z += 1) {
    const end = z === 26 || z === 33;
    map.set(35, 59, z, "dark_oak_planks"); map.set(35, 60, z, "spruce_slab[type=bottom]");
    for (const x of [34, 36]) map.set(x, 59, z, `dark_oak_slab[type=${end ? "top" : "bottom"}]`);
  }
  map.set(35, 58, 26, "dark_oak_stairs[facing=south,half=top]"); map.set(35, 58, 33, "dark_oak_stairs[facing=north,half=top]");
}

// ---- The old pine that leans over the water, and the ropes that carry its branches in winter ----
function pine(map) {
  for (const [x, y, z] of [[47, 51, 18], [47, 52, 18], [46, 52, 18], [46, 53, 18], [46, 54, 18], [45, 54, 18], [45, 54, 19], [46, 55, 18]]) map.set(x, y, z, "spruce_wood");
  map.set(48, 52, 18, "spruce_fence"); map.set(44, 54, 19, "spruce_fence"); map.set(46, 56, 18, "spruce_fence");
  // Clipped into clouds: a flat tray of needles with a smaller one on it.
  const pad = (cx, y, cz, r, salt) => { for (const [h, w] of [[0, r], [1, r * 0.55]]) for (let x = cx - 3; x <= cx + 3; x += 1) for (let z = cz - 3; z <= cz + 3; z += 1) if (Math.hypot(x - cx, (z - cz) * 1.15) + (chance(x, y, z, salt) - 0.5) * 0.7 <= w && !map.name(x, y + h, z)) map.set(x, y + h, z, "spruce_leaves[persistent=true]"); };
  pad(44, 55, 20, 1.9, 351);
  pad(49, 53, 18, 1.4, 353);
  pad(46, 57, 18, 2, 354);
  map.fill([46, 59, 18], [46, 60, 18], "stripped_bamboo_block"); map.set(46, 61, 18, "onsen_ropes");
}

// ---- Lanterns, fence, bamboo, the umbrella ----
function things(map, { top }) {
  const floor = (x, z) => { let y = 58; while (y > 40 && (!map.name(x, y, z) || /leaves|grass$|snow/.test(map.name(x, y, z)))) y -= 1; return y; };
  const toro = (x, z, tall = 1) => { const y = floor(x, z); map.fill([x, y + 1, z], [x, y + tall, z], "andesite_wall"); map.set(x, y + tall + 1, z, "toro_head"); };
  for (const [x, z, tall] of [[19, 14], [16, 26], [21, 28], [24, 32], [28, 32], [31, 31], [34, 28], [34, 31], [38, 31], [38, 27], [43, 29]]) toro(x, z, tall);
  map.set(47, G + 2, 24, "toro_low");
  // A low bamboo fence where the garden ends.
  plan((c, x, z) => { if (/[sp]/.test(c) && z > 24 && x > 42 && around(x, z) && !map.name(x, G + 1, z)) { map.set(x, G, z, wall(x, G, z)); map.set(x, G + 1, z, "bamboo_fence"); } });
  map.set(46, 50, 27, "spruce_stairs[facing=west]"); map.set(46, 50, 26, "spruce_stairs[facing=west]");
  map.fill([45, 50, 27], [45, 52, 27], "bamboo_fence"); map.set(45, 53, 27, "onsen_umbrella");
  // Bamboo between the bathhouse and the steps.
  for (const [x, z, tall] of [[37, 26, 6], [38, 26, 5], [36, 26, 5], [37, 27, 7], [39, 26, 4], [36, 27, 6]]) {
    const y = floor(x, z);
    if (y > 54) continue;
    for (let k = 1; k <= tall; k += 1) if (!map.name(x, y + k, z)) map.set(x, y + k, z, `bamboo[age=1,leaves=${k === tall || k === tall - 1 ? "large" : k === tall - 2 ? "small" : "none"}]`);
  }
  // Petals of the cherry on the stones that are swept.
  for (const [x, y, z, n, f] of [[22, 55, 30, 2, "north"], [24, 55, 31, 3, "east"], [27, 56, 30, 4, "south"], [28, 56, 31, 1, "west"], [30, 56, 30, 3, "north"], [32, 55, 29, 2, "east"], [33, 55, 30, 4, "west"], [34, 55, 29, 1, "south"]]) if (/stone|andesite/.test(map.name(x, y - 1, z) ?? "") && !map.name(x, y, z)) map.set(x, y, z, `pink_petals[flower_amount=${n},facing=${f}]`);
  map.set(44, 50, 26, "onsen_bucket[facing=east]"); // beside the way down to the water, not in it
  const [x, y, z] = ONSEN.shishi;
  map.dynamic("shishi", [x, y, z], { up: "onsen_shishi_up[facing=east]", down: "onsen_shishi_down[facing=east]" });
}

// ---- Small things of wood, cloth and stone ----
function models(map) {
  const box = (from, to, texture, more = {}) => { const { rotation, ...face } = more; return { from, to, ...(rotation ? { rotation } : {}), faces: Object.fromEntries(["down", "up", "north", "south", "west", "east"].map((side) => [side, { texture, ...face }])) }; };
  // A stone lantern: a plate, the room of the light between four posts, a wide roof with lifted corners, a knob, snow.
  const corners = (a, b, y0, y1, t) => [[a, a], [a, b - t], [b - t, a], [b - t, b - t]].map(([x, z]) => [[x, y0, z], [x + t, y1, z + t]]);
  const head = [
    box([3, 0, 3], [13, 2, 13], "#stone"), box([4.5, 2, 4.5], [11.5, 8, 11.5], "#light"), ...corners(3.6, 12.4, 2, 8, 2).map(([a, b]) => box(a, b, "#stone")),
    box([1, 8, 1], [15, 9.6, 15], "#roof"), ...corners(0, 16, 8.8, 10.6, 3).map(([a, b]) => box(a, b, "#roof")), box([3, 9.6, 3], [13, 11.2, 13], "#roof"), box([5.5, 11.2, 5.5], [10.5, 12.6, 10.5], "#roof"), box([6.8, 12.6, 6.8], [9.2, 15, 9.2], "#stone"),
    box([1.6, 9.6, 1.6], [12, 10.3, 14.4], "#snow"), box([3.4, 11.2, 3.4], [12.6, 11.9, 11], "#snow")
  ];
  const stone = { stone: "block/andesite", roof: "block/polished_andesite", light: "block/ochre_froglight_side", snow: "block/snow" };
  map.define("toro_head", { textures: stone, elements: head });
  // The one that looks at the snow: low, on bowed legs, its roof wider than itself.
  map.define("toro_low", { textures: stone, elements: [
    ...corners(1.5, 14.5, 0, 3, 2.5).map(([a, b]) => box(a, b, "#stone")), ...corners(2.8, 13.2, 3, 4.5, 2.5).map(([a, b]) => box(a, b, "#stone")), box([3, 4.5, 3], [13, 6, 13], "#stone"),
    box([4.5, 6, 4.5], [11.5, 11, 11.5], "#light"), ...corners(3.8, 12.2, 6, 11, 1.6).map(([a, b]) => box(a, b, "#stone")),
    box([-2, 11, -2], [18, 12.4, 18], "#roof"), ...corners(-3, 19, 11.6, 13.2, 3).map(([a, b]) => box(a, b, "#roof")), box([1, 12.4, 1], [15, 14, 15], "#roof"), box([4.5, 14, 4.5], [11.5, 15.4, 11.5], "#roof"), box([6.6, 15.4, 6.6], [9.4, 18, 9.4], "#stone"),
    box([-1.4, 12.4, -1.4], [17.4, 13.3, 17.4], "#snow"), box([1.4, 14, 1.4], [14.6, 14.8, 14.6], "#snow")
  ] });
  // The curtain with the sign of every bathhouse, one letter over both halves.
  const letter = [
    ".......#....",
    ".#.....#....",
    ".#..######..",
    ".#.#...#..#.",
    ".##....#..#.",
    ".##....#..#.",
    ".#.....#..#.",
    ".#.....###..",
    "......#.....",
    "....##......"
  ];
  for (const [name, from] of [["left", 0], ["right", 6]]) {
    const marks = letter.flatMap((row, j) => [...row.slice(from, from + 6).matchAll(/#+/g)].map(({ 0: run, index }) => { const x = (name === "left" ? 6.4 : 0) + index * 1.6, y = 14.6 - j * 1.1; return box([x, y - 1.1, 7.3], [x + run.length * 1.6, y, 8.7], "#mark"); }));
    map.define(`onsen_noren_${name}`, { textures: { cloth: "block/blue_wool", mark: "block/white_wool", rod: "block/stripped_spruce_log" }, elements: [box([name === "left" ? 1 : 0.3, 3, 7.5], [name === "left" ? 15.7 : 15, 15, 8.5], "#cloth"), box([0, 15, 7.2], [16, 16, 8.8], "#rod"), ...marks] });
  }
  // Towels, folded and rolled; pails; sandals at the step.
  const cloth = { white: "block/white_wool", blue: "block/light_blue_wool", wood: "block/spruce_planks", back: "block/stripped_spruce_log" };
  map.define("onsen_towels", { textures: cloth, elements: [box([2, 0, 3], [14, 2.2, 13], "#white"), box([2.4, 2.2, 3.4], [13.6, 4.2, 12.6], "#blue"), box([2.2, 4.2, 3.2], [13.4, 6.4, 12.4], "#white")] });
  map.define("onsen_shelf", { textures: cloth, elements: [box([0, 2, 0], [16, 16, 1.5], "#back"), box([0, 2, 1.5], [16, 3.5, 8], "#wood"), box([0, 14.5, 1.5], [16, 16, 8], "#wood"), box([0, 3.5, 1.5], [1, 14.5, 8], "#wood"), box([15, 3.5, 1.5], [16, 14.5, 8], "#wood"), box([1, 8.5, 1.5], [15, 9.5, 7.5], "#wood"),
    box([1.6, 3.5, 2], [5.4, 7, 7.4], "#white"), box([6, 3.5, 2], [9.8, 7, 7.4], "#blue"), box([10.4, 3.5, 2], [14.2, 7, 7.4], "#white"), box([2, 9.5, 2], [8, 11, 7], "#blue"), box([2.2, 11, 2.2], [7.8, 12.4, 6.8], "#white"), box([10, 9.5, 2.4], [13.6, 13, 6.2], "#white")] });
  const pail = (x, y, z, r = 3.4, h = 4.6) => [box([x - r, y, z - r], [x + r, y + 0.8, z + r], "#wood"), box([x - r, y + 0.8, z - r], [x + r, y + h, z - r + 1], "#wood"), box([x - r, y + 0.8, z + r - 1], [x + r, y + h, z + r], "#wood"), box([x - r, y + 0.8, z - r + 1], [x - r + 1, y + h, z + r - 1], "#wood"), box([x + r - 1, y + 0.8, z - r + 1], [x + r, y + h, z + r - 1], "#wood"),
    box([x - r - 0.15, y + 1.6, z - r - 0.15], [x + r + 0.15, y + 2.3, z + r + 0.15], "#hoop")];
  const pails = { wood: "block/stripped_birch_log", hoop: "block/cut_copper", water: "block/light_blue_concrete", white: "block/white_wool" };
  map.define("onsen_buckets", { textures: pails, elements: [...pail(4, 0, 5), ...pail(12, 0, 5), ...pail(8, 0, 12), ...pail(8, 4.6, 7)] });
  map.define("onsen_bucket", { textures: pails, elements: [...pail(8, 0, 8, 3.6, 5), box([5.4, 0.8, 5.4], [10.6, 4, 10.6], "#water"), box([6, 4.4, 4], [10, 5.4, 12.6], "#white")] });
  for (const [name, strap] of [["onsen_geta", "black_wool"], ["onsen_geta_red", "red_wool"]]) map.define(name, { textures: { wood: "block/stripped_oak_log", strap: `block/${strap}` }, elements: [3, 9].flatMap((x) => [box([x, 1.4, 4], [x + 4, 2.4, 12.5], "#wood"), box([x, 0, 5.6], [x + 4, 1.4, 6.6], "#wood"), box([x, 0, 9.6], [x + 4, 1.4, 10.6], "#wood"), box([x + 0.4, 2.4, 6.4], [x + 1.2, 3.3, 10], "#strap"), box([x + 2.8, 2.4, 6.4], [x + 3.6, 3.3, 10], "#strap"), box([x + 1.2, 2.6, 9.4], [x + 2.8, 3.4, 10.2], "#strap")]) });
  // Ropes of straw from the top of a pole to the branches.
  const ropes = [];
  for (let i = 0; i < 14; i += 1) ropes.push(box([7.75, -92, 7.75], [8.25, 1, 8.25], "#rope", { rotation: [{ axis: "x", angle: 33 + (i % 2) * 5, origin: [8, 0, 8] }, { axis: "y", angle: (i * 360) / 14, origin: [8, 0, 8] }] }));
  map.define("onsen_ropes", { textures: { rope: "block/stripped_birch_log", knot: "block/hay_block_side" }, elements: [box([6, -2, 6], [10, 3, 10], "#knot"), box([7, 3, 7], [9, 6, 9], "#rope"), ...ropes] });
  // An umbrella of red paper, snow on it.
  const round = (r, y0, y1, texture) => [box([8 - r, y0, 8 - r * 0.42], [8 + r, y1, 8 + r * 0.42], texture), box([8 - r * 0.42, y0, 8 - r], [8 + r * 0.42, y1, 8 + r], texture), box([8 - r * 0.76, y0 + 0.02, 8 - r * 0.76], [8 + r * 0.76, y1 - 0.02, 8 + r * 0.76], texture)];
  map.define("onsen_umbrella", { textures: { paper: "block/red_wool", band: "block/white_wool", wood: "block/stripped_spruce_log", snow: "block/snow" }, elements: [
    box([7, -8, 7], [9, 9, 9], "#wood"), ...round(22, -2, -0.6, "#paper"), ...round(17, -0.6, 1, "#band"), ...round(14, 1, 2.6, "#paper"), ...round(8, 2.6, 4.4, "#paper"), ...round(3, 4.4, 6, "#paper"),
    box([0, 2.5, -6], [14, 3.1, 12], "#snow"), box([4, 4.3, 2], [13, 5, 11], "#snow"), box([-12, -0.7, 2], [-4, 0.1, 16], "#snow"), box([12, 0.9, 4], [20, 1.6, 14], "#snow")
  ] });
  // The bamboo that fills with water, tips over and knocks on a stone; the basin below it.
  const shishi = (angle) => ({
    textures: { tube: "block/bamboo_block", end: "block/bamboo_block_top", wood: "block/stripped_bamboo_block", stone: "block/andesite", moss: "block/moss_block", water: "block/packed_ice" },
    elements: [
      box([2, 0, 1], [14, 5, 3], "#stone"), box([2, 0, 13], [14, 5, 15], "#stone"), box([1, 0, 3], [3, 5, 13], "#stone"), box([13, 0, 3], [15, 5, 13], "#moss"), box([3, 0, 3], [13, 3.6, 13], "#water"),
      box([4.6, 4, 7], [5.6, 12, 8.4], "#wood"), box([10.4, 4, 7], [11.4, 12, 8.4], "#wood"), box([5.6, 9.4, 7.2], [10.4, 10.2, 8.2], "#wood"),
      box([6.8, 8.6, -3], [9.2, 11, 15], "#tube", { rotation: { axis: "x", angle, origin: [8, 9.8, 7.7] } }), box([6.6, 8.4, 14.6], [9.4, 11.2, 15.2], "#end", { rotation: { axis: "x", angle, origin: [8, 9.8, 7.7] } })
    ]
  });
  map.define("onsen_shishi_up", shishi(-22)); map.define("onsen_shishi_down", shishi(24));
}
