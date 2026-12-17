// Kartext: closed for now. Boards on the door, dust and cobwebs behind the windows.
import { blend, board, chance } from "../map-lib.mjs";
import { old } from "../north.mjs";

const { HOUSES } = old;

export default function kartext(map) {
  const { sign } = HOUSES.find((h) => h.project === "kartext");
  const wood = blend({ stripped_oak_wood: 3, oak_planks: 5, spruce_planks: 1 });
  map.fill([-14, 49, 18], [-8, 54, 23], (x, y, z) => (x === -14 || x === -8 || z === 18 || z === 23 ? wood(x, y, z) : y === 49 ? blend({ oak_planks: 4, coarse_dirt: 1 })(x, y, z) : y === 54 ? "oak_planks" : null));
  for (const x of [-14, -8]) map.fill([x, 50, 18], [x, 53, 18], "oak_log");
  board(map, sign, "spruce_planks");
  map.fill([-15, 54, 17], [-7, 54, 17], (x, y, z) => (map.name(x, y, z) ? undefined : chance(x, 1, 1, 9) < 0.8 ? "oak_slab" : null)); // the awning has holes
  map.fill([-15, 55, 18], [-7, 55, 18], (x, y, z) => (map.name(x, y, z) ? undefined : "oak_slab"));
  // Windows with cracks, a door that nobody opens.
  for (const x of [-13, -12, -9]) map.set(x, 51, 18, chance(x, 2, 2, 4) < 0.7 ? "glass_pane[east=true,west=true]" : "cobweb");
  map.set(-13, 52, 18, "glass_pane[east=true,west=true]"); map.set(-12, 52, 18, "cobweb"); map.set(-9, 52, 18, "glass_pane[east=true,west=true]");
  map.set(-10, 50, 18, "oak_door[facing=south,half=lower,hinge=left,open=false]"); map.set(-10, 51, 18, "oak_door[facing=south,half=upper,hinge=left,open=false]");
  map.set(-10, 50, 17, "spruce_trapdoor[facing=north,half=top,open=true]"); map.set(-10, 51, 17, "spruce_trapdoor[facing=north,half=bottom,open=true]"); // boards
  map.set(-11, 50, 17, "barrel[facing=up]"); map.set(-11, 51, 17, "cobweb"); map.set(-13, 50, 17, "dead_bush"); map.set(-13, 49, 17, "coarse_dirt");
  // Inside: a photo corner, shelves of goods, webs over everything.
  map.fill([-13, 50, 22], [-11, 52, 22], "white_concrete"); map.fill([-13, 50, 21], [-11, 50, 21], "white_carpet"); map.set(-12, 50, 21, "red_wool"); map.set(-12, 50, 20, "observer[facing=south]");
  for (const [x, y, z] of [[-9, 50, 22], [-9, 51, 22], [-9, 50, 21], [-9, 51, 21], [-9, 50, 20], [-10, 50, 22]]) map.set(x, y, z, "barrel[facing=west]");
  for (const [x, y, z] of [[-13, 52, 19], [-11, 53, 20], [-9, 52, 20], [-10, 52, 22], [-13, 53, 21], [-9, 53, 19], [-13, 50, 19], [-11, 51, 21], [-10, 51, 19]]) map.set(x, y, z, "cobweb");
  map.set(-9, 52, 21, "soul_lantern"); map.set(-11, 53, 19, "redstone_lamp[lit=false]"); map.set(-9, 51, 20, "potted_dead_bush");
}
