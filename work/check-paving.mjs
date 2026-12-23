// The ways of the island (work/map/89-ways.mjs and work/map/ways), measured in the built map. It holds for every style: nobody is
// blocked, one walks on without a jump, there is no hole, nothing floats, nothing is buried, it is light enough by night. How a style
// looks is only told: the share of every stone and how many blocks lie alone among others (many of them make a patchwork).
// Usage: node work/build-map.mjs && node work/check-paving.mjs [--all]     --all: every way, not only the worst ones
import { readFileSync } from "node:fs";
import { ANIMALS, CAMPFIRES, HOUSES, LUCKY, OWNER, PRESENTS, WARPS } from "../src/places.js";
import { OPEN, PLAN, within } from "./map/ways/plan.mjs";
import { createBody } from "./physics-world.mjs";

const { center: [cx, cy, cz], palette, blocks } = JSON.parse(readFileSync("assets/imported/world.json", "utf8"));
const world = new Map(blocks.map(([x, y, z, p]) => [`${x - cx},${y - cy},${z - cz}`, palette[p]]));
const at = (x, y, z) => world.get(`${x},${y},${z}`), name = (x, y, z) => at(x, y, z)?.name;
const { style, name: title, cells, spots } = JSON.parse(readFileSync("work/map/ways/laid.json", "utf8")); // written by the build
const LIGHTS = /^(lantern|soul_lantern|campfire|glowstone|sea_lantern|shroomlight|jack_o_lantern|torch|wall_torch|redstone_lamp)$|^toro_|^guide_lamp|chochin|andon|lit_lamp|_lit/;
const PLANT = /^(short_grass|tall_grass|fern|large_fern|dandelion|poppy|azure_bluet|oxeye_daisy|.*_tulip|cornflower|allium|dead_bush)$|(^|_)bush$/;
const LOOSE = /^(light|rail|pink_petals|leaf_litter)$|_carpet$|^board_|wall_torch$|_wall_banner$|_trapdoor$/; // what may be on a way or over it
const HOLLOW = /^(light|snow|water|lava|rail)$|^bubble|_carpet$|torch$|_fence$|_wall$|_pane$|lantern$|petals$|litter$/; // nothing stands firm on these
const SIDES = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] }, ROUND = [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => [a, b])).filter(([a, b]) => a || b);
const body = await createBody(), topOf = (x, y, z) => { const boxes = body.cells.get(`${x},${y},${z}`)?.boxes ?? []; return boxes.length ? Math.max(...boxes.map((b) => b[4])) : 0.5; }; // 0.5: a full block
const all = process.argv.includes("--all"), faults = [], fault = (c, what, y = c.y) => faults.push(`"${c.way}": ${what} at ${c.x}, ${y}, ${c.z}`);
const paved = new Map(cells.map((c) => [`${c.x},${c.z}`, c])), cell = (x, z) => paved.get(`${x},${z}`);

// ---- The blocks one walks on ----
for (const c of cells) {
  const { x, y, z, step, edge } = c, on = at(x, y, z), n = on?.name;
  if (!n || HOLLOW.test(n) || PLANT.test(n)) { fault(c, `a hole (${n ?? "nothing"})`); continue; }
  if (step ? !(/_slab$/.test(n) || (/_stairs$/.test(n) && on.props?.facing === step && on.props?.half !== "top")) : /_stairs$/.test(n)) fault(c, step ? `${n} is no step to the ${step}` : `${n} in the middle of a level way`);
  for (const h of [y + 1, y + 2]) {
    const over = at(x, h, z); if (!over || LOOSE.test(over.name) || (h === y + 1 && /_slab$/.test(over.name) && c.over)) continue;
    if (over.name === "snow" && h === y + 1 && edge === 1 && Number(over.props?.layers ?? 1) <= 2) continue; // blown over the edge
    fault(c, `${over.name} stands on it`, h);
  }
}

