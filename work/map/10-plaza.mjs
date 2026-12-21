// The plaza around the pavilion: a swept way, few lamps, a fire with a red bench and the barrels of sake before the tower.
// The winter square in the north comes later (84-square.mjs), what hangs over the streets last of all (87-evening.mjs).
import { glimmer, lampPost, stand } from "./01-street.mjs";

export default function plaza(map) {
  // The shutters of the eastern house stood out into the street, which is only three blocks wide there.
  map.fill([17, 51, 4], [17, 52, 8], (x, y, z) => (/trapdoor/.test(map.name(x, y, z) ?? "") ? null : undefined));
  // The last posts of the railings at the eastern stairs of the pavilion stood in the street.
  for (const z of [2, 6]) map.fill([14, 51, z], [14, 53, z], null);

  swept(map);
  // A fire to warm the hands at: a bench with a red cloth, a log, the barrels behind it.
  map.set(3, 50, 19, "campfire[lit=true]");
  // The bench is on the far side of the fire, so that the way to the mine and the cats keeps its width between them.
  map.set(4, 50, 21, "ny_bench_left[facing=north]"); map.set(3, 50, 21, "ny_bench_right[facing=north]"); map.set(1, 50, 19, "stripped_spruce_log[axis=z]"); map.set(1, 50, 20, "stripped_spruce_log[axis=z]");
  for (const [x, y, kind] of [[-2, 50, "pine"], [-1, 50, "red"], [-2, 51, "red"], [-1, 51, "indigo"]]) map.set(x, y, 21, `ny_keg_${kind}[facing=north]`);
  map.festive(-2, 52, 21, "ny_kagami[facing=north]");
  // A snowman and the small snow houses with candles that were built with him.
  stand(map, 16, 50, -7, "ny_snowman[facing=west]"); glimmer(map, 17, 50, -7, "ny_kamakura[facing=north]"); glimmer(map, 16, 50, -6, "ny_kamakura[facing=north]"); // he stands by the houses, out of the street to the rink
  for (const [x, z] of [[-9, -7], [8, 13], [-8, 13], [12, -4]]) lampPost(map, x, 50, z);

}

// The snow is shovelled away where everybody walks: around the pavilion and from its stairs to the doors.
function swept(map) {
  for (let x = -20; x <= 22; x += 1) for (let z = -13; z <= 21; z += 1) {
    const r = Math.hypot(x - 1, z - 4), ring = Math.abs(r - 13.6) < 1.25;
    const north = x >= -1 && x <= 3 && z <= -5, south = x >= 0 && x <= 2 && z >= 13, west = z >= 3 && z <= 5 && x <= -8, east = z >= 3 && z <= 5 && x >= 10;
    if (ring || north || south || west || east) map.sweep(x, z);
  }
}
