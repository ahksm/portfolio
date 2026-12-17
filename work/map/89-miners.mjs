// The mine is lived in: along every way one can walk down here stand the things of the miners, timber holds the rock, and
// the ways themselves are trodden. Furniture: 01-furniture-mine.mjs. The ways are found by walking, so that nothing is put
// where nobody comes by, and nothing where it would be in the way.
import { COMMITS, FORGE, MEMORIES, WARPS } from "../../src/places.js";
import { chance } from "../map-lib.mjs";
import { SIDES, key, rideCells } from "../cave.mjs";
import { kept } from "./67-lush.mjs";

const { abs, floor, hypot } = Math;
const SOFT = /(_carpet$|torch$|short_grass|tall_grass|^vine|^cave_vines|glow_lichen|hanging_roots|spore_blossom|^light$|_rail$|^rail$|cobweb|sign|banner|button|^cup|lantern\[hanging|small_dripleaf|^chain|iron_chain)/;
const ROCK = /^(stone|andesite|granite|diorite|tuff|calcite|deepslate|cobbled_deepslate|cobblestone|mossy_cobblestone|dirt|coarse_dirt|rooted_dirt|gravel|moss_block|.*_ore)$/;
const WALL = /^(stone|andesite|granite|diorite|tuff|calcite|deepslate|cobbled_deepslate|polished_deepslate|cobblestone|mossy_cobblestone|dirt|coarse_dirt|rooted_dirt|gravel|moss_block|.*_ore|.*planks|.*_bricks|deepslate_tiles|(stripped_)?.*_log)$/;
const PLANT = /^(light|short_grass|tall_grass|moss_carpet|glow_lichen|vine|hanging_roots|azalea|flowering_azalea)$/;
const parse = (k) => k.split(",").map(Number);
const FACING = ([a, , c]) => (a > 0 ? "east" : a < 0 ? "west" : c > 0 ? "south" : "north");

export default function miners(map) {
  const ride = rideCells();
  const soft = (x, y, z) => { const n = map.name(x, y, z); return !n || SOFT.test(n) || (n === "lantern" && map.name(x, y + 1, z)); };
  const stand = (x, y, z) => !soft(x, y - 1, z) && !/water|lava|fence|_wall$|cactus|magma|campfire/.test(map.name(x, y - 1, z)) && soft(x, y, z) && soft(x, y + 1, z);
  // ---- Where one can walk: from the foot of the stairs, a step up at a time, three down ----
  const start = [16, 35, -2], from = new Map([[key(...start), null]]), line = [start];
  for (const [x, y, z] of line) for (const [a, , c] of SIDES) for (const h of [0, 1, -1, -2, -3]) {
    const t = [x + a, y + h, z + c], k = key(...t);
    if (t[1] > 47 || t[1] < 2 || !stand(...t) || (h > 0 && !soft(x, y + 2, z)) || (h < 0 && ![...Array(-h)].every((_, i) => soft(t[0], y + 1 - i, t[2])))) continue;
    if (!from.has(k)) { from.set(k, key(x, y, z)); line.push(t); }
    break;
  }
  const at = (x, y, z) => from.has(key(x, y, z));
  console.log(`  miners: ${from.size} places to stand`);

  // ---- The trodden ways ----
  const near = ([x, y, z], r) => line.filter(([a, b, c]) => abs(b - y) <= 1.6 && hypot(a - x, c - z) <= r).sort((p, q) => hypot(p[0] - x, p[2] - z) - hypot(q[0] - x, q[2] - z))[0];
  const goals = { forge: FORGE.feet, commits: COMMITS.feet, tntrun: [13, 31, 2] }, way = new Set();
  for (const w of WARPS) if (w.feet[1] < 47) goals[w.id] ??= w.feet;
  for (const [x, y, z] of line) if (y < 47 && y > 43 && x > 12 && z < -14) goals.gate ??= [x, y, z];
  for (const [name, feet] of Object.entries(goals)) {
    const goal = near(feet, 2.5);
    if (!goal) { console.log(`  no way on foot to ${name}`); continue; }
    for (let k = key(...goal); k; k = from.get(k)) way.add(k);
  }
  let trodden = 0;
  for (const k of way) {
    const [x, y, z] = parse(k);
    for (let a = -1; a <= 1; a += 1) for (let c = -1; c <= 1; c += 1) {
      if (!at(x + a, y, z + c) || !ROCK.test(map.name(x + a, y - 1, z + c) ?? "")) continue;
      const r = chance(x + a, y, z + c, 401), edge = a || c;
      if (edge && r < 0.3 && !way.has(key(x + a, y, z + c))) continue; // ragged
      map.set(x + a, y - 1, z + c, r < 0.5 ? "gravel" : r < 0.72 ? "coarse_dirt" : r < 0.88 ? "cobblestone" : "packed_mud"); trodden += 1;
      if (PLANT.test(map.name(x + a, y, z + c) ?? "") && map.name(x + a, y, z + c) !== "light") { if (/^tall/.test(map.name(x + a, y, z + c))) map.set(x + a, y + 1, z + c, null); map.set(x + a, y, z + c, null); }
    }
  }

  // ---- What stands along them ----
  const quiet = [...WARPS.map((w) => w.feet), FORGE.feet, COMMITS.feet, ...Object.values(MEMORIES).flatMap((m) => Object.values(m)).filter((p) => Array.isArray(p) && typeof p[1] === "number")].filter(([, y]) => y < 47);
  const taken = new Set(), count = {}, inForge = (x, y, z) => x > 20 && y > 32 && z > -9 && z < 16; // furnished already, as are the stages of the jobs
  const empty = (x, y, z) => { const n = map.name(x, y, z); return (!n || PLANT.test(n)) && !taken.has(key(x, y, z)) && !ride.has(key(x, y, z)); };
  const wallAt = (x, y, z) => WALL.test(map.name(x, y, z) ?? "") && !SOFT.test(map.name(x, y, z));
  // A place against a wall, with room left to pass in front of it. Returns the way it faces.
  const against = (x, y, z, high = 2) => {
    if (!at(x, y, z) || way.has(key(x, y, z)) || kept(x, y, z) || inForge(x, y, z) || quiet.some(([a, b, c]) => abs(b - y) < 3 && hypot(a - x, c - z) < 2.6)) return null;
    for (let h = 0; h < high; h += 1) if (!empty(x, y + h, z)) return null;
    for (const side of SIDES) {
      const [a, , c] = side, [u, v] = [abs(c), abs(a)]; // along the wall
      if (![0, 1].every((h) => wallAt(x - a, y + h, z - c))) continue;
      if ([[1, 0], [1, 1], [1, -1], [2, 0]].every(([d, s]) => at(x + a * d + u * s, y, z + c * d + v * s) && !taken.has(key(x + a * d + u * s, y, z + c * d + v * s)))) return side;
    }
    return null;
  };
  const put = (x, y, z, side, what) => {
    if (/^tall/.test(map.name(x, y, z) ?? "")) map.set(x, y + 1, z, null);
    const [name, props] = what.split("|");
    map.set(x, y, z, `${name}[facing=${props ?? FACING(side)}]`); taken.add(key(x, y, z)); count[name] = (count[name] ?? 0) + 1;
  };
  // Every group is a piece of somebody's day: [on the floor, on the wall over it] one beside the other.
  const GROUPS = [
    [["mine_bench", "mine_tools"], ["mine_crate_iron", "mine_lamp"], ["mine_buckets"]],
    [["mine_tub_coal"], ["mine_sacks", "mine_lamp"], ["mine_crate_coal"]],
    [["mine_table", "cup_mine_map"], ["mine_stool", "mine_lamp"], ["mine_boxes"]],
    [["mine_crate_tnt", "mine_lamp"], ["mine_plunger"], ["mine_boxes"]],
    [["mine_stove"], ["mine_timber", "mine_shelf"], ["mine_stool", "mine_helmets"]],
    [["mine_tub_gold"], ["mine_crate_gold", "mine_lamp"], ["mine_barrow"]],
    [["mine_tools"], ["mine_boxes", "mine_helmets"], ["mine_crate_copper"]],
    [["mine_barrow"], ["mine_tub_gems", "mine_lamp"], ["mine_sacks"]]
  ];
  const spots = line.filter(([x, y, z]) => against(x, y, z)).sort((a, b) => chance(...a, 411) - chance(...b, 411)), done = [];
  for (const t of spots) {
    const [x, y, z] = t;
    if (done.some((d) => hypot(d[0] - x, (d[1] - y) * 1.5, d[2] - z) < 6)) continue;
    const side = against(x, y, z);
    if (!side) continue;
    const group = GROUPS[done.length % GROUPS.length], [u, v] = [abs(side[2]), abs(side[0])];
    // The run of free places along this wall, this one in the middle.
    const run = [0, 1, -1, 2].filter((s) => { const f = against(x + u * s, y, z + v * s); return f && f[0] === side[0] && f[2] === side[2]; });
    if (run.length < 2 && chance(x, y, z, 412) < 0.5) continue;
    done.push(t);
    for (let s = -2; s <= 3; s += 1) for (let d = 0; d <= 2; d += 1) { // nothing tall in front of it
      const [a, c] = [x + u * s + side[0] * d, z + v * s + side[2] * d];
      if (map.name(a, y, c) === "tall_grass") { map.set(a, y + 1, c, null); map.set(a, y, c, chance(a, y, c, 413) < 0.5 ? "moss_carpet" : null); }
    }
    group.slice(0, run.length).forEach(([ground, wall], i) => {
      const s = run[i], [a, b] = [x + u * s, z + v * s];
      put(a, y, b, side, ground);
      if (ground === "mine_stove") { for (let h = 1; h < 5 && empty(a, y + h, b); h += 1) put(a, y + h, b, side, "mine_pipe"); return; }
      if (wall && empty(a, y + 1, b) && wallAt(a - side[0], y + 1, b - side[2])) put(a, y + 1, b, side, wall);
    });
  }
  if (process.env.SPOTS) for (const [x, y, z] of done) { const s = SIDES.find(([a, , c]) => taken.has(key(x, y, z)) && map.name(x, y, z) && !taken.has(key(x + a, y, z + c)) && at(x + a * 2, y, z + c * 2) && at(x + a, y, z + c)); if (s) console.log(`SPOT ${x + s[0] * 2.6 + s[2] * 1.2},${y + 1.3},${z + s[2] * 2.6 + s[0] * 1.2}:${x},${y + 0.5},${z}`); }
  // Timber in the rock beside the ways, and light on it.
  const posts = [];
  for (const [x, y, z] of line) for (const side of SIDES) {
    const [a, , c] = side, [p, q] = [x - a, z - c];
    if (posts.some((d) => hypot(d[0] - p, d[1] - y, d[2] - q) < 5) || ![0, 1, 2].every((h) => ROCK.test(map.name(p, y + h, q) ?? "") && (empty(x, y + h, z) || taken.has(key(x, y + h, z))))) continue;
    if (![...way].some((k) => { const [m, n, o] = parse(k); return abs(n - y) < 2 && hypot(m - x, o - z) < 4; })) continue;
    posts.push([p, y, q]);
    for (let h = 0; h < 5 && ROCK.test(map.name(p, y + h, q) ?? ""); h += 1) map.set(p, y + h, q, "stripped_dark_oak_log[axis=y]");
    if (empty(x, y + 2, z)) { map.set(x, y + 2, z, `mine_lamp[facing=${FACING(side)}]`); taken.add(key(x, y + 2, z)); }
  }
  console.log(`  miners: ${trodden} blocks of trodden way, ${done.length} groups, ${posts.length} posts; ${Object.entries(count).map(([n, c]) => `${c} ${n}`).join(", ")}`);
}
