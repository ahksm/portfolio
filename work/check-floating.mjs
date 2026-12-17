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
