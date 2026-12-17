// Moves the northern quarter 16 blocks away from the middle (see ../north.mjs), lays ground in between and gives
// the new end of the island a body of rock.
import { chance } from "../map-lib.mjs";
import { BY, EAST, SEAM, inNorth, west } from "../north.mjs";

const ROCK = ["stone", "andesite", "stone", "tuff", "cobblestone"];
const rock = (x, y, z) => ROCK[Math.floor(chance(x, y, z, 51) * ROCK.length)];

export default function north(map) {
  // Trees go where their trunk stands: the great cherry moves, the pines of the north-east stay.
  const cherry = (x, y, z, n) => y > 52 && z < -33 && x >= 5 && x <= 27 && /pink|white_stained_glass|cherry|^icicle|spruce_(wood|log)/.test(n);
  const pine = (x, y, z, n) => y > 51 && x > 15 && z < -20 && /_leaves$|_log$|_wood$/.test(n);
  // The old pine beside the round house of snow stood on the seam: it moves with all its branches, but for the last rows
  // over the new square.
  const crown = (x, y, z, n) => y > 52 && x >= 9 && x <= 20 && z >= -26 && z <= -15 && /leaves|_log$|_wood$|vine|^icicle/.test(n);
  map.move((x, y, z, name) => {
    const n = name ?? "";
    if (crown(x, y, z, n)) return z <= SEAM ? [x, y, z - BY] : null;
    if (y > 56 && z > -22 && z <= SEAM && x <= -7) return undefined; // the corner of the studio's roof
    if (cherry(x, y, z, n)) return [x, y, z - BY];
    return inNorth(x, y, z) && !pine(x, y, z, n) ? [x, y, z - BY] : undefined;
  });

  // ---- The ground in between ----
  const bare = (x, z) => ![47, 48, 49].some((y) => map.name(x, y, z));
  for (let x = -15; x <= EAST; x += 1) for (let z = SEAM - BY - 8; z <= SEAM; z += 1) {
    if (x < west(z) || !bare(x, z)) continue;
    map.set(x, 49, z, "grass_block"); map.set(x, 48, z, "dirt"); map.set(x, 47, z, rock(x, 47, z));
  }

  // ---- Rock below what hangs over the void now ----
  const low = -44, has = (x, z) => [44, 45, 46, 47, 48, 49].some((y) => { const n = map.name(x, y, z); return n && !/leaves|log|fence|lantern|glass|vine/.test(n); });
  const land = new Map();
  for (let x = -24; x <= 32; x += 1) for (let z = -66; z <= -30; z += 1) if (has(x, z)) land.set(`${x},${z}`, 0);
  // Steps to the open air.
  let ring = [...land.keys()].filter((k) => { const [x, z] = k.split(",").map(Number); return z > -66 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !land.has(`${x + a},${z + b}`)) && z < -31; });
  for (let step = 1; ring.length && step < 14; step += 1) {
    const next = [];
    for (const k of ring) { if (land.get(k)) continue; land.set(k, step); const [x, z] = k.split(",").map(Number); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (land.get(`${x + a},${z + b}`) === 0) next.push(`${x + a},${z + b}`); }
    ring = next;
  }
  let body = 0;
  for (const [k, steps] of land) {
    const [x, z] = k.split(",").map(Number);
    if (z > low + 10) continue;
    const deep = Math.min(12, 1 + steps * 1.15 + chance(x >> 1, 3, z >> 1, 52) * 2.4);
    for (let y = 48; y > 47 - deep; y -= 1) if (!map.name(x, y, z)) { map.set(x, y, z, rock(x, y, z)); body += 1; }
  }
  // Ledges around it, so that the edge is not a wall.
  for (const [k, steps] of land) {
    if (steps !== 1) continue;
    const [x, z] = k.split(",").map(Number);
    if (z > low + 2) continue;
    for (let a = -2; a <= 2; a += 1) for (let b = -2; b <= 2; b += 1) {
      const d = Math.abs(a) + Math.abs(b);
      if (!d || d > 2 || land.has(`${x + a},${z + b}`) || chance(x + a, 4, z + b, 53) < d * 0.3) continue;
      for (let y = 47 - d; y > 44 - d * 0.5; y -= 1) if (!map.name(x + a, y, z + b)) { map.set(x + a, y, z + b, y === 47 - d && chance(x + a, 5, z + b, 54) < 0.5 ? "grass_block" : rock(x + a, y, z + b)); body += 1; }
    }
  }
  console.log(`  the northern quarter moved, ${body} blocks of rock below it`);
}
