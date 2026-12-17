// The way into the mine on foot. The gatehouse beside the ice has always been the old way down; only its tunnel ended
// behind the hall of skills. It is a tunnel with timbers now, a stair at its end, a chamber with the ores that have always
// been there and a window to the great cave, and a gateway to the station. The gate itself: mineEntrance in 60-island.mjs.
import { chance } from "../map-lib.mjs";
import { AROUND, key } from "../cave.mjs";

const { abs, floor, max, sin } = Math;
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
  box([21, 21], [FLOOR + 1, FLOOR + 3], [-4, -2], dig); // the gateway to the station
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
      if (open.has(key(...t)) || (n && !NATURAL.test(n) && !PLANT.test(n)) || (!n && ((way(t[0], t[2]) && b >= 0) || (t[2] < WINDOW.z && t[1] < 40) || (t[0] < 21 && b >= 0)))) continue;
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

  // ---- Timber ----
  // Post and beam stand in the rock, so the way stays three wide; the lanterns hang in the middle, above every head.
  const set = (floorAt, at, a, b, axis, light) => { // a, b: the two posts; at: the other coordinate
    const put = (u, y, state) => (axis === "z" ? map.set(at, y, u, state) : map.set(u, y, at, state));
    for (const u of [a, b]) for (let h = 1; h <= 3; h += 1) put(u, floorAt + h, "dark_oak_log");
    for (let u = a; u <= b; u += 1) put(u, floorAt + 4, `dark_oak_log[axis=${axis}]`);
    if (light) put(light, floorAt + 3, "lantern[hanging=true]");
  };
  set(48, 26, -17, -13, "z", -15); set(47, 29, -17, -13, "z", -15);
  set(46, -13, 30, 33, "x"); set(42, -9, 30, 33, "x");
  for (const [x, y, z] of [[33, 47, -11], [30, 43, -8]]) { map.set(x, y, z, "lantern"); map.set(x, y - 1, z, "chiseled_stone_bricks"); }
  for (let z = -4; z <= -2; z += 1) map.set(21, FLOOR + 4, z, "dark_oak_log[axis=z]");
  for (const z of [-5, -1]) { map.fill([21, FLOOR + 1, z], [21, FLOOR + 3, z], "dark_oak_log"); map.set(21, FLOOR + 4, z, "dark_oak_log[axis=z]"); }

  // The rails run on beside the steps, to a buffer before the fall of rock.
  for (let x = 25; x <= 32; x += 1) map.set(x, LEVEL(x) + 1, LANE[0], `rail[shape=${STEPS.includes(x) ? "ascending_west" : "east_west"}]`);
  map.set(33, 47, -16, "barrel[facing=up]"); map.set(33, 47, -15, "barrel[facing=west]"); map.set(33, 48, -16, "lantern"); map.set(33, 47, -14, "cobblestone");

  // ---- The landing and the parapet of the second flight ----
  map.set(LANDING.x[1], LANDING.y + 1, LANDING.z[1], "barrel[facing=up]"); map.set(LANDING.x[1], LANDING.y + 2, LANDING.z[1], "lantern");
  map.set(30, LANDING.y, -6, "stripped_dark_oak_log[axis=x]"); map.set(30, LANDING.y + 1, -6, "dark_oak_fence");
  for (let h = FLOOR + 1; h < LANDING.y; h += 1) map.set(30, h, -6, "cobblestone");
  for (let i = 1; i < SECOND.n; i += 1) {
    const x = SECOND.from[0] - i, y = SECOND.from[1] - i;
    for (let h = FLOOR + 1; h <= y; h += 1) map.set(x, h, -6, chance(x, h, 6) < 0.3 ? "mossy_cobblestone" : "cobblestone");
    map.set(x, y + 1, -6, "dark_oak_fence");
  }
  // Behind the flight the back of the hall of skills would show.
  for (let x = 24; x <= 30; x += 1) for (let z = x < 26 ? -2 : -3; z <= -2; z += 1) for (let y = FLOOR + 1; y <= 43; y += 1) if (!map.name(x, y, z) || /_slab$|carpet|torch|vine/.test(map.name(x, y, z))) map.set(x, y, z, rock(x, y, z, false));

  // ---- The chamber: a pool under the window, light of berries, a little ore ----
  for (const [x, z] of [[26, -7], [27, -7], [28, -7], [26, -8], [27, -8], [28, -8], [29, -8], [27, -9], [28, -9]]) { map.set(x, FLOOR, z, "water"); map.set(x, FLOOR - 1, z, "clay"); }
  for (const [x, z] of [[25, -7], [25, -8], [26, -9], [29, -9], [29, -7], [30, -8], [26, -6], [27, -10], [28, -10], [30, -7], [25, -6]]) { if (!/cobble/.test(map.name(x, FLOOR + 1, z) ?? "")) map.set(x, FLOOR, z, "clay"); }
  const leaf = (x, z, tall, facing) => { for (let h = 0; h < tall; h += 1) map.set(x, FLOOR + 1 + h, z, `big_dripleaf_stem[facing=${facing}]`); map.set(x, FLOOR + 1 + tall, z, `big_dripleaf[facing=${facing},tilt=none]`); };
  leaf(29, -9, 1, "south"); leaf(30, -8, 2, "west");
  map.set(25, FLOOR + 1, -8, "small_dripleaf[facing=south,half=lower]"); map.set(25, FLOOR + 2, -8, "small_dripleaf[facing=south,half=upper]");
  for (const [x, z, n] of [[26, -8, 3], [27, -8, 2], [25, -7, 2], [23, -5, 1], [28, -7, 2]]) {
    let y = FLOOR + 3; while (y < 46 && !map.name(x, y, z)) y += 1;
    for (let h = 1; h <= n && y - h > FLOOR + 2; h += 1) map.set(x, y - h, z, `${h === n || y - h - 1 <= FLOOR + 2 ? "cave_vines" : "cave_vines_plant"}[berries=${h % 2 === n % 2}]`);
  }
  for (const [x, y, z, ore] of [[24, 36, -8, "copper_ore"], [23, 36, -7, "copper_ore"], [24, 37, -8, "copper_ore"], [26, 37, -3, "iron_ore"], [25, 37, -2, "iron_ore"], [25, 36, -2, "iron_ore"], [31, 47, -17, "coal_ore"], [32, 47, -17, "coal_ore"], [32, 48, -17, "coal_ore"], [33, 43, -9, "iron_ore"]]) if (map.name(x, y, z) && NATURAL.test(map.name(x, y, z))) map.set(x, y, z, ore);
  map.set(22, FLOOR + 1, -6, "azalea"); map.set(24, FLOOR + 1, -6, "flowering_azalea");
  // A rail along the edge where the path to the station looks down into the cave.
  for (let x = 16; x <= 20; x += 1) if (!map.name(x, FLOOR, -5) && map.name(x, FLOOR, -4)) map.set(x, FLOOR + 1, -4, "dark_oak_fence");
  for (const x of [16, 20]) if (/_fence$/.test(map.name(x, FLOOR + 1, -4) ?? "")) map.set(x, FLOOR + 2, -4, "lantern");
  // Two torches of the old cave lost the rock they hung on when the dome was cut.
  for (const [x, y, z] of [[14, 39, -1], [18, 39, -5]]) if (map.name(x, y, z) === "wall_torch") map.set(x, y, z, null);
}
