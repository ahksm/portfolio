// How much of the original island is still there? Compares the built map with assets/imported/world.base.json.
// Usage: node work/check-base.mjs [x0 y0 z0 x1 y1 z1] [--list]   one box, or the seven houses and the rest
import { readFileSync } from "node:fs";
const load = (file) => { const { center: [cx, cy, cz], palette, blocks } = JSON.parse(readFileSync(file, "utf8")); return new Map(blocks.map(([x, y, z, p]) => [`${x - cx},${y - cy},${z - cz}`, palette[p].name])); };
const was = load("assets/imported/world.base.json"), is = load("assets/imported/world.json");
// The house of Anilay was moved as it stands (work/north.mjs): it is compared with what it was before.
const { BY, inNorth } = await import("./north.mjs");
for (const [key, name] of [...was]) { const [x, y, z] = key.split(",").map(Number); if (x >= -13 && x <= 7 && y >= 51 && z <= -19 && z >= -35 && inNorth(x, y, z)) was.set(`${x},${y + 1000},${z - BY}`, name); }
for (const [key, name] of [...is]) { const [x, y, z] = key.split(",").map(Number); if (x >= -13 && x <= 7 && y >= 50 && y < 200 && z <= -35 && z >= -51) is.set(`${x},${y + 1000},${z}`, name); }
const numbers = process.argv.slice(2).filter((a) => /^-?\d+$/.test(a)).map(Number);
const BOXES = numbers.length === 6 ? { box: numbers } : {
  anilay: [-13, 1050, -51, 7, 1075, -35], sorevis: [-42, 48, -13, -16, 75, 10], montix: [-34, 48, -36, -8, 75, -14], ayalito: [16, 48, 2, 46, 75, 24], ironlab: [20, 44, -14, 44, 75, 1],
  kartext: [-28, 44, 16, -6, 75, 34], yours: [6, 44, 15, 22, 56, 26], tower: [-12, 48, 20, 18, 102, 46], everything: [-60, 48, -60, 60, 110, 60]
};
for (const [name, [x0, y0, z0, x1, y1, z1]] of Object.entries(BOXES)) {
  let kept = 0, gone = 0, changed = 0, added = 0; const what = new Map();
  const inside = (key) => { const [x, y, z] = key.split(",").map(Number); return x >= x0 && x <= x1 && y >= y0 && y <= y1 && z >= z0 && z <= z1; };
  for (const [key, block] of was) { if (!inside(key)) continue; const now = is.get(key); if (now === block) { kept += 1; continue; } if (now) changed += 1; else gone += 1; const k = `${block} -> ${now ?? "air"}`; what.set(k, (what.get(k) ?? 0) + 1); }
  for (const key of is.keys()) if (!was.has(key) && inside(key)) added += 1;
  console.log(`${name.padEnd(11)} kept ${(100 * kept / (kept + gone + changed)).toFixed(1)} %, changed ${changed}, removed ${gone}, added ${added}`);
  if (process.argv.includes("--list")) for (const [k, n] of [...what].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`   ${n} ${k}`);
}
// The same for the whole island with the northern quarter compared at its new place: there a block that was only moved is kept.
if (numbers.length !== 6) {
  const first = load("assets/imported/world.base.json"), last = load("assets/imported/world.json");
  let kept = 0, all = 0; const lost = new Map();
  for (const [key, name] of first) {
    const [x, y, z] = key.split(",").map(Number);
    if (y < 48) continue;
    const at = inNorth(x, y, z) ? `${x},${y},${z - BY}` : key;
    all += 1;
    if (last.get(at) === name) kept += 1; else if (process.argv.includes("--lost")) { const k = `${Math.floor(Number(at.split(",")[0]) / 8) * 8},${Math.floor(y / 6) * 6},${Math.floor(Number(at.split(",")[2]) / 8) * 8}`; lost.set(k, (lost.get(k) ?? 0) + 1); }
  }
  console.log(`everything, the moved quarter at its new place: kept ${((100 * kept) / all).toFixed(1)} %, lost ${all - kept} of ${all}`);
  for (const [k, n] of [...lost].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`   ${n} around ${k}`);
}
