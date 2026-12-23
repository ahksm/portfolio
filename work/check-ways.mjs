// Is there room to walk? From the spawn to the door of every house there has to be a way three blocks wide with steps
// of one block at most, and some way to every other place on the surface. The lifts have to be free.
// Usage: node work/check-ways.mjs [--map]
import { readFileSync } from "node:fs";
import { HOUSES, MINE, OWNER, SPAWN, WARPS } from "../src/places.js";

const { center: [cx, cy, cz], palette, blocks } = JSON.parse(readFileSync("assets/imported/world.json", "utf8"));
const SOFT = /carpet|grass$|rail$|torch|button|lever|bluet|dandelion|poppy|tulip|daisy|fern|snow$|pressure_plate|_door$|vine|lichen|mushroom$|lantern$|bubble|flower|rug|petals$|litter$|bush$/;
const mat = ({ name, props }) => /_trapdoor$/.test(name) && props?.half !== "top" && String(props?.open) !== "true"; // it lies before a door
const solid = new Map(blocks.filter(([, , , p]) => !SOFT.test(palette[p].name) && !mat(palette[p])).map(([x, y, z, p]) => [`${x - cx},${y - cy},${z - cz}`, palette[p].name]));
const full = (x, y, z) => solid.has(`${x},${y},${z}`);
// The height one stands at in a column, close to y.
const floor = (x, y, z) => { for (const h of [y, y + 1, y - 1]) if (full(x, h - 1, z) && !full(x, h, z) && !full(x, h + 1, z)) return h; return null; };
const wide = (x, y, z, r) => { for (let a = -r; a <= r; a += 1) for (let b = -r; b <= r; b += 1) { if (!a && !b) continue; const h = floor(x + a, y, z + b); if (h === null) return false; } return true; };

function walk(r, [x0, y0, z0]) {
  const seen = new Map([[`${x0},${y0},${z0}`, 0]]), queue = [[x0, y0, z0]];
  for (const [x, y, z] of queue) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const h = floor(x + a, y, z + b);
    if (h === null || h < 46 || h > 56 || seen.has(`${x + a},${h},${z + b}`) || (r && !wide(x + a, h, z + b, r))) continue;
    seen.set(`${x + a},${h},${z + b}`, 1); queue.push([x + a, h, z + b]);
  }
  return seen;
}
const start = [Math.round(SPAWN.feet[0] + 0.1), 53, 4];
const narrow = walk(0, start), broad = walk(1, start);
const near = (seen, [x, y, z], d) => { for (let a = -d; a <= d; a += 1) for (let b = -d; b <= d; b += 1) for (let h = -1; h <= 1; h += 1) if (seen.has(`${Math.round(x) + a},${Math.round(y + 0.5) + h},${Math.round(z) + b}`)) return true; return false; };
let bad = 0;
const goals = [...HOUSES.map((h) => [`door of ${h.project}`, h.door.feet, true]), ["owner", OWNER.feet, true], ["way out of the mine", MINE.exit.feet, true], ...WARPS.filter((w) => w.feet[1] > 47 && w.feet[1] < 56).map((w) => [`warp ${w.id}`, w.feet, false])];
for (const [name, at, must] of goals) {
  const w = near(broad, at, 2), n = near(narrow, at, 1);
  if (!n || (must && !w)) { bad += 1; console.log(`${name} at ${at}: ${n ? "only a way of one block" : "no way at all"}`); }
}
// A lift of bubbles has to run from its soul sand or magma to the top without a block in between.
for (const [x, y, z, p] of blocks) {
  if (!/^bubble_column/.test(palette[p].name)) continue;
  const at = [x - cx, y - cy, z - cz], above = solid.get(`${at[0]},${at[1] + 1},${at[2]}`), below = solid.get(`${at[0]},${at[1] - 1},${at[2]}`);
  for (const block of [above, below]) if (block && !/^(water|soul_sand|magma_block)$/.test(block)) { bad += 1; console.log(`the lift at ${at}: ${block} in its way`); }
}
console.log(`${goals.length} places, ${bad} that are hard to reach`);
if (process.argv.includes("--map")) for (let z = -54; z <= 36; z += 1) { let s = `${z}`.padStart(4) + " "; for (let x = -24; x <= 32; x += 1) { const has = (seen) => [47, 48, 49, 50, 51, 52, 53, 54, 55].some((h) => seen.has(`${x},${h},${z}`)); s += x === start[0] && z === 4 ? "S" : has(broad) ? "=" : has(narrow) ? "." : " "; } console.log(s); }
process.exitCode = bad ? 1 : 0;
