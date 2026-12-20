// The tower: a lift of bubbles through its middle, the platform with the view on top. The cat café in its foot is in 41-cats.mjs.
import { old } from "../north.mjs";

const { TOWER } = old;
import { blend } from "../map-lib.mjs";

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
  // And to the west, where the parkour ends: a door as wide as the one to the north, in a frame of dark wood with a noren,
  // under a short roof cut into the eaves, and a landing before it. The landing has a rail on the two sides that face the
  // void, its north side stays open for the last jump; FINISH.floor in src/course.js is the part one stands on.
  map.fill([-8, 81, 31], [-6, 83, 33], null);
  map.fill([-11, 80, 30], [-7, 80, 34], (x, y, z) => (map.name(x, y, z) === "acacia_planks" || (x === -11 && z === 30) ? undefined : z === 32 && x > -10 ? "gold_block" : "dark_oak_planks"));
  for (const z of [30, 34]) map.fill([-7, 81, z], [-7, 83, z], "stripped_dark_oak_log");
  map.fill([-7, 84, 30], [-7, 84, 34], "stripped_dark_oak_log[axis=z]");
  map.fill([-8, 83, 31], [-8, 83, 33], "spruce_slab[type=top]");
  for (let z = 31; z <= 33; z += 1) map.set(-7, 83, z, `noren_wa_red${z === 32 ? "_mark" : ""}_banner[facing=west]`);
  map.fill([-11, 81, 31], [-11, 81, 34], "dark_oak_fence"); map.fill([-10, 81, 34], [-9, 81, 34], "dark_oak_fence");
  for (const z of [31, 34]) { map.set(-11, 82, z, "lantern"); map.set(-11, 79, z, "dark_oak_stairs[facing=west,half=top]"); }
  map.set(-7, 79, 32, "dark_oak_stairs[facing=east,half=top]"); map.set(-8, 79, 32, "dark_oak_fence");
  // Wings and fireworks on both sides of the door. The room itself: 42-study.mjs.
  const [ex, ey, ez] = TOWER.elytra, [bx, by, bz] = TOWER.button;
  map.set(bx, by - 1, bz, "red_concrete"); map.set(bx, by, bz, "polished_blackstone_button[face=floor,facing=north]");
  for (const [x, z, h] of [[bx + 2, bz - 1, 1], [bx + 3, bz - 1, 2], [bx + 4, bz - 1, 1], [bx + 4, bz, 1]]) map.fill([x, 81, z], [x, 80 + h, z], (p, y, q) => `dispenser[facing=${y === 80 + h ? "up" : "south"}]`);
  map.set(bx + 3, 81, bz, "barrel[facing=up]"); 
  map.set(ex, ey, ez, "armor_stand[facing=south]"); map.set(ex, ey - 1, ez, "gold_block"); for (const [x, z] of [[ex - 1, ez], [ex, ez + 1], [ex + 1, ez], [ex, ez - 1]]) if (!map.name(x, ey, z)) map.set(x, ey, z, "purple_carpet");
}
