// A reason to walk down the two slopes nobody had anything to do on: a deck with a fire over the void in the east,
// and a hole in the ice of a pond below the house of the coffee machines.
import { LUCKY, PRESENTS } from "../../src/places.js";
import { bench, blend, disc } from "../map-lib.mjs";

const isPlant = (n) => /_leaves$|_log$|_wood$/.test(n);

export default function slopes(map) {
  // ---- The deck ----
  const planks = blend({ spruce_planks: 5, stripped_spruce_wood: 1 });
  map.fill([44, 54, -11], [48, 57, -8], (x, y, z) => (map.name(x, y, z) && !isPlant(map.name(x, y, z)) ? null : undefined));
  map.fill([44, 53, -11], [48, 53, -8], planks);
  for (const [x, z] of [[44, -8], [48, -8], [48, -11]]) for (let y = 52; y > 44 && !map.name(x, y, z); y -= 1) map.set(x, y, z, "spruce_log");
  map.fill([45, 54, -8], [48, 54, -8], "spruce_fence"); map.fill([48, 54, -10], [48, 54, -8], "spruce_fence");
  map.set(48, 55, -8, "lantern");
  map.set(46, 53, -10, "cobblestone"); map.set(46, 54, -10, "campfire[lit=true]");
  bench(map, [45, 54, -11], [47, -11], "north");

  // ---- The pond ----
  disc([44.5, 21], 2.7, (x, z) => {
    map.fill([x, 50, z], [x, 54, z], (a, b, c) => (map.name(a, b, c) && !isPlant(map.name(a, b, c)) ? null : undefined));
    map.set(x, 49, z, "ice"); map.fill([x, 46, z], [x, 48, z], (a, b, c) => (b === 48 || !map.name(a, b, c) ? "stone" : undefined));
  });
  map.set(45, 49, 21, "water[open=true]"); // somebody keeps it from freezing (src/world.js)
  bench(map, [43, 50, 20], [43, 22], "west");
  map.set(46, 50, 22, "barrel[facing=up]"); map.set(46, 50, 19, "spruce_fence"); map.set(46, 51, 19, "lantern");

  for (const [x, y, z] of [...PRESENTS.map((p) => p.at), ...LUCKY]) if (x > 40 && (map.name(x, y, z) || !map.name(x, y - 1, z))) throw new Error(`no room at ${x}, ${y}, ${z}`);
}
