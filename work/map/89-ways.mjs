// The ways between the places, laid after everything that stands beside them. Three things come together here:
// - the PLAN, ways/plan.mjs: where a way runs, how high, what kind it is. It has no stones in it.
// - a STYLE, ways/<n>.mjs: which stone lies where, and what stands beside it. One of four, chosen here or with WAYS=<n>:
//   1 the street of a snowy hot-spring town, 2 a street of town houses, 3 setts with gaps, 4 a path trodden through the snow.
// - this file: it looks round every block, asks the style, and lays what the style says, or stops the build and says what is
//   wrong: a thing on a way, a post before a door, a lantern in the air.
// The stalls and the ice of the square are in 84-square.mjs, the hill in 87-garden.mjs, the cinema in 89-cinema.mjs.
// work/check-paving.mjs, check-props.mjs and check-ways.mjs measure the built map; they hold for every style.
//
// ---- What a style is ----
//   export const name = "...";                          for the log
//   export const wide = { main: 5, lane: 3, garden: 2 } other widths, where there is room
//   export const round = { inner: 1, outer: 0 }         blocks laid into the inner corners, taken off the outer ones
//   export const wall = "cobblestone"                   what holds the ground up where it drops: under a way, at the terrace, round the pit
//   export const porch = "stone_bricks"                 the calm floor before some doors (FLOORS of the plan)
//   export const models = (define) => { ... }           shapes the game has no block for, see define() in work/build-map.mjs; their
//                                                       names begin with "way_", by that the page and the checks know them for ground
//   export const shape = (cell) => true                 false gives a block of the outer row back to the snow, for an uneven edge.
//                                                       Never where the way would be less than two blocks wide, at a step or a door
//   export default (tools) => ({ ground, beside, foot, lamp, dress })
//     ground(cell)  what one walks on: a state, or { state, over }. over: a layer or two of snow (outer row only), petals, a
//                   carpet, a mat (trapdoor), a slab. A step (cell.step) has to be stairs that climb that way; where no other step
//                   comes after it (cell.flight "top" or "only") a slab will do.
//                   A state may be lower than a block (a slab, a gutter of models()): then nothing lies on it, snow in a gutter is
//                   part of its shape, and from one block to the next it goes up by half a block at most.
//     beside(spot)  the ground beside a way: nothing (flat snow), a state that stands on the snow, or { ground, over }; over is
//                   one state or a list from below upwards, null for bare ground. No more than spot.most blocks high.
//     foot(spot)    the ground under a thing that somebody else has put beside a way (spot.block): nothing (snow) or a state
//     lamp({ x, y, z, tall, spot })  the blocks of a light at a place of LAMPS, from below upwards
//     dress({ put })                 what goes over more than one block, after all the rest: put(x, y, z, state)
//
// A cell is a block of a way, a spot a block of the two rows beside it (on the plaza also of the snow behind, spot.far 3..7,
// where only low things may stand). Both have:
//   x, y, z       y: the block one walks on; things stand on y + 1
//   kind, way     "main", "lane" or "garden", and the name of the way in the plan
//   run, along    "x" or "z", the direction of the way, and where along it (for a steady step: along % 6 === 0); run is null on a square
//   step, flight  the side a step climbs to or null; "bottom", "top", "middle" or "only" of its flight
//   next          { north, south, west, east }: { what, block }. what: "way", "floor" (of a house, a bridge, a gate: the way runs
//                 onto it), "garden" (free ground), "thing" (put there by somebody), "wall", "bank" (earth higher than a block),
//                 "tree", "water" (or ice), "drop"
//   near          { wall, water, tree, door }: how many blocks away the next one is, 9 if more than 4
//   blossom       a cherry tree stands over it
//   noise(size, salt)  0..1, soft: neighbours are alike. For patches of about `size` blocks. chance(salt): 0..1, every block for itself
// Only a cell has: edge (1 is the outer row), wide and across (-2..2, 0 is the middle), crossing, corner, box (part of a landing or a
// square), mouth (a smaller way begins here at a greater one).
// Only a spot has: far (1 touches the way), side (of the way it lies on, null at an outer corner), inner (in the corner of a turn or
// a mouth), raised (how many blocks of wall hold it over the slope behind it), what ("garden", or "thing" with block: leave it),
// most (how many blocks high a thing may be here: 0 nothing but low snow, a mat or a slab) and why ("door", "sight", "seat"...),
// stretch { at, long }: its place in a row of spots along the way where a thing one block high may stand (for hedges), or null.
// tools: cells, spots (lists), cell(x, z), spot(x, z), name(x, y, z) of the map, and
//   patches({ cobblestone: 60, andesite: 20, ... }, { size: [3, 9], salt, only: { mossy_cobblestone: (cell) => cell.near.wall < 2 } })
//   -> (cell) => state: the first stone everywhere, the others in clusters of 3 to 9 blocks that never touch their like, each
//   as much as its share says. Never choose a stone block by block: that was the patchwork nobody liked.
import { existsSync, writeFileSync } from "node:fs";
import { bench, chance, field } from "../map-lib.mjs";
import { ANIMALS, BELL, CAMPFIRES, COUNTDOWN, FLAGS, GUIDES, HOUSES, LUCKY, MINE, OWNER, PRESENTS, SPAWN, STAGE, STANDS, WARPS } from "../../src/places.js";
import { stand } from "./01-street.mjs";
import { AWAY, FILLED, FLOORS, INSIDE, LAMPS, OPEN, PIT, PLAN, PORCH, TERRACE, cells, within } from "./ways/plan.mjs";

const STYLE = 1;
const picked = Number(process.env.WAYS || STYLE), file = new URL(`./ways/${picked}.mjs`, import.meta.url);
if (!existsSync(file)) throw new Error(`there is no style ${picked} of the ways: work/map/ways/${picked}.mjs`);
const style = await import(file);
const { wall: WALL = "cobblestone", porch: FLOOR = "stone_bricks" } = style;

