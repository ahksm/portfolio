// The paving of the island (work/map/89-ways.mjs), measured in the built map and not in the plan: what lies on the ways, how
// wide the narrowest place of each one is, where the kerb has a gap, how the snow lies beside it, and how far the next light is.
// Usage: node work/build-map.mjs && node work/check-paving.mjs [--all] (--all lists every place that is counted)
import { readFileSync } from "node:fs";
import { ANIMALS, CAMPFIRES, HOUSES, LUCKY, OWNER, PRESENTS } from "../src/places.js";
import { cells, GATES, isKerb, KERB, OPEN, PLAN, PLINTH, RAILED, SLAB, TERRACE } from "./map/89-ways.mjs";

const { center: [cx, cy, cz], palette, blocks } = JSON.parse(readFileSync("assets/imported/world.json", "utf8"));
const world = new Map(blocks.map(([x, y, z, p]) => [`${x - cx},${y - cy},${z - cz}`, palette[p]]));
const at = (x, y, z) => world.get(`${x},${y},${z}`), name = (x, y, z) => at(x, y, z)?.name;
const LIGHTS = /^(lantern|soul_lantern|campfire|glowstone|sea_lantern|shroomlight|jack_o_lantern|torch|wall_torch|redstone_lamp)$|^toro_|^guide_lamp|chochin|andon|lit_lamp|_lit/;
const LOOSE = /^(light|rail|pink_petals|snow|leaf_litter)$|_carpet$|^board_|wall_torch$|_wall_banner$/; // what may be on a way or over it
const within = (list, x, z) => list.some(([x0, x1, z0, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1);
const all = process.argv.includes("--all"), faults = [];
const slabs = cells(), slab = (x, z) => slabs.get(`${x},${z}`);
const count = (list) => { const n = new Map(); for (const what of list) n.set(what, (n.get(what) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1]).map(([what, k]) => `${what} ${k}`).join(", "); };

// ---- What lies on the ways, and what stands on them ----
const lying = [];
for (const { x, z, y, way } of slabs.values()) {
  const n = name(x, y, z) ?? "nothing"; lying.push(n.replace(/_long_[nswe]$/, " (half of a long one)"));
  if (!SLAB.test(n)) faults.push(`"${way}": ${n} at ${x}, ${y}, ${z} is no slab`);
  for (const h of [y + 1, y + 2]) if (name(x, h, z) && !LOOSE.test(name(x, h, z))) faults.push(`"${way}": ${name(x, h, z)} stands on it at ${x}, ${h}, ${z}`);
}
console.log(`${slabs.size} blocks of the ways: ${count(lying)}`);

// ---- One net: from the main street one can walk to every slab on slabs alone, no kerb across a mouth. Only a way that a gate, a
// bridge or a wooden floor of the plan (OPEN) parts from the rest is reached over that floor. ----
const reached = new Set(["1,-20"]);
for (const k of reached) { const [x, z] = k.split(",").map(Number), y = slab(x, z)?.y; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = slab(x + a, z + b); if (c && Math.abs(c.y - y) <= 1) reached.add(`${x + a},${z + b}`); } }
const cut = [...slabs].filter(([k]) => !reached.has(k));
console.log(`${reached.size} of them hang together`);
for (const way of new Set(cut.map(([, c]) => c.way))) faults.push(`"${way}": ${cut.filter(([, c]) => c.way === way).length} slabs do not join the main street, from ${cut.find(([, c]) => c.way === way)[0]}`);

// ---- The narrowest place: how many blocks in a row are free across the way, on slabs and on the floors they run into ----
const free = (x, y, z) => { for (const h of [y, y + 1, y - 1]) { const c = slab(x, z); if (c ? Math.abs(c.y - y) <= 1 : within(OPEN, x, z) && name(x, h, z) && !name(x, h + 1, z) && !name(x, h + 2, z)) return true; } return false; };
const run = ({ x, y, z }, a, b) => { let n = 1; for (const s of [1, -1]) for (let k = 1; k < 12 && free(x + a * k * s, y, z + b * k * s); k += 1) n += 1; return n; };
const narrow = new Map();
for (const c of slabs.values()) {
  const wide = Math.min(run(c, 1, 0), run(c, 0, 1)), was = narrow.get(c.way);
  if (!was || wide < was.wide) narrow.set(c.way, { wide, at: `${c.x}, ${c.z}`, size: (was?.size ?? 0) + 1 }); else was.size += 1;
}
console.log("the narrowest place of every way:");
for (const { name: way, narrow: one } of PLAN) { const n = narrow.get(way); if (!n) { console.log(`  ${way}: lies in other ways`); continue; } console.log(`  ${way}: ${n.wide} (at ${n.at}), ${n.size} blocks`); if (n.wide < 2 && !one) faults.push(`"${way}" is only ${n.wide} wide at ${n.at}`); }

// ---- The kerb: every block that touches the slabs is kerb, or the foot of something higher, or a floor the way runs into ----
const edge = new Map();
for (const { x, z, y, way, round } of slabs.values()) for (let a = -1; a <= 1; a += 1) for (let b = -1; b <= 1; b += 1) {
  const k = `${x + a},${z + b}`; if ((round && a && b) || slabs.has(k)) continue;
  const was = edge.get(k), straight = !(a && b); if (!was || (straight && !was.straight) || (straight === was.straight && y > was.y)) edge.set(k, { x: x + a, z: z + b, y, way, straight });
}
const kinds = { kerb: [], rail: [], curb: [], wall: [], floor: [], gate: [], water: [], gap: [] };
for (const e of edge.values()) {
  const { x, z, y, way } = e, n = name(x, y, z), over = name(x, y + 1, z);
  e.kind = over === KERB || over === "way_field" ? "curb" : within(OPEN, x, z) ? "floor" : isKerb(n) ? (within(RAILED, x, z) ? "rail" : "kerb") : GATES.some(([a, b]) => a === x && b === z) ? "gate" : /^bubble_column|^water/.test(n ?? "") ? "water" : over && !LOOSE.test(over) ? "wall" : "gap";
  if (e.kind === "kerb" && over && !LOOSE.test(over)) faults.push(`"${way}": ${over} stands on the kerb at ${x}, ${y + 1}, ${z}`);
  if (e.kind === "curb" && !within(PLINTH, x, z) && !within(TERRACE, x, z)) faults.push(`"${way}": a single dark block at the foot of a wall at ${x}, ${y + 1}, ${z}`);
  if (e.kind === "gap") faults.push(`"${way}": a gap of the kerb at ${x}, ${y}, ${z}: ${n ?? "nothing"} under ${over ?? "nothing"}`);
  kinds[e.kind].push(`${x},${z}`);
}
console.log(`${edge.size} blocks touch the slabs: ${Object.entries(kinds).map(([k, l]) => `${k} ${l.length}`).join(", ")}`);
if (all) for (const [k, l] of Object.entries(kinds)) if (k !== "kerb") console.log(`  ${k}: ${l.join(" ")}`);

// ---- The snow within two blocks behind the kerb ----
const beside = new Map();
for (const e of edge.values()) if (e.kind === "kerb") for (let a = -2; a <= 2; a += 1) for (let b = -2; b <= 2; b += 1) {
  const x = e.x + a, z = e.z + b, k = `${x},${z}`; if (slabs.has(k) || edge.has(k)) continue;
  const far = Math.max(Math.abs(a), Math.abs(b)), was = beside.get(k); if (!was || far < was.far || (far === was.far && e.y > was.y)) beside.set(k, { x, z, y: e.y, far, way: e.way });
}
const snow = { flat: [], "something stands on it": [], "a wall or a house": [], "a floor": [], higher: [], lower: [], "another layer": [], "bare ground": [] };
for (const { x, z, y } of beside.values()) {
  const n = name(x, y, z), over = at(x, y + 1, z), k = `${x},${z}`;
  const kind = over?.name === "snow" ? (n === "snow_block" && Number(over.props?.layers ?? 1) === 1 ? "flat" : "another layer")
    : over ? (n === "snow_block" ? "something stands on it" : /^(snow_block|grass_block|dirt|podzol|moss_block)$/.test(over.name) ? "higher" : "a wall or a house")
    : !n ? "lower" : /^(snow_block|grass_block|dirt|podzol|moss_block|stone|cobblestone|gravel)$/.test(n) ? "bare ground" : "a floor";
  snow[kind].push(k);
}
console.log(`${beside.size} blocks within two behind the kerb: ${Object.entries(snow).map(([k, l]) => `${k} ${l.length}`).join(", ")}`);
if (all) for (const k of ["higher", "lower", "another layer", "bare ground", "a floor"]) console.log(`  ${k}: ${snow[k].join(" ")}`);

// ---- By night: from every slab to the next light ----
const lights = blocks.filter(([, , , p]) => LIGHTS.test(palette[p].name)).map(([x, y, z]) => [x - cx, y - cy, z - cz]).filter(([, y]) => y > 46 && y < 60);
const dark = new Map(), WALK = 8;
for (const { x, y, z, way } of slabs.values()) { const d = Math.min(...lights.map(([a, b, c]) => Math.hypot(a - x, (b - y - 1) / 2, c - z))); const was = dark.get(way); if (!was || d > was.d) dark.set(way, { d, at: `${x}, ${z}` }); }
console.log(`the way to the next light, the farthest place of every way: ${[...dark].sort((a, b) => b[1].d - a[1].d).map(([way, { d, at: k }]) => `${way} ${d.toFixed(1)} (${k})`).slice(0, all ? 99 : 6).join("; ")}`);
for (const [way, { d, at: k }] of dark) if (d > WALK) faults.push(`"${way}" is dark at ${k}: ${d.toFixed(1)} blocks to the next light`);

// ---- Who and what the game itself puts there: nobody stands on a way, no box and no fire ----
const people = [...HOUSES.map(({ project, villager }) => [`the villager of ${project}`, villager.feet]), ["the owner", OWNER.feet], ...ANIMALS.map((a) => [`the home of a ${a.kind}`, a.feet]),
  ...LUCKY.map((p) => ["a lucky block", p]), ...PRESENTS.map((p) => ["a present", p.at]), ...CAMPFIRES.map((p) => ["a fire", p])];
for (const [who, p] of people) {
  const x = Math.round(p[0]), z = Math.round(p[2]), c = slab(x, z) ?? edge.get(`${x},${z}`);
  if (c && Math.abs(p[1] - c.y) < 2 && (slab(x, z) || c.kind === "kerb")) faults.push(`${who} stands on "${c.way}" at ${p.join(", ")}`);
}

for (const f of faults) console.log(`! ${f}`);
console.log(`${faults.length} faults`);
process.exitCode = faults.length ? 1 : 0;
