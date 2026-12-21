// The dropper used to stand in the middle of the mine, a tower of sixteen blocks that hid the whole cave. It hangs under the
// northern square now, in a root of rock like those every floating island has. Nobody can walk there: the old room beside
// the plaza has a portal to it (src/features/dropper.js), and there is one back.
import { blend, chance } from "../map-lib.mjs";
import { DROPPER } from "../../src/places.js";
import { pool } from "./70-games.mjs";
import { SHAFT } from "./30-mine.mjs";

const { abs, hypot, max, sin } = Math;
const { shaft: [[x0, , z0], [x1, , z1]], lift: [lx, , lz] } = DROPPER, X = (x0 + x1) / 2, Z = (z0 + z1) / 2;

export default function dropper(map) {
  // ---- The shaft, as it was ----
  for (const [[x, y, z], state] of SHAFT) map.set(x + X, y, z + Z, state);
  map.fill([x0, 21, z0], [x1, 48, z1], (x, y, z) => (max(abs(x - X), abs(z - Z), (abs(x - X) + abs(z - Z)) / 1.4) <= 5.5 ? null : undefined));

  // ---- The room one jumps from ----
  const wall = blend({ stone_bricks: 5, cracked_stone_bricks: 1, mossy_stone_bricks: 1 }), n = z1 + 1, s = n + 5; // its northern and southern wall
  map.fill([X - 8, 44, n], [X + 6, 49, s], (x, y, z) => (y === 44 || y === 49 || x === X - 8 || x === X + 6 || z === n || z === s ? wall(x, y, z) : y === 45 ? ((x + z) % 2 ? "polished_andesite" : "smooth_stone") : null));
  map.fill([X - 1, 46, n], [X + 1, 48, n], null); map.fill([X - 1, 45, n], [X + 1, 45, n], "smooth_stone");
  for (const x of [X - 2, X + 2]) map.fill([x, 46, n], [x, 48, n], "chiseled_stone_bricks");
  for (const x of [X - 3, X + 3]) map.set(x, 47, n + 1, "wall_torch[facing=south]");
  for (const x of [X - 5, X + 4]) map.set(x, 48, n + 2, "lantern[hanging=true]");
  map.set(X + 5, 46, n + 1, "barrel[facing=up]"); map.set(X + 5, 47, n + 1, "lantern"); map.set(X + 5, 46, n + 2, "barrel[facing=west]"); map.set(X - 7, 46, s - 1, "water_cauldron[level=3]");
  gate(map, DROPPER.back, "south");

  // ---- The lift: in at the bottom of the shaft, out into the room ----
  for (let y = 18; y <= 45; y += 1) {
    map.set(lx, y, lz, y === 18 ? "soul_sand" : "bubble_column_up");
    for (const [dx, dz] of [[-1, 0], [0, 1], [-1, 1], [1, 1]]) if (!map.name(lx + dx, y, lz + dz)) map.set(lx + dx, y, lz + dz, y % 9 === 0 ? "sea_lantern" : "stone_bricks");
  }
  map.fill([lx, 46, lz], [lx, 48, lz], null); map.fill([lx - 1, 46, lz], [lx - 1, 49, lz], "stone_bricks"); map.set(lx, 49, lz, "stone_bricks");
  map.fill([lx + 1, 19, lz], [lx + 1, 20, lz], "water"); map.set(lx + 1, 21, lz, "sea_lantern");
  pool(map);

  // ---- The root around it ----
  const rock = blend({ stone: 6, andesite: 2, tuff: 1, cobblestone: 1 }, 5), own = new Set(), LOW = 3, FLOOR = 16; // under the pool it runs out into a point
  const soft = (x, y, z) => (sin(x * 0.55 + y * 0.21) + sin(z * 0.5 - y * 0.27 + 2) + sin((x + z) * 0.31 + y * 0.4)) / 3;
  const inside = (x, y, z) => {
    const d = max(hypot(x - X, z - Z), (abs(x - X) + abs(z - Z)) / 1.36), b = soft(x, y, z);
    return y > FLOOR ? d < 9.3 + b * 1.3 + max(0, y - 34) * 0.14 : d < 9.2 * ((y - LOW) / (FLOOR - LOW)) ** 0.62 + b * 1.4;
  };
  for (let y = LOW; y <= 46; y += 1) for (let x = X - 14; x <= X + 14; x += 1) for (let z = Z - 14; z <= Z + 14; z += 1) if (inside(x, y, z)) own.add(`${x},${y},${z}`);
  let put = 0;
  for (const k of own) {
    const [x, y, z] = k.split(",").map(Number), d = max(abs(x - X), abs(z - Z), (abs(x - X) + abs(z - Z)) / 1.4);
    if (map.name(x, y, z) || (d < 7 && y > 17) || (y >= 44 && z >= n && x >= X - 8 && x <= X + 6)) continue; // not into the shaft, the lift or the room
    const seen = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([a, b, c]) => { const t = [x + a, y + b, z + c]; return !own.has(t.join()) && !map.name(...t); });
    if (seen || d < 8) { map.set(x, y, z, rock(x, y, z)); put += 1; }
  }
  // A few vines down its sides.
  for (const k of own) {
    const [x, y, z] = k.split(",").map(Number);
    if (chance(x, y, z, 31) > 0.02 || y < 12) continue;
    for (const [a, c, side] of [[1, 0, "west"], [-1, 0, "east"], [0, 1, "north"], [0, -1, "south"]]) {
      if (own.has(`${x + a},${y},${z + c}`) || map.name(x + a, y, z + c)) continue;
      for (let h = y; h > y - 2 - chance(x, 1, z, 32) * 6 && !map.name(x + a, h, z + c) && !own.has(`${x + a},${h},${z + c}`); h -= 1) map.set(x + a, h, z + c, `vine[${side}=true]`);
      break;
    }
  }
  map.deep(X, 46, n + 2);
  console.log(`  the dropper under the north: ${SHAFT.length} blocks moved, ${put} of rock`);
}

// A frame of obsidian in a wall with the purple film in it. film: both corners; side: where the wall goes on behind it.
export function gate(map, { film: [[a, b, z], [c, d]] }, side) {
  const back = side === "south" ? 1 : -1;
  map.fill([a - 1, b - 1, z], [c + 1, d + 1, z], (x, y) => (x < a || x > c || y < b || y > d ? (chance(x, y, z, 10) < 0.2 ? "crying_obsidian" : "obsidian") : "nether_portal[axis=x]"));
  map.fill([a - 1, b - 1, z + back], [c + 1, d + 1, z + back], "stone_bricks");
}