const DIR = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] };
const NEXT = Object.values(DIR), ROUND = [...NEXT, [1, 1], [1, -1], [-1, 1], [-1, -1]];
const key = (x, z) => `${x},${z}`, FAR = 9;
const RANK = { main: 0, lane: 1, garden: 2 };

// ---- What the blocks of the island are to a way ----
// Earth, rock and the stones the old plaza was laid with: a way takes their place, snow covers them.
const GROUND = /^(grass_block|dirt|coarse_dirt|podzol|rooted_dirt|dirt_path|farmland|snow_block|moss_block|gravel|clay|mud|packed_mud|stone|andesite|polished_andesite|cobblestone|mossy_cobblestone|tuff|polished_tuff|tuff_bricks|smooth_stone|diorite|polished_diorite|granite|cyan_terracotta|(cracked_|mossy_)?stone_bricks|(polished|cobbled)_deepslate|cobbled_deepslate_slab|(cracked_)?deepslate_tiles|mud_bricks|glowstone|packed_ice|ice|stripped_spruce_(log|wood)|spruce_planks)$/;
const EARTH = /^(grass_block|dirt|coarse_dirt|podzol|rooted_dirt|snow_block|moss_block|gravel|clay|stone|andesite|polished_andesite|cobblestone|mossy_cobblestone|tuff|granite|cyan_terracotta|cracked_stone_bricks)$/;
// What lies or grows on the ground and goes when a way comes.
const SOFT = /^(short_grass|tall_grass|fern|dandelion|poppy|azure_bluet|oxeye_daisy|.*_tulip|cornflower|allium|snow|white_carpet|leaf_litter|pink_petals|wheat|light)$|^ny_(tobi|stones|petals)/;
// Things that somebody has put down: a way goes round them, or the build stops.
const THING = /^(ny_|guide_|lucky|wa_(?!koshi|shoji|panel)|cup_|stand_|toro|gift|andon|chochin|roof_post|barrel|campfire|lantern|crafting|furnace|chest|cauldron|composter|onsen|potted|string|bell|torii)|_fence$|_wall$|_carpet$|lantern$|torch$|leaves$/;
// Flat on the wall of a house beside a way: it hangs over it, it does not stand on it.
const HUNG = /^board_|wall_torch$|_wall_banner$/;
const SEAT = /^ny_bench_|stool|bench|^cushion_/;
// What feet go over: it may lie on a way and before a door. Snow of more than four layers is a heap.
const LOW = /^snow(\[layers=[1-4]\])?$|_carpet(\[|$)|^pink_petals|^leaf_litter|_slab(\[(?!.*type=(top|double)).*)?$|_trapdoor(\[(?!.*(open=true|half=top)).*)?$/;
const nameOf = (state) => state.split("[")[0];
// A block or a New Year decoration (map.name sees the decorations only inside map.festive).
const there = (map, x, y, z) => { let n = map.name(x, y, z); if (!n) map.festive(() => { n = map.name(x, y, z); }); return n; };
const bare = (n) => !n || SOFT.test(n);
const wipe = (map, x, y, z) => { if (SOFT.test(map.name(x, y, z) ?? "")) map.set(x, y, z, null); map.festive(() => { if (SOFT.test(map.name(x, y, z) ?? "")) map.set(x, y, z, null); }); };
const stop = (wrong) => { if (wrong.length) throw new Error(`${wrong.length} things are wrong on the ways (style ${picked}):\n  ${wrong.join("\n  ")}`); };

export default function ways(map) {
  models(map);
  range(map);
  spots(map);
  lay(map);
  lights(map);
}

let laid = null; // what was laid: for clear() below
function lay(map) {
  prepare(map);
  const paved = cells(style.wide), wrong = [], count = { dug: 0, wall: 0, leaves: 0 };
  let sides = null; // "x,z" -> what lies beside the ways, once their shape is final
  const free = (x, z) => !within([...OPEN, ...INSIDE, ...TERRACE, ...PIT.rail, ...PLAN.flatMap(({ but = [] }) => but)], x, z) && !LAMPS.some(({ at }) => at[0] === x && at[2] === z);
  for (const c of paved.values()) dig(c);
  corners();
  for (const c of paved.values()) dig(c, true);
  stop(wrong);
  sides = beside();
  survey(); // of the last shape: with it the style sees everything
  const spotsOf = [...sides.values()].filter(({ what }) => what === "garden" || what === "thing");
  limits();
  stretches();

  const cellsOf = [...paved.values()];
  const tools = { cells: cellsOf, spots: spotsOf, cell: (x, z) => paved.get(key(x, z)) ?? null, spot: (x, z) => sides.get(key(x, z)) ?? null, name: (x, y, z) => there(map, x, y, z), patches };
  const { ground, beside: dressing = () => null, foot, lamp = ({ tall }) => [...(tall ? ["chiseled_stone_bricks"] : []), "andesite_wall", "toro_head"], dress } = style.default(tools);

  // ---- The ways ----
  for (const c of cellsOf) {
    const said = ground(c), { state, over = null } = typeof said === "string" ? { state: said } : said, at = `${c.x}, ${c.y}, ${c.z} on "${c.way}"`;
    if (c.step && !(new RegExp(`_stairs\\[.*facing=${c.step}`).test(state) || LOW.test(state))) wrong.push(`${state} is no step to the ${c.step} at ${at}`);
    if (c.step && LOW.test(state) && /bottom|middle/.test(c.flight)) wrong.push(`the next step after ${state} is a whole block high at ${at}`);
    if (over && !LOW.test(over)) wrong.push(`${over} stands on the way at ${at}`);
    if (/^snow/.test(over ?? "") && (c.edge > 1 || !/layers=[12]\]|^snow$/.test(over))) wrong.push(`${over} is not for the middle of a way at ${at}`);
    put(c.x, c.y, c.z, c.step ? state.replace("[", "[seat=false,") : state, !over); // no bench: src/seats.js
    if (over) map.set(c.x, c.y + 1, c.z, over);
    c.state = nameOf(state); c.over = over ? nameOf(over) : null;
  }

  const stands = []; // [x, y, z] of what a style puts up beside the ways: for work/check-props.mjs

  // ---- What the plan itself puts beside them: the low wall of the terrace, the rail round the pit ----
  const own = new Set();
  for (const [x0, x1, z0, z1] of TERRACE) for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) { own.add(key(x, z)); map.set(x, 49, z, map.name(x, 50, z) === "wheat" ? "way_field" : WALL); }
  for (const [x0, x1, z0, z1] of PIT.rail) for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) { own.add(key(x, z)); wipe(map, x, 50, z); put(x, 49, z, WALL); map.set(x, 50, z, "dark_oak_fence"); }
  for (const [x, z] of PIT.lamps) map.set(x, 51, z, "lantern");
  for (const [x, y, z] of PIT.steps) map.set(x, y, z, `${stairsOf(FLOOR)}[facing=south,seat=false]`);

  // ---- The lights ----
  for (const { at: [x, y, z], tall } of LAMPS) {
    if (paved.has(key(x, z))) wrong.push(`a light stands on "${paved.get(key(x, z)).way}" at ${x}, ${z}`);
    own.add(key(x, z));
    if (bare(map.name(x, y - 1, z))) wrong.push(`no ground for a light at ${x}, ${y}, ${z}`);
    lamp({ x, y, z, tall, spot: sides.get(key(x, z)) ?? null }).forEach((state, h) => {
      const n = there(map, x, y + h, z);
      if (n && !SOFT.test(n) && !EARTH.test(n) && !/leaves$/.test(n)) wrong.push(`no room for a light at ${x}, ${y + h}, ${z}: ${n}`);
      wipe(map, x, y + h, z); map.set(x, y + h, z, state); stands.push([x, y + h, z]);
    });
    if (map.name(x, y - 1, z) === "grass_block") map.set(x, y - 1, z, "snow_block");
  }

  // ---- What stands beside them ----
  let things = 0;
  for (const s of spotsOf) {
    if (own.has(key(s.x, s.z))) continue;
    if (s.what === "thing") { const under = foot?.(s); if (under) put(s.x, s.y, s.z, under, false); continue; }
    const said = dressing(s), { ground: under = "snow_block", over = "snow[layers=1]" } = said == null ? {} : typeof said === "string" || Array.isArray(said) ? { over: said } : said;
    const list = over === null ? [] : [over].flat(), high = list.length === 1 && LOW.test(list[0]) ? 0 : list.length;
    if (high > s.most) { wrong.push(`${list.join(" + ")} at ${s.x}, ${s.y + 1}, ${s.z} beside "${s.way}": ${s.most ? `${s.most} high at most` : "only low snow"} (${s.why})`); continue; }
    put(s.x, s.y, s.z, under, !list.length && !/^snow/.test(under));
    list.forEach((state, h) => { map.set(s.x, s.y + 1 + h, s.z, state); if (high) stands.push([s.x, s.y + 1 + h, s.z]); });
    s.state = nameOf(under); s.over = list.map(nameOf); things += high > 0;
  }
  dress?.({ put(x, y, z, state) {
    const c = paved.get(key(x, z)), s = sides.get(key(x, z)), n = there(map, x, y, z);
    if (n && !SOFT.test(n)) wrong.push(`${state} runs into ${n} at ${x}, ${y}, ${z}`);
    else if (c && y < c.y + 4) wrong.push(`${state} hangs too low over "${c.way}" at ${x}, ${y}, ${z}`);
    else if (s && y > s.y && y - s.y > s.most && y < s.y + 4) wrong.push(`${state} at ${x}, ${y}, ${z}: ${s.most} high at most (${s.why})`);
    else { map.set(x, y, z, state); stands.push([x, y, z]); }
  } });
  stop(wrong);

  laid = { paved, sides, stands };
  const lies = new Map(); for (const { state } of cellsOf) lies.set(state, (lies.get(state) ?? 0) + 1);
  console.log(`  the ways, style ${picked}, ${style.name}: ${cellsOf.length} blocks: ${[...lies].sort((a, b) => b[1] - a[1]).map(([n, k]) => `${n} ${k}`).join(", ")}`);
  console.log(`  ${spotsOf.length} blocks beside them, ${things} with something on them; ${count.dug} blocks of earth dug away, ${count.wall} of wall under them, ${count.leaves} leaves cut over them`);

  // ---- How it is done ----
  // One block of ground; over a slope it stands on a wall, not on air. Over y 52 the world keeps only what says so free of snow
  // (src/world.js), so a swept stone says warm=true there.
  function put(x, y, z, state, swept = true) {
    map.set(x, y, z, !swept || y < 53 ? state : state.endsWith("]") ? `${state.slice(0, -1)},warm=true]` : `${state}[warm=true]`);
    if (swept) map.sweep(x, z);
    if (map.name(x, y - 1, z) && bare(map.name(x, y - 1, z))) map.set(x, y - 1, z, "dirt"); // a flower was buried under it
    // Only what shows from the side: a hollow below the ground may be a room of the mine.
    const open = (h) => NEXT.some(([a, b]) => { for (let k = h; k <= y + 1; k += 1) if (!bare(map.name(x + a, k, z + b))) return false; return true; });
    for (let h = y - 1; h > y - 7 && bare(map.name(x, h, z)); h -= 1) if (open(h)) { map.set(x, h, z, WALL); count.wall += 1; }
  }

  // Earth over a way goes, up to two blocks of it; whatever else stands there is a mistake. sure: the shape is final.
  function dig({ x, y, z, way }, sure = false) {
    for (const h of [y + 1, y + 2]) if (EARTH.test(map.name(x, h, z) ?? "")) { map.set(x, h, z, null); count.dug += 1; }
    for (const h of [y + 1, y + 2]) { wipe(map, x, h, z); const n = there(map, x, h, z); if (sure && n && !HUNG.test(n)) wrong.push(`${n} at ${x}, ${h}, ${z} on "${way}"`); }
    wipe(map, x, y + 3, z);
    if (/leaves$/.test(map.name(x, y + 3, z) ?? "")) { map.set(x, y + 3, z, null); count.leaves += 1; } // under it nobody could step up onto a mat or a slab
  }

  // The corners of a turn and of a mouth, and the blocks the style gives back to the snow.
  function corners() {
    const { inner = 0, outer = 0 } = style.round ?? {}, level = (x, z, y) => { const c = paved.get(key(x, z)); return c && c.y === y && !c.step; };
    const room = (x, y, z) => free(x, z) && (GROUND.test(map.name(x, y, z) ?? "") || (bare(map.name(x, y, z)) && GROUND.test(map.name(x, y - 1, z) ?? ""))) && (bare(there(map, x, y + 1, z)) || (EARTH.test(map.name(x, y + 1, z)) && bare(there(map, x, y + 2, z))));
    let fresh = null;
    for (let pass = 0; pass < inner; pass += 1) {
      const add = new Map();
      for (const { x: cx, y, z: cz, kind, way } of paved.values()) for (const [a, b] of NEXT) {
        const x = cx + a, z = cz + b, k = key(x, z);
        if (paved.has(k) || add.has(k) || (fresh && !NEXT.some(([i, j]) => fresh.has(key(x + i, z + j))))) continue;
        if (![-1, 1].some((i) => [-1, 1].some((j) => level(x + i, z, y) && level(x, z + j, y) && level(x + i, z + j, y) && !paved.has(key(x - i, z)) && !paved.has(key(x, z - j)))) || !room(x, y, z)) continue;
        add.set(k, { x, z, y, kind, way, step: null, box: true });
      }
      for (const [k, c] of add) { paved.set(k, c); dig(c); }
      fresh = add;
    }
    if (!outer && !style.shape) return;
    survey();
    const open = (n) => /^(garden|thing|drop)$/.test(n.what), names = Object.keys(DIR);
    // In a square of two by two: then the way is two blocks wide there, whichever way one goes.
    const whole = (x, z, y) => [1, -1].some((a) => [1, -1].some((b) => [[a, 0], [0, b], [a, b]].every(([i, j]) => { const c = paved.get(key(x + i, z + j)); return c ? Math.abs(c.y - y) < 2 : within(OPEN, x + i, z + j); })));
    for (const c of [...paved.values()]) {
      // It may go when nobody needs it, no step, no door and no crossing beside it, and when all round it stay two blocks wide.
      if (c.edge > 1 || within(INSIDE, c.x, c.z) || c.step || c.crossing || c.mouth || c.near.door < 2 || names.some((d) => c.next[d].step || c.next[d].what === "floor") || !names.some((d) => open(c.next[d]))) continue;
      const [n, s, w, e] = names.map((d) => c.next[d].what === "way"), tip = n !== s && w !== e;
      if (!(outer && tip) && !(c.run && style.shape?.(c) === false)) continue;
      const k = key(c.x, c.z), touching = ROUND.map(([a, b]) => paved.get(key(c.x + a, c.z + b))).filter((m) => m && whole(m.x, m.z, m.y));
      paved.delete(k);
      if (!touching.every((m) => whole(m.x, m.z, m.y))) paved.set(k, c);
    }
  }

  // The ground beside the ways: two rows, on the plaza (y 49) all of it. It spreads from the way and stops at walls and water.
  // A low bank of earth is cut back, a hollow is filled, and what is left free gets the white ground a style may dress.
  function beside() {
    const out = new Map(), first = new Map();
    for (const c of paved.values()) for (const [name, [a, b]] of [...Object.entries(DIR), ...ROUND.slice(4).map((d) => [null, d])]) {
      const k = key(c.x + a, c.z + b), was = first.get(k);
      if (!paved.has(k) && (!was || (name && (!was.side || c.y > was.y)) || (!name && !was.side && c.y > was.y))) first.set(k, { x: c.x + a, z: c.z + b, y: c.y, side: name, cell: c });
    }
    let ring = [...first.values()];
    for (let far = 1; ring.length; far += 1) {
      const next = new Map();
      for (const s of ring) {
        const { x, z, y } = s;
        out.set(key(x, z), Object.assign(s, { far, kind: s.cell.kind, way: s.cell.way, raised: 0, ...settle(s, far) }));
        if (!/garden|thing/.test(s.what) || far >= (y === 49 ? 7 : 2)) continue;
        for (const [a, b] of ROUND) { const k = key(x + a, z + b); if (!out.has(k) && !paved.has(k) && !first.has(k) && (!next.has(k) || (!(a && b) && !next.get(k).straight))) next.set(k, { x: x + a, z: z + b, y, side: s.side, cell: s.cell, straight: !(a && b) }); }
      }
      ring = [...next.values()];
    }
    return out;
  }
  function settle({ x, y, z }, far) {
    if (within(OPEN, x, z)) return { what: "floor" };
    if (within(TERRACE, x, z)) return { what: "wall", block: WALL };
    if (within(INSIDE, x, z)) { const found = look(x, y, z); return found.what === "garden" ? { ...found, what: "floor" } : found; }
    if (/water|bubble|ice$/.test(map.name(x, y, z) ?? "")) return { what: "water", block: map.name(x, y, z) };
    wipe(map, x, y + 1, z);
    if (far <= 2 && EARTH.test(map.name(x, y + 1, z) ?? "")) { wipe(map, x, y + 2, z); if (!there(map, x, y + 2, z)) { map.set(x, y + 1, z, null); count.dug += 1; } }
    let raised = 0;
    if (bare(map.name(x, y, z)) && !there(map, x, y + 1, z)) { // a hollow, or the slope beside a way
      while (raised < 6 && bare(map.name(x, y - raised, z))) raised += 1;
      if (raised === 6 || far > 2 || (far > 1 && raised > 1)) return { what: "drop" };
      wipe(map, x, y, z); map.set(x, y, z, "snow_block"); // what is below it comes with the stone: put()
    }
    const found = look(x, y, z);
    if (map.name(x, y, z) === "grass_block") map.set(x, y, z, "snow_block"); // no green strip under a bridge or a door
    if (/garden|thing/.test(found.what) && GROUND.test(map.name(x, y, z) ?? "")) map.set(x, y, z, "snow_block");
    return { ...found, raised: Math.max(0, raised - 1) };
  }
  // What is there, for one who walks at the height y.
  function look(x, y, z) {
    const c = paved.get(key(x, z)); if (c) return { what: "way", step: c.step, kind: c.kind, block: null };
    if (within(OPEN, x, z)) return { what: "floor", block: map.name(x, y, z) };
    const on = map.name(x, y, z), over = there(map, x, y + 1, z);
    if (/water|bubble|ice$/.test(on ?? "")) return { what: "water", block: on };
    if (over && !SOFT.test(over) && !HUNG.test(over) && over !== "rail") {
      if (THING.test(over)) return { what: "thing", block: over };
      if (/_stairs$/.test(over)) { // the foot of a stair, a floor to go on, or a bench of stairs
        const [a, b] = DIR[map.get(x, y + 1, z)?.props?.facing ?? "north"], back = there(map, x + a, y + 1, z + b);
        return { what: paved.has(key(x - a, z - b)) && back && !bare(back) && !THING.test(back) && bare(there(map, x + a, y + 3, z + b)) ? "floor" : "thing", block: over };
      }
      if (/_(log|wood)$/.test(over)) for (let h = 2; h < 14; h += 1) if (/_leaves$|^pink_wool$|_stained_glass$/.test(there(map, x, y + h, z) ?? "")) return { what: "tree", block: over };
      return { what: EARTH.test(over) ? "bank" : "wall", block: over };
    }
    if (bare(on)) return { what: "drop", block: null };
    return { what: GROUND.test(on) ? "garden" : "floor", block: on };
  }

  // What the style is told about every block.
  function survey() {
    const seen = new Map(), glance = (x, y, z) => { const k = `${x},${y},${z}`; if (!seen.has(k)) { const s = sides?.get(key(x, z)); seen.set(k, s && Math.abs(s.y - y) < 2 && s.what ? s : look(x, y, z)); } return seen.get(k); };
    const crowned = (x, y, z) => { for (let h = 3; h < 26; h += 1) if (/^cherry_leaves$|^pink_wool$|^(pink|white)_stained_glass$/.test(map.name(x, y + h, z) ?? "")) return true; return false; };
    const common = ({ x, y, z }) => {
      const near = { wall: FAR, water: FAR, tree: FAR, door: Math.min(FAR, ...OPEN.map(([x0, x1, z0, z1]) => Math.max(x0 - x, x - x1, z0 - z, z - z1))) };
      for (let a = -4; a <= 4; a += 1) for (let b = -4; b <= 4; b += 1) { const { what } = glance(x + a, y, z + b), kind = what === "bank" ? "wall" : what, far = Math.max(Math.abs(a), Math.abs(b)); if (kind in near && kind !== "door" && far < near[kind]) near[kind] = far; }
      return { near, blossom: crowned(x, y, z), next: Object.fromEntries(Object.entries(DIR).map(([name, [a, b]]) => [name, glance(x + a, y, z + b)])), noise: (size = 4, salt = 0) => field(x, z, size, salt), chance: (salt = 0) => chance(x, 0, z, salt) };
    };
    for (const c of paved.values()) {
      const { x, y, z, way, kind, step } = c;
      const reach = (a, b, same) => { let n = 0, h = y; for (;;) { const m = paved.get(key(x + a * (n + 1), z + b * (n + 1))); if (!m || Math.abs(m.y - h) > 1 || (same && m.way !== way)) return n; h = m.y; n += 1; } };
      const [n, s, w, e] = NEXT.map(([a, b]) => reach(a, b)), arms = [n, s, w, e].filter((k) => k > 4).length, [sn, ss, sw, se] = NEXT.map(([a, b]) => reach(a, b, true));
      const run = step ? (/north|south/.test(step) ? "z" : "x") : sw + se < sn + ss ? "z" : sw + se > sn + ss ? "x" : null, across = run === "x" ? [sn, ss] : [sw, se];
      let edge = 1; for (; edge < 5; edge += 1) if (ROUND.some(([a, b]) => { const u = x + a * edge, v = z + b * edge; return !paved.has(key(u, v)) && !within(OPEN, u, v); })) break;
      const [a, b] = step ? DIR[step] : [0, 0], before = paved.get(key(x - a, z - b))?.step === step, after = paved.get(key(x + a, z + b))?.step === step;
      Object.assign(c, common(c), { edge, run, along: run === "x" ? x : z, wide: across[0] + across[1] + 1, across: (across[0] - across[1]) / 2, crossing: arms > 2, corner: arms === 2 && !(n > 4 && s > 4) && !(w > 4 && e > 4),
        mouth: NEXT.some(([i, j]) => { const m = paved.get(key(x + i, z + j)); return m && RANK[m.kind] < RANK[kind]; }), flight: !step ? null : before && after ? "middle" : before ? "top" : after ? "bottom" : "only" });
    }
    for (const s of sides?.values() ?? []) {
      const { x, z, cell } = s, at = (a, b) => paved.has(key(x + a, z + b));
      Object.assign(s, common(s), { run: cell.run, along: cell.run === "x" ? x : z, step: s.far === 1 ? cell.step : null, flight: s.far === 1 ? cell.flight : null, inner: (at(1, 0) || at(-1, 0)) && (at(0, 1) || at(0, -1)) });
    }
  }

  // How high a thing may stand at every spot, and why no higher.
  function limits() {
    for (const s of spotsOf) { let high = 0; while (high < 4 && !there(map, s.x, s.y + 1 + high, s.z)) high += 1; s.most = Math.min(high, s.far > 2 ? 1 : 4); s.why = high < 4 ? "no room" : s.far > 2 ? "the open snow" : null; }
    const low = (x, y, z, most, why) => { const s = sides.get(key(Math.round(x), Math.round(z))); if (s?.why !== undefined && Math.abs(y - s.y) < 2.6 && most < s.most) { s.most = most; s.why = why; } };
    const about = ([x, y, z], r, most, why) => { for (let a = -r; a <= r; a += 1) for (let b = -r; b <= r; b += 1) low(x + a, y, z + b, most, why); };
    // One has to come to these, and to see who stands there.
    for (const { door, villager } of HOUSES) { about(door.feet, 1, 0, "door"); about(villager.feet, 1, 0, "villager"); }
    for (const { feet } of [...WARPS, MINE.entrance, MINE.exit]) about(feet, 1, 0, "warp");
    about(OWNER.feet, 1, 0, "the owner");
    for (const at of [...LUCKY, ...PRESENTS.map((p) => p.at)]) about(at, 1, 0, "lucky block or present");
    for (const at of CAMPFIRES) about(at, 1, 0, "fire");
    for (const { feet } of ANIMALS) about(feet, 0, 0, "animal");
    for (const s of spotsOf) if (s.what === "thing" && (SEAT.test(s.block) || /_stairs$/.test(s.block))) for (const [a, b] of NEXT) low(s.x + a, s.y, s.z + b, 0, "seat");
    for (const { at: [x, y, z], face: [a, b] } of STANDS) for (let i = -1; i <= 1; i += 1) for (let k = 2; k <= 5; k += 1) low(x + b * i + a * k, y - 1, z + a * i + b * k, k < 4 ? 0 : 1, "glass case");
    for (const { at } of GUIDES) { about(at, 3, 1, "signpost"); about(at, 1, 0, "signpost"); }
    for (const { at } of FLAGS) about(at, 1, 0, "flag");
    // The ways to all of these over the snow, and the places where a street is less than three blocks wide.
    const cellsNow = [...paved.values()], goals = [...HOUSES.map(({ door }) => door.feet), ...[...WARPS, MINE.entrance, MINE.exit, OWNER].map(({ feet }) => feet), STAGE.drum, BELL.at];
    for (const [x, y, z] of goals) {
      let best = null; for (const c of cellsNow) { const d = Math.abs(c.x - x) + Math.abs(c.z - z); if (Math.abs(c.y - y) < 2.6 && d < (best?.d ?? 12)) best = { c, d }; }
      if (best) for (let t = 0; t <= 1; t += 0.5 / Math.max(1, best.d)) about([x + (best.c.x - x) * t, y, z + (best.c.z - z) * t], 1, 0, "the way to a place");
    }
    const flat = (x, z, y) => { const c = paved.get(key(x, z)); return c ? Math.abs(c.y - y) < 2 : within(OPEN, x, z); };
    for (const { x, y, z, kind } of cellsNow) if (kind !== "garden" && ![-1, 0, 1].some((i) => [-1, 0, 1].some((j) => [-1, 0, 1].every((a) => [-1, 0, 1].every((b) => flat(x + i + a, z + j + b, y)))))) about([x, y + 0.5, z], 1, 0, "a narrow place");
    // And to see these: nothing may come up into the line from the eye to the lower edge.
    const line = (eye, to, why) => { const n = Math.ceil(Math.hypot(to[0] - eye[0], to[2] - eye[2]) * 5); for (let i = 1; i < n; i += 1) { const [x, y, z] = eye.map((v, k) => v + ((to[k] - v) * i) / n), s = sides.get(key(Math.round(x), Math.round(z))); if (s?.why !== undefined && y > s.y) low(x, s.y, z, Math.max(0, Math.floor(y - s.y - 0.5)), why); } };
    const eyes = ([x, y, z]) => [x, y + 1.62, z], board = ({ at: [x, y, z], width, height, yaw }) => { const r = (yaw * Math.PI) / 180; return [-1, 0, 1].map((k) => [x + (Math.cos(r) * k * width) / 2, y - height / 2, z + (Math.sin(r) * k * width) / 2]); };
    for (const { sign, door, view } of HOUSES) for (const from of [door, view].filter(Boolean)) for (const to of board(sign)) line(eyes(from.feet), to, "sight");
    for (const from of [[1, 49.5, -10.4], [0, 49.5, -9], [2, 49.5, -9]]) for (const k of [-0.4, 0, 0.4]) line(eyes(from), [OWNER.feet[0] + k, OWNER.feet[1] + 0.4, OWNER.feet[2]], "sight of the owner");
    for (const { feet } of [SPAWN, ...HOUSES.filter(({ project }) => /sorevis|ayalito|ironlab|kartext/.test(project)).map(({ door }) => door)]) for (const to of board(COUNTDOWN)) line(eyes(feet), to, "sight of the clock");
  }

  // Rows along a way where a thing one block high may stand, for hedges and low walls.
  function stretches() {
    const good = (s) => s && s.far === 1 && s.what === "garden" && s.most > 0 && s.side && s.run && !s.step && !LAMPS.some(({ at }) => at[0] === s.x && at[2] === s.z);
    for (const s of spotsOf) {
      s.stretch = null; if (!good(s)) continue;
      const [a, b] = s.run === "x" ? [1, 0] : [0, 1], go = (d) => { let n = 0; for (;;) { const t = sides.get(key(s.x + a * d * (n + 1), s.z + b * d * (n + 1))); if (!good(t) || t.side !== s.side || t.y !== s.y) return n; n += 1; } };
      const before = go(-1); s.stretch = { at: before, long: before + go(1) + 1 };
    }
  }

  // One stone everywhere and clusters of the others, grown from seeds until each has its share.
  function patches(shares, { size: [least, most] = [3, 9], salt = 1, only = {} } = {}) {
    const [[first], ...rest] = Object.entries(shares), sum = Object.values(shares).reduce((a, b) => a + b, 0), stone = new Map(cellsOf.map((c) => [key(c.x, c.z), first]));
    rest.forEach(([state, share], i) => {
      let left = Math.round((cellsOf.length * share) / sum);
      const s = salt * 31 + i, may = (c, mine) => stone.get(key(c.x, c.z)) === first && (!only[state] || only[state](c)) && !ROUND.some(([a, b]) => { const k = key(c.x + a, c.z + b); return stone.get(k) === state && !mine.has(k); });
      for (const seed of [...cellsOf].sort((a, b) => chance(a.x, 1, a.z, s) - chance(b.x, 1, b.z, s))) {
        if (left < least) break;
        if (!may(seed, new Set())) continue;
        const want = Math.min(left, least + Math.floor(chance(seed.x, 2, seed.z, s) * (most - least + 1))), mine = new Set([key(seed.x, seed.z)]), patch = [seed];
        while (patch.length < want) {
          let best = null;
          for (const { x, z } of patch) for (const [a, b] of NEXT) {
            const c = paved.get(key(x + a, z + b)); if (!c || mine.has(key(c.x, c.z)) || !may(c, mine)) continue;
            const score = NEXT.filter(([i, j]) => mine.has(key(c.x + i, c.z + j))).length * 0.6 + chance(c.x, 3, c.z, s); // round rather than long
            if (!best || score > best.score) best = { c, score };
          }
          if (!best) break;
          mine.add(key(best.c.x, best.c.z)); patch.push(best.c);
        }
        if (patch.length < least) continue;
        for (const k of mine) stone.set(k, state);
        left -= patch.length;
      }
    });
    return ({ x, z }) => stone.get(key(x, z)) ?? first;
  }
}
const stairsOf = (stone) => `${stone.replace(/bricks$/, "brick")}_stairs`;

