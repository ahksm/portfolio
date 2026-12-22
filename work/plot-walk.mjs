// Walks through a build of the AI builder (src/builder.js) as a visitor would, for the checks: which places can be reached
// on foot, up its stairs and ladders. Half a block at a time, with the body and the step of src/player.js, no jumps: a way
// that needs one is no way for somebody on a phone.
//
//   walk(blocks, { boxesOf }) -> { reach(starts) -> Map(key -> [x, y, z, key of the place before]), at(x, y, z), hits(x, y, z) }
//   boxesOf(state) -> [[x0, y0, z0, x1, y1, z1], ...] from the middle of the block; shapeOf() below goes by the names alone.
import { PASSABLE } from "../src/world.js";

const HALF = 0.3, HEIGHT = 1.8, STEP = 0.6; // the visitor of src/player.js
const TURN = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] };
const LEFT = { north: "west", west: "south", south: "east", east: "north" };

const nameOf = (state) => state.replace(/\[.*$/, "");
const propsOf = (state) => Object.fromEntries((/\[(.*)\]/.exec(state)?.[1] ?? "").split(",").filter(Boolean).map((pair) => pair.split("=")));
// A quarter or a half of a block towards the sides named.
const part = (sides, y0, y1) => {
  const box = [-0.5, y0, -0.5, 0.5, y1, 0.5];
  for (const side of sides) { const [dx, dz] = TURN[side]; if (dx) box[dx > 0 ? 0 : 3] = 0; if (dz) box[dz > 0 ? 2 : 5] = 0; }
  return box;
};
/** The shape of a block by its name and its properties: what one bumps into, a whole block when in doubt. */
export function shapeOf(state) {
  const name = nameOf(state), p = propsOf(state);
  if (/^(water|lava|snow|light)$/.test(name) || PASSABLE.test(name) || /_nylium_|_roots$|_sprouts$|_fungus$|_tulip$|^cornflower$|_bush$|^azure_bluet$|^sugar_cane$/.test(name)) return [];
  if (/_slab$/.test(name)) return [[-0.5, p.type === "top" ? 0 : -0.5, -0.5, 0.5, p.type === "bottom" || !p.type ? 0 : 0.5, 0.5]];
  if (/_stairs$/.test(name)) {
    const top = p.half === "top", facing = p.facing ?? "north", left = LEFT[facing], right = Object.keys(LEFT).find((side) => LEFT[side] === facing), y = top ? [-0.5, 0] : [0, 0.5];
    const flat = [-0.5, top ? 0 : -0.5, -0.5, 0.5, top ? 0.5 : 0, 0.5], [kind, side] = (p.shape ?? "straight").split("_"), beside = side === "left" ? left : right;
    if (kind === "outer") return [flat, part([facing, beside], ...y)];
    return [flat, part([facing], ...y), ...(kind === "inner" ? [part([beside], ...y)] : [])];
  }
  if (/_door$/.test(name)) return p.open === "true" ? [] : [[-0.5, -0.5, -0.5, 0.5, 0.5, 0.5]];
  if (/_trapdoor$/.test(name)) { if (p.open !== "true") return [p.half === "top" ? [-0.5, 0.31, -0.5, 0.5, 0.5, 0.5] : [-0.5, -0.5, -0.5, 0.5, -0.31, 0.5]]; const [dx, dz] = TURN[p.facing ?? "north"]; return [[dx < 0 ? 0.31 : -0.5, -0.5, dz < 0 ? 0.31 : -0.5, dx > 0 ? -0.31 : 0.5, 0.5, dz > 0 ? -0.31 : 0.5]]; }
  if (/_pane$|_bars$/.test(name)) return [p.east === "true" ? [-0.5, -0.5, -0.07, 0.5, 0.5, 0.07] : p.north === "true" ? [-0.07, -0.5, -0.5, 0.07, 0.5, 0.5] : [-0.07, -0.5, -0.07, 0.07, 0.5, 0.07]];
  if (/_fence$/.test(name)) return [[p.west === "true" ? -0.5 : -0.13, -0.5, p.north === "true" ? -0.5 : -0.13, p.east === "true" ? 0.5 : 0.13, 1, p.south === "true" ? 0.5 : 0.13]];
  if (/_wall$/.test(name) && !/^shoji/.test(name)) return [[-0.25, -0.5, -0.25, 0.25, 1, 0.25]];
  if (/^(soul_)?lantern$/.test(name)) return [[-0.19, p.hanging === "true" ? -0.44 : -0.5, -0.19, 0.19, p.hanging === "true" ? 0.13 : 0.5, 0.19]]; // one on the floor is gone round, not over
  if (/^(dirt_path|farmland)$/.test(name)) return [[-0.5, -0.5, -0.5, 0.5, 0.4375, 0.5]];
  if (/chain$|_rod$|^candle/.test(name)) return [[-0.1, -0.5, -0.1, 0.1, 0.5, 0.1]];
  if (/^bed_/.test(name)) return [[-0.5, -0.5, -0.5, 0.5, 0.06, 0.5]];
  return [[-0.5, -0.5, -0.5, 0.5, 0.5, 0.5]];
}

/** blocks: what build() returns. The ground of the plot lies at y -1; feet on it are at y -0.5. */
export function walk(blocks, { boxesOf = shapeOf } = {}) {
  // A cell is a place in arrays of 64 by 64 by 64: this is asked millions of times.
  const states = new Array(64 ** 3).fill(null), boxes = new Array(64 ** 3).fill(null), known = new Map(), id = (x, y, z) => ((x + 8) * 64 + (y + 8)) * 64 + z + 8;
  for (const [x, y, z, state] of blocks) {
    if (state && !known.has(state)) known.set(state, boxesOf(state));
    const shape = state ? known.get(state) : [];
    states[id(x, y, z)] = state ?? null; boxes[id(x, y, z)] = shape.length ? shape : null;
  }
  const at = (x, y, z) => states[id(x, y, z)];
  const hits = (x, y, z) => {
    const x0 = Math.round(x - HALF), x1 = Math.round(x + HALF), z0 = Math.round(z - HALF), z1 = Math.round(z + HALF), y0 = Math.round(y) - 1, y1 = Math.round(y + HEIGHT);
    for (let a = x0; a <= x1; a += 1) for (let b = y0; b <= y1; b += 1) for (let c = z0; c <= z1; c += 1) {
      const shape = boxes[id(a, b, c)];
      if (shape) for (const box of shape) if (x - HALF < a + box[3] - 1e-6 && x + HALF > a + box[0] + 1e-6 && z - HALF < c + box[5] - 1e-6 && z + HALF > c + box[2] + 1e-6 && y < b + box[4] - 1e-6 && y + HEIGHT > b + box[1] + 1e-6) return true;
    }
    return false;
  };
  // Where whoever is over (x, z) at the height y comes to stand, or null over the void.
  const down = (x, y, z) => {
    let best = null;
    for (let b = Math.ceil(y); b >= -6 && (best === null || b + 1 >= best); b -= 1) for (let a = Math.round(x - HALF); a <= Math.round(x + HALF); a += 1) for (let c = Math.round(z - HALF); c <= Math.round(z + HALF); c += 1) {
      for (const [x0, , z0, x1, y1, z1] of boxes[id(a, b, c)] ?? []) if (b + y1 <= y + 1e-6 && x - HALF < a + x1 - 1e-6 && x + HALF > a + x0 + 1e-6 && z - HALF < c + z1 - 1e-6 && z + HALF > c + z0 + 1e-6) best = Math.max(best ?? -9, b + y1);
    }
    return best;
  };
  const ladder = (x, y, z) => /^ladder/.test(at(Math.round(x), Math.round(y + 0.1), Math.round(z)) ?? "") && Number.isInteger(x) && Number.isInteger(z);
  const key = (x, y, z) => (Math.round(x * 2) * 100 + Math.round(z * 2)) * 2000 + Math.round(y * 16) + 200;
  /** Every place that can be reached from those given, [[x, y, z], ...] with y of the feet: key -> [x, y, z, where from]. */
  function reach(starts) {
    const seen = new Map(), todo = [];
    const go = (x, y, z, from) => { const k = key(x, y, z); if (!seen.has(k)) { seen.set(k, [x, y, z, from]); todo.push(k); } };
    for (const [x, y, z] of starts) if (!hits(x, y, z)) go(x, down(x, y, z) ?? y, z, null);
    for (let n = 0; n < todo.length; n += 1) { // the shortest way first
      const k = todo[n], [x, y, z] = seen.get(k), climbing = ladder(x, y, z);
      if (climbing) { if (!hits(x, y + 0.25, z)) go(x, y + 0.25, z, k); if (!hits(x, y - 0.25, z)) go(x, y - 0.25, z, k); }
      for (const [dx, dz] of Object.values(TURN)) for (const up of [0, STEP]) {
        const nx = x + dx / 2, nz = z + dz / 2;
        if (nx < 0 || nz < 0 || nx > 40 || nz > 40) break;
        if (hits(x, y + up, z) || hits(x + dx / 4, y + up, z + dz / 4) || hits(nx, y + up, nz)) continue;
        const ny = down(nx, y + up, nz);
        if (ladder(nx, y, nz) && (ny ?? -9) < y - 0.3) go(nx, y, nz, k); else if (ny !== null) go(nx, ny, nz, k);
        break;
      }
    }
    return seen;
  }
  return { reach, at, hits };
}
