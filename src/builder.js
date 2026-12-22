// Turns a plan (src/plan.js) into blocks for the plot of the builder, by the rules good builders follow: a stone base
// mixed of several blocks, a frame of posts and beams in a wood that stands out from the walls, walls set back behind the
// frame, windows in a rhythm, roofs of stairs that overhang the walls with a soffit under the eaves, corners turned up on
// the roofs of Japan, light under every roof and in every room, gardens, water and paths around. The model says what
// stands there; everything here is decided by rules and by a seed that comes from the plan, so a plan is always the same build.
//
//   build(plan) -> [[x, y, z, state], ...] in the plot's own coordinates: x 0..W-1 to the east, z 0..D-1 to the south
//   (the visitors stand south of it), y 0 is the first layer of air over the floor; y -1 is the floor, lower is dug out
//   for water. null is air. In the order the blocks should appear.
//   build(plan, { rooms: [] }) also lists the rooms it made: { x0, z0, x1, z1, y, kind } (y: the layer of its floor), for
//   work/check-worker.mjs, which asserts that each has a floor and a way up.
//   STATES: every state build() can return, for map.need() (work/map/93-builds.mjs).
import { BUILDINGS } from "./plan.js";
import { BUILDS } from "./places.js";

export const SIZE = { w: BUILDS.size[0], d: BUILDS.size[2], h: BUILDS.size[1] };
const W = SIZE.w, D = SIZE.d, TOP = SIZE.h - 1, MID = Math.floor(W / 2);
const LEAST = Math.round(16 * W / 22); // the size a sculpture alone on the plot is made up to
// The rules were first set out on a plot of 22 by 22: the places they name grow with the plot.
const X = (n) => Math.round((n * (W - 1)) / 21), Z = (n) => Math.round((n * (D - 1)) / 21);
let rooms = null; // where build() lists the rooms it makes, when asked to
const noteRoom = (kind, x0, z0, x1, z1, y) => rooms?.push({ kind, x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), y });

// ---------- The materials of every style ----------

const WOODS = ["oak", "spruce", "dark_oak", "birch", "cherry", "mangrove", "crimson", "warped", "bamboo", "acacia", "jungle"];
const planks = (wood) => (wood === "bamboo" ? "bamboo_planks" : `${wood}_planks`);
// Stairs and slabs and the full block they are cut from.
const CUT = {
  deepslate_tile: "deepslate_tiles", stone_brick: "stone_bricks", mossy_stone_brick: "mossy_stone_bricks", cobblestone: "cobblestone", nether_brick: "nether_bricks",
  red_nether_brick: "red_nether_bricks", blackstone: "blackstone", polished_blackstone_brick: "polished_blackstone_bricks", quartz: "quartz_block", smooth_quartz: "smooth_quartz",
  prismarine: "prismarine", dark_prismarine: "dark_prismarine", prismarine_brick: "prismarine_bricks", sandstone: "sandstone", smooth_sandstone: "smooth_sandstone",
  cut_copper: "cut_copper", oxidized_cut_copper: "oxidized_cut_copper", mud_brick: "mud_bricks", brick: "bricks", polished_deepslate: "polished_deepslate",
  deepslate_brick: "deepslate_bricks", andesite: "andesite", polished_andesite: "polished_andesite", mossy_cobblestone: "mossy_cobblestone", red_sandstone: "red_sandstone", end_stone_brick: "end_stone_bricks",
  stone: "stone", polished_blackstone: "polished_blackstone", purpur: "purpur_block",
  ...Object.fromEntries(WOODS.map((wood) => [wood, planks(wood)]))
};
const stairs = (m) => `${m}_stairs`, slab = (m) => `${m}_slab`, full = (m) => CUT[m];
// The wall (a post of stone) that goes with a material, and the slab of a full block.
const WALL = { stone_brick: "stone_brick_wall", cobblestone: "cobblestone_wall", mossy_cobblestone: "mossy_cobblestone_wall", mossy_stone_brick: "mossy_stone_brick_wall", polished_blackstone_brick: "polished_blackstone_brick_wall", quartz: "diorite_wall", smooth_sandstone: "sandstone_wall", deepslate_brick: "deepslate_brick_wall", prismarine_brick: "prismarine_wall", polished_andesite: "andesite_wall" };
const wallOf = (m) => WALL[m] ?? "stone_brick_wall";
const SLAB = { polished_andesite: "polished_andesite_slab", cobblestone: "cobblestone_slab", mossy_cobblestone: "mossy_cobblestone_slab", polished_blackstone: "polished_blackstone_slab", smooth_stone: "smooth_stone_slab", cut_sandstone: "cut_sandstone_slab", mossy_stone_bricks: "mossy_stone_brick_slab", cobbled_deepslate: "cobbled_deepslate_slab", prismarine: "prismarine_slab" };
const slabOf = (block) => SLAB[block] ?? null;

// mix: { block: weight }. roof, eave, base: what stairs are cut from. wood: doors, fences, trapdoors.
const STYLE = {
  japanese: {
    ground: { grass_block: 7, moss_block: 2, podzol: 1 }, path: { gravel: 5, andesite: 1 }, stones: "polished_andesite", base: { stone_bricks: 5, cobblestone: 2, andesite: 2, mossy_stone_bricks: 2, cracked_stone_bricks: 1 }, baseCut: "stone_brick",
    wall: { white_concrete: 1 }, lower: "spruce_planks", post: "dark_oak_log", beam: "stripped_dark_oak_log", floor: "spruce_planks", roof: "deepslate_tile", eave: "dark_oak", ridge: "polished_blackstone_brick",
    window: "shoji", wood: "dark_oak", frame: true, raised: true, overhang: 2, turned: true, hang: "chochin_white", lamp: "wa_toro", inside: "wa", tree: "pine", leaves: "azalea_leaves", flowers: ["pink_petals", "fern", "short_grass", "azalea"], roofs: "irimoya"
  },
  sakura: {
    ground: { grass_block: 6, moss_block: 2 }, path: { gravel: 4, packed_mud: 1 }, stones: "polished_andesite", base: { stone_bricks: 5, andesite: 2, mossy_stone_bricks: 2, cobblestone: 1 }, baseCut: "stone_brick",
    wall: { white_concrete: 1 }, lower: "cherry_planks", post: "cherry_log", beam: "stripped_cherry_log", floor: "cherry_planks", roof: "dark_oak", eave: "cherry", ridge: "deepslate_tile",
    window: "shoji", wood: "cherry", frame: true, raised: true, overhang: 2, turned: true, hang: "chochin_red", lamp: "wa_toro", inside: "wa", tree: "sakura", leaves: "cherry_leaves", flowers: ["pink_petals", "pink_petals", "short_grass", "fern"], roofs: "irimoya"
  },
  castle: {
    ground: { grass_block: 6, coarse_dirt: 1, moss_block: 1 }, path: { cobblestone: 3, gravel: 2, andesite: 1 }, stones: "cobblestone", base: { cobblestone: 3, mossy_cobblestone: 2, andesite: 1, stone: 1 }, baseCut: "cobblestone",
    wall: { stone_bricks: 6, cracked_stone_bricks: 2, mossy_stone_bricks: 2, andesite: 1, cobblestone: 1 }, post: "polished_andesite", beam: "spruce_log", floor: "spruce_planks", roof: "deepslate_tile", eave: "spruce", ridge: "deepslate_tile",
    window: "glass_pane", wood: "spruce", band: "stone_brick", hang: "lantern", lamp: "post", inside: "hall", tree: "oak", leaves: "oak_leaves", flowers: ["short_grass", "poppy", "dandelion", "fern"], roofs: "battlement", round: true
  },
  medieval: {
    ground: { grass_block: 8, coarse_dirt: 1, podzol: 1 }, path: { dirt_path: 4, gravel: 2, coarse_dirt: 1 }, stones: "cobblestone", base: { cobblestone: 4, mossy_cobblestone: 2, stone: 1, andesite: 1 }, baseCut: "cobblestone",
    wall: { white_terracotta: 1 }, lower: "cobblestone", post: "spruce_log", beam: "stripped_spruce_log", floor: "oak_planks", roof: "dark_oak", eave: "spruce", ridge: "dark_oak",
    window: "glass_pane", wood: "spruce", frame: true, shutters: true, boxes: true, chimney: true, hang: "lantern", lamp: "post", inside: "home", tree: "oak", leaves: "oak_leaves", flowers: ["short_grass", "poppy", "dandelion", "oxeye_daisy", "cornflower"], roofs: "gable", round: true
  },
  rustic: {
    ground: { grass_block: 7, podzol: 2, coarse_dirt: 1 }, path: { dirt_path: 3, coarse_dirt: 1, gravel: 1 }, stones: "mossy_cobblestone", base: { cobblestone: 3, mossy_cobblestone: 3, andesite: 1 }, baseCut: "mossy_cobblestone",
    wall: { spruce_planks: 1 }, lower: "stripped_spruce_log", post: "spruce_log", beam: "stripped_spruce_log", floor: "spruce_planks", roof: "spruce", eave: "dark_oak", ridge: "dark_oak",
    window: "glass_pane", wood: "spruce", frame: true, shutters: true, boxes: true, chimney: true, hang: "lantern", lamp: "post", inside: "home", tree: "spruce", leaves: "spruce_leaves", flowers: ["fern", "short_grass", "sweet_berry_bush", "large_fern"], roofs: "gable"
  },
  nether: {
    ground: { netherrack: 5, crimson_nylium: 3, soul_soil: 1, blackstone: 1 }, path: { blackstone: 3, polished_blackstone_bricks: 2, basalt: 1 }, stones: "polished_blackstone", base: { blackstone: 3, polished_blackstone_bricks: 3, cracked_polished_blackstone_bricks: 1, gilded_blackstone: 1 }, baseCut: "polished_blackstone_brick",
    wall: { nether_bricks: 4, red_nether_bricks: 1, cracked_nether_bricks: 1 }, post: "crimson_stem", beam: "stripped_crimson_stem", floor: "crimson_planks", roof: "red_nether_brick", eave: "nether_brick", ridge: "nether_brick",
    window: "iron_bars", wood: "crimson", band: "polished_blackstone_brick", hang: "soul_lantern", lamp: "shroom", inside: "nether", tree: "crimson", leaves: "nether_wart_block", flowers: ["crimson_roots", "crimson_fungus", "nether_sprouts", "crimson_roots"], roofs: "hip", round: true
  },
  ice: {
    ground: { snow_block: 6, packed_ice: 1, powder_snow: 0 }, path: { packed_ice: 3, snow_block: 1 }, stones: "packed_ice", base: { quartz_bricks: 4, smooth_quartz: 1 }, baseCut: "quartz",
    wall: { packed_ice: 7, blue_ice: 1 }, post: "quartz_pillar", beam: "quartz_pillar", floor: "spruce_planks", roof: "quartz", eave: "quartz", ridge: "prismarine_brick",
    window: "light_blue_stained_glass_pane", wood: "spruce", band: "quartz", hang: "soul_lantern", lamp: "sea", inside: "home", tree: "spruce", leaves: "spruce_leaves", flowers: ["snow", "snow", "short_grass", "snow"], roofs: "cone", round: true
  },
  modern: {
    ground: { grass_block: 1 }, path: { smooth_stone: 2, polished_andesite: 1 }, stones: "smooth_stone", base: { smooth_stone: 1 }, baseCut: "polished_andesite",
    wall: { white_concrete: 1 }, post: "white_concrete", beam: "light_gray_concrete", floor: "birch_planks", roof: "smooth_quartz", eave: "smooth_quartz", ridge: "smooth_quartz",
    window: "glass", wood: "birch", hang: "end_rod", lamp: "flush", inside: "modern", tree: "birch", leaves: "birch_leaves", flowers: ["short_grass", "short_grass", "allium", "azure_bluet"], roofs: "flat", modern: true
  },
  desert: {
    ground: { sand: 6, sandstone: 1, suspicious_sand: 0 }, path: { smooth_sandstone: 2, cut_sandstone: 1 }, stones: "cut_sandstone", base: { cut_sandstone: 3, smooth_sandstone: 2, sandstone: 1 }, baseCut: "smooth_sandstone",
    wall: { smooth_sandstone: 5, sandstone: 1 }, post: "cut_sandstone", beam: "chiseled_sandstone", floor: "acacia_planks", roof: "smooth_sandstone", eave: "sandstone", ridge: "cut_copper",
    window: "orange_stained_glass_pane", wood: "acacia", band: "sandstone", hang: "lantern", lamp: "post", inside: "home", tree: "palm", leaves: "jungle_leaves", flowers: ["dead_bush", "short_grass", "cactus", "dead_bush"], roofs: "flat", round: true
  },
  fantasy: {
    ground: { grass_block: 6, moss_block: 3 }, path: { moss_block: 1, mossy_cobblestone: 2, gravel: 1 }, stones: "mossy_stone_bricks", base: { mossy_stone_bricks: 4, stone_bricks: 2, mossy_cobblestone: 1 }, baseCut: "mossy_stone_brick",
    wall: { calcite: 3, white_concrete: 1 }, lower: "birch_planks", post: "birch_log", beam: "stripped_birch_log", floor: "birch_planks", roof: "oxidized_cut_copper", eave: "birch", ridge: "dark_prismarine",
    window: "glass_pane", wood: "birch", frame: true, boxes: true, hang: "lantern", lamp: "post", inside: "library", tree: "oak", leaves: "flowering_azalea_leaves", flowers: ["allium", "lily_of_the_valley", "azure_bluet", "short_grass", "pink_petals"], roofs: "cone", round: true
  },
  dark: {
    ground: { podzol: 2, grass_block: 3, moss_block: 1, coarse_dirt: 1 }, path: { deepslate_tiles: 2, cobbled_deepslate: 2, gravel: 1 }, stones: "cobbled_deepslate", base: { cobbled_deepslate: 3, deepslate_bricks: 2, cracked_deepslate_bricks: 1 }, baseCut: "deepslate_brick",
    wall: { deepslate_bricks: 4, cracked_deepslate_bricks: 1, deepslate_tiles: 1 }, post: "dark_oak_log", beam: "stripped_dark_oak_log", floor: "dark_oak_planks", roof: "deepslate_tile", eave: "polished_blackstone_brick", ridge: "blackstone",
    window: "purple_stained_glass_pane", wood: "dark_oak", band: "polished_deepslate", hang: "lantern", lamp: "post", inside: "library", tree: "dark_oak", leaves: "dark_oak_leaves", flowers: ["fern", "large_fern", "lily_of_the_valley", "short_grass"], roofs: "gable", round: true
  },
  ocean: {
    ground: { sand: 5, gravel: 1, clay: 1 }, path: { prismarine_bricks: 2, dark_prismarine: 1 }, stones: "prismarine", base: { prismarine_bricks: 3, prismarine: 2, dark_prismarine: 1 }, baseCut: "prismarine_brick",
    wall: { prismarine_bricks: 3, prismarine: 1 }, post: "dark_prismarine", beam: "dark_prismarine", floor: "birch_planks", roof: "dark_prismarine", eave: "prismarine_brick", ridge: "prismarine",
    window: "glass_pane", wood: "birch", band: "prismarine_brick", hang: "sea", lamp: "sea", inside: "home", tree: "palm", leaves: "jungle_leaves", flowers: ["seagrass", "sea_pickle", "short_grass", "dead_bush"], roofs: "dome", round: true
  }
};
const GROUND = {
  grass: { grass_block: 7, moss_block: 1, podzol: 1 }, moss: { moss_block: 5, grass_block: 2, mossy_cobblestone: 1 }, stone: { stone_bricks: 4, polished_andesite: 2, andesite: 1, cracked_stone_bricks: 1 },
  sand: { sand: 6, sandstone: 1 }, snow: { snow_block: 6, packed_ice: 1 }, water: null, rock: null, nether: { netherrack: 5, crimson_nylium: 3, soul_soil: 1 }
};
// What a style puts into a room by default.
const ROOM = { japanese: "tea", sakura: "tea", castle: "hall", medieval: "home", rustic: "home", nether: "hall", ice: "home", modern: "home", desert: "home", fantasy: "library", dark: "library", ocean: "home" };

// ---------- A seeded chance, the same for a place every time ----------

function chance(x, y = 0, z = 0, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647 + salt * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const hash = (text) => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const blend = (mix, salt) => {
  const list = Object.entries(mix).filter(([, w]) => w > 0), sum = list.reduce((s, [, w]) => s + w, 0);
  return (x, y, z) => { let r = chance(x, y, z, salt) * sum; for (const [state, w] of list) { r -= w; if (r < 0) return state; } return list[0][0]; };
};

const SIDES = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] };
const BACK = { north: "south", south: "north", west: "east", east: "west" };
const LEFT = { south: "east", east: "north", north: "west", west: "south" }; // to the left of one who looks that way

// ---------- The grid ----------

class Grid {
  constructor(seed) { this.cells = new Map(); this.seed = seed; this.order = 0; }
  key(x, y, z) { return `${x},${y},${z}`; }
  inside(x, y, z) { return x >= 0 && x < W && z >= 0 && z < D && y >= -4 && y <= TOP; }
  set(x, y, z, state) { if (this.inside(x, y, z)) this.cells.set(this.key(x, y, z), { state, order: this.order++ }); }
  get(x, y, z) { return this.cells.get(this.key(x, y, z))?.state; }
  has(x, y, z) { return Boolean(this.get(x, y, z)); }
  empty(x, y, z) { return !this.get(x, y, z); }
  put(x, y, z, state) { if (this.empty(x, y, z)) this.set(x, y, z, state); } // only into air
  fill(x0, y0, z0, x1, y1, z1, state) {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x += 1) for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y += 1) for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z += 1) {
      const value = typeof state === "function" ? state(x, y, z) : state;
      if (value !== undefined) this.set(x, y, z, value);
    }
  }
  chance(x, y, z, salt = 0) { return chance(x, y, z, salt + this.seed); }
  mix(mix, salt = 0) { return blend(mix, this.seed + salt); }
}

// ---------- Roofs: a height for every column, then stairs that follow it ----------

// Distance of every cell of a mask to the nearest cell outside it, counting diagonals as one step.
function distances(mask, x0, z0, w, d, axis = null) {
  const at = new Map(), inside = (x, z) => x >= x0 && x < x0 + w && z >= z0 && z < z0 + d && mask(x, z);
  for (let x = x0; x < x0 + w; x += 1) for (let z = z0; z < z0 + d; z += 1) {
    if (!inside(x, z)) continue;
    let n = 0;
    for (; n < 30; n += 1) {
      const ring = axis === "z" ? [[0, n + 1], [0, -n - 1]] : axis === "x" ? [[n + 1, 0], [-n - 1, 0]] : null;
      const out = ring ? ring.some(([a, b]) => !inside(x + a, z + b)) : (() => { for (let a = -n - 1; a <= n + 1; a += 1) for (let b = -n - 1; b <= n + 1; b += 1) if (Math.max(Math.abs(a), Math.abs(b)) === n + 1 && !inside(x + a, z + b)) return true; return false; })();
      if (out) break;
    }
    at.set(`${x},${z}`, n);
  }
  return at;
}

