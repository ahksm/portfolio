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
// How such a shore goes along a block: [from, to, so much deeper or less deep]. Two of them, so that a long even one is no comb.
const LINES = { a: [[0, 6, 1], [6, 16, 0]], b: [[0, 4, 0], [4, 11, 1], [11, 16, -1]] };
// The snow comes from the north: so deep at the west end of the block (a), so deep at the east end (b).
export const shores = (define) => {
  for (const [line, parts] of Object.entries(LINES)) for (let a = 0; a < DEEP.length; a += 1) for (let b = 0; b < DEEP.length; b += 1) {
    if (a + b < 2 || a + b === 8) continue;
    const elements = parts.flatMap(([x0, x1, more]) => {
      const deep = Math.min(16, Math.round(DEEP[a] + ((DEEP[b] - DEEP[a]) * (x0 + x1)) / 32) + more), face = { texture: "#snow" };
      return deep < 2 ? [] : [{ from: [x0, 0, 0], to: [x1, 2, deep], faces: { up: face, south: face, west: face, east: face } }];
    });
    define(`way_shore_${line}${a}${b}_carpet`, { textures: { snow: "block/snow", particle: "block/snow" }, elements });
  }
};

/**
 * The snow over the outer row of a way: (cell) -> a state or null. deep(here, there) says how far it comes in, in quarters of a
 * block, from a soft number 0..1 for this side of the way; there: the same for the other side, null on a way wider than three
 * blocks. size: how long its bays are; salt, broad: the seeds of narrow and of broad ways. Nothing at a step,
 * before a door and where ways meet; it runs out before them.
 */
export function shore({ cell: cellAt }, deep, { size = 5, salt = 0, broad = salt } = {}) {
  const names = Object.keys(DIR), may = ({ edge, step, crossing, mouth, near }) => edge === 1 && !step && !crossing && !mouth && near.door > 2;
  const line = (side, row, t, seed = salt) => field(t, 0, size, seed * 64 + names.indexOf(side) + row * 7);
  return (cell) => {
    const { x, z, next, run, wide } = cell, open = names.filter((d) => next[d].what !== "way" && next[d].what !== "floor"), side = open.find((d) => !run || (run === "x") === (DIR[d][0] === 0));
    if (!side || !may(cell)) return null;
    const [dx, dz] = DIR[side], [t, row] = dx ? [z, x] : [x, z], narrow = run && wide < 4;
    const at = (end) => {
      const n = cellAt(x + (dx ? 0 : end), z + (dx ? end : 0)); if (n && !may(n)) return 0;
      const u = t + end / 2; return Math.max(0, Math.min(4, Math.round(deep(line(side, row, u, narrow ? salt : broad), narrow ? line(ACROSS[side], row - (dx + dz) * (wide - 1), u) : null))));
    };
    // The west or north end first; the model has its first end where TURN of work/build-map.mjs brings the west to.
    const [p, q] = [at(-1), at(1)], [a, b] = side === "north" || side === "east" ? [p, q] : [q, p];
    return a + b < 2 ? null : a + b === 8 ? "snow[layers=1]" : `way_shore_${cell.chance(salt) < 0.5 ? "a" : "b"}${a}${b}_carpet[facing=${ACROSS[side]}]`;
  };
}

// ---- The ground beside a way ----
// The bank that is left when a path is shovelled: low at the stone, highest behind it, and it sinks into the open snow. Noise moves
// it to and fro, or its steps run beside the way like planks. HEAP: at so many blocks from the stone so many layers.
const HEAP = [[0, 1], [1, 2.4], [1.9, 5], [3, 4], [5, 2], [9, 1.4]];
export function bank({ far, near, most, inner, kind, noise }, { high = 1, salt = 3 } = {}) {
  const from = Math.max(0, far - 0.4 + (noise(2.6, salt) - 0.5) * 4.4), i = Math.max(1, HEAP.findIndex(([d]) => d >= from)), [[d0, n0], [d1, n1]] = [HEAP[i - 1], HEAP[i]];
  const n = 1 + (n0 + ((n1 - n0) * (from - d0)) / (d1 - d0) - 1) * high * (0.6 + noise(5, salt + 1) * 0.9) + (inner ? 1 : 0) + (near.wall === 1 ? noise(3, salt + 2) * 3 : 0) - (near.door < 3 ? 2 : 0);
  return Math.min(n, !most ? 2 : kind === "main" ? 4 : 6); // no heap as high as a block: that is a white cube
}

// Snow slides: a heap never stands two steps over what lies next to it, or it is a mattress somebody forgot there. (spot) -> layers,
// from height(spot), what would lie there alone; stone and floors are swept, a wall and a post hold it up.
export function drifts({ spots, cell, spot }, height, { steep = 1.7 } = {}) {
  const lies = new Map(spots.map((s) => [s, Math.max(1, height(s))])), next = new Map(spots.map((s) => [s, Object.values(DIR).map(([a, b]) => [s.x + a, s.z + b])]));
  const beside = (x, z, y) => { if (cell(x, z)) return 0.6; const n = spot(x, z); return !n || n.y !== y ? null : lies.get(n) ?? (/floor|water/.test(n.what) ? 0.8 : null); };
  for (let pass = 0, moved = true; moved && pass < 9; pass += 1) {
    moved = false;
    for (const s of spots) for (const [x, z] of next.get(s)) { const n = beside(x, z, s.y); if (n !== null && lies.get(s) > n + steep) { lies.set(s, Math.max(1, n + steep)); moved = true; } }
  }
  return (s) => layers(lies.get(s));
}

// Ground that shows its side: beside a step, over a slope, where the next block lies lower. A white cube there looks like a
// mistake, a stone with snow on it like the cheek of a stair or a low wall.
const WHOLE = /^(?!ny_|way_|wa_|.*(_carpet|_bush|lantern|_fence|_wall)$)(water|ice$|.*(stone|brick|andesite|diorite|granite|tuff|deepslate|planks|_log|_wood|_block|dirt|podzol|gravel|clay|terracotta|concrete|_ice|wool|leaves))/;
export const held = ({ name }) => ({ x, y, z, step, raised }) => Boolean(step || raised) || Object.values(DIR).some(([a, b]) => !WHOLE.test(name(x + a, y, z + b) ?? ""));