// The ground the ways come to: PORCH is the calm floor of the style.
function prepare(map) {
  const warm = (state, y) => (y < 53 && !/onsen/.test(state) ? state : `${state}[warm=true]`);
  for (const [x0, x1, y0, y1, z0, z1, what] of AWAY) map.fill([x0, y0, z0], [x1, y1, z1], (x, y, z) => (!what || what.test(map.name(x, y, z) ?? "") ? null : undefined));
  for (const [x0, x1, z0, z1, state, y, what] of FLOORS) map.fill([x0, y, z0], [x1, y, z1], (x, h, z) => {
    if (what && !what.test(map.name(x, h, z) ?? "")) return undefined;
    if (state !== "snow_block") map.sweep(x, z);
    return state === PORCH ? warm(FLOOR, y) : /stone_bricks/.test(state) ? warm(state, y) : state;
  });
  for (const [x0, x1, z0, z1, state] of FILLED) map.fill([x0, 46, z0], [x1, 48, z1], (x, y, z) => (map.name(x, y, z) ? undefined : y === 48 ? state : "stone"));
  for (const z of [16, 17]) map.set(-16, 50, z, "smooth_stone_slab"); // the parkour begins in one straight row
  for (let x = -21; x <= -16; x += 1) for (let z = 15; z <= 17; z += 1) map.sweep(x, z); // and its steps are seen: no snow on half of a tread
}

