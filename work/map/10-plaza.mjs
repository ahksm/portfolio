// The plaza: the New Year tree, the fair, the ice rink, lights on every roof.
// The winter square in the north of it comes later: 84-square.mjs.
import { bench, chance, lamp, string } from "../map-lib.mjs";

export default function plaza(map) {
  // Fires to warm the hands at, with logs and benches around.
  for (const [x, z] of [[3, 19]]) {
    map.set(x, 50, z, "campfire[lit=true]");
    map.set(x - 2, 50, z, "stripped_spruce_log[axis=z]"); map.set(x - 2, 50, z + 1, "stripped_spruce_log[axis=z]");
    bench(map, [x, 50, z - 2], [x + 1, z - 2], "north");
  }
  bench(map, [-12, 50, -2], [-12, 0], "west"); bench(map, [-3, 50, 16], [-2, 16], "north", "dark_oak");
  for (const [x, z, axis] of [[-13, -9, "x"], [9, -4, "z"], [-13, 7, "z"], [15, 12, "x"], [8, 13, "z"], [-4, 19, "x"], [13, 2, "z"], [-13, -17, "x"]]) if (!map.name(x, 50, z) && map.name(x, 49, z)) lamp(map, x, 50, z, axis);

  // The shutters of the eastern house stood out into the street, which is only three blocks wide there.
  map.fill([17, 51, 4], [17, 52, 8], (x, y, z) => (/trapdoor/.test(map.name(x, y, z) ?? "") ? null : undefined));

  // The last posts of the railings at the eastern stairs of the pavilion stood in the street.
  for (const z of [2, 6]) map.fill([14, 51, z], [14, 53, z], null);

  // Three snowmen of different tempers.
  for (const [x, z, look, hat] of [[-8, 11, "east", "black_carpet"], [16, -4, "west", "red_carpet"], [5, -19, "south", "flower_pot"]]) {
    map.set(x, 50, z, "snow_block"); map.set(x, 51, z, "snow_block"); map.set(x, 52, z, `carved_pumpkin[facing=${look}]`); map.set(x, 53, z, hat);
  }

  roofs(map);
  // Over the streets: warm lanterns all year, coloured lights for the holiday.
  for (const [x, y, z, axis] of [[-13, 58, -3, "x"], [-13, 58, 9, "x"], [15, 58, -1, "x"], [15, 58, 9, "x"], [5, 58, 18, "z"]]) string(map, [x, y, z], axis, { lights: "lanterns", sag: 2.2 });
  for (const [x, y, z, axis] of [[-13, 59, 0, "x"], [-13, 60, 6, "x"], [-13, 59, 12, "x"], [15, 59, -4, "x"], [15, 60, 3, "x"], [15, 59, 12, "x"], [-4, 60, 18, "z"], [1, 60, 18, "z"]]) string(map, [x, y, z], axis, { sag: 3 });
}

// Along the edge of every roof around the plaza: icicles, and lights for the holiday.
function roofs(map) {
  const top = new Map(), R = 47;
  const roof = (n) => /^(nether_brick|red_nether_brick|dark_oak|end_stone_brick|sandstone|spruce|polished_blackstone|deepslate)_?(s|stairs|slab|bricks|planks|brick)?/.test(n) && !/log|wood|fence|leaves|trapdoor/.test(n);
  for (let x = -R; x <= R; x += 1) for (let z = -R; z <= R; z += 1) { let y = 90; while (y > 49 && !map.name(x, y, z)) y -= 1; if (y > 52) top.set(`${x},${z}`, y); }
  const at = (x, z) => top.get(`${x},${z}`) ?? 0;
  for (const [k, y] of top) {
    const [x, z] = k.split(",").map(Number);
    if (y > 76 || !roof(map.name(x, y, z))) continue;
    const under = !map.name(x, y - 1, z) && !map.name(x, y - 2, z) && !map.name(x, y - 3, z);
    if (under) { const r = chance(x, y, z, 31); if (r < 0.5 && !/slab/.test(map.name(x, y, z))) map.set(x, y - 1, z, `icicle_${r < 0.22 ? "long" : "short"}[facing=${r < 0.12 || r > 0.4 ? "south" : "east"}]`); }
    if (Math.hypot(x - 1, z - 4) > 46) continue;
    const open = [["south", 0, 1], ["north", 0, -1], ["east", 1, 0], ["west", -1, 0]].filter(([, dx, dz]) => at(x + dx, z + dz) < y - 3);
    if (open.length !== 1 && open.length !== 2) continue;
    for (const [, dx, dz] of open) if (!map.name(x + dx, y, z + dz)) map.festive(x + dx, y, z + dz, `bulbs_0${(((x + z) % 3) + 3) % 3}[facing=${dz ? "south" : "east"}]`);
  }
}