// ---- Nothing floats and nothing is buried, on the ways and in the rows beside them ----
const open = (x, y, z) => ROUND.some(([a, b]) => !(a && b) && [y, y + 1, y + 2].every((h) => !name(x + a, h, z + b) || PLANT.test(name(x + a, h, z + b))));
for (const c of [...cells, ...spots.filter(({ state }) => state)]) {
  const { x, y, z } = c, below = name(x, y - 1, z);
  if (!name(x, y, z)) { fault(c, "nothing to stand on"); continue; }
  if (PLANT.test(below ?? "")) fault(c, `${below} is buried`, y - 1);
  else if (!below && open(x, y - 1, z)) fault(c, `${name(x, y, z)} hangs over a drop`);
  const over = [c.over ?? []].flat(); // what a style put there
  for (let h = y + 1; h <= y + over.length; h += 1) {
    const n = name(x, h, z), under = name(x, h - 1, z);
    if (!n) fault(c, "nothing under a thing", h);
    else if (!under || PLANT.test(under) || topOf(x, h - 1, z) < 0.45) fault(c, `${n} hangs over ${under ?? "nothing"}`, h);
  }
}

// ---- One net, walked with the player of the game (src/player.js): from the main street one comes to every block of the ways and
// back again, from the middle of one block to the middle of the next, without a jump. A style may lay slabs, mats, snow and shapes
// of its own: what they add up to is felt only by feet. Where a gate, a bridge or a floor of the plan (OPEN) parts two ways, over it. ----
const floor = (x, y, z) => { for (const h of [y, y + 1, y - 1]) if (within(OPEN, x, z) && name(x, h, z) && !/_door$|_gate$/.test(name(x, h, z))) return h; return null; };
const { player, camera, keys } = body;
const goes = (from, to, a, b) => {
  keys.clear();
  for (const h of [0.52, 0.7, 0.85, 1.05]) { player.place(from.x, from.y + h, from.z); if (!player.stuck()) break; } // over what lies there
  for (let tick = 0; tick < 5; tick += 1) player.tick();
  camera.rotation.set(0, Math.atan2(-a, -b), 0, "YXZ"); camera.updateMatrixWorld(); keys.add("KeyW");
  for (let tick = 0; tick < 16; tick += 1) { player.tick(); if ((player.pos.x - from.x) * a + (player.pos.z - from.z) * b > 0.9) return player.pos.y > to.y - 0.1; }
  return false;
};
const level = (from, to, a, b) => { // two blocks between which nothing may stop one: of one height, or a step and what it climbs to
  if (from.y === to.y) return true;
  const high = to.y > from.y ? to : from, s = to.y > from.y ? 1 : -1;
  return Math.abs(from.y - to.y) === 1 && Boolean(high.step) && SIDES[high.step][0] === a * s && SIDES[high.step][1] === b * s;
};
const start = cell(1, -20), reached = new Map([["1,-20", start]]), met = new Map();
for (const [, from] of reached) for (const [a, b] of Object.values(SIDES)) {
  const x = from.x + a, z = from.z + b, k = `${x},${z}`, c = cell(x, z), h = c ? null : floor(x, from.y, z), to = c ?? (h === null ? null : { x, z, y: h, floor: true });
  if (!to || Math.abs(from.y - to.y) > 1 || (reached.has(k) && (from.floor || to.floor))) continue;
  const both = goes(from, to, a, b) && goes(to, from, -a, -b);
  if (both && !reached.has(k)) reached.set(k, to);
  if (!both && !from.floor && !to.floor && level(from, to, a, b)) met.set(from.way, [...(met.get(from.way) ?? []), `${from.x}, ${from.z} to ${x}, ${z}`]);
}
for (const [way, list] of met) faults.push(`"${way}": one cannot walk on without a jump: ${list.slice(0, all ? 99 : 4).join("; ")}${!all && list.length > 4 ? ` and at ${list.length - 4} more places` : ""}`);
const cut = cells.filter(({ x, z }) => !reached.has(`${x},${z}`));
for (const way of new Set(cut.map((c) => c.way))) { const list = cut.filter((c) => c.way === way); fault(list[0], `${list.length} blocks cannot be reached from the main street without a jump, the first`); }

// ---- The narrowest place of every way: blocks in a row across it, floors it runs into too ----
const free = (x, y, z) => { const c = cell(x, z); return c ? Math.abs(c.y - y) <= 1 : floor(x, y, z) !== null; };
const run = ({ x, y, z }, a, b) => { let n = 1; for (const s of [1, -1]) for (let k = 1; k < 12 && free(x + a * k * s, y, z + b * k * s); k += 1) n += 1; return n; };
const narrow = new Map();
for (const c of cells) { const wide = Math.min(run(c, 1, 0), run(c, 0, 1)), was = narrow.get(c.way); if (!was || wide < was.wide) narrow.set(c.way, { wide, c, size: (was?.size ?? 0) + 1 }); else was.size += 1; }
for (const { name: way, narrow: one } of PLAN) { const n = narrow.get(way); if (n && n.wide < 2 && !one) fault(n.c, `only ${n.wide} wide`); }

