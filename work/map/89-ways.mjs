// The ways between the places, laid after everything that stands beside them. One system for the whole surface of the island,
// from one plan (PLAN below): pale slabs of smooth stone in one bond, a dark quiet kerb flush with them on both sides, and flat
// snow behind the kerb. Until 22.12 every street had a paving of its own, four to seven stones in patches between kerbs, gutters
// and heaps of snow: from eye level that was mush, and nobody could tell where a way went. So:
// - A way is a line of points and a width: five blocks for the main street, three for a street, two for a way to one door or one
//   game. Where it turns or meets another one the slabs are square ("cut"), elsewhere two blocks along the way make one stone.
// - The kerb follows by itself: every free block that touches the slabs, corners too. Where two ways touch, nothing lies between
//   them, so that every mouth is open and the kerb goes round the corner into it. Beside a step the kerb climbs with it, as high
//   as the tread, and over a slope it is a dark coping on a wall of stone: whole dark blocks were heavier there than the steps. The wall of a house and a bank of earth higher than a block are an edge of their own and stay as they are: a
//   dark block at the foot of a pale wall looks like a hole. Only a long wall of stone gets a dark row at its foot (PLINTH).
// - Nothing stands on the slabs or on the kerb: the build stops and says what stands where, now and once more after the last
//   file of the map (99-clear.mjs). Move the thing, not the way.
// - A step on a way has a pale tread and a dark front.
// work/check-paving.mjs measures the result (width, gaps of the kerb, snow, lights), work/check-props.mjs and
// work/check-ways.mjs the room to walk. The stalls and lanterns of the square are in 84-square.mjs, the hill the way through the
// wood climbs is in 87-garden.mjs, the houses of the cinema in 89-cinema.mjs.
import { bench } from "../map-lib.mjs";
import { stand } from "./01-street.mjs";

export const KERB = process.env.KERB ?? "gray_concrete";
export const SLAB = /^smooth_stone(_long_[nswe])?$|^way_stairs$/;
export const isKerb = (name) => name === KERB || name === "kerb_coping" || name === "kerb_stairs"; // flat, over a slope, beside a step

