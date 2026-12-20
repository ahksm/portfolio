// The ways between the places, laid after everything that stands beside them: each its own ground and its own lights,
// room to pass (three blocks where many people walk, two on the side paths), what stood in them moved aside.
// work/check-props.mjs and work/check-ways.mjs measure the room; the stalls and lanterns of the square are in 84-square.mjs,
// the lantern path to the hot spring in 87-garden.mjs. The ground of the cinema and of its booth is 89-cinema.mjs's.
import { bench, chance } from "../map-lib.mjs";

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
// Swept: no snow on it. Over y 52 the world keeps only what says so bare (src/world.js), so the stone says warm=true there.
const pave = (map, x, y, z, state) => { lay(map, x, y, z, y < 53 ? state : /\]$/.test(state) ? state.replace(/\]$/, ",warm=true]") : `${state}[warm=true]`); map.sweep(x, z); };
const PETALS = ["north", "east", "south", "west"];
const petals = (x, z, salt) => `pink_petals[flower_amount=${1 + Math.floor(chance(x, 3, z, salt) * 4)},facing=${PETALS[Math.floor(chance(x, 4, z, salt) * 4)]}]`;
// A stone lantern of the garden's kind (87-garden.mjs): a post of wall and the head with the light.
const toro = (map, x, y, z) => { map.set(x, y, z, "andesite_wall"); map.set(x, y + 1, z, "toro_head"); };
// Things beside a way go only where nothing stands yet; a mistake in a list of places stops the build.
const free = (map, x, y, z, high = 2) => { for (let h = 0; h < high; h += 1) if (map.name(x, y + h, z) && !SOFT.test(map.name(x, y + h, z))) return false; return true; };
const room = (map, x, z, y, what, high = 2) => {
  const h = ground(map, x, z, y);
  if (h === null || !free(map, x, h + 1, z, high)) throw new Error(`no room for ${what} at ${x}, ${z}: ${h === null ? "no ground" : `${map.name(x, h + 1, z)}, ${map.name(x, h + 2, z)}`}`);
  return h + 1;
};

// Stepping stones: flat stones one after another, now a little to the left, now to the right, snow between them.
// stone(x, y, z) is the stone of a place; keep(x, z) says where the way may be laid; on the snow beside it petals may lie.
function stepping(map, points, y, { stone, keep = () => true, every = 1.7, size = 0.95, petal = 0, salt = 0 }) {
  for (const [x, z, d, t, s] of band(points, 2.2)) {
    if (!keep(x, z)) continue;
    const h = ground(map, x, z, y);
    if (h === null) continue;
    const k = Math.round(t / every), off = (k % 2 ? 0.55 : -0.55) + (chance(k, 7, 0, salt) - 0.5) * 0.4;
    if (Math.hypot(t - k * every, s - off) < size + (chance(x, h, z, salt) - 0.5) * 0.3) pave(map, x, h, z, stone(x, h, z));
    else if (petal && d > 1 && chance(x, 5, z, salt + 1) < petal && map.name(x, h, z) === "grass_block") { map.set(x, h, z, "snow_block"); map.set(x, h + 1, z, petals(x, z, salt + 2)); }
  }
}

// A trodden path: swept in the middle, frayed into the snow at its edges, where moss and stones show through.
// stuff(x, y, z) is the ground of a place; r is half the width; keep(x, z) says where it may be laid.
function trail(map, points, y, r, { stuff, edge = stuff, keep = () => true, salt = 0 }) {
  for (const [x, z, d] of band(points, r + 0.7)) {
    if (!keep(x, z)) continue;
    const h = ground(map, x, z, y);
    if (h === null) continue;
    const fray = chance(x, 9, z, salt);
    if (d <= r - 0.3) pave(map, x, h, z, stuff(x, h, z));
    else if (fray < (r + 0.7 - d) / 1.2) pave(map, x, h, z, (d > r ? edge : stuff)(x, h, z));
  }
}

export default function ways(map) {
  cinema(map);
  alley(map);
  lane(map);
  east(map);
  range(map);
  genesis(map);
  wood(map);
  parkour(map);
}

// ---- West from the way to the club, the cinema: stepping stones in the snow, stone lanterns at the turns ----
// From the street to the booth, then between the back of the sweet wine stall and the bank up to the cinema's door. The yard
// of the booth (x -12..-8, z -28..-23) and what is north of z -33 are the cinema's own (89-cinema.mjs).
function cinema(map) {
  const stone = patches({ polished_andesite: 5, smooth_stone: 2, andesite: 2 }, 401), booth = (x, z) => !(x >= -12 && x <= -8 && z >= -28 && z <= -23);
  stepping(map, [[-1.6, -25.8], [-7.4, -26.6]], 49, { stone, keep: (x, z) => x <= -2 && x >= -7 && booth(x, z), every: 1.9, size: 0.8, petal: 0.3, salt: 402 });
  stepping(map, [[-10.6, -28.4], [-11, -32.6]], 49, { stone, keep: (x, z) => z >= -32 && booth(x, z), every: 1.8, size: 0.8, petal: 0.25, salt: 404 });
  // Lanterns at the corners, out of the way: where the path leaves the street, and on the bank across from the stall's back.
  for (const [x, z] of [[-3, -28], [-14, -30]]) toro(map, x, room(map, x, z, 49, "a lantern"), z);
}

