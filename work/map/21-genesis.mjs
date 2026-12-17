// Genesis: an observatory on the eastern slope that looks down instead of up. A hall with eight sides stands half on the rock and
// half over the void; under its dome of copper and glass lies a piece of savanna, deep enough to look down into from the gallery.
// The people and the herd in it, the lamp under the dome and the telescope: src/features/genesis.js.
import { GENESIS, HOUSES } from "../../src/places.js";
import { blend, chance } from "../map-lib.mjs";
import { kanban } from "./01-furniture-wa.mjs";

const [CX, GROUND, CZ] = GENESIS.middle, FLOOR = GENESIS.floor; // the cell under the middle of the dome; the boards of the gallery
const SILL = FLOOR + 10; // the first glass

// Rings around the middle: 0..7 the savanna, 8 the rail and the posts of the dome, 9 and 10 the gallery, 11 the wall, 12 and 13 the eaves.
const ring = (x, z) => { const a = Math.abs(x - CX), b = Math.abs(z - CZ); return Math.ceil(Math.max(a, b, (a + b + 5) / 2)); };
function rings(from, to, fn) {
  for (let x = CX - to; x <= CX + to; x += 1) for (let z = CZ - to; z <= CZ + to; z += 1) { const r = ring(x, z); if (r >= from && r <= to) fn(x, z, r); }
}
// The way to the middle, for stairs and whatever leans against something.
const inward = (x, z) => { const a = x - CX, b = z - CZ; return Math.abs(a) > Math.abs(b) ? (a > 0 ? "west" : "east") : b > 0 ? "north" : "south"; };
const BACK = { north: "south", south: "north", west: "east", east: "west" };
const corner = (x, z, r) => { const a = Math.abs(x - CX), b = Math.abs(z - CZ); return (a === r && b === r - 5) || (b === r && a === r - 5); };
// Patches two or three blocks wide instead of single dots.
const patch = (list, size, salt) => (x, y, z) => list[Math.floor(((chance(Math.floor((x + z) / size), Math.floor(y / 2), Math.floor((x - z) / size), salt) * 3 + chance(x, y, z, salt + 1)) / 4) * list.length)];

const plaster = patch(["mushroom_stem", "mushroom_stem", "smooth_sandstone", "mushroom_stem"], 3, 211);
const boards = blend({ spruce_planks: 6, dark_oak_planks: 1 }, 212);
const rock = patch(["dripstone_block", "packed_mud", "dripstone_block", "packed_mud", "rooted_dirt", "dripstone_block"], 4, 213);
const under = patch(["dripstone_block", "tuff", "packed_mud", "dripstone_block", "granite", "rooted_dirt"], 4, 215);
const base = blend({ cobblestone: 4, andesite: 3, stone_bricks: 2, mossy_cobblestone: 2, cracked_stone_bricks: 1 }, 217);
const tile = blend({ nether_brick: 6, red_nether_brick: 1 }, 218);
const FULL = { nether_brick: "nether_bricks", red_nether_brick: "red_nether_bricks" };

export default function genesis(map) {
  models(map);
  for (const part of [room, way, stage, walls, roof, dome, porch, savanna, gallery]) { let n = 0; map.each(() => { n -= 1; }); part(map); map.each(() => { n += 1; }); if (process.env.COUNT) console.log(`  ${part.name} ${n}`); }
}

// ---------- Own models ----------

const SIDES = ["down", "up", "north", "south", "west", "east"];
const bar = (from, to, texture, sides = SIDES, tint = false) => ({ from, to, faces: Object.fromEntries(sides.map((side) => [side, { texture: `#${texture}`, ...(tint && { tintindex: 0 }) }])) });
const turned = (element, axis, angle, origin) => ({ ...element, rotation: { origin, axis, angle } });
const model = (map, name, elements) => {
  const used = new Set(elements.flatMap((e) => Object.values(e.faces).map((f) => f.texture.slice(1))));
  map.define(name, { textures: Object.fromEntries([...used].map((t) => [t, `block/${t}`])), elements });
};
const WOOD = "stripped_dark_oak_log", METAL = "oxidized_cut_copper", WARM = "cut_copper";

