// The tower: a lift of bubbles through its middle, the platform with the view on top. The cat café in its foot is in 41-cats.mjs.
import { old } from "../north.mjs";

const { TOWER } = old;
import { blend, chance } from "../map-lib.mjs";

export default function tower(map) {
  lift(map);
  top(map);
}

const UP = [3, 33], DOWN = [5, 33]; // x and z of the two columns

// A glass case between dark posts; the cats like to watch it. In and out below is a red gate: 41-cats.mjs.
function lift(map) {
  for (let y = 52; y <= 80; y += 1) for (let x = 2; x <= 6; x += 1) for (let z = 32; z <= 34; z += 1) {
    const middle = z === 33 && (x === UP[0] || x === DOWN[0]);
    if (middle) { map.set(x, y, z, y === 52 ? (x === UP[0] ? "soul_sand" : "magma_block") : x === UP[0] ? "bubble_column_up" : y === 53 ? "water" : "bubble_column_down"); continue; }
    if (y === 80) continue;
    const post = x % 2 === 0 && z !== 33;
    map.set(x, y, z, y === 52 ? "dark_oak_planks" : y === 58 || y === 79 ? (post ? "dark_oak_planks" : "stripped_dark_oak_log[axis=x]") : post ? "stripped_dark_oak_log" : "glass");
  }
  for (const [x] of [UP, DOWN]) map.fill([x, 53, 32], [x, 55, 32], null); // in and out, towards the door
  for (const y of [56, 61, 66, 71, 76]) map.set(4, y, 33, "ochre_froglight");
}

function top(map) {
  const planks = blend({ spruce_planks: 6, dark_oak_planks: 1 });
  map.fill([-5, 80, 27], [13, 80, 37], (x, y, z) => (map.name(x, y, z) === "spruce_planks" ? planks(x, y, z) : undefined));
  for (let x = 2; x <= 6; x += 1) for (let z = 32; z <= 34; z += 1) if (map.name(x, 80, z) && !/bubble/.test(map.name(x, 80, z))) map.set(x, 80, z, "dark_oak_planks");
  map.set(4, 81, 33, "dark_oak_slab"); map.set(4, 80, 33, "ochre_froglight");
  // The way out to the north: the balcony to fly from, a runway with nothing at the end.
  map.fill([3, 81, 26], [5, 83, 26], null); map.fill([3, 81, 25], [5, 83, 25], null);
  map.fill([1, 80, 21], [7, 80, 25], (x, y, z) => (x < 3 || x > 5 ? "dark_oak_planks" : (z - 21) % 2 ? "white_concrete" : "red_concrete"));
  map.fill([1, 79, 23], [7, 79, 25], (x, y, z) => (map.name(x, y, z) ? undefined : z === 25 ? "dark_oak_planks" : "dark_oak_stairs[facing=south,half=top]"));
  map.fill([1, 81, 21], [1, 81, 25], "dark_oak_fence"); map.fill([7, 81, 21], [7, 81, 25], "dark_oak_fence"); map.set(2, 81, 21, "dark_oak_fence"); map.set(6, 81, 21, "dark_oak_fence");
  for (const x of [1, 7]) { map.set(x, 82, 21, "lantern"); map.set(x, 82, 25, null); }
  // And to the west, where the parkour ends.
  map.fill([-6, 81, 32], [-6, 83, 32], null); map.fill([-7, 81, 32], [-7, 83, 32], null);
  map.fill([-10, 80, 31], [-7, 80, 33], (x, y, z) => (x === -10 || z !== 32 ? "dark_oak_planks" : "gold_block"));
  for (const z of [31, 33]) map.fill([-9, 81, z], [-7, 81, z], "dark_oak_fence");
  map.set(-7, 79, 32, "dark_oak_stairs[facing=east,half=top]"); map.set(-8, 79, 32, "dark_oak_fence");
  // Contacts and fireworks on both sides of the door.
  const [ex, ey, ez] = TOWER.elytra, [bx, by, bz] = TOWER.button, [lx, ly, lz] = TOWER.lectern;
  map.set(lx, ly, lz, "lectern[facing=south,has_book=true]");
  map.set(lx - 1, ly, lz - 1, "bookshelf"); map.set(lx - 1, ly + 1, lz - 1, "lantern"); map.set(lx, ly, lz - 1, "chiseled_bookshelf[facing=south]"); map.set(lx, ly + 1, lz - 1, "potted_red_tulip");
  map.set(bx, by - 1, bz, "red_concrete"); map.set(bx, by, bz, "polished_blackstone_button[face=floor,facing=north]");
  for (const [x, z, h] of [[bx + 2, bz - 1, 1], [bx + 3, bz - 1, 2], [bx + 4, bz - 1, 1], [bx + 4, bz, 1]]) map.fill([x, 81, z], [x, 80 + h, z], (p, y, q) => `dispenser[facing=${y === 80 + h ? "up" : "south"}]`);
  map.set(bx + 3, 81, bz, "barrel[facing=up]"); 
  map.set(ex, ey, ez, "armor_stand[facing=south]"); map.set(ex, ey - 1, ez, "gold_block"); for (const [x, z] of [[ex - 1, ez], [ex, ez + 1], [ex + 1, ez], [ex, ez - 1]]) if (!map.name(x, ey, z)) map.set(x, ey, z, "purple_carpet");
  // A place to live in: rugs, a telescope, a desk, beams with lanterns.
  map.fill([-3, 81, 31], [0, 81, 35], (x, y, z) => (x === -3 || x === 0 || z === 31 || z === 35 ? "red_carpet" : "white_carpet"));
  map.set(-5, 81, 37, "bookshelf"); map.fill([-4, 81, 37], [-1, 82, 37], (x, y, z) => (chance(x, y, z) < 0.8 ? "bookshelf" : "chiseled_bookshelf[facing=north]")); map.set(-5, 82, 37, "bookshelf");
  map.set(-2, 81, 33, "dark_oak_fence"); map.set(-2, 82, 33, "dark_oak_pressure_plate"); map.set(-3, 81, 33, "dark_oak_stairs[facing=west]"); map.set(-1, 81, 33, "dark_oak_stairs[facing=east]");
  for (let x = 9; x <= 12; x += 1) map.set(x, 81, 37, x === 9 ? "barrel[facing=north]" : "dark_oak_slab[type=top]");
  map.set(10, 82, 37, "screen_code[facing=north]"); map.set(11, 82, 37, "screen_table[facing=north]"); map.set(12, 82, 37, "cup"); map.set(10, 81, 36, "dark_oak_stairs[facing=north]"); map.set(11, 81, 36, "dark_oak_stairs[facing=north]");
  map.set(12, 81, 33, "stone_brick_wall"); map.set(12, 82, 33, "lightning_rod[facing=east]"); map.set(11, 82, 33, "lightning_rod[facing=east]"); // the telescope
  map.set(12, 81, 30, "globe");
  for (const z of [29, 35]) for (const x of [-3, 1, 7, 11]) {
    let y = 83; while (y < 92 && !map.name(x, y, z)) y += 1;
    for (let h = y - 1; h > 84; h -= 1) map.set(x, h, z, "iron_chain");
    map.set(x, 84, z, "lantern[hanging=true]");
  }
  for (const [x, z] of [[-5, 27], [13, 27], [13, 37]]) { map.set(x, 81, z, "ochre_froglight"); map.set(x, 82, z, "spruce_slab"); }
}
