// The crust under the plaza was one block thick and full of gaps into the cavities of the hills. The gaps get a
// ceiling; the real ways in and out stay open. Under all of it the cave gets a vault of its own.
import { AROUND, domeAt, key, rideCells, vaultOver } from "../cave.mjs";
import { old } from "../north.mjs";
import { DROPPER } from "../../src/places.js";

const THIN = /fence|_gate$|_wall$|_door$|trapdoor|torch|_pane$|bars$|^potted|flower_pot|carpet|lantern$|rail$|button|lever|candle|chain|rod$|head$|lichen|ladder|vine|cobweb|leaves$|grass$|tulip|poppy|dandelion|bluet|daisy|mushroom|fern|bush|allium|orchid|cornflower|water|^snow$|^bulb|icicle|sign/;
const OPEN = [[-12, 8, -4, 16], [2, 11, 5, 14], [-3, 37, 1, 41], [5, 21, 11, 26], [27, -18, 43, -7], [20, -4, 34, 15]]; // [x0, z0, x1, z1]
const ROCK = ["stone", "andesite", "stone", "cobblestone", "tuff"];

export default function ceiling(map) {
  const free = (x, y, z) => { const n = map.name(x, y, z); return !n || (THIN.test(n) && n !== "sea_lantern"); };
  const seen = new Set(["0,10,-10"]), queue = [[0, 10, -10]], gaps = [];
  while (queue.length) {
    const [x, y, z] = queue.pop();
    if (Math.abs(x) > 51 || Math.abs(z) > 51) throw new Error(`the mine is open to the outside near ${x}, ${y}, ${z}`);
    if (y === 48 && free(x, 49, z) && !OPEN.some(([a, b, c, d]) => x >= a && x <= c && z >= b && z <= d)) gaps.push([x, y, z]);
    for (const [a, b, c] of [[x + 1, y, z], [x - 1, y, z], [x, y + 1, z], [x, y - 1, z], [x, y, z + 1], [x, y, z - 1]]) {
      const key = `${a},${b},${c}`;
      if (b > 48 || b < 0 || seen.has(key) || !free(a, b, c)) continue;
      seen.add(key); queue.push([a, b, c]);
    }
  }
  for (const [x, y, z] of gaps) map.set(x, y, z, ROCK[Math.abs(x * 7 + z * 13 + (x * z) % 5) % ROCK.length]);
  hollows(map, free);
  console.log(`  ceiling closed at ${gaps.length} places`);
  vault(map);
}

// From below one saw the undersides of the houses and of the plaza, flat and of twenty kinds of stone. One skin of rock
// hides them now: it springs from the walls, rises to the middle and comes down again around what hangs in the cave.
// What is above it is dark and closed on all sides.
function vault(map) {
  // The old rock over the station hung down to the roof of the platform, with the lamps of the old cave in it.
  const ROCKS = /^(stone|andesite|granite|diorite|tuff|cobblestone|clay|dirt|gravel|.*terracotta|polished_(andesite|diorite)|(cracked_)?stone_bricks|.*_ore)$/, LAMPS = /_(log|wood|planks|fence|trapdoor|slab|stairs)$|^(glowstone|lantern|chain|light)$/;
  for (let x = 9; x <= 20; x += 1) for (let z = -8; z <= 9; z += 1) for (let y = 35, top = domeAt(x, z) ?? 0; y <= 46; y += 1) {
    const name = map.name(x, y, z) ?? "";
    if ((y <= top && ROCKS.test(name) && !(y < 38 && z > 3)) || (LAMPS.test(name) && y > (x > 12 ? 38 : 41))) map.set(x, y, z, null);
  }
  // The shaft of the dropper, its room and the stairs to it are no cave: the skin goes around them, not through the doorway between them.
  const ROOMS = [DROPPER.shaft, [[-3, 45, 10], [5, 48, 10]], [[-7, 45, 11], [4, 48, 14]], [[-6, 45, 14], [-4, 50, 17]]];
  const inRoom = ([x, y, z]) => ROOMS.some(([a, b]) => x >= a[0] && x <= b[0] && y >= a[1] && y <= b[1] && z >= a[2] && z <= b[2]);
  const { MINE } = old, seen = new Set(["0,10,-10"]), queue = [[0, 10, -10]];
  const soft = (name) => !name || (THIN.test(name) && !/^(water|sea_lantern)$/.test(name));
  for (const [x, y, z] of queue) for (const [a, b, c] of AROUND) {
    const t = [x + a, y + b, z + c], k = key(...t);
    if (t[1] > 47 || t[1] < 5 || seen.has(k) || !soft(map.name(...t))) continue;
    if (Math.abs(t[0]) > 53 || Math.abs(t[2]) > 53) throw new Error(`the mine is open to the outside near ${k}`);
    seen.add(k); queue.push(t);
  }
  const top = vaultOver(seen), ride = rideCells(), [[hx, , hz], [gx, , gz]] = MINE.hole;
  const open = ([x, y, z]) => y <= top(x, z) || inRoom([x, y, z]) || ride.has(key(x, y, z)) || (x >= hx && x <= gx && z >= hz && z <= gz);
  let put = 0;
  for (const t of queue) {
    if (open(t) || map.name(...t)) continue;
    if (AROUND.some(([a, b, c]) => { const n = [t[0] + a, t[1] + b, t[2] + c]; return seen.has(key(...n)) && open(n); })) { map.set(...t, "stone"); put += 1; }
  }
  console.log(`  ${put} blocks of vault`);
}