const OUTER = { ne: ["north", "outer_right"], nw: ["west", "outer_right"], se: ["east", "outer_right"], sw: ["south", "outer_right"] };
const INNER = { sw: ["north", "inner_right"], se: ["west", "inner_right"], nw: ["east", "inner_right"], ne: ["south", "inner_right"] }; // by the quarter that stays low

/**
 * Lays a roof over the columns of heights: Map "x,z" -> height of its stair. material: what the stairs are cut from;
 * fill(x, y, z) what goes under them down to `floor` (undefined: nothing); cap: the material of the ridge.
 */
function roofOver(g, heights, material, { floor, fill, cap = material, soffit, soffitBelow = 1 } = {}) {
  const h = (x, z) => heights.get(`${x},${z}`) ?? -99, eave = Math.min(...heights.values());
  for (const [key, y] of heights) {
    const [x, z] = key.split(",").map(Number);
    if (y > TOP) continue;
    const up = Object.entries(SIDES).filter(([, [a, b]]) => h(x + a, z + b) > y).map(([side]) => side);
    const level = Object.entries(SIDES).filter(([, [a, b]]) => h(x + a, z + b) === y).map(([side]) => side);
    let state;
    if (up.length === 1) state = `${stairs(material)}[facing=${up[0]}]`;
    else if (up.length === 2 && !(up.includes("north") && up.includes("south")) && !(up.includes("east") && up.includes("west"))) {
      const low = `${up.includes("north") ? "s" : "n"}${up.includes("east") ? "w" : "e"}`, [facing, shape] = INNER[low];
      state = `${stairs(material)}[facing=${facing},shape=${shape}]`;
    } else if (up.length) state = full(material);
    else {
      const corner = [["ne", 1, -1], ["nw", -1, -1], ["se", 1, 1], ["sw", -1, 1]].filter(([, a, b]) => h(x + a, z + b) > y);
      if (corner.length === 1) { const [facing, shape] = OUTER[corner[0][0]]; state = `${stairs(material)}[facing=${facing},shape=${shape}]`; }
      else if (level.length === 1 && h(x + SIDES[BACK[level[0]]][0], z + SIDES[BACK[level[0]]][1]) < y) state = `${stairs(material)}[facing=${level[0]}]`; // two stairs back to back make the ridge
      else { state = full(cap); if (y + 1 <= TOP) g.set(x, y + 1, z, `${slab(cap)}[type=bottom]`); }
    }
    g.set(x, y, z, state);
    if (fill) for (let yy = y - 1; yy >= floor; yy -= 1) { const f = fill(x, yy, z); if (f === undefined) break; g.put(x, yy, z, f); }
    if (soffit && up.length === 1 && y === eave) {
      const below = y - soffitBelow;
      if (g.empty(x, below, z)) g.set(x, below, z, `${stairs(soffit)}[facing=${up[0]},half=top]`);
    }
  }
}

// ---------- Small things ----------

function lantern(g, x, y, z, kind, hanging) {
  if (kind === "chochin_white" || kind === "chochin_red") { g.put(x, y, z, kind); return; }
  if (kind === "sea") { g.put(x, y, z, "sea_lantern"); return; }
  if (kind === "end_rod") { g.put(x, y, z, hanging ? "end_rod[facing=down]" : "end_rod"); return; }
  g.put(x, y, z, `${kind}${hanging ? "[hanging=true]" : ""}`);
}
// A lamp on the ground beside a path: a stone lantern of Japan, a post with a lantern, a glowing block on a stand.
function lamp(g, s, x, y, z) {
  if (!g.empty(x, y, z)) return;
  if (s.lamp === "wa_toro") { g.set(x, y, z, "wa_toro"); return; }
  if (s.lamp === "flush") { if (g.has(x, y - 1, z)) g.set(x, y - 1, z, "sea_lantern"); return; } // modern: a light set into the ground
  g.set(x, y, z, s.lamp === "sea" ? "prismarine_wall" : wallOf(s.baseCut));
  g.set(x, y + 1, z, { shroom: "nether_brick_fence", sea: "prismarine_wall", soul: "polished_blackstone_wall" }[s.lamp] ?? `${s.wood}_fence`);
  g.set(x, y + 2, z, { shroom: "shroomlight", sea: "sea_lantern", soul: "soul_lantern" }[s.lamp] ?? "lantern");
}

const TREE_KINDS = {
  sakura: { log: "cherry_log", leaves: "cherry_leaves", height: [4, 6], crown: 3.2, flat: 0.7 },
  oak: { log: "oak_log", leaves: "oak_leaves", height: [4, 6], crown: 2.8, flat: 0.9 },
  birch: { log: "birch_log", leaves: "birch_leaves", height: [5, 7], crown: 2.2, flat: 1.2 },
  spruce: { log: "spruce_log", leaves: "spruce_leaves", height: [7, 10], cone: true },
  pine: { log: "spruce_log", leaves: "spruce_leaves", height: [5, 7], pads: true },
  palm: { log: "jungle_log", leaves: "jungle_leaves", height: [6, 8], palm: true },
  dark_oak: { log: "dark_oak_log", leaves: "dark_oak_leaves", height: [4, 6], crown: 3, flat: 0.8 },
  crimson: { log: "crimson_stem", leaves: "nether_wart_block", height: [5, 7], crown: 2.4, flat: 0.8, light: "shroomlight" },
  dead: { log: "dark_oak_log", leaves: null, height: [5, 7], dead: true }
};

function tree(g, x, y, z, kind = "oak", salt = 0) {
  const t = TREE_KINDS[kind] ?? TREE_KINDS.oak, r = (n) => g.chance(x, n, z, salt + n);
  const height = t.height[0] + Math.floor(r(1) * (t.height[1] - t.height[0] + 1));
  const top = Math.min(TOP - 2, y + height);
  for (let yy = y; yy <= top; yy += 1) g.set(x, yy, z, t.log);
  const leaf = (a, b, c) => { if (g.inside(a, b, c) && g.empty(a, b, c) && t.leaves) g.set(a, b, c, t.leaves); };
  if (t.cone) {
    for (let yy = y + 2; yy <= top + 1; yy += 1) { const rad = Math.max(0, Math.round((top + 1 - yy) * 0.45 + ((top - yy) % 2 ? 0.6 : 0))); for (let a = -rad; a <= rad; a += 1) for (let b = -rad; b <= rad; b += 1) if (Math.abs(a) + Math.abs(b) <= rad + (rad > 1 ? 1 : 0)) leaf(x + a, yy, z + b); }
    leaf(x, top + 1, z); leaf(x, top + 2, z);
    return;
  }
  if (t.pads) { // a pine of Japan: a leaning trunk and flat pads of needles
    const lean = r(2) < 0.5 ? 1 : -1;
    g.set(x, top, z, null); g.set(x + lean, top, z, t.log); g.set(x + lean, top - 1, z, t.log);
    for (const [dy, dx, size] of [[0, lean, 2.2], [-2, -lean * 2, 1.6], [-3, lean * 2, 1.5]]) {
      const cx = x + dx, cy = top + dy;
      if (dx !== lean) for (let i = 1; i <= Math.abs(dx); i += 1) g.put(x + Math.sign(dx) * i, cy - 1, z, `${t.log.replace("_log", "_wood")}`);
      for (let a = -3; a <= 3; a += 1) for (let b = -3; b <= 3; b += 1) { if (Math.hypot(a, b * 1.1) <= size) leaf(cx + a, cy, z + b); if (Math.hypot(a, b) <= size - 1.1) leaf(cx + a, cy + 1, z + b); }
    }
    return;
  }
  if (t.palm) {
    const lean = r(3) < 0.5 ? 1 : -1;
    for (let yy = y; yy <= top; yy += 1) { g.set(x, yy, z, null); g.set(x + (yy - y > height / 2 ? lean : 0), yy, z, t.log); }
    const cx = x + lean;
    leaf(cx, top + 1, z);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { for (let i = 1; i <= 3; i += 1) leaf(cx + a * i, top + (i === 3 ? 0 : 1) - (i > 2 ? 1 : 0), z + b * i); }
    for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { leaf(cx + a, top + 1, z + b); leaf(cx + a * 2, top, z + b * 2); }
    if (g.empty(cx, top - 1, z + 1)) g.set(cx, top - 1, z + 1, "cocoa[age=2,facing=north]");
    return;
  }
  if (t.dead) {
    for (const [a, b, h] of [[1, 0, top - 1], [-1, 0, top - 2], [0, 1, top]]) { g.put(x + a, h, z + b, `${t.log}[axis=${a ? "x" : "z"}]`); g.put(x + a * 2, h + 1, z + b * 2, t.log); }
    return;
  }
  // A round crown, flatter at the bottom, with some holes and a few blocks hanging down.
  const cy = top - 0.5, rad = t.crown;
  for (let a = -4; a <= 4; a += 1) for (let b = -2; b <= 3; b += 1) for (let c = -4; c <= 4; c += 1) {
    const d = Math.hypot(a, (b - 0.4) / t.flat, c);
    if (d <= rad + 0.3 && !(d > rad - 0.7 && g.chance(x + a, Math.round(cy + b), z + c, salt + 7) < 0.25)) leaf(x + a, Math.round(cy + b), z + c);
  }
  if (t.light) for (const [a, c] of [[2, 0], [-1, 2], [0, -2]]) if (g.chance(x + a, 3, z + c, salt) < 0.7) g.set(x + a, Math.round(cy) - 1, z + c, t.light);
  if (kind === "sakura") for (let a = -3; a <= 3; a += 1) for (let c = -3; c <= 3; c += 1) if (g.chance(x + a, 9, z + c, salt) < 0.45 && g.empty(x + a, y, z + c) && g.get(x + a, y - 1, z + c)?.match(/grass|moss|podzol|dirt/)) g.set(x + a, y, z + c, `pink_petals[flower_amount=${1 + Math.floor(g.chance(x + a, 8, z + c, salt) * 4)},facing=${["north", "east", "south", "west"][Math.floor(g.chance(x + a, 6, z + c, salt) * 4)]}]`);
}

// ---------- Buildings ----------

const roomOf = (s, part) => part.room ?? ROOM[s.name];

// The inside of a room: floor at y, walls around x0..x1, z0..z1 (all inside), height rows. way: the room has stairs or a
// ladder in its westmost column: that one stays empty, and the one beside it is where one walks. keep(x, z): no furniture there.
function furnish(g, s, room, x0, z0, x1, z1, y, { door, top, way = false, keep = null }) {
  const wa = s.inside === "wa", mid = Math.round((x0 + x1) / 2), back = z0, tx = x0 + (way ? 2 : 1); // tx: the table
  const free = (x, z) => g.empty(x, y, z) && !(door && Math.abs(x - door[0]) <= 0 && z >= door[1] - 2) && !(way && x <= x0 + 1) && !(z === z1 && z1 - z0 < 3) && !keep?.(x, z); // a room three deep keeps its front row to walk along
  const along = (z, list) => { let i = 0; for (let x = x0; x <= x1 && i < list.length; x += 1) if (free(x, z) && list[i]) g.set(x, y, z, list[i++]); };
  // Light first, so that no room stays dark.
  const lightAt = way ? [[x1, z0], [x1, z1]] : [[x0, z0], [x1, z0]];
  if (wa) {
    if (room === "tea" || room === "home" || room === "bedroom") for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) g.set(x, y - 1, z, (x + z) % 2 ? "spruce_planks" : "birch_planks");
    for (const [x, z] of lightAt) if (free(x, z)) g.set(x, y, z, "wa_andon");
    if (room === "tea") { const cz = Math.round((z0 + z1) / 2); if (free(mid, cz)) { g.set(mid, y, cz, "wa_table"); for (const [a, b, f] of [[-1, 0, "east"], [1, 0, "west"], [0, 1, "north"]]) if (free(mid + a, cz + b)) g.set(mid + a, y, cz + b, `cushion_wa_${["red", "indigo", "ochre"][(a + 2 + b) % 3]}`); g.set(mid, y + 1, cz, "cup_wa_tea"); } along(back, [null, "wa_vase_pine[facing=south]", "wa_bonsai[facing=south]", "byobu_panel[facing=south]"]); }
    else if (room === "shrine") { along(back, ["wa_taiko[facing=south]", "daruma[facing=south]", null, "wa_kamidana[facing=south]", "candle[candles=3,lit=true]", "wa_kadomatsu"]); }
    else if (room === "shop" || room === "bar") { along(back, ["wa_cask[facing=south]", "wa_sack", "wa_shelf_books[facing=south]", "wa_cask[facing=south]", "wa_sack_tied"]); for (let x = x0 + 1; x < x1; x += 1) if (free(x, back + 2)) g.set(x, y, back + 2, "wa_bar[facing=south]"); }
    else if (room === "library") along(back, ["wa_shelf_books[facing=south]", "wa_shelf_books[facing=south]", "wa_tansu[facing=south]", "wa_shelf_books[facing=south]"]);
    else along(back, ["wa_tansu[facing=south]", "wa_bonsai[facing=south]", null, "wa_vase_pine[facing=south]", "wa_tansu[facing=south]"]);
    return;
  }
  for (const [x, z] of lightAt) if (free(x, z)) g.set(x, y, z, s.lamp === "soul" ? "soul_lantern" : s.lamp === "shroom" ? "shroomlight" : "lantern");
  if (top && s.hang !== "chochin_white") { const cz = Math.round((z0 + z1) / 2); if (g.empty(mid, top, cz)) g.set(mid, top, cz, s.hang === "soul_lantern" ? "soul_lantern[hanging=true]" : "lantern[hanging=true]"); }
  const carpet = { nether: "red_carpet", modern: "light_gray_carpet", library: "green_carpet", hall: "red_carpet" }[room] ?? { ice: "light_blue_carpet", desert: "orange_carpet", dark: "purple_carpet", ocean: "cyan_carpet" }[s.name] ?? "brown_carpet";
  for (let x = mid - 1; x <= mid + 1; x += 1) for (let z = z0 + 1; z < z1; z += 1) if (g.empty(x, y, z) && x > x0 && x < x1) g.set(x, y, z, carpet);
  const wood = s.wood, table = `${wood}_fence`, chair = (f) => `${stairs(wood)}[facing=${f}]`;
  if (room === "library") along(back, ["bookshelf", "bookshelf", "lectern[facing=south]", "bookshelf", "bookshelf", "bookshelf", "enchanting_table", "bookshelf"]);
  else if (room === "hall" || room === "nether") { along(back, ["barrel[facing=up]", "chiseled_stone_bricks", s.lamp === "shroom" ? "shroomlight" : "smithing_table", "barrel[facing=up]", "lodestone", "barrel[facing=up]"]); }
  else if (room === "workshop") along(back, ["crafting_table", "smithing_table", "anvil[facing=east]", "grindstone[face=floor,facing=south]", "blast_furnace[facing=south,lit=true]", "barrel[facing=up]"]);
  else if (room === "shop" || room === "bar") { along(back, ["barrel[facing=south]", "barrel[facing=up]", "smoker[facing=south,lit=true]", "barrel[facing=south]", "barrel[facing=up]"]); for (let x = x0 + 1; x < x1; x += 1) if (free(x, back + 2)) g.set(x, y, back + 2, `${stairs(wood)}[facing=north,half=top]`); }
  else if (room === "bedroom" || room === "home") {
    along(back, ["bookshelf", "barrel[facing=up]", "crafting_table", "furnace[facing=south,lit=true]", "flower_pot", "bookshelf"]);
    if (free(x1, z0 + 2) && free(x1, z0 + 3)) { // the bed of work/map/00-blocks.mjs: the game's own is drawn as a creature
      const quilt = { modern: "white", ice: "light_blue", dark: "purple", ocean: "cyan" }[s.name] ?? "red";
      g.set(x1, y, z0 + 2, `bed_${quilt}_head[facing=south]`); g.set(x1, y, z0 + 3, `bed_${quilt}_foot[facing=south]`);
    }
  }
  if (room !== "library" && room !== "workshop") { const cz = Math.min(z1 - 1, z0 + 2); if (free(tx, cz)) { g.set(tx, y, cz, table); g.set(tx, y + 1, cz, `${s.wood === "crimson" ? "crimson" : "oak"}_pressure_plate`); if (free(tx, cz + 1)) g.set(tx, y, cz + 1, chair("north")); if (tx < x1 && free(tx + 1, cz)) g.set(tx + 1, y, cz, chair("west")); } }
}

/**
 * A house: x0, z0 its north-west corner, w by d, standing on the ground at y. Faces south: its door is in the middle of
 * the south wall. Returns its top and the door.
 */
