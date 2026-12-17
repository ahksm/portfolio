// The lucky blocks, after the north has moved and the square is built: here src/places.js is right for all of them.
// What comes out of them is decided in src/features/lucky.js.
import { LUCKY } from "../../src/places.js";

const box = (from, to, texture, more = {}) => ({ from, to, faces: Object.fromEntries(["down", "up", "north", "south", "west", "east"].map((side) => [side, { texture, ...more }])) });

export default function lucky(map) {
  // Its picture is painted in src/world.js.
  map.define("lucky_block", { textures: {}, elements: [box([0, 0, 0], [16, 16, 16], "lucky/side")] });
  // A well for one wish at a time: a ring of stones with water in it, two posts and a little roof.
  const stone = (from, to) => box(from, to, "#stone"), wood = (from, to) => box(from, to, "#wood");
  map.define("wishing_well", { textures: { stone: "block/mossy_cobblestone", wood: "block/spruce_planks", water: "block/blue_concrete", roof: "block/dark_oak_planks" }, elements: [
    stone([0, 0, 0], [16, 10, 3]), stone([0, 0, 13], [16, 10, 16]), stone([0, 0, 3], [3, 10, 13]), stone([13, 0, 3], [16, 10, 13]), box([3, 0, 3], [13, 7, 13], "#water"),
    wood([0.5, 10, 7], [2.5, 22, 9]), wood([13.5, 10, 7], [15.5, 22, 9]), wood([2.5, 17, 7.5], [13.5, 18, 8.5]), box([7, 11, 7], [9, 17, 9], "#wood"),
    box([-1, 22, 0], [17, 24, 16], "#roof"), box([1, 24, 3], [15, 26, 13], "#roof"), box([3, 26, 6], [13, 28, 10], "#roof")
  ] });
  for (const [x, y, z] of LUCKY) {
    const there = map.name(x, y, z);
    if (there && there !== "snow") throw new Error(`${there} where a lucky block should be: ${x}, ${y}, ${z}`);
    map.set(x, y, z, "lucky_block");
  }
  map.need("lucky_block", "wishing_well", "anvil[facing=north]", "tnt", "party_cake");
  for (const facing of ["north", "south", "west", "east"]) map.need(`notice_sign[facing=${facing}]`);
  console.log(`  ${LUCKY.length} lucky blocks`);
}
