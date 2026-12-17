// What src/features/ needs from the map: levers for the lamps, and blocks that stand nowhere yet.
import { MINE, NOTICES } from "../../src/places.js";

export default function mechanics(map) {
  // A lever by the door of every house with lamps: coffee machines, the stage of the club, the closed shop.
  for (const near of [[24, 52, 8], [2, 54, -29], [-9, 52, 19]]) lever(map, near);

  // Rails lie on something; where the line comes up on the plaza two of them did not.
  for (const [x, y, z] of MINE.path) if (!map.name(x, y - 1, z)) { map.set(x, y - 1, z, "spruce_planks"); console.log(`  a board under the rail at ${x}, ${y}, ${z}`); }

  // Two signs by the hole in the plaza; src/features/signs.js writes on them.
  const all = (from, to) => ({ from, to, faces: Object.fromEntries(["down", "up", "north", "south", "west", "east"].map((side) => [side, { texture: "#wood" }])) });
  map.define("notice_sign", { textures: { wood: "block/spruce_planks" }, elements: [all([7.3, 0, 7.3], [8.7, 9.3, 8.7]), all([0, 9.3, 7.3], [16, 17.3, 8.7])] });
  for (const [x, y, z, facing] of NOTICES) map.set(x, y, z, `notice_sign[facing=${facing}]`);

  // Ores of the forge and of the wall of commits, and what is left of a mined one.
  map.need("deepslate", "deepslate_coal_ore", "deepslate_iron_ore", "deepslate_gold_ore", "deepslate_emerald_ore", "deepslate_diamond_ore", "deepslate_redstone_ore", "bedrock");
  map.need("chest", "redstone_lamp[lit=true]", "redstone_lamp[lit=false]");
  for (const facing of ["north", "south", "west", "east"]) for (const powered of [true, false]) map.need(`lever[face=wall,facing=${facing},powered=${powered}]`);
  map.need("polished_blackstone_button[face=floor,facing=north,powered=true]", "polished_blackstone_button[face=floor,facing=north,powered=false]");
  // The stand in the tower without its wings.
  const box = (from, to, texture) => ({ from, to, faces: Object.fromEntries(["down", "up", "north", "south", "west", "east"].map((side) => [side, { texture }])) });
  map.define("armor_stand_bare", { textures: { wood: "block/stripped_oak_log", base: "block/smooth_stone" }, elements: [box([2, 0, 2], [14, 1, 14], "#base"), box([5, 1, 7], [7, 12, 9], "#wood"), box([9, 1, 7], [11, 12, 9], "#wood"), box([4, 12, 7], [12, 14, 9], "#wood"), box([5, 14, 7.5], [6.5, 21, 8.5], "#wood"), box([9.5, 14, 7.5], [11, 21, 8.5], "#wood"), box([2, 21, 6.5], [14, 24, 9.5], "#wood"), box([7, 24, 7], [9, 30, 9], "#wood")] });
  map.need("armor_stand_bare[facing=south]");
}

// On the nearest free piece of wall around a place.
function lever(map, [x0, y, z0]) {
  const full = (x, z) => { const name = map.name(x, y, z); return name && /planks|bricks$|concrete$|wool$|log$|wood$|stone$|terracotta$|andesite$|granite$|blackstone$|tiles$/.test(name); };
  let best = null;
  for (let x = x0 - 5; x <= x0 + 5; x += 1) for (let z = z0 - 5; z <= z0 + 5; z += 1) {
    if (map.name(x, y, z) || map.name(x, y - 1, z)) continue; // the place to stand in front of it as well
    for (const [facing, dx, dz] of [["north", 0, 1], ["south", 0, -1], ["west", 1, 0], ["east", -1, 0]]) {
      if (!full(x + dx, z + dz) || map.name(x - dx, y, z - dz)) continue;
      const far = Math.hypot(x - x0, z - z0);
      if (!best || far < best.far) best = { far, x, z, facing };
    }
  }
  if (!best) throw new Error(`no wall for a lever near ${x0}, ${y}, ${z0}`);
  map.set(best.x, y, best.z, `lever[face=wall,facing=${best.facing},powered=true]`);
  console.log(`  lever at ${best.x}, ${y}, ${best.z}`);
}