// After the last file of the map: does all of it still lie there, and is nothing on it? Then what was laid is written down for
// the checks (ways/laid.json, not in git).
export function clear(map) {
  const wrong = [], { paved, sides, stands } = laid;
  for (const { x, y, z, way, state, over } of paved.values()) {
    if (map.name(x, y, z) !== state) wrong.push(`${map.name(x, y, z)} at ${x}, ${y}, ${z} in place of the ${state} of "${way}"`);
    for (const h of [y + 1, y + 2]) { const n = there(map, x, h, z); if (n && n !== "light" && !HUNG.test(n) && !(h === y + 1 && n === over)) wrong.push(`${n} at ${x}, ${h}, ${z} on "${way}"`); }
  }
  for (const { x, y, z, way, over } of sides.values()) for (const [h, n] of (over ?? []).entries()) if (map.name(x, y + 1 + h, z) !== n) wrong.push(`${map.name(x, y + 1 + h, z)} at ${x}, ${y + 1 + h}, ${z} in place of ${n} beside "${way}"`);
  stop(wrong);
  const pick = (o, ...names) => Object.fromEntries(names.filter((n) => o[n] !== undefined && o[n] !== null).map((n) => [n, o[n]]));
  writeFileSync(new URL("./ways/laid.json", import.meta.url), JSON.stringify({
    style: picked, name: style.name, cells: [...paved.values()].map((c) => pick(c, "x", "y", "z", "kind", "way", "step", "edge", "run", "crossing", "state", "over")),
    spots: [...sides.values()].map((s) => pick(s, "x", "y", "z", "kind", "way", "far", "what", "most", "why", "raised", "state", "over")), stands
  }));
}

