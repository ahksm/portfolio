// Japanese furniture for the houses of the east and the south: small models made of the game's own textures.
// A model faces south (its back is at z = 0, the side one looks at is +z); [facing=...] turns it.
// Names decide what the game does with a block: cushion_, cup_, ..._carpet and ..._banner can be walked through
// (PASSABLE in src/world.js), wa_andon, wa_chochin, wa_shoji_lit and the windows of the machines glow (emission there).
const SIDES = ["down", "up", "north", "south", "west", "east"];
const box = (from, to, texture, sides = SIDES) => ({ from, to, faces: Object.fromEntries(sides.map((side) => [side, { texture: `#${texture}` }])) });
const dyed = (from, to, sides = SIDES) => ({ from, to, faces: Object.fromEntries(sides.map((side) => [side, { texture: "#white", tintindex: 0 }])) }); // gets its colour from the name of the block: DYES in src/world.js
const tilt = (element, axis, angle, origin = [8, 8, 8]) => ({ ...element, rotation: { origin, axis, angle } });
const FRONT = ["south"], ROUND = ["up", "north", "south", "west", "east"];

const T = {
  dark: "dark_oak_planks", darklog: "stripped_dark_oak_log", spruce: "spruce_planks", spruced: "stripped_spruce_log", oak: "stripped_oak_log", birch: "birch_planks", jungle: "jungle_planks",
  bamboo: "stripped_bamboo_block", green_bamboo: "bamboo_block", straw: "sandstone_top", hay: "hay_block_side", heri: "green_terracotta", seam: "stripped_oak_log",
  paper: "bone_block_side", white: "white_wool", plain: "white_concrete", black: "black_terracotta", soot: "polished_deepslate", iron: "anvil", steel: "iron_block",
  red: "red_terracotta", redwool: "red_wool", indigo: "blue_concrete", green: "green_terracotta", ochre: "yellow_terracotta", brown: "brown_terracotta", brownwool: "brown_wool", clay: "cyan_terracotta",
  tea: "lime_terracotta", coffee: "brown_concrete", beans: "coarse_dirt", burlap: "mushroom_block_inside", lit: "sandstone_top", moss: "moss_block", pink: "pink_wool", body: "mangrove_planks", cloth: "snow", stone: "andesite", mossy: "mossy_cobblestone", water: "blue_ice", gold: "raw_gold_block", glass: "white_stained_glass"
};

