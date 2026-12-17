// Fills the cavities nobody is meant to get into (work/find-voids.mjs finds them) with what their walls are made of.
// The last step but the ladders: only what is still empty by now gets filled.
import { readFileSync } from "node:fs";
const SOLID = /(stone|bricks?|planks|andesite|diorite|granite|tuff|deepslate|dirt|terracotta|concrete|_log|_wood|moss_block|calcite|basalt|mud|blackstone|quartz_block)$/;
export default function closed(map) {
  const rows = JSON.parse(readFileSync(new URL("closed.json", import.meta.url), "utf8")), open = new Set(), STEP = [[0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]];
  for (const [x0, x1, y, z] of rows) for (let x = x0; x <= x1; x += 1) if (!map.name(x, y, z)) open.add(`${x},${y},${z}`);
  // From the walls inwards, so that every block takes after the wall it stands at.
  let edge = [];
  for (const key of open) { const [x, y, z] = key.split(",").map(Number); const wall = STEP.map(([a, b, c]) => map.name(x + a, y + b, z + c)).find((name) => name && SOLID.test(name)); if (wall) edge.push([key, wall]); }
  let put = 0;
  while (edge.length) {
    const next = [];
    for (const [key, wall] of edge) {
      if (!open.delete(key)) continue;
      const [x, y, z] = key.split(",").map(Number);
      map.set(x, y, z, wall === "grass_block" ? "dirt" : wall); put += 1;
      for (const [a, b, c] of STEP) { const k = `${x + a},${y + b},${z + c}`; if (open.has(k)) next.push([k, wall]); }
    }
    edge = next;
  }
  // Ladders out of the places one can only jump down to.
  const ladders = JSON.parse(readFileSync(new URL("ladders.json", import.meta.url), "utf8")), BEHIND = { west: [1, 0], east: [-1, 0], north: [0, 1], south: [0, -1] };
  for (const [x, , y1, z] of ladders) for (const y of [y1 + 1, y1 + 2]) if (/_leaves$/.test(map.name(x, y, z) ?? "")) map.set(x, y, z, null);
  for (const [x, y0, y1, z, facing] of ladders) for (let y = y0; y <= y1; y += 1) if (map.name(x + BEHIND[facing][0], y, z + BEHIND[facing][1])) map.set(x, y, z, `ladder[facing=${facing}]`);
  console.log(`  ${ladders.length} ladders, ${put} blocks in cavities, ${open.size} left open`);
}