// ---- The plan ----
// line: the middle of the way from point to point, along x or z; a way of two blocks lies on the line and on its south or east.
// round: a field with cut corners, whose kerb takes no corner blocks.
// y: the block one walks on, 49 where nothing else is said. boxes: [x0, x1, z0, z1], both ends belong to it: squares, landings and
// the ends of ways at a door. steps: [x0, x1, z0, z1, y, the side it climbs to]. but: what of it belongs to a bridge or a stair.
export const PLAN = [
  // From the landing under the clock to the forecourt of the club, where the way goes on through the red gate.
  { name: "main street", wide: 5, line: [[1, -13], [1, -29]] },
  { name: "forecourt of the club", boxes: [[-3, 3, -32, -30], [-3, -1, -33, -33]] },
  { name: "north landing", boxes: [[-2, 4, -12, -11], [-3, -2, -10, -9], [4, 5, -10, -9], [-1, 3, -10, -10]] },
  // One straight line from Montix past the landing to the stair of Genesis.
  { name: "north street, west", wide: 3, line: [[-2, -7], [-12, -7]] },
  { name: "north street, east", wide: 3, line: [[4, -7], [21, -7]] },
  { name: "Montix", wide: 3, line: [[-12, -8], [-12, -12]] },
  { name: "door of Montix", boxes: [[-15, -14, -13, -12]] },
  // Down past Sorevis and the west bridge to Kartext and the steps of the parkour.
  { name: "west street", wide: 3, line: [[-12, -7], [-12, 0], [-14, 0], [-14, 12]] },
  { name: "door of Sorevis", boxes: [[-20, -16, 3, 5]] },
  { name: "yard of Kartext", boxes: [[-15, -11, 13, 16]] },
  // Round the south of the pavilion: past the lift and the gate of the dropper to the south stairs, and on to the east street.
  { name: "south street, west", wide: 3, line: [[-12, 11], [-4, 11]] },
  { name: "by the dropper", wide: 2, line: [[-3, 11], [-3, 17]] },
  { name: "gate of the dropper", narrow: true, boxes: [[-4, -4, 17, 17]] }, // the steps down are one block wide themselves
  { name: "south landing", boxes: [[-3, 2, 18, 20], [3, 6, 18, 19], [-4, -4, 19, 19], [0, 2, 21, 21]] },
  { name: "by the mine exit", wide: 3, line: [[5, 14], [5, 17]] },
  { name: "south street, east", wide: 3, line: [[5, 12], [13, 12]] },
  // Past IronLab, the east bridge (its last step takes one of the three blocks) and Ayalito to the gate of the wood.
  { name: "east street", wide: 3, line: [[15, -5], [15, 10]], but: [[14, 14, 2, 6]] },
  { name: "door of IronLab", boxes: [[17, 17, 0, 1]] },
  { name: "before the gate of the wood", boxes: [[14, 18, 12, 13], [14, 17, 11, 11]] },
  { name: "stair of Genesis", wide: 3, line: [], steps: [[22, 22, -8, -6, 50, "east"], [24, 24, -8, -6, 51, "east"], [26, 26, -8, -6, 52, "east"], [28, 28, -8, -6, 53, "east"], [31, 31, -8, -6, 54, "east"], [32, 32, -8, -6, 55, "east"]],
    boxes: [[23, 23, -8, -6, 50], [25, 25, -8, -6, 51], [27, 27, -8, -6, 52], [29, 30, -8, -6, 53], [33, 35, -8, -6, 55]] },
  { name: "door of Genesis", y: 55, boxes: [[34, 36, -10, -9], [36, 37, -12, -10]] },
  // North to the gate of the mine, and behind the ice back to the main street.
  { name: "mine street", wide: 3, line: [[18, -9], [18, -20]] },
  { name: "gate of the mine", boxes: [[20, 20, -15, -14]] },
  { name: "behind the ice", wide: 2, line: [[4, -20], [16, -20]] },
  // The round of the New Year tree: two blocks to walk round its bed, open to the street and to the way behind the ice.
  { name: "round of the tree", boxes: [[10, 14, -31, -23], [8, 16, -29, -25], [9, 15, -30, -24]], but: [[10, 14, -28, -26], [11, 13, -29, -25]], round: true },
  { name: "to the tree", wide: 3, line: [[4, -27], [7, -27]] },
  { name: "from the ice to the tree", wide: 3, line: [[12, -22], [12, -21]] },
  // Through the gate of the range, up the steps and along the club to the range.
  { name: "range", wide: 3, line: [[9, -30], [9, -39]], steps: [[8, 10, -40, -40, 50, "north"], [8, 10, -41, -41, 51, "north"]] },
  { name: "walk behind the club", wide: 3, y: 51, line: [[9, -42], [9, -51]] },
  // Down to the plot where the AI builds, past the snow house.
  { name: "to the builder", wide: 2, y: 48, line: [[12, -35], [25, -35]], steps: [[11, 11, -35, -34, 49, "west"]] },
  { name: "before the plot", y: 48, boxes: [[24, 25, -36, -36], [24, 28, -38, -36]] },
  { name: "door of the snow house", y: 48, boxes: [[15, 17, -37, -36]] },
  { name: "cinema", wide: 2, line: [[-2, -28], [-14, -28], [-14, -42]] }, // from the edge of the main street, or its kerb would bar the way
  { name: "door of the cinema", wide: 2, line: [[-15, -34], [-19, -34]] },
  { name: "door of the booth", boxes: [[-14, -13, -26, -26], [-13, -13, -25, -25]] },
  // Up through the wood past the music room, down to the hot spring.
  { name: "gate of the wood", y: 50, boxes: [[16, 18, 15, 15]], steps: [[16, 18, 14, 14, 50, "south"], [16, 18, 16, 16, 51, "south"]] },
  { name: "steps to the cats and the tower", steps: [[0, 2, 22, 22, 50, "south"], [0, 2, 23, 23, 51, "south"], [0, 2, 24, 24, 52, "south"]] },
  { name: "wood", wide: 3, y: 51, line: [[17, 17], [17, 25]] },
  { name: "up the hill", y: 51, boxes: [[17, 20, 26, 27], [19, 20, 30, 31, 53], [22, 24, 30, 31, 54], [26, 30, 30, 31, 55], [28, 30, 29, 29, 55]],
    steps: [[19, 20, 28, 28, 52, "south"], [19, 20, 29, 29, 53, "south"], [21, 21, 30, 31, 54, "east"], [25, 25, 30, 31, 55, "east"]] },
  // At the foot of the hill the way turns north, past the bench under the umbrella to the water.
  { name: "down to the hot spring", boxes: [[32, 35, 29, 30, 54], [38, 38, 28, 30, 52], [42, 42, 28, 29, 49], [42, 44, 26, 27, 49], [45, 45, 26, 26, 49]],
    steps: [[31, 31, 29, 30, 55, "west"], [36, 36, 29, 30, 54, "west"], [37, 37, 29, 30, 53, "west"], [39, 39, 28, 29, 52, "west"], [40, 40, 28, 29, 51, "west"], [41, 41, 28, 29, 50, "west"]] }
];
// Floors of houses, bridges and gates that a way runs onto: no kerb across them. [x0, x1, z0, z1]
export const OPEN = [[-2, 4, 23, 27], [19, 32, 32, 33], [18, 22, -1, 2], [-23, -21, 3, 5], [-18, -16, -16, -12], [-15, -14, -14, -14], [-16, -10, 17, 17], [-12, -12, -26, -24], [21, 21, -16, -14], [36, 40, -8, -5], [38, 43, -18, -9], [27, 48, -39, -39], [15, 17, -38, -38], [7, 11, -52, -52], [-15, -15, -42, -41], [41, 46, 25, 25], [45, 46, 26, 27], [43, 43, 29, 30], [-6, -4, 18, 20], [-5, -5, 14, 17], [-19, -16, -35, -35]];
// The posts of a gate end the kerb on both sides on one line; the rails of the mine cross it.
export const GATES = [[-4, -33], [0, -33], [7, -37], [11, -37], [15, 15], [19, 15], [35, 28], [35, 31], [-1, 22], [3, 22]];
// The rail of a terrace is an edge of its own.
const RAILS = [[11, 11, -52, -41], [43, 46, 28, 28]];
// Here the square ends a block above the way to the builder: its whole edge is one dark row, the front of the wheat field too.
export const TERRACE = [[11, 19, -33, -33]];
// The long walls of stone that get a dark row at their foot: under the pavilion, on the west street, at the club.
export const PLINTH = [[-14, -14, -9, -3], [-4, -1, 9, 11], [4, 5, 10, 10], [-12, -12, -43, -40]];
// What stood in the way of a way: the old steps to the wood (its street goes on at one height to the gate), the ragged foot of
// the steps to the parkour, a hedge over the stair of Genesis. [x0, x1, y0, y1, z0, z1]
const AWAY = [[18, 18, 50, 50, -1, -1], [-15, -15, 50, 51, -31, -31], [14, 17, 50, 51, 11, 13], [18, 18, 50, 52, 11, 13], [-15, -13, 50, 50, 15, 16], [-15, -15, 50, 50, 17, 17], [22, 36, 51, 57, -9, -9, /leaves/], [22, 36, 51, 57, -5, -5, /leaves/]];
// The old mixed floors that a way touches become calm too, one stone and no patches: the porch of IronLab, the floor under the
// noren of Sorevis and its two flower beds, the porch of the dropper, the terrace of Genesis, the floor of the range, the gate
// of the mine with the feet of its two posts, the threshold of the dirt hut, the edge of the hot spring from the way to the tub.
// All of them are swept. And the earth that showed in the snow beside the snow house and under the bridges.
// [x0, x1, z0, z1, state, y, which blocks: all of them where nothing is said]
const FLOORS = [...[48, 49, 50].map((y) => [18, 20, -41, -37, "snow_block", y, /grass_block|dirt/]), [-5, 7, -5, 13, "snow_block", 49, /grass_block/], [18, 22, 0, 2, "polished_andesite", 49], [18, 18, -1, -1, "polished_andesite", 49], [21, 24, -17, -12, "polished_andesite", 49], [21, 21, -17, -17, "polished_andesite", 50], [21, 21, -13, -13, "polished_andesite", 50],
  [19, 19, 19, 19, "oak_planks", 51],
  [42, 42, 17, 25, "polished_andesite[warm=true]", 49], [43, 43, 24, 25, "polished_andesite[warm=true]", 49], [44, 45, 25, 25, "polished_andesite[warm=true]", 49], [45, 46, 26, 27, "polished_andesite[warm=true]", 49], [43, 43, 29, 29, "polished_andesite", 49],
  [-15, -9, 17, 17, KERB, 49, /grass_block|andesite|cobblestone|stone$|prismarine|diorite/], [-23, -21, 2, 6, "polished_andesite", 49, /diorite/], [-18, -17, 0, 1, "polished_andesite", 49], [-18, -17, 7, 8, "polished_andesite", 49],
  [-6, -4, 18, 20, "polished_andesite", 49, /diorite/], [36, 43, -18, -9, "stone_bricks[warm=true]", 55, /cracked|mossy|gravel|tuff/], [-1, 10, -55, -52, "cyan_terracotta", 51, /cracked|andesite|clay/]];