// ---- The shapes the game has no block for ----
const SIDES = ["down", "up", "north", "south", "west", "east"];
const box = (from, to, texture) => ({ from, to, faces: Object.fromEntries(SIDES.map((side) => [side, { texture: `#${texture}` }])) });
function models(map) {
  // The front of the wheat field, in the wall of the terrace.
  map.define("way_field", { textures: { stone: `block/${WALL}`, earth: "block/farmland_moist" }, elements: [{ from: [0, 0, 0], to: [16, 15, 16], faces: Object.fromEntries(SIDES.map((side) => [side, { texture: side === "up" ? "#earth" : "#stone" }])) }] });
  shrine(map);
  petals(map);
  style.models?.((name, model) => { if (!name.startsWith("way_")) throw new Error(`the name of a shape of the ways begins with "way_", not ${name}`); map.define(name, model); });
}

// What fell from a cherry on the snow: three ways of lying, on snow of two depths (as src/world.js lays it). The catalogue of
// the plot (src/creative.js) has one of them too.
const FALLEN = {
  a: [[2, 3, "pink"], [6.4, 1.6, "pale"], [11, 6.4, "pink"], [4.6, 12, "pink"]],
  b: [[12.4, 2.6, "pink"], [3.6, 7, "pink"], [8.6, 9.4, "pale"], [13, 13.2, "pink"], [6.2, 14, "pink"]],
  c: [[7.4, 4, "pink"], [2.6, 11.4, "pale"], [10.6, 12, "pink"]]
};
function petals(map) {
  for (const [suffix, y] of [["", 2], ["_deep", 4]]) for (const [kind, list] of Object.entries(FALLEN)) map.define(`ny_petals_${kind}${suffix}_carpet`, {
    textures: { snow: "block/snow", pink: "block/pink_concrete_powder", pale: "block/white_wool" }, elements: [box([0, 0, 0], [16, y, 16], "snow"), ...list.map(([x, z, t]) => box([x, y, z], [x + 1.4, y + 0.3, z + 1.2], t))]
  });
}

