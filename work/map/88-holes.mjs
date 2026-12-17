// Pits a visitor falls into and cannot jump out of. Most of them are the same mistake: between the roof of a room in
// the cave and the rock above it there was a layer of air one block high, with holes in the rock to fall in through.
// Found by walking and jumping everywhere from the spawn (every reachable spot, not only the likely ones).
// [from, to, with what]: only what is empty there gets filled.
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
  [[18, 50, 4], [18, 50, 4], "polished_andesite"]
];

export default function holes(map) {
  let put = 0;
  for (const [[x0, y0, z0], [x1, y1, z1], state] of PITS) {
    for (let x = x0; x <= x1; x += 1) for (let y = y0; y <= y1; y += 1) for (let z = z0; z <= z1; z += 1) {
      if (!map.name(x, y, z)) { map.set(x, y, z, state); put += 1; }
    }
  }
  console.log(`  ${put} blocks in pits one could not leave`);
}