// Between the paving and the hills lay low dark spaces one could wander into and find nothing there. They are solid rock now,
// except for the first steps from the daylight and around anything that somebody put there.
const HOLLOWS = [[-20, 50, 20], [16, 50, 38], [33, 50, 16]];
const FURNITURE = /ladder|lantern|torch|glowstone|froglight|carpet|chest|barrel|rail|_door|bulb|bed_|candle|prismarine|glass|water/;

const ROOMS = [[-14, 49, 18, -8, 53, 24], [9, 51, 16, 15, 58, 24], [24, 54, 1, 43, 60, 19]]; // the shop, the tea room, the coffee house: their dark corners are no hollows

function hollows(map, free) {
  const inside = (x, y, z) => x > -30 && x < 47 && z > 13 && z < 49 && y > 47 && y < 56;
  const room = (x, y, z) => ROOMS.some(([a, b, c, d, e, f]) => x >= a && x <= d && y >= b && y <= e && z >= c && z <= f);
  const near = (x, y, z) => [[x + 1, y, z], [x - 1, y, z], [x, y + 1, z], [x, y - 1, z], [x, y, z + 1], [x, y, z - 1]];
  // How many steps it is from here to a place under the open sky or beside a lamp, a ladder, a carpet.
  const steps = new Map(), queue = [];
  for (let x = -30; x <= 47; x += 1) for (let z = 13; z <= 49; z += 1) {
    let sky = true;
    for (let y = 103; y > 46; y -= 1) {
      const name = map.name(x, y, z);
      if (name && !free(x, y, z)) sky = false;
      if (inside(x, y, z) && ((sky && free(x, y, z)) || (name && FURNITURE.test(name)))) { steps.set(`${x},${y},${z}`, 0); queue.push([x, y, z]); }
    }
  }
  for (const [x, y, z] of queue) {
    const d = steps.get(`${x},${y},${z}`);
    if (d >= 4) continue;
    for (const [a, b, c] of near(x, y, z)) { const key = `${a},${b},${c}`; if (inside(a, b, c) && free(a, b, c) && !steps.has(key)) { steps.set(key, d + 1); queue.push([a, b, c]); } }
  }
  const seen = new Set(), todo = HOLLOWS.slice();
  while (todo.length) {
    const [x, y, z] = todo.pop(), key = `${x},${y},${z}`;
    if (seen.has(key) || !inside(x, y, z) || !free(x, y, z) || steps.has(key)) continue;
    seen.add(key); todo.push(...near(x, y, z));
  }
  for (const key of seen) { const [x, y, z] = key.split(",").map(Number); if (!room(x, y, z)) map.set(x, y, z, ROCK[Math.abs(x * 7 + y * 3 + z * 13) % ROCK.length]); }
  console.log(`  ${seen.size} blocks of rock in empty hollows`);
}