function house(g, s, part, x0, z0, y, { roof = part.roof ?? s.roofs, court = null } = {}) {
  const w = part.w, d = part.d, floors = part.floors ?? 1, x1 = x0 + w - 1, z1 = z0 + d - 1;
  const base = g.mix(s.base, 3), wall = g.mix(s.wall, 4), raised = s.raised ? 1 : 0;
  // yFloor: the layer of the ground floor, level with the ground or a step up. It was one higher than the floor once, and
  // every house stood on a row of air with its furniture in the air: a "high-tech house" with no floor at all.
  const yFloor = y - 1 + raised, storey = 4, yTop = yFloor + storey * floors; // the beam over the last storey
  const door = [x0 + Math.floor(w / 2), z1];
  const inCourt = (x, z) => court && x >= court[0] && x <= court[2] && z >= court[1] && z <= court[3];
  const ring = (x, z) => x === x0 || x === x1 || z === z0 || z === z1 || (court && (x === court[0] - 1 || x === court[2] + 1 || z === court[1] - 1 || z === court[3] + 1) && !inCourt(x, z) && x >= court[0] - 1 && x <= court[2] + 1 && z >= court[1] - 1 && z <= court[3] + 1);
  const footprint = (x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1 && !inCourt(x, z);
  // The base: a step of stone under it all, stairs around if it stands higher than the ground.
  g.fill(x0, y - 1, z0, x1, y - 1, z1, (x, yy, z) => (footprint(x, z) ? base(x, yy, z) : undefined));
  if (raised) {
    g.fill(x0, y, z0, x1, y, z1, (x, yy, z) => (!footprint(x, z) ? undefined : ring(x, z) ? base(x, yy, z) : s.floor));
    for (let x = x0 - 1; x <= x1 + 1; x += 1) for (let z = z0 - 1; z <= z1 + 1; z += 1) {
      if (footprint(x, z) || inCourt(x, z)) continue;
      const side = x < x0 ? "east" : x > x1 ? "west" : z < z0 ? "south" : "north";
      if ((x < x0 || x > x1) && (z < z0 || z > z1)) continue; // corners stay open
      g.put(x, y, z, `${stairs(s.baseCut)}[facing=${side}]`);
    }
  } else g.fill(x0, y - 1, z0, x1, y - 1, z1, (x, yy, z) => (!footprint(x, z) ? undefined : ring(x, z) ? base(x, yy, z) : s.floor));
  // Posts at the corners and every few blocks, beams at every floor, walls between them set back by one.
  const posts = new Set();
  const mark = (a, b) => posts.add(`${a},${b}`);
  for (const [a, b] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) mark(a, b);
  const spacing = w > 11 ? 4 : w % 4 === 1 ? 4 : 3;
  for (let x = x0; x <= x1; x += 1) if ((x - x0) % spacing === 0 && x1 - x >= 2) { mark(x, z0); mark(x, z1); }
  for (let z = z0; z <= z1; z += 1) if ((z - z0) % spacing === 0 && z1 - z >= 2) { mark(x0, z); mark(x1, z); }
  mark(door[0] - 1, z1); mark(door[0] + 1, z1);
  posts.delete(`${door[0]},${z1}`); // in a framed house 7, 9 or 17 wide one of them stood in the middle of the doorway
  const recess = s.frame ? 1 : 0;
  // The way up inside, along the west wall, for a house of more storeys: a flight of four stairs with a landing at both
  // ends where the room is deep enough, a ladder in the corner where it is not (the keep of a small castle).
  const ix0 = x0 + 1 + recess, iz0 = z0 + 1 + recess, iz1 = z1 - 1 - recess, flights = iz1 - iz0 >= 5, ladders = floors > 1 && !flights;
  // Beside it the west wall is as thick as a block: in the hollow of a pane or a paper screen one stands under the beam.
  // So are the corners of walls set back behind their posts: a pane there closes one side of the corner, not the other.
  const nook = (x, z) => recess && (z === z0 || z === z1 ? x === x0 + 1 || x === x1 - 1 : z === z0 + 1 || z === z1 - 1);
  const hugged = (x, z) => floors > 1 && !court && x === x0 && (flights ? z < iz1 && z >= iz1 - 4 : z === iz0);
  const faceOf = (x, z) => (z === z1 ? "south" : z === z0 ? "north" : x === x0 ? "west" : "east");
  for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) {
    if (!ring(x, z) || inCourt(x, z)) continue;
    const outer = x === x0 || x === x1 || z === z0 || z === z1, corner = (x === x0 || x === x1) && (z === z0 || z === z1);
    const face = outer ? faceOf(x, z) : null, along = face === "north" || face === "south" ? "x" : "z";
    for (let f = 0; f < floors; f += 1) {
      const fy = yFloor + f * storey;
      for (let yy = fy + 1; yy <= fy + storey; yy += 1) {
        const beam = yy === fy + storey;
        if (posts.has(`${x},${z}`) || corner || !outer) { g.set(x, yy, z, outer ? (beam && !corner ? `${s.beam}[axis=${along}]` : s.post) : (beam ? s.floor : wall(x, yy, z))); continue; }
        if (beam) { g.set(x, yy, z, s.beam.includes("concrete") || s.beam.includes("prismarine") || s.beam.includes("sandstone") ? s.beam : `${s.beam}[axis=${along}]`); continue; }
        const [ox, oz] = SIDES[face], ix = x - ox * recess, iz = z - oz * recess, row = yy - fy;
        const isDoor = f === 0 && x === door[0] && z === z1 && row <= 2;
        const bay = along === "x" ? x - x0 : z - z0, windowed = ladders && face === "north" && x === ix0 ? false // a ladder hangs on a wall, not on a pane
          : s.modern ? row >= 1 && (face === "south" || bay % 3 !== 0) : (row === 2 || row === 3) && (bay % 2 === 1 || s.window === "shoji") && !(s.window === "shoji" && row === 1);
        let state;
        if (isDoor) state = null;
        else if (s.lower && row === 1 && !s.modern) state = s.lower;
        else if (windowed && nook(x, z)) state = wall(ix, yy, iz);
        else if (windowed && hugged(x, z)) state = /glass/.test(s.window) ? s.window.replace("_pane", "") : wall(ix, yy, iz);
        else if (windowed && windowState(s, along)) state = windowState(s, along, face, row);
        else state = wall(ix, yy, iz);
        g.set(ix, yy, iz, state);
        if (recess && state && !isDoor) g.set(x, yy, z, null);
        if (isDoor && recess) g.set(x, yy, z, null);
        // A sill under a window, shutters beside it, a box of flowers.
        if (!s.modern && windowed && row === 2 && state && state !== wall(ix, yy, iz) && s.window !== "shoji") {
          if (s.boxes && f === 0) { g.put(x + ox * (1 - recess), yy - 1, z + oz * (1 - recess), `${s.wood}_trapdoor[facing=${face},half=top,open=false]`); }
          if (s.shutters) for (const sign of [-1, 1]) { const sx = along === "x" ? x + sign : x + ox * (1 - recess), sz = along === "z" ? z + sign : z + oz * (1 - recess); if (!posts.has(`${sx},${sz}`)) g.put(sx + (along === "x" ? 0 : 0), yy, sz, `${s.wood}_trapdoor[facing=${face},half=top,open=true]`); }
        }
      }
      // The floor of the storey above.
      if (f < floors - 1) g.fill(x0 + 1, fy + storey, z0 + 1, x1 - 1, fy + storey, z1 - 1, (xx, yy, zz) => (footprint(xx, zz) && !ring(xx, zz) ? s.floor : undefined));
    }
  }
  // Courts: the walls that look into them, with a door each.
  if (court) {
    for (let x = court[0] - 1; x <= court[2] + 1; x += 1) for (let z = court[1] - 1; z <= court[3] + 1; z += 1) {
      if (inCourt(x, z) || !(x === court[0] - 1 || x === court[2] + 1 || z === court[1] - 1 || z === court[3] + 1)) continue;
      for (let yy = yFloor + 1; yy <= yFloor + 3; yy += 1) {
        const corner = (x === court[0] - 1 || x === court[2] + 1) && (z === court[1] - 1 || z === court[3] + 1);
        const along = z === court[1] - 1 || z === court[3] + 1 ? "x" : "z";
        const middle = along === "x" ? x === Math.round((court[0] + court[2]) / 2) : z === Math.round((court[1] + court[3]) / 2);
        g.set(x, yy, z, corner ? s.post : middle && yy < yFloor + 3 ? null : yy === yFloor + 2 && windowState(s, along) ? windowState(s, along, along === "x" ? "south" : "east", 2) : wall(x, yy, z));
      }
    }
  }
  // The way in.
  if (raised && g.empty(door[0], y, z1 + 1)) g.set(door[0], y, z1 + 1, `${stairs(s.baseCut)}[facing=north]`);
  if (s.wood && !s.frame) {
    g.set(door[0], yFloor + 1, z1, `${s.wood}_door[facing=north,half=lower,hinge=left,open=true]`);
    g.set(door[0], yFloor + 2, z1, `${s.wood}_door[facing=north,half=upper,hinge=left,open=true]`);
  }
  // Inside.
  const room = roomOf(s, part);
  for (let f = 0; f < floors; f += 1) {
    const fy = yFloor + f * storey + 1;
    const c = court ? null : [x0 + 1 + recess, z0 + 1 + recess, x1 - 1 - recess, z1 - 1 - recess];
    if (c) furnish(g, s, f === 0 ? room : "bedroom", c[0], c[1], c[2], c[3], fy, { door: f === 0 ? [door[0], z1 - recess] : null, top: fy + 2, way: floors > 1 });
  }
  if (!court) for (let f = 0; f < floors; f += 1) noteRoom("storey", ix0, iz0, x1 - 1 - recess, iz1, yFloor + f * storey);
  else for (const [a, b, c, d] of [[ix0, iz0, x1 - 1 - recess, court[1] - 2], [ix0, court[3] + 2, x1 - 1 - recess, iz1], [ix0, court[1] - 1, court[0] - 2, court[3] + 1], [court[2] + 2, court[1] - 1, x1 - 1 - recess, court[3] + 1]]) if (a <= c && b <= d) noteRoom("wing", a, b, c, d, yFloor);
  // The flight goes up to the north, one over another. A visitor on a step is 1.8 high and half a block on the next one
  // already: three blocks of air over every step, so the floor above is open over the first one too, and only the flight
  // on the ground stands on solid steps.
  if (floors > 1) for (let f = 0; f < floors - 1; f += 1) {
    const fy = yFloor + f * storey;
    if (flights) for (let i = 0; i < 4; i += 1) {
      const sz = iz1 - 1 - i;
      if (!f) for (let yy = fy + 1; yy < fy + 1 + i; yy += 1) g.set(ix0, yy, sz, planks(s.wood));
      g.set(ix0, fy + 1 + i, sz, `${stairs(s.wood)}[facing=north]`);
      for (let yy = fy + 2 + i; yy <= fy + 4 + i; yy += 1) g.set(ix0, yy, sz, null);
    } else for (let yy = fy + 1; yy <= fy + storey; yy += 1) g.set(ix0, yy, iz0, "ladder[facing=south]");
  }
  roofFor(g, s, roof, { x0, z0, x1, z1, yTop, footprint, court, wall });
  // The wide eaves of Japan come down to the height of a head: nothing hangs over the steps to the door.
  if (raised) for (let x = door[0] - 1; x <= door[0] + 1; x += 1) for (let z = z1 + 1; z <= z1 + 1 + (s.overhang ?? 1); z += 1) for (const up of [1, 2]) if (g.has(x, yFloor + up, z)) g.set(x, yFloor + up, z, null);
  // Lanterns under the eaves at the corners and over the door.
  const hangY = yTop - 1, ov = (s.overhang ?? 1);
  if (s.hang) {
    for (const [a, b] of [[x0 - 1, z1 + 1], [x1 + 1, z1 + 1], [x0 - 1, z0 - 1], [x1 + 1, z0 - 1]]) if (ov >= 1 && g.inside(a, hangY, b)) lantern(g, a, hangY, b, s.hang, true);
    // One lantern over the way in: a pair beside the door looked like two eyes over a mouth.
    const lz = recess ? z1 : z1 + 1;
    if (!s.modern && g.empty(door[0], yFloor + 3, lz) && g.has(door[0], yFloor + 4, lz)) lantern(g, door[0], yFloor + 3, lz, s.hang, true);
  }
  // Japan: a veranda of boards along the front and the sides, under the eaves.
  if (s.raised && s.frame) for (let x = x0 - 1; x <= x1 + 1; x += 1) for (const z of [z1 + 1]) if (g.get(x, y, z)?.includes("stairs") && Math.abs(x - door[0]) > 0) g.set(x, y, z, `${slab(s.wood)}[type=top]`);
  // A chimney with smoke through the roof.
  if (s.chimney && floors && roof !== "flat") {
    const cx = x1 - 1, cz = z0 + 1, topY = Math.min(TOP - 1, yTop + Math.ceil(Math.min(w, d) / 2) + 2);
    for (let yy = yFloor + 1; yy <= topY; yy += 1) g.set(cx, yy, cz, yy > yTop ? "bricks" : yy === yFloor + 1 ? "campfire[lit=true]" : yy <= yTop ? "bricks" : "bricks");
    g.set(cx, yFloor + 1, cz, "furnace[facing=south,lit=true]"); g.set(cx, topY + 1, cz, "campfire[lit=true]");
  }
  // Bushes along the walls on the ground, not in the narrow yard of a castle.
  if (!s.modern && !part.yard) for (let x = x0 - 1 - ov; x <= x1 + 1 + ov; x += 1) for (const z of [z1 + 1 + (s.raised ? 1 : 0)]) if (Math.abs(x - door[0]) > 2 && z < D - 1 && g.chance(x, y, z, 21) < 0.5 && g.inside(x, y, z)) g.put(x, y, z, s.leaves);
  return { top: yTop, door: [door[0], y, z1 + 1 + (s.raised ? 0 : 0)] };
}

const TINTED = "light_blue_stained_glass"; // the glass of a modern tower
function windowState(s, along, face, row) {
  if (s.window === "shoji") return face ? `shoji_wall[facing=${BACK[face]}]` : true;
  if (s.window === "glass") return "glass";
  const conn = along === "x" ? "[east=true,west=true]" : "[north=true,south=true]";
  return `${s.window}${conn}`;
}

// Roofs of every shape over the box of a building.
function roofFor(g, s, roof, { x0, z0, x1, z1, yTop, footprint, court, wall }) {
  const ov = s.overhang ?? 1, w = x1 - x0 + 1, d = z1 - z0 + 1;
  const ax0 = x0 - ov, az0 = z0 - ov, aw = w + ov * 2, ad = d + ov * 2;
  const mask = (x, z) => !court || !(x > court[0] - 1 + ov - 1 && x < court[2] + 1 - ov + 1 && z > court[1] - 1 + ov - 1 && z < court[3] + 1 - ov + 1);
  const inMask = (x, z) => x >= ax0 && x < ax0 + aw && z >= az0 && z < az0 + ad && mask(x, z);
  const base = yTop - (ov > 1 ? 1 : 0); // a wide eave starts lower
  const material = s.roof, under = (x, yy, z) => (footprint(x, z) ? full(material) : undefined);
  if (roof === "flat" || (roof === "battlement" && !s.round && s.name !== "castle" && false)) {
    for (let x = ax0; x < ax0 + aw; x += 1) for (let z = az0; z < az0 + ad; z += 1) if (inMask(x, z)) g.set(x, yTop + 1, z, footprint(x, z) ? full(material) : `${slab(material)}[type=bottom]`);
    for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) if (footprint(x, z) && (x === x0 || x === x1 || z === z0 || z === z1)) g.set(x, yTop + 2, z, `${slab(material)}[type=bottom]`);
    if (s.modern) for (let x = ax0; x < ax0 + aw; x += 1) for (const z of [az0 + ad - 1]) if (g.inside(x, yTop, z) && g.empty(x, yTop, z) && (x - ax0) % 3 === 1) g.set(x, yTop, z, "end_rod[facing=down]");
    return;
  }
  if (roof === "battlement") {
    g.fill(x0, yTop + 1, z0, x1, yTop + 1, z1, (x, yy, z) => (footprint(x, z) ? s.floor : undefined));
    for (let x = x0 - 1; x <= x1 + 1; x += 1) for (let z = z0 - 1; z <= z1 + 1; z += 1) {
      if (!(x === x0 - 1 || x === x1 + 1 || z === z0 - 1 || z === z1 + 1) || !g.inside(x, yTop + 1, z)) continue;
      const corner = (x === x0 - 1 || x === x1 + 1) && (z === z0 - 1 || z === z1 + 1), face = z === z1 + 1 ? "south" : z === z0 - 1 ? "north" : x === x0 - 1 ? "west" : "east";
      g.set(x, yTop + 1, z, wall(x, yTop + 1, z));
      if (corner || (x + z) % 2 === 0) g.set(x, yTop + 2, z, wall(x, yTop + 2, z));
      if (!corner) g.put(x, yTop, z, `${stairs(s.baseCut)}[facing=${BACK[face]},half=top]`);
    }
    return;
  }
  if (roof === "dome") {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, r = Math.min(w, d) / 2 + 0.4;
    for (let x = x0 - 1; x <= x1 + 1; x += 1) for (let z = z0 - 1; z <= z1 + 1; z += 1) {
      const dist = Math.hypot(x - cx, z - cz);
      if (dist > r) continue;
      const h = Math.sqrt(r * r - dist * dist), top = Math.round(yTop + h), low = Math.round(yTop + Math.sqrt(Math.max(0, r * r - (dist + 1) ** 2)));
      // Eight ribs and a ring at the foot of another stone, so that the dome reads as built, not as a ball.
      const turn = ((Math.atan2(z - cz, x - cx) / (Math.PI / 4)) % 1 + 1) % 1, rib = dist > 1.2 && (turn < 0.16 || turn > 0.84);
      for (let yy = Math.max(yTop + 1, Math.min(low, top)); yy <= Math.min(TOP, top); yy += 1) g.set(x, yy, z, rib || yy === yTop + 1 ? full(s.ridge) : full(material));
    }
    // It is round and the house is not: a flat roof with an edge covers the corners, or one looks out at the sky from inside.
    for (let x = x0 - 1; x <= x1 + 1; x += 1) for (let z = z0 - 1; z <= z1 + 1; z += 1) {
      if (Math.hypot(x - cx, z - cz) <= r || !g.inside(x, yTop + 1, z)) continue;
      const on = footprint(x, z), rim = on && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !footprint(x + a, z + b));
      if (on) g.set(x, yTop + 1, z, full(material)); else if (footprint(x + Math.sign(cx - x), z + Math.sign(cz - z))) g.put(x, yTop + 1, z, `${slab(material)}[type=bottom]`);
      if (rim) g.put(x, yTop + 2, z, `${slab(material)}[type=bottom]`);
    }
    const peak = Math.min(TOP - 1, Math.round(yTop + r) + 1);
    g.set(Math.round(cx), peak, Math.round(cz), "lightning_rod"); g.set(Math.round(cx), peak - 1, Math.round(cz), full(s.ridge));
    return;
  }
  let heights;
  if (roof === "gable" || roof === "irimoya") {
    const ridgeX = aw >= ad, axis = ridgeX ? "z" : "x";
    const across = distances(inMask, ax0, az0, aw, ad, axis);
    if (roof === "irimoya") {
      const along = distances(inMask, ax0, az0, aw, ad, ridgeX ? "x" : "z"), k = Math.max(2, Math.floor(Math.min(aw, ad) / 4));
      heights = new Map([...across].map(([key, n]) => [key, base + (along.get(key) < k ? Math.min(n, along.get(key)) : n)]));
    } else heights = new Map([...across].map(([key, n]) => [key, base + n]));
  } else if (roof === "cone" || roof === "pagoda" || roof === "hip") {
    const all = distances(inMask, ax0, az0, aw, ad);
    heights = new Map([...all].map(([key, n]) => [key, base + n]));
  }
  if (!heights) return;
  // Turned-up corners: the outer eave rises by one near every corner.
  if (s.turned) for (const [key] of heights) {
    const [x, z] = key.split(",").map(Number), ex = Math.min(x - ax0, ax0 + aw - 1 - x), ez = Math.min(z - az0, az0 + ad - 1 - z);
    if (Math.min(ex, ez) === 0 && Math.max(ex, ez) <= 1) heights.set(key, heights.get(key) + 1);
  }
  const yMax = Math.max(...heights.values());
  if (yMax > TOP) { const cut = yMax - TOP; for (const [key, y] of heights) heights.set(key, Math.min(y, TOP - (y > TOP - cut ? 0 : 0))); }
  // Gable ends and the gables of irimoya are walls, the rest is the roof's own body.
  const gableFill = (x, yy, z) => {
    if (!footprint(x, z)) return undefined;
    const end = (roof === "gable" && (aw >= ad ? x === x0 || x === x1 : z === z0 || z === z1));
    if (end) return (aw >= ad ? (x - x0) : (z - z0)) % 2 === 0 && yy === yTop + 1 ? s.post : wall(x, yy, z);
    return full(material);
  };
  roofOver(g, heights, material, { floor: yTop + 1, fill: roof === "gable" ? gableFill : under, cap: s.ridge, soffit: s.eave, soffitBelow: 1 });
  if (roof === "irimoya") { // the triangle of the gable, set back over the hips, in wood with a beam
    const ridgeX = aw >= ad, k = Math.max(2, Math.floor(Math.min(aw, ad) / 4));
    for (const [key, y] of heights) {
      const [x, z] = key.split(",").map(Number);
      const atEnd = ridgeX ? (x === ax0 + k || x === ax0 + aw - 1 - k) : (z === az0 + k || z === az0 + ad - 1 - k);
      if (!atEnd) continue;
      for (let yy = base + k; yy < y; yy += 1) g.set(x, yy, z, yy === base + k ? `${s.beam}[axis=${ridgeX ? "z" : "x"}]` : wall(x, yy, z));
    }
  }
}