// Mats two by one over a rectangle of floor: neighbours lie across each other, and no four corners meet. What is left over is half a mat.
// kind: "carpet" lies flat on the floor, "deck" is a floor half a block higher, as in old houses; what stands on it is called ..._low.
export function tatami(map, y, [x0, z0], [x1, z1], skip = () => false, kind = "carpet") {
  const done = new Set(), key = (x, z) => `${x},${z}`, free = (x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1 && !skip(x, z) && !done.has(key(x, z)) && !map.name(x, y, z);
  const lay = (x, z, a, b) => { const along = a !== x; map.set(x, y, z, `tatami_wa_${kind}[facing=${along ? "west" : "north"}]`); map.set(a, y, b, `tatami_wa_${kind}[facing=${along ? "east" : "south"}]`); done.add(key(x, z)); done.add(key(a, b)); };
  if ((x1 - x0 + 1) * (z1 - z0 + 1) > 40) { // a hall: herringbone
    for (let z = z0; z <= z1; z += 1) for (let x = x0; x <= x1; x += 1) {
      const step = (((x - x0) - (z - z0)) % 4 + 4) % 4, to = step === 0 ? [x + 1, z] : step === 3 ? [x, z + 1] : null;
      if (to && free(x, z) && free(...to)) lay(x, z, ...to);
    }
  }
  for (let z = z0; z <= z1; z += 1) for (let x = x0; x <= x1; x += 1) {
    if (!free(x, z)) continue;
    const across = ((x - x0 + 2 * (z - z0)) % 4) < 2, ways = across ? [[x + 1, z], [x, z + 1]] : [[x, z + 1], [x + 1, z]], to = ways.find(([a, b]) => free(a, b));
    if (to) lay(x, z, ...to); else { map.set(x, y, z, `tatami_wa_half_${kind}`); done.add(key(x, z)); }
  }
}

const OUT = { 0: [0, 1, "south", "north"], 90: [-1, 0, "west", "east"], 180: [0, -1, "north", "south"], 270: [1, 0, "east", "west"] };
// A name board of wood as it hangs over the door of a Japanese shop: the flat face that the game writes the name on, a log at both
// ends, a little roof over it, a lantern at each side. sign: as in src/places.js; roof: false where the house already has one there.
export function kanban(map, { at: [x, y, z], width, height, yaw }, { face = "stripped_dark_oak_log", rim = "stripped_spruce_log", roof = "dark_oak", lamp = "wa_chochin_paper", ends = true } = {}) {
  const [dx, dz, front, back] = OUT[yaw], axis = dx ? "z" : "x", bx = Math.round(x - dx * 0.51), bz = Math.round(z - dz * 0.51), y0 = Math.round(y - (height - 1) / 2), half = (width - 1) / 2;
  const put = (u, h, v, state) => map.set(bx + (dx ? 0 : u) + dx * v, y0 + h, bz + (dx ? u : 0) + dz * v, state);
  for (let u = -half; u <= half; u += 1) for (let h = 0; h < height; h += 1) put(u, h, 0, `${face}[axis=${axis}]`);
  if (ends) for (const u of [-half - 1, half + 1]) for (let h = 0; h < height; h += 1) put(u, h, 0, rim);
  if (roof) for (let u = -half - 1; u <= half + 1; u += 1) { put(u, height, 0, `${roof}_stairs[facing=${back}]`); put(u, height, 1, `${roof}_slab`); }
  const empty = (u, h, v) => !map.name(bx + (dx ? 0 : u) + dx * v, y0 + h, bz + (dx ? u : 0) + dz * v);
  if (lamp) for (const u of [-half - 1, half + 1]) if (empty(u, height - 1, 1)) put(u, height - 1, 1, lamp);
  return { put, half, front, back };
}

export default function furniture(map) {
  const raised = (elements, by) => elements.map((e) => { const up = ([x, y, z]) => [x, y + by, z]; return { ...e, from: up(e.from), to: up(e.to), ...(e.rotation && { rotation: { ...e.rotation, origin: up(e.rotation.origin) } }) }; });
  const make = (name, elements) => {
    const used = new Set(elements.flatMap((e) => Object.values(e.faces).map((f) => f.texture.slice(1)))), textures = Object.fromEntries([...used].map((k) => [k, `block/${T[k] ?? k}`]));
    map.define(name, { textures, elements });
    // What stands on a low table or on a raised floor stands half a block lower than its own block.
    map.define(name.replace(/_banner$/, "") === name ? `${name}_low` : name.replace(/_banner$/, "_low_banner"), { textures, elements: raised(elements, -8) });
    return elements;
  };

  // ---- Floors: half a tatami mat (two of them, end to end, make one), boards ----
  make("tatami_wa_carpet", [{ from: [1, 0, 0], to: [15, 1, 15.5], faces: { up: { texture: "#straw", tintindex: 0 } } }, box([0, 0, 0], [1, 1, 16], "heri", ["up", "west"]), box([15, 0, 0], [16, 1, 16], "heri", ["up", "east"]), box([1, 0, 15.5], [15, 1, 16], "seam", ["up", "south"])]);
  make("tatami_wa_half_carpet", [{ from: [1, 0, 0.5], to: [15, 1, 15.5], faces: { up: { texture: "#straw", tintindex: 0 } } }, box([0, 0, 0], [1, 1, 16], "heri", ["up", "west"]), box([15, 0, 0], [16, 1, 16], "heri", ["up", "east"]), box([1, 0, 15.5], [15, 1, 16], "seam", ["up", "south"]), box([1, 0, 0], [15, 1, 0.5], "seam", ["up", "north"])]);
  // The same mats as a floor half a block high, the edge of it in dark wood; the step of an alcove in such a room.
  const deck = (more) => [box([0, 0, 0], [16, 7.9, 16], "dark", ["north", "south", "west", "east"]), box([0, 0, 0], [1, 8, 16], "heri", ["up"]), box([15, 0, 0], [16, 8, 16], "heri", ["up"]), box([1, 0, 15.5], [15, 8, 16], "seam", ["up"]), ...more];
  const straw = (z) => ({ from: [1, 0, z], to: [15, 8, 15.5], faces: { up: { texture: "#straw", tintindex: 0 } } });
  make("tatami_wa_deck", deck([straw(0)])); make("tatami_wa_half_deck", deck([straw(0.5), box([1, 0, 0], [15, 8, 0.5], "seam", ["up"])]));
  make("wa_toko", [box([0, 0, 0], [16, 8.6, 14.4], "darklog"), box([0, 0, 14.4], [16, 10, 16], "dark")]);
  make("boards_wa_carpet", [box([0, 0, 0], [16, 1, 16], "dark", ROUND)]);
  make("boards_wa_light_carpet", [box([0, 0, 0], [16, 1, 16], "spruce", ROUND)]);

  // ---- To sit on ----
  for (const [name, knot] of [["red", "ochre"], ["indigo", "plain"], ["green", "ochre"], ["ochre", "red"], ["brown", "straw"]]) {
    make(`cushion_wa_${name}`, [dyed([2, 0, 2], [14, 2.6, 14]), dyed([3, 2.6, 3], [13, 3.2, 13], ROUND), box([7.3, 3.2, 7.3], [8.7, 3.5, 8.7], knot, ROUND)]);
  }
  make("wa_stool", [...[[3.5, 3.5], [11, 3.5], [3.5, 11], [11, 11]].map(([x, z]) => box([x, 0, z], [x + 1.5, 8, z + 1.5], "dark")), box([4, 3, 4], [12, 3.8, 12], "dark"), box([2.8, 8, 2.8], [13.2, 9.6, 13.2], "darklog"), box([3.4, 9.6, 3.4], [12.6, 11.6, 12.6], "red", ROUND)]);

  // ---- Low tables ----
  const leg = (x, z) => box([x, 0, z], [x + 2, 6, z + 2], "darklog");
  make("wa_table", [box([0, 6, 0], [16, 8, 16], "dark"), leg(1, 1), leg(13, 1), leg(1, 13), leg(13, 13), box([2, 4.6, 2], [14, 6, 3], "darklog"), box([2, 4.6, 13], [14, 6, 14], "darklog")]);
  make("wa_table_end", [box([0, 6, 0], [16, 8, 15.5], "dark"), leg(1, 12), leg(13, 12), box([2, 4.6, 12.5], [14, 6, 13.5], "darklog")]);
  make("wa_table_mid", [box([0, 6, 0], [16, 8, 16], "dark")]);
  // A quarter of a kotatsu, a table with a blanket over a little stove; the model is the south-eastern one.
  for (const dye of ["red", "indigo"]) make(`kotatsu_wa_${dye}`, [dyed([0, 0, 0], [16, 1.6, 16], ROUND), dyed([0, 1.6, 0], [14.6, 4, 14.6], ROUND), dyed([0, 4, 0], [13.4, 6.4, 13.4], ROUND), box([0, 1.7, 0], [14.7, 2.4, 14.7], "ochre", ["south", "east"]), box([0, 6.4, 0], [12.6, 8, 12.6], "spruced", ROUND)]);

  // ---- The bar and what stands on it ----
  make("wa_bar", [box([0, 13.6, 0], [16, 16, 17.5], "oak"), box([0, 0, 2], [16, 13.6, 13.4], "dark"), box([0, 0, 13.4], [16, 2, 14.4], "darklog"), box([0, 11.6, 13.4], [16, 13.6, 14.4], "darklog"), ...[0.5, 4.5, 8.5, 12.5].map((x) => box([x, 2, 13.4], [x + 2.6, 11.6, 14], "spruced", ["south", "west", "east"]))]);
  make("cup_wa_siphon", [ // two glass bulbs over a flame
    box([2.5, 0, 5], [13.5, 1.2, 11], "dark"), box([11.6, 1.2, 7.4], [12.6, 14, 8.4], "iron"), box([7, 9, 7.4], [11.6, 9.8, 8.4], "iron"),
    box([7, 1.2, 7], [9, 2.8, 9], "gold"), box([5.4, 4.2, 5.4], [10.6, 8.4, 10.6], "coffee"), box([6.2, 3.6, 6.2], [9.8, 9, 9.8], "coffee"), box([7.2, 8.4, 7.2], [8.8, 10.4, 8.8], "plain"), box([5.6, 10.4, 5.6], [10.4, 14.6, 10.4], "glass"), box([6.2, 10.6, 6.2], [9.8, 12.2, 9.8], "coffee"), box([5.2, 14.6, 5.2], [10.8, 15.2, 10.8], "dark")
  ]);
  make("cup_wa_mill", [box([4, 0, 4], [12, 1, 12], "darklog"), box([4.6, 1, 4.6], [11.4, 7, 11.4], "jungle"), box([6, 2, 11.4], [10, 4.6, 11.9], "dark"), box([7.6, 3, 11.9], [8.4, 3.8, 12.5], "gold"), box([5.4, 7, 5.4], [10.6, 8.4, 10.6], "gold"), box([6.4, 8.4, 6.4], [9.6, 9.6, 9.6], "iron"), box([7.6, 9.6, 7.6], [8.4, 11, 8.4], "iron"), box([7.6, 11, 7.6], [14, 11.7, 8.4], "iron"), box([13, 11.7, 7.4], [14.2, 14, 8.6], "dark")]);
  make("cup_wa_drip", [box([1.5, 0, 4.5], [14.5, 1, 11.5], "dark"), ...[2.6, 9.4].flatMap((x) => [box([x, 1, 6], [x + 4, 4, 10], "coffee"), box([x - 0.1, 3.4, 5.9], [x + 4.1, 5, 10.1], "plain"), box([x - 0.4, 6.6, 5.6], [x + 4.4, 8.6, 10.4], "plain"), box([x + 0.8, 5, 6.8], [x + 3.2, 6.6, 9.2], "plain"), box([x + 0.4, 8.6, 6.4], [x + 3.6, 8.9, 9.6], "coffee")]), box([1.6, 5.4, 4.8], [2.2, 6.4, 11.2], "iron")]);
  const saucer = (x, z, fill = "coffee", china = "plain") => [box([x - 2, 0, z - 2], [x + 2, 0.5, z + 2], china), box([x - 1.3, 0.5, z - 1.3], [x + 1.3, 2.6, z + 1.3], china), box([x - 0.9, 2.6, z - 0.9], [x + 0.9, 2.7, z + 0.9], fill, ["up"]), box([x + 1.3, 1, z - 0.3], [x + 2, 2, z + 0.3], china)];
  make("cup_wa_set", [...saucer(4.5, 10.5), ...saucer(11.5, 10), box([6.6, 0, 3], [9.4, 3.4, 5.8], "plain"), box([7.2, 3.4, 3.6], [8.8, 4, 5.2], "gold")]);
  make("cup_wa_cake", [...saucer(4.5, 9.5), box([8.4, 0, 6.5], [14.4, 0.5, 12.5], "plain"), box([9.8, 0.5, 8], [13, 2.4, 11], "coffee"), box([9.8, 2.4, 8], [13, 3, 11], "plain"), box([11, 3, 9], [11.9, 3.8, 9.9], "redwool")]);
  make("cup_wa_kettles", [box([1.6, 0, 5], [8.4, 1.4, 11.8], "iron"), box([2.2, 1.4, 5.6], [7.8, 6.6, 11.2], "copper_block"), box([3, 6.6, 6.4], [7, 7.6, 10.4], "copper_block"), box([4.5, 7.6, 7.9], [5.5, 8.6, 8.9], "dark"), box([7.8, 3, 8], [10, 3.8, 8.8], "copper_block"), box([9.6, 3.8, 8], [10.4, 7.4, 8.8], "copper_block"), box([0.8, 3, 8], [1.4, 7.6, 8.8], "dark"), ...saucer(13, 9.4)]);

  // ---- Shelves on a wall: two boards and what stands on them ----
  const shelf = (name, top, low, tall = 16) => make(`wa_shelf_${name}`, [box([0, 8.4, 0], [16, 9.4, 6], "dark"), box([0, 0.4, 0], [16, 1.4, 6], "dark"), box([0, 0, 0], [1, tall, 5.4], "darklog"), box([15, 0, 0], [16, tall, 5.4], "darklog"), ...top(9.4), ...low(1.4)]);
  const row = (n, from, step, size, deep, high, paints) => (y) => Array.from({ length: n }, (_, i) => { const h = Array.isArray(high) ? high[i % high.length] : high, x = from + i * step; return [box([x, y, 1.4], [x + size, y + h, 1.4 + deep], paints[i % paints.length]), ...(h > 4 ? [box([x + 0.3, y + h, 1.8], [x + size - 0.3, y + h + 0.7, 1 + deep], "dark")] : [])]; }).flat();
  shelf("cups", row(5, 1.6, 2.7, 2, 2.4, 2.3, ["plain", "coffee", "plain", "clay", "plain"]), row(4, 1.8, 3.3, 2.5, 3, [2.6, 2.2], ["straw", "plain", "indigo", "brown"]));
  shelf("tins", row(4, 1.7, 3.3, 2.7, 3.2, [4.6, 5.2, 4.2], ["red", "green", "ochre", "brown"]), row(3, 1.8, 4.4, 3.6, 3.6, [5.2, 4.4], ["brown", "straw", "red"]));
  shelf("jars", row(3, 1.8, 4.4, 3.5, 3.4, [5, 5.2], ["beans", "straw", "coffee"]), row(4, 1.7, 3.3, 2.7, 3.2, [4.4, 5.4, 4.4], ["clay", "beans", "brown", "beans"]));
  shelf("books", row(6, 1.4, 2.2, 1.8, 3.6, [5, 4.4, 5.4, 4.8], ["red", "green", "paper", "indigo", "ochre", "brown"]), (y) => [0, 1, 2].map((i) => box([2 + i * 0.5, y + i * 1.5, 1.2], [13 - i * 0.7, y + 1.4 + i * 1.5, 5], ["paper", "indigo", "straw"][i])));
  // Letters: nine pigeonholes.
  make("wa_shelf_letters", [box([0, 0, 0], [16, 16, 0.6], "dark", FRONT), ...[0, 5, 10, 15].flatMap((v) => [box([v, 0, 0.6], [v + 1, 16, 5], "darklog"), box([0, v, 0.6], [16, v + 1, 4.9], "spruced")]),
    ...[[1.4, 1, 3, "paper"], [2.4, 1, 2.2, "straw"], [6.6, 1, 3.4, "plain"], [11.4, 1, 2.4, "paper"], [12.6, 1, 3.2, "red"], [1.6, 6, 2.6, "plain"], [6.4, 6, 3.4, "straw"], [8, 6, 2.6, "paper"], [11.6, 6, 3.2, "indigo"], [1.4, 11, 3.2, "paper"], [3, 11, 2.2, "ochre"], [6.6, 11, 2.6, "paper"], [12, 11, 3.4, "plain"]].map(([x, y, h, c]) => tilt(box([x, y, 1], [x + 2.6, y + h, 4.4], c), "z", (x * 7) % 5 - 2, [x + 1, y, 2])), box([6.4, 11, 2], [7.6, 12.2, 5.6], "paper"), box([8, 11, 2], [9.2, 12.2, 5.4], "straw")]);

  // ---- A drinks machine as it stands in every Japanese street, two blocks high ----
  for (const [name, coat, band] of [["red", "red", "plain"], ["cream", "paper", "red"], ["green", "green", "straw"]]) {
    const cans = ["coffee", "red", "straw", "brown", "clay", "ochre", "coffee", "green"], line = (y, k) => [0, 1, 2, 3, 4].flatMap((i) => [box([2.5 + i * 2.3, y, 13.4], [4.1 + i * 2.3, y + 3.4, 14.6], cans[(i * 3 + k) % 8]), box([2.8 + i * 2.3, y - 1, 14], [3.8 + i * 2.3, y - 0.4, 14.7], "redwool")]);
    make(`wa_vending_${name}_top`, [box([0.5, 0, 1], [15.5, 15.5, 13], coat), box([0.5, 0, 13], [2, 15.5, 14.4], coat), box([14, 0, 13], [15.5, 15.5, 14.4], coat), box([2, 13, 13], [14, 15.5, 14.4], band), box([2, 0, 13], [14, 13, 13.2], "plain", FRONT), ...line(8.8, 0), ...line(3.4, 3), box([2, 1.4, 13], [14, 2.2, 14.2], "steel"), box([2, 7.2, 13], [14, 7.6, 14.2], "steel")]);
    make(`wa_vending_${name}_low`, [box([0.5, 0.8, 1], [15.5, 16, 14], coat), box([1.4, 0, 2], [14.6, 0.8, 13], "black"), box([1.6, 1.8, 14], [14.4, 7, 14.3], "black"), box([2.4, 2.6, 14.3], [13.6, 6, 14.6], "soot"), box([9.6, 9, 14], [13.6, 14.6, 14.4], "steel"), box([10.6, 12.6, 14.4], [12.6, 13.2, 14.6], "black"), box([11, 10, 14.4], [12.4, 11.4, 14.8], "gold"), box([2, 9.6, 14], [8, 14, 14.3], band)]);
  }

  // ---- Cloth: noren over a door or a hatch, scrolls ----
  for (const name of ["indigo", "brown", "red", "green"]) {
    const cloth = [box([0, 14.4, 7.2], [16, 15.8, 8.8], "bamboo"), dyed([0.35, 1.6, 7.6], [15.65, 14.4, 8.4]), dyed([2.4, 13.4, 7.4], [3.8, 15.9, 8.6]), dyed([12.2, 13.4, 7.4], [13.6, 15.9, 8.6])];
    make(`noren_wa_${name}_banner`, cloth);
    // With a plain round mark in the middle.
    make(`noren_wa_${name}_mark_banner`, [...cloth, box([5, 5.4, 7.5], [11, 11.4, 8.5], "paper"), box([6, 4.6, 7.5], [10, 12.2, 8.5], "paper"), box([4.2, 6.4, 7.5], [11.8, 10.4, 8.5], "paper"), dyed([6.2, 6.6, 7.45], [9.8, 10.2, 8.55])]);
  }
  // For the cats: a paw; for a lift: which way it goes.
  const mark = (dye, name, spots) => make(`noren_wa_${dye}_${name}_banner`, [box([0, 14.4, 7.2], [16, 15.8, 8.8], "bamboo"), dyed([0.35, 1.6, 7.6], [15.65, 14.4, 8.4]), dyed([2.4, 13.4, 7.4], [3.8, 15.9, 8.6]), dyed([12.2, 13.4, 7.4], [13.6, 15.9, 8.6]), ...spots.map(([x, y, w, h]) => box([x, y, 7.5], [x + w, y + h, 8.5], "paper"))]);
  const PAW = [[5.4, 3.4, 5.2, 3.4], [6.2, 6.8, 3.6, 1.2], [3.2, 7, 1.9, 2.6], [5.6, 9, 1.9, 2.8], [8.5, 9, 1.9, 2.8], [10.9, 7, 1.9, 2.6]], ARROW = [[6.8, 3.2, 2.4, 5], [4, 7.4, 8, 1.6], [5.2, 9, 5.6, 1.4], [6.4, 10.4, 3.2, 1.4]];
  mark("red", "paw", PAW); mark("indigo", "paw", PAW); mark("red", "up", ARROW); mark("indigo", "down", ARROW.map(([x, y, w, h]) => [x, 15 - y - h, w, h]));
  const scroll = (name, ink) => make(`scroll_wa_${name}_banner`, [box([0.6, 13.6, 0.2], [15.4, 15, 1.6], "darklog"), box([1.6, -14, 0.3], [14.4, 13.6, 0.7], "clay"), box([2.8, -10, 0.7], [13.2, 11, 0.85], "paper"), box([0.6, -15, 0.2], [15.4, -13.6, 1.6], "darklog"), box([7.8, 15, 0.3], [8.2, 18, 0.6], "dark"), ...ink]);
  const stroke = (x, y, w, h, angle = 0, paint = "black") => tilt(box([x, y, 0.85], [x + w, y + h, 1], paint, FRONT), "z", angle, [x + w / 2, y + h / 2, 1]);
  scroll("enso", [stroke(5, 4.6, 5.4, 1.2, 8), stroke(4, -1.2, 1.3, 5.6), stroke(5, -2.8, 4.4, 1.5, -10), stroke(9.8, -1.6, 1, 4.6, 12), stroke(9.4, 2.6, 1, 2.4, 40), stroke(10.6, -8.4, 1.4, 1.4, 0, "red")]);
  scroll("pine", [stroke(8.4, -8, 0.8, 8, -12), stroke(6.8, -1, 0.7, 6, 18), stroke(4, 4, 5, 1.6, 0, "green"), stroke(6, 5.6, 4.4, 1.4, 0, "green"), stroke(8, 0.4, 4.4, 1.5, 0, "green"), stroke(3.6, -2.4, 3.6, 1.2, 0, "green"), stroke(3.4, -8.8, 8.6, 0.5, 4, "clay"), stroke(3.6, -8.6, 1.4, 1.4, 0, "red")]);
  scroll("blank", []);
  scroll("cat", [stroke(6.6, 5.4, 5.4, 4.2, 0, "ochre"), stroke(7.4, 4.8, 3.8, 5.4, 0, "ochre"), stroke(4.6, -8.8, 5.6, 6.2), stroke(5.2, -2.6, 4.4, 1.8), stroke(4.7, -0.8, 5.4, 3.6), stroke(4.7, 2.8, 1.4, 1.4), stroke(8.7, 2.8, 1.4, 1.4), stroke(10.2, -8.8, 1.8, 1), stroke(11.2, -7.8, 0.9, 3.4), stroke(3.4, 8.4, 1.4, 1.4, 0, "red")]);

  // ---- Light ----
  make("wa_andon", [box([2.6, 0, 2.6], [13.4, 1, 13.4], "dark"), ...[[3, 3], [12, 3], [3, 12], [12, 12]].map(([x, z]) => box([x, 1, z], [x + 1, 14.4, z + 1], "dark")), box([3.5, 1.6, 3.5], [12.5, 13.6, 12.5], "lit"), box([3, 7.4, 3], [13, 8, 13], "dark", ["north", "south", "west", "east"]), box([2.6, 13.6, 2.6], [13.4, 14.6, 13.4], "dark", ROUND)]);
  for (const [name, paper] of [["paper", "lit"], ["red", "red"]]) make(`wa_chochin_${name}`, [box([7.6, 13.4, 7.6], [8.4, 16, 8.4], "black"), box([5.4, 12.2, 5.4], [10.6, 13.6, 10.6], "black"), box([4, 2, 4], [12, 12.2, 12], paper), box([3.2, 3.6, 3.2], [12.8, 10.6, 12.8], paper), box([3.1, 6.8, 3.1], [12.9, 7.2, 12.9], "brown", ["north", "south", "west", "east"]), box([5.4, 0.8, 5.4], [10.6, 2, 10.6], "black"), box([7.7, -1.6, 7.7], [8.3, 0.8, 8.3], "red")]);

  // ---- On walls: paper screens like the windows of the old houses, boards, lattice ----
  const lattice = (wood, z, d) => [[0, 0, 1, 16], [7.5, 0, 1, 16], [15, 0, 1, 16], [1, 0, 14, 0.9], [1, 8, 14, 0.8]].map(([x, y, w, h]) => box([x, y, z], [x + w, y + h, z + d], wood));
  for (const [name, wood] of [["shoji", "black"], ["shoji_lit", "dark"]]) make(`wa_${name}`, [box([0, 0, 0.2], [16, 16, 0.9], "paper"), ...lattice(wood, 0.9, 0.7)]);
  // A whole block of paper window, for walls that run like a stair: a lattice on every side. A hair smaller than a block, so that light gets past.
  make("wa_shoji_box", [box([0.2, 0, 0.2], [15.8, 16, 15.8], "paper", ["north", "south", "west", "east"]),
    ...[[0, 0], [14.8, 0], [0, 14.8], [14.8, 14.8]].map(([x, z]) => box([x, 0, z], [x + 1.2, 16, z + 1.2], "black")),
    ...[0, 7.6].flatMap((y) => [[1.2, 0, 14.8, 0.8], [1.2, 15.2, 14.8, 16], [0, 1.2, 0.8, 14.8], [15.2, 1.2, 16, 14.8]].map(([x0, z0, x1, z1]) => box([x0, y, z0], [x1, y + 0.9, z1], "black"))),
    ...[[7.5, 0, 8.5, 0.6], [7.5, 15.4, 8.5, 16], [0, 7.5, 0.6, 8.5], [15.4, 7.5, 16, 8.5]].map(([x0, z0, x1, z1]) => box([x0, 0, z0], [x1, 16, z1], "black"))]);
  make("wa_window", [box([0, 0, 7.6], [16, 16, 8.4], "paper"), ...lattice("dark", 8.4, 0.8), ...lattice("dark", 6.8, 0.8)]);
  make("wa_panel", [box([0, 0, 0], [16, 14.6, 0.9], "spruce"), box([0, 14.6, 0], [16, 16, 2], "dark"), box([0, 0, 0], [16, 1.6, 1.6], "dark"), box([3.4, 1.6, 0.9], [4.6, 14.6, 1.5], "darklog"), box([11.4, 1.6, 0.9], [12.6, 14.6, 1.5], "darklog")]);
  make("wa_panel_light", [box([0, 0, 0], [16, 14.6, 0.9], "birch"), box([0, 14.6, 0], [16, 16, 2], "spruced"), box([0, 0, 0], [16, 1.6, 1.6], "spruced"), box([3.4, 1.6, 0.9], [4.6, 14.6, 1.5], "oak"), box([11.4, 1.6, 0.9], [12.6, 14.6, 1.5], "oak")]);
  make("wa_post", [box([4.5, 0, 0], [11.5, 16, 3], "darklog")]);
  make("wa_koshi", [box([0, 0, 0], [16, 1, 2], "dark"), box([0, 15, 0], [16, 16, 2], "dark"), ...[0.5, 3.7, 6.9, 10.1, 13.3].map((x) => box([x, 1, 0.4], [x + 1.6, 15, 1.8], "darklog"))]);

  // A wooden shutter that slides before a window, and a window that has been shut for a while: grey paper, one pane torn.
  make("wa_shutter", [box([0, 0, 0.4], [16, 16, 1.8], "spruce"), box([0, 0, 1.8], [1.4, 16, 2.4], "darklog"), box([14.6, 0, 1.8], [16, 16, 2.4], "darklog"), box([1.4, 7.2, 1.8], [14.6, 8.8, 2.3], "darklog")]);
  make("wa_window_old", [box([0, 0, 7.6], [7.5, 16, 8.4], "mushroom_stem"), box([8.5, 0, 7.6], [16, 8, 8.4], "mushroom_stem"), box([8.5, 12, 7.6], [16, 16, 8.4], "mushroom_stem"), box([12.6, 8, 7.6], [16, 12, 8.4], "mushroom_stem"), ...lattice("dark", 8.4, 0.8), ...lattice("dark", 6.8, 0.8)]);

  // ---- The dojo ----
  make("wa_bokken", [ // two blocks wide, to the east of its own block: four wooden swords on a rack
    ...[4, 26].flatMap((x) => [box([x, -1, 0], [x + 2, 17, 1.2], "dark"), ...[2, 6.4, 10.8, 15.2].map((y) => box([x + 0.4, y - 0.8, 1.2], [x + 1.6, y, 3.6], "dark"))]),
    ...[[2, "oak"], [6.4, "spruced"], [10.8, "oak"], [15.2, "darklog"]].flatMap(([y, wood], i) => [tilt(box([9.4, y, 1.8], [30.4 - i, y + 1.1, 2.8], wood), "z", 0.8, [9, y, 2]), box([1.6, y, 1.7], [8.8, y + 1.2, 2.9], i === 3 ? "black" : "brown"), box([8.8, y - 0.5, 1.4], [9.5, y + 1.7, 3.2], "dark")])
  ]);
  const bell = (x, y, z) => [box([x, y, z], [x + 3.4, y + 3.6, z + 2.4], "iron"), box([x + 1.1, y + 1.2, z + 2.4], [x + 2.3, y + 2.4, z + 6], "steel"), box([x, y, z + 6], [x + 3.4, y + 3.6, z + 8.4], "iron")];
  make("wa_dumbbells", [...[[0, 1], [14.4, 1], [0, 13], [14.4, 13]].map(([x, z]) => box([x, 0, z], [x + 1.6, 13, z + 1.6], "dark")), box([0, 3, 1.4], [16, 4, 14.2], "spruced"), box([0, 9.6, 1.4], [16, 10.6, 14.2], "spruced"), ...[1.8, 6.2, 10.6].flatMap((x) => [...bell(x, 4, 3.6), ...bell(x, 10.6, 3.6)])]);
  make("wa_barbell", [ // a bar with plates on two posts, wider than its block
    ...[-1, 15.4].flatMap((x) => [box([x, 0, 6], [x + 1.6, 11, 10], "dark"), box([x - 0.4, 0, 2], [x + 2, 1.4, 14], "dark"), box([x, 11, 6], [x + 1.6, 13, 7], "dark"), box([x, 11, 9], [x + 1.6, 13, 10], "dark")]),
    box([-9, 11, 7.4], [25, 12.2, 8.6], "steel"), ...[-6.4, 20.6].flatMap((x) => [box([x, 6.4, 3.2], [x + 1.8, 16.8, 12.8], "iron"), box([x, 8, 1.6], [x + 1.8, 15.2, 14.4], "iron"), box([x + (x < 0 ? -1.6 : 1.8), 8.4, 4.6], [x + (x < 0 ? 0 : 3.4), 14.8, 11.4], "red")])
  ]);
  make("wa_kettlebells", [[1.6, 3.4, 5.4], [9, 8, 4.4], [4.6, 9.6, 3.6]].flatMap(([x, z, s]) => [box([x, 0, z], [x + s, s * 0.9, z + s], "iron"), box([x + 0.5, s * 0.9, z + s / 2 - 0.5], [x + 1.3, s * 0.9 + 2, z + s / 2 + 0.5], "iron"), box([x + s - 1.3, s * 0.9, z + s / 2 - 0.5], [x + s - 0.5, s * 0.9 + 2, z + s / 2 + 0.5], "iron"), box([x + 0.5, s * 0.9 + 1.6, z + s / 2 - 0.5], [x + s - 0.5, s * 0.9 + 2.4, z + s / 2 + 0.5], "iron")]));
  make("wa_taiko", [ // the big drum on its stand, two blocks high
    ...[-3.6, 17.6].map((x) => box([x, 0, 4], [x + 2, 18, 12], "dark")), box([-5, 0, 1.4], [-1.2, 2, 14.6], "dark"), box([17.2, 0, 1.4], [21, 2, 14.6], "dark"), box([-2, 3, 5], [18, 5, 11], "dark"),
    box([-1.4, 8, 1], [17.4, 22, 15], "body"), box([1, 5.6, 1], [15, 24.4, 15], "body"), box([-0.2, 6.8, 1], [16.2, 23.2, 15], "body"),
    ...[[0.2, 1], [15, 15.8]].flatMap(([a, b]) => [box([-1, 8.4, a], [17, 21.6, b], "paper"), box([1.4, 6, a], [14.6, 24, b], "paper"), box([0.2, 7.2, a], [15.8, 22.8, b], "paper")]),
    box([6, 13, 15.8], [10, 17, 15.9], "black", FRONT), box([5, 14, 15.8], [11, 16, 15.92], "black", FRONT), box([7, 12, 15.8], [9, 18, 15.94], "black", FRONT),
    tilt(box([11, 24.6, 6], [12.2, 25.8, 16], "oak"), "y", 14), tilt(box([6, 24.6, 4], [7.2, 25.8, 14], "oak"), "y", -10)
  ]);
  for (const [name, hour, minute] of [["a", 60, 0], ["b", 150, 0], ["c", -90, 0]]) make(`wa_clock_${name}`, [box([3, 2, 0], [13, 14, 1.8], "dark"), box([2, 3, 0], [14, 13, 1.8], "dark"), box([4, 3.4, 1.8], [12, 12.6, 2], "paper", FRONT), box([3.4, 4, 1.8], [12.6, 12, 2.01], "paper", FRONT), tilt(box([7.5, 8, 2], [8.5, 11, 2.3], "black"), "z", -hour, [8, 8, 2]), tilt(box([7.7, 8, 2], [8.3, 12, 2.5], "black"), "z", -minute, [8, 8, 2]), box([7.4, 7.4, 2], [8.6, 8.6, 2.7], "red"), box([7.6, 13.8, 0.4], [8.4, 15.4, 1], "dark")]);

  // The shelf of the house god, a rope of straw with folded paper over the stage.
  make("wa_kamidana", [box([0, 0, 0], [16, 1.2, 9], "spruced"), ...[1.4, 13].map((x) => box([x, -3, 0], [x + 1.6, 0, 6], "dark")), box([4.4, 1.2, 1.6], [11.6, 2.4, 7], "oak"), box([5, 2.4, 2.2], [11, 8, 6], "birch"), box([7, 2.6, 6], [9, 6.6, 6.3], "dark"), tilt(box([3, 8.4, 1], [8.6, 9.6, 8], "darklog"), "z", 24, [8, 10, 4]), tilt(box([7.4, 8.4, 1], [13, 9.6, 8], "darklog"), "z", -24, [8, 10, 4]), box([7.2, 10, 0.8], [8.8, 11, 8.2], "gold"), ...[2, 12.4].flatMap((x) => [box([x, 1.2, 4.6], [x + 1.6, 4, 6.2], "plain"), box([x - 0.3, 4, 4.2], [x + 1.9, 7.4, 6.6], "moss")])]);
  make("noren_wa_rope_banner", [box([0, 11.4, 7], [16, 13.6, 9], "hay"), ...[3, 11].flatMap((x) => [box([x, 8, 7.9], [x + 2, 11.6, 8.1], "plain"), box([x + 1, 5, 7.9], [x + 3, 8.4, 8.1], "plain"), box([x, 2, 7.9], [x + 2, 5.4, 8.1], "plain")]), box([7.4, 7.6, 7.6], [8.4, 11.4, 8.4], "hay")]);
  // Pine and cut bamboo in a straw mat, on both sides of a door at New Year.
  make("wa_kadomatsu", [box([3.4, 0, 3.4], [12.6, 7, 12.6], "hay"), box([3, 1.4, 3], [13, 2.4, 13], "dark"), box([3, 4.8, 3], [13, 5.8, 13], "dark"), ...[[5, 5.6, 17], [8.4, 5, 21], [7, 8.4, 14]].flatMap(([x, z, h]) => [box([x, 7, z], [x + 2.8, h, z + 2.8], "green_bamboo"), tilt(box([x + 0.2, h - 0.6, z + 0.2], [x + 2.6, h + 0.6, z + 2.6], "bamboo"), "x", 24, [x + 1.4, h, z + 1.4])]), box([2.4, 7, 6], [5.4, 11, 11], "moss"), box([10.6, 7, 5], [13.8, 12, 9.6], "moss"), box([5, 7, 10.8], [11, 9.4, 13.4], "moss"), box([4, 9, 11], [5.4, 10.4, 12.4], "redwool"), box([10, 8.6, 11.6], [11.4, 10, 13], "redwool"), box([7.4, 3, 12.6], [8.8, 8.6, 13.4], "plain")]);

  // ---- The store ----
  const sack = (more) => [box([2.6, 0, 2.6], [13.4, 9, 13.4], "burlap"), box([2, 1, 2], [14, 7.4, 14], "burlap"), ...more];
  make("wa_sack", sack([box([3, 9, 3], [13, 10.4, 13], "burlap"), box([4, 10.4, 4], [12, 10.9, 12], "beans", ROUND), tilt(box([9.6, 10.4, 5], [10.6, 11.4, 12.4], "steel"), "x", -16, [10, 10.4, 5])]));
  make("wa_sack_tied", sack([box([4.4, 9, 4.4], [11.6, 10.6, 11.6], "burlap"), box([6, 10.6, 6], [10, 11.6, 10], "hay"), box([5.2, 11.6, 5.2], [10.8, 13.6, 10.8], "burlap")]));
  make("wa_cask", [box([1.6, 0, 1.6], [14.4, 15, 14.4], "white"), box([1, 1, 3], [15, 14, 13], "white"), box([3, 1, 1], [13, 14, 15], "white"), ...[2.4, 7, 11.8].flatMap((y) => [box([1.3, y, 1.3], [14.7, y + 1.2, 14.7], "hay"), box([0.7, y, 2.8], [15.3, y + 1.2, 13.2], "hay"), box([2.8, y, 0.7], [13.2, y + 1.2, 15.3], "hay")]), box([2.4, 15, 2.4], [13.6, 15.8, 13.6], "birch", ROUND), box([5.4, 4, 15], [10.6, 6.6, 15.1], "red", FRONT), box([5.4, 8.6, 15], [10.6, 11.4, 15.1], "indigo", FRONT)]);
  // A handcart along z on the rails: it carries its own piece of rail. Longer than a block on both sides.
  make("wa_cart", [box([0, 0.9, 0], [16, 1, 16], "rail", ["up"]), box([0.6, 7, -7], [15.4, 8.4, 20], "spruce"), ...[0.6, 14].map((x) => box([x, 8.4, -7], [x + 1.4, 11.6, 20], "dark")), box([2, 8.4, -7], [14, 11.6, -5.8], "dark"), ...[2, 13].map((x) => box([x, 7.4, 20], [x + 1, 8.6, 29], "darklog")), box([2, 7.4, 28], [14, 8.6, 29], "darklog"), ...[-5, 11].flatMap((z) => [-0.4, 14.8].flatMap((x) => [box([x, 1, z + 1], [x + 1.6, 7, z + 5], "iron"), box([x, 2, z], [x + 1.6, 6, z + 6], "iron")])), box([2.6, 8.4, -5], [13.4, 15.4, 4], "burlap"), box([2, 9.4, -4.6], [14, 14, 3.6], "burlap"), box([3.4, 8.4, 5.4], [12.6, 14, 13.4], "barrel_side"), box([3.4, 14, 5.4], [12.6, 14.1, 13.4], "barrel_top", ["up"]), tilt(box([3, 8.4, 14.4], [13, 13, 18.6], "burlap"), "y", 6)]);
  // A ledger, an abacus, a brush: for a low table.
  make("cup_wa_ledger", [tilt(box([1.4, 0, 7], [7.6, 0.8, 14], "paper"), "y", 4), tilt(box([7.8, 0, 7], [14, 0.7, 14], "paper"), "y", 4), tilt(box([7.4, 0, 6.8], [8, 1, 14.2], "indigo"), "y", 4), ...[8.4, 9.8, 11.2, 12.4].flatMap((z, i) => [box([2.6, 0.8, z], [6.4 - i % 2, 0.86, z + 0.5], "black", ["up"]), box([9, 0.75, z], [12.6 - i % 3, 0.81, z + 0.5], "black", ["up"])]),
    box([1, 0, 1], [15, 1.4, 1.8], "dark"), box([1, 0, 5.2], [15, 1.4, 6], "dark"), box([1, 0, 1.8], [1.8, 1.4, 5.2], "dark"), box([14.2, 0, 1.8], [15, 1.4, 5.2], "dark"), box([1.8, 0.2, 2.7], [14.2, 1.2, 3], "dark"), ...Array.from({ length: 8 }, (_, i) => [box([2.3 + i * 1.5, 0.2, 2], [3.3 + i * 1.5, 1.6, 2.6], "red"), box([2.3 + i * 1.5, 0.2, 3.2 + (i % 3) * 0.3], [3.3 + i * 1.5, 1.6, 4.4 + (i % 3) * 0.3], "jungle")]).flat()]);
  make("wa_tansu", [box([0, 0, 0], [16, 16, 13], "dark"), ...[[0.8, 10.8, 14.4, 4.4], [0.8, 5.8, 7, 4.4], [8.2, 5.8, 7, 4.4], [0.8, 0.8, 14.4, 4.4]].flatMap(([x, y, w, h]) => [box([x, y, 13], [x + w, y + h, 13.7], "spruced"), box([x + w / 2 - 1.4, y + 1.8, 13.7], [x + w / 2 + 1.4, y + 2.6, 14.4], "iron"), box([x, y, 13.7], [x + 1, y + 1, 13.9], "iron", FRONT), box([x + w - 1, y + h - 1, 13.7], [x + w, y + h, 13.9], "iron", FRONT)])]);

  // ---- Tea, ink, shoes by the door ----
  make("cup_wa_tea", [box([3, 0, 4], [13, 0.7, 12], "darklog"), box([5.6, 0.7, 5.6], [10.4, 4.2, 10.4], "soot"), box([5.2, 1.4, 5.2], [10.8, 3.4, 10.8], "soot"), box([6.6, 4.2, 6.6], [9.4, 4.8, 9.4], "soot"), box([7.5, 4.8, 7.5], [8.5, 5.5, 8.5], "dark"), box([10.8, 2, 7.5], [12.2, 2.8, 8.5], "soot"), box([4, 4, 7.6], [4.6, 7.4, 8.4], "dark"), box([11.4, 4, 7.6], [12, 7.4, 8.4], "dark"), box([4, 7.4, 7.6], [12, 8, 8.4], "dark"), ...[[1.2, 2.4], [12.4, 11]].flatMap(([x, z]) => [box([x, 0, z], [x + 2.6, 2.2, z + 2.6], "clay"), box([x + 0.4, 2.2, z + 0.4], [x + 2.2, 2.3, z + 2.2], "tea", ["up"])])]);
  make("cup_wa_mikan", [box([4, 0, 4], [12, 1, 12], "darklog"), box([3.2, 1, 3.2], [12.8, 3, 12.8], "jungle"), ...[[4, 3, 4.2], [8.4, 3, 4], [4.2, 3, 8.4], [8.4, 3, 8.4], [6.2, 5.6, 6.2]].flatMap(([x, y, z]) => [box([x, y - 0.4, z], [x + 3.6, y + 2.6, z + 3.6], "orange_terracotta"), box([x + 1.4, y + 2.6, z + 1.4], [x + 2.2, y + 3.1, z + 2.2], "moss")])]);
  make("cup_wa_ink", [tilt(box([2, 0, 3], [10, 0.25, 14], "plain"), "y", 3), box([4, 0, 2.6], [8.4, 0.8, 3.6], "steel"), box([11.4, 0, 8], [14.4, 1, 13], "black"), box([11.9, 1, 8.6], [13.9, 1.1, 10.4], "soot", ["up"]), tilt(box([12.4, 0.9, 1.4], [13.1, 1.6, 8.4], "bamboo"), "y", 12), box([12.2, 0.6, 1], [13.4, 1.6, 2.2], "black")]);
  make("cup_wa_geta", [[2.4, 4], [9.4, 4.6]].flatMap(([x, z]) => [box([x, 1.4, z], [x + 4, 2.2, z + 8], "oak"), box([x + 0.2, 0, z + 1.6], [x + 3.8, 1.4, z + 2.6], "dark"), box([x + 0.2, 0, z + 5.4], [x + 3.8, 1.4, z + 6.4], "dark"), tilt(box([x + 0.4, 2.2, z + 2.6], [x + 1.1, 2.8, z + 5.4], "red"), "y", -18), tilt(box([x + 2.9, 2.2, z + 2.6], [x + 3.6, 2.8, z + 5.4], "red"), "y", 18)]));

  // ---- To look at ----
  const jar = (glaze) => [box([5, 0, 5], [11, 6, 11], glaze), box([4.4, 1.2, 4.4], [11.6, 4.8, 11.6], glaze), box([6.2, 6, 6.2], [9.8, 8, 9.8], glaze), box([5.6, 8, 5.6], [10.4, 8.8, 10.4], glaze)];
  const twig = (x, y, l, angle) => tilt(box([x, y, 7.6], [x + 0.8, y + l, 8.4], "darklog"), "z", angle, [x, y, 8]);
  const cherry = make("wa_vase_cherry", [...jar("clay"), twig(7.6, 8, 11, -16), twig(8, 8, 8, 22), twig(9.6, 14, 6, -38), ...[[10, 17.6, 7], [9, 13.6, 8.6], [5.2, 14.4, 7], [4, 16, 8.2], [12.6, 18.2, 8], [11, 20, 7.4], [13.6, 16, 6.8], [6.4, 11.6, 8.8], [8.2, 19, 8.6]].map(([x, y, z], i) => box([x, y, z], [x + 1.7, y + 1.7, z + 1.7], i % 3 ? "pink" : "plain"))]);
  make("wa_vase_pine", [...jar("brown"), twig(7.6, 8, 9, -10), twig(8, 8, 7, 24), ...[[7.6, 15.4, 5.4, 5], [3, 13, 5.6, 4.4], [9.6, 12, 6.4, 4]].map(([x, y, z, s]) => box([x, y, z], [x + s, y + 1.6, z + s], "moss")), box([9.4, 17, 7], [10.6, 18.2, 8.2], "redwool"), box([4.6, 14.6, 7], [5.8, 15.8, 8.2], "plain")]);
  // The floor of an alcove, a little higher than the mats, with and without a vase on it.
  const alcove = [box([0, 0, 0], [16, 3, 16], "darklog"), box([0, 0, 15], [16, 3.4, 16.4], "dark")];
  make("wa_alcove", alcove); make("wa_alcove_cherry", [...alcove, ...raised(cherry, 3)]);
  // A round window two blocks wide (to the east) and two high: plaster, a ring of wood, paper, the shadow of a branch.
  const disc = (r, z, d, texture) => [[r, r * 0.42], [r * 0.92, r * 0.62], [r * 0.78, r * 0.78], [r * 0.62, r * 0.92], [r * 0.42, r]].map(([w, h]) => box([16 - w, 16 - h, z], [16 + w, 16 + h, z + d], texture, d > 0.5 ? SIDES : FRONT));
  make("wa_shoji_lit_round", [...disc(14.6, 0, 1.6, "darklog"), ...disc(12.8, 1.62, 0.1, "paper"), ...[[4, 11.4, 24, 0.7], [4, 20, 24, 0.7], [9.6, 5, 0.7, 22], [21.8, 5, 0.7, 22], [15.6, 3.6, 0.8, 24.8]].map(([x, y, w, h]) => box([x, y, 1.75], [x + w, y + h, 2.1], "darklog"))]);
  make("wa_bonsai", [box([2.6, 0, 4.4], [13.4, 2.6, 11.6], "brown"), box([3.2, 2.6, 5], [12.8, 3, 11], "moss", ["up"]), tilt(box([6.6, 2.6, 7.2], [8.2, 8.6, 8.8], "darklog"), "z", -22, [7, 2.6, 8]), tilt(box([8.6, 7.2, 7.3], [9.8, 12, 8.6], "darklog"), "z", 30, [9, 7.4, 8]), box([8.6, 8, 4.6], [14.6, 10, 10.8], "moss"), box([9.8, 10, 5.6], [13.4, 11, 9.8], "moss"), box([3, 10.6, 5], [9, 12.6, 11], "moss"), box([4.4, 12.6, 6], [8, 13.6, 10], "moss"), box([2, 6.4, 6], [5.6, 7.8, 10], "moss")]);
  // A folding screen: two leaves side by side, two blocks high, a pine and a red sun on faded paper.
  const leaves = {
    l: [17, [[6, 1.2, 1.8, 4, "darklog"], [6.8, 5, 1.6, 4, "darklog"], [7.6, 9, 1.4, 4.6, "darklog"], [3, 13, 7, 2.4, "green"], [4.4, 15.4, 4.4, 1, "green"], [8, 10.4, 5, 2, "green"], [4.6, 18.4, 6, 2, "green"], [5.8, 20.4, 3.4, 1, "green"], [11, 20.4, 2.6, 2.6, "red"]]],
    r: [-17, [[1.4, 13.2, 3, 1, "darklog"], [4, 13.8, 3, 1, "darklog"], [6.4, 14.6, 5.8, 2.2, "green"], [2.6, 10.6, 4.6, 1.8, "green"], [1.4, 1.2, 13.2, 1.4, "clay"], [3, 2.6, 9, 1.2, "clay"], [6, 5.6, 6, 0.6, "clay"], [4.4, 7.4, 4, 0.6, "clay"]]]
  };
  for (const [name, [angle, marks]] of Object.entries(leaves)) make(`wa_byobu_${name}`, [box([0.2, 0, 7.4], [15.8, 26, 8.6], "dark"), box([1.4, 1.2, 7.2], [14.6, 24.8, 8.8], "straw"), ...marks.map(([x, y, w, h, paint]) => box([x, y, 8.8], [x + w, y + h, 8.95], paint, FRONT))].map((e) => tilt(e, "y", angle)));
  // The kettle over the hearth, on a hook.
  make("wa_kettle", [box([7.6, 9.6, 7.6], [8.4, 16, 8.4], "iron"), box([4.6, 8.8, 7.5], [11.4, 9.6, 8.5], "iron"), box([4.2, 4.4, 7.5], [5, 9.6, 8.5], "iron"), box([11, 4.4, 7.5], [11.8, 9.6, 8.5], "iron"), box([4.4, 0, 4.4], [11.6, 5, 11.6], "soot"), box([3.8, 1, 3.8], [12.2, 4, 12.2], "soot"), box([6, 5, 6], [10, 5.8, 10], "soot"), box([7.4, 5.8, 7.4], [8.6, 6.6, 8.6], "dark"), box([12.2, 2, 7.4], [14, 3, 8.6], "soot"), box([13.4, 3, 7.4], [14.2, 4.6, 8.6], "soot")]);
  // The cat that waves, and a board in the shape of a cat with the mark of a paw.
  make("wa_neko", [box([4, 0, 4], [12, 7.6, 12], "plain"), box([3.4, 0, 8], [12.6, 3, 13], "plain"), box([4.4, 7.6, 5], [11.6, 13, 11.4], "plain"), box([4.6, 13, 7], [6.6, 14.8, 8.6], "plain"), box([9.4, 13, 7], [11.4, 14.8, 8.6], "plain"), box([5, 13, 8.6], [6.2, 14.2, 8.7], "redwool", FRONT), box([9.8, 13, 8.6], [11, 14.2, 8.7], "redwool", FRONT), box([4.2, 6.8, 4.8], [11.8, 7.8, 11.8], "redwool"), box([7, 5.4, 11.8], [9, 7.2, 12.4], "gold"), box([11.4, 7, 7], [13.4, 15, 9.4], "plain"), box([5.4, 10, 11.4], [6.6, 10.6, 11.5], "black", FRONT), box([9.4, 10, 11.4], [10.6, 10.6, 11.5], "black", FRONT), box([7.5, 8.8, 11.4], [8.5, 9.4, 11.6], "redwool"), box([6, 1.4, 12.2], [10, 4.6, 13.3], "ochre")]);
  make("wa_board_cat", [ // wider than its block
    ...[[-5, -4, 21, 15], [-3, -6, 19, 17]].flatMap(([a, b, c, d]) => [box([a, b, 6.6], [c, d, 9.4], "dark"), box([a + 1.4, b + 1.4, 6], [c - 1.4, d - 1.4, 10], "oak")]),
    ...[[-4, 1], [14, 1]].flatMap(([x]) => [box([x, 15, 6.8], [x + 6, 18.4, 9.2], "dark"), box([x + 1.4, 18.4, 6.8], [x + 4.6, 21, 9.2], "dark")]),
    ...[10, 5.85].flatMap((z) => [[4, -1.6, 8, 6], [5, -2.6, 6, 8], [0.4, 4.4, 3, 4], [4.2, 7.4, 3, 4.2], [8.8, 7.4, 3, 4.2], [12.6, 4.4, 3, 4]].map(([x, y, w, h]) => box([x, y, z], [x + w, y + h, z + 0.15], "brown", z > 8 ? FRONT : ["north"]))), box([1.4, 17, 7.4], [2.4, 26, 8.6], "iron"), box([13.6, 17, 7.4], [14.6, 26, 8.6], "iron")
  ]);

  // The corner where things were photographed for a shop: a camera on three legs, and what it looked at, a vase on a bend of white paper.
  make("wa_camera", [...[[3, 3, -8, "z", 1], [12, 3, 8, "z", 1], [7.5, 12, 8, "x", 1]].map(([x, z, a, axis]) => tilt(box([x, 0, z], [x + 1.2, 15, z + 1.2], "dark"), axis, a, [x, 15, z])), box([5, 14, 4.6], [11, 15.2, 10.4], "darklog"), box([4, 15.2, 4], [12, 22, 10], "spruced"), box([5.4, 16.2, 10], [10.6, 21, 11.4], "soot"), box([6.4, 17, 11.4], [9.6, 20.2, 13.6], "iron"), box([7, 17.6, 13.6], [9, 19.6, 13.7], "gold", FRONT), box([3.6, 13, 2.4], [12.4, 22.6, 4], "black")]);
  make("wa_paper_stage", [box([0, 6, 2], [16, 8, 16], "dark"), leg(1, 3), leg(13, 3), leg(1, 13), leg(13, 13), box([1.4, 8, 3.6], [14.6, 8.3, 15.4], "plain"), tilt(box([1.4, 8, 2.8], [14.6, 11, 3.2], "plain"), "x", 24, [8, 8, 3]), box([1.4, 10.4, 1.4], [14.6, 26, 1.8], "plain"), box([0, 25.6, 1], [16, 27, 2.6], "darklog"), ...raised(cherry, 8.3).map((e) => e)]);

  // ---- White cloths over the furniture of a closed shop: folds down to the hem, under which the feet still show ----
  const folds = ([x0, x1], [z0, z1], hem, top, salt = 0) => {
    const out = [], run = (from, to, put) => { for (let a = from, i = salt; a < to - 0.4; i += 1) { const w = Math.min([2.2, 1.4, 2.8, 1.8, 1.2, 2.4][i % 6], to - a); put(a, a + w, [0.7, 0.2, 0.9, 0.35, 0.6, 0.1][(i * 5) % 6], hem + [0, 0.7, 0.2, 1, 0.4][(i * 3) % 5]); a += w; } };
    run(x0, x1, (a, b, d, y) => out.push(box([a, y, z1], [b, top, z1 + d], "cloth", ["south", "west", "east", "down"])));
    run(x0, x1, (a, b, d, y) => out.push(box([a, y, z0 - d], [b, top, z0], "cloth", ["north", "west", "east", "down"])));
    run(z0, z1, (a, b, d, y) => out.push(box([x1, y, a], [x1 + d, top, b], "cloth", ["east", "north", "south", "down"])));
    run(z0, z1, (a, b, d, y) => out.push(box([x0 - d, y, a], [x0, top, b], "cloth", ["west", "north", "south", "down"])));
    return out;
  };
  const feet = (x0, x1, z0, z1, w = 1.8, h = 4) => [[x0, z0], [x1 - w, z0], [x0, z1 - w], [x1 - w, z1 - w]].map(([x, z]) => box([x, 0, z], [x + w, h, z + w], "darklog"));
  make("cloth_wa_low", [...feet(1.6, 14.4, 1.6, 14.4), box([1, 3.4, 1], [15, 10.4, 15], "cloth"), box([1.6, 10.4, 1.6], [14.4, 10.8, 14.4], "cloth", ROUND), ...folds([1, 15], [1, 15], 2.6, 10.2)]);
  make("cloth_wa_tall", [...feet(1.6, 14.4, 2.6, 13.4, 2.4), box([1, 3.2, 2], [15, 24.6, 14], "cloth"), box([1.8, 24.6, 2.8], [14.2, 25.4, 13.2], "cloth", ROUND), box([0.3, 15, 1.3], [15.7, 15.8, 14.7], "hay"), box([7, 13.6, 14.7], [9, 17, 15.3], "hay"), ...folds([1, 15], [2, 14], 2.4, 24.4, 2)]);
  make("cloth_wa_chair", [...feet(3, 13, 3.4, 12.6, 1.4), box([2.8, 3, 3], [13.2, 8.6, 13], "cloth"), box([2.8, 8.6, 3], [13.2, 17.4, 5.4], "cloth"), box([3.6, 17.4, 3.4], [12.4, 18, 5], "cloth", ROUND), ...folds([2.8, 13.2], [3, 13], 2, 8.4, 1), ...folds([2.8, 13.2], [3, 5.4], 8.4, 17.2, 3)]);
  // A broom and an umbrella that lean on a wall; a cloth over a door, taken down and rolled up.
  make("wa_broom", [tilt(box([3.4, 7, 2], [4.4, 25, 3], "bamboo"), "z", -5, [4, 0, 2]), tilt(box([1.8, 0, 1], [6, 6, 4], "hay"), "z", -5, [4, 0, 2]), tilt(box([2.6, 6, 1.4], [5.2, 8, 3.6], "brown"), "z", -5, [4, 0, 2]), tilt(box([10.4, 1, 2], [12.8, 15, 4.4], "redwool"), "z", 7, [11.6, 0, 3]), tilt(box([11.2, 0, 2.8], [12, 18, 3.6], "bamboo"), "z", 7, [11.6, 0, 3])]);
  make("cup_wa_rolled", [box([0.4, 0, 6], [15.6, 3.2, 9.2], "indigo"), box([-0.6, 1, 7], [16.6, 2.2, 8.2], "bamboo"), box([4, -0.1, 5.8], [5, 3.4, 9.4], "hay"), box([11, -0.1, 5.8], [12, 3.4, 9.4], "hay")]);

  // A map of the round, two blocks wide to the east: where the machines stand and the way from one to the next.
  make("wa_map", [box([0, 0, 0], [32, 16, 1], "dark"), box([1, 1, 1], [31, 15, 1.2], "straw", FRONT), ...[[1, 9, 30, 0.6], [1, 4.4, 30, 0.5], [7, 1, 0.6, 14], [16.4, 1, 0.5, 14], [24, 1, 0.6, 14]].map(([x, y, w, h]) => box([x, y, 1.2], [x + w, y + h, 1.25], "clay", FRONT)), box([2, 10.6, 1.2], [6, 13.8, 1.25], "moss", FRONT), box([26, 1.6, 1.2], [30, 3.4, 1.25], "water", FRONT),
    ...[[7, 9, 9.8, 0.7], [16.4, 4.4, 0.7, 5], [16.4, 4.3, 7.8, 0.7], [23.8, 4.4, 0.7, 7.8]].map(([x, y, w, h]) => box([x, y, 1.25], [x + w, y + h, 1.3], "redwool", FRONT)), ...[[6.4, 8.5], [16, 8.5], [16, 3.9], [23.4, 3.9], [23.4, 11.6]].map(([x, y]) => box([x, y, 1.2], [x + 1.6, y + 1.6, 2.2], "red"))]);

  // ---- The garden ----
  make("wa_toro", [box([3, 0, 3], [13, 2.4, 13], "stone"), box([6, 2.4, 6], [10, 11, 10], "stone"), box([3.6, 11, 3.6], [12.4, 13, 12.4], "stone"), box([4.8, 13, 4.8], [11.2, 19, 11.2], "stone"), box([6, 14, 4.6], [10, 18, 11.4], "ochre_froglight_side"), box([4.6, 14, 6], [11.4, 18, 10], "ochre_froglight_side"), box([1.6, 19, 1.6], [14.4, 21, 14.4], "stone"), box([3.6, 21, 3.6], [12.4, 23, 12.4], "stone"), box([6.6, 23, 6.6], [9.4, 25.6, 9.4], "stone")]);
  make("wa_tsukubai", [box([1.6, 0, 1.6], [14.4, 7.4, 14.4], "stone"), box([0.8, 1, 3], [15.2, 6.4, 13], "mossy"), box([4, 7.4, 4], [12, 7.5, 12], "water", ["up"]), box([1.6, 7.4, 1.6], [14.4, 8.8, 4], "stone"), box([1.6, 7.4, 12], [14.4, 8.8, 14.4], "stone"), box([1.6, 7.4, 4], [4, 8.8, 12], "stone"), box([12, 7.4, 4], [14.4, 8.8, 12], "stone"), box([7.2, 0, -2], [8.8, 14, -0.4], "green_bamboo"), tilt(box([7.4, 12, -1.6], [8.6, 13.2, 7], "green_bamboo"), "x", 12, [8, 12.6, -1]), tilt(box([3.2, 8.8, 9.4], [12.6, 9.4, 10], "bamboo"), "y", 14), box([3, 8.4, 8.2], [5.2, 10, 10.2], "bamboo")]);
}