// Where the edge of the island was ragged beside a kerb: a bay of sky at the square before the plot, and nothing at all under the
// kerb at the foot of the steps to the hot spring. Three blocks of ground, the top one as said.
const FILLED = [[21, 22, -39, -38, "snow_block"], [41, 42, 30, 30, "stone"]];
// The pit where the steps to the dropper go down: its western edge, a low rail round three sides (on the kerb in the north and
// the east), lanterns on two posts of it. It is open in the south, where the steps begin; their treads are pale as on every way.
const COPING = [[-6, -6, 14, 17]];
export const RAILED = [[-6, -4, 13, 13], [-4, -4, 14, 16]];
const PIT = { lamps: [[-6, 13], [-4, 16]], steps: [[-5, 46, 14], [-5, 47, 15], [-5, 48, 16], [-5, 49, 17]] };
// Rooms at the height of a way, the wheat field and the shore of the hot spring: no snow is laid in them.
const INSIDE = [[16, 19, -33, -30], [41, 47, 16, 25], [-30, -17, 1, 8], [-30, -16, -29, -13], [-30, -15, -44, -35], [21, 32, -17, -12], [18, 32, -2, 3], [-13, -9, -27, -23], [-5, 7, -5, 13], [9, 17, 16, 26], [11, 17, 15, 15], [13, 19, -44, -38]];
// Lanterns, always behind the kerb and never before a stall or in a mouth: tall ones in pairs on the main street, low ones on the
// other ways, a light at least every eight blocks. The fires, the lamps of the houses and the lights of the tree do the rest.
const TALL = [[-3, 50, -15], [5, 50, -15], [-3, 50, -23], [5, 50, -23]];
const LOW = [[-6, 50, -10], [-6, 50, -4], [8, 50, -4], [7, 50, -10], [-9, 50, -3], [12, 50, -3], [12, 50, 9], [8, 50, 15], [15, 50, -13], [9, 50, -22], [14, 50, -17], [6, 50, -35], [-7, 50, -25], [-11, 50, -30], [-11, 50, -36], [20, 49, -31], [21, 49, -37]];

