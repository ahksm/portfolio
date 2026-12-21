// The ways between the places, laid after everything that stands beside them. The main street, the ring round the pavilion, the
// west street and the east one are garden walks (walks() below): long pale slabs in one regular bond, a dark edge flush with
// them, snow at one height beside them and stone lanterns behind the edge; WALKS is their plan, block by block, and nothing may
// stand on it. The small ways beyond them (the alley to the range, the yard of the mine gate, the boardwalk, the wood) keep a
// ground of their own, room to pass and lights.
// work/check-props.mjs and work/check-ways.mjs measure the room; the stalls and lanterns of the square are in 84-square.mjs,
// the lantern path to the hot spring in 87-garden.mjs. The ground of the cinema and of its booth is 89-cinema.mjs's.
import { MINE } from "../../src/places.js";
import { bench, chance } from "../map-lib.mjs";
import { stand } from "./01-street.mjs";

const SIDES = ["down", "up", "north", "south", "west", "east"];
const box = (from, to, texture) => ({ from, to, faces: Object.fromEntries(SIDES.map((side) => [side, { texture: `#${texture}` }])) });
const turned = (element, angle) => ({ ...element, rotation: { origin: [8, 0, 8], axis: "y", angle } });

// What a way may be laid over: earth, snow and loose stone, never the floor or the wall of a house.
const GROUND = /^(grass_block|dirt|coarse_dirt|podzol|rooted_dirt|snow_block|moss_block|gravel|clay|mud|packed_mud|stone|andesite|polished_andesite|cobblestone|mossy_cobblestone|tuff|smooth_stone|diorite|polished_diorite|granite|cyan_terracotta|cracked_stone_bricks)$/;
const SOFT = /^(short_grass|tall_grass|fern|dandelion|poppy|azure_bluet|oxeye_daisy|.*_tulip|cornflower|allium|snow)$/;

// Patches instead of salt and pepper: neighbours mostly get the same stone (as in 87-garden.mjs).
const patches = (weights, salt) => {
  const list = Object.entries(weights), sum = list.reduce((s, [, w]) => s + w, 0);
  return (x, y, z) => {
    let r = (chance(x >> 1, y >> 1, z >> 1, salt) * 0.62 + chance(x, y, z, salt + 1) * 0.38) * sum;
    for (const [state, w] of list) { r -= w; if (r < 0) return state; }
    return list[0][0];
  };
};
// Clusters along the way instead of salt and pepper: list is [[state, share], ...] from the smoothest stone to the roughest.
// A noise stretched along the way lays them in blobs and strips that follow it, leaning to the rough end towards the edges
// (worn smooth in the middle where the feet go, cracked and mossy at the sides), and the shares are cut exactly: one stone
// leads, one follows, one is the accent. cells: [x, z, d, along, across] as band() gives them; r: where the edge is.
function worn(cells, list, { salt, r, long = 3.6, wide = 1.3, edge = 0.5, grain = 0.12 }) {
  const scored = cells.map(([x, z, , along, across]) => [`${x},${z}`, noise(along / long + salt * 3.7, across / wide - salt * 1.3, 1) * (1 - grain) + chance(x, 21, z, salt) * grain + edge * Math.min(1, Math.abs(across) / r)]);
  scored.sort((a, b) => a[1] - b[1]);
  const sum = list.reduce((s, [, w]) => s + w, 0), out = new Map();
  let i = 0, share = 0;
  for (const [state, w] of list) { share += w / sum; for (; i < Math.round(share * scored.length); i += 1) out.set(scored[i][0], state); }
  return out;
}
// Every column within r of a line through [x, z] points: [x, z, distance to the line, how far along it, which side (+ left)].
function band(points, r) {
  const cells = new Map();
  let from = 0;
  for (let i = 0; i + 1 < points.length; i += 1) {
    const [[x0, z0], [x1, z1]] = [points[i], points[i + 1]], dx = x1 - x0, dz = z1 - z0, long = Math.hypot(dx, dz) || 1;
    for (let x = Math.floor(Math.min(x0, x1) - r); x <= Math.max(x0, x1) + r; x += 1) for (let z = Math.floor(Math.min(z0, z1) - r); z <= Math.max(z0, z1) + r; z += 1) {
      const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (long * long))), d = Math.hypot(x - x0 - t * dx, z - z0 - t * dz);
      const side = Math.sign((x - x0) * dz - (z - z0) * dx) || 1;
      if (d <= r && !(cells.get(`${x},${z}`)?.[2] <= d)) cells.set(`${x},${z}`, [x, z, d, from + t * long, side * d]);
    }
    from += long;
  }
  return [...cells.values()];
}
// Ground at y with room over it to walk; what grows on it goes.
const open = (map, x, y, z) => GROUND.test(map.name(x, y, z) ?? "") && [1, 2].every((h) => !map.name(x, y + h, z) || SOFT.test(map.name(x, y + h, z)));
// The ground of a column near y, or null where a house or a thing stands.
const ground = (map, x, z, y) => [y, y - 1, y + 1].find((h) => open(map, x, h, z)) ?? null;
const lay = (map, x, y, z, state) => { map.set(x, y, z, state); if (SOFT.test(map.name(x, y + 1, z) ?? "")) map.set(x, y + 1, z, null); };
// What is paved here; the snow of the walks keeps off it.
const PAVED = new Set();
// Swept: no snow on it. Over y 52 the world keeps only what says so bare (src/world.js), so the stone says warm=true there.
const pave = (map, x, y, z, state) => { lay(map, x, y, z, y < 53 ? state : /\]$/.test(state) ? state.replace(/\]$/, ",warm=true]") : `${state}[warm=true]`); map.sweep(x, z); PAVED.add(`${x},${z}`); };
const PETALS = ["north", "east", "south", "west"];
// A stone lantern of the garden's kind (87-garden.mjs): a post of wall and the head with the light.
const toro = (map, x, y, z) => { map.set(x, y, z, "andesite_wall"); map.set(x, y + 1, z, "toro_head"); };
// The tall one of shrine approaches: a carved foot, a post and the head, as high as a man, so that the line of them shows the
// street from its far end.
const ishidoro = (map, x, y, z) => { stand(map, x, y, z, "chiseled_stone_bricks"); map.set(x, y + 1, z, "andesite_wall"); map.set(x, y + 2, z, "toro_head"); };
// Things beside a way go only where nothing stands yet; a mistake in a list of places stops the build.
const free = (map, x, y, z, high = 2) => { for (let h = 0; h < high; h += 1) if (map.name(x, y + h, z) && !SOFT.test(map.name(x, y + h, z))) return false; return true; };
const room = (map, x, z, y, what, high = 2) => {
  const h = ground(map, x, z, y);
  if (h === null || !free(map, x, h + 1, z, high)) throw new Error(`no room for ${what} at ${x}, ${z}: ${h === null ? "no ground" : `${map.name(x, h + 1, z)}, ${map.name(x, h + 2, z)}`}`);
  return h + 1;
};

