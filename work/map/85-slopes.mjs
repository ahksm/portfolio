// A reason to walk down the south-eastern slope: a hole in the ice of a pond below the house of the coffee machines.
import { LUCKY, PRESENTS } from "../../src/places.js";
import { bench, disc } from "../map-lib.mjs";

const isPlant = (n) => /_leaves$|_log$|_wood$/.test(n);

export default function slopes(map) {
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
