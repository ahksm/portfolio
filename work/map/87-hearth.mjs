// The campfire with its red benches. It burned on the crossing at the foot of the tower stairs, where four ways meet. Between Sorevis
// and the wall of Montix lay a strip of garden on a hollow terrace that nobody could use: it is cut down to the street now, with
// earth under foot, boards at one's back and a low fence of bamboo towards the plaza. Whoever sits there has the fire
// in front and the plaza to look at, and nobody has to walk round him. CAMPFIRES in src/places.js names the fire.
import { blend } from "../map-lib.mjs";
import { CAMPFIRES } from "../../src/places.js";
import { glimmer } from "./01-street.mjs";

const [FX, FY, FZ] = CAMPFIRES[1], FLOOR = FY - 1; // the floor is level with the street
const X0 = -18, X1 = -15, Z0 = -8, Z1 = -4; // the inside; the walls stand one block further out
const DOOR = [-5, -4]; // the gap in the low wall, z

export default function hearth(map) {
  const earth = blend({ packed_mud: 5, coarse_dirt: 3, rooted_dirt: 1, gravel: 1 }, 871), wall = blend({ stone_bricks: 4, mossy_stone_bricks: 1, andesite: 2, cobblestone: 1 }, 872);
  const holds = (x, y, z) => (map.name(x, y, z) && !/leaves|grass$|dandelion|poppy|_block$|dirt/.test(map.name(x, y, z)) ? undefined : wall(x, y, z));
  // Everything out down to the street, the tree over the north wall keeps its branches.
  map.fill([X0, FLOOR, Z0], [X1, FLOOR + 5, Z1], (x, y, z) => (y > FLOOR + 3 && /leaves|fence/.test(map.name(x, y, z) ?? "") ? undefined : null));
  map.fill([X0, FLOOR - 1, Z0], [X1 + 1, FLOOR - 1, Z1 + 1], (x, y, z) => (map.name(x, y, z) ? undefined : "stone"));
  map.fill([X0, FLOOR, Z0], [X1, FLOOR, Z1], earth);
  // Walls up to the gardens behind them in the west and north, with boards where one leans against them.
  map.fill([X0 - 1, FLOOR, Z0 - 1], [X0 - 1, FLOOR + 3, Z1 + 1], holds);
  map.fill([X0, FLOOR, Z0 - 1], [X1 + 1, FLOOR + 2, Z0 - 1], holds);
  const boards = (axis) => (x, y, z) => ((axis === "z" ? z - Z0 : x - X0) % 4 === 0 ? "stripped_dark_oak_log[axis=y]" : "spruce_planks");
  map.fill([X0 - 1, FY, Z0], [X0 - 1, FY + 1, Z1], boards("z")); map.fill([X0, FY, Z0 - 1], [X1, FY + 1, Z0 - 1], boards("x"));
  // A bamboo fence to the plaza and to the forecourt of Sorevis, one looks over it even from the bench; the gap has a threshold.
  map.fill([X0, FLOOR, Z1 + 1], [X1 + 1, FLOOR, Z1 + 1], wall); map.fill([X1 + 1, FLOOR, Z0], [X1 + 1, FLOOR, Z1], wall);
  map.fill([X0, FY, Z1 + 1], [X1 + 1, FY + 4, Z1 + 1], null); map.fill([X1 + 1, FY, Z0], [X1 + 1, FY + 4, Z1], null);
  for (let x = X0; x <= X1; x += 1) map.set(x, FY, Z1 + 1, "ny_fence[facing=south]");
  for (let z = Z0; z < DOOR[0]; z += 1) map.set(X1 + 1, FY, z, z === DOOR[0] - 1 ? "ny_fence_post" : "ny_fence[facing=east]");
  map.set(X1 + 1, FY, Z1 + 1, "ny_fence_post");
  map.fill([X1 + 1, FLOOR, DOOR[0]], [X1 + 1, FLOOR, DOOR[1]], "polished_andesite");
  for (let x = X0; x <= X1 + 1; x += 1) for (let z = Z0; z <= Z1 + 1; z += 1) map.sweep(x, z);

  // The fire in a ring of stones, a long bench against the west wall and a short one at the north end, wood to put on.
  map.set(FX, FY, FZ, "campfire[lit=true]"); map.fill([FX - 1, FLOOR, FZ - 1], [FX + 1, FLOOR, FZ + 1], (x, y, z) => ((x === FX) !== (z === FZ) || (x === FX && z === FZ) ? "cobblestone" : undefined));
  ["left", "mid", "right"].forEach((part, i) => map.set(X0, FY, FZ + 1 - i, `ny_bench_${part}[facing=east]`));
  map.set(X0 + 1, FY, Z0, "ny_bench_left[facing=south]"); map.set(X0 + 2, FY, Z0, "ny_bench_right[facing=south]");
  map.set(X0, FY, Z1, "spruce_log[axis=x]");
  glimmer(map, X1, FY, Z0, "ny_yukimi");
}