// ---- What the game has no block for. Models face south (towards +z); [facing=...] turns them. ----
// A stepping stone lies on the snow: every one brings its own patch of snow, as deep as the snow the world lays round it, and
// stands out of it. A whole block of stone sank below the snow and looked like a hole. They are carpets: one walks over them
// as over the snow.
// How deep the snow lies on open ground there, 2 or 4 pixels: src/world.js decides it with this noise (copied, it is not
// exported); with the same depth no edge shows round a stone.
function noise(x, z, scale) {
  const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const fx = x / scale, fz = z / scale, ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz;
  const a = hash(ix, iz) * (1 - u) + hash(ix + 1, iz) * u, b = hash(ix, iz + 1) * (1 - u) + hash(ix + 1, iz + 1) * u;
  return a * (1 - v) + b * v;
}
const deep = (x, z) => (noise(x, z, 5) > 0.55 ? "_deep" : "");
const STONES = {
  a: ["polished_andesite", (y) => [box([2.4, 0, 3.2], [13.6, y + 2.4, 12.8], "stone"), box([3.6, 0, 2], [12.4, y + 2.2, 14], "stone")]],
  b: ["andesite", (y) => [turned(box([1.2, 0, 4.6], [14.8, y + 2.2, 11.4], "stone"), 22.5), turned(box([2.6, 0, 3.4], [13.4, y + 2, 12.6], "stone"), 22.5)]],
  c: ["smooth_stone", (y) => [box([1.4, 0, 1.6], [9.6, y + 2.4, 9.4], "stone"), box([2.2, 0, 1], [8.8, y + 2.2, 10], "stone"), box([9.4, 0, 9.6], [14.6, y + 1.8, 14.4], "stone")]],
  d: ["polished_andesite", (y) => [box([1.6, 0, 2.4], [14.4, y + 2.4, 13.6], "stone"), box([2.8, 0, 1.4], [13.2, y + 2.2, 14.6], "stone")]]
};
// A few petals fallen from a cherry: on the snow (three ways of lying), and on a stone.
const PETAL = (x, z, y, texture) => box([x, y, z], [x + 1.4, y + 0.3, z + 1.2], texture);
const FALLEN = {
  a: [[2, 3, "pink"], [6.4, 1.6, "pale"], [11, 6.4, "pink"], [4.6, 12, "pink"]],
  b: [[12.4, 2.6, "pink"], [3.6, 7, "pink"], [8.6, 9.4, "pale"], [13, 13.2, "pink"], [6.2, 14, "pink"]],
  c: [[7.4, 4, "pink"], [2.6, 11.4, "pale"], [10.6, 12, "pink"]]
};
function models(map) {
  const colours = { snow: "block/snow", pink: "block/pink_concrete_powder", pale: "block/white_wool" };
  for (const [suffix, y] of [["", 2], ["_deep", 4]]) {
    const snow = box([0, 0, 0], [16, y, 16], "snow");
    for (const [kind, [stone, parts]] of Object.entries(STONES)) map.define(`ny_tobi_${kind}${suffix}_carpet`, { textures: { ...colours, stone: `block/${stone}` }, elements: [snow, ...parts(y), ...(kind === "d" ? FALLEN.a.map(([x, z, t]) => PETAL(x + 1, z + 1, y + 2.4, t)) : [])] });
    for (const [kind, petals] of Object.entries(FALLEN)) map.define(`ny_petals_${kind}${suffix}_carpet`, { textures: colours, elements: [snow, ...petals.map(([x, z, t]) => PETAL(x, z, y, t))] });
  }
  // A little shrine by the road for the god of the place, on a stone: a house of boards with a tiled roof full of snow, dark
  // inside with a round mirror, a rope of straw and paper over the opening.
  const step = (y, z0, z1, x0 = 1, x1 = 15) => [box([x0, y, z0], [x1, y + 1.2, z1], "tile"), box([x0 + 0.2, y + 1.2, z0 + 0.2], [x1 - 0.2, y + 1.7, z1 - 0.2], "snow")];
  map.define("ny_hokora", { textures: { boards: "block/spruce_planks", dark: "block/dark_oak_planks", tile: "block/deepslate_tiles", snow: "block/snow", straw: "block/hay_block_side", white: "block/white_wool", inside: "block/black_concrete", gold: "block/gold_block" }, elements: [
    box([2.5, 0, 3], [13.5, 1.2, 14], "dark"), box([3.5, 1.2, 4], [12.5, 9.6, 12.6], "boards"), box([5, 1.2, 12.6], [11, 8.2, 12.8], "inside"), box([7, 3, 12.7], [9, 5, 12.9], "gold"),
    box([3, 1.2, 12.4], [4.2, 9.6, 13.6], "dark"), box([11.8, 1.2, 12.4], [13, 9.6, 13.6], "dark"), box([2.6, 8.8, 12.4], [13.4, 9.8, 13.8], "dark"),
    box([4, 7.6, 13.6], [12, 8.3, 14.2], "straw"), box([5.6, 5.8, 13.9], [6.4, 7.6, 14.1], "white"), box([9.6, 5.8, 13.9], [10.4, 7.6, 14.1], "white"),
    ...step(9.6, 1, 15.8), ...step(10.8, 3, 13.8, 1.4, 14.6), ...step(12, 5, 11.8, 1.8, 14.2), box([1.6, 13.2, 6.8], [14.4, 14.4, 10], "dark"), box([2, 14.4, 7.2], [14, 14.9, 9.6], "snow")
  ] });
}