const SIDES = ["down", "up", "north", "south", "west", "east"];
const box = (from, to, texture) => ({ from, to, faces: Object.fromEntries(SIDES.map((side) => [side, { texture: `#${texture}` }])) });
const key = (x, z) => `${x},${z}`, where = (k) => k.split(",").map(Number);
const within = (list, x, z) => list.some(([x0, x1, z0, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1);
const NEXT = [[1, 0], [-1, 0], [0, 1], [0, -1]], ROUND = [...NEXT, [1, 1], [1, -1], [-1, 1], [-1, -1]];

// The plan as blocks: "x,z" -> { x, z, y, what: "cut", "x", "z" (slabs along that axis) or the side a step climbs to, way }.
export function cells() {
  const out = new Map();
  for (const { name, wide = 2, line = [], y = 49, boxes = [], steps = [], but = [], round = false } of PLAN) {
    const put = (x, z, h, what) => {
      if (within(but, x, z)) return;
      const k = key(x, z), there = out.get(k);
      if (there && there.y !== h) throw new Error(`two heights of the ways "${there.way}" and "${name}" at ${k}`);
      if (!there || what === "cut" || there.what !== "cut") out.set(k, { x, z, y: h, what: there && there.what !== what ? "cut" : what, way: name, round });
    };
    const low = -Math.floor((wide - 1) / 2), high = Math.floor(wide / 2);
    line.forEach(([x, z], i) => {
      if (i > 0 && i + 1 < line.length) for (let a = low; a <= high; a += 1) for (let b = low; b <= high; b += 1) put(x + a, z + b, y, "cut");
      if (i === 0) return;
      const [p, q] = line[i - 1], along = x === p ? "z" : "x";
      if (x !== p && z !== q) throw new Error(`the way "${name}" runs across from ${p}, ${q} to ${x}, ${z}`);
      for (let t = Math.min(p + q, x + z); t <= Math.max(p + q, x + z); t += 1) for (let a = low; a <= high; a += 1) { const [u, v] = along === "z" ? [x + a, t - x] : [t - z, z + a]; put(u, v, y, along); }
    });
    for (const [x0, x1, z0, z1, h = y] of boxes) for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) put(x, z, h, "cut");
    for (const [x0, x1, z0, z1, h, up] of steps) for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) put(x, z, h, up);
  }
  return out;
}

// ---- What the blocks of the island are to a way ----
// Earth, rock and the stones the old plaza was laid with: slabs and kerb take their place, snow covers them.
const GROUND = /^(grass_block|dirt|coarse_dirt|podzol|rooted_dirt|dirt_path|farmland|snow_block|moss_block|gravel|clay|mud|packed_mud|stone|andesite|polished_andesite|cobblestone|mossy_cobblestone|tuff|polished_tuff|tuff_bricks|smooth_stone|diorite|polished_diorite|granite|cyan_terracotta|(cracked_|mossy_)?stone_bricks|(polished|cobbled)_deepslate|cobbled_deepslate_slab|(cracked_)?deepslate_tiles|mud_bricks|glowstone|packed_ice|ice|stripped_spruce_(log|wood)|spruce_planks)$/;
const EARTH = /^(grass_block|dirt|coarse_dirt|podzol|rooted_dirt|snow_block|moss_block|gravel|clay|stone|andesite|polished_andesite|cobblestone|mossy_cobblestone|tuff|granite|cyan_terracotta|cracked_stone_bricks)$/;
// The walls of stone along a way: their lowest row takes the dark stone of the kerb, so that the line goes on along their foot.
const MASONRY = /^((cracked_|mossy_)?stone_bricks|smooth_stone|polished_(andesite|diorite|tuff))$/;
// What lies or grows on the ground and goes when a way comes.
const SOFT = /^(short_grass|tall_grass|fern|dandelion|poppy|azure_bluet|oxeye_daisy|.*_tulip|cornflower|allium|snow|white_carpet|leaf_litter|pink_petals|wheat|light)$|^ny_(tobi|stones|petals)/;
// Things that somebody has put down: they may not stand on a slab or on the kerb.
const THING = /^(ny_|guide_|lucky|wa_(?!koshi|shoji|panel)|cup_|stand_|toro|gift|andon|chochin|roof_post|barrel|campfire|lantern|crafting|furnace|chest|cauldron|composter|onsen|potted|string|bell|torii)|_fence$|_wall$|_carpet$|lantern$|torch$|leaves$/;
// Flat on the wall of a house beside a way: it hangs over the slabs, it does not stand on them.
const HUNG = /^board_|wall_torch$|_wall_banner$/;
// A block or a New Year decoration (map.name sees the decorations only inside map.festive).
const there = (map, x, y, z) => { let n = map.name(x, y, z); if (!n) map.festive(() => { n = map.name(x, y, z); }); return n; };
const bare = (n) => !n || SOFT.test(n);
// The axis along which a step climbs, null for a flat slab.
const climbs = (what) => (/^(north|south)$/.test(what) ? "z" : /^(west|east)$/.test(what) ? "x" : null);

export default function ways(map) {
  models(map);
  range(map);
  spots(map);
  lay(map);
  lights(map);
}