function models(map) {
  // The rail around the savanna: a low one of thin bars, so that one sees and points through it. Arms to where it goes on.
  const arm = { n: ([x0, y0, x1, y1]) => [[x0, y0, 0], [x1, y1, 8]], s: ([x0, y0, x1, y1]) => [[x0, y0, 8], [x1, y1, 16]], w: ([x0, y0, x1, y1]) => [[0, y0, x0], [8, y1, x1]], e: ([x0, y0, x1, y1]) => [[8, y0, x0], [16, y1, x1]] };
  for (const sides of ["ns", "we", "nw", "ne", "sw", "se"]) for (const post of ["", "_post"]) {
    const bars = [...sides].flatMap((s) => [[6.8, 10.4, 9.2, 11.6], [7.5, 5.4, 8.5, 6.2]].map((b) => bar(...arm[s](b), WOOD)));
    model(map, `genesis_rail_${sides}${post}`, [...bars, ...(post ? [bar([7, 0, 7], [9, 10.4, 9], "dark_oak_planks"), bar([6.5, 11.6, 6.5], [9.5, 12.6, 9.5], WOOD)] : [])]);
  }
  // The telescope on its stand: it looks down into the savanna, to the south of itself.
  const down = (element) => turned(element, "x", 22.5, [8, 15, 8]);
  model(map, "genesis_telescope", [
    ...[[-22.5, "z", 4], [22.5, "z", 12]].map(([a, axis, x]) => turned(bar([x - 0.7, 0, 7.3], [x + 0.7, 13.4, 8.7], "dark_oak_planks"), axis, a / 1.6, [8, 13, 8])),
    turned(bar([7.3, 0, 2.6], [8.7, 13.4, 4], "dark_oak_planks"), "x", 14, [8, 13, 8]), bar([6.4, 11.6, 6.4], [9.6, 13.4, 9.6], WARM),
    down(bar([6.2, 13.2, 0], [9.8, 16.8, 10], WARM)), down(bar([5.8, 12.8, 9], [10.2, 17.2, 17], "copper_block")), down(bar([5.4, 12.4, 17], [10.6, 17.6, 18.2], WARM)), down(bar([6.6, 13.6, 18.2], [9.4, 16.4, 18.3], "blue_ice", ["south"])),
    down(bar([6.6, 13.6, -3], [9.4, 16.4, 0], "black_terracotta")), down(bar([7.2, 16.8, 5], [8.8, 18, 11], "black_terracotta"))
  ]);
  // The board of "why": pictures without a word, pins, and a red thread from one to the next. Three blocks wide, two high, flat on the wall.
  const card = (x, y, w, h, paper, marks, tilt) => [bar([x, y, 1.4], [x + w, y + h, 1.7], paper, ["south", "up", "down", "west", "east"]), ...marks.map(([a, b, c, d, t]) => bar([x + a, y + b, 1.7], [x + a + c, y + b + d, 1.95], t, ["south", "up", "down", "west", "east"]))].map((e) => turned(e, "z", tilt, [x + w / 2, y + h, 1.4]));
  const thread = (x0, y0, x1, y1) => { const length = Math.hypot(x1 - x0, y1 - y0), angle = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI; return turned(bar([x0, y0 - 0.25, 2.3], [x0 + length, y0 + 0.25, 2.7], "red_wool"), "z", angle, [x0, y0, 2.5]); };
  const pins = [[7, 25], [23, 27.5], [40, 24.5], [12, 11.5], [29, 14], [42, 9]], joins = [[0, 1], [1, 2], [0, 3], [3, 4], [1, 4], [4, 5], [2, 5]];
  const P = "sandstone_top", Q = "birch_planks";
  model(map, "genesis_why", [
    bar([0, 0, 0], [48, 32, 0.8], "dark_oak_planks"), bar([1.4, 1.4, 0.8], [46.6, 30.6, 1.2], "brown_mushroom_block", ["south"]),
    ...[[0, 0, 48, 1.4], [0, 30.6, 48, 32], [0, 1.4, 1.4, 30.6], [46.6, 1.4, 48, 30.6]].map(([a, b, c, d]) => bar([a, b, 0], [c, d, 1.8], WOOD)),
    ...card(2.6, 17, 9, 9, P, [[2, 2, 5, 3, "red_wool"], [3.6, 5, 1.8, 1.6, "green_wool"]], 4), // a red berry
    ...card(18.6, 19.4, 9, 9, Q, [[3.4, 1.4, 2.2, 3.4, "brown_wool"], [3.2, 4.8, 2.6, 2.2, "orange_terracotta"]], -3), // somebody
    ...card(35.6, 16.6, 9, 9, P, [[1.4, 2, 6, 1.6, "brown_wool"], [7, 2, 1, 1, "orange_terracotta"]], 5), // somebody lying down
    ...card(7.6, 3.4, 9, 9, Q, [[2, 1.6, 5, 1.2, "spruce_planks"], [3, 2.8, 3, 2, "gray_wool"], [3.6, 4.8, 1.8, 2, "light_gray_wool"]], -5), // a fireplace with nothing but smoke
    ...card(24.6, 6, 9, 9, P, [[1, 2, 7, 1.4, "blue_wool"], [1, 4.2, 5, 1.2, "light_blue_wool"]], 3), // water
    ...card(38, 2.6, 7.6, 7, Q, [[2, 1.4, 3.6, 3.6, "sand"], [3.2, 2.4, 1.2, 1.2, "black_wool"]], -6), // a track, an eye, nobody knows
    ...pins.map(([x, y]) => bar([x - 0.6, y - 0.6, 1.9], [x + 0.6, y + 0.6, 3], "red_terracotta")), ...joins.map(([a, b]) => thread(...pins[a], ...pins[b]))
  ]);
  // A tray of dark wood with things from below: bones, two kinds of berries, flint.
  model(map, "genesis_samples", [
    bar([0, 0, 1], [16, 8, 16], "dark_oak_planks"), bar([0.6, 1, 16], [15.4, 7, 16.4], "spruce_planks"), bar([7, 3.4, 16.4], [9, 4.6, 17], METAL), bar([0, 8, 0], [16, 9, 16], WOOD),
    ...[[0, 0], [15.2, 0]].map(([x, z]) => bar([x, 9, z], [x + 0.8, 10.4, 16], WOOD, SIDES)), bar([0, 9, 15.2], [16, 10.4, 16], WOOD), bar([7.6, 9, 1], [8.4, 10, 15.2], WOOD), bar([0.8, 9, 7.6], [15.2, 10, 8.4], WOOD),
    bar([2, 9, 3.4], [6.4, 9.9, 4.4], "bone_block_side"), bar([1.6, 9, 2.8], [2.6, 10.2, 5], "bone_block_side"), bar([5.8, 9, 2.8], [6.8, 10.2, 5], "bone_block_side"), // a bone
    ...[[10, 3, 1.6], [12.4, 2.4, 1.4], [11.4, 5, 1.7]].map(([x, z, s]) => bar([x, 9, z], [x + s, 9 + s, z + s], "red_wool")), // what nobody should eat
    ...[[2.2, 10.4, 1.7], [4.6, 11.6, 1.5], [3, 12.8, 1.4], [5.2, 9.6, 1.3]].map(([x, z, s]) => bar([x, 9, z], [x + s, 9 + s, z + s], "orange_wool")), // what everybody likes
    turned(bar([10, 9, 10], [13, 10.2, 12], "deepslate"), "y", 22.5, [11, 9, 11]), turned(bar([12, 9, 12.6], [13.8, 9.8, 14], "deepslate"), "y", -22.5, [13, 9, 13])
  ]);
  // The lamp that runs along the rib of the dome: a paper ball, white by day, orange in the evening, blue at night (only in the game).
  for (const [name, paper, band] of [["sun", "sandstone_top", "birch_planks"], ["dusk", "orange_terracotta", "birch_planks"], ["moon", "packed_ice", "oxidized_copper"]]) {
    const ball = [[3, 2, 10, 12], [1.6, 4, 12.8, 8], [0.8, 6, 14.4, 4]].flatMap(([c, y, w, h]) => [bar([c, y, c], [c + w, y + h, c + w], paper)]);
    model(map, `wa_chochin_${name}`, [...ball, bar([5, 1, 5], [11, 2, 11], band), bar([5, 14, 5], [11, 15, 11], band), bar([7.4, 15, 7.4], [8.6, 24, 8.6], METAL)]);
  }
  map.need("wa_chochin_sun", "wa_chochin_dusk", "wa_chochin_moon");
  // A skull of some animal of the herd on a little stand.
  model(map, "cup_genesis_skull", [bar([5, 0, 5], [11, 1, 11], "dark_oak_planks"), bar([7.5, 1, 7.5], [8.5, 4, 8.5], METAL), bar([5.8, 4, 4], [10.2, 8, 9], "bone_block_side"), bar([6.4, 4, 9], [9.6, 6.6, 13], "bone_block_side"), ...[4.6, 10.2].map((x) => turned(bar([x, 7, 5], [x + 1.2, 13, 6.2], "dripstone_block"), "z", x < 8 ? 22.5 : -22.5, [x + 0.6, 7, 5.6])), ...[5.7, 9.4].map((x) => bar([x, 5.6, 7.4], [x + 0.9, 6.8, 8.6], "black_terracotta"))]);
}