const fallen = (x, z, salt) => `ny_petals_${"abc"[Math.floor(chance(x, 12, z, salt) * 3)]}${deep(x, z)}_carpet[facing=${PETALS[Math.floor(chance(x, 13, z, salt) * 4)]}]`;

// Stepping stones: one in every block along the line, now a little to the left, now to the right, each a stone of its own
// with snow round it. keep(x, z) says where they may lie; petal: how many of the blocks beside them get fallen petals.
function stepping(map, points, y, { keep = () => true, petal = 0, salt = 0 }) {
  const kinds = Object.keys(STONES).filter((k) => k !== "d"), turns = ["north", "east", "south", "west"], laid = new Set();
  let total = 0;
  const legs = points.slice(1).map((b, i) => { const a = points[i], long = Math.hypot(b[0] - a[0], b[1] - a[1]); total += long; return [a, b, long]; });
  for (let t = 0, k = 0; t <= total + 0.01; t += 0.8, k += 1) {
    let left = t, leg = legs[0];
    for (const l of legs) { leg = l; if (left <= l[2]) break; left -= l[2]; }
    const [[x0, z0], [x1, z1], long] = leg, f = Math.min(1, left / long), dx = (x1 - x0) / long, dz = (z1 - z0) / long;
    const side = (k % 2 ? 0.34 : -0.34) + (chance(k, 7, 0, salt) - 0.5) * 0.2;
    const x = Math.round(x0 + (x1 - x0) * f - dz * side), z = Math.round(z0 + (z1 - z0) * f + dx * side);
    if (laid.has(`${x},${z}`) || !keep(x, z)) continue;
    const h = ground(map, x, z, y);
    if (h === null || map.name(x, h + 1, z)) continue;
    laid.add(`${x},${z}`);
    const kind = petal && chance(x, 8, z, salt) < petal * 0.5 ? "d" : kinds[Math.floor(chance(x, 6, z, salt) * kinds.length)];
    stand(map, x, h + 1, z, `ny_tobi_${kind}${deep(x, z)}_carpet[facing=${turns[Math.floor(chance(x, 9, z, salt) * 4)]}]`);
  }
  if (petal) for (const [x, z, d] of band(points, 2.2)) {
    if (d < 0.8 || laid.has(`${x},${z}`) || !keep(x, z) || chance(x, 5, z, salt + 1) > petal) continue;
    const h = ground(map, x, z, y);
    if (h !== null && !map.name(x, h + 1, z) && /grass_block|snow_block/.test(map.name(x, h, z))) stand(map, x, h + 1, z, fallen(x, z, salt));
  }
  return laid.size;
}

// A lamp hidden in the snow (glowstone under a white carpet) showed as a white tile in the middle of the stones; the lanterns
// beside the way give the light now.
const unlamp = (map, x, y, z) => { for (const h of [y, y - 1]) if (map.name(x, h, z) === "glowstone" && map.name(x, h + 1, z) === "white_carpet") { map.set(x, h + 1, z, null); map.set(x, h, z, "snow_block"); } };

// A trodden path: swept in the middle, frayed into the snow at its edges, where moss and stones show through.
// stuff(x, y, z) is the ground of a place; r is half the width; keep(x, z) says where it may be laid.
// plan: [[state, share], ...] from the smoothest to the roughest, laid in clusters along the trail (worn()) instead of stuff.
function trail(map, points, y, r, { stuff, edge = stuff, plan = null, keep = () => true, salt = 0 }) {
  const cells = band(points, r + 0.7).filter(([x, z]) => keep(x, z));
  const laid = plan && worn(cells, plan, { salt, r: r + 0.7, edge: 0.6 });
  for (const [x, z, d] of cells) {
    unlamp(map, x, y, z);
    const h = ground(map, x, z, y);
    if (h === null) continue;
    const fray = chance(x, 9, z, salt), at = laid ? () => laid.get(`${x},${z}`) : null;
    if (d <= r - 0.3) pave(map, x, h, z, at ? at() : stuff(x, h, z));
    else if (fray < (r + 0.7 - d) / 1.2) pave(map, x, h, z, at ? at() : (d > r ? edge : stuff)(x, h, z));
  }
  return cells;
}