// ---------- Other kinds of buildings ----------

/** way: where its door is, "south", "west" or "east", or for a tower on the corner of a castle [dx, dz], the yard's side of it. */
function tower(g, s, part, cx, cz, y, roof = part.roof, way = "south") {
  const w = part.w ?? 5, floors = Math.max(2, part.floors ?? 3), r = w / 2, round = s.round && w >= 5;
  const wall = g.mix(s.frame ? s.base : s.wall, 5), base = g.mix(s.base, 6); // plaster between beams makes a poor tower
  const kind = roof ?? (s.name === "japanese" || s.name === "sakura" ? "pagoda" : s.name === "modern" || s.name === "desert" ? "flat" : s.round ? "cone" : "hip");
  // As high as asked, but low enough for its whole roof: one cut off by the sky read as a tower never finished.
  const lift = kind === "flat" || kind === "battlement" ? 2 : Math.round((r + 1) * (kind === "cone" ? 1.6 : 1)) + 1;
  const room = Math.min(TOP - lift - 1, y + floors * 4);
  const inside = (x, z) => (round ? Math.hypot(x - cx, z - cz) <= r - 0.3 : Math.abs(x - cx) <= Math.floor(r) && Math.abs(z - cz) <= Math.floor(r));
  const shell = (x, z) => inside(x, z) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !inside(x + a, z + b));
  const x0 = Math.floor(cx - r - 1), x1 = Math.ceil(cx + r + 1), z0 = Math.floor(cz - r - 1), z1 = Math.ceil(cz + r + 1);
  // The doorway: a line of cells from the room outwards, and the way it goes.
  const [ox, oz] = SIDES[way] ?? [0, way[1]], ax = SIDES[way] ? cx : cx + way[0];
  const doorway = (x, z) => (ox ? z === cz && (x - cx) * ox > 0 : x === ax && (z - cz) * oz > 0);
  const corner = (x, z) => Math.abs(x - cx) === Math.floor(r) && Math.abs(z - cz) === Math.floor(r);
  for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) {
    if (!inside(x, z)) continue;
    g.set(x, y - 1, z, base(x, y - 1, z));
    for (let yy = y; yy <= room; yy += 1) {
      if (!shell(x, z)) { g.set(x, yy, z, (yy - y) % 4 ? null : s.floor); continue; } // air too: the walls it stands across end at it
      // No window behind the ladder, by the north wall: it hangs on the wall.
      const level = (yy - y) % 4, core = Math.abs(x - cx) < 0.6 && z < cz, slit = level === 2 && !core && (Math.abs(x - cx) < 0.6 || Math.abs(z - cz) < 0.6) && yy > y + 1;
      const face = Math.abs(x - cx) > Math.abs(z - cz) ? (x > cx ? "east" : "west") : z > cz ? "south" : "north";
      let state;
      if (yy > y && yy <= y + 2 && doorway(x, z)) state = null;
      else if (s.modern) state = level === 0 ? s.beam : corner(x, z) || core ? s.post : TINTED; // a tower of glass between white posts, a band at every floor
      else state = slit ? windowState(s, Math.abs(x - cx) < 0.6 ? "x" : "z", face, 2) : level === 0 && s.band ? full(s.baseCut) : wall(x, yy, z);
      g.set(x, yy, z, state);
    }
  }
  // Its floor lies a block over the ground: a step before the door, or one has to jump to get in.
  let [dx, dz] = [ax, cz];
  while (inside(dx, dz)) { dx += ox; dz += oz; }
  g.set(dx, y, dz, `${stairs(s.baseCut)}[facing=${BACK[ox ? (ox > 0 ? "east" : "west") : oz > 0 ? "south" : "north"]}]`);
  for (const up of [1, 2]) g.set(dx, y + up, dz, null);
  // A light at every floor.
  let lz = cz; // the row of the ladder: the northmost one inside the walls
  while (inside(cx, lz - 1) && !shell(cx, lz - 1)) lz -= 1;
  for (let f = 0; f < floors; f += 1) { const ly = y + f * 4 + 3; if (ly < room) g.put(Math.round(cx) + 1, ly, Math.round(cz), s.lamp === "soul" ? "soul_lantern[hanging=true]" : "lantern[hanging=true]"); }
  const inner = round ? Math.floor((r - 0.3) / Math.SQRT2) : Math.floor(r) - 1; // a square that is inside the walls, round or not
  for (let fy = y; fy + 2 < room; fy += 4) if (inner >= 1) noteRoom("tower", Math.round(cx) - inner, Math.round(cz) - inner, Math.round(cx) + inner, Math.round(cz) + inner, fy);
  // A wide square one has a room on every floor, with furniture along its walls and the way to the ladder free.
  if (!round && r >= 3.5) for (let fy = y; fy + 3 < room; fy += 4) {
    const q = Math.floor(r) - 1, room = fy === y ? "hall" : ["home", "library", "bedroom", "workshop"][(fy / 4 + g.seed) % 4 | 0];
    furnish(g, s, room, cx - q, cz - q, cx + q, cz + q, fy + 1, { door: fy === y ? [cx, cz + q] : null, top: 0, keep: (x, z) => Math.abs(x - cx) <= 1 && z <= lz + 1 });
  }
  // The ladder last: it goes through the floors.
  for (let yy = y + 1; yy <= room; yy += 1) if (inside(cx, lz)) g.set(cx, yy, lz, "ladder[facing=south]");
  if (kind === "battlement" || kind === "flat") {
    for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) {
      const out = Math.max(Math.abs(x - cx), Math.abs(z - cz)), edge = round ? Math.abs(Math.hypot(x - cx, z - cz) - (r + 0.5)) < 0.6 : out === Math.floor(r) + 1;
      if (inside(x, z)) g.set(x, room + 1, z, s.floor);
      if (edge && kind === "battlement") { g.set(x, room + 1, z, wall(x, room + 1, z)); if ((x + z) % 2 === 0) g.set(x, room + 2, z, wall(x, room + 2, z)); g.put(x, room, z, `${stairs(s.baseCut)}[facing=${Math.abs(x - cx) > Math.abs(z - cz) ? (x > cx ? "west" : "east") : z > cz ? "north" : "south"},half=top]`); }
    }
    if (kind === "flat" && s.modern) { // a block of quartz with a mast and a light on it
      for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) if (inside(x, z)) g.set(x, room + 1, z, full(s.roof));
      g.fill(cx - 1, room + 2, cz - 1, cx + 1, room + 2, cz + 1, s.beam); g.set(cx, room + 2, cz + 1, "sea_lantern"); g.set(cx, room + 3, cz, "lightning_rod");
    } else if (kind === "flat") g.set(Math.round(cx), room + 2, Math.round(cz), s.lamp === "sea" ? "sea_lantern" : "lantern");
    return { top: room + 2 };
  }
  // Pointed or tiered: a roof over a circle or a square with an overhang of one.
  const heights = new Map(), R = r + 1;
  for (let x = Math.floor(cx - R); x <= Math.ceil(cx + R); x += 1) for (let z = Math.floor(cz - R); z <= Math.ceil(cz + R); z += 1) {
    const dist = round ? Math.hypot(x - cx, z - cz) : Math.max(Math.abs(x - cx), Math.abs(z - cz));
    if (dist > R + 0.2) continue;
    const n = Math.max(0, R - dist), steep = kind === "cone" ? 1.6 : 1;
    heights.set(`${x},${z}`, room + Math.round(n * steep));
  }
  const peak = Math.max(...heights.values());
  roofOver(g, heights, s.roof, { floor: room + 1, fill: (x, yy, z) => (inside(x, z) ? full(s.roof) : undefined), cap: s.ridge });
  if (peak + 1 <= TOP) g.set(Math.round(cx), Math.min(TOP, peak + 1), Math.round(cz), s.name === "japanese" || s.name === "sakura" ? "lightning_rod" : `${s.wood}_fence`);
  // One lantern under the eave in front and one behind: two side by side looked like eyes.
  if (s.hang && heights.size) for (const b of [1, -1]) { const hx = Math.round(cx), hz = Math.round(cz + b * (r + 0.6)); if (!inside(hx, hz)) lantern(g, hx, room, hz, s.hang, true); }
  return { top: peak };
}

function pagoda(g, s, part, cx, cz, y) {
  const tiers = part.floors ?? 3, wall = g.mix(s.wall, 7), made = []; // made: [half, yy] of every tier
  let half = Math.floor((part.w ?? 7) / 2), yy = y;
  g.fill(cx - half - 1, y - 1, cz - half - 1, cx + half + 1, y - 1, cz + half + 1, g.mix(s.base, 8));
  for (let t = 0; t < tiers && half >= 1 && yy + 5 < TOP; t += 1) {
    const x0 = cx - half, x1 = cx + half, z0 = cz - half, z1 = cz + half;
    for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) {
      const edge = x === x0 || x === x1 || z === z0 || z === z1, corner = (x === x0 || x === x1) && (z === z0 || z === z1);
      for (let h = 0; h < 3; h += 1) {
        if (!edge) { g.set(x, yy + h, z, null); continue; }
        const face = z === z1 ? "south" : z === z0 ? "north" : x === x0 ? "west" : "east", along = face === "north" || face === "south" ? "x" : "z";
        const open = t === 0 && face === "south" && x === cx && h < 2;
        g.set(x, yy + h, z, corner ? s.post : open ? null : h === 2 ? `${s.beam}[axis=${along}]` : (x + z) % 2 === 0 || half < 2 ? wall(x, yy + h, z) : windowState(s, along, face, 2));
      }
    }
    // Every tier has a floor of boards: the lowest level with the ground, the others on the body of the roof below.
    for (let x = x0 + 1; x < x1; x += 1) for (let z = z0 + 1; z < z1; z += 1) g.set(x, yy - 1, z, s.floor);
    made.push([half, yy]);
    g.put(cx, yy, cz, t === 0 ? "wa_andon" : "lantern");
    // Its roof: two rings of stairs out over the wall, with the corners turned up, and a flat top for the next tier.
    const out = half + 2, heights = new Map();
    for (let x = cx - out; x <= cx + out; x += 1) for (let z = cz - out; z <= cz + out; z += 1) {
      const n = out - Math.max(Math.abs(x - cx), Math.abs(z - cz));
      const corner = Math.abs(x - cx) >= out - 1 && Math.abs(z - cz) >= out - 1 && n === 0;
      heights.set(`${x},${z}`, yy + 3 + Math.min(n, 2) + (corner ? 1 : 0) - 1);
    }
    roofOver(g, heights, s.roof, { floor: yy + 3, fill: (x, h, z) => (Math.max(Math.abs(x - cx), Math.abs(z - cz)) <= half ? full(s.roof) : undefined), cap: s.roof, soffit: s.eave });
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) lantern(g, cx + a * (half + 1), yy + 2, cz + b * (half + 1), s.hang ?? "lantern", true);
    yy += 5;
    half -= 1;
  }
  // A ladder up from every tier into the next one that has room to stand in (one of a single block is only a lantern box),
  // by a wall of the upper one, on a post that holds it in the lower one: the north wall and the south one by turns, or
  // the post of a ladder would stand on the head of the ladder below it.
  made.forEach(([h, ty], t) => {
    const next = made[t + 1], side = t % 2 ? -1 : 1, lz = cz - side * (h - 2);
    if (h >= 2) noteRoom("pagoda", cx - h + 1, cz - h + 1, cx + h - 1, cz + h - 1, ty - 1);
    if (!next || next[0] < 2) return;
    for (let ly = ty; ly < next[1]; ly += 1) g.set(cx, ly, lz, `ladder[facing=${side > 0 ? "south" : "north"}]`);
    for (let ly = ty; ly < ty + 3; ly += 1) g.set(cx, ly, lz - side, s.post);
  });
  // The eaves of the lowest roof come down to the height of a head: none of their soffit hangs before the door.
  const front = cz + Math.floor((part.w ?? 7) / 2);
  for (let x = cx - 1; x <= cx + 1; x += 1) for (const z of [front + 1, front + 2]) for (const up of [0, 1]) if (g.has(x, y + up, z)) g.set(x, y + up, z, null);
  // The spire.
  for (let h = 0; h < 3 && yy - 1 + h <= TOP; h += 1) g.set(cx, yy - 1 + h, cz, h === 2 ? "lightning_rod" : "iron_chain");
  return { top: yy };
}

function dome(g, s, part, cx, cz, y) {
  const w = part.w ?? 9, r = w / 2, wall = g.mix(s.wall, 9), base = g.mix(s.base, 10);
  const inside = (x, z) => Math.hypot(x - cx, z - cz) <= r - 0.2;
  const top = y + 4;
  for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r + 1); x += 1) for (let z = Math.floor(cz - r - 1); z <= Math.ceil(cz + r + 1); z += 1) {
    const dist = Math.hypot(x - cx, z - cz);
    if (dist <= r + 1.2) g.set(x, y - 1, z, base(x, y - 1, z));
    if (dist > r + 1.2 && dist <= r + 1.9) g.put(x, y, z, `${slab(s.baseCut)}[type=bottom]`);
    if (!inside(x, z)) continue;
    const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !inside(x + a, z + b));
    for (let yy = y; yy <= top; yy += 1) {
      if (!edge) { g.set(x, yy, z, yy === y ? s.floor : null); continue; }
      const pillar = Math.round(Math.atan2(z - cz, x - cx) / (Math.PI / 4) * 10) % 10 === 0;
      const front = Math.abs(x - cx) < 1 && z > cz && yy <= y + 2 && yy > y;
      g.set(x, yy, z, front ? null : pillar || yy === top ? s.post : yy === y + 1 && !s.modern ? wall(x, yy, z) : yy === y ? wall(x, yy, z) : windowState(s, Math.abs(x - cx) > Math.abs(z - cz) ? "z" : "x", Math.abs(x - cx) > Math.abs(z - cz) ? (x > cx ? "east" : "west") : z > cz ? "south" : "north", 2));
    }
  }
  g.put(Math.round(cx), y + 1, Math.round(cz), s.lamp === "sea" ? "sea_lantern" : s.lamp === "shroom" ? "shroomlight" : "lantern");
  // A step before the door: its floor lies a block over the ground.
  let front = cz;
  while (inside(cx, front)) front += 1;
  g.set(cx, y, front, `${stairs(s.baseCut)}[facing=north]`);
  const inner = Math.floor((r - 1.2) / Math.SQRT2);
  if (inner >= 1) noteRoom("dome", Math.round(cx) - inner, Math.round(cz) - inner, Math.round(cx) + inner, Math.round(cz) + inner, y);
  roofFor(g, { ...s, overhang: 0 }, "dome", { x0: Math.round(cx - r + 0.5), z0: Math.round(cz - r + 0.5), x1: Math.round(cx + r - 0.5), z1: Math.round(cz + r - 0.5), yTop: top, footprint: inside, wall });
  return { top: top + r };
}

function pyramid(g, s, part, cx, cz, y) {
  const w = part.w ?? 15, wall = g.mix(s.wall, 11), h0 = Math.floor(w / 2);
  let half = h0, yy = y;
  // The hall inside has a floor of the base's stone, not the sand of the plot.
  g.fill(cx - h0, y - 1, cz - h0, cx + h0, y - 1, cz + h0, g.mix(s.base, 12));
  if (h0 >= 3) noteRoom("pyramid", cx - h0 + 2, cz - h0 + 2, cx + h0 - 2, cz + h0 - 2, y - 1);
  for (; half >= 0 && yy <= TOP; half -= 1, yy += 1) {
    for (let x = cx - half; x <= cx + half; x += 1) for (let z = cz - half; z <= cz + half; z += 1) {
      const edge = Math.max(Math.abs(x - cx), Math.abs(z - cz)) === half;
      if (!edge && half > 1) continue;
      const band = (yy - y) % 4 === 3;
      const face = z === cz + half ? "north" : z === cz - half ? "south" : x === cx - half ? "east" : "west";
      g.set(x, yy, z, half === 0 ? "gold_block" : edge && !((x === cx - half || x === cx + half) && (z === cz - half || z === cz + half)) && half > 1 ? `${stairs(s.roof)}[facing=${face}]` : band ? "chiseled_sandstone" : wall(x, yy, z));
      if (edge) for (let fill = yy - 1; fill >= y && g.empty(x - Math.sign(x - cx), fill, z - Math.sign(z - cz)); fill -= 1) break;
    }
    // Under the steps the pyramid is solid stone.
    if (half > 1) g.fill(cx - half + 1, yy, cz - half + 1, cx + half - 1, yy, cz + half - 1, (x, h, z) => (g.empty(x, h, z) ? (Math.max(Math.abs(x - cx), Math.abs(z - cz)) === half - 1 ? wall(x, h, z) : undefined) : undefined));
  }
  // A gate in the front with a light, through the whole slope into the hall: at two blocks deep it ended before a wall.
  for (let h = 0; h < 3; h += 1) for (const dz of [0, 1, 2, 3]) if (h0 - dz > 0) g.set(cx, y + h, cz + h0 - dz, null);
  g.set(cx - 1, y + 3, cz + Math.floor(w / 2), "chiseled_sandstone"); g.set(cx + 1, y + 3, cz + Math.floor(w / 2), "chiseled_sandstone");
  g.set(cx, y + 2, cz + h0 - 3, "lantern[hanging=true]");
  for (const sx of [-2, 2]) lamp(g, { ...s, lamp: "post" }, cx + sx, y, cz + Math.floor(w / 2) + 1);
  return { top: y + Math.floor(w / 2) };
}

function castle(g, s, part, x0, z0, w, d, y, roofs) {
  const x1 = x0 + w - 1, z1 = z0 + d - 1, wall = g.mix(s.wall, 12), wallTop = y + 5, gate = Math.floor((x0 + x1) / 2);
  // The curtain wall with a walk on top and teeth.
  for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) {
    const edge = x === x0 || x === x1 || z === z0 || z === z1;
    g.set(x, y - 1, z, edge ? full(s.baseCut) : g.mix(s.path, 13)(x, y - 1, z));
    if (!edge) continue;
    const face = z === z1 ? "south" : z === z0 ? "north" : x === x0 ? "west" : "east";
    for (let yy = y; yy <= wallTop; yy += 1) {
      const inGate = face === "south" && Math.abs(x - gate) <= 1 && yy < y + 4;
      g.set(x, yy, z, inGate ? (yy === y + 3 ? "iron_bars[east=true,west=true]" : null) : wall(x, yy, z));
    }
    if ((x + z) % 2 === 0) g.set(x, wallTop + 1, z, wall(x, wallTop + 1, z));
    const [ox, oz] = SIDES[face];
    g.put(x + ox, wallTop, z + oz, `${stairs(s.baseCut)}[facing=${BACK[face]},half=top]`);
    if (!edge) continue;
  }
  // The gatehouse: higher, with lanterns.
  for (let x = gate - 2; x <= gate + 2; x += 1) for (let yy = wallTop + 1; yy <= wallTop + 3; yy += 1) g.set(x, yy, z1, yy === wallTop + 3 && (x - gate) % 2 ? null : wall(x, yy, z1));
  g.set(gate - 2, y + 3, z1 + 1, "lantern"); g.set(gate + 2, y + 3, z1 + 1, "lantern");
  g.set(gate - 2, y + 2, z1 + 1, `${stairs(s.baseCut)}[facing=north,half=top]`); g.set(gate + 2, y + 2, z1 + 1, `${stairs(s.baseCut)}[facing=north,half=top]`);
  // Towers at the corners.
  for (const [cx, cz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) tower(g, s, { w: 5, floors: 2, roof: roofs.tower }, cx, cz, y, roofs.tower, [cx === x0 ? 1 : -1, cz === z0 ? 1 : -1]);
  // The keep at the back.
  const kw = Math.max(7, Math.min(X(11), w - 8)), kd = Math.max(s.frame ? 7 : 5, Math.min(Z(7), d - 8)); // smaller had no room inside its walls
  return house(g, { ...s, raised: false }, { w: kw, d: kd, floors: 3, roof: roofs.keep, room: "hall", yard: true }, Math.floor((x0 + x1 - kw) / 2) + 1, z0 + 2, y, { roof: roofs.keep });
}