// ---- The slabs, the kerb and the snow ----
let laid = null; // for clear() below
function lay(map) {
  for (const [x0, x1, y0, y1, z0, z1, what] of AWAY) map.fill([x0, y0, z0], [x1, y1, z1], (x, y, z) => (!what || what.test(map.name(x, y, z) ?? "") ? null : undefined));
  for (const [x0, x1, z0, z1, state, y, what] of FLOORS) map.fill([x0, y, z0], [x1, y, z1], (x, h, z) => {
    if (what && !what.test(map.name(x, h, z) ?? "")) return undefined;
    if (state !== "snow_block") map.sweep(x, z);
    return state;
  });
  for (const [x0, x1, z0, z1, state] of FILLED) map.fill([x0, 46, z0], [x1, 48, z1], (x, y, z) => (map.name(x, y, z) ? undefined : y === 48 ? state : "stone"));
  for (const z of [16, 17]) map.set(-16, 50, z, "smooth_stone_slab"); // the parkour begins in one straight row
  for (let x = -21; x <= -16; x += 1) for (let z = 15; z <= 17; z += 1) map.sweep(x, z); // and its steps are seen: no snow on half of a tread
  const slabs = cells(), kerb = new Map(), wrong = [], count = { dug: 0, walls: new Map(), foot: 0, snow: 0 };
  const at = (x, z) => slabs.get(key(x, z));
  const wipe = (x, y, z) => { if (map.name(x, y, z) && SOFT.test(map.name(x, y, z))) map.set(x, y, z, null); map.festive(() => { if (SOFT.test(map.name(x, y, z) ?? "")) map.set(x, y, z, null); }); };
  // Over y 52 the world keeps only what says so free of snow (src/world.js), so the stone says warm=true there.
  const put = (x, y, z, state) => { map.set(x, y, z, y < 53 ? state : state.endsWith("]") ? `${state.slice(0, -1)},warm=true]` : `${state}[warm=true]`); let low = y - 1; while (low > y - 5 && !map.name(x, low, z)) low -= 1; // over a slope it stands on a wall, not on air
    for (let h = y - 1; h > low && low > y - 5; h -= 1) map.set(x, h, z, "stone"); map.sweep(x, z); };

  // ---- The walk. Two neighbours along it make one stone, the next row begins a block later; where the other half is missing
  // the stone is square. ----
  for (const { x, z, y, what, way } of slabs.values()) {
    for (const h of [y + 1, y + 2, y + 3]) { const n = map.name(x, h, z); if (n && EARTH.test(n) && h < y + 3) { map.set(x, h, z, null); count.dug += 1; } }
    for (const h of [y + 1, y + 2]) { wipe(x, h, z); const n = there(map, x, h, z); if (n && !HUNG.test(n)) wrong.push(`${n} at ${x}, ${h}, ${z} on the slabs of "${way}"`); }
    if (what !== "cut" && what !== "x" && what !== "z") { put(x, y, z, `way_stairs[facing=${what}]`); continue; }
    const first = ((x + z) & 1) === 0, d = first ? 1 : -1, other = what === "x" ? at(x + d, z) : what === "z" ? at(x, z + d) : null;
    put(x, y, z, other?.what === what && other.y === y ? `smooth_stone_long_${what === "x" ? (first ? "w" : "e") : first ? "n" : "s"}` : "smooth_stone");
  }

  // ---- The kerb: every block that touches the walk, corners too, so that the line never breaks ----
  const level = (x, z, sides) => sides.map(([a, b]) => at(x + a, z + b)).filter(Boolean).reduce((most, c) => Math.max(most, c.y), -1);
  const edge = new Set();
  for (const { x, z, round } of slabs.values()) for (const [a, b] of round ? NEXT : ROUND) if (!at(x + a, z + b)) edge.add(key(x + a, z + b));
  for (const k of edge) {
    const [x, z] = where(k), y = Math.max(level(x, z, NEXT), -1) > 0 ? level(x, z, NEXT) : level(x, z, ROUND);
    if (within(OPEN, x, z) || GATES.some(([a, b]) => a === x && b === z)) continue;
    if (map.name(x, y, z)?.startsWith("bubble_column")) { kerb.set(k, { x, z, y, kind: "water" }); continue; }
    wipe(x, y + 1, z);
    if (y === 48 && within(TERRACE, x, z)) { map.set(x, 49, z, map.name(x, 50, z) === "wheat" ? "way_field" : KERB); kerb.set(k, { x, z, y: 49, kind: "foot" }); count.foot += 1; continue; }
    // A bank of earth one block high is cut back, a higher one stays.
    if (EARTH.test(map.name(x, y + 1, z) ?? "")) { wipe(x, y + 2, z); if (!there(map, x, y + 2, z)) { map.set(x, y + 1, z, null); count.dug += 1; } }
    const over = there(map, x, y + 1, z);
    if (over && over !== "rail" && !HUNG.test(over)) {
      if (MASONRY.test(over) && within(PLINTH, x, z)) { map.set(x, y + 1, z, KERB); kerb.set(k, { x, z, y: y + 1, kind: "foot" }); count.foot += 1; }
      else if (THING.test(over) && !within(RAILS, x, z)) wrong.push(`${over} at ${x}, ${y + 1}, ${z} on the kerb of "${ROUND.map(([a, b]) => at(x + a, z + b)).find(Boolean).way}"`);
      else { kerb.set(k, { x, z, y, kind: "wall" }); count.walls.set(over, [...(count.walls.get(over) ?? []), k]); }
      continue;
    }
    const beside = NEXT.map(([a, b]) => ({ step: at(x + a, z + b), across: b ? "x" : "z" })).find(({ step, across }) => step?.y === y && climbs(step.what) === across)?.step;
    put(x, y, z, beside && !within(TERRACE, x, z) ? `kerb_stairs[facing=${beside.what}]` : KERB); kerb.set(k, { x, z, y, kind: "kerb" });
  }
  if (wrong.length) throw new Error(`${wrong.length} things stand on the ways:\n  ${wrong.join("\n  ")}`);
  for (const [x0, x1, z0, z1] of COPING) for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) if (!kerb.has(key(x, z))) { wipe(x, 50, z); put(x, 49, z, KERB); kerb.set(key(x, z), { x, z, y: 49, kind: "coping" }); map.set(x, 50, z, "dark_oak_fence"); }
  for (const [x0, x1, z0, z1] of RAILED) for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) { kerb.get(key(x, z)).kind = "railed"; map.set(x, 50, z, "dark_oak_fence"); }
  for (const [x, z] of PIT.lamps) map.set(x, 51, z, "lantern");
  for (const [x, y, z] of PIT.steps) map.set(x, y, z, "way_stairs[facing=south]");

  // ---- The snow beside it: one layer on a white ground at the height of the kerb, whatever the noise of the world would lay
  // there: the whole plaza (y 49), and two blocks to each side elsewhere. It spreads from the kerb and stops at walls. ----
  let ring = [...kerb.values()].filter(({ kind }) => /^(kerb|coping|railed)$/.test(kind));
  const done = new Set(ring.map(({ x, z }) => key(x, z)));
  for (let far = 1; ring.length; far += 1) {
    const next = [];
    for (const { x, z, y } of ring) for (const [a, b] of ROUND) {
      const [u, v] = [x + a, z + b], k = key(u, v);
      if (done.has(k) || slabs.has(k) || kerb.has(k) || far > (y === 49 ? 7 : 2)) continue;
      done.add(k);
      if (within(INSIDE, u, v) || within(OPEN, u, v) || /ice$/.test(map.name(u, y, v) ?? "")) continue; // the ice of the square stays ice
      wipe(u, y + 1, v);
      if (EARTH.test(map.name(u, y + 1, v) ?? "")) { // a low bank is cut back within two blocks
        wipe(u, y + 2, v);
        if (far > 2 || there(map, u, y + 2, v)) continue;
        map.set(u, y + 1, v, null); count.dug += 1;
      }
      const ground = map.name(u, y, v), over = there(map, u, y + 1, v);
      if (ground ? !GROUND.test(ground) : !(far <= 2 && GROUND.test(map.name(u, y - 1, v) ?? "") && !over)) continue;
      if (over && !THING.test(over)) { if (ground === "grass_block") map.set(u, y, v, "snow_block"); continue; } // no green strip under a bridge or a door
      map.set(u, y, v, "snow_block");
      if (!over) { map.set(u, y + 1, v, "snow[layers=1]"); count.snow += 1; }
      next.push({ x: u, z: v, y });
    }
    ring = next;
  }
  for (const { x, z, y, kind } of kerb.values()) if (/^(kerb|railed|coping)$/.test(kind) && map.name(x, y, z) === KERB && NEXT.some(([a, b]) => bare(map.name(x + a, y, z + b)))) put(x, y, z, "kerb_coping");
  laid = { slabs, kerb };
  const lines = [...kerb.values()].filter(({ kind }) => kind === "kerb").length;
  console.log(`  the ways: ${slabs.size} blocks of slabs, ${lines} of kerb, ${count.foot} at the foot of a wall, ${count.snow} of flat snow, ${count.dug} blocks of earth dug away`);
  if (process.env.WAYS) for (const [n, list] of count.walls) console.log(`    edge at ${n}: ${list.join(" ")}`);
}