// ---- Lights that belong to other things ----
function lights(map) {
  // Where the four bridges of the pavilion come down, a lantern on each end post of the rails: from the top of a bridge the two
  // show where the street begins. A stone lantern head hid the clock from the doors of Sorevis and Ayalito (work/check-views.mjs),
  // and the north post of the west bridge stands right before the eyes of whoever comes out of Sorevis: it keeps its pot. The
  // south one stays bare: behind it is the signpost, with a lamp of its own.
  for (const [x, z] of [[-1, -8], [3, -8], [-1, 16], [3, 16], [13, 2], [13, 6], [-11, 6]]) {
    if (map.name(x, 52, z) !== "potted_azalea_bush" || map.name(x, 51, z) !== "red_terracotta") throw new Error(`the end post of a bridge has changed at ${x}, ${z}: ${map.name(x, 52, z)} on ${map.name(x, 51, z)}`);
    map.set(x, 52, z, x === -11 ? null : "lantern");
  }
  // On the low wall beside the steps to the parkour. The bush over the north edge of those steps stays: without it the way finder
  // sends walkers along that edge, into the roof post at head height.
  for (const [x, y, z] of [[-17, 53, 18], [-20, 54, 18]]) {
    if (map.name(x, y, z) || !map.name(x, y - 1, z)) throw new Error(`no wall for a lantern at ${x}, ${y}, ${z}`);
    map.set(x, y, z, "lantern");
  }
  // On every third post of the rail along the walk behind the club, as far as it goes.
  for (let z = -47; z <= -41; z += 3) if (/fence$/.test(map.name(11, 52, z) ?? "") && !map.name(11, 53, z)) map.set(11, 53, z, "lantern");
}

