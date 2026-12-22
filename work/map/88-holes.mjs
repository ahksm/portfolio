// Pits a visitor falls into and cannot jump out of. Most of them are the same mistake: between the roof of a room in
// the cave and the rock above it there was a layer of air one block high, with holes in the rock to fall in through.
// Found by walking and jumping everywhere from the spawn (every reachable spot, not only the likely ones).
// [from, to, with what]: only what is empty there gets filled.
import { blend } from "../map-lib.mjs";
import { DROPPER } from "../../src/places.js";

const PITS = [
  [[-21, 24, 5], [-21, 24, 11], "moss_block"],
  [[-8, 24, 21], [-2, 24, 24], "dripstone_block"],
  [[2, 12, -3], [6, 12, -1], "moss_block"],
  [[-1, 13, -14], [3, 13, -13], "moss_block"],
  [[-19, 28, -5], [-16, 28, -3], "rooted_dirt"],
  [[4, 23, 23], [8, 24, 24], "dripstone_block"],
  [[-4, 12, 10], [-2, 12, 11], "dripstone_block"],
  // A crack in the ceiling over the great cave, one in a ring of dripstone, a corner behind the stairs of the plaza.
  [[28, 34, -3], [28, 34, -2], "dripstone_block"],
  [[36, 37, 27], [36, 37, 27], "dripstone_block"],
  [[18, 50, 4], [18, 50, 4], "polished_andesite"],
  // A trench two deep along the east wall of the free house, where a tree had stood: the stones of its base, garden earth on top.
  [[16, 49, 16], [16, 50, 20], blend({ cobblestone: 4, andesite: 3, stone: 2, mossy_cobblestone: 2 }, 12)],
  [[16, 51, 16], [16, 51, 20], blend({ podzol: 2, coarse_dirt: 2, grass_block: 1 }, 13)]
];

export default function holes(map) {
  let put = 0;
  for (const [[x0, y0, z0], [x1, y1, z1], state] of PITS) {
    for (let x = x0; x <= x1; x += 1) for (let y = y0; y <= y1; y += 1) for (let z = z0; z <= z1; z += 1) {
      if (!map.name(x, y, z)) { map.set(x, y, z, typeof state === "function" ? state(x, y, z) : state); put += 1; }
    }
  }
  console.log(`  ${put} blocks in pits one could not leave`);
  anilay(map);
  plaza(map);
}

// Under the southern plaza lay the room with the portal to the dropper, and the pit with the stairs to it. The portal is gone
// (88-gatehouse.mjs) and so are they: rock from the stones of the plaza down to the vault of the cave (66-ceiling.mjs).
function plaza(map) {
  let put = 0;
  for (let x = -8; x <= 6; x += 1) for (let z = 8; z <= 18; z += 1) for (let y = 48; y >= 43 && !map.name(x, y, z); y -= 1) { map.set(x, y, z, "stone"); put += 1; }
  console.log(`  ${put} blocks where the portal room was`);
}

// Under Anilay the floor of the hall lay on air: two blocks of it between the floor and the rock, from the lane by the
// cinema to the open top of the dropper's shaft (30 blocks down), gaps under its walls, a pit beside the porch that led
// there. The house gets its plinth back, down to the foot of its west wall on the cinema's lane (x -12), and the shaft a ceiling.
function anilay(map) {
  const rock = blend({ stone: 6, andesite: 2, tuff: 1, cobblestone: 1 }, 88), plinth = blend({ stone_bricks: 5, cracked_stone_bricks: 1, mossy_stone_bricks: 1 }, 89);
  const [[sx0, , sz0], [sx1, sy, sz1]] = DROPPER.shaft;
  let put = 0;
  const fill = (x, y, z, state) => { if (!map.name(x, y, z)) { map.set(x, y, z, state); put += 1; } };
  const { x: [gx0, gx1], back } = DROPPER.gate;
  for (let x = -12; x <= 8; x += 1) for (let z = -56; z <= -35; z += 1) {
    if (x > gx0 && x < gx1 && z >= back) continue; // the stairs down to the dropper
    if (x >= sx0 && x <= sx1 && z >= sz0 && z <= sz1) fill(x, sy + 1, z, plinth(x, sy + 1, z));
    if (map.name(x, 52, z)) fill(x, 51, z, plinth(x, 51, z)); // under a wall or a mat: the edge of the floor, seen from outside
    if (map.name(x, 51, z)) for (const y of [50, 49]) fill(x, y, z, x === -12 ? plinth(x, y, z) : rock(x, y, z)); // its west face shows from the lane
  }
  console.log(`  ${put} blocks under Anilay`);
}