// ---------- Room for it ----------

const TREE = /leaves|log$|wood$|wool$|stained_glass|grass$|dandelion|poppy|bluet|^snow|lantern$|vine|bush$/;
// How far the glass goes out at a height, and whether a cell lies within it.
const DOME = [8, 8, 8, 7, 7, 6, 5, 4, 2]; // from SILL upwards
const wide = (x, z) => { const a = Math.abs(x - CX), b = Math.abs(z - CZ); return Math.max(a, b, ((a + b) * 8) / 11); };

function room(map) {
  // The branches of the old cherry hang over the roof, they do not grow through it.
  const top = (r) => (r >= 13 ? 62 : r >= 11 ? 63 : r >= 9 ? 66 : 75);
  rings(0, 14, (x, z, r) => {
    for (let y = FLOOR + 1; y <= (r === 14 ? 60 : top(r)); y += 1) {
      const n = map.name(x, y, z);
      if (!n) continue;
      if (y > 64 && wide(x, z) > (DOME[y - SILL] ?? 2) + 2) continue;
      if (r > 11 ? TREE.test(n) && (y > FLOOR + 3 || r < 13) : true) map.set(x, y, z, null);
    }
    if (r <= 7) for (let y = GROUND - 1; y <= FLOOR; y += 1) map.set(x, y, z, null);
  });
}

// ---------- The way from the plaza ----------

const paving = blend({ stone_bricks: 6, polished_tuff: 2, cracked_stone_bricks: 2, mossy_stone_bricks: 1 }, 221); // nothing that 60-island.mjs puts boulders on
const swept = (x, y, z) => `${paving(x, y, z)}[warm=true]`; // somebody keeps it free of snow

function way(map) {
  const clear = (x, z, floor, up = 4) => { for (let y = floor + 1; y <= floor + up; y += 1) if (map.name(x, y, z) && !/pink_wool|stained_glass/.test(map.name(x, y, z))) map.set(x, y, z, null); };
  const fill = (x, z, floor) => { for (let y = floor - 1; y > 46 && !map.name(x, y, z); y -= 1) map.set(x, y, z, base(x, y, z)); };
  // Seven long steps between the gatehouse and the bushes of IronLab, three blocks wide.
  for (let x = 22; x <= 35; x += 1) {
    const level = Math.min(FLOOR, 49 + Math.max(0, Math.floor((x - 22) / 2))), step = x >= 24 && x % 2 === 0 && x <= 34;
    for (let z = -8; z <= -6; z += 1) { clear(x, z, level); map.set(x, level, z, step ? "stone_brick_stairs[facing=east]" : swept(x, level, z)); fill(x, z, level); }
    // A wall of field stones holds the way up towards the bushes.
    if (x >= 26) { if (!/leaves|log|wood/.test(map.name(x, level, -5) ?? "")) { clear(x, -5, level - 1, 3); map.set(x, level, -5, base(x, level, -5)); fill(x, -5, level); } }
  }
  // Under the cherry: a cut through the rock, then the forecourt.
  for (let x = 33; x <= 43; x += 1) for (let z = -18; z <= -6; z += 1) {
    const path = x <= 36 ? z >= -12 : z <= -9;
    if (!path || (x <= 34 && z < -9) || x + z < 20 && x < 38 && z < -12) continue;
    if (/wood$/.test(map.name(x, FLOOR + 1, z) ?? "") || /wood$/.test(map.name(x, FLOOR, z) ?? "")) continue; // the trunk and its roots stay
    const lane = x <= 36 ? z >= -11 && z - x * 0 <= -6 : z >= -15 && z <= -10;
    clear(x, z, FLOOR, 4);
    map.set(x, FLOOR, z, lane ? swept(x, FLOOR, z) : chance(x, 1, z, 222) < 0.6 ? "gravel" : "mossy_cobblestone"); fill(x, z, FLOOR);
  }
  // The rock of the island is a shell; where the cut opens it, it gets a face again.
  const STONE = /^(stone|grass_block|dirt|cobblestone|andesite|cracked_stone_bricks)$/, covered = (x, y, z) => { if (map.name(x, y, z)) return false; for (let h = 1; h <= 6; h += 1) if (STONE.test(map.name(x, y + h, z) ?? "")) return true; return false; };
  const face = [];
  for (let x = 33; x <= 36; x += 1) for (let z = -20; z <= -10; z += 1) for (let y = FLOOR; y <= 61; y += 1) if (covered(x, y, z) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !map.name(x + a, y, z + b) && !covered(x + a, y, z + b))) face.push([x, y, z]);
  for (const at of face) map.set(...at, chance(...at, 224) < 0.75 ? "stone" : "mossy_cobblestone");
  // Stone lanterns along it, always one ahead.
  for (const [x, z] of [[23, -9], [27, -5], [31, -5], [34, -9], [36, -12], [39, -16], [39, -9], [42, -18], [42, -8]]) {
    let y = FLOOR + 2; while (y > 46 && !map.name(x, y, z)) y -= 1;
    if (/leaves|wood|log|lantern|toro/.test(map.name(x, y, z) ?? "")) continue;
    map.set(x, y + 1, z, "wa_toro");
  }
}

