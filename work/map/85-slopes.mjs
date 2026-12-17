// A reason to walk down the eastern slope nobody had anything to do on: a deck with a fire over the void.
// The one in the south-east is the garden of 87-garden.mjs.
import { LUCKY, PRESENTS } from "../../src/places.js";
import { bench, blend } from "../map-lib.mjs";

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

  for (const [x, y, z] of [...PRESENTS.map((p) => p.at), ...LUCKY]) if (x > 40 && (map.name(x, y, z) || !map.name(x, y - 1, z))) throw new Error(`no room at ${x}, ${y}, ${z}`);
}