// After the last file of the map: is everything still clear?
export function clear(map) {
  const wrong = [];
  for (const { x, z, y, way } of laid.slabs.values()) {
    if (!SLAB.test(map.name(x, y, z) ?? "")) wrong.push(`${map.name(x, y, z)} at ${x}, ${y}, ${z} in place of a slab of "${way}"`);
    for (const h of [y + 1, y + 2]) { const n = there(map, x, h, z); if (n && n !== "light" && !HUNG.test(n)) wrong.push(`${n} at ${x}, ${h}, ${z} on the slabs of "${way}"`); }
  }
  for (const { x, z, y, kind } of laid.kerb.values()) {
    if (kind !== "kerb") continue;
    if (!isKerb(map.name(x, y, z))) wrong.push(`${map.name(x, y, z)} at ${x}, ${y}, ${z} in place of the kerb`);
    const n = there(map, x, y + 1, z);
    if (n && n !== "rail" && n !== "light") wrong.push(`${n} at ${x}, ${y + 1}, ${z} on the kerb`);
  }
  if (wrong.length) throw new Error(`${wrong.length} things stand on the ways:\n  ${wrong.join("\n  ")}`);
}

// What fell from a cherry on the snow: three ways of lying, on snow of two depths (as src/world.js lays it). The catalogue of
// the plot (src/creative.js) has one of them too.
const FALLEN = {
  a: [[2, 3, "pink"], [6.4, 1.6, "pale"], [11, 6.4, "pink"], [4.6, 12, "pink"]],
  b: [[12.4, 2.6, "pink"], [3.6, 7, "pink"], [8.6, 9.4, "pale"], [13, 13.2, "pink"], [6.2, 14, "pink"]],
  c: [[7.4, 4, "pink"], [2.6, 11.4, "pale"], [10.6, 12, "pink"]]
};
function petals(map) {
  for (const [suffix, y] of [["", 2], ["_deep", 4]]) for (const [kind, list] of Object.entries(FALLEN)) map.define(`ny_petals_${kind}${suffix}_carpet`, {
    textures: { snow: "block/snow", pink: "block/pink_concrete_powder", pale: "block/white_wool" }, elements: [box([0, 0, 0], [16, y, 16], "snow"), ...list.map(([x, z, t]) => box([x, y, z], [x + 1.4, y + 0.3, z + 1.2], t))]
  });
}