// ---------- What it stands on ----------

const beam = (x, z) => `stripped_dark_oak_log[axis=${/west|east/.test(inward(x, z)) ? "z" : "x"}]`; // along the ring
const across = (x, z) => `dark_oak_log[axis=${/west|east/.test(inward(x, z)) ? "x" : "z"}]`;

function stage(map) {
  rings(8, 11, (x, z, r) => {
    map.set(x, FLOOR, z, r === 8 || r === 11 ? beam(x, z) : boards(x, FLOOR, z));
    // On the side of the island a wall of field stones, over the void beams and struts that lean against the rock of the savanna.
    if (x <= 50) { for (let y = FLOOR - 1; y > 46 && !map.name(x, y, z); y -= 1) if (r === 11 || r === 8 || y === FLOOR - 1) map.set(x, y, z, r === 8 ? rock(x, y, z) : base(x, y, z)); return; }
    const t = /west|east/.test(inward(x, z)) ? z - CZ : x - CX, straight = Math.abs(x - CX) === r || Math.abs(z - CZ) === r, strut = straight ? t % 3 === 0 : corner(x, z, r);
    if (strut) { map.set(x, FLOOR - 1, z, across(x, z)); if (r < 11) map.set(x, FLOOR - 12 + r, z, across(x, z)); if (r === 10 || r === 9) map.set(x, FLOOR - 13 + r, z, `dark_oak_stairs[facing=${inward(x, z)},half=top]`); }
    else if (r === 11) map.set(x, FLOOR - 1, z, `dark_oak_slab[type=top]`);
  });
  // The earth of the savanna: a bowl of rock that hangs in the frame and runs out into a point below.
  rings(8, 8, (x, z) => { for (let y = GROUND - 2; y < FLOOR; y += 1) map.set(x, y, z, y >= FLOOR - 1 ? `stripped_spruce_log[axis=${/west|east/.test(inward(x, z)) ? "z" : "x"}]` : rock(x, y, z)); });
  rings(0, 7, (x, z) => { map.set(x, GROUND - 2, z, under(x, GROUND - 2, z)); });
  const DEEP = [7.4, 6, 4.4, 2.8, 1.4];
  DEEP.forEach((r, i) => {
    const y = GROUND - 3 - i;
    for (let x = 50; x <= CX + 9; x += 1) for (let z = CZ - 9; z <= CZ + 9; z += 1) {
      const d = Math.hypot(x - CX, z - CZ) + chance(x >> 1, i, z >> 1, 226) * 1.6 - 0.6;
      if (d > r || map.name(x, y, z)) continue;
      map.set(x, y, z, under(x, y, z));
      const next = DEEP[i + 1] ?? 0;
      if (d > next + 0.8 && !map.name(x, y - 1, z) && chance(x, y, z, 227) < 0.22) map.set(x, y - 1, z, chance(x, y, z, 228) < 0.5 ? "pointed_dripstone[vertical_direction=down,thickness=tip]" : "hanging_roots");
    }
  });
}

// ---------- The wall ----------

function walls(map) {
  const top = FLOOR + 5; // the beam the roof lies on
  rings(11, 11, (x, z) => {
    const side = inward(x, z), out = BACK[side], flat = Math.abs(x - CX) === 11 || Math.abs(z - CZ) === 11, t = /west|east/.test(side) ? z - CZ : x - CX, n = Math.abs(t);
    map.set(x, top, z, beam(x, z));
    const column = (states) => states.forEach((state, i) => map.set(x, FLOOR + 1 + i, z, typeof state === "function" ? state(x, FLOOR + 1 + i, z) : state));
    const post = "dark_oak_log", low = "dark_oak_planks", window = `wa_window[facing=${out}]`;
    if (!flat || corner(x, z, 11)) { column(corner(x, z, 11) ? [post, post, post, post] : [low, plaster, plaster, plaster]); return; }
    if (out === "west") { column(n <= 1 ? [null, null, null, null] : n === 2 ? [post, post, post, post] : n === 4 ? [low, window, window, plaster] : [low, plaster, plaster, plaster]); return; }
    // The other three sides have a bay in their middle.
    column(n <= 2 ? [null, null, null, "dark_oak_slab[type=top]"] : n === 3 ? [post, post, post, post] : [low, window, window, plaster]);
  });
  // The bays: a seat by the window in the east, the samples in the north, the maps in the south.
  for (const [dx, dz, out] of [[1, 0, "east"], [0, -1, "north"], [0, 1, "south"]]) for (let t = -3; t <= 3; t += 1) {
    const x = CX + dx * 12 + (dz ? t : 0), z = CZ + dz * 12 + (dx ? t : 0), end = Math.abs(t) === 3;
    map.set(x, FLOOR, z, beam(x, z)); map.set(x, FLOOR - 1, z, end || t === 0 ? across(x, z) : "dark_oak_slab[type=top]");
    for (let y = FLOOR + 1; y <= FLOOR + 4; y += 1) map.set(x, y, z, end ? "stripped_dark_oak_log" : y === FLOOR + 1 ? "dark_oak_planks" : y === FLOOR + 4 ? plaster(x, y, z) : `wa_window[facing=${out}]`);
    map.set(x, top, z, beam(x, z));
  }
  // Grilles outside, before the wall: depth, and no window looks naked.
  for (const n of [-4, 4]) for (const y of [FLOOR + 2, FLOOR + 3]) map.set(CX - 12, y, CZ + n, "wa_koshi[facing=west]");
}

