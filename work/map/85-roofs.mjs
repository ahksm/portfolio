// The roofs around the plaza, a colour for every house: from the air they were one black and white chequerboard.
// The old roofs are ridges of bricks, every other row one block lower. Here the low rows are filled up, every step
// becomes a stair that points uphill, and snow lies in fields (on the steps that stay whole blocks: src/world.js).
import { chance } from "../map-lib.mjs";

const HOUSES = [
  { name: "sorevis", at: [-38, -14, -8, 16], full: "dark_prismarine", stairs: "dark_prismarine_stairs" },
  { name: "montix", at: [-28, -4, -27, -9], full: "polished_blackstone_bricks", stairs: "polished_blackstone_brick_stairs", spots: "gilded_blackstone" },
  { name: "anilay", at: [-14, 14, -54, -33], full: "mangrove_planks", stairs: "mangrove_stairs" },
  { name: "ironlab", at: [17, 34, -13, 4], full: "stone_bricks", stairs: "stone_brick_stairs" },
  { name: "ayalito", at: [17, 40, 5, 22], full: "dark_oak_planks", stairs: "dark_oak_stairs" }
];
const OLD = /^(red_)?nether_bricks$/, SIDES = [["east", 1, 0], ["west", -1, 0], ["south", 0, 1], ["north", 0, -1]];
// Fields of snow: a slow wave over the island, the same for neighbours.
const white = (x, z) => Math.sin(x * 0.42 + z * 0.16 + 1.1) + Math.sin(z * 0.47 - x * 0.13) + (chance(x, 7, z, 61) - 0.5) * 0.5 > 1.02;

export default function roofs(map) {
  const done = new Set();
  let steps = 0;
  for (const { at: [x0, x1, z0, z1], full, stairs, spots } of HOUSES) {
    const key = (x, z) => `${x},${z}`, top = new Map(), open = (x, y, z) => !map.name(x, y, z);
    for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) for (let y = 90; y > 56; y -= 1) {
      if (!OLD.test(map.name(x, y, z) ?? "") || done.has(`${x},${y},${z}`)) continue;
      if (!top.has(key(x, z)) && open(x, y + 1, z)) top.set(key(x, z), y);
      done.add(`${x},${y},${z}`);
      map.set(x, y, z, spots && chance(x, y, z, 62) < 0.06 ? spots : full);
    }
    // The low rows and the dents: between two higher neighbours in a line, or three around.
    const height = (x, z) => top.get(key(x, z)) ?? -1;
    for (let pass = 0; pass < 2; pass += 1) {
      const raise = [];
      for (const [k, y] of top) {
        const [x, z] = k.split(",").map(Number), [e, w, s, n] = SIDES.map(([, dx, dz]) => height(x + dx, z + dz) > y);
        if (((e && w) || (s && n)) && open(x, y + 1, z) && open(x, y + 2, z)) raise.push([k, x, y + 1, z]);
      }
      for (const [k, x, y, z] of raise) { map.set(x, y, z, full); top.set(k, y); }
    }
    for (const [k, y] of top) {
      const [x, z] = k.split(",").map(Number);
      // Uphill is where the roof rises over two blocks either way; on a ridge and on a lone post there is none.
      const h = (dx, dz) => { const v = height(x + dx, z + dz); return v < 0 ? y - 1 : Math.max(y - 2, Math.min(y + 2, v)); };
      const gx = h(1, 0) - h(-1, 0) + (h(2, 0) - h(-2, 0)) / 2, gz = h(0, 1) - h(0, -1) + (h(0, 2) - h(0, -2)) / 2;
      if (Math.max(Math.abs(gx), Math.abs(gz)) < 1.5 || white(x, z) || !open(x, y + 1, z)) continue;
      const facing = Math.abs(gx) >= Math.abs(gz) ? (gx > 0 ? "east" : "west") : gz > 0 ? "south" : "north";
      map.set(x, y, z, `${stairs}[facing=${facing}]`); steps += 1;
    }
  }
  console.log(`  ${steps} steps on the roofs of the houses`);
}