// Half a slab: the picture of smooth stone has a joint on all its four sides, and here the one towards the other half is left
// out, so that two blocks are one long stone. The game has no such block; these four are made of its own picture. A step has the
// same stone on top and the stone of the kerb in front.
function models(map) {
  const sides = Object.fromEntries(SIDES.filter((side) => side !== "up").map((side) => [side, { texture: "#stone" }]));
  const top = (x0, x1, z0, z1, uv) => ({ from: [x0, 0, z0], to: [x1, 16, z1], faces: { up: { texture: "#stone", uv } } });
  const halves = { // where the other half lies: at n in the south, at w in the east
    n: [top(0, 16, 0, 8, [0, 0, 16, 8]), top(0, 16, 8, 16, [0, 7, 16, 15])], s: [top(0, 16, 0, 8, [0, 1, 16, 9]), top(0, 16, 8, 16, [0, 8, 16, 16])],
    w: [top(0, 8, 0, 16, [0, 0, 8, 16]), top(8, 16, 0, 16, [7, 0, 15, 16])], e: [top(0, 8, 0, 16, [1, 0, 9, 16]), top(8, 16, 0, 16, [8, 0, 16, 16])]
  };
  for (const [name, tops] of Object.entries(halves)) map.define(`smooth_stone_long_${name}`, { textures: { stone: "block/smooth_stone" }, elements: [{ from: [0, 0, 0], to: [16, 16, 16], faces: sides }, ...tops] });
  // Climbs to the south; the tread comes out a little over the dark front.
  const step = (y, z0, z1) => [box([0, y, z0 + 0.6], [16, y + 5.6, z1], "front"), box([0, y + 5.6, z0], [16, y + 8, z1], "stone")];
  map.define("way_stairs", { textures: { stone: "block/smooth_stone", front: `block/${KERB}` }, elements: [...step(0, 0, 16), ...step(8, 8, 16)] });
  // The kerb over a slope and beside a step: a dark coping on stone. The wheat field has the dark row of the terrace for its front.
  const wall = { textures: { stone: `block/${KERB}`, brick: "block/stone_bricks" } };
  map.define("kerb_coping", { ...wall, elements: [box([0, 0, 0], [16, 14, 16], "brick"), box([0, 14, 0], [16, 16, 16], "stone")] });
  map.define("kerb_stairs", { ...wall, elements: [box([0, 0, 0], [16, 6, 16], "brick"), box([0, 6, 0], [16, 8, 16], "stone"), box([0, 8, 8], [16, 14, 16], "brick"), box([0, 14, 8], [16, 16, 16], "stone")] });
  map.define("way_field", { textures: { stone: `block/${KERB}`, earth: "block/farmland_moist" }, elements: [{ from: [0, 0, 0], to: [16, 15, 16], faces: { ...sides, up: { texture: "#earth" } } }] });
  shrine(map);
  petals(map);
}

// ---- The lanterns ----
// A stone lantern of the garden's kind (87-garden.mjs): a post of wall and the head with the light. The tall one of shrine
// approaches has a carved foot and is as high as a man, so that the line of them shows the street from its far end.
function lights(map) {
  const light = ([x, y, z], parts) => {
    const k = key(x, z);
    if (laid.slabs.has(k) || laid.kerb.get(k)?.kind === "kerb") throw new Error(`a lantern stands on a way at ${x}, ${z}`);
    parts.forEach((state, h) => {
      const n = there(map, x, y + h, z);
      if (n && !SOFT.test(n) && !/leaves$/.test(n)) throw new Error(`no room for a lantern at ${x}, ${y + h}, ${z}: ${n}`);
      map.set(x, y + h, z, state);
    });
    if (bare(map.name(x, y - 1, z))) throw new Error(`no ground for a lantern at ${x}, ${y}, ${z}`);
  };
  for (const at of TALL) light(at, ["chiseled_stone_bricks", "andesite_wall", "toro_head"]);
  for (const at of LOW) light(at, ["andesite_wall", "toro_head"]);
  // Where the four bridges of the pavilion come down, a lantern on each end post of the rails: from the top of a bridge the two
  // show where the street begins. A stone lantern head hid the clock from the doors of Sorevis and Ayalito (work/check-views.mjs),
  // and the north post of the west bridge stands right before the eyes of whoever comes out of Sorevis: it keeps its pot. The
  // south one stays bare: behind it is the signpost, with a lamp of its own.
  for (const [x, z] of [[-1, -8], [3, -8], [-1, 16], [3, 16], [13, 2], [13, 6], [-11, 6]]) {
    if (map.name(x, 52, z) !== "potted_azalea_bush" || map.name(x, 51, z) !== "red_terracotta") throw new Error(`the end post of a bridge has changed at ${x}, ${z}: ${map.name(x, 52, z)} on ${map.name(x, 51, z)}`);
    map.set(x, 52, z, x === -11 ? null : "lantern");
  }
  // On the low wall beside the steps to the parkour. The bush over the north edge of those steps stays: without it the way finder
  // sends walkers along that edge, into the roof post at head height.
  for (const [x, y, z] of [[-17, 53, 18], [-20, 54, 18]]) {
    if (map.name(x, y, z) || !map.name(x, y - 1, z)) throw new Error(`no wall for a lantern at ${x}, ${y}, ${z}`);
    map.set(x, y, z, "lantern");
  }
  // On every third post of the rail along the walk behind the club, as far as it goes.
  for (let z = -47; z <= -41; z += 3) if (/fence$/.test(map.name(11, 52, z) ?? "") && !map.name(11, 53, z)) map.set(11, 53, z, "lantern");
  // On the ledge beside the stair of Genesis, between the lantern that stood there (x 31) and its foot.
  const floor = (x, z, y) => { while (y > 45 && (bare(map.name(x, y, z)) || /_leaves$|^pink_wool$|_stained_glass$|_petals$/.test(map.name(x, y, z)))) y -= 1; return y; };
  for (const x of [26, 28]) light([x, floor(x, -4, 56) + 1, -4], ["andesite_wall", "toro_head"]);
}