// ---------- The roof ----------

function roof(map) {
  const y0 = FLOOR + 5, free = (x, y, z) => !/acacia_door|jungle|glowstone|sandstone/.test(map.name(x, y, z) ?? ""), put = (x, y, z, state) => { if (free(x, y, z)) map.set(x, y, z, state); };
  rings(9, 13, (x, z, r) => {
    const t = tile(x, y0, z), face = inward(x, z);
    if (r === 13) {
      // The rim is pale as on the old houses and rises towards the corners.
      const near = Math.min(...[[13, 8], [8, 13]].map(([a, b]) => Math.abs(Math.abs(x - CX) - a) + Math.abs(Math.abs(z - CZ) - b)));
      if (near === 0) { put(x, y0, z, "smooth_sandstone"); put(x, y0 + 1, z, "smooth_sandstone_slab"); } else put(x, y0, z, near <= 2 ? "smooth_sandstone_slab[type=top]" : "smooth_sandstone_slab");
      return;
    }
    if (r === 12) { if (!map.name(x, y0, z)) put(x, y0, z, `${t}_slab[type=top]`); if (map.name(x, y0, z) === "stripped_dark_oak_log") put(x, y0 + 1, z, `${t}_slab`); return; }
    put(x, y0 + 12 - r, z, `${t}_stairs[facing=${face}]`);
    if (r < 11) put(x, y0 + 11 - r, z, "spruce_planks"); // the ceiling
    if (r === 9) { put(x, y0 + 4, z, `${t}_slab`); }
  });
  // Ridges over the eight corners, with a pale stone at their foot and something that rings in the wind.
  for (const [a, b] of [[1, 0], [0, 1]]) for (const s of [-1, 1]) for (const q of [-1, 1]) for (let r = 9; r <= 12; r += 1) {
    const x = CX + (a ? s * r : q * (r - 5)), z = CZ + (b ? s * r : q * (r - 5));
    put(x, y0 + 13 - r, z, r === 12 ? "nether_brick_slab" : "nether_bricks"); if (r < 12) put(x, y0 + 14 - r, z, "nether_brick_slab");
    if (r === 12) { const ex = CX + (a ? s * 13 : q * 8), ez = CZ + (b ? s * 13 : q * 8); if (!map.name(ex, y0 - 1, ez)) map.set(ex, y0 - 1, ez, "wa_chochin_paper"); }
  }
  // Rafters under the eaves.
  rings(12, 12, (x, z) => { const t = /west|east/.test(inward(x, z)) ? z - CZ : x - CX; if ((Math.abs(x - CX) === 12 || Math.abs(z - CZ) === 12) && t % 2 === 0 && !map.name(x, y0 - 1, z)) map.set(x, y0 - 1, z, `dark_oak_stairs[facing=${inward(x, z)},half=top]`); });
}

// ---------- The dome ----------

const copper = patch(["waxed_weathered_cut_copper", "waxed_weathered_cut_copper", "waxed_oxidized_cut_copper"], 3, 219);
const rib = (x, z) => { const a = Math.abs(x - CX), b = Math.abs(z - CZ), [hi, lo] = a > b ? [a, b] : [b, a]; return hi > 0 && Math.abs(lo - hi * 0.4) < 0.5; };

function dome(map) {
  rings(8, 8, (x, z) => {
    const post = corner(x, z, 8);
    if (post) map.fill([x, FLOOR + 1, z], [x, FLOOR + 6, z], "dark_oak_log");
    map.set(x, FLOOR + 7, z, beam(x, z)); map.set(x, FLOOR + 8, z, post ? "dark_oak_log" : plaster(x, FLOOR + 8, z)); map.set(x, FLOOR + 9, z, "waxed_oxidized_cut_copper");
    if (post) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (ring(x + dx, z + dz) === 8) map.set(x + dx, FLOOR + 6, z + dz, `dark_oak_stairs[facing=${dx > 0 ? "west" : dx < 0 ? "east" : dz > 0 ? "north" : "south"},half=top]`);
  });
  DOME.forEach((r, i) => {
    const y = SILL + i, next = DOME[i + 1] ?? -1;
    for (let x = CX - 8; x <= CX + 8; x += 1) for (let z = CZ - 8; z <= CZ + 8; z += 1) {
      const d = wide(x, z);
      if (d > r + 0.2) continue;
      const shell = d > next + 0.2 || d > r - 0.8;
      if (!shell) continue;
      const line = z === CZ && Math.abs(x - CX) > 0; // the lamp runs along this one
      map.set(x, y, z, i === DOME.length - 1 ? "waxed_oxidized_copper" : rib(x, z) || line ? copper(x, y, z) : "glass[warm=true]");
    }
  });
  // What stands on top of it: rings of copper around a lantern, as on a pagoda.
  const y = SILL + DOME.length;
  map.set(CX, y, CZ, "waxed_oxidized_copper"); map.set(CX, y + 1, CZ, "waxed_oxidized_chiseled_copper"); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) map.set(CX + a, y, CZ + b, "waxed_oxidized_cut_copper_slab");
  map.set(CX, y + 2, CZ, "lantern"); map.set(CX, y + 3, CZ, "waxed_oxidized_cut_copper_slab"); map.set(CX, y + 4, CZ, "lightning_rod[facing=up]");
}

// ---------- The entrance ----------

