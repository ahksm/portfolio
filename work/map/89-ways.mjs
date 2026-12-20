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
// Every column within r of a line through [x, z] points, with its distance to the line.
function band(points, r) {
  const cells = new Map();
  for (let i = 0; i + 1 < points.length; i += 1) {
    const [[x0, z0], [x1, z1]] = [points[i], points[i + 1]], dx = x1 - x0, dz = z1 - z0;
    for (let x = Math.floor(Math.min(x0, x1) - r); x <= Math.max(x0, x1) + r; x += 1) for (let z = Math.floor(Math.min(z0, z1) - r); z <= Math.max(z0, z1) + r; z += 1) {
      const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(x - x0 - t * dx, z - z0 - t * dz);
      if (d <= r && !(cells.get(`${x},${z}`) <= d)) cells.set(`${x},${z}`, d);
    }
  }
  return [...cells].map(([k, d]) => [...k.split(",").map(Number), d]);
}
// Ground at y with room over it to walk; what grows on it goes.
const open = (map, x, y, z) => GROUND.test(map.name(x, y, z) ?? "") && [1, 2].every((h) => !map.name(x, y + h, z) || SOFT.test(map.name(x, y + h, z)));
const lay = (map, x, y, z, state) => { map.set(x, y, z, state); if (SOFT.test(map.name(x, y + 1, z) ?? "")) map.set(x, y + 1, z, null); };
const PETALS = ["north", "east", "south", "west"];
const petals = (x, z, salt) => `pink_petals[flower_amount=${1 + Math.floor(chance(x, 3, z, salt) * 4)},facing=${PETALS[Math.floor(chance(x, 4, z, salt) * 4)]}]`;
// A stone lantern of the garden's kind (87-garden.mjs): a post of wall and the head with the light.
const toro = (map, x, y, z) => { map.set(x, y, z, "andesite_wall"); map.set(x, y + 1, z, "toro_head"); };

export default function ways(map) {
  cinema(map);
  range(map);
  genesis(map);
  wood(map);
  parkour(map);
}

// ---- West from the way to the club: stepping stones in the snow towards the cinema ----
// Big flat stones in a row, smaller ones beside them, snow between, cherry petals blown onto the snow at the edges.
// It ends at the booth (x -8), where the cinema's own approach begins.
function cinema(map) {
  const y = 49, stone = patches({ polished_andesite: 4, smooth_stone: 2, andesite: 2, stone: 1 }, 401);
  for (const [x, z, d] of band([[-2, -26], [-7, -26]], 2.2)) {
    if (x > -2 || x < -7 || !open(map, x, y, z)) continue;
    const r = chance(x, 0, z, 402);
    if (d <= 0.5 || (d <= 1.2 && r < 0.4)) { lay(map, x, y, z, stone(x, y, z)); map.sweep(x, z); }
    else if (d > 1.2 && r < 0.35 && map.name(x, y, z) === "grass_block") { map.set(x, y, z, "snow_block"); map.set(x, y + 1, z, petals(x, z, 403)); }
  }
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

// ---- The steps up to the parkour: the crown of a bush hung over them at head height ----
function parkour(map) {
  for (const x of [-19, -18]) for (const y of [53, 54]) if (/_leaves$/.test(map.name(x, y, 15) ?? "")) map.set(x, y, 15, null);
}