// ---- The gate and the steps of the range ----
// Under the gate stood a pillar of two stones over a hole, and beside it a stone at the height of a head over a gap: the steps
// are three blocks wide now, and the bank beside them is whole.
function range(map) {
  for (const [x, y, z] of [[8, 50, -37], [8, 51, -37], [8, 50, -38], [8, 51, -38], [8, 51, -39], [8, 50, -39], [9, 50, -39]]) map.set(x, y, z, null);
  for (const [x, y, z] of [[8, 52, -39], [8, 52, -40], [8, 53, -40], [8, 52, -41], [8, 53, -41]]) if (map.name(x, y, z)) throw new Error(`no room on the steps at ${x}, ${y}, ${z}: ${map.name(x, y, z)}`);
  map.set(7, 50, -38, "stone_bricks");
  for (let x = 8; x <= 10; x += 1) map.set(x, 50, -41, "stone"); // under the second step
}

// ---- Places to stop beside a way ----
function spots(map) {
  const put = (x, z, what, y = 50) => { if (!bare(there(map, x, y, z)) || !map.name(x, y - 1, z)) throw new Error(`no room for ${what} at ${x}, ${y}, ${z}: ${there(map, x, y, z)}`); stand(map, x, y, z, what); };
  // On the west street, under the bank of the pavilion: a red bench that looks at the houses.
  put(-8, -4, "ny_bench_left[facing=west]"); put(-8, -3, "ny_bench_right[facing=west]");
  // A bench that looks at the ice, and in the bay across the street a dwarf pine.
  put(11, -10, "ny_bench_left[facing=north]"); put(10, -10, "ny_bench_right[facing=north]");
  // One that looks at the tree from the south-west.
  bench(map, [7, 50, -22], [8, -22], "south");
  // At the foot of the stair of Genesis a small shrine on a stone with a snowy shrub beside it, and in the corner beside the
  // barrel a drinks machine.
  put(21, -10, "chiseled_stone_bricks"); put(21, -10, "ny_hokora[facing=west]", 51); put(21, -11, "spruce_leaves[persistent=true]");
  put(21, -12, "wa_vending_cream_low[facing=south]"); map.set(21, 51, -12, "wa_vending_cream_top[facing=south]");
}
// A little shrine by the road for the god of the place, on a stone: a house of boards with a tiled roof full of snow, dark
// inside with a round mirror, a rope of straw and paper over the opening. It faces south.
function shrine(map) {
  const step = (y, z0, z1, x0 = 1, x1 = 15) => [box([x0, y, z0], [x1, y + 1.2, z1], "tile"), box([x0 + 0.2, y + 1.2, z0 + 0.2], [x1 - 0.2, y + 1.7, z1 - 0.2], "snow")];
  map.define("ny_hokora", { textures: { boards: "block/spruce_planks", dark: "block/dark_oak_planks", tile: "block/deepslate_tiles", snow: "block/snow", straw: "block/hay_block_side", white: "block/white_wool", inside: "block/black_concrete", gold: "block/gold_block" }, elements: [
    box([2.5, 0, 3], [13.5, 1.2, 14], "dark"), box([3.5, 1.2, 4], [12.5, 9.6, 12.6], "boards"), box([5, 1.2, 12.6], [11, 8.2, 12.8], "inside"), box([7, 3, 12.7], [9, 5, 12.9], "gold"),
    box([3, 1.2, 12.4], [4.2, 9.6, 13.6], "dark"), box([11.8, 1.2, 12.4], [13, 9.6, 13.6], "dark"), box([2.6, 8.8, 12.4], [13.4, 9.8, 13.8], "dark"),
    box([4, 7.6, 13.6], [12, 8.3, 14.2], "straw"), box([5.6, 5.8, 13.9], [6.4, 7.6, 14.1], "white"), box([9.6, 5.8, 13.9], [10.4, 7.6, 14.1], "white"),
    ...step(9.6, 1, 15.8), ...step(10.8, 3, 13.8, 1.4, 14.6), ...step(12, 5, 11.8, 1.8, 14.2), box([1.6, 13.2, 6.8], [14.4, 14.4, 10], "dark"), box([2, 14.4, 7.2], [14, 14.9, 9.6], "snow")
  ] });
}