// ---------- Sculptures: the shapes of a plan turned into blocks ----------

// The block of every material of a sculpture, and what its stairs and slabs are cut from (CUT) when there are any: those
// smooth the curves, the others stay in whole blocks. Skin is cherry wood, a carved statue: white terracotta has no stairs,
// and a body of whole blocks read as a lumpy monolith. A colour of a block that has none is edged with the nearest one that
// has (the average colours of the textures, measured): orange with resin bricks, red with mangrove, yellow and gold with
// bamboo, iron and snow with smooth quartz. Lime, green, the blues and magenta have none near enough and stay whole.
const MATTER = {
  white: ["smooth_quartz", "smooth_quartz"], snow: ["snow_block", "smooth_quartz"], skin: ["cherry_planks", "cherry"], pink: ["pink_concrete"], red: ["red_concrete", "mangrove"], orange: ["orange_concrete", "resin_brick"],
  yellow: ["yellow_concrete", "bamboo"], gold: ["gold_block", "bamboo"], lime: ["lime_concrete"], green: ["green_concrete"], leaves: ["oak_leaves"], sky: ["light_blue_concrete"], blue: ["blue_concrete"],
  cyan: ["prismarine_bricks", "prismarine_brick"], purple: ["purpur_block", "purpur"], magenta: ["magenta_concrete"], brown: ["spruce_planks", "spruce"], wood: ["oak_planks", "oak"],
  dark_wood: ["dark_oak_planks", "dark_oak"], black: ["polished_blackstone", "polished_blackstone"], gray: ["stone", "stone"], stone: ["stone_bricks", "stone_brick"],
  dark: ["polished_deepslate", "polished_deepslate"], sand: ["smooth_sandstone", "smooth_sandstone"], terracotta: ["terracotta", "polished_granite"], brick: ["bricks", "brick"], copper: ["cut_copper", "cut_copper"], patina: ["oxidized_cut_copper", "oxidized_cut_copper"],
  iron: ["iron_block", "smooth_quartz"], diamond: ["diamond_block"], emerald: ["emerald_block"], glass: ["glass"], ice: ["packed_ice"], obsidian: ["obsidian"], glow: ["sea_lantern"], lamp: ["shroomlight"],
  neon: ["pearlescent_froglight"], neon_green: ["verdant_froglight"]
};
// What a style makes a sculpture of when the plan names no material.
const STATUE = { japanese: "stone", sakura: "pink", castle: "stone", medieval: "stone", rustic: "wood", nether: "dark", ice: "ice", modern: "white", desert: "sand", fantasy: "white", dark: "dark", ocean: "cyan" };
const OPAQUE = (state) => state && !/glass|leaves|ice|stairs|slab|froglight|lantern|shroomlight|ladder/.test(state);

const DEG = Math.PI / 180;
/** Turns a point by angles in degrees about x, then y, then z; back() undoes it. */
function turner([ax = 0, ay = 0, az = 0] = []) {
  const [ca, sa, cb, sb, cc, sc] = [Math.cos(ax * DEG), Math.sin(ax * DEG), Math.cos(ay * DEG), Math.sin(ay * DEG), Math.cos(az * DEG), Math.sin(az * DEG)];
  const m = [cb * cc, sa * sb * cc - ca * sc, ca * sb * cc + sa * sc, cb * sc, sa * sb * sc + ca * cc, ca * sb * sc - sa * cc, -sb, sa * cb, ca * cb];
  return { to: (x, y, z) => [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z], back: (x, y, z) => [m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, m[2] * x + m[5] * y + m[8] * z] };
}

/**
 * One shape as a test of a point and the box around it. Whole numbers are the middles of blocks: a box takes its end blocks
 * whole, a rod and a cone their end ones too, a ball of radius 3 is seven blocks across. thin: the least half-thickness, in
 * the units of the drawing, so that a wing or a leg of a sculpture made smaller is still a block thick.
 */
function solid(one, offset, thin = 0.5) {
  const kind = Object.keys(one).find((key) => Array.isArray(one[key])), v = one[kind], [ox, oy, oz] = offset;
  const at = (i) => [v[i] + ox, v[i + 1] + oy, v[i + 2] + oz], pad = 0.25, fat = (r) => Math.max(r + pad, thin);
  const local = (test, centre, half, rot) => {
    const turn = rot ? turner(rot) : null;
    const corners = [];
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) corners.push(turn ? turn.to(a * half[0], b * half[1], c * half[2]) : [a * half[0], b * half[1], c * half[2]]);
    const lo = [0, 1, 2].map((i) => centre[i] + Math.min(...corners.map((p) => p[i]))), hi = [0, 1, 2].map((i) => centre[i] + Math.max(...corners.map((p) => p[i])));
    return { test: (x, y, z) => { const p = turn ? turn.back(x - centre[0], y - centre[1], z - centre[2]) : [x - centre[0], y - centre[1], z - centre[2]]; return test(...p); }, lo, hi };
  };
  let made;
  if (kind === "box") {
    const [a, b] = [at(0), at(3)], lo = a.map((n, i) => Math.min(n, b[i]) - 0.5), hi = a.map((n, i) => Math.max(n, b[i]) + 0.5);
    const centre = lo.map((n, i) => (n + hi[i]) / 2), half = lo.map((n, i) => Math.max((hi[i] - n) / 2, thin));
    made = local((x, y, z) => Math.abs(x) <= half[0] && Math.abs(y) <= half[1] && Math.abs(z) <= half[2], centre, half, one.rot);
  } else if (kind === "ball" || kind === "egg") {
    const centre = at(0), radii = (kind === "ball" ? [v[3], v[3], v[3]] : v.slice(3, 6)).map(fat);
    made = local((x, y, z) => (x / radii[0]) ** 2 + (y / radii[1]) ** 2 + (z / radii[2]) ** 2 <= 1, centre, radii, one.rot);
  } else if (kind === "rod" || kind === "cone") {
    const a = at(0), b = at(3), d = b.map((n, i) => n - a[i]), long = Math.hypot(...d), u = long > 0.01 ? d.map((n) => n / long) : [0, 1, 0];
    const r1 = v[6], r2 = kind === "cone" ? v[7] ?? 0 : r1, slant = Math.abs(u[0]) > 0.2 && Math.abs(u[1]) > 0.2 ? 0.15 : 0; // a slanting thin rod would fall apart
    const radius = (t) => (kind === "cone" ? Math.max(r1 + (r2 - r1) * Math.min(1, Math.max(0, t / Math.max(long, 0.01))) + pad, t <= long ? Math.max(0.55, thin * 0.8) : 0) : fat(r1) + slant);
    const test = (x, y, z) => {
      const p = [x - a[0], y - a[1], z - a[2]], t = p[0] * u[0] + p[1] * u[1] + p[2] * u[2];
      if (t < -0.5 || t > long + 0.5) return false;
      return p[0] ** 2 + p[1] ** 2 + p[2] ** 2 - t * t <= radius(t) ** 2;
    };
    // The box round it: its ends reach half a block on along its line, its round side as far as it is thick across.
    const R = Math.max(fat(r1) + slant, Math.max(r1, r2) + pad, 0.55, thin * 0.8), side = (i) => R * Math.sqrt(Math.max(0, 1 - u[i] ** 2));
    const lo = [0, 1, 2].map((i) => Math.min(a[i] - 0.5 * u[i], b[i] + 0.5 * u[i]) - side(i)), hi = [0, 1, 2].map((i) => Math.max(a[i] - 0.5 * u[i], b[i] + 0.5 * u[i]) + side(i));
    made = { test, lo, hi };
  } else {
    // A ring round its axis, or an arc: the half of one over its middle, standing as an arch.
    const centre = at(0), R = v[3], r = fat(v[4]), axis = one.axis ?? (kind === "arc" ? "z" : "y"), arc = kind === "arc";
    const test = (x, y, z) => {
      const [p, q, w] = axis === "y" ? [x, z, y] : axis === "x" ? [y, z, x] : [x, y, z];
      if (arc && (axis === "y" ? q > 0.5 : axis === "x" ? p < -0.5 : q < -0.5)) return false;
      return (Math.hypot(p, q) - R) ** 2 + w * w <= r * r;
    };
    const half = axis === "y" ? [R + r, r, R + r] : axis === "x" ? [r, R + r, R + r] : [R + r, R + r, r];
    made = { ...local(test, centre, half, one.rot), ring: true }; // its middle is the hole
  }
  return { ...made, m: one.m };
}

/**
 * The blocks of a sculpture part: [[x, y, z, state], ...] with x and z counted from its middle and y from its foot, and its
 * size. room { w, d, h }: the most it may take; a small one is made bigger up to `least` blocks.
 */
export function carve(part, room, least = 0, fallback = "stone", floor = "spruce_planks") {
  const solidsOf = (thin) => {
    const solids = [], own = []; // own[i]: the solid of shape i; its mirrored copy, if any, follows it in solids
    for (const one of part.shapes) {
      const base = Number.isInteger(one.on) && own[one.on] ? own[one.on].lo.map((n, i) => (n + own[one.on].hi[i]) / 2) : [0, 0, 0];
      const made = solid(one, base, thin);
      own.push(made); solids.push(made);
      if (one.pair) solids.push({ test: (x, y, z) => made.test(-x, y, z), lo: [-made.hi[0], made.lo[1], made.lo[2]], hi: [-made.lo[0], made.hi[1], made.hi[2]], m: made.m, ring: made.ring });
    }
    // y counts up from the ground: a few shapes wholly under it are left out (flames under a rocket, drawn to y -3, made it
    // stand on a thin pillar of fire). When most of a sculpture is under 0, its model counted from another zero: it is lifted.
    const under = (one) => one.hi[1] <= 0.25, all = solids.filter((one) => one.m !== "air"), deep = all.filter(under).length;
    return deep && deep * 3 <= all.length ? solids.filter((one) => !under(one)) : solids;
  };
  let solids = solidsOf(0.5);
  const full = solids.filter(({ m }) => m !== "air");
  if (!full.length) return { blocks: [], w: 0, d: 0, h: 0 };
  let lo = [0, 1, 2].map((i) => Math.min(...full.map((one) => one.lo[i]))), hi = [0, 1, 2].map((i) => Math.max(...full.map((one) => one.hi[i])));
  let size = hi.map((n, i) => Math.max(1, n - lo[i]));
  let fits = Math.min(room.w / size[0], room.h / size[1], room.d / size[2]);
  // A long thing drawn towards the viewer (an animal, a car, a ship) is turned a quarter, its front to the west: the plot is
  // deeper than wide only in front of it, and the lectern, south-west of it, then sees it from the side, head first. A dragon
  // drawn 30 blocks long came out a third of its size the other way.
  const across = Math.min(room.w / size[2], room.h / size[1], room.d / size[0]), turn = size[2] > size[0] * 1.25 && across >= fits;
  const from = turn ? (x, y, z) => [z, y, -x] : (x, y, z) => [x, y, z]; // a point of the turned sculpture -> where it was drawn
  if (turn) { [lo, hi] = [[-hi[2], lo[1], lo[0]], [-lo[2], hi[1], hi[0]]]; size = hi.map((n, i) => Math.max(1, n - lo[i])); fits = across; }
  const biggest = Math.max(...size);
  const k = Math.min(fits, biggest < least ? least / biggest : 1);
  // Made smaller, its thin pieces are made thicker: wings and legs half a block thick were lost on a dragon.
  if (k < 0.95) solids = solidsOf(0.55 / k);
  const [W, H, D] = size.map((n) => Math.max(1, Math.ceil(n * k - 0.01)));
  const mid = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2];
  const names = [...new Set(solids.map(({ m }) => m ?? part.m ?? fallback))], which = solids.map(({ m }) => names.indexOf(m ?? part.m ?? fallback));
  const air = names.indexOf("air");
  // Air inside the box of a solid shape hollows it out (the rooms of a building drawn as a sculpture, the inside of a cup):
  // it always cuts, however much it takes away. The rule below is for air round a thing.
  const enclosed = (one) => solids.some((other, j) => which[j] !== air && [0, 1, 2].every((a) => one.lo[a] >= other.lo[a] - 0.5 && one.hi[a] <= other.hi[a] + 0.5));
  const inner = solids.map((one, i) => which[i] === air && enclosed(one));
  // Which shape fills a point: the last one that has it, or -1 (also where air cuts).
  let cuts = air >= 0;
  const fill = (X, Y, Z) => {
    const [x, y, z] = from(X, Y, Z);
    for (let i = solids.length - 1; i >= 0; i -= 1) {
      const one = solids[i];
      if (which[i] === air && !cuts && !inner[i]) continue;
      if (x < one.lo[0] || x > one.hi[0] || y < one.lo[1] || y > one.hi[1] || z < one.lo[2] || z > one.hi[2]) continue;
      if (one.test(x, y, z)) return which[i] === air ? -1 : i;
    }
    return -1;
  };
  // "air" cuts a hole, a mouth, the inside of a cup; air that takes most of the sculpture away is a model's mistake (a "glow"
  // of air round a heart left only its plinth), and is let go.
  if (cuts) {
    let kept = 0, all = 0;
    for (let i = 0; i < W; i += 1) for (let j = 0; j < H; j += 1) for (let l = 0; l < D; l += 1) {
      const p = [mid[0] + (i + 0.5 - W / 2) / k, mid[1] + (j + 0.5) / k, mid[2] + (l + 0.5 - D / 2) / k];
      if (fill(...p) >= 0) kept += 1;
      cuts = false; if (fill(...p) >= 0) all += 1; cuts = true;
    }
    if (kept < all * 0.5) cuts = false;
  }
  const seen = new Set(); // shapes that are a block somewhere
  // Every block is looked at in 4×4×4 points, in eighths: the eighths that are full say whether it is a block, a slab or a stair.
  const cells = new Map(), key = (x, y, z) => `${x},${y},${z}`, F = [0.125, 0.375, 0.625, 0.875];
  for (let i = 0; i < W; i += 1) for (let j = 0; j < H; j += 1) for (let l = 0; l < D; l += 1) {
    const octants = new Array(8).fill(0), votes = new Map(), hits = new Set();
    let any = 0;
    for (let a = 0; a < 4; a += 1) for (let b = 0; b < 4; b += 1) for (let c = 0; c < 4; c += 1) {
      const x = mid[0] + (i + F[a] - W / 2) / k, y = mid[1] + (j + F[b]) / k, z = mid[2] + (l + F[c] - D / 2) / k;
      const hit = fill(x, y, z);
      if (hit < 0) continue;
      const m = which[hit];
      any += 1; octants[(a >> 1) + (b >> 1) * 2 + (c >> 1) * 4] += 1; votes.set(m, (votes.get(m) ?? 0) + 1); hits.add(hit);
    }
    if (any < 8) continue;
    const m = [...votes].reduce((best, one) => (one[1] > best[1] || (one[1] === best[1] && one[0] > best[0]) ? one : best))[0];
    const state = shaped(octants.map((n) => n >= 4), MATTER[names[m]] ?? MATTER.stone);
    if (!state) continue;
    cells.set(key(i, j, l), state);
    for (const hit of hits) if (which[hit] === m) seen.add(hit);
  }
  // A shape smaller than a block still leaves one, where its middle is: eyes, ears and noses were lost on small sculptures.
  solids.forEach((one, i) => {
    if (seen.has(i) || which[i] === air || one.ring) return;
    const c = one.lo.map((n, a) => (n + one.hi[a]) / 2), p = turn ? [-c[2], c[1], c[0]] : c;
    if (fill(...p) !== i) return; // painted over or cut away there
    const at = [Math.floor((p[0] - mid[0]) * k + W / 2), Math.floor((p[1] - mid[1]) * k), Math.floor((p[2] - mid[2]) * k + D / 2)];
    if (at[0] < 0 || at[0] >= W || at[1] < 0 || at[1] >= H || at[2] < 0 || at[2] >= D) return;
    cells.set(key(...at), (MATTER[names[which[i]]] ?? MATTER.stone)[0]);
  });
  // Nothing hangs in the air: a piece that touches nothing below comes down onto what is under it.
  settle(cells, key);
  // A sculpture that is a building (a house in a boot, a tower of glass) has rooms: they get floors and a ladder.
  const rooms = inside(cells, key, W, H, D, floor);
  // Inside, where nobody can see, it stays empty.
  const blocks = [];
  for (const [at, state] of cells) {
    const [x, y, z] = at.split(",").map(Number);
    const hidden = OPAQUE(state) && [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].every(([a, b, c]) => OPAQUE(cells.get(key(x + a, y + b, z + c))));
    if (!hidden) blocks.push([x - Math.floor(W / 2), y, z - Math.floor(D / 2), state]);
  }
  const shift = (cells) => cells.map(([x, z]) => [x - Math.floor(W / 2), z - Math.floor(D / 2)]);
  return { blocks, w: W, d: D, h: Math.max(0, ...blocks.map(([, y]) => y + 1)), rooms: rooms.map((one) => ({ ...one, cells: shift(one.cells) })) };
}

/**
 * The rooms of a carved sculpture: air walled in on every side at some height and roofed over (a cup or a bowl, open to the
 * sky, is not one). Every room stands on a block (the plinth under the lowest); one higher than five gets a floor every
 * four blocks and a ladder by its north wall, so that no storey of a building drawn as a sculpture is left without a floor.
 * Changes cells; returns [{ y, cells: [[x, z], ...] }]: the layer of every floor and the columns it covers.
 */