// ---- From the street to the gate of the snowball range: a trodden earth path under the crown of the New Year tree ----
// Earth and path blocks, swept, frayed into the snow where moss shows; a bench in the bay facing the tree.
function alley(map) {
  const stuff = patches({ dirt_path: 4, coarse_dirt: 3, packed_mud: 2, gravel: 1 }, 431), edge = patches({ coarse_dirt: 3, moss_block: 1, mossy_cobblestone: 2 }, 432);
  trail(map, [[4.5, -27.2], [7.6, -29.2], [8, -33], [8.3, -35.4], [9, -36.4]], 49, 1.3, { stuff, edge, keep: (x, z) => x >= 4 && z <= -27 && z >= -36, salt: 433 });
  bench(map, [10, room(map, 10, -32, 49, "the bench"), -32], [11, -32], "north");
}

// ---- From the plaza to Montix, then the street on the west past Sorevis to Kartext and the parkour: a lane shovelled through the snow ----
// Old stones of every kind, the lane swinging a little from side to side, snow banked at its ragged edges.
function lane(map) {
  const stuff = patches({ polished_andesite: 3, andesite: 3, cobblestone: 2, stone: 1, gravel: 1 }, 441), edge = patches({ mossy_cobblestone: 3, cobblestone: 2, stone: 1 }, 442);
  const keep = (x, z) => x >= -16 && x <= -2 && z >= -12 && z <= 15;
  trail(map, [[-2.6, -10.7], [-7, -10.4], [-10.8, -10.3], [-11, -5.5], [-12.4, -2], [-14, 1.5], [-14.2, 8], [-13.8, 14.6]], 49, 1.35, { stuff, edge, keep, salt: 443 });
}

// ---- The street on the east: from the bridge past IronLab to the ice, its turn to the stairs of Genesis, and south to the wood ----
// Warm brown under the snow: packed mud and mud bricks, gravel where the carts went, moss at the edges.
function east(map) {
  const stuff = patches({ packed_mud: 3, mud_bricks: 2, coarse_dirt: 1, gravel: 1 }, 451), edge = patches({ coarse_dirt: 4, rooted_dirt: 2, gravel: 2 }, 452);
  const keep = (x, z) => x >= 13 && x <= 21 && z >= -13 && z <= 3;
  trail(map, [[15, 3.4], [14.6, -2], [15.2, -7], [14.8, -12.6]], 49, 1.3, { stuff, edge, keep, salt: 453 });
  trail(map, [[15.4, -4.6], [18, -6.6], [20.6, -7]], 49, 1.2, { stuff, edge, keep, salt: 454 });
  // South of the bridge it goes on to the gate of the wood, past Ayalito and the free house.
  trail(map, [[15, 5.6], [15.2, 9], [15.8, 12.4]], 49, 1.3, { stuff, edge, keep: (x, z) => x >= 13 && x <= 17 && z >= 5 && z <= 12, salt: 455 });
}

// ---- To the snowball range: the boardwalk on the rim behind the club ----
function range(map) {
  // The steps up from the square were two blocks wide beside a pit; now three.
  const step = (x, y, z, from) => { const s = map.get(from[0], y, from[2]); map.set(x, y, z, `${s.name}${s.props ? `[${Object.entries(s.props).map(([k, v]) => `${k}=${v}`).join(",")}]` : ""}`); };
  map.set(8, 51, -39, null); step(8, 50, -39, [9, 50, -39]);
  step(8, 50, -40, [9, 50, -40]);
  map.set(8, 50, -41, "spruce_planks"); step(8, 51, -41, [9, 51, -41]);
  for (const [x, y, z] of [[8, 52, -39], [8, 52, -40], [8, 53, -40], [8, 52, -41], [8, 53, -41]]) if (map.name(x, y, z)) throw new Error(`no room on the steps at ${x}, ${y}, ${z}: ${map.name(x, y, z)}`);
  // Planks along the rail, a beam at their edge, old stones against the club's wall; swept, so that the boards show.
  const stones = patches({ andesite: 3, cobblestone: 2, mossy_cobblestone: 2, gravel: 1, stone: 1 }, 411);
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
// It was two blocks wide with a gap beside it; the gap is filled and the path is three: earth, needles and gravel, swept,
// leaves blown to its edges.
function wood(map) {
  const earth = patches({ coarse_dirt: 4, podzol: 3, rooted_dirt: 1, gravel: 2, packed_mud: 1 }, 421);
  for (let z = 16; z <= 22; z += 1) {
    for (const y of [49, 50]) if (!map.name(16, y, z) || /^ladder/.test(map.name(16, y, z))) map.set(16, y, z, "dirt");
    if (z === 16) { map.set(16, 51, z, map.name(17, 51, 16) === "spruce_stairs" ? "spruce_stairs[facing=south]" : earth(16, 51, z)); continue; }
    if (!map.name(16, 51, z) || GROUND.test(map.name(16, 51, z))) lay(map, 16, 51, z, `${earth(16, 51, z)}[warm=true]`);
  }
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