function porch(map) {
  const { sign } = HOUSES.find((h) => h.project === "genesis"), x1 = CX - 12, x0 = x1 - 2, y0 = FLOOR + 5;
  map.fill([x0 - 1, FLOOR + 1, CZ - 5], [x1, y0 + 5, CZ + 5], (x, y, z) => (/slab|stairs|brick|stone|chochin|koshi/.test(map.name(x, y, z) ?? "") && (y < y0 || Math.abs(z - CZ) < 5) ? null : undefined));
  for (const s of [-1, 1]) {
    map.set(x0, FLOOR + 1, CZ + s * 3, "stone_bricks"); map.fill([x0, FLOOR + 2, CZ + s * 3], [x0, y0 - 1, CZ + s * 3], "stripped_dark_oak_log");
    map.fill([x0, y0, CZ + s * 3], [x1, y0, CZ + s * 3], "dark_oak_log[axis=x]");
    // A gable with the curve of the old roofs: flat at the eaves, steep at the ridge, pale at the rim.
    for (let x = x0 - 1; x <= x1 + 1; x += 1) {
      const rim = x === x0 - 1, up = s < 0 ? "south" : "north", away = s < 0 ? "north" : "south", put = (d, y, state) => map.set(x, y, CZ + s * d, state), m = rim ? "smooth_sandstone" : tile(x, 1, s);
      put(5, y0, `${m}_slab[type=top]`); put(4, y0 + 1, `${m}_slab`); put(3, y0 + 1, `${m}_stairs[facing=${up}]`); put(2, y0 + 2, `${m}_stairs[facing=${up}]`); put(1, y0 + 3, `${m}_stairs[facing=${up}]`);
      if (rim) { put(2, y0 + 1, `${m}_stairs[facing=${away},half=top]`); put(1, y0 + 2, `${m}_stairs[facing=${away},half=top]`); } else { put(2, y0 + 1, "spruce_planks"); put(1, y0 + 2, "spruce_planks"); }
    }
  }
  for (let x = x0 - 1; x <= x1 + 1; x += 1) { const rim = x === x0 - 1; map.set(x, y0 + 3, CZ, rim ? "smooth_sandstone" : "spruce_planks"); map.set(x, y0 + 4, CZ, rim ? "smooth_sandstone_stairs[facing=west]" : "nether_brick_slab"); }
  // The field of the gable: a beam, plaster, a round window that is lit.
  map.fill([x0, y0, CZ - 2], [x0, y0, CZ + 2], "dark_oak_log[axis=z]"); map.fill([x0, y0 + 1, CZ - 1], [x0, y0 + 1, CZ + 1], "wa_shoji_lit[facing=west]"); map.set(x0, y0 + 2, CZ, "dark_oak_planks");
  kanban(map, sign, { roof: null, ends: false, lamp: null });
  for (const s of [-1, 1]) map.set(x0, y0 - 1, CZ + s * 4, "wa_chochin_paper");
  for (let t = -1; t <= 1; t += 1) map.set(CX - 11, FLOOR + 4, CZ + t, `noren_wa_brown${t ? "" : "_mark"}_banner[facing=west]`);
}

// ---------- The savanna ----------

// Seen from above, north is up, the door is on the left. Water, Mud, reeds, grass, dry earth, red sand, rock, the cave.
const PLAN = [
  "     ggggR     ",
  "    ogAggRR    ",
  "   eggbggRRR   ",
  "  gemWWWwRRRR  ",
  " ggmWWWmmdRRRR ",
  "gomWWWmgddccRRR",
  "ggmWWegdddcccRR",
  "geWWmggdFddccRR",
  "gmWWmgbddddgRRR",
  "gmWWeggtddgxgRR",
  " mWWmggggggggr ",
  "  WWmgoggggBg  ",
  "   WWmgggtgr   ",
  "    WmgaggR    ",
  "     mggrr     "
];
const at = (x, z) => PLAN[z - CZ + 7]?.[x - CX + 7] ?? " ";
// How many blocks of rock stand on the ground.
const HILL = { "2,-7": 1, "2,-6": 2, "3,-6": 2, "2,-5": 3, "3,-5": 4, "4,-5": 3, "2,-4": 3, "3,-4": 4, "4,-4": 4, "5,-4": 3, "3,-3": 3, "4,-3": 4, "5,-3": 4, "6,-3": 3, "5,-2": 4, "6,-2": 4, "7,-2": 3, "6,-1": 4, "7,-1": 3, "6,0": 3, "7,0": 3, "5,1": 1, "6,1": 2, "7,1": 2, "6,2": 1, "7,2": 1, "3,6": 1 };