function inside(cells, key, W, H, D, floor) {
  const room = new Set();
  for (let j = 0; j < H; j += 1) {
    // Air that cannot be reached from the sides of the box at this height, going round blocks.
    const out = new Set(), todo = [];
    for (let i = 0; i < W; i += 1) for (let l = 0; l < D; l += 1) if ((i === 0 || l === 0 || i === W - 1 || l === D - 1) && !cells.has(key(i, j, l))) { out.add(`${i},${l}`); todo.push([i, l]); }
    while (todo.length) {
      const [i, l] = todo.pop();
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ni = i + a, nl = l + b;
        if (ni < 0 || nl < 0 || ni >= W || nl >= D || out.has(`${ni},${nl}`) || cells.has(key(ni, j, nl))) continue;
        out.add(`${ni},${nl}`); todo.push([ni, nl]);
      }
    }
    for (let i = 1; i < W - 1; i += 1) for (let l = 1; l < D - 1; l += 1) {
      if (cells.has(key(i, j, l)) || out.has(`${i},${l}`)) continue;
      let roofed = false;
      for (let up = j + 1; up < H && !roofed; up += 1) roofed = cells.has(key(i, up, l));
      if (!roofed) continue;
      // Down and up the column: the whole height of the room, from its floor to its ceiling.
      for (let down = j; down >= 0 && !cells.has(key(i, down, l)); down -= 1) room.add(key(i, down, l));
      for (let up = j + 1; up < H && !cells.has(key(i, up, l)); up += 1) room.add(key(i, up, l));
    }
  }
  // Rooms one by one: cells joined by a side.
  const made = [], seen = new Set();
  for (const start of room) {
    if (seen.has(start)) continue;
    const all = [], todo = [start];
    seen.add(start);
    while (todo.length) {
      const at = todo.pop(), [i, j, l] = at.split(",").map(Number);
      all.push([i, j, l]);
      for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const next = key(i + a, j + b, l + c); if (room.has(next) && !seen.has(next)) { seen.add(next); todo.push(next); } }
    }
    let low = Math.min(...all.map(([, j]) => j));
    const high = Math.max(...all.map(([, j]) => j));
    const columns = (j) => all.filter(([, y]) => y === j).map(([i, , l]) => [i, l]);
    if (all.length < 8 || high - low < 1 || columns(low).length < 4) continue; // a hollow in a statue, not a room
    // A floor a little over the plinth goes down to it: nobody climbs a doorstep of two blocks.
    if (low > 0 && low <= 3) { for (const [i, l] of columns(low)) for (let j = 0; j < low; j += 1) { cells.delete(key(i, j, l)); room.add(key(i, j, l)); all.push([i, j, l]); } low = 0; }
    made.push({ y: low - 1, cells: columns(low) });
    // A room with no way in, its door drawn into a wall behind the wall or left out: a doorway is cut to the nearest side,
    // the front before the others.
    const ways = [];
    if (!low) for (const [i, l] of columns(low)) for (const [a, b, last] of [[0, 1, 0], [-1, 0, 0.4], [1, 0, 0.4], [0, -1, 0.8]]) {
      if (room.has(key(i + a, low, l + b))) continue;
      let thick = 0;
      for (let n = 1; i + a * n >= 0 && i + a * n < W && l + b * n >= 0 && l + b * n < D; n += 1) if (cells.has(key(i + a * n, low, l + b * n)) || cells.has(key(i + a * n, low + 1, l + b * n))) thick = n;
      ways.push([thick + last + Math.abs(a ? l - D / 2 : i - W / 2) / 50, i, l, a, b, thick]);
    }
    const [, i0, l0, a, b, thick] = ways.sort((p, q) => p[0] - q[0])[0] ?? [];
    if (thick) for (let n = 1; n <= thick; n += 1) for (const up of [0, 1]) cells.delete(key(i0 + a * n, low + up, l0 + b * n));
    if (high - low < 5) continue;
    // Floors every four blocks, two blocks of air at least over the last one.
    const levels = [];
    for (let j = low + 4; j <= high - 2; j += 4) levels.push(j);
    for (const j of levels) { const over = columns(j); for (const [i, l] of over) cells.set(key(i, j, l), floor); made.push({ y: j, cells: over }); }
    // The ladder: in the northmost row of the room, as near its middle as it gets, against the wall north of it.
    const foot = columns(low).filter(([i, l]) => cells.has(key(i, low, l - 1)) || l === 0).sort((p, q) => p[1] - q[1] || Math.abs(p[0] - W / 2) - Math.abs(q[0] - W / 2))[0];
    if (!foot || !levels.length) continue;
    for (let j = low; j <= levels.at(-1); j += 1) if (!cells.has(key(foot[0], j, foot[1])) || cells.get(key(foot[0], j, foot[1])) === floor) cells.set(key(foot[0], j, foot[1]), "ladder[facing=south]");
  }
  return made;
}

/** A block out of which of its eighths are full: [x0y0z0, x1y0z0, x0y1z0, x1y1z0, x0y0z1, ...]. */
function shaped(eighths, [block, cut]) {
  const low = [0, 1, 4, 5].filter((i) => eighths[i]), high = [2, 3, 6, 7].filter((i) => eighths[i]), n = low.length + high.length;
  if (n >= 7) return block;
  if (n <= 1) return null;
  if (!cut) return n >= 4 ? block : null;
  // Two eighths of one half that share a side: the stair rises on that side.
  const side = (list) => {
    if (list.length !== 2) return null;
    const [a, b] = list.map((i) => [i & 1, (i >> 2) & 1]);
    if (a[0] === b[0]) return a[0] ? "east" : "west";
    if (a[1] === b[1]) return a[1] ? "south" : "north";
    return null;
  };
  if (low.length === 4 && high.length <= 1) return `${slab(cut)}[type=bottom]`;
  if (high.length === 4 && low.length <= 1) return `${slab(cut)}[type=top]`;
  if (low.length === 4 && side(high)) return `${stairs(cut)}[facing=${side(high)}]`;
  if (high.length === 4 && side(low)) return `${stairs(cut)}[facing=${side(low)},half=top]`;
  if (low.length >= 3 && !high.length) return `${slab(cut)}[type=bottom]`;
  if (high.length >= 3 && !low.length) return `${slab(cut)}[type=top]`;
  return n >= 4 ? block : null;
}

/** Brings every piece that hangs in the air down until it rests on the ground (y 0) or on another piece. */
function settle(cells, key) {
  const pieces = [], seen = new Set();
  for (const start of cells.keys()) {
    if (seen.has(start)) continue;
    const piece = [], todo = [start];
    seen.add(start);
    while (todo.length) {
      const at = todo.pop(), [x, y, z] = at.split(",").map(Number);
      piece.push([x, y, z]);
      for (let a = -1; a <= 1; a += 1) for (let b = -1; b <= 1; b += 1) for (let c = -1; c <= 1; c += 1) {
        const next = key(x + a, y + b, z + c);
        if (cells.has(next) && !seen.has(next)) { seen.add(next); todo.push(next); }
      }
    }
    pieces.push(piece);
  }
  const resting = new Set();
  const grounded = (piece) => piece.some(([, y]) => y === 0);
  for (const piece of pieces) if (grounded(piece)) for (const [x, y, z] of piece) resting.add(key(x, y, z));
  const touches = (piece, drop) => piece.some(([x, y, z]) => y - drop === 0 || [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => [-1, 0, 1].some((c) => resting.has(key(x + a, y - drop + b, z + c))))));
  const loose = pieces.filter((piece) => !grounded(piece)).sort((p, q) => Math.min(...p.map(([, y]) => y)) - Math.min(...q.map(([, y]) => y)));
  for (const piece of loose) {
    const bottom = Math.min(...piece.map(([, y]) => y));
    let drop = 0;
    while (drop < bottom && !touches(piece, drop)) drop += 1;
    if (!drop) { for (const [x, y, z] of piece) resting.add(key(x, y, z)); continue; }
    const states = piece.map(([x, y, z]) => cells.get(key(x, y, z)));
    for (const [x, y, z] of piece) cells.delete(key(x, y, z));
    piece.forEach(([x, y, z], i) => { if (!cells.has(key(x, y - drop, z))) cells.set(key(x, y - drop, z), states[i]); resting.add(key(x, y - drop, z)); });
  }
}

/**
 * A sculpture on a plinth of the style's stone with lights at its corners, its middle at cx, cz on the ground y. room: the
 * most it may take with its plinth; step: a ring of stairs round the plinth (the small ones beside a house have no room for
 * it). Returns its box on the ground and the place in front of it, or null if nothing fits.
 */
const within = (room) => ({ w: room.w - 2, d: room.d - 2, h: room.h - 1 }); // what a sculpture may take of its room: the plinth takes the rest
function statue(g, s, part, cx, cz, y, room, least = 0, { step = true, made = carve(part, within(room), least, STATUE[s.name] ?? "stone", s.floor) } = {}) {
  if (!made.blocks.length) return null;
  for (const one of made.rooms ?? []) for (const [x, z] of one.cells) noteRoom("sculpture", cx + x, cz + z, cx + x, cz + z, y + 1 + one.y);
  const x0 = cx - Math.floor(made.w / 2) - 1, x1 = x0 + made.w + 1, z0 = cz - Math.floor(made.d / 2) - 1, z1 = z0 + made.d + 1;
  const base = g.mix(s.base, 40);
  // The plinth: one block of stone, and a step of stairs round it.
  g.fill(x0, y, z0, x1, y, z1, (x, yy, z) => base(x, yy, z));
  g.fill(x0, y - 1, z0, x1, y - 1, z1, (x, yy, z) => base(x, yy, z));
  if (step) for (let x = x0 - 1; x <= x1 + 1; x += 1) for (let z = z0 - 1; z <= z1 + 1; z += 1) {
    if (x >= x0 && x <= x1 && z >= z0 && z <= z1) continue;
    if ((x < x0 || x > x1) && (z < z0 || z > z1)) { g.put(x, y, z, `${slab(s.baseCut)}[type=bottom]`); continue; }
    g.put(x, y, z, `${stairs(s.baseCut)}[facing=${x < x0 ? "east" : x > x1 ? "west" : z < z0 ? "south" : "north"}]`);
  }
  // No room for a step round it: the edge of the plinth is the step, when there is a room to go into.
  else if (made.rooms?.length) for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) if ((x === x0 || x === x1) !== (z === z0 || z === z1)) g.set(x, y, z, `${stairs(s.baseCut)}[facing=${x === x0 ? "east" : x === x1 ? "west" : z === z0 ? "south" : "north"}]`);
  for (const [x, yy, z, state] of made.blocks) g.set(cx + x, y + 1 + yy, cz + z, state);
  // A light at every corner of the plinth, where the sculpture leaves room.
  const light = s.hang === "chochin_white" || s.hang === "chochin_red" ? s.hang : s.hang === "end_rod" ? "end_rod" : s.hang === "sea" ? "sea" : s.hang === "soul_lantern" ? "soul_lantern" : "lantern";
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) if (g.empty(x, y + 1, z)) lantern(g, x, y + 1, z, light, false);
  const ring = step ? 1 : 0;
  return { x0: x0 - ring, z0: z0 - ring, x1: x1 + ring, z1: z1 + ring, top: y + made.h, door: [cx, y, z1 + 1 + ring] };
}

// ---------- A part turned a quarter round ----------

// Where every side goes when a part is turned: "left" turns a door that looks south to the east, "right" to the west.
const QUARTER = { left: { north: "west", west: "south", south: "east", east: "north" }, right: { north: "east", east: "south", south: "west", west: "north" } };
/** A state turned a quarter round: its facing, its axis and the sides it joins turn, the rest stays; the order of its words is kept alphabetical, as everywhere here. */
function turned(state, way) {
  if (!state || !state.includes("[")) return state;
  const map = QUARTER[way];
  return state.replace(/\[(.*)\]$/, (_, props) => `[${props.split(",").map((pair) => {
    const [k, v] = pair.split("=");
    if (k === "facing") return `facing=${map[v] ?? v}`;
    if (k === "axis") return `axis=${v === "x" ? "z" : v === "z" ? "x" : v}`;
    return map[k] ? `${map[k]}=${v}` : pair;
  }).sort().join(",")}]`);
}

/**
 * A house beside the main one that faces the path: built looking south in a grid of its own, then turned. box: the
 * columns it may take with its eaves; way "left" puts its door on the east side of the box, "right" on the west.
 * Returns its door on the ground, or null when the box is too small for a room inside.
 */
function sideHouse(g, s, part, box, way, keep) {
  const wl = box.z1 - box.z0 - 1, dl = box.x1 - box.x0 - 1; // its front runs along z, its depth along x
  if (wl < 7 || dl < 7) return null;
  // In the middle of its box; the one on the west at the north end of it, one storey high and with its roof hipped, not a
  // gable: it stands right before the lectern, and a tall gable end there hid the main house.
  const west = way === "left", own = new Grid(g.seed + 7), hw = Math.min(wl, part.w ?? 9), shift = west ? 0 : Math.floor((wl - hw) / 2);
  const roof = part.roof ?? s.roofs, low = west ? { floors: 1, roof: roof === "gable" ? "hip" : roof } : { floors: Math.min(part.floors ?? 1, 2) };
  const outer = rooms;
  rooms = outer ? [] : null; // its rooms are in the coordinates of its own grid: turned below with it
  const made = house(own, s, { ...part, type: "house", w: hw, d: Math.min(dl, Math.max(7, part.d ?? 7)), ...low }, 1, 1, 0, { roof: low.roof ?? roof });
  const mine = rooms;
  rooms = outer;
  const at = (lx, lz) => (way === "left" ? [box.x0 + lz, box.z0 + shift + hw + 1 - lx] : [box.x1 - lz, box.z0 + shift + lx]);
  for (const one of mine ?? []) noteRoom(one.kind, ...at(one.x0, one.z0), ...at(one.x1, one.z1), one.y);
  for (const [cell, { state }] of own.cells) {
    const [lx, y, lz] = cell.split(",").map(Number), [x, z] = at(lx, lz);
    if (keep(x, z) && y >= 0) continue; // the path stays clear
    if (x >= box.x0 && x <= box.x1 && z >= box.z0 && z <= box.z1) g.set(x, y, z, turned(state, way));
    else if (state && y >= 0) g.put(x, y, z, turned(state, way));
  }
  const [dx, , dz] = made.door, [x, z] = at(dx, dz);
  return [x, 0, z];
}

// ---------- The plot ----------