export default function ways(map) {
  models(map);
  cinema(map);
  alley(map);
  yard(map);
  range(map);
  genesis(map);
  wood(map);
  parkour(map);
  rest(map);
  tree(map);
  walks(map);
  bridges(map);
}

// ---- Where the four bridges of the pavilion come down: a lantern on each end post of the rails ----
// The floor and the rails of the pavilion hide the streets below it; from the top of a bridge its two lanterns show where the
// street begins. A stone lantern head was tried first: on the west and east bridges it hid the clock from the doors of Sorevis
// and Ayalito (work/check-views.mjs). The small lantern of the game hides less, but the north post of the west bridge stands
// right before the eyes of whoever comes out of Sorevis and looks up at the clock: that post keeps its pot.
function bridges(map) {
  const ENDS = [[-1, -8], [3, -8], [-1, 16], [3, 16], [13, 2], [13, 6], [-11, 6]];
  for (const [x, z] of ENDS) {
    if (map.name(x, 52, z) !== "potted_azalea_bush" || map.name(x, 51, z) !== "red_terracotta") throw new Error(`the end post of a bridge has changed at ${x}, ${z}: ${map.name(x, 52, z)} on ${map.name(x, 51, z)}`);
    map.set(x, 52, z, "lantern");
  }
}

// ---- On from the booth to the cinema: stepping stones in the snow, between the back of the sweet wine stall and the bank ----
// From the main street to the booth it is a walk of gravel (walks() below). The yard of the booth (x -12..-8, z -28..-23) and
// what is north of z -33 are the cinema's own (89-cinema.mjs): the stones stop at their edges.
function cinema(map) {
  const theirs = (x, z) => (x >= -12 && x <= -8 && z >= -28 && z <= -23) || z < -32;
  const bank = stepping(map, [[-9.4, -29.2], [-10.8, -30.8], [-11.6, -32.6]], 49, { keep: (x, z) => !theirs(x, z), petal: 0.45, salt: 404 });
  if (bank < 3) throw new Error(`the stones to the cinema did not find their ground: ${bank}`);
  toro(map, -14, room(map, -14, -30, 49, "a lantern"), -30); // on the bank across from the stall's back
  // Petals blown from the cherry over the bank, along its foot.
  for (let z = -32; z <= -28; z += 1) for (const x of [-14, -13]) {
    if (chance(x, 11, z, 405) > 0.55 || map.name(x, 50, z) || !/grass_block|snow_block/.test(map.name(x, 49, z) ?? "")) continue;
    stand(map, x, 50, z, fallen(x, z, 405));
  }
}

// ---- From the street to the gate of the snowball range: a trodden earth path under the crown of the New Year tree ----
// Earth and path blocks, swept, frayed into the snow where moss shows; a bench in the bay facing the tree.
// Trodden path blocks down its middle (they lie a little lower than the earth round them and keep no snow), packed earth and
// mud beside them, needles of the tree and old stones where it frays into the snow. It begins at the round of the tree.
function alley(map) {
  const keep = (x, z) => x >= 8 && z <= -29 && z >= -36;
  trail(map, [[8.4, -29.2], [8.4, -33], [8.3, -35.4], [9, -36.4]], 49, 1.3, { plan: [["dirt_path", 42], ["coarse_dirt", 24], ["packed_mud", 14], ["podzol", 12], ["mossy_cobblestone", 8]], keep, salt: 433 });
  bench(map, [10, room(map, 10, -32, 49, "the bench"), -32], [11, -32], "north");
}

// ---- The yard of the mine gate: mud bricks where the carts go, from the ring to MINE.entrance ----
// Packed mud round them, rough earth and roots where it frays into the snow, in patches that follow the way (a mix block by
// block was mush). The ring ends it with a line of its own dark edge, south of that nothing of this ground is left.
function yard(map) {
  const plan = [["mud_bricks", 30], ["packed_mud", 42], ["coarse_dirt", 16], ["rooted_dirt", 12]], keep = (x, z) => x >= 13 && x <= 20 && z >= -17 && z <= -12;
  trail(map, [[15.5, -11], [14.8, -12.6]], 49, 1.4, { plan, keep, salt: 453 });
  const [gx, , gz] = MINE.entrance.feet;
  trail(map, [[15.5, -11], [16.8, -12.4], [gx + 0.4, gz]], 49, 1.6, { plan, keep, salt: 457 });
}