function savanna(map) {
  const made = new Set();
  // Ground in layers of a sixteenth of a block, so that there are hills for somebody who is a third of a block high.
  const TOP = { grass: "grass_block_top", dry: "dirt_path_top", red: "red_sand", mud: "packed_mud", sand: "sand", rock: "dripstone_block" };
  const cross = (texture, size, tall, x, z, y, tint = false) => [0, 1].map((k) => ({ ...turned({ from: k ? [x, y, z - size / 2] : [x - size / 2, y, z], to: k ? [x, y + tall, z + size / 2] : [x + size / 2, y + tall, z], faces: {} }, "y", 45, [x, y, z]), faces: Object.fromEntries((k ? ["west", "east"] : ["north", "south"]).map((side) => [side, { texture: `#${texture}`, uv: [0, 0, 16, 16], ...(tint && { tintindex: 0 }) }])) }));
  const leaf = (x, y, z, a, h, b = a) => bar([x - a / 2, y, z - b / 2], [x + a / 2, y + h, z + b / 2], "acacia_leaves", SIDES, true);
  const dots = (texture, places, s = 1.2) => places.map(([x, y, z]) => bar([x, y, z], [x + s, y + s, z + s], texture));
  const MORE = {
    tuft: (h) => cross("short_dry_grass", 9, 7, 5, 6, h), tuft2: (h) => [...cross("short_dry_grass", 8, 6, 11, 10, h), ...cross("short_dry_grass", 7, 5, 4, 12, h)], tall: (h) => [...cross("tall_dry_grass", 10, 10, 9, 7, h), ...cross("short_dry_grass", 7, 5, 4, 12, h)],
    bush: (h) => [leaf(8, h, 8, 8, 4, 7), leaf(9, h + 4, 7.4, 5, 2)],
    orange: (h) => [leaf(8, h, 8, 10, 5, 9), leaf(7, h + 5, 8, 6, 2.4), ...dots("orange_wool", [[2.6, h + 2, 6], [5, h + 3.4, 12], [12.4, h + 1.6, 7], [9, h + 2.6, 12], [12.4, h + 3, 10], [4.8, h + 6.4, 6], [8, h + 7, 9], [7, h + 2, 2.8], [10.6, h + 3.4, 3]], 1.4)],
    red: (h) => [leaf(8, h, 8, 10, 5, 9), leaf(9, h + 5, 7, 6, 2.4), ...dots("red_wool", [[2.6, h + 2, 6], [5, h + 3.4, 12], [12.4, h + 1.6, 7], [9, h + 2.6, 12], [12.4, h + 3, 10], [7, h + 6.6, 5], [10, h + 7, 8], [7, h + 2, 2.8], [10.6, h + 3.4, 3]], 1.4)],
    reeds: (h) => [...cross("sugar_cane", 9, 15, 5, 5, h, true), ...cross("sugar_cane", 8, 12, 11, 10, h, true), ...cross("sugar_cane", 7, 10, 4, 12, h, true)],
    pebbles: (h) => [bar([3, h, 4], [5.6, h + 1.4, 6], "granite"), bar([10, h, 11], [12, h + 1, 12.6], "dripstone_block"), bar([11.4, h, 3], [12.6, h + 0.8, 4], "granite")],
    bones: (h) => [bar([5, h, 8], [11, h + 0.8, 8.8], "bone_block_side"), ...[5.6, 7.4, 9.2].map((x) => bar([x, h, 5.6], [x + 0.6, h + 2.2, 11], "bone_block_side")), bar([11, h, 7.4], [13.2, h + 1.8, 9.4], "bone_block_side")],
    mound: (h) => [[2, 2, 12, 12, 5], [3.4, 3, 9, 9, 10], [5, 4.6, 6, 6, 17], [6.2, 5.8, 3.4, 3.4, 23], [2.4, 8.4, 4, 4, 12], [10, 9, 3.4, 3.4, 9], [9.6, 3, 3, 3, 14]].map(([x, z, w, d, tall]) => bar([x, h, z], [x + w, h + tall, z + d], "packed_mud")), // termites
    // Stones in a ring and wood upon each other. Nobody has told them what it is for.
    hearth: (h) => [...[[8, 2.6], [11.8, 4], [13.2, 7.8], [11.8, 11.6], [8, 13], [4.2, 11.6], [2.8, 7.8], [4.2, 4]].map(([x, z], i) => bar([x - 1.1, h, z - 1.1], [x + 1.1, h + 1.2 + (i % 3) * 0.3, z + 1.1], i % 2 ? "andesite" : "granite")), ...[0, 45, 90, -45].map((a, i) => turned(bar([7.4, h + i * 0.6, 4.4], [8.6, h + 1 + i * 0.6, 11.6], "dark_oak_log"), "y", a, [8, h, 8]))]
  };
  const ground = (x, y, z, kind, h, more = "") => {
    const name = `savanna_${kind}_${h}${more ? `_${more}` : ""}`;
    if (!made.has(name)) { made.add(name); model(map, name, [bar([0, 0, 0], [16, h, 16], TOP[kind], SIDES, /grass|red/.test(kind)), ...(more ? MORE[more](h) : [])]); }
    map.set(x, y, z, name);
  };
  for (const [name, h, cut] of [["savanna_crown", 7, 0], ["savanna_crown_small", 5, 2]]) model(map, name, [bar([cut, 0, cut], [16 - cut, h, 16 - cut], "acacia_leaves", SIDES, true)]);
  // An acacia has a grey trunk that forks under its flat crown.
  const fork = [1, -1].map((s) => turned(bar([7, 5, 7], [9, 17, 9], "acacia_log"), "z", -32 * s, [8, 6, 8]));
  model(map, "savanna_trunk", [bar([6.4, 0, 6.4], [9.6, 16, 9.6], "acacia_log")]); model(map, "savanna_trunk_fork", [bar([6.4, 0, 6.4], [9.6, 8, 9.6], "acacia_log"), ...fork]);
  const trunk = (x, y, z, tall) => { for (let h = 0; h < tall; h += 1) map.set(x, y + h, z, h === tall - 1 ? "savanna_trunk_fork" : "savanna_trunk"); };
  const wave = (x, z) => Math.sin(x * 0.9 + z * 0.5) + Math.sin(z * 1.1 - x * 0.4);
  rings(0, 7, (x, z) => {
    const c = at(x, z), key = `${x - CX},${z - CZ}`, deep = GROUND - 1;
    if (/[Ww]/.test(c)) { map.set(x, deep - 1, z, "clay"); map.set(x, deep, z, "water[open=true,warm=true]"); if (c === "w") map.fill([x, GROUND, z], [x, GROUND + 2, z], "water[level=8,warm=true]"); return; }
    map.set(x, deep, z, /[rR]/.test(c) ? rock(x, deep, z) : "dirt");
    if (c === "R") {
      const n = HILL[key] ?? 2;
      for (let y = GROUND; y < GROUND + n; y += 1) map.set(x, y, z, rock(x, y, z));
      const h = 3 + Math.floor(chance(x, 5, z, 232) * 9), dry = chance(x, 6, z, 233);
      if (key !== "2,-4") ground(x, GROUND + n, z, n > 2 && dry < 0.55 ? "grass" : "rock", h, n > 2 && dry < 0.2 ? "bush" : dry < 0.4 && n > 2 ? "tuft" : "");
      else map.set(x, GROUND + n - 1, z, "water[open=true,warm=true]");
      return;
    }
    if (c === "c") { ground(x, GROUND, z, "dry", 6, key === "5,-1" ? "bones" : ""); if (x - CX > 3) { map.set(x, GROUND + 2, z, rock(x, 1, z)); map.set(x, GROUND + 3, z, x - CX > 4 ? rock(x, 2, z) : "savanna_rock_6"); } return; }
    const r = chance(x, 1, z, 234), low = /[me]/.test(c) ? 3 : 8, h = Math.max(2, Math.min(13, Math.round(low + wave(x, z) * (low > 4 ? 1.6 : 0.5))));
    if (c === "m" || c === "e") ground(x, GROUND, z, r < 0.3 && c === "m" ? "sand" : "mud", h, c === "e" ? "reeds" : r > 0.8 ? "pebbles" : "");
    else if (c === "r") ground(x, GROUND, z, "red", h + 2, r < 0.3 ? "tuft" : r < 0.5 ? "pebbles" : "");
    else if (c === "d") ground(x, GROUND, z, "dry", 6, r < 0.15 ? "pebbles" : "");
    else if (c === "F") ground(x, GROUND, z, "dry", 6, "hearth");
    else if (/[ABa]/.test(c)) ground(x, GROUND, z, "grass", 16);
    else if (c === "t") { ground(x, GROUND, z, "mud", 8, "mound"); }
    else ground(x, GROUND, z, "grass", h, { o: "orange", x: "red", b: "bush" }[c] ?? (r < 0.22 ? "tuft" : r < 0.42 ? "tuft2" : r < 0.56 ? "tall" : ""));
  });
  if (!made.has("savanna_rock_6")) { ground(CX, GROUND, CZ, "rock", 6); ground(CX, GROUND, CZ, "dry", 6); }
  // Acacias: a thin trunk and a flat crown, two or three blocks high.
  const crown = (x, y, z, cells, kind = "savanna_crown") => { for (const [a, b] of cells) if (ring(x + a, z + b) <= 7 && !map.name(x + a, y, z + b)) map.set(x + a, y, z + b, kind); };
  const PLUS = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]], SQUARE = [...PLUS, [1, 1], [-1, 1], [1, -1], [-1, -1]], WIDE = [...SQUARE, [2, 0], [-2, 0], [0, 2], [0, -2]];
  rings(0, 7, (x, z) => {
    const c = at(x, z), y = GROUND + 1;
    if (c === "A") { trunk(x, y, z, 3); crown(x, y + 3, z, WIDE); crown(x + 1, y + 2, z + 1, [[0, 0]], "savanna_crown_small"); crown(x, y + 4, z, PLUS.slice(0, 3), "savanna_crown_small"); }
    if (c === "B") { trunk(x, y, z, 2); crown(x, y + 2, z, WIDE); crown(x, y + 3, z, [[0, 0], [0, -1]], "savanna_crown_small"); }
    if (c === "a") { trunk(x, y, z, 1); crown(x, y + 1, z, SQUARE.slice(0, 7)); }
  });
}

