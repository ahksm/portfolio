// The way into the mine on foot. The gatehouse beside the ice has always been the old way down; only its tunnel ended
// behind the hall of skills. It is a tunnel with timbers now, a stair at its end, a chamber with the ores that have always
// been there and a window to the great cave, and a gateway to the station. The gate itself: mineEntrance in 60-island.mjs.
import { chance } from "../map-lib.mjs";
import { AROUND, key } from "../cave.mjs";
import { MINE } from "../../src/places.js";

const { abs, floor, max, min, sin } = Math;
const NATURAL = /^(stone|andesite|granite|diorite|tuff|calcite|deepslate|cobblestone|mossy_cobblestone|cobblestone_slab|mossy_cobblestone_slab|dirt|coarse_dirt|grass_block|clay|gravel|moss_block|dripstone_block|.*terracotta|polished_andesite|polished_diorite|cracked_stone_bricks|stone_bricks|.*_ore)$/;
const PLANT = /^(short_grass|tall_grass|moss_carpet|azalea|flowering_azalea|vine|cave_vines.*|glow_lichen|hanging_roots|spore_blossom|pointed_dripstone|fern|light|.*dripleaf.*|wall_torch)$/;

// ---- The way: [x, height of the block one walks on] of the tunnel, then the two flights ----
const LANE = [-16, -14]; // the tunnel between its walls, in z; rails on the first row, steps on the others
const LEVEL = (x) => (x <= 24 ? 49 : x <= 27 ? 48 : x <= 29 ? 47 : 46); // what the floor is at a place of the tunnel
const STEPS = [25, 28, 30]; // where it goes down
const FIRST = { x: [31, 32], from: [-13, 46], n: 7 }; // to the south, one down with every block
const LANDING = { x: [31, 33], z: [-6, -4], y: 39 };
const SECOND = { z: [-5, -4], from: [30, 39], n: 5 }; // to the west
const ROOM = { x: [22, 30], z: [-8, -2] }, FLOOR = 34;
const WINDOW = { x: [27, 29], z: -10 };

