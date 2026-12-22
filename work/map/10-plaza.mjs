// The plaza around the pavilion: a swept way, few lamps, a fire with a red bench before the tower.
// The winter square in the north comes later (84-square.mjs), what hangs over the streets last of all (87-evening.mjs).
import { lampPost, stand } from "./01-street.mjs";

export default function plaza(map) {
  console.log(`  ${beds(map)} cells of the beds round the pavilion given to the plaza`);
  // The shutters of the eastern house stood out into the street, which is only three blocks wide there.
  map.fill([17, 51, 4], [17, 52, 8], (x, y, z) => (/trapdoor/.test(map.name(x, y, z) ?? "") ? null : undefined));
  // The last posts of the railings at the eastern stairs of the pavilion stood in the street.
  for (const z of [2, 6]) map.fill([14, 51, z], [14, 53, z], null);

  swept(map);
  // A fire to warm the hands at: a bench with a red cloth. The log in the middle of the street and the barrels of sake are gone: the
  // corner at the foot of the stairs to the tower is where the ways to the dropper, the cats and the hot spring part.
  map.set(3, 50, 19, "campfire[lit=true]");
  // The bench is on the far side of the fire, so that the way to the mine and the cats keeps its width between them.
  map.set(4, 50, 21, "ny_bench_left[facing=north]"); map.set(3, 50, 21, "ny_bench_right[facing=north]");
  // A snowman in the corner by the garden of IronLab, out of the streets to the rink and to the wood (the snow houses with
  // candles beside him are gone).
  stand(map, 18, 50, -3, "ny_snowman[facing=west]");
  // Two lamp posts by the south stairs; the west and the east street have lamps of their own (89-ways.mjs).
  for (const [x, z] of [[8, 13], [-8, 13]]) lampPost(map, x, 50, z);

}

// The snow is shovelled away where everybody walks: around the pavilion and from its stairs to the doors.
function swept(map) {
  for (let x = -20; x <= 22; x += 1) for (let z = -13; z <= 21; z += 1) {
    const r = Math.hypot(x - 1, z - 4), ring = Math.abs(r - 13.6) < 1.25;
    const north = x >= -1 && x <= 3 && z <= -5, south = x >= 0 && x <= 2 && z >= 13, west = z >= 3 && z <= 5 && x <= -8, east = z >= 3 && z <= 5 && x >= 10;
    if (ring || north || south || west || east) map.sweep(x, z);
  }
}

// The beds round the foot of the pavilion, between its four bridges. They were four blocks deep with a curb two blocks high, trees
// on poles of fence and hedges in steps: from the street a wall, from the pavilion a tangle before every view. Now they are a
// low strip along the wall, soil behind a curb of one block, and what they took of the plaza is paved again (89-ways.mjs lays
// the ring over it).
const X = 1, Z = 4; // the middle of the pavilion
const BED = 9.45; // from the middle of the pavilion to the edge of a bed
function beds(map) {
  let given = 0;
  const between = (x, z) => Math.abs(x - X) > 2 && Math.abs(z - Z) > 2, r = (x, z) => Math.hypot(x - X, z - Z);
  const soil = (x, z) => between(x, z) && r(x, z) > 6.5 && r(x, z) < 12.6 && /^(grass_block|spruce_wood|snow_block)$/.test(map.name(x, 50, z) ?? "");
  const cells = [];
  for (let x = X - 13; x <= X + 13; x += 1) for (let z = Z - 13; z <= Z + 13; z += 1) {
    const bed = soil(x, z);
    if (bed) cells.push([x, z]);
    if (!bed && !(between(x, z) && r(x, z) > 7.7 && r(x, z) < 13.4)) continue;
    for (let y = 51; y <= 60; y += 1) if (/leaves|grass|dandelion|poppy|bluet|daisy|tulip|_wood$|^snow$|^dark_oak_fence$/.test(map.name(x, y, z) ?? "")) map.set(x, y, z, null);
  }
  for (const [x, z] of cells) {
    if (!map.name(x, 49, z)) map.set(x, 49, z, "dirt"); // the beds were hollow
    if (r(x, z) <= BED) { map.set(x, 50, z, [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => r(x + a, z + b) > BED && between(x + a, z + b)) ? "spruce_wood[axis=y]" : "grass_block"); continue; }
    map.set(x, 50, z, null); map.set(x, 49, z, "polished_deepslate"); if (!map.name(x, 48, z)) map.set(x, 48, z, "dirt");
    given += 1;
  }
  return given;
}
