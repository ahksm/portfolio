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
  console.log(`  ceiling closed at ${gaps.length} places`);
}