/** Every block of a plan: [[x, y, z, state], ...] in the order they should appear. */
export function build(given, { rooms: list = null } = {}) {
  rooms = list;
  try { return plot(given); } finally { rooms = null; }
}
function plot(given) {
  const seed = hash(JSON.stringify(given)) % 100000, g = new Grid(seed);
  const plan = JSON.parse(JSON.stringify(given)); // sizes are fitted below: the plan that was asked for stays as it was
  const s = { ...STYLE[plan.style] ?? STYLE.medieval, name: plan.style };
  const parts = plan.parts, has = (type) => parts.some((p) => p.type === type);
  // What the plot is for: the first building or sculpture of the plan (src/plan.js puts it first). A sculpture may lead with
  // a house beside it: «сердце», then «добавь домик».
  const first = parts.find((p) => BUILDINGS.includes(p.type) || p.type === "sculpture");
  const main = first && first.type !== "sculpture" ? first : null, lead = first?.type === "sculpture" ? first : null;
  // Other buildings beside the main one stand in front of it, to the left and the right of the path: the main one keeps
  // to the back and leaves them the room a house needs.
  const beside = parts.filter((p) => p !== main && BUILDINGS.includes(p.type) && p.type !== "castle" && p.type !== "tower").length;
  const used = new Set(); // columns taken: "x,z"
  const take = (x0, z0, x1, z1) => { for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) used.add(`${x},${z}`); };
  const free = (x0, z0, x1, z1) => { for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) if (x < 0 || z < 0 || x >= W || z >= D || used.has(`${x},${z}`)) return false; return true; };

  // ---- The ground ----
  const groundName = plan.ground ?? (has("rock") ? "rock" : null);
  const ground = g.mix(GROUND[groundName] ?? s.ground, 1);
  g.fill(0, -1, 0, W - 1, -1, D - 1, ground);
  const rim = g.mix(s.base, 2);
  for (let x = 0; x < W; x += 1) for (let z = 0; z < D; z += 1) if (x === 0 || z === 0 || x === W - 1 || z === D - 1) g.set(x, -1, z, rim(x, -1, z));

  // ---- Where the main building stands ----
  const wide = main?.type === "castle" || main?.type === "atrium" || main?.type === "pyramid";
  const front = beside > 0 || parts.some((p) => ["pond", "torii", "gate", "bridge", "garden", "lanterns", "fountain", "sculpture"].includes(p.type));
  let y0 = 0, door = [MID, 0, D - 1], mainBox = null, stepsEnd = 0; // stepsEnd: the row before the steps of a cliff
  const placeAt = (at, w, d, margin = 1) => {
    const cx = { west: margin, nw: margin, sw: margin, east: W - margin - w, ne: W - margin - w, se: W - margin - w }[at] ?? Math.floor((W - w) / 2);
    const cz = { north: margin, nw: margin, ne: margin, south: D - margin - d - 2, sw: D - margin - d - 2, se: D - margin - d - 2 }[at] ?? (wide || !front ? Math.floor((D - d) / 2) - (wide ? 0 : 1) : margin + 1);
    return [Math.max(margin, Math.min(W - margin - w, cx)), Math.max(margin, Math.min(D - margin - d, cz))];
  };
  // A cliff under it, when the plan wants one: rock with grass on top, a stair cut into its front.
  const rockHeight = groundName === "rock" && main ? (main.type === "castle" ? 4 : 5) : 0;

  if (main?.type === "tower") main.w = Math.max(7, main.w ?? 5); // alone, a tower of five looks like a chimney
  const mainSize = main ? {
    castle: [Math.max(16, main.w ?? 18), Math.max(14, main.d ?? 16)], atrium: [main.w, main.d], house: [main.w, main.d], pagoda: [(main.w ?? 7) + 4, (main.w ?? 7) + 4], tower: [(main.w ?? 5) + 2, (main.w ?? 5) + 2],
    dome: [(main.w ?? 9) + 2, (main.w ?? 9) + 2], pyramid: [main.w ?? 15, main.w ?? 15]
  }[main.type] : null;
  if (main) {
    // A castle keeps three blocks from the rim: its corner towers stand out over its walls with their roofs, and one cut by
    // the edge of the plot looked unfinished.
    // A house with a tower at its corner too: the tower's own back wall fell off the plot.
    const towered = parts.some((p) => p !== main && p.type === "tower");
    const ov = main.type === "house" || main.type === "atrium" ? Math.max((s.overhang ?? 1) + 1, towered ? 3 : 0) : main.type === "castle" ? 3 : 1;
    let [w, d] = mainSize;
    w = Math.min(w, W - ov * 2); d = Math.min(d, D - ov * 2 - (rockHeight ? rockHeight + 1 : main.type === "castle" ? 0 : 3)); // on a cliff, room for the steps
    if (rockHeight && main.type === "pyramid") main.w = w = d = Math.min(w, d);
    // With houses beside it the main one keeps to the back, its eaves over the rim, and leaves the front to them.
    if (beside && main.type === "house") { w = Math.min(w, X(13)); d = Math.min(d, Z(7)); main.at = "north"; }
    // With sculptures beside it and no houses, it keeps to the back on the left and leaves them the east side: the lectern
    // sees that side whole, while the south-east corner hides behind the gallery board and the south-west one is right
    // before it (a statue there filled the view).
    const aside = !beside && !main.at && parts.some((p) => p.type === "sculpture") && ["house", "tower", "pagoda", "dome"].includes(main.type);
    if (aside) { if (main.type === "house") w = Math.min(w, X(9)); main.at = "nw"; }
    if (main.type === "house" || main.type === "atrium") { main.w = w; main.d = d; }
    let [x0, z0] = placeAt(main.at, w, d, ov);
    if (beside && main.type === "house") z0 = Math.max(1, ov - 1);
    if (aside) { x0 = Math.max(1, ov - 1); z0 = Math.max(1, ov - 1); }
    if (rockHeight) z0 = Math.max(1, Math.min(z0, D - 2 - d - rockHeight)); // room for the steps down its front
    mainBox = { x0, z0, x1: x0 + w - 1, z1: z0 + d - 1 };
    if (rockHeight) {
      // The cliff: a little wider than what stands on it, its sides broken and steep.
      const pad = parts.some((p) => p.type === "tower" && p !== main) ? 5 : 2, rx0 = Math.max(0, x0 - pad), rz0 = Math.max(0, z0 - pad), rx1 = Math.min(W - 1, mainBox.x1 + pad), rz1 = Math.min(D - 1, mainBox.z1 + pad);
      const rock = g.mix({ stone: 4, andesite: 2, cobblestone: 1, tuff: 1, mossy_cobblestone: 1 }, 14);
      for (let x = rx0; x <= rx1; x += 1) for (let z = rz0; z <= rz1; z += 1) {
        const edge = Math.min(x - rx0, rx1 - x, z - rz0, rz1 - z), drop = edge === 0 ? 2 + Math.floor(g.chance(x, 0, z, 15) * 2) : edge === 1 ? Math.floor(g.chance(x, 1, z, 16) * 2) : 0;
        const top = rockHeight - 1 - drop;
        for (let yy = 0; yy <= top; yy += 1) g.set(x, yy, z, yy === top && drop < 2 ? (s.name === "nether" ? "crimson_nylium" : s.name === "ice" ? "snow_block" : s.name === "desert" ? "sand" : "grass_block") : rock(x, yy, z));
      }
      // Steps up the front, the last one right before the door (or before the steps of a raised house).
      const sx = Math.floor((x0 + mainBox.x1) / 2), sz0 = mainBox.z1 + (s.raised && (main.type === "house" || main.type === "atrium") ? 2 : 1);
      for (const dx of [-1, 0, 1]) {
        if (sz0 > mainBox.z1 + 1) { g.fill(sx + dx, 0, sz0 - 1, sx + dx, rockHeight - 1, sz0 - 1, rock); g.fill(sx + dx, rockHeight, sz0 - 1, sx + dx, rockHeight + 2, sz0 - 1, null); }
        for (let i = 0; i < rockHeight && sz0 + i < D; i += 1) {
          const sz = sz0 + i;
          g.fill(sx + dx, 0, sz, sx + dx, rockHeight - 2 - i, sz, rock); g.set(sx + dx, rockHeight - 1 - i, sz, `${stairs(s.baseCut)}[facing=north]`);
          for (let yy = rockHeight - i; yy <= rockHeight + 2; yy += 1) g.set(sx + dx, yy, sz, null);
        }
      }
      stepsEnd = Math.min(D - 1, sz0 + rockHeight);
      take(rx0, rz0, rx1, Math.min(D - 1, rz1 + 1)); take(sx - 1, sz0, sx + 1, stepsEnd);
      y0 = rockHeight;
    }
    take(x0 - ov, z0 - ov, mainBox.x1 + ov, mainBox.z1 + ov);
    const cx = Math.floor((x0 + mainBox.x1) / 2), cz = Math.floor((z0 + mainBox.z1) / 2);
    if (main.type === "house") door = house(g, s, main, x0, z0, y0).door;
    else if (main.type === "atrium") {
      const court = [x0 + 4, z0 + 4, mainBox.x1 - 4, mainBox.z1 - 4];
      door = house(g, s, { ...main, floors: 1 }, x0, z0, y0, { roof: main.roof && main.roof !== "flat" ? "hip" : main.roof ?? "hip", court }).door;
      // The court: a tree in the middle, water and a path around it.
      const [qx, qz] = [Math.floor((court[0] + court[2]) / 2), Math.floor((court[1] + court[3]) / 2)];
      g.fill(court[0], y0 - 1, court[1], court[2], y0 - 1, court[3], (x, yy, z) => ((x + z) % 2 ? "moss_block" : "grass_block"));
      for (const [a, b] of [[court[0], court[1]], [court[2], court[1]], [court[0], court[3]], [court[2], court[3]]]) g.set(a, y0 - 1, b, "water");
      tree(g, qx, y0, qz, s.tree === "pine" ? "sakura" : s.tree, 3);
      const up = s.raised ? 1 : 0; // the way through the south wing keeps its floor
      for (let z = court[3] + 1; z <= mainBox.z1; z += 1) for (let yy = y0 + up; yy <= y0 + 2 + up; yy += 1) g.set(qx, yy, z, null);
    } else if (main.type === "castle") {
      const keep = castle(g, s, main, x0, z0, w, d, y0, { tower: main.roof === "cone" || s.name === "fantasy" || s.name === "ice" ? "cone" : main.roof === "flat" ? "flat" : "battlement", keep: main.roof && main.roof !== "cone" ? main.roof : "battlement" });
      door = [Math.floor((x0 + mainBox.x1) / 2), y0, mainBox.z1 + 1];
      void keep;
    } else if (main.type === "tower") { tower(g, s, main, cx, cz, y0); door = [cx, y0, cz + Math.ceil((main.w ?? 5) / 2) + 1]; }
    else if (main.type === "pagoda") { pagoda(g, s, main, cx, cz, y0); door = [cx, y0, cz + Math.floor((main.w ?? 7) / 2) + 2]; }
    else if (main.type === "dome") { dome(g, s, main, cx, cz, y0); door = [cx, y0, cz + Math.ceil((main.w ?? 9) / 2) + 1]; }
    else if (main.type === "pyramid") { pyramid(g, s, main, cx, cz, y0); door = [cx, y0, cz + Math.floor((main.w ?? 15) / 2) + 2]; }
    // Nothing of it hangs over the steps up the cliff or lies on them.
    if (stepsEnd) for (let i = 0; i < rockHeight; i += 1) for (const dx of [-1, 0, 1]) for (const up of [0, 1]) g.set(Math.floor((x0 + mainBox.x1) / 2) + dx, rockHeight - i + up, stepsEnd - rockHeight + i, null);
  }

  if (lead) {
    // A sculpture alone stands in the middle, towards the back; with others beside it, a little smaller; with houses beside
    // it, at the back, so that they find room on both sides of the path in front of it.
    const others = parts.filter((p) => p.type === "sculpture").length > 1, houses = parts.some((p) => BUILDINGS.includes(p.type));
    // Alone, it may take all of the plot and is made at least 16 blocks big: the bigger, the more of its shapes are seen
    // (a dragon of 10 blocks was a red lump from the lectern). It keeps to the back and leaves the front to the rest.
    if (!others && !houses) {
      const room = { w: W - 2, d: D - 2, h: TOP }, carved = carve(lead, within(room), LEAST, STATUE[s.name] ?? "stone", s.floor);
      const made = statue(g, s, lead, MID, Math.min(Math.floor(D / 2), Math.max(Z(8), 2 + Math.floor(carved.d / 2))), 0, room, LEAST, { made: carved });
      if (made) { take(made.x0, made.z0, made.x1, made.z1); door = made.door; mainBox = made; }
    } else {
      const room = houses ? { w: X(12), d: Z(9), h: TOP - 2 } : { w: X(12), d: Z(10), h: TOP - 1 };
      // With other sculptures it keeps a little to the west, so that they find room on the east side.
      const made = statue(g, s, lead, houses ? MID : X(8), Z(6), 0, room, X(8));
      if (made) { take(made.x0, made.z0, made.x1, made.z1); door = made.door; mainBox = made; }
    }
  }

  // ---- Other buildings and sculptures, beside the main one ----
  // Every one takes a free square of the plot: a house there is never shrunk below the size it needs to have a room inside,
  // and what finds no room is left out rather than built into another.
  const corner = (at, w, d) => {
    const x = { west: 0, nw: 0, sw: 0, east: W - w, ne: W - w, se: W - w, north: Math.floor((W - w) / 2), south: Math.floor((W - w) / 2), center: Math.floor((W - w) / 2) }[at] ?? 0;
    const z = { north: 0, nw: 0, ne: 0, south: D - d, sw: D - d, se: D - d, west: Math.floor((D - d) / 2) + 2, east: Math.floor((D - d) / 2) + 2, center: Math.floor((D - d) / 2) }[at] ?? D - d;
    return [Math.max(0, Math.min(W - w, x)), Math.max(0, Math.min(D - d, z))];
  };
  const SPOTS = ["sw", "se", "west", "east", "nw", "ne"];
  const near = { ...s, overhang: 1 }; // side buildings keep their eaves short: there is little room
  // Houses beside the main one stand in front of it on both sides of the path, their doors to the path: the east side
  // first, as the lectern looks in from the south-west.
  const sides = [];
  const keepPath = (x) => Math.abs(x - MID) <= 1, SIDE = X(8) + 1; // the width of the box of a house beside the path
  for (const part of parts) {
    if (part === main || !mainBox || !(part.type === "house" || part.type === "atrium") || sides.length >= 2) continue;
    const wanted = /w/.test(part.at ?? "") ? "west" : /e/.test(part.at ?? "") ? "east" : null;
    const side = [wanted, "east", "west"].find((one) => one && !sides.includes(one));
    let top = 0;
    for (let z = 0; z < D; z += 1) for (let x = side === "east" ? W - SIDE : 0; x <= (side === "east" ? W - 1 : SIDE - 1); x += 1) if (used.has(`${x},${z}`)) top = z + 1;
    const box = side === "east" ? { x0: W - SIDE, z0: top, x1: W - 1, z1: D - 2 } : { x0: 0, z0: top, x1: SIDE - 1, z1: D - 2 };
    if (!free(box.x0, box.z0, box.x1, box.z1)) continue;
    const door = sideHouse(g, near, part, box, side === "east" ? "right" : "left", (x) => keepPath(x));
    if (!door) continue;
    sides.push(side);
    take(box.x0, box.z0, box.x1, box.z1);
    part.placed = true;
    // A way of stones from its door to the path.
    const pathMix = g.mix(s.path, 26);
    for (let x = Math.min(door[0], MID); x <= Math.max(door[0], MID); x += 1) if (!keepPath(x)) { if (g.empty(x, 0, door[2])) g.set(x, -1, door[2], pathMix(x, -1, door[2])); used.add(`${x},${door[2]}`); } // no lamp on it
  }
  const gates = new Set(); // where a wall round the plot stays open
  for (const part of parts) {
    if (part === main || part.placed || !BUILDINGS.includes(part.type) || part.type === "castle") continue;
    if (part.type === "tower" && mainBox) {
      // A tower stands at a corner of the main building, touching it, where that corner is free of other towers.
      // Its door looks away from the house, so that corner first where there is ground before the door.
      // On a castle it takes the place of the tower that stands there, higher, with its door to the yard.
      const fort = main?.type === "castle", at4 = (x, z, way, yard) => [mainBox[x], mainBox[z], fort ? yard : way];
      const corners = { nw: at4("x0", "z0", "west", [1, 1]), ne: at4("x1", "z0", "east", [-1, 1]), sw: at4("x0", "z1", "south", [1, -1]), se: at4("x1", "z1", "south", [-1, -1]) };
      const open = (one) => { const [x, z, way] = corners[one], [a, b] = SIDES[way] ?? [0, 0]; return x + a * 4 >= 0 && x + a * 4 < W && z + b * 4 < D; };
      // The stairs of a house of more storeys go up along its west wall: its towers stand on the east side.
      const east = main?.type === "house" && main.floors > 1, wish = east ? part.at?.replace("w", "e") : part.at;
      const left = [wish, "nw", "ne", "sw", "se"].filter((one) => corners[one] && !(east && one.includes("w")) && !used.has(`tower${one}`)), at = left.find(open);
      if (at && main && !(main.type === "pagoda" || main.type === "dome" || main.type === "pyramid")) {
        const [x, z, way] = corners[at];
        used.add(`tower${at}`);
        tower(g, s, { ...part, w: fort ? 5 : Math.min(part.w ?? 5, 5), floors: Math.max(part.floors ?? 3, (main.floors ?? 1) + 2) }, x, z, y0, undefined, way);
        if (!rockHeight) take(x - 4, z - 4, x + 4, z + 4);
        continue;
      }
    }
    // With a row free on every side, and two in front: the step before the door and where one comes from.
    const around = (n) => Math.floor(n / 2) * 2 + 1;
    const sizes = part.type === "house" || part.type === "atrium" ? [[Math.min(part.w ?? 9, X(9)), Math.min(part.d ?? 7, Z(7))], [7, 7], [7, 6]].map(([w, d]) => [w + 2, d + 3])
      : part.type === "tower" ? [[around(part.w ?? 5) + 2, around(part.w ?? 5) + 3], [7, 8]] : part.type === "pagoda" ? [[9, 9]] : part.type === "dome" ? [[9, 10]] : [[7, 7]];
    let placed = false;
    for (const [w, d] of sizes) {
      for (const at of [part.at, ...SPOTS].filter(Boolean)) {
        const [x0, z0] = corner(at, w, d);
        if (!free(x0, z0, x0 + w - 1, z0 + d - 1)) continue;
        take(x0, z0, x0 + w - 1, z0 + d - 1);
        const cx = x0 + Math.floor(w / 2), cz = z0 + Math.floor(w / 2);
        if (z0 + d >= D) for (const dx of [-1, 0, 1]) gates.add(cx + dx); // its door is at the edge of the plot
        if (part.type === "house" || part.type === "atrium") house(g, near, { ...part, type: "house", w: w - 2, d: d - 3, floors: Math.min(part.floors ?? 1, 2) }, x0 + 1, z0 + 1, 0);
        else if (part.type === "tower") tower(g, s, { ...part, w: w - 2 }, cx, cz, 0);
        else if (part.type === "pagoda") pagoda(g, s, { ...part, w: 5 }, cx, cz, 0);
        else if (part.type === "dome") dome(g, s, { ...part, w: 7 }, cx, cz, 0);
        else if (part.type === "pyramid") pyramid(g, s, { ...part, w: 7 }, cx, cz, 0);
        placed = true;
        break;
      }
      if (placed) break;
    }
  }
  // Sculptures beside the main part: the back and the east first, where the lectern sees them whole without their hiding
  // anything; the south-east hides behind the gallery board, the south-west stands right before the lectern: those last,
  // and the south-west only for a small one, whatever the model asked.
  const BESIDE = ["ne", "east", "nw", "north", "west", "se", "sw"];
  for (const part of parts) {
    if (part.type !== "sculpture" || part === lead) continue;
    // Carved first, to know how much room it needs; then put where it fits, smaller if it must be: a sculpture asked for
    // and left out was worse than a small one. Never on the way from the door. A plinth without a ring of stairs: at 6 by 5
    // the eyes and ears were lost.
    const onPath = (x0, z0, x1, z1) => x1 >= door[0] - 1 && x0 <= door[0] + 1 && z1 >= door[2];
    find: for (const room of [{ w: X(9), d: Z(7), h: X(14) }, { w: X(8), d: Z(6), h: X(12) }, { w: 9, d: 7, h: 14 }, { w: 6, d: 5, h: 11 }, { w: 5, d: 4, h: 9 }, { w: 4, d: 3, h: 7 }]) {
      const made = carve(part, room, 0, STATUE[s.name] ?? "stone", s.floor);
      if (!made.blocks.length) break;
      const w = made.w + 2, d = made.d + 2;
      const wish = ["sw", "se", "south"].includes(part.at) ? null : part.at;
      for (const at of [wish, ...BESIDE].filter(Boolean)) {
        if (at === "sw" && made.h > 5) continue;
        const [x0, z0] = corner(at, w, d);
        if (!free(x0, z0, x0 + w - 1, z0 + d - 1) || onPath(x0, z0, x0 + w - 1, z0 + d - 1)) continue;
        take(x0, z0, x0 + w - 1, z0 + d - 1);
        statue(g, s, part, x0 + 1 + Math.floor(made.w / 2), z0 + 1 + Math.floor(made.d / 2), 0, { w: room.w + 2, d: room.d + 2, h: room.h + 1 }, 0, { step: false, made });
        break find;
      }
    }
  }

  // ---- The path from the visitors to the door ----
  const pathMix = g.mix(s.path, 17), px = door[0];
  const pathFrom = Math.min(D - 1, Math.max(door[2], stepsEnd));
  const stepping = s.name === "japanese" || s.name === "sakura";
  for (let z = pathFrom; z < D; z += 1) for (const dx of [-1, 0, 1]) {
    const x = px + dx;
    if (x < 0 || x >= W || (rockHeight && used.has(`${x},${z}`) && z < pathFrom)) continue;
    if (g.get(x, -1, z) && !g.has(x, 0, z)) g.set(x, -1, z, stepping && dx === 0 && z % 2 === 0 ? s.stones : pathMix(x, -1, z));
    used.add(`${x},${z}`);
  }
  const pathEnd = pathFrom;

  // ---- Water: a pond beside the path, or under a bridge on it ----
  const pondPart = parts.find((p) => p.type === "pond"), bridgePart = has("bridge");
  if (pondPart || bridgePart || groundName === "water") {
    let pw = groundName === "water" ? X(9) : Math.min(pondPart?.w ?? 6, X(9));
    const pd = groundName === "water" ? Math.max(3, D - pathEnd - 2) : Math.min(pondPart?.d ?? 4, Z(6));
    // Water only where nothing stands: beside the path, the side asked for first, narrower if it must be, and further
    // from the door if the eaves of the house come down to its first rows (without that a bridge was left out).
    let zTop = 0, zEnd = 0, x0 = null;
    const dry = (a, b) => { for (let x = a - 1; x <= b + 1; x += 1) for (let z = zTop - 1; z <= zEnd + 1; z += 1) if (Math.abs(x - px) > 1 && (x < 1 || x > W - 2 || used.has(`${x},${z}`))) return false; return true; };
    find: for (let top = Math.max(pathEnd + 1, D - 2 - pd); top <= D - 4; top += 1) {
      zTop = top; zEnd = Math.min(D - 2, top + pd - 1);
      for (const width of [pw, pw - 2, 4]) {
        const west = Math.max(1, px - 3 - width + 1), east = px + 3, wanted = pondPart?.at?.includes("w") || pondPart?.at === "west";
        const tries = bridgePart ? [px - Math.floor(width / 2)] : wanted ? [west, east] : [east, west];
        x0 = tries.find((a) => a + width - 1 <= W - 2 && (bridgePart ? a - 1 >= 1 : a > px + 1 || a + width - 1 < px - 1) && dry(a, a + width - 1)) ?? null;
        if (x0 !== null) { pw = width; break find; }
      }
    }
    if (x0 !== null) {
      const x1 = Math.min(W - 2, x0 + pw - 1), z1 = zEnd;
      // A pond with a ragged shore, or for a modern house a pool with a straight white rim.
      const inPond = s.modern ? (x, z) => x >= x0 && x <= x1 && z >= zTop && z <= z1 : (x, z) => { const rx = (x1 - x0) / 2 + 0.6, rz = (z1 - zTop) / 2 + 0.6, mx = (x0 + x1) / 2, mz = (zTop + z1) / 2; return ((x - mx) / rx) ** 2 + ((z - mz) / rz) ** 2 <= 1; };
      const edge = s.modern ? () => "smooth_quartz" : g.mix({ [s.stones]: 3, mossy_cobblestone: 1, [s.base ? Object.keys(s.base)[0] : "stone"]: 1 }, 18);
      for (let x = x0 - 1; x <= x1 + 1; x += 1) for (let z = zTop - 1; z <= z1 + 1; z += 1) {
        if (x < 1 || x > W - 2 || z < 1 || z > D - 2) continue;
        if (!bridgePart && Math.abs(x - px) <= 1) continue;
        if (inPond(x, z)) {
          const deep = [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => inPond(x + a, z + b));
          g.set(x, -3, z, s.name === "nether" ? "magma_block" : s.modern ? "white_concrete" : "clay"); g.set(x, -2, z, deep || s.modern ? (s.name === "nether" ? "lava" : "water") : (s.name === "nether" ? "blackstone" : "gravel")); g.set(x, -1, z, s.name === "nether" ? "lava" : "water");
          g.set(x, 0, z, s.name !== "nether" && !s.modern && g.chance(x, 0, z, 19) < 0.12 ? "lily_pad" : null);
          if (deep && g.chance(x, -2, z, 20) < 0.3 && s.name !== "nether" && !s.modern) g.set(x, -2, z, "seagrass");
          used.add(`${x},${z}`);
        } else if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => inPond(x + a, z + b)) && !used.has(`${x},${z}`)) {
          g.set(x, -1, z, edge(x, -1, z));
          if (!s.modern && g.chance(x, 0, z, 22) < 0.25) g.put(x, 0, z, g.chance(x, 1, z, 23) < 0.5 && slabOf(s.stones) ? slabOf(s.stones) : s.name === "nether" ? "crimson_roots" : "sugar_cane");
        }
      }
      // A bridge that arches over the water.
      if (bridgePart) {
        const zs = []; for (let z = zTop - 1; z <= z1 + 1; z += 1) zs.push(z);
        const mid = (zTop + z1) / 2;
        for (const z of zs) for (const dx of [-1, 0, 1]) {
          const lift = Math.abs(z - mid) < 1 ? 1 : 0, x = px + dx;
          g.set(x, -1 + lift, z, lift ? `${slab(s.wood)}[type=bottom]` : planks(s.wood));
          if (lift) g.set(x, -1, z, null);
          if (Math.abs(dx) === 1) { g.set(x, lift, z, `${s.wood}_fence[north=true,south=true]`); }
        }
        const rail = s.name === "japanese" || s.name === "sakura" ? "red" : null;
        if (rail) for (const z of [zs[0], zs.at(-1)]) for (const dx of [-1, 1]) g.set(px + dx, 1, z, "chochin_red");
      }
    }
  }

  // ---- A torii or a gate over the path, near the visitors ----
  if (has("torii") || has("gate")) {
    const z = D - 3, a = px - 2, b = px + 2;
    const clear = [...Array(b - a + 5)].every((_, i) => { const x = a - 2 + i; return Math.abs(x - px) <= 1 || (x >= 0 && x < W && !used.has(`${x},${z}`) && !g.has(x, 5, z)); });
    if (z > pathEnd + 1 && clear) {
      if (has("torii") || stepping) {
        for (const x of [a, b]) { g.set(x, 0, z, "torii_foot"); for (const yy of [1, 2, 4]) g.set(x, yy, z, "torii_post"); g.set(x, 3, z, "torii_tie_post"); }
        for (let x = a + 1; x < b; x += 1) g.set(x, 3, z, "torii_tie");
        g.set(a - 1, 3, z, "torii_tie_left"); g.set(b + 1, 3, z, "torii_tie_right");
        for (let x = a - 1; x <= b + 1; x += 1) g.set(x, 5, z, "torii_top");
        g.set(a - 2, 5, z, "torii_top_left"); g.set(b + 2, 5, z, "torii_top_right");
        g.set(px, 4, z, "string_rope");
      } else {
        const wall = g.mix(s.wall, 24);
        for (const x of [a, b]) for (let yy = 0; yy <= 3; yy += 1) g.set(x, yy, z, yy === 3 ? full(s.baseCut) : wall(x, yy, z));
        for (let x = a; x <= b; x += 1) { g.set(x, 4, z, full(s.baseCut)); if (x > a && x < b) g.set(x, 3, z, `${stairs(s.baseCut)}[facing=${x < px ? "east" : x > px ? "west" : "north"},half=top]`); }
        g.set(px, 3, z, `${slab(s.baseCut)}[type=top]`);
        for (const x of [a, b]) lantern(g, x, 5, z, s.lamp === "soul" ? "soul_lantern" : s.lamp === "sea" ? "sea" : "lantern", false);
      }
      for (let x = a - 2; x <= b + 2; x += 1) used.add(`${x},${z}`);
    }
  }

  // ---- A fountain in the yard ----
  if (has("fountain")) {
    const fx = px + 5 < W - 3 ? px + 5 : px - 5, fz = Math.min(D - 4, pathEnd + 3);
    if (free(fx - 2, fz - 2, fx + 2, fz + 2)) {
      take(fx - 2, fz - 2, fx + 2, fz + 2);
      for (let x = fx - 2; x <= fx + 2; x += 1) for (let z = fz - 2; z <= fz + 2; z += 1) {
        const edge = Math.max(Math.abs(x - fx), Math.abs(z - fz)) === 2;
        g.set(x, -1, z, edge ? full(s.baseCut) : "water"); if (edge) g.set(x, 0, z, `${slab(s.baseCut)}[type=bottom]`); else g.set(x, -2, z, s.stones);
      }
      g.set(fx, 0, fz, full(s.baseCut)); g.set(fx, 1, fz, wallOf(s.baseCut));
      g.set(fx, 2, fz, "water"); g.set(fx, 3, fz, s.lamp === "sea" ? "sea_lantern" : "lantern");
    }
  }

  // ---- Lamps along the path ----
  if (has("lanterns") || stepping || true) {
    const every = has("lanterns") ? 3 : 5;
    for (let z = pathEnd + 1; z < D - 1; z += every) for (const dx of [-2, 2]) { const x = px + dx; if (!used.has(`${x},${z}`) && g.empty(x, 0, z) && !g.get(x, -1, z)?.match(/water|lava/)) { lamp(g, s, x, 0, z); used.add(`${x},${z}`); } }
  }

  // ---- A wall or fence around the plot, open at the path ----
  if (has("wall")) {
    const wall = g.mix(s.frame ? s.base : s.wall, 25), low = !s.round && !["castle", "dark", "nether"].includes(s.name);
    // The lectern looks in along its west side from the south-west corner: a wall there, three blocks from the eye, hid the
    // lower half of a horse or a car. Round a sculpture it stands only at the back and on the east side, behind it; round
    // anything else it leaves that corner open.
    const open = (x, z) => (lead ? x === 0 || z === D - 1 : (x === 0 && z >= D - Z(7)) || (z === D - 1 && x <= X(6)));
    for (let x = 0; x < W; x += 1) for (let z = 0; z < D; z += 1) {
      if (!(x === 0 || z === 0 || x === W - 1 || z === D - 1) || (Math.abs(x - px) <= 1 || gates.has(x)) && z === D - 1 || open(x, z)) continue;
      if (g.has(x, 0, z)) continue;
      const corner = (x === 0 || x === W - 1) && (z === 0 || z === D - 1);
      if (s.modern) { g.set(x, 0, z, "azalea_leaves"); continue; } // a clipped hedge, not a fence
      if (low) { g.set(x, 0, z, corner || (x + z) % 4 === 0 ? s.post : `${s.wood}_fence${x === 0 || x === W - 1 ? "[north=true,south=true]" : "[east=true,west=true]"}`); if (corner || (x + z) % 4 === 0) g.set(x, 1, z, `${slab(s.wood)}[type=bottom]`); }
      else if (z === D - 1 || x === 0) { g.set(x, 0, z, wall(x, 0, z)); if ((x + z) % 2 === 0) g.set(x, 1, z, `${slab(s.baseCut)}[type=bottom]`); } // the sides the lectern looks over stay low
      else { g.set(x, 0, z, wall(x, 0, z)); g.set(x, 1, z, wall(x, 1, z)); if ((x + z) % 2 === 0) g.set(x, 2, z, wall(x, 2, z)); }
    }
  }

  // ---- Trees where there is room, the front corners first ----
  const trees = parts.filter((p) => p.type === "tree");
  const want = trees.length ? trees : main && main.type !== "castle" ? [{ kind: s.tree }] : [];
  // The lectern looks in over the south-west corner, towards the north-east: trees stand at the back and on the east side
  // first, and in the south-west only when the plan asks for it there.
  const spots = [[X(18), Z(4)], [3, 3], [X(18), Z(18)], [MID, 2], [X(18), Z(11)], [3, Z(10)]];
  // When a wide main building leaves none of those, any free column along the edges: the east and the back first, never the
  // south-west quarter before the lectern.
  const rest = [];
  for (let x = 1; x < W - 1; x += 1) for (let z = 1; z < D - 1; z += 1) if (!(x < X(9) && z > Z(11))) rest.push([x, z]);
  rest.sort((a, b) => b[0] - b[1] * 0.5 - (a[0] - a[1] * 0.5));
  const at = (p) => ({ sw: [3, Z(9)], se: [X(18), Z(18)], nw: [3, 3], ne: [X(18), 3], west: [3, Z(10)], east: [X(18), Z(11)], north: [MID, 3], south: [X(16), Z(18)], center: [MID, Z(11)] })[p.at];
  let t = 0;
  for (const p of want) {
    // The last ones, when a big house leaves only the corners; never the south-west front, right before the lectern.
    const list = [at(p), ...spots, [W - 3, 2], [2, 2], [W - 3, Z(14)], [W - 3, D - 3], ...rest].filter(Boolean);
    for (const [x, z] of list) {
      const box = [x - 1, z - 1, x + 1, z + 1];
      if (!free(...box) || g.has(x, 0, z) || g.get(x, -1, z)?.match(/water|lava/)) continue;
      take(...box); t += 1;
      const yy = rockHeight && x >= (mainBox?.x0 ?? 99) - 2 && x <= (mainBox?.x1 ?? -99) + 2 && z >= (mainBox?.z0 ?? 99) - 2 && z <= (mainBox?.z1 ?? -99) + 2 ? rockHeight : 0;
      tree(g, x, yy, z, p.kind ?? s.tree, t);
      break;
    }
  }

  // A trodden path lies a little lower than what is round it. Under low eaves that is a doorstep nobody gets over: whoever
  // steps up is lifted by more than the room above the head. There it is plain earth, as high as the rest.
  for (let x = 0; x < W; x += 1) for (let z = 0; z < D; z += 1) if (g.get(x, -1, z) === "dirt_path") {
    let low = false;
    for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) low ||= g.has(x + dx, 1, z + dz) || g.has(x + dx, 2, z + dz);
    if (low) g.set(x, -1, z, "coarse_dirt");
  }

  // ---- The garden: flowers, grass, bushes and stones on what is left ----
  const lush = has("garden") ? 0.32 : 0.13;
  for (let x = 1; x < W - 1; x += 1) for (let z = 1; z < D - 1; z += 1) {
    if (used.has(`${x},${z}`) || g.has(x, 0, z) || !g.get(x, -1, z)?.match(/grass|moss|podzol|sand|snow|nylium|dirt|netherrack|soul/)) continue;
    const r = g.chance(x, 0, z, 30);
    if (r < lush) {
      const pick = s.flowers[Math.floor(g.chance(x, 1, z, 31) * s.flowers.length)];
      if (pick === "pink_petals") g.set(x, 0, z, `pink_petals[flower_amount=${1 + Math.floor(g.chance(x, 2, z, 32) * 4)},facing=north]`);
      else if (pick === "large_fern") { g.set(x, 0, z, "large_fern[half=lower]"); g.set(x, 1, z, "large_fern[half=upper]"); }
      else if (pick === "sweet_berry_bush") g.set(x, 0, z, "sweet_berry_bush[age=3]");
      else if (pick === "sea_pickle") { if (g.get(x, -1, z) !== "sand") continue; g.set(x, 0, z, "dead_bush"); }
      else if (pick === "seagrass") continue;
      else if (pick === "cactus") { if (!g.get(x, -1, z)?.includes("sand")) continue; g.set(x, 0, z, "cactus"); if (g.chance(x, 3, z, 33) < 0.5) g.set(x, 1, z, "cactus"); }
      else if (pick === "snow") g.set(x, 0, z, "snow[layers=2]");
      else g.set(x, 0, z, pick);
    } else if (has("garden") && r < lush + 0.05 && !s.modern) g.set(x, 0, z, s.leaves);
    else if (has("garden") && r < lush + 0.07) g.set(x, 0, z, s.stones.includes("ice") ? "packed_ice" : s.name === "nether" ? "magma_block" : "mossy_cobblestone");
  }
  // Modern: low hedges in straight lines along the path.
  if (s.modern) for (let z = pathEnd + 1; z < D - 1; z += 1) for (const dx of [-3, 3]) if (g.empty(px + dx, 0, z) && !used.has(`${px + dx},${z}`) && g.get(px + dx, -1, z)?.includes("grass")) g.set(px + dx, 0, z, "azalea_leaves");

  // The winter lays snow on the floor of the plot: where the build has its own ground, it is swept.
  for (let x = 0; x < W; x += 1) for (let z = 0; z < D; z += 1) if (g.has(x, -1, z) && !g.get(x, 0, z)) g.set(x, 0, z, null);

  // ---- Out of the grid, in the order of building: the ground and what is dug first, then upwards layer by layer ----
  const list = [];
  for (const [key, { state, order }] of g.cells) { const [x, y, z] = key.split(",").map(Number); if (state || y <= 0) list.push([x, y, z, state ?? null, order]); }
  list.sort((a, b) => (a[1] < 0 && b[1] < 0 ? a[4] - b[4] : a[1] - b[1] || (a[0] + a[2]) - (b[0] + b[2]) || a[4] - b[4]));
  return list.map(([x, y, z, state]) => [x, y, z, state]);
}

