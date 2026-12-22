// Flagstones of every size, as before a shrine: calm, gray, laid by a mason and not block by block (stones.mjs). The street is swept; at
// its sides the joints are full of snow, and the snow comes back over the edge in soft bays, level with the stone, no kerb and no
// step. Beside it the snow is flat and rises slowly. Stone lanterns, clipped bushes with a cap of snow, and nothing else.
import { field } from "../../map-lib.mjs";
import { FIELD, cover, cut, flags, picture, tread } from "./stones.mjs";

export const name = "flagstones";
export const round = { inner: 1, outer: 0 };
export const wall = "cobblestone";
export const porch = "stone_bricks";

const SIDES = ["down", "up", "north", "south", "west", "east"];
const box = (from, to, texture, top = texture) => ({ from, to, faces: Object.fromEntries(SIDES.map((side) => [side, { texture: `#${side === "up" ? top : texture}` }])) });
let make = null;
const made = new Set();
const once = (id, model) => { if (!made.has(id)) { made.add(id); make(id, model()); } return id; };

export const models = (define) => {
  make = define; made.clear();
  define("way_step_stairs", { textures: { side: picture("way_riser", tread(75, true)), top: picture("way_tread", tread(71)), particle: "block/andesite" }, elements: [box([0, 0, 0], [16, 8, 16], "side", "top"), box([0, 8, 8], [16, 16, 16], "side", "top")] });
  // The foot of a stone lantern; toro_head of 01-street.mjs stands on it.
  define("way_toro_foot", { textures: { stone: picture("way_plain", tread(77, true)), particle: "block/andesite" }, elements: [box([3, 0, 3], [13, 2.5, 13], "stone"), box([5.4, 2.5, 5.4], [10.6, 14, 10.6], "stone"), box([4, 14, 4], [12, 16, 12], "stone")] });
  // A clipped bush under its snow.
  define("way_bush", { textures: { leaf: "block/azalea_leaves", snow: "block/snow", particle: "block/azalea_leaves" }, elements: [box([1, 0, 1], [15, 7, 15], "leaf"), box([2.5, 7, 2.5], [13.5, 10, 13.5], "leaf"), box([1.6, 7, 1.6], [14.4, 8, 14.4], "snow"), box([3, 10, 3], [13, 11.4, 13], "snow")] });
};

const clean = flags(), dusted = flags({ white: 0.55 }), white = flags({ white: 1, joint: 1.3 });
const FLAGS = { clean, dusted, white };
const wrap = (v) => ((v % FIELD) + FIELD) % FIELD;
const flag = (kind, x, z) => { const i = wrap(x), j = wrap(z), id = `way_flag_${kind}_${i}${j}`; return once(id, () => ({ textures: { top: picture(id, cut(FLAGS[kind], i, j)), side: "block/andesite", particle: "block/andesite" }, elements: [box([0, 0, 0], [16, 16, 16], "side", "top")] })); };
const LEVEL = [0, 0.58, 1];
const snowOver = (corners, kind) => {
  const id = `way_white_${corners.join("")}${kind}_carpet`; if (made.has(id)) return id;
  const drawn = cover(corners.map((c) => LEVEL[c]), kind); if (!drawn) return null;
  return once(id, () => ({ textures: { snow: picture(id, drawn), particle: "block/snow" }, elements: [{ from: [0, 0.4, 0], to: [16, 0.4, 16], faces: { up: { texture: "#snow" } } }] }));
};

export default function flagstones({ cell, spot }) {
  const paved = (x, z) => cell(x, z);
  // How much snow lies at the corner between four blocks (x, z is the one to the south-east of it): 0 none, 1 little, 2 much.
  const corner = (x, z) => {
    const four = [[x - 1, z - 1], [x, z - 1], [x - 1, z], [x, z]], ways = four.map(([a, b]) => paved(a, b)), spots = four.map(([a, b]) => spot(a, b));
    if (ways.some((c) => c && (c.step || c.near.door < 2))) return 0;
    const soft = field(x, z, 4, 811), open = spots.some((s) => s && /garden|thing/.test(s.what));
    if (open) return soft > 0.4 ? 2 : 1;
    if (ways.every(Boolean) && ways.some((c) => c.edge === 1) && ways.every((c) => c.wide > 3 || c.box)) return soft > 0.7 ? 1 : 0;
    return 0;
  };
  // The snow is one flat field; it lies a little higher only where nobody walks, along a wall and round a tree.
  const rise = (s) => (s.far < 3 || (s.near.wall > 1 && s.near.tree > 1) ? 0 : 1 + Math.round(field(s.x, s.z, 3, 34)));
  return {
    ground(c) {
      if (c.step) return `way_step_stairs[facing=${c.step}]`;
      if (c.near.door === 1 && c.kind !== "garden") return flag("clean", c.x, c.z);
      const { x, z } = c, corners = [corner(x, z), corner(x + 1, z), corner(x, z + 1), corner(x + 1, z + 1)];
      const state = flag(c.kind === "garden" ? "white" : c.edge === 1 && c.near.door > 2 ? "dusted" : "clean", x, z);
      return { state, over: c.edge === 1 && corners.some(Boolean) ? snowOver(corners, c.chance(9) < 0.5 ? 0 : 1) : null };
    },
    beside(s) {
      const ground = s.step || s.raised ? "cobblestone" : "snow_block";
      if (s.far === 1) return { ground, over: s.step || s.raised ? "snow[layers=1]" : null };
      if (s.far === 2 && s.most > 0 && s.near.door > 3 && field(s.x, s.z, 3, 51) > 0.66 && s.chance(5) < 0.7) return { ground, over: "way_bush" };
      const high = rise(s); return { ground, over: high || ground !== "snow_block" ? `snow[layers=${Math.max(1, high)}]` : null };
    },
    lamp: () => ["way_toro_foot", "toro_head"]
  };
}
