// Style 1: the street of a snowy hot-spring town, after the town of @otakenobori. Rough cobble, quiet and gray, with moss where it
// is damp and clusters of andesite; no kerb. The street is swept, the snow comes back over its edge in soft bays and lies in low
// drifts beside it. What says "somebody made this" are the stairs of cut stone between rough cheeks, with a post at each end, the
// mats before the doors, the low posts with a cap of snow or a lantern, and red lamps on dark posts along the main street. The
// garden walks have the banks of style 4.
import { LAMPS } from "./plan.mjs";
import { bank, drifts, held, shore, shores } from "./snow.mjs";

export const name = "snowy onsen street";
export const round = { inner: 1, outer: 0 };
export const wall = "cobblestone";
export const porch = "stone_bricks";

const SIDES = ["down", "up", "north", "south", "west", "east"];
const box = (from, to, texture) => ({ from, to, faces: Object.fromEntries(SIDES.map((side) => [side, { texture: `#${texture}` }])) });
export const models = (define) => {
  shores(define);
  // A low post with a cap of snow, one block high with it: for the many places where nothing higher may stand.
  define("way_post", { textures: { stone: "block/andesite", snow: "block/snow" }, elements: [box([5, 0, 5], [11, 11, 11], "stone"), box([4.4, 11, 4.4], [11.6, 13, 11.6], "snow")] });
  // The red lamp of the main street in one block: a frame round a light, two panes on every side, a flat roof with its snow.
  const bars = [-0.6, 6.7, 14].flatMap((a) => [-0.6, 14].flatMap((b) => [[a, b], [b, a]])).filter(([a, b], i, all) => all.findIndex(([c, d]) => a === c && b === d) === i);
  define("way_lamp", { textures: { red: "block/mangrove_planks", light: "block/shroomlight", snow: "block/snow" }, elements: [
    box([-1, 0, -1], [17, 2, 17], "red"), box([0.6, 2, 0.6], [15.4, 10.6, 15.4], "light"), ...bars.map(([x, z]) => box([x, 2, z], [x + 2.6, 10.6, z + 2.6], "red")),
    box([-1.8, 10.6, -1.8], [17.8, 12.6, 17.8], "red"), box([-1, 12.6, -1], [17, 14.4, 17], "snow")
  ] });
};
const POST = "way_post[warm=true]"; // it has its snow already

export default function onsen(tools) {
  const stone = tools.patches({ cobblestone: 62, mossy_cobblestone: 16, andesite: 16, gravel: 6 }, { salt: 1, only: {
    mossy_cobblestone: ({ near, kind, edge }) => near.wall < 3 || near.water < 3 || near.tree < 3 || (kind !== "main" && edge === 1), gravel: ({ edge, step, near }) => edge < 3 && !step && near.door > 2
  } });
  const over = shore(tools, (here, there) => (there === null ? (here - 0.3) * 7.5 : (here - there) * 6 + 1), { size: 4, salt: 127 }), cheek = held(tools);
  const lit = ({ x, z }) => LAMPS.some(({ at }) => Math.max(Math.abs(at[0] - x), Math.abs(at[2] - z)) < 5);
  // One soft field of drifts, a heap in a corner and under a roof; on the garden walks the banks of style 4.
  const snow = drifts(tools, (spot) => (spot.step ? 1 : spot.kind === "garden" ? bank(spot, { high: 0.8 }) : Math.min(1 + spot.noise(4.5, 5) * 2.8 + (spot.inner ? 1 : 0) + (spot.near.wall === 1 ? spot.noise(3, 6) * 2.6 : 0), spot.most ? 6 : 2.4)));
  // Low posts along a way, three blocks apart, with room to walk out between them; every second one has a lantern.
  const post = (spot) => {
    const { stretch: s, most } = spot; if (!s || s.long < 5) return null;
    const i = s.at - (((s.long - 1) % 3) >> 1);
    return i % 3 ? null : i % 6 === 3 && most > 1 && !lit(spot) ? ["andesite_wall", "lantern"] : POST;
  };

  return {
    ground(cell) {
      if (cell.step) return `stone_brick_stairs[facing=${cell.step}]`; // cut stone, so that a flight stands out from its rough cheeks
      if (cell.near.door === 1 && cell.kind !== "garden") { // the threshold of a house, a bridge, a gate; before a door lies a mat
        const mat = /^door of/.test(cell.way) && Object.values(cell.next).some(({ what }) => what === "floor");
        return { state: "stone_bricks", over: mat ? "dark_oak_trapdoor[half=bottom]" : null };
      }
      return { state: stone(cell), over: over(cell) };
    },

    beside(spot) {
      const { far, near, most, kind, side, along, run, noise, chance, step, flight } = spot, ground = cheek(spot) ? "cobblestone" : "snow_block";
      if (far === 1 && step && most && (flight !== "only" ? flight !== "middle" : along % 4 === 2)) return { ground, over: POST };
      if (step || kind === "garden") return { ground, over: snow(spot) };
      const p = post(spot); if (p) return { ground, over: p };
      // Along a house its stone foot, a narrow step, with gaps where the snow from the roof lies.
      if (far === 1 && side && spot.next[side].what === "wall" && kind === "lane" && noise(5, 31) > 0.4) return { ground, over: "stone_brick_slab[warm=true]" };
      // Wood for the winter and a barrel against a wall of a side lane, berries in the open.
      if (kind === "lane" && near.wall === 1 && near.door > 3 && most > 0 && noise(2.5, 21) > 0.72) return chance(4) < 0.3 ? "barrel[facing=up]" : `spruce_log[axis=${run === "x" ? "z" : "x"}]`;
      if (far === 2 && most > 0 && noise(3, 11) > 0.68 && chance(3) < 0.6) return "sweet_berry_bush[age=3]";
      return { ground, over: snow(spot) };
    },

    foot: (spot) => (cheek(spot) ? "cobblestone" : null),
    // Red lamps on dark posts on the main street, just over the heads: higher up they hid the sign of smari from the owner's place
    // (work/check-views.mjs). A lantern on a low post everywhere else.
    lamp: ({ tall }) => (tall ? ["dark_oak_fence", "dark_oak_fence", "way_lamp[warm=true]"] : ["andesite_wall", "lantern"])
  };
}
