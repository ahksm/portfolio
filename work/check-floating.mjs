// What hangs in the air: groups of blocks above the ground of the island that touch nothing else.
//   node work/check-floating.mjs [largest group to report, 60]
import { readFileSync } from "node:fs";

const world = JSON.parse(readFileSync(new URL("../assets/imported/world.json", import.meta.url))), [cx, cy, cz] = world.center, most = Number(process.argv[2] ?? 60);
const cells = new Map(world.blocks.map(([x, y, z, i]) => [`${x - cx},${y - cy},${z - cz}`, world.palette[i].name]));
for (const [x, y, z, i] of world.festive) if (i >= 0) cells.set(`${x - cx},${y - cy},${z - cz}`, world.palette[i].name); // strings and bulbs hold on to each other
const AIR = /^(light|water|lava|bubble_column.*)$/;
const seen = new Set(), groups = [];
for (const [start, name] of cells) {
  if (seen.has(start) || AIR.test(name)) continue;
  const queue = [start], group = [];
  seen.add(start);
  while (queue.length) {
    const k = queue.pop(), [x, y, z] = k.split(",").map(Number);
    group.push([x, y, z, cells.get(k)]);
    for (let a = -1; a <= 1; a += 1) for (let b = -1; b <= 1; b += 1) for (let c = -1; c <= 1; c += 1) {
      if (Math.abs(a) + Math.abs(b) + Math.abs(c) > 2) continue; // faces and edges
      const n = `${x + a},${y + b},${z + c}`;
      if (!seen.has(n) && cells.has(n) && !AIR.test(cells.get(n))) { seen.add(n); queue.push(n); }
    }
  }
  groups.push(group);
}
groups.sort((a, b) => b.length - a.length);
let bad = 0;
for (const group of groups) {
  if (group.length > most) continue;
  const names = {}, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const [x, y, z, n] of group) { names[n] = (names[n] ?? 0) + 1; [x, y, z].forEach((v, i) => { lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); }); }
  if (lo[1] < 40) continue;
  bad += 1;
  console.log(`${group.length} at ${lo}${group.length > 1 ? ` .. ${hi}` : ""}: ${Object.entries(names).map(([n, c]) => `${c} ${n}`).join(", ")}`);
}
console.log(`${groups.length} groups, the largest ${groups.slice(0, 6).map((g) => g.length).join(", ")}; ${bad} small ones above the ground`);

// Vines and lichen: each leaf lies on a face of a block (a vine may also hang from the vine above it), and none is drawn that
// its state does not name.
const SIDES = { up: [0, 1, 0], down: [0, -1, 0], north: [0, 0, -1], south: [0, 0, 1], west: [-1, 0, 0], east: [1, 0, 0] };
const LEAF = { "0,0": "north", "0,90": "east", "0,180": "south", "0,270": "west", "270,0": "up", "90,0": "down" };
const BARE = /_slab$|_stairs$|fence|_wall$|_pane$|_door$|trapdoor|carpet|torch|banner|_bars$|ladder|lantern$|^light$|water|lava|sign$|button$|rail$|roots$|dripleaf|pointed_dripstone|azalea|chain$|candle|blossom$|cobweb|^snow$|vine|lichen|short_grass|tall_grass|fern$/;
const at = new Map(world.blocks.map(([x, y, z, i]) => [`${x},${y},${z}`, world.palette[i]]));
let loose = 0, leaves = 0;
for (const [x, y, z, i] of world.blocks) {
  const { name, props, parts } = world.palette[i];
  if (!/^(vine|glow_lichen|sculk_vein|resin_clump)$/.test(name)) continue;
  for (const side of new Set((parts ?? []).map((part) => LEAF[`${part.x ?? 0},${part.y ?? 0}`]))) {
    const [a, b, c] = SIDES[side], on = at.get(`${x + a},${y + b},${z + c}`), above = at.get(`${x},${y + 1},${z}`);
    leaves += 1;
    if (props?.[side] === "true" && ((on && !BARE.test(on.name)) || (side !== "up" && above?.name === name && above.props?.[side] === "true"))) continue;
    if ((loose += 1) <= 10) console.log(`${name} at ${x - cx},${y - cy},${z - cz}: a leaf to the ${side}, where there is ${on?.name ?? "air"}`);
  }
}
console.log(`${leaves} leaves of vines and lichen, ${loose} that hang on nothing`);
if (loose) process.exitCode = 1;