// ---- To the snowball range: the boardwalk on the rim behind the club ----
function range(map) {
  // The steps up from the square were two blocks wide beside a pit; now three.
  const step = (x, y, z, from) => { const s = map.get(from[0], y, from[2]); map.set(x, y, z, `${s.name}${s.props ? `[${Object.entries(s.props).map(([k, v]) => `${k}=${v}`).join(",")}]` : ""}`); };
  map.set(8, 51, -39, null); step(8, 50, -39, [9, 50, -39]);
  step(8, 50, -40, [9, 50, -40]);
  map.set(8, 50, -41, "spruce_planks"); step(8, 51, -41, [9, 51, -41]);
  for (const [x, y, z] of [[8, 52, -39], [8, 52, -40], [8, 53, -40], [8, 52, -41], [8, 53, -41]]) if (map.name(x, y, z)) throw new Error(`no room on the steps at ${x}, ${y}, ${z}: ${map.name(x, y, z)}`);
  // Where that third lane begins, under the gate, stood a pillar of two stones over a hole, and beside it a stone at the height
  // of a head over a gap: the floor goes on under the pillar, and the bank beside it is whole.
  if (map.name(8, 50, -38) !== "cracked_stone_bricks") throw new Error("the foot of the steps has changed"); // the hole under it may be filled already (88-holes)
  map.set(8, 49, -38, "polished_andesite"); map.set(8, 50, -38, null); map.set(8, 51, -38, null); map.set(7, 50, -38, "stone_bricks");
  // Planks along the rail, a beam at their edge, old stones against the club's wall; swept, so that the boards show.
  // The old stones lie in runs along the wall, cobbles, then mossy ones where the wall keeps the wet, then a worn one.
  const stones = (x, y, z) => { const n = noise(z / 2.4 + 41.1, x, 1); return n < 0.45 ? "cobblestone" : n < 0.72 ? "mossy_cobblestone" : "andesite"; };
  for (let z = -51; z <= -42; z += 1) for (let x = 7; x <= 10; x += 1) {
    const y = 51;
    if (!open(map, x, y, z) && !/planks$/.test(map.name(x, y, z) ?? "")) continue;
    map.set(x, y, z, x >= 9 ? "spruce_planks" : x === 8 ? "stripped_spruce_log[axis=z]" : stones(x, y, z));
    map.sweep(x, z);
  }
  // A seat against the club's wall halfway along, out of the three blocks of boards.
  if ([-45, -44].some((z) => map.name(7, 52, z))) throw new Error("no room for the seat on the boardwalk");
  bench(map, [7, 52, -45], [7, -44], "west");
  // A lamp on every third post of the rail, as far as it goes.
  for (let z = -47; z <= -41; z += 3) if (/fence$/.test(map.name(11, 52, z) ?? "") && !map.name(11, 53, z)) map.set(11, 53, z, "lantern");
}

// ---- Up to Genesis: a stair of stone between rock and a wall, with stone lanterns on its low side ----
function genesis(map) {
  // The top of the ground in a column, under branches and what grows.
  const floor = (x, z, y = 60) => { while (y > 45 && (!map.name(x, y, z) || /_leaves$|^pink_wool$|_stained_glass$|_petals$/.test(map.name(x, y, z)) || SOFT.test(map.name(x, y, z)))) y -= 1; return y; };
  // Stone lanterns on the ledge beside the steps, between the one that stood there (x 31) and the foot of the stair.
  for (const x of [26, 28]) {
    const y = floor(x, -5, 56);
    if (map.name(x, y + 1, -5) || map.name(x, y + 2, -5)) throw new Error(`no room for a lantern at ${x}, ${y + 1}, -5`);
    toro(map, x, y + 1, -5);
  }
  // A drinks machine in the corner at the foot of the stair, beside the barrel, facing the way.
  if (map.name(21, 50, -12) || map.name(21, 51, -12)) throw new Error("no room for the drinks machine at the foot of the stair");
  map.set(21, 50, -12, "wa_vending_cream_low[facing=south]"); map.set(21, 51, -12, "wa_vending_cream_top[facing=south]");
}

// ---- To the portal, the hot spring and the music: the path through the wood between the free house and the hut ----
// It was two blocks wide with a gap beside it; the gap is filled and the path is three. It was earth and needles like the
// ground of the wood round it, and nobody saw a path; now it is laid with rounds sawn from logs, set in a bed of needles
// now two to a row, now one in the middle, leaves blown into the gaps.
function wood(map) {
  const earth = patches({ coarse_dirt: 4, podzol: 3, rooted_dirt: 1, gravel: 2, packed_mud: 1 }, 421), mulch = patches({ podzol: 3, coarse_dirt: 2, rooted_dirt: 1 }, 423);
  const ROUNDS = ["spruce_log", "spruce_log", "oak_log", "birch_log", "dark_oak_log"];
  for (let z = 16; z <= 22; z += 1) {
    for (const y of [49, 50]) if (!map.name(16, y, z) || /^ladder/.test(map.name(16, y, z))) map.set(16, y, z, "dirt");
    if (z === 16) { map.set(16, 51, z, map.name(17, 51, 16) === "spruce_stairs" ? "spruce_stairs[facing=south]" : earth(16, 51, z)); continue; }
    if (!map.name(16, 51, z) || GROUND.test(map.name(16, 51, z))) lay(map, 16, 51, z, `${earth(16, 51, z)}[warm=true]`);
  }
  let rounds = 0;
  for (let z = 17; z <= 24; z += 1) for (let x = 16; x <= 18; x += 1) {
    if (!GROUND.test(map.name(x, 51, z) ?? "") || map.name(x, 52, z) && !/leaf_litter/.test(map.name(x, 52, z))) continue;
    const round = z % 2 ? x === 17 : x !== 17;
    map.set(x, 52, z, null);
    map.set(x, 51, z, round ? `${ROUNDS[Math.floor(chance(x, 8, z, 424) * ROUNDS.length)]}[axis=y]` : mulch(x, 51, z)); map.sweep(x, z);
    rounds += round;
  }
  if (rounds < 9) throw new Error(`the log rounds of the wood path found ${rounds} places`);
  for (let z = 14; z <= 24; z += 1) for (const x of [16, 18]) {
    const y = z < 16 ? 50 : 51;
    if (map.name(x, y + 1, z) || !GROUND.test(map.name(x, y, z) ?? "") || chance(x, 5, z, 422) > 0.35) continue;
    map.set(x, y + 1, z, `leaf_litter[segment_amount=${1 + Math.floor(chance(x, 6, z, 422) * 3)},facing=${PETALS[Math.floor(chance(x, 7, z, 422) * 4)]}]`);
  }
  for (const [x, y, z] of [[16, 52, 17], [16, 53, 17], [16, 52, 20], [16, 53, 20], [16, 52, 21]]) if (map.name(x, y, z) && !/leaf_litter/.test(map.name(x, y, z))) throw new Error(`the path is not free at ${x}, ${y}, ${z}: ${map.name(x, y, z)}`);
}

