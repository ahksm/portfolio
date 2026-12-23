// A build made by hand on the plot (src/features/creative.js): every cell of the plot, from its floor (y -1) to the top of
// the air above it, as a palette of states and runs of them. The whole plot rather than a list of changes, so that the
// build stays the same whatever src/builder.js makes of a plan later. It is what the gallery keeps (worker/builds.js),
// what the page keeps over a reload, and what the owner's list draws (src/sketch.js).
//   { v: 1, palette: ["stone", "oak_stairs[facing=east,half=bottom]", ...], runs: "0*1kx.3.3*4.0*9..." }
//   runs: base 36, "i" or "i*n", joined by dots; 0 is air, i is palette[i - 1]. Order: x, then z, then y from the floor up.
import { BUILDS } from "./places.js";

export const VOLUME = { w: BUILDS.size[0], h: BUILDS.size[1] + 1, d: BUILDS.size[2] }; // y from -1 to the top of the air
export const CELLS = VOLUME.w * VOLUME.h * VOLUME.d;
export const LIMITS = { palette: 2500, runs: 160000, state: 200 }; // the whole plot of single blocks in turn is 38 148 runs
/** Where a plot cell (x 0..w-1, y -1..h-2, z 0..d-1) is in the list, or -1 outside. */
export const cellOf = (x, y, z) => (x < 0 || z < 0 || x >= VOLUME.w || z >= VOLUME.d || y < -1 || y > VOLUME.h - 2 ? -1 : ((y + 1) * VOLUME.d + z) * VOLUME.w + x);
export const placeOf = (i) => [i % VOLUME.w, Math.floor(i / (VOLUME.w * VOLUME.d)) - 1, Math.floor(i / VOLUME.w) % VOLUME.d];

/** cells: CELLS states (null for air) -> the compact form. */
export function pack(cells) {
  const palette = [], index = new Map(), runs = [];
  let last = -1, n = 0;
  const end = () => { if (n) runs.push(n > 1 ? `${last.toString(36)}*${n.toString(36)}` : last.toString(36)); };
  for (let i = 0; i < CELLS; i += 1) {
    const state = cells[i] ?? null;
    let k = 0;
    if (state !== null) { if (!index.has(state)) { palette.push(state); index.set(state, palette.length); } k = index.get(state); }
    if (k === last) n += 1; else { end(); last = k; n = 1; }
  }
  end();
  return { v: 1, palette, runs: runs.join(".") };
}

const STATE = /^([a-z0-9_]{1,60})(\[[a-z0-9_]{1,20}=[a-z0-9_]{1,20}(,[a-z0-9_]{1,20}=[a-z0-9_]{1,20}){0,7}\])?$/;
/**
 * The cells of a compact build ({ cells }), or a word for what is wrong with it ({ error }): "shape", "big", "block" (a
 * name that is not one of `names`, when they are given). Checks everything: it comes from anybody.
 */
export function unpack(hand, names = null) {
  if (!hand || typeof hand !== "object" || hand.v !== 1 || !Array.isArray(hand.palette) || typeof hand.runs !== "string") return { error: "shape" };
  if (hand.palette.length > LIMITS.palette || hand.runs.length > LIMITS.runs) return { error: "big" };
  for (const state of hand.palette) {
    const parsed = typeof state === "string" && state.length <= LIMITS.state && STATE.exec(state);
    if (!parsed) return { error: "shape" };
    if (names && !names.has(parsed[1])) return { error: "block", block: parsed[1] };
  }
  const cells = new Array(CELLS).fill(null);
  let at = 0;
  for (const run of hand.runs.split(".")) {
    const [k, n = "1", more] = run.split("*"), i = Number.parseInt(k, 36), count = Number.parseInt(n, 36);
    if (more !== undefined || !/^[0-9a-z]+$/.test(k) || !/^[0-9a-z]+$/.test(n) || !(i >= 0 && i <= hand.palette.length) || !(count > 0) || at + count > CELLS) return { error: "shape" };
    if (i) cells.fill(hand.palette[i - 1], at, at + count);
    at += count;
  }
  return at === CELLS ? { cells } : { error: "shape" };
}

/** How many cells above the floor hold something: an empty plot is not saved. */
export function filled(cells) {
  let n = 0;
  for (let i = VOLUME.w * VOLUME.d; i < CELLS; i += 1) if (cells[i]) n += 1;
  return n;
}