// ---- The gate and the steps of the range ----
// Under the gate stood a pillar of two stones over a hole, and beside it a stone at the height of a head over a gap: the steps
// are three blocks wide now, and the bank beside them is whole.
function range(map) {
  for (const [x, y, z] of [[8, 50, -37], [8, 51, -37], [8, 50, -38], [8, 51, -38], [8, 51, -39], [8, 50, -39], [9, 50, -39]]) map.set(x, y, z, null);
  for (const [x, y, z] of [[8, 52, -39], [8, 52, -40], [8, 53, -40], [8, 52, -41], [8, 53, -41]]) if (map.name(x, y, z)) throw new Error(`no room on the steps at ${x}, ${y}, ${z}: ${map.name(x, y, z)}`);
  map.set(7, 50, -38, "stone_bricks");
  for (let x = 8; x <= 10; x += 1) map.set(x, 50, -41, "stone"); // under the second step
}

// ---- Places to stop beside a way ----
function spots(map) {
  const put = (x, z, what, y = 50) => { if (!bare(there(map, x, y, z)) || !map.name(x, y - 1, z)) throw new Error(`no room for ${what} at ${x}, ${y}, ${z}: ${there(map, x, y, z)}`); stand(map, x, y, z, what); };
  // On the west street, under the bank of the pavilion: a red bench that looks at the houses.
  put(-8, -4, "ny_bench_left[facing=west]"); put(-8, -3, "ny_bench_right[facing=west]");
  // A bench that looks at the ice, and in the bay across the street a dwarf pine.
  put(11, -10, "ny_bench_left[facing=north]"); put(10, -10, "ny_bench_right[facing=north]");
  // One that looks at the tree from the south-west.
  bench(map, [7, 50, -22], [8, -22], "south");
  // At the foot of the stair of Genesis a small shrine on a stone with a snowy shrub beside it, and in the corner beside the
  // barrel a drinks machine.
  put(21, -10, "chiseled_stone_bricks"); put(21, -10, "ny_hokora[facing=west]", 51); put(21, -11, "spruce_leaves[persistent=true]");
  put(21, -12, "wa_vending_cream_low[facing=south]"); map.set(21, 51, -12, "wa_vending_cream_top[facing=south]");
}
// A little shrine by the road for the god of the place, on a stone: a house of boards with a tiled roof full of snow, dark
// inside with a round mirror, a rope of straw and paper over the opening. It faces south.
function shrine(map) {
  const step = (y, z0, z1, x0 = 1, x1 = 15) => [box([x0, y, z0], [x1, y + 1.2, z1], "tile"), box([x0 + 0.2, y + 1.2, z0 + 0.2], [x1 - 0.2, y + 1.7, z1 - 0.2], "snow")];
  map.define("ny_hokora", { textures: { boards: "block/spruce_planks", dark: "block/dark_oak_planks", tile: "block/deepslate_tiles", snow: "block/snow", straw: "block/hay_block_side", white: "block/white_wool", inside: "block/black_concrete", gold: "block/gold_block" }, elements: [
    box([2.5, 0, 3], [13.5, 1.2, 14], "dark"), box([3.5, 1.2, 4], [12.5, 9.6, 12.6], "boards"), box([5, 1.2, 12.6], [11, 8.2, 12.8], "inside"), box([7, 3, 12.7], [9, 5, 12.9], "gold"),
    box([3, 1.2, 12.4], [4.2, 9.6, 13.6], "dark"), box([11.8, 1.2, 12.4], [13, 9.6, 13.6], "dark"), box([2.6, 8.8, 12.4], [13.4, 9.8, 13.8], "dark"),
    box([4, 7.6, 13.6], [12, 8.3, 14.2], "straw"), box([5.6, 5.8, 13.9], [6.4, 7.6, 14.1], "white"), box([9.6, 5.8, 13.9], [10.4, 7.6, 14.1], "white"),
    ...step(9.6, 1, 15.8), ...step(10.8, 3, 13.8, 1.4, 14.6), ...step(12, 5, 11.8, 1.8, 14.2), box([1.6, 13.2, 6.8], [14.4, 14.4, 10], "dark"), box([2, 14.4, 7.2], [14, 14.9, 9.6], "snow")
  ] });
}