/** Every state that build() may return, for the map (work/map/93-builds.mjs asks the world to know them). */
export function states() {
  const all = new Set();
  // Build a wide sample of plans and keep what they use: whatever the rules can make is in there, as each rule is reached by some plan.
  const STYLES = Object.keys(STYLE);
  const ROOFS = ["gable", "hip", "irimoya", "pagoda", "dome", "flat", "cone", "battlement"];
  const ROOMS = ["tea", "home", "library", "shrine", "shop", "bar", "workshop", "bedroom", "hall"];
  for (const style of STYLES) for (const [i, roof] of ROOFS.entries()) for (const ground of [undefined, "rock", "water"]) {
    const room = ROOMS[(i + STYLES.indexOf(style)) % ROOMS.length];
    const plans = [
      { style, ground, parts: [{ type: "house", w: 9 + (i % 3), d: 7 + (i % 2), floors: 1 + (i % 3), roof, room }, { type: "tower", w: 5, floors: 3, roof, at: "ne" }, { type: "pond" }, { type: "bridge" }, { type: "torii" }, { type: "gate" }, { type: "lanterns" }, { type: "garden" }] },
      { style, ground, parts: [{ type: "atrium", w: 13, d: 13, roof, room }, { type: "tree", kind: TREE_KIND_LIST[i % TREE_KIND_LIST.length] }, { type: "tree", kind: TREE_KIND_LIST[(i + 3) % TREE_KIND_LIST.length] }, { type: "wall" }, { type: "fountain" }] },
      { style, ground, parts: [{ type: "castle", roof }, { type: "garden" }] },
      { style, ground, parts: [{ type: "pagoda", floors: 4 }, { type: "dome", w: 9 }, { type: "tree", kind: TREE_KIND_LIST[(i + 5) % TREE_KIND_LIST.length] }] },
      { style, ground, parts: [{ type: "pyramid", w: 15 }, { type: "tower", w: 3 + (i % 5), floors: 4, roof }, { type: "house", w: 7, d: 5, roof, room: ROOMS[(i + 4) % ROOMS.length] }, { type: "wall" }] },
      { style, ground, parts: [{ type: "dome", w: 7 + (i % 4) * 2 }, { type: "pond", at: "sw" }, { type: "fountain" }, { type: "wall" }] },
      { style, ground, parts: [{ type: "tower", w: 3 + (i % 5), floors: 2 + (i % 4), roof }, { type: "house", w: 5 + i, d: 5 + (i % 5), floors: 1 + (i % 2), roof, room: ROOMS[(i + 2) % ROOMS.length] }] }
    ];
    for (const plan of plans) for (const [, , , state] of build(plan)) if (state) all.add(state);
  }
  // The houses beside the main one are turned a quarter (sideHouse): their beds, ovens, doors and chests turn with them.
  for (const state of [...all]) for (const way of ["left", "right"]) all.add(turned(state, way));
  // Every room in every style, alone on the plot and small: the furniture of a room depends on what is free in it.
  for (const style of STYLES) for (const room of ROOMS) for (const w of [7, 9, 13]) for (const [, , , state] of build({ style, parts: [{ type: "house", w, d: w > 7 ? 9 : 7, room }] })) if (state) all.add(state);
  for (const colour of ["red", "indigo", "ochre"]) all.add(`cushion_wa_${colour}`);
  // Sculptures: every material whole and cut, and a sculpture alone and beside others on the plinth of every style.
  for (const [block, cut] of Object.values(MATTER)) { all.add(block); if (cut) for (const type of ["bottom", "top"]) all.add(`${slab(cut)}[type=${type}]`), all.add(`${stairs(cut)}[facing=north${type === "top" ? ",half=top" : ""}]`); }
  const piece = { type: "sculpture", shapes: [{ egg: [0, 4, 0, 4, 4, 3] }, { rod: [0, 8, 0, 0, 12, 0, 1.5] }] };
  for (const style of STYLES) for (const parts of [[piece], [piece, { ...piece, at: "ne" }, { type: "house", w: 7, d: 7 }]]) for (const [, , , state] of build({ style, parts })) if (state) all.add(state);
  // Stairs of roofs come in every turn and shape: a roof of another size could ask for any of them.
  for (const state of [...all]) {
    const m = /^([a-z_]+)_stairs/.exec(state);
    if (!m) continue;
    for (const facing of Object.keys(SIDES)) for (const half of ["bottom", "top"]) for (const shape of ["straight", "inner_right", "outer_right"]) all.add(`${m[1]}_stairs[facing=${facing}${half === "top" ? ",half=top" : ""}${shape === "straight" ? "" : `,shape=${shape}`}]`);
  }
  for (const state of [...all]) { const m = /^(\w+?)(_wall|_fence|_stained_glass_pane|_pane|iron_bars)\[/.exec(state); if (m) for (const c of ["[east=true,west=true]", "[north=true,south=true]"]) all.add(state.replace(/\[.*\]$/, c)); }
  return [...all].sort();
}
const TREE_KIND_LIST = Object.keys(TREE_KINDS);
