// What is hung up when all houses stand: paper lanterns under the eaves and in a few curves over the streets, icicles,
// pine and bamboo at the doors. Nothing hangs before the name of a house.
import { HOUSES, LUCKY, PRESENTS } from "../../src/places.js";
import { kadomatsu } from "./01-street.mjs";
import { chance } from "../map-lib.mjs";

const ROOF = /^(nether_brick|red_nether_brick|dark_oak|end_stone_brick|smooth_sandstone|sandstone|spruce|polished_blackstone|deepslate_tile)_?(s|stairs|slab|bricks|planks|brick)?/, NOT = /log|wood|fence|leaves|trapdoor/;
const STREETS = [1, 4, 24]; // x, z and how far from there

export default function evening(map) {
  // No strings of lanterns across the streets any more: three hung over the western and the eastern one, black lines and lights
  // between the eye and the names of the houses. The lanterns under the eaves light the streets.
  eaves(map); icicles(map);
  // Pine and bamboo at the door of Sorevis; at the gate of the club they stood in the middle of the view up the main street.
  kadomatsu(map, [[-18, 50, 1, "east"], [-18, 50, 8, "east"]]); // Ayalito has its stone lanterns at the door
}

const roof = (map, x, y, z) => { const n = map.name(x, y, z); return n && ROOF.test(n) && !NOT.test(n); };
const free = (map, x, y, z) => [1, 2, 3].every((d) => !map.name(x, y - d, z));

// A lantern under the edge of every roof towards the street, six blocks from the next one, red and white by turns (at four
// a row of them ran along every eave).
function eaves(map) {
  const [cx, cz, far] = STREETS, hung = [];
  const taken = [...PRESENTS.map((p) => p.at), ...LUCKY];
  for (let y = 60; y >= 53; y -= 1) for (let x = cx - far; x <= cx + far; x += 1) for (let z = cz - far; z <= cz + far; z += 1) {
    if (Math.hypot(x - cx, z - cz) < 13 || !roof(map, x, y, z) || !free(map, x, y, z)) continue;
    const side = [[Math.sign(cx - x), 0], [0, Math.sign(cz - z)]].find(([dx, dz]) => (dx || dz) && [1, 0, -1, -2].every((h) => !map.name(x + dx, y + h, z + dz)));
    if (!side || (((side[0] ? z : x) % 6) + 6) % 6 !== 3) continue;
    if (HOUSES.some(({ sign: { at: [a, b, c] } }) => Math.abs(a - x) < 4 && Math.abs(c - z) < 4 && b < y + 2) || taken.some(([a, , c]) => a === x && c === z) || hung.some(([a, c]) => Math.hypot(a - x, c - z) < 5)) continue;
    map.set(x, y - 1, z, `chochin_${hung.length % 2 ? "white" : "red"}`); hung.push([x, z]);
  }
  console.log(`  ${hung.length} paper lanterns under the eaves: ${hung.map((p) => p.join()).join(" ")}`);
}

// Icicles grow in company: long rows here and there, not a fringe on every roof.
function icicles(map) {
  for (let x = -47; x <= 47; x += 1) for (let z = -62; z <= 47; z += 1) {
    if (chance(Math.floor(x / 5), 3, Math.floor(z / 5), 31) > 0.28) continue;
    let y = 76; while (y > 52 && !map.name(x, y, z)) y -= 1;
    const r = chance(x, y, z, 31);
    if (y > 52 && r < 0.7 && roof(map, x, y, z) && !/slab/.test(map.name(x, y, z)) && free(map, x, y, z)) map.set(x, y - 1, z, `icicle_${r < 0.3 ? "long" : "short"}[facing=${r < 0.12 || r > 0.4 ? "south" : "east"}]`);
  }
}