export default function entrance(map) {
  const open = new Set(), dig = (x, y, z) => open.add(key(x, y, z));
  const box = ([x0, x1], [y0, y1], [z0, z1], fn) => { for (let x = x0; x <= x1; x += 1) for (let y = y0; y <= y1; y += 1) for (let z = z0; z <= z1; z += 1) fn(x, y, z); };

  // ---- What is cut out of the rock ----
  for (let x = 25; x <= 33; x += 1) box([x, x], [LEVEL(x) + 1, LEVEL(x) + 4], LANE, dig);
  for (let i = 0; i < FIRST.n; i += 1) { const z = FIRST.from[0] + i, y = FIRST.from[1] - i; box(FIRST.x, [y + 1, y + 4], [z, z], dig); }
  box(LANDING.x, [LANDING.y + 1, LANDING.y + 4], LANDING.z, dig);
  for (let i = 0; i < SECOND.n; i += 1) { const x = SECOND.from[0] - i, y = SECOND.from[1] - i; box([x, x], [y + 1, y + 4], SECOND.z, dig); }
  const ceiling = (x, z) => floor(max(37.6, 38.4 + max(0, x - 24) * 0.62) - (abs(z + 5) > 2 ? 1 : 0) + (sin(x * 0.9) + sin(z * 1.1 + 1)) * 0.3);
  for (let x = ROOM.x[0]; x <= ROOM.x[1]; x += 1) for (let z = ROOM.z[0] + (x < 25 ? 2 : 0); z <= ROOM.z[1]; z += 1) box([x, x], [FLOOR + 1, ceiling(x, z)], [z, z], dig);
  box(WINDOW.x, [FLOOR + 1, FLOOR + 3], [WINDOW.z, ROOM.z[0] - 1], dig); // the window
  box([21, 21], [FLOOR + 1, FLOOR + 3], [-4, -2], dig); dig(21, FLOOR + 4, -3); // the gateway to the station
  box([16, 20], [FLOOR + 1, FLOOR + 4], [-4, -1], dig);

  // ---- The skin ----
  // Soft patches: stone and andesite at the top, moss and deepslate where the warm air of the cave comes up.
  const soft = (x, y, z, s) => sin(x * 0.45 + s) + sin(z * 0.5 - s) + sin((x + z) * 0.28 + y * 0.35 + s);
  const rock = (x, y, z, up) => {
    const warm = (47 - y) / 12 + (x < 24 ? 0.5 : 0); // 0 at the gate, 1 at the bottom
    if (soft(x, y, z, 0.7) + warm * 2.2 > (up ? 1 : 2.1)) return "moss_block";
    return soft(x, y, z, 3.1) > 0.9 ? "andesite" : soft(x, y, z, 5) > 1.1 ? "tuff" : "stone";
  };
  const way = (x, z) => (x <= 24 && z < -10) || (x >= 25 && x <= 34 && z <= -13 && z >= -18); // the old tunnel is wider than the way
  for (const k of open) {
    const [x, y, z] = k.split(",").map(Number), n = map.name(x, y, z);
    if (n && (NATURAL.test(n) || PLANT.test(n) || /_(slab|stairs|log|wood|fence|planks)$/.test(n))) map.set(x, y, z, null);
  }
  for (const k of open) {
    const [x, y, z] = k.split(",").map(Number);
    for (const [a, b, c] of AROUND) {
      const t = [x + a, y + b, z + c], n = map.name(...t);
      if (open.has(key(...t)) || (n && !NATURAL.test(n) && !PLANT.test(n)) || (!n && ((way(t[0], t[2]) && b >= 0) || t[2] < WINDOW.z || (t[0] < 21 && b >= 0)))) continue;
      map.set(...t, rock(...t, b < 0));
    }
  }
  // The walls of the old tunnel were a mixture of six stones.
  box([25, 35], [45, 54], [-19, -11], (x, y, z) => {
    const n = map.name(x, y, z);
    if (n && /^(cyan_terracotta|white_terracotta|polished_andesite|cracked_stone_bricks|stone_bricks|cobblestone|diorite|polished_diorite)$/.test(n) && AROUND.some(([a, b, c]) => !map.name(x + a, y + b, z + c))) map.set(x, y, z, rock(x, y, z, false));
  });
  // Behind the stair the tunnel used to wind on: its end is blocked by a fall of rock.
  box([34, 36], [44, 54], [-19, -9], (x, y, z) => { const n = map.name(x, y, z); if (!n || PLANT.test(n) || /_slab$/.test(n)) map.set(x, y, z, x === 34 ? (chance(x, y, z, 5) < 0.3 ? "cobblestone" : "stone") : "stone"); });

  // ---- Floors and steps ----
  box([25, 33], [0, 0], LANE, (x, _, z) => map.set(x, LEVEL(x), z, soft(x, 0, z, 2) > 0.6 ? "cobblestone" : soft(x, 0, z, 4) > 1 ? "gravel" : "stone"));
  for (const x of STEPS) for (let z = LANE[0] + 1; z <= LANE[1]; z += 1) map.set(x, LEVEL(x) + 1, z, `${chance(x, 1, z) < 0.35 ? "cobblestone" : "stone_brick"}_stairs[facing=west]`);
  for (let i = 0; i < FIRST.n; i += 1) for (const x of FIRST.x) {
    const z = FIRST.from[0] + i, y = FIRST.from[1] - i;
    map.set(x, y, z, "dark_oak_stairs[facing=north]"); map.set(x, y - 1, z, "stone");
  }
  box(LANDING.x, [LANDING.y, LANDING.y], LANDING.z, (x, y, z) => map.set(x, y, z, x === LANDING.x[1] || z === LANDING.z[0] ? "stripped_dark_oak_log[axis=x]" : "spruce_planks"));
  box(LANDING.x, [FLOOR, LANDING.y - 1], LANDING.z, (x, y, z) => map.set(x, y, z, "cobblestone"));
  for (let i = 0; i < SECOND.n; i += 1) for (const z of SECOND.z) {
    const x = SECOND.from[0] - i, y = SECOND.from[1] - i;
    map.set(x, y, z, "dark_oak_stairs[facing=east]"); for (let h = y - 1; h > FLOOR; h -= 1) map.set(x, h, z, "cobblestone");
  }
}
void MINE; void min;