// ---- By night: from every block to the next light ----
const lights = blocks.filter(([, , , p]) => LIGHTS.test(palette[p].name)).map(([x, y, z]) => [x - cx, y - cy, z - cz]).filter(([, y]) => y > 46 && y < 60);
const dark = new Map(), WALK = 8;
for (const c of cells) { const d = Math.min(...lights.map(([a, b, e]) => Math.hypot(a - c.x, (b - c.y - 1) / 2, e - c.z))), was = dark.get(c.way); if (!was || d > was.d) dark.set(c.way, { d, c }); }
for (const { d, c } of dark.values()) if (d > WALK) fault(c, `${d.toFixed(1)} blocks to the next light`);

// ---- Who and what the game itself puts there: nobody stands on a way, and nothing of a style in them or right before them ----
const people = [...HOUSES.map(({ project, villager }) => [`the villager of ${project}`, villager.feet]), ["the owner", OWNER.feet], ...ANIMALS.map((a) => [`the home of a ${a.kind}`, a.feet]),
  ...LUCKY.map((p) => ["a lucky block", p]), ...PRESENTS.map((p) => ["a present", p.at]), ...CAMPFIRES.map((p) => ["a fire", p])];
const beside = new Map(spots.map((s) => [`${s.x},${s.z}`, s])), tall = (s) => (s?.over ?? []).some((n) => !/^snow$|_carpet$|petals$|litter$|_slab$|_trapdoor$/.test(n));
for (const [who, p] of people) {
  const x = Math.round(p[0]), z = Math.round(p[2]), c = cell(x, z), s = beside.get(`${x},${z}`);
  if (c && Math.abs(p[1] - c.y) < 2) fault(c, `${who} stands on it`);
  if (s && Math.abs(p[1] - s.y) < 2 && tall(s)) fault(s, `${who} stands in ${s.over.join(" + ")}`);
}
for (const [who, p] of [...HOUSES.map(({ project, door }) => [`the door of ${project}`, door.feet]), ...WARPS.map((w) => [`the warp ${w.id}`, w.feet])]) for (const [a, b] of [[0, 0], ...ROUND]) {
  const s = beside.get(`${Math.round(p[0]) + a},${Math.round(p[2]) + b}`); if (s && Math.abs(p[1] - s.y) < 2 && tall(s)) fault(s, `${s.over.join(" + ")} stands before ${who}`);
}

// ---- What it looks like, in numbers ----
const count = (list) => { const n = new Map(); for (const what of list) n.set(what, (n.get(what) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1]); };
console.log(`style ${style}, ${title}: ${cells.length} blocks of the ways, ${reached.size - [...reached.values()].filter((c) => c.floor).length} hang together`);
for (const kind of ["main", "lane", "garden"]) {
  const mine = cells.filter((c) => c.kind === kind), name = (c) => c.state.replace(/_(stairs|slab)$/, "").replace(/brick$/, "bricks"), alone = mine.filter((c) => !c.step && !ROUND.some(([a, b]) => { const m = cell(c.x + a, c.z + b); return m && name(m) === name(c); }));
  console.log(`  ${kind}: ${count(mine.map(name)).map(([n, k]) => `${n} ${Math.round((k / mine.length) * 100)} %`).join(", ")}; ${alone.length} of ${mine.length} lie alone; snow over ${mine.filter((c) => /snow|shore/.test(c.over ?? "")).length}`);
}
console.log(`  beside them: ${count(spots.filter((s) => s.over).map((s) => s.over.join(" + ") || "bare ground")).map(([n, k]) => `${n} ${k}`).join(", ")}`);
console.log(`  the narrowest places: ${[...narrow].sort((a, b) => a[1].wide - b[1].wide).slice(0, all ? 99 : 6).map(([way, { wide, c }]) => `${way} ${wide} (${c.x}, ${c.z})`).join("; ")}`);
console.log(`  the farthest from a light: ${[...dark].sort((a, b) => b[1].d - a[1].d).slice(0, all ? 99 : 6).map(([way, { d, c }]) => `${way} ${d.toFixed(1)} (${c.x}, ${c.z})`).join("; ")}`);
for (const f of faults) console.log(`! ${f}`);
console.log(`${faults.length} faults`);
process.exitCode = faults.length ? 1 : 0;
