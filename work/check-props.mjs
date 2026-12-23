// Do things stand in the way? Finds the ways one walks between the places of the island (the spawn, the doors of the houses,
// the warps), as if nothing had been put down on them and keeping to the middle of every street. Then it lists the things that
// are not part of a building (lucky blocks, the chests of the presents, barrels, crates, lamps, benches, the glass cases...)
// that stand on such a way, in a street or where many ways cross a square, or leave less than two blocks of it to pass.
// With the decorations of the New Year, which make it tighter. Also: are the lucky blocks there, can one come to each, and
// does every animal appear in the open.
// Usage: node work/check-props.mjs [--all] [--json out.json]     --all: also the things beside the ways that are fine
import { readFileSync, writeFileSync } from "node:fs";
import { ANIMALS, BELL, CATS, HOUSES, LUCKY, MEMORIES, MINE, ONSEN, OWNER, PRESENTS, SPAWN, STAGE, WARPS } from "../src/places.js";

const load = (file) => {
  const { center: [cx, cy, cz], palette, blocks, festive = [], dynamic = [] } = JSON.parse(readFileSync(file, "utf8")), cells = new Map();
  for (const [x, y, z, p] of [...blocks, ...festive]) cells.set(`${x - cx},${y - cy},${z - cz}`, p < 0 ? null : palette[p].name);
  for (const { at, states, initial } of dynamic) cells.set(at.join(), states[initial] < 0 ? null : palette[states[initial]].name);
  return cells;
};
const cells = load("assets/imported/world.json");
const name = (x, y, z) => cells.get(`${x},${y},${z}`) ?? null;
// A glass case is its plinth too (work/map/89-stands.mjs), not a piece of the street.
for (const [at, n] of [...cells]) if (n?.startsWith("stand_")) { const [x, y, z] = at.split(",").map(Number); cells.set(`${x},${y - 1},${z}`, "stand_plinth"); }
// What the player bumps into, by the rules of src/world.js (its PASSABLE is read from there, so the two cannot disagree).
const PASSABLE = new RegExp(/export const PASSABLE = \/(.*)\/;/.exec(readFileSync("src/world.js", "utf8"))[1]);
const PLANT = /^(short_grass|tall_grass|fern|large_fern|dandelion|poppy|azure_bluet|oxeye_daisy|.*_tulip|cornflower|allium)$/;
// A campfire is lower than a step: one walks over it.
const hard = (n) => Boolean(n) && !/^(lava|water|bubble_column.*|snow|(soul_)?campfire)$/.test(n) && !PLANT.test(n) && !PASSABLE.test(n);
// The presents (src/features/presents.js) and the old chest of the memories become chests when the page starts.
for (const at of [...PRESENTS.map((p) => p.at), MEMORIES.chest.at]) if (!hard(name(...at))) cells.set(at.join(), "chest");
// The parts of houses, streets (way_...: shapes of the paving) and gardens; whatever else is hard is a thing that was put down.
const BUILDING = /^(grass_block|dirt|coarse_dirt|rooted_dirt|podzol|mycelium|farmland|dirt_path|moss_block|mud|packed_mud|clay|gravel|sand|red_sand|snow_block|ice|packed_ice|blue_ice|netherrack|magma_block|soul_sand|soul_soil|obsidian|crying_obsidian|bedrock|glowstone|shroomlight|sea_lantern|bookshelf|iron_bars|iron_chain|chain|ladder|scaffolding|bamboo|sugar_cane|cactus|.*_froglight|(gold|diamond|iron|emerald|lapis|redstone|coal|copper|quartz|snow|honey|bone|nether_wart|warped_wart|resin|dripstone|amethyst)_block)$|stone|andesite|diorite|granite|tuff|deepslate|brick|cobble|planks|_log$|_wood$|^stripped_|leaves|_slab$|_stairs$|_wall$|fence|_gate$|trapdoor|_door$|glass|_pane$|terracotta|concrete|_wool$|quartz|sandstone|calcite|prismarine|purpur|blackstone|basalt|bamboo_(mosaic|block)|_ore$|^(roof|torii|shoji|ranma|kanban|mirror|wa_shoji|wa_window|wa_panel|wa_koshi|wa_post|wa_bar|wa_alcove|wa_toko|genesis_rail|stage_edge|ny_fence|ny_kamakura|way|counter_lattice|onsen_wall|chochin|string_)/;
const thing = (n) => hard(n) && (n.startsWith("put ") || !BUILDING.test(n));
// What a style of the ways puts up beside them (work/map/ways/<n>.mjs) is put down too, though a post or a hedge is made of the
// same blocks as a house.
for (const at of JSON.parse(readFileSync("work/map/ways/laid.json", "utf8")).stands) if (hard(name(...at))) cells.set(at.join(), `put ${name(...at)}`);
const solid = (x, y, z, bare) => { const n = name(x, y, z); return hard(n) && !(bare && thing(n)); };
// Where one stands in a column near y: the floor under the feet and two free blocks over it. bare: as if no thing were there.
const stand = (x, y, z, bare) => { for (const h of [y, y + 1, y - 1]) if (solid(x, h - 1, z, bare) && !solid(x, h, z, bare) && !solid(x, h + 1, z, bare)) return h; return null; };
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]], LOW = 46, HIGH = 57;
const key = (x, y, z) => `${x},${y},${z}`;
const start = [Math.round(SPAWN.feet[0] + 0.1), 53, 4];
// Every place one can walk to on the surface, as if no thing stood anywhere; and the steps between them.
// One walks up and down a step of half a block (stairs, slabs); a whole block is a jump, and a way does not ask for one.
const HALF = /_stairs$|_slab$|_trapdoor$/; // a trapdoor on the floor is a mat
const bare = new Map([[key(...start), { at: start, next: [] }]]);
for (const [, node] of bare) {
  const [x, y, z] = node.at;
  for (const [a, b] of SIDES) {
    const h = stand(x + a, y, z + b, true);
    if (h === null || h < LOW || h > HIGH || (h > y && !HALF.test(name(x + a, y, z + b))) || (h < y && !HALF.test(name(x, y - 1, z)))) continue;
    const k = key(x + a, h, z + b);
    if (!bare.has(k)) bare.set(k, { at: [x + a, h, z + b], next: [] });
    node.next.push(bare.get(k));
  }
}
const bareAt = (x, y, z) => { for (const h of [y, y + 1, y - 1]) if (bare.has(key(x, h, z))) return bare.get(key(x, h, z)); return null; };
const freeAt = (x, y, z) => { const n = bareAt(x, y, z); return n && !thing(name(...n.at)) && !thing(name(n.at[0], n.at[1] + 1, n.at[2])) ? n : null; };
// How far from the edge of the walkable floor every place is, counting diagonals, up to 4.
const room = new Map();
{
  let edge = [...bare.values()].filter((n) => [...SIDES, [1, 1], [1, -1], [-1, 1], [-1, -1]].some(([a, b]) => !bareAt(n.at[0] + a, n.at[1], n.at[2] + b)));
  for (const n of edge) room.set(n, 1);
  for (let d = 2; d <= 4 && edge.length; d += 1) {
    const ring = [];
    for (const n of edge) for (const [a, b] of [...SIDES, [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const m = bareAt(n.at[0] + a, n.at[1], n.at[2] + b); if (m && !room.has(m)) { room.set(m, d); ring.push(m); } }
    edge = ring;
  }
  for (const n of bare.values()) if (!room.has(n)) room.set(n, 5);
}
// A step costs more near a wall: the ways keep to the middle of a street, as people do.
const COST = [0, 3, 1.2, 0.4, 0, 0];
// And they keep to the paving (work/map/89-ways.mjs) where there is one: across the snow and the ice only when it saves a good piece.
const off = ({ at: [x, y, z] }) => (/^(snow_block|ice|packed_ice)$/.test(name(x, y - 1, z) ?? "") ? 3 : 0);
// On a square a thing may stand where a way or two goes by, but not where many of them meet.
const TRAFFIC = +(process.env.TRAFFIC ?? 4);
function ways(from) {
  const cost = new Map([[from, 0]]), back = new Map(), heap = [[0, from]];
  const push = (item) => { heap.push(item); for (let i = heap.length - 1; i > 0;) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; for (let i = 0; ;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  while (heap.length) {
    const [c, node] = pop();
    if (c > cost.get(node)) continue;
    for (const next of node.next) { const d = c + 1 + COST[room.get(next)] + off(next); if (d < (cost.get(next) ?? Infinity)) { cost.set(next, d); back.set(next, node); push([d, next]); } }
  }
  return back;
}
// The places between which people walk.
const what = ([x, y, z]) => [name(x, y, z), name(x, y + 1, z)].filter(thing).join(" + ");
// The free place nearest to a point; a thing one goes to (a drum, a tub) is looked at from beside it.
const near = ([x, y, z]) => { const [a, h, b] = [Math.round(x), Math.round(y + 0.5), Math.round(z)]; for (let r = 0; r <= 2; r += 1) for (let i = -r; i <= r; i += 1) for (let j = -r; j <= r; j += 1) { const n = bareAt(a + i, h, b + j); if (n && !what(n.at)) return n; } return null; };
const PLACES = [
  ["spawn", SPAWN.feet], ["owner", OWNER.feet], ["mine entrance", MINE.entrance.feet], ["mine exit", MINE.exit.feet], ["cat cafe", CATS.feet],
  ...HOUSES.map((h) => [`door of ${h.project}`, h.door.feet]),
  ...WARPS.map((w) => [`warp ${w.id}`, w.feet]),
  ["bell", BELL.at], ["drum", STAGE.drum], ["hot spring", ONSEN.shishi] // what one goes to and plays with
].map(([what, at]) => [what, near(at)]).filter(([, n]) => n);
const onWay = new Map(), traffic = new Map(); // node -> [dx, dz] of the way through it; how many ways go through it
for (let i = 0; i < PLACES.length; i += 1) {
  const back = ways(PLACES[i][1]);
  for (let j = 0; j < PLACES.length; j += 1) {
    if (j === i) continue;
    const path = [];
    for (let n = PLACES[j][1]; n; n = back.get(n)) path.push(n);
    if (path.at(-1) !== PLACES[i][1]) continue;
    path.forEach((n, k) => { traffic.set(n, (traffic.get(n) ?? 0) + 1); const a = path[Math.max(0, k - 1)].at, b = path[Math.min(path.length - 1, k + 1)].at; if (!onWay.has(n)) onWay.set(n, [Math.sign(b[0] - a[0]), Math.sign(b[2] - a[2])]); });
  }
}
// Free places in a row from a cell to one side, each a step at most from the last; world: "free" or "bare".
const run = (at, a, b, look, most = 8) => { let n = 0, [x, y, z] = at; for (let k = 1; k <= most; k += 1) { const m = look(x + a, y, z + b); if (!m) break; n += 1; [x, y, z] = m.at; } return n; };

const problems = new Map(), fine = new Map(); // what -> why
for (const [node, [dx, dz]] of onWay) {
  // Across the way; where it turns, across both ways one may go on through this place.
  for (const [a, b] of dx && dz ? [[0, 1], [1, 0]] : [[dz, dx]]) {
    const [x, y, z] = node.at;
    if (!bareAt(x + b, y, z + a) || !bareAt(x - b, y, z - a)) continue;
    const wide = 1 + run(node.at, a, b, bareAt) + run(node.at, -a, -b, bareAt), here = what(node.at);
    // Past a thing one goes on one side of it, past the rest of it too.
    const past = (s) => { let at = node.at; while (true) { const m = bareAt(at[0] + a * s, at[1], at[2] + b * s); if (!m || !what(m.at)) break; at = m.at; } return run(at, a * s, b * s, freeAt); };
    const pass = here ? Math.max(past(-1), past(1)) : 1 + run(node.at, -a, -b, freeAt) + run(node.at, a, b, freeAt), island = here && past(-1) > 0 && past(1) > 0;
    // The things of this cross-section.
    const across = [];
    for (const s of [-1, 1]) { let [x, y, z] = node.at; for (let k = 1; k <= 8; k += 1) { const m = bareAt(x + a * s, y, z + b * s); if (!m) break; [x, y, z] = m.at; if (what(m.at)) across.push(m); } }
    if (here) across.push(node);
    const line = (m) => `${what(m.at)} at ${m.at.join(",")}`;
    // In the middle of a way, with room on both sides: everybody has to go round. At its edge it only narrows the way.
    // A signpost is meant to stand where ways cross (88-guides.mjs): it may, as long as 3 blocks stay free on each side.
    const signpost = /^guide_post/.test(what(node.at) ?? "") && past(-1) >= 3 && past(1) >= 3;
    if (island && !signpost && (wide <= 7 || traffic.get(node) >= TRAFFIC)) problems.set(line(node), `stands in the middle of a way ${a ? "north-south" : "east-west"} ${wide} wide, ${traffic.get(node)} ways through it, ${past(-1)} and ${past(1)} free beside it`);
    else if (pass < 2 && wide >= 2 && across.length) problems.set(across.map(line).join(", "), `leave${across.length > 1 ? "" : "s"} ${pass} of ${wide} to pass on the way through ${node.at.join(",")}`);
    else for (const m of across) fine.set(line(m), `${wide} wide, ${pass} to pass`);
  }
}
// Lucky blocks: all of them still there, and each in reach of a hand from a place one can come to, jumping down too.
const come = new Set(bare.keys()), down = [...bare.values()].map((n) => n.at);
for (const [x, y, z] of down) for (const [a, b] of SIDES) {
  let h = stand(x + a, y, z + b, false);
  for (let d = y - 2; h === null && d >= y - 3; d -= 1) if (solid(x + a, d - 1, z + b, false) && ![d, d + 1, d + 2].some((e) => solid(x + a, e, z + b, false))) h = d;
  if (h === null || h < LOW - 4 || come.has(key(x + a, h, z + b))) continue;
  come.add(key(x + a, h, z + b)); down.push([x + a, h, z + b]);
}
for (const [x, y, z] of LUCKY) {
  if (name(x, y, z) !== "lucky_block") problems.set(`the lucky block at ${x},${y},${z}`, "is missing");
  else if (y - 1 >= LOW && y - 1 <= HIGH && ![...SIDES, [0, 0]].some(([a, b]) => [y - 1, y, y + 1].some((h) => come.has(key(x + a, h, z + b))))) problems.set(`the lucky block at ${x},${y},${z}`, "cannot be reached");
}
// Animals have to appear in the open, not in a block: those that roam the island and those of the memories.
const { sheep, chicken, rabbit, pig } = MEMORIES;
for (const { kind, feet: [fx, fy, fz] } of [...ANIMALS, ...Object.entries({ sheep, chicken, rabbit, pig }).map(([kind, { feet }]) => ({ kind, feet }))]) {
  const [x, y, z] = [Math.round(fx), Math.round(fy + 0.5), Math.round(fz)];
  for (const h of kind === "snow_golem" ? [y, y + 1] : [y]) if (hard(name(x, h, z))) problems.set(`the ${kind} at ${fx},${fy},${fz}`, `appears inside ${name(x, h, z)}`);
}
for (const [line, why] of problems) console.log(`${line}: ${why}`);
if (process.argv.includes("--all")) for (const [line, how] of fine) if (!problems.has(line)) console.log(`  fine: ${line}, ${how}`);
console.log(`${bare.size} places on foot, ${onWay.size} of them on the ways between ${PLACES.length} places, ${problems.size} things in the way`);
const out = process.argv.indexOf("--json");
if (out > 0) writeFileSync(process.argv[out + 1], JSON.stringify({ floor: [...bare.values()].map((n) => n.at), ways: [...onWay.keys()].map((n) => [...n.at, traffic.get(n)]), problems: [...problems.keys()], fine: [...fine.keys()].filter((line) => !problems.has(line)) }));
process.exitCode = problems.size ? 1 : 0;