// ---------- On the gallery ----------

function gallery(map) {
  const way = GENESIS.ladder; // a gap in the rail, and rungs down
  rings(8, 8, (x, z) => {
    if (map.name(x, FLOOR + 1, z)) return;
    const on = (dx, dz) => ring(x + dx, z + dz) === 8;
    const sides = `${on(0, -1) ? "n" : ""}${on(0, 1) ? "s" : ""}${on(-1, 0) ? "w" : ""}${on(1, 0) ? "e" : ""}`;
    map.set(x, FLOOR + 1, z, x === way[0] && z === way[2] ? "dark_oak_fence_gate[facing=south]" : `genesis_rail_${sides}${(x + z) % 2 || !/ns|we/.test(sides) ? "_post" : ""}`);
  });
  for (let y = GROUND + 1; y <= FLOOR; y += 1) map.set(way[0], y, way[2] - 1, "ladder[facing=north]");

  // North: what was brought up from below. South: the maps. East: a seat with the whole void behind it.
  const n = CZ - 11, s = CZ + 11, e = CX + 11, y = FLOOR + 1;
  for (const t of [-2, -1, 1, 2]) map.set(CX + t, y, n, "genesis_samples[facing=south]");
  map.set(CX, y, n, "chiseled_bookshelf[facing=south,slot_0_occupied=true,slot_1_occupied=true,slot_3_occupied=true,slot_4_occupied=true]"); map.set(CX, y + 1, n, "cup_genesis_skull[facing=south]");
  map.set(CX - 2, y, s, "cartography_table"); map.set(CX - 1, y, s, "lectern[facing=north,has_book=true]"); map.set(CX, y, s, "wa_tansu[facing=north]"); map.set(CX, y + 1, s, "globe[facing=north]"); map.set(CX + 1, y, s, "wa_tansu[facing=north]"); map.set(CX + 1, y + 1, s, "cup_wa_rolled[facing=north]"); map.set(CX + 2, y, s, "wa_stool");
  for (const t of [-2, -1, 0, 1, 2]) map.set(e, y, CZ + t, t % 2 ? "spruce_stairs[facing=east]" : "spruce_stairs[facing=east]");
  map.set(...GENESIS.telescope, "genesis_telescope[facing=west]");
  map.set(CX - 10, y + 1, CZ - 3, "genesis_why[facing=east]"); // it covers the window beside the door, which only the street needs
  // Light for the gallery that does not reach the savanna.
  for (const [a, b] of [[-10, 5], [10, 5], [10, -5], [5, 10], [-5, 10], [5, -10], [-5, -10]]) map.set(CX + a, y, CZ + b, "wa_andon");
}
