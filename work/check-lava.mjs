// Can a visitor walk into lava or fire without meaning to? Lava burns and takes hearts (src/features/health.js), so from
// every place one can walk to no lava and no fire may be one step away (the rules are in work/hot.mjs). Magma underfoot
// is listed as well (it hurts unless one sneaks), but only lava and fire fail the check.
// Usage: node work/check-lava.mjs
import { readFileSync } from "node:fs";
import { SPAWN, WARPS } from "../src/places.js";
import { danger } from "./hot.mjs";

const { center: [cx, cy, cz], palette, blocks, festive = [] } = JSON.parse(readFileSync(new URL("../assets/imported/world.json", import.meta.url), "utf8"));
const cells = new Map(), key = (x, y, z) => `${x},${y},${z}`;
for (const list of [blocks, festive]) for (const [x, y, z, p] of list) if (p < 0) cells.delete(key(x - cx, y - cy, z - cz)); else cells.set(key(x - cx, y - cy, z - cz), palette[p].name);
const name = (x, y, z) => cells.get(key(x, y, z)) ?? "";
const starts = [SPAWN.feet, ...WARPS.map((w) => w.feet)].map(([x, y, z]) => [Math.round(x), Math.round(y), Math.round(z)]);
const { into, stands, magma } = danger(name, starts);
for (const [at, from] of into) console.log(`${name(...at.split(",").map(Number))} at ${at}: one step from ${from}`);
for (const [at, from] of magma) console.log(`(magma underfoot at ${at}, standing at ${from}${/^(water|bubble)/.test(name(...from.split(",").map(Number))) ? ", under water: it does not hurt there" : ""})`);
console.log(`${stands.size} places to stand, ${into.size} hot blocks one walks into, ${magma.size} of magma underfoot`);
process.exitCode = into.size ? 1 : 0;
