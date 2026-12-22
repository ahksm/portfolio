// What the two snowy styles (1.mjs, 4.mjs) share: how snow lies beside a way, and how it comes over its edge.
import { field } from "../../map-lib.mjs";

const DIR = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] };
const ACROSS = { north: "south", south: "north", west: "east", east: "west" };

// So many layers; eight of them are a whole block, and one that nobody walks through.
export const layers = (n) => (n > 7 ? "snow_block" : `snow[layers=${Math.max(1, Math.round(n))}]`);

// ---- The edge ----
// A layer of snow cut straight along a row of blocks looks like a kerb of its own. So what lies on the outer row has a shore: it
// comes in deeper here and less there, in steps of a few pixels, and runs on from one block to the next.
const DEEP = [0, 4, 8, 12, 16];
// The snow comes from the north: so deep at the west end of the block (a), so deep at the east end (b).
export const shores = (define) => {
  for (let a = 0; a < DEEP.length; a += 1) for (let b = 0; b < DEEP.length; b += 1) {
    if (!(a + b) || (a === 4 && b === 4)) continue;
    const elements = [0, 1, 2, 3].flatMap((i) => {
      const deep = Math.round(DEEP[a] + ((DEEP[b] - DEEP[a]) * (i + 0.5)) / 4) + [1, -1, 0, 1][(i + a + b * 2) % 4]; // a hand's breadth more or less, or it is a straight line again
      if (deep < 2) return [];
      const [x0, x1, z] = [i * 4, i * 4 + 4, Math.min(16, deep)], face = { texture: "#snow" };
      return [{ from: [x0, 0, 0], to: [x1, 2, z], faces: { up: face, south: face, west: face, east: face } }];
    });
    define(`way_shore_${a}${b}_carpet`, { textures: { snow: "block/snow", particle: "block/snow" }, elements });
  }
};

/**
 * The snow over the outer row of a way: (cell) -> a state or null. deep(here, there) says how far it comes in, in quarters of a
 * block, from a soft number 0..1 for this side of the way; there: the same for the other side, null on a way wider than three
 * blocks. size: how long its bays are. Nothing at a step, before a door and where ways meet; it runs out before them.
 */
export function shore({ cell: cellAt }, deep, { size = 5, salt = 0 } = {}) {
  const names = Object.keys(DIR), may = ({ edge, step, crossing, mouth, near }) => edge === 1 && !step && !crossing && !mouth && near.door > 2;
  const line = (side, row, t) => field(t, 0, size, salt * 64 + names.indexOf(side) + row * 7);
  return (cell) => {
    const { x, z, next, run, wide } = cell, open = names.filter((d) => next[d].what !== "way" && next[d].what !== "floor"), side = open.find((d) => !run || (run === "x") === (DIR[d][0] === 0));
    if (!side || !may(cell)) return null;
    const [dx, dz] = DIR[side], [t, row] = dx ? [z, x] : [x, z], narrow = run && wide < 4;
    const at = (end) => {
      const n = cellAt(x + (dx ? 0 : end), z + (dx ? end : 0)); if (n && !may(n)) return 0;
      const u = t + end / 2; return Math.max(0, Math.min(4, Math.round(deep(line(side, row, u), narrow ? line(ACROSS[side], row - (dx + dz) * (wide - 1), u) : null))));
    };
    // The west or north end first; the model has its first end where TURN of work/build-map.mjs brings the west to.
    const [p, q] = [at(-1), at(1)], [a, b] = side === "north" || side === "east" ? [p, q] : [q, p];
    return a + b < 2 ? null : a + b === 8 ? "snow[layers=1]" : `way_shore_${a}${b}_carpet[facing=${ACROSS[side]}]`;
  };
}

// ---- The ground beside a way ----
// The bank that is left when a path is shovelled: low at the stone, highest right behind it, and it sinks into the open snow.
export function bank({ far, near, most, inner, noise }, { edge = [1, 3], top = [3, 8], open = [1, 3] } = {}) {
  const [low, high] = far === 1 ? edge : far === 2 ? top : far === 3 ? [open[0] + 1, open[1] + 1] : open;
  const n = low + noise(far === 2 ? 2.6 : 3.4, far > 2 ? 5 : 3) * (high - low) + (inner ? 2 : 0) + (near.wall === 1 ? 2 : 0) - (near.door < 3 ? 2 : 0);
  return Math.max(1, Math.min(Math.round(n), most ? 8 : 3));
}

// Ground that somebody has to hold up: beside a step, over a slope, and where the next block lies lower. A white cube there looks
// like a mistake, a stone with snow on it like the cheek of a stair.
export const held = ({ cell, spot }) => ({ x, y, z, step, raised }) => Boolean(step || raised) || Object.values(DIR).some(([a, b]) => { const n = cell(x + a, z + b) ?? spot(x + a, z + b); return n && n.y < y && n.what !== "wall"; });
