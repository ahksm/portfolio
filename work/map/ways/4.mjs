// Style 4: a path trodden through the snow, after disruptive_builds and Reimiho. Andesite leads, with clusters of cobble and gravel;
// no kerb and no straight edge: the snow is the edge. It comes in from one side and then from the other, so that the path winds,
// and in its bays stand the lanterns, berry bushes and young spruces. Behind the stone it is piled up as a shovel leaves it.
import { LAMPS } from "./plan.mjs";
import { field } from "../../map-lib.mjs";
import { bank, drifts, held, shore, shores } from "./snow.mjs";

export const name = "path trodden through the snow";
export const round = { inner: 2, outer: 1 };
export const wall = "andesite";
export const porch = "andesite";
export const models = (define) => { shores(define); };

// Bays of a few blocks where the outer row goes back to the snow, on one side at a time.
const bay = ({ along, run }, side) => field(along, 0, 3.6, 300 + side * 2 + (run === "x" ? 1 : 0));
export const shape = (cell) => { const s = Math.sign(cell.across), here = bay(cell, s); return !s || here < 0.52 || here < bay(cell, -s); };

export default function trodden(tools) {
  const stone = tools.patches({ andesite: 58, cobblestone: 26, gravel: 16 }, { salt: 4, only: { gravel: ({ near }) => near.door > 2 } });
  const over = shore(tools, (here, there) => (there === null ? (here - 0.26) * 7 : (here - there) * 8 + 1.2), { size: 3.6, salt: 38, broad: 1379 }), cheek = held(tools);
  const snow = drifts(tools, (spot) => (spot.step ? 1 + spot.noise(2, 8) * 2 : bank(spot)), { steep: 2 });

  return {
    ground(cell) {
      if (cell.step) return `stone_brick_stairs[facing=${cell.step}]`; // cut stone: rough steps are lost between rough cheeks
      return { state: stone(cell), over: over(cell) };
    },

    beside(spot) {
      const { far, most, near, chance, noise, step } = spot, ground = cheek(spot) ? "andesite" : "snow_block";
      // Berries and young spruces, a few together, in the bays and on the bank.
      if (!step && far < 3 && most > 0 && near.door > 3 && noise(3, 11) > 0.62 && chance(3) < 0.35) return { ground, over: chance(4) < 0.6 ? "sweet_berry_bush[age=3]" : "spruce_sapling[warm=true]" };
      return { ground, over: snow(spot) };
    },
    foot: (spot) => (cheek(spot) ? "andesite" : null),

    // A lantern on a low post, half sunk in the bank; on the main street it hangs from a wooden arm over the edge of the way.
    lamp: ({ tall }) => (tall ? ["stone_brick_wall", "dark_oak_fence", "dark_oak_fence", "dark_oak_fence", "dark_oak_fence"] : ["stone_brick_wall", "lantern"]),
    dress({ put }) {
      for (const { at: [x, y, z], tall } of LAMPS) if (tall) { const a = x < 1 ? 1 : -1; put(x + a, y + 4, z, "dark_oak_fence"); put(x + a, y + 3, z, "lantern[hanging=true]"); }
    }
  };
}
