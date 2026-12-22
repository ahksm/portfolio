// Style 4: a path trodden through the snow, after disruptive_builds and Reimiho. Andesite leads, with clusters of cobble and gravel;
// no kerb and no straight edge: the snow is the edge. It comes in from one side and then from the other, so that the path winds,
// and in its bays stand the lanterns, berry bushes and small spruces. Behind the stone it is piled up as a shovel leaves it.
import { LAMPS } from "./plan.mjs";
import { field } from "../../map-lib.mjs";
import { bank, held, layers, shore, shores } from "./snow.mjs";

export const name = "path trodden through the snow";
export const round = { inner: 2, outer: 1 };
export const wall = "cobblestone";
export const porch = "andesite";
export const models = (define) => { shores(define); };

// Bays of a few blocks where the outer row goes back to the snow, on one side at a time.
const bay = ({ along, run }, side) => field(along, 0, 3.6, 300 + side * 2 + (run === "x" ? 1 : 0));
export const shape = (cell) => { const s = Math.sign(cell.across), here = bay(cell, s); return !s || here < 0.52 || here < bay(cell, -s); };

export default function trodden(tools) {
  const { patches, spots, spot: spotAt, cell: cellAt, name: at } = tools;
  const stone = patches({ andesite: 58, cobblestone: 26, gravel: 16 }, { salt: 4, only: { gravel: ({ near }) => near.door > 2 } });
  const over = shore(tools, (here, there) => (there === null ? (here - 0.26) * 7 : (here - there) * 8 + 1.2), { size: 3.6, salt: 38 }), cheek = held(tools);
  // Small spruces, four blocks high: a trunk, one ring of branches, a tip. Only where nothing else stands around them.
  const trees = [];
  for (const s of [...spots].sort((a, b) => a.chance(9) - b.chance(9))) {
    if (s.far !== 2 || s.most < 4 || s.near.door < 4 || s.near.wall < 2 || s.near.tree < 2 || LAMPS.some(({ at }) => Math.hypot(at[0] - s.x, at[2] - s.z) < 4) || trees.some((t) => Math.hypot(t.x - s.x, t.z - s.z) < 9)) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => { const x = s.x + a, z = s.z + b, n = spotAt(x, z); return n ? n.what === "garden" && n.most > 2 && n.y === s.y : !cellAt(x, z) && !at(x, s.y + 2, z) && !at(x, s.y + 3, z); })) trees.push(s);
  }

  return {
    ground(cell) {
      return cell.step ? `andesite_stairs[facing=${cell.step}]` : { state: stone(cell), over: over(cell) };
    },

    beside(spot) {
      const { far, most, near, chance, noise, step } = spot, ground = cheek(spot) ? "cobblestone" : "snow_block";
      if (trees.includes(spot)) return ["spruce_log", "spruce_log", "spruce_leaves[persistent=true]", "spruce_leaves[persistent=true]"];
      if (step) return { ground, over: layers(1 + noise(2, 8) * 2) };
      // Berries and low shrubs under snow, a few together, in the bays and on the bank.
      if (far < 3 && most > 0 && near.door > 3 && noise(3, 11) > 0.62 && chance(3) < 0.35) return { ground, over: chance(4) < 0.6 ? "sweet_berry_bush[age=3]" : "spruce_leaves[persistent=true]" };
      return { ground, over: layers(bank(spot)) };
    },
    foot: (spot) => (cheek(spot) ? "cobblestone" : null),

    // A lantern on a low post, half sunk in the bank; on the main street it hangs from a wooden arm over the edge of the way.
    lamp: ({ tall }) => (tall ? ["stone_brick_wall", "dark_oak_fence", "dark_oak_fence", "dark_oak_fence", "dark_oak_fence"] : ["stone_brick_wall", "lantern"]),
    dress({ put }) {
      for (const { x, y, z } of trees) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(x + a, y + 2, z + b, "spruce_leaves[persistent=true]");
      for (const { at: [x, y, z], tall } of LAMPS) if (tall) { const a = x < 1 ? 1 : -1; put(x + a, y + 4, z, "dark_oak_fence"); put(x + a, y + 3, z, "lantern[hanging=true]"); }
    }
  };
}
