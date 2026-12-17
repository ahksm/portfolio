// The crust under the plaza was one block thick and full of gaps into the cavities of the hills.
// From the mine one saw ragged black shapes up there. The gaps get a ceiling; the real ways in and out stay open.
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