// ---- The steps up to the parkour: lanterns on the low wall beside them ----
// The bush over the north edge of the steps stays: without it the way finder sends walkers along that edge, into the roof post at head height.
function parkour(map) {
  for (const [x, y, z] of [[-17, 53, 18], [-20, 54, 18]]) {
    if (map.name(x, y, z) || !map.name(x, y - 1, z)) throw new Error(`no wall for a lantern at ${x}, ${y}, ${z}`);
    map.set(x, y, z, "lantern");
  }
}

// ---- Places to stop on the way, in the bays beside it, never in its three blocks ----
function rest(map) {
  const put = (x, z, what, y = 49, high = 1) => stand(map, x, room(map, x, z, y, what, high), z, what);
  // On the west street, in the bay under the bank of the pavilion: a red bench that looks at the houses.
  put(-8, -5, "ny_bench_left[facing=west]"); put(-8, -4, "ny_bench_right[facing=west]");
  // Between the ring and the ice a bench that looks at the ice, and in the bay across the ring a dwarf pine beside the snowman.
  put(9, -12, "ny_bench_left[facing=north]"); put(8, -12, "ny_bench_right[facing=north]");
  map.fill([9, 50, -5], [9, 51, -5], "spruce_log");
  for (const [x, y, z] of [[8, 51, -5], [10, 51, -5], [9, 51, -6], [9, 51, -4], [8, 51, -6], [10, 51, -4], [9, 52, -5], [8, 52, -5], [10, 52, -5], [9, 52, -6], [9, 52, -4], [9, 53, -5]]) if (!map.name(x, y, z)) map.set(x, y, z, "spruce_leaves[persistent=true]");
  // At the foot of the stairs of Genesis a small shrine on a stone with a snowy shrub beside it.
  const y = room(map, 21, -10, 49, "the shrine", 2);
  map.set(21, y, -10, "chiseled_stone_bricks"); map.set(21, y + 1, -10, "ny_hokora[facing=west]");
  put(21, -11, "spruce_leaves[persistent=true]");
}

// ---- The garden walks: the main street, the ring round the pavilion, the west street and the east one ----
// As the way to a Japanese shrine and the walks of its garden (sando and nobedan): long pale slabs of one stone in one regular
// bond, and along both sides one dark edge, flush with them and unbroken. On the main street a band of raked gravel, one block
// wide, runs between the two. The small ways are the same gravel and the same edge with a cut stone at an even pace. Beyond
// the edge the snow lies at one height. Until 22.12 every street mixed four to seven stones in patches between kerbs, gutters
// and heaps of snow: from eye level that was mush, and nobody could tell where a way went.
// The plan in blocks: [what, x0, x1, z0, z1], both ends belong to it. "z" and "x": slabs along that axis; "cut": square stones,
// where ways meet or turn; "gravel"; "pace": the stones in the gravel. Between two walks one line is left free for the edge: it
// runs on across the mouth of the smaller one.
const WALKS = {
  // From the landing under the clock to the small square before the gate of the club.
  main: [["z", 0, 2, -30, -13], ["gravel", -1, -1, -30, -13], ["gravel", 3, 3, -30, -13], ["cut", -1, 3, -12, -10], ["cut", -3, 3, -32, -31]],
  // From the landing to Montix, down to Sorevis, past the west bridge to Kartext and the steps to the parkour: straight pieces,
  // and a field of square stones where it turns.
  west: [["x", -9, -3, -10, -8], ["cut", -12, -10, -10, -8], ["z", -12, -10, -7, -2], ["cut", -15, -10, -1, 1], ["z", -15, -13, 2, 13], ["cut", -15, -13, 14, 16]],
  // The other way from the landing, behind the ice to the yard of the mine gate, and south past IronLab, the east bridge and
  // Ayalito to the gate of the wood.
  east: [["x", 5, 13, -10, -8], ["cut", 14, 16, -10, -8], ["z", 15, 16, -7, 11]],
  // From the south stairs of the pavilion to the cat café and the tower; the row at the foot of the stairs is where the ring
  // comes in from both sides.
  south: [["cut", -3, 4, 18, 18], ["z", 0, 2, 19, 21]],
  // The ring south of the pavilion: from Kartext to the gate of the dropper, from there to the stairs, and on to the east street.
  kartext: [["gravel", -11, -7, 14, 16], ["pace", [-11, 15], [-9, 15], [-7, 15]]],
  dropper: [["cut", -3, -2, 15, 17]],
  wood: [["gravel", 4, 8, 15, 17], ["gravel", 7, 10, 14, 14], ["gravel", 9, 13, 13, 13], ["gravel", 11, 13, 11, 12], ["pace", [4, 16], [6, 16], [8, 15], [10, 14], [11, 12], [13, 11]]],
  // To the booth of the cinema, to the round of the New Year tree, to the stairs of Genesis.
  cinema: [["gravel", -8, -3, -26, -25], ["pace", [-3, -26], [-5, -25], [-7, -26]]],
  tree: [["cut", 5, 6, -26, -25]],
  genesis: [["gravel", 18, 23, -8, -6], ["pace", [18, -7], [20, -7], [22, -7]]]
};
// The floor between a walk and a door that stands back from it.
const DOORS = [["cut", -19, -17, 3, 5], ["cut", 18, 20, 0, 1], ["cut", -14, -13, -14, -12], ["cut", -5, -5, 18, 18]];
// Lanterns behind the edge: tall ones in pairs on the main street, one pair every five blocks between the clock and the gate of
// the club; low ones on the other walks, where they turn and at doors.
const PAIRS = { x: [-3, 5], z: [-28, -23, -18] };
const LANTERNS = [[-6, 50, -6], [-14, 50, -11], [-17, 50, 6], [-8, 50, 12], [7, 50, -6], [13, 50, -6], [18, 51, 4]];
const EDGE = "polished_deepslate";
const VERGE = 4; // blocks of flat snow beside the edge
// What the old plaza was laid with, besides the ground of the other ways.
const LAID = /^(stone_bricks|mossy_stone_bricks|cracked_stone_bricks|polished_deepslate|polished_tuff|cobbled_deepslate_slab)$/;
// What stands on the ground without covering it: the ground below it is seen.
const SLENDER = /^(torii|roof_post|toro|ny_|guide_post|wa_koshi|wa_toro|lucky|andon)|_fence$|_wall$|_trapdoor$|^rail$|_log$/;

