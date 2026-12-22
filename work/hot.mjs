// Where can a visitor walk into lava or fire without meaning to? Shared by work/map/91-hot.mjs, which puts a low wall
// in each such place, and work/check-lava.mjs, which checks the built world.
// From the spawn and every warp: steps of one block up (a jump), drops of up to three. A hot block counts when one more
// step takes the visitor into it: at the height of the feet, at the height of the head over free feet, or below an
// open edge (up to four blocks down). Over a lip one has to jump on purpose, and a fence or a wall cannot be jumped:
// those are fine.
//   danger(name, starts) -> { into: Map "x,y,z" of the hot block -> "x,y,z" of the place one steps from, stands: Set, magma: Map }
//   name(x, y, z) -> the block's name or "" (no state)
import { PASSABLE } from "../src/world.js";

export const HOT = /^(lava|fire|soul_fire)$/;
const FLUID = /^(water|lava|bubble_column)/;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const key = (x, y, z) => `${x},${y},${z}`;

export function danger(name, starts) {
  const soft = (n) => !n || FLUID.test(n) || PASSABLE.test(n) || /^(light|snow|short_grass|tall_grass|fern|large_fern|.*_bush|moss_carpet)$/.test(n);
  const free = (x, y, z) => { const n = name(x, y, z); return soft(n) && n !== "lava"; };
  const floor = (x, y, z) => { const n = name(x, y, z); return (!soft(n) && !/_fence$|_wall$|_fence_gate$/.test(n)) || n === "water"; }; // nobody jumps onto a fence
  const stand = (x, y, z) => free(x, y, z) && free(x, y + 1, z) && floor(x, y - 1, z) && !HOT.test(name(x, y, z));
  const stands = new Set(), queue = [], into = new Map(), magma = new Map();
  for (const [x, y, z] of starts) for (const h of [y, y + 1, y - 1, y - 2]) if (stand(x, h, z)) { stands.add(key(x, h, z)); queue.push([x, h, z]); break; }
  for (const [x, y, z] of queue) {
    if (name(x, y - 1, z) === "magma_block") magma.set(key(x, y - 1, z), key(x, y, z));
    for (const [a, b] of SIDES) {
      const [u, w] = [x + a, z + b];
      if (HOT.test(name(u, y, w))) into.set(key(u, y, w), key(x, y, z));
      else if (free(u, y, w) && HOT.test(name(u, y + 1, w))) into.set(key(u, y + 1, w), key(x, y, z));
      else if (free(u, y, w) && free(u, y + 1, w)) for (let h = y - 1; h >= y - 4; h -= 1) { if (HOT.test(name(u, h, w))) { into.set(key(u, h, w), key(x, y, z)); break; } if (!free(u, h, w)) break; }
      for (const dy of [0, 1, -1, -2, -3]) {
        if (dy === 1 && !free(x, y + 2, z)) continue; // a jump needs room over the head
        if (dy < 0 && !(free(u, y, w) && free(u, y + 1, w))) continue;
        if (!stand(u, y + dy, w)) continue;
        if (!stands.has(key(u, y + dy, w))) { stands.add(key(u, y + dy, w)); queue.push([u, y + dy, w]); }
        break;
      }
    }
  }
  return { into, stands, magma };
}
