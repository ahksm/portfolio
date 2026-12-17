// The eastern slopes hold the house of Genesis (21-genesis.mjs) and the hot spring (87-garden.mjs) now.
// What is left to do here: to see that what lies on them has room.
import { LUCKY, PRESENTS } from "../../src/places.js";

export default function slopes(map) {
  for (const [x, y, z] of [...PRESENTS.map((p) => p.at), ...LUCKY]) if (x > 40 && (map.name(x, y, z) || !map.name(x, y - 1, z))) throw new Error(`no room at ${x}, ${y}, ${z}`);
}