function walks(map) {
  slabs(map);
  const kinds = new Map(), key = (x, z) => `${x},${z}`, at = (x, z) => kinds.get(key(x, z));
  for (const parts of Object.values(WALKS)) for (const [what, ...rest] of parts) {
    if (what === "pace") for (const [x, z] of rest) kinds.set(key(x, z), "cut");
    else for (let x = rest[0]; x <= rest[1]; x += 1) for (let z = rest[2]; z <= rest[3]; z += 1) kinds.set(key(x, z), what);
  }
  const each = (cells, fn) => { for (const k of cells) fn(...k.split(",").map(Number)); };
  const around = (cells, r) => { const out = new Set(); each(cells, (x, z) => { for (let a = -r; a <= r; a += 1) for (let b = -r; b <= r; b += 1) if (!kinds.has(key(x + a, z + b))) out.add(key(x + a, z + b)); }); return out; };
  const above = (x, z) => { const n = map.name(x, 50, z); return !n || SOFT.test(n) || n === "white_carpet" ? null : n; };
  const clear = (x, z) => { for (const y of [51, 50]) if (map.name(x, y, z) && (y === 50 ? !above(x, z) : SOFT.test(map.name(x, y, z)))) map.set(x, y, z, null); };
  const bare = (x, z) => { const n = map.name(x, 49, z) ?? ""; return GROUND.test(n) || LAID.test(n) || n === "glowstone"; };

  // The steps to the parkour began in a ragged corner before the house of Kartext; now they begin in one straight row.
  for (const [x, z] of [[-15, 15], [-15, 16], [-14, 16], [-13, 16], [-15, 17]]) map.set(x, 50, z, null);
  map.set(-16, 50, 16, "smooth_stone_slab");

  // ---- The walk itself; whatever stands on it stops the build ----
  // Two neighbours along the slabs make one, the next row begins a block later; a slab whose half is missing is a square stone.
  const half = (x, z, axis) => { const first = ((x + z) & 1) === 0, d = first ? 1 : -1; return at(x + (axis === "x" ? d : 0), z + (axis === "z" ? d : 0)) !== axis ? "" : `_long_${axis === "x" ? (first ? "w" : "e") : first ? "n" : "s"}`; };
  const stone = (x, z, what) => (what === "gravel" ? "gravel" : `smooth_stone${what === "cut" ? "" : half(x, z, what)}`);
  const floor = (x, z, what) => {
    if (!bare(x, z) || (above(x, z) && above(x, z) !== "rail") || (map.name(x, 51, z) && !SOFT.test(map.name(x, 51, z)) && map.name(x, 51, z) !== "light")) throw new Error(`a walk is not free at ${x}, ${z}: ${map.name(x, 51, z)}, ${map.name(x, 50, z)} on ${map.name(x, 49, z)}`);
    clear(x, z); map.set(x, 49, z, stone(x, z, what)); map.sweep(x, z);
  };
  each(kinds.keys(), (x, z) => floor(x, z, at(x, z)));
  const doors = new Set();
  for (const [what, x0, x1, z0, z1] of DOORS) for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) { floor(x, z, what); doors.add(key(x, z)); }

  // ---- The edge: every block that touches the walk, corners too, so that the line never breaks. A wall is an edge of its own ----
  const edge = around(kinds.keys(), 1);
  let edged = 0;
  each(edge, (x, z) => {
    if (!bare(x, z) || (above(x, z) && !SLENDER.test(above(x, z)))) return;
    clear(x, z); map.set(x, 49, z, EDGE); map.sweep(x, z); edged += 1;
  });

  // ---- The snow beside it: one layer on a white ground, whatever the noise of the world would lay there ----
  let snow = 0;
  each(around(edge, VERGE), (x, z) => {
    if (edge.has(key(x, z)) || doors.has(key(x, z)) || PAVED.has(key(x, z)) || NOT_OURS.some(([x0, x1, z0, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1) || !bare(x, z)) return;
    if (above(x, z)) { if (SLENDER.test(above(x, z))) map.set(x, 49, z, "snow_block"); return; }
    if ([51, 52].some((y) => /_stairs$|_slab$|planks$/.test(map.name(x, y, z) ?? ""))) return; // under the stairs of the pavilion
    clear(x, z); map.set(x, 49, z, "snow_block"); map.set(x, 50, z, "snow[layers=1]"); snow += 1;
  });

  // ---- The lanterns ----
  const light = (x, y, z, high, put) => {
    if (kinds.has(key(x, z)) || (edge.has(key(x, z)) && map.name(x, 49, z) === EDGE)) throw new Error(`a lantern stands on a walk at ${x}, ${z}`);
    if (map.name(x, y, z) === "snow") map.set(x, y, z, null);
    if (!free(map, x, y, z, high)) throw new Error(`no room for a lantern at ${x}, ${y}, ${z}: ${map.name(x, y, z)}`);
    put(map, x, y, z);
  };
  for (const z of PAIRS.z) for (const x of PAIRS.x) light(x, 50, z, 3, ishidoro);
  for (const [x, y, z] of LANTERNS) light(x, y, z, 2, toro);
  console.log(`  the garden walks: ${kinds.size} blocks, ${edged} of edge, ${snow} of flat snow beside them, ${PAIRS.z.length * 2 + LANTERNS.length} stone lanterns`);
}
// Beside the walks, but not theirs: the rooms of Sorevis and IronLab, the yard of the mine gate.
const NOT_OURS = [[-30, -19, 1, 7], [21, 30, -1, 3], [12, 23, -17, -12]];

// Half a slab: the picture of smooth stone has a joint on all its four sides, and here the one towards the other half is left
// out, so that two blocks are one long stone. The game has no such block; these four are made of its own picture.
function slabs(map) {
  const sides = Object.fromEntries(SIDES.filter((side) => side !== "up").map((side) => [side, { texture: "#stone" }]));
  const top = (x0, x1, z0, z1, uv) => ({ from: [x0, 0, z0], to: [x1, 16, z1], faces: { up: { texture: "#stone", uv } } });
  const halves = { // where the other half lies: at n in the south, at w in the east
    n: [top(0, 16, 0, 8, [0, 0, 16, 8]), top(0, 16, 8, 16, [0, 7, 16, 15])], s: [top(0, 16, 0, 8, [0, 1, 16, 9]), top(0, 16, 8, 16, [0, 8, 16, 16])],
    w: [top(0, 8, 0, 16, [0, 0, 8, 16]), top(8, 16, 0, 16, [7, 0, 15, 16])], e: [top(0, 8, 0, 16, [1, 0, 9, 16]), top(8, 16, 0, 16, [8, 0, 16, 16])]
  };
  for (const [name, tops] of Object.entries(halves)) map.define(`smooth_stone_long_${name}`, { textures: { stone: "block/smooth_stone" }, elements: [{ from: [0, 0, 0], to: [16, 16, 16], faces: sides }, ...tops] });
}

// ---- The winter square: a paved round about the New Year tree ----
// Rings and the eight points of a compass in stone round the trunk, a dark ring as its border; benches at the edge look at it.
function tree(map) {
  const [cx, , cz] = [12, 50, -27], paved = new Set();
  // The field between the rings: plain andesite in patches that run round the tree, paler near the trunk where people stand to
  // look up at it, cobbles and moss towards the outer ring; the eight points of the compass in pale cut stone. Cobbles, andesite,
  // tuff and moss mixed block by block were mush, and the tuff showed yellow in the light of the tree.
  const polar = [];
  for (let x = cx - 7; x <= cx + 7; x += 1) for (let z = cz - 7; z <= cz + 7; z += 1) { const d = Math.hypot(x - cx, z - cz); if (d >= 2.6 && d <= 4.6) polar.push([x, z, d, Math.atan2(z - cz, x - cx) * d, d - 2.6]); }
  const field = worn(polar, [["polished_andesite", 15], ["andesite", 55], ["cobblestone", 18], ["mossy_cobblestone", 12]], { salt: 472, r: 2, long: 2.6, wide: 1.2, edge: 0.6 });
  // Its ground includes the earth of the path to the range, laid before it: ground() does not know path blocks, and the path's
  // trodden middle broke through both rings. The dark ring is the threshold where the path leaves the square.
  const EARTH = /^(grass_block|snow_block|dirt|coarse_dirt|dirt_path|packed_mud|podzol|rooted_dirt|gravel|stone|andesite|cobblestone|mossy_cobblestone|polished_andesite)$/;
  const loose = (n) => !n || SOFT.test(n) || /^ny_(tobi|stones|petals)|leaf_litter/.test(n);
  const floor = (x, z) => [49, 48, 50].find((k) => EARTH.test(map.name(x, k, z) ?? "") && loose(map.name(x, k + 1, z)) && loose(map.name(x, k + 2, z))) ?? null;
  for (let x = cx - 7; x <= cx + 7; x += 1) for (let z = cz - 7; z <= cz + 7; z += 1) {
    const d = Math.hypot(x - cx, z - cz);
    if (d > 6.2 || (x >= 14 && z >= -22)) continue; // the yard of the mine gate is not ours
    const h = floor(x, z);
    if (h === null) continue;
    if (/^ny_(tobi|stones|petals)|leaf_litter/.test(map.name(x, h + 1, z) ?? "")) map.set(x, h + 1, z, null);
    const angle = Math.atan2(z - cz, x - cx), point = Math.abs(Math.sin(angle * 4)) * d < 0.75 + (Math.abs(Math.sin(angle * 2)) * d < 0.75 ? 0.4 : 0);
    const state = d > 5.4 ? "polished_deepslate" : d > 4.6 ? "stone_bricks" : d < 2.6 ? "polished_deepslate" : point ? "smooth_stone" : field.get(`${x},${z}`) ?? "andesite";
    pave(map, x, h, z, state); paved.add(`${x},${z}`);
  }
  // A bench at its south-west edge, looking at the tree, out of the way from the street to the ice.
  if ([7, 8].some((x) => map.name(x, 50, -22) || map.name(x, 51, -22))) throw new Error("no room for the bench by the round of the tree");
  bench(map, [7, 50, -22], [8, -22], "south");
  console.log(`  the round about the tree: ${paved.size} stones`);
}
