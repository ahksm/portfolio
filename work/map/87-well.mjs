// The column of bubbles out of the lake of the cave. It came up in the middle of the western plaza, right where people walk,
// and its glass tube stood in the middle of the cave. Now it rises behind the western shore of the lake: a low arch leads into
// a grotto, from there the bubbles go through the rock and come out in a well, in the corner between Sorevis and the steps to
// the parkour. The well has a roof of its own like the wells of old Japanese towns: one sees from the street what it is, and
// nobody runs into it. MINE.lift in src/places.js says where the column stands; the lake: work/cave.mjs, 67-lush.mjs.
import { blend, chance } from "../map-lib.mjs";
import { LAKE } from "../cave.mjs";
import { MINE } from "../../src/places.js";
import { ridge } from "./01-street.mjs";

const [X, Z] = MINE.lift, { hypot, max, min, sin } = Math;
const FOOT = 2, STREET = 49; // the soul sand under the bubbles; the stones of the street
// The lane to the bubbles is two blocks wide, z and z + 1, and so is their mouth: whoever just walks on is in them, wherever on
// the lane. MID is the middle of both; the second column ends under the ceiling and hands over to the first (src/player.js).
const MID = Z + 0.5, MOUTH = [Z, Z + 1];
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]], CORNERS = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
const ROCK = /^(stone|andesite|granite|diorite|tuff|calcite|deepslate|cobbled_deepslate|cobblestone|mossy_cobblestone|dirt|coarse_dirt|rooted_dirt|grass_block|clay|gravel|moss_block|dripstone_block|cyan_terracotta|polished_.*)$/;

export default function well(map) {
  grotto(map);
  column(map);
  house(map);
}

// ---- Down in the cave: the arch in the shore, the grotto, and rock round both, because here the shell of the island ends ----
function grotto(map) {
  const soft = (x, y, z) => (sin(x * 0.7 + y * 0.4) + sin(z * 0.8 - y * 0.5 + 2) + sin((x + z) * 0.5 + y * 0.6)) / 3;
  // The room: a dome over the water, and the way through the shell to the lake, two blocks wide.
  const room = (x, y, z) => (y > LAKE ? hypot(x - X, z - MID, (y - LAKE - 1) * 0.75) < 3 : hypot(x - X, z - MID) < 3 && y > FOOT) || (x > X && x <= X + 6 && (z === Z || z === Z + 1) && y > FOOT && y <= LAKE + 3);
  // The spur of rock on the flank of the island: thick round the grotto, slim round the tube above it, a blunt end below.
  const spur = (x, y, z) => { const high = y > LAKE + 5, d = hypot(x - X, z - (high ? Z : MID)), b = soft(x, y, z) * 0.7; return high ? d < 3.1 + b + min(1.6, max(0, 13 - y) * 0.4) : d < min(5.3, 3.2 + (y - FOOT + 3) * 0.7) + b; };
  const deep = blend({ deepslate: 5, cobbled_deepslate: 3, tuff: 1 }, 3), high = blend({ stone: 6, andesite: 2, tuff: 1, cobblestone: 1 }, 5);
  const rock = (x, y, z) => (y + chance(x, y, z, 7) * 4 < 16 ? deep : high)(x, y, z);
  // The way to the lake cuts through the shell of the island beyond the spur: two blocks of rock on the side of the open air there,
  // or one looks out of the cave into the sky, and all that grows in the cave (89-grotto.mjs) grows out over the whole island.
  const air = openAir(map), lane = (x, y, z) => { for (let a = -2; a <= 2; a += 1) for (let b = -2; b <= 2; b += 1) for (let c = -2; c <= 2; c += 1) if (hypot(a, b, c) < 2.5 && room(x + a, y + b, z + c)) return true; return false; };
  let put = 0;
  for (let y = 0; y <= 27; y += 1) for (let x = X - 7; x <= X + 9; x += 1) for (let z = Z - 7; z <= Z + 8; z += 1) {
    if (map.name(x, y, z) || room(x, y, z)) continue;
    if (air.has(`${x},${y},${z}`) ? !spur(x, y, z) && !lane(x, y, z) : x > X + 7 || !spur(x, y, z) || inside(map, x, y, z)) continue;
    map.set(x, y, z, rock(x, y, z)); put += 1;
  }
  const floor = blend({ clay: 3, moss_block: 1, gravel: 1 }, 9);
  for (let y = FOOT; y <= LAKE + 5; y += 1) for (let x = X - 4; x <= X + 6; x += 1) for (let z = Z - 4; z <= Z + 5; z += 1) {
    if (!room(x, y, z)) { if (y === FOOT && room(x, y + 1, z)) map.set(x, y, z, floor(x, y, z)); continue; }
    if (/water|seagrass/.test(map.name(x, y, z) ?? "")) continue;
    if (/_log$/.test(map.name(x, y, z) ?? "")) continue; // a leg of the stage above
    map.set(x, y, z, y > LAKE ? null : "water");
  }
  // Moss, glowing berries and lanterns; the water behind the glass shines from below.
  for (const [a, b] of [[-2, 0], [-2, 1], [0, -2], [0, 3]]) if (map.name(X + a, FOOT, Z + b)) map.set(X + a, FOOT, Z + b, "sea_lantern");
  for (let x = X - 3; x <= X + 6; x += 1) for (let z = Z - 3; z <= Z + 4; z += 1) for (let y = LAKE + 4; y <= LAKE + 6; y += 1) {
    if (map.name(x, y, z) || !ROCK.test(map.name(x, y + 1, z) ?? "") || max(Math.abs(x - X), Math.abs(z - MID)) < 2 || chance(x, y, z, 41) > 0.34) continue;
    map.set(x, y, z, chance(x, y, z, 42) < 0.6 ? "cave_vines[berries=true]" : "hanging_roots");
  }
  // From the line of the railway along the lake into the grotto, dry feet all the way.
  const pier = blend({ spruce_planks: 4, dark_oak_planks: 1 }), planks = (x0, x1, z0, z1) => map.fill([x0, LAKE, z0], [x1, LAKE, z1], (x, y, z) => (/^(water|seagrass|clay|moss_block)?$/.test(map.name(x, y, z) ?? "") || ROCK.test(map.name(x, y, z)) ? pier(x, y, z) : undefined));
  planks(X + 7, X + 8, 5, Z + 1); planks(X + 1, X + 6, Z, Z + 1);
  map.fill([X + 1, LAKE + 1, Z], [X + 8, LAKE + 3, Z + 1], (x, y, z) => (ROCK.test(map.name(x, y, z) ?? "") ? null : undefined));
  // The lamp at the turn is that of a signpost (GUIDES).
  for (const [x, z] of [[X + 9, 5], [X + 5, Z + 2], [X + 6, Z - 1]]) { if (map.name(x, LAKE + 1, z)) continue; map.set(x, LAKE, z, "stripped_spruce_log"); map.set(x, LAKE + 1, z, "spruce_fence"); map.set(x, LAKE + 2, z, "lantern"); }
  map.set(X + 9, LAKE, Z + 1, "stripped_spruce_log");
  console.log(`  the grotto behind the lake: ${put} blocks of rock`);
}
// The open air west of the island, as far as the grotto may reach: everything empty one comes to from out there.
function openAir(map) {
  const far = 14, seen = new Set(), queue = [[X - far, 10, Z]], soft = /^(short_grass|tall_grass|moss_carpet|vine|glow_lichen|cave_vines.*|hanging_roots|fern)$/;
  for (const [x, y, z] of queue) for (const [a, b, c] of [...SIDES.map(([p, q]) => [p, 0, q]), [0, 1, 0], [0, -1, 0]]) {
    const t = [x + a, y + b, z + c], k = t.join(), n = map.name(...t);
    if (t[0] < X - far || t[0] > X + far || t[2] < Z - far || t[2] > Z + far || t[1] < 0 || t[1] > 28 || seen.has(k) || (n && !soft.test(n))) continue;
    seen.add(k); queue.push(t);
  }
  if (seen.has(`${X + 9},${LAKE + 2},${Z - 2}`)) throw new Error("the shell of the island behind the lake is open before the grotto is built");
  return seen;
}
// The cave above is open: no rock where one looks from it. A place is inside if the shell of the island lies west of it.
function inside(map, x, y, z) {
  if (y < 16) return false;
  for (let a = x - 1; a > x - 14; a -= 1) if (ROCK.test(map.name(a, y, z) ?? "")) return true;
  return false;
}

// ---- The bubbles, from the soul sand up to two blocks over the rim: glass wherever there is no rock to hold them ----
function column(map) {
  mouth(map);
  map.set(X, FOOT, Z, "soul_sand");
  for (let y = FOOT + 1; y <= STREET + 3; y += 1) {
    map.set(X, y, Z, "bubble_column_up");
    if (y <= LAKE + 4 || y > STREET) continue; // below is the mouth, above one steps out on every side
    const ring = y % 12 === 9;
    for (const [a, b] of SIDES) if (!ROCK.test(map.name(X + a, y, Z + b) ?? "") && !/planks|_bricks|concrete|terracotta/.test(map.name(X + a, y, Z + b) ?? "")) map.set(X + a, y, Z + b, ring ? "chiseled_copper" : "glass");
    if (ring) for (const [a, b] of CORNERS) if (!map.name(X + a, y, Z + b)) map.set(X + a, y, Z + b, "copper_block");
  }
}
// The end of the lane: open towards it, glass on the other three sides from the ground of the lake to the ceiling, posts of copper
// at the corners with a lantern in each. One stops at the glass, in the bubbles, and sees the lit water of the grotto behind it.
// It stood open all round: who held the key a moment too long walked through and found himself under water in the dark.
function mouth(map) {
  const top = LAKE + 4, [z0, z1] = MOUTH;
  for (const z of MOUTH) map.set(X, FOOT, z, "soul_sand");
  map.fill([X, FOOT + 1, z1], [X, top - 1, z1], "bubble_column_up"); map.set(X, top, z1, null);
  const pane = (x, z) => { for (let y = FOOT + 1; y <= top; y += 1) if (!ROCK.test(map.name(x, y, z) ?? "") && !/_log$/.test(map.name(x, y, z) ?? "")) map.set(x, y, z, "glass"); };
  const post = (x, z) => { for (let y = FOOT + 1; y <= top; y += 1) map.set(x, y, z, y === LAKE + 2 ? "lantern" : y > LAKE + 2 ? "chiseled_copper" : "copper_block"); };
  for (const z of MOUTH) pane(X - 1, z);
  for (const z of [z0 - 1, z1 + 1]) { pane(X, z); pane(X + 2, z); post(X - 1, z); post(X + 1, z); }
}

// ---- The well: a curb of beams laid crosswise on the stones of the street, four slim posts and a tiled roof over it. The water
// stands two blocks over the curb between the posts, so that one sees from the street what comes up here. Whoever comes up floats
// on top of it: between the water and the board with the name there is room for a head, or nobody could step out. ----
function house(map) {
  const stones = blend({ stone_bricks: 5, cracked_stone_bricks: 1, mossy_stone_bricks: 1 }, 8), wide = 2, wood = (axis) => `stripped_dark_oak_log[axis=${axis}]`;
  // The corner of the garden is cut down to the street; what is left of it holds its earth back with a wall.
  for (let x = X - 2; x <= X + 2; x += 1) for (let z = Z - wide; z <= Z + 1; z += 1) {
    map.fill([x, STREET + 1, z], [x, STREET + 10, z], null); map.set(x, STREET, z, stones(x, STREET, z)); map.sweep(x, z);
  }
  map.fill([X - 2, STREET + 1, Z - wide], [X - 2, STREET + 2, Z + 1], "polished_andesite"); map.fill([X - 2, STREET + 3, Z - wide], [X - 2, STREET + 3, Z + 1], "snow");
  map.fill([X, STREET, Z], [X, STREET + 3, Z], "bubble_column_up");
  for (const a of [-1, 1]) for (let b = -1; b <= 1; b += 1) map.set(X + a, STREET + 1, Z + b, "stripped_spruce_log[axis=z]");
  for (const b of [-1, 1]) map.set(X, STREET + 1, Z + b, "stripped_spruce_log[axis=x]");
  for (const [a, b] of CORNERS) map.fill([X + a, STREET + 2, Z + b], [X + a, STREET + 5, Z + b], "roof_post");
  map.fill([X - 1, STREET + 6, Z - wide], [X - 1, STREET + 6, Z + wide], (x, y, z) => (map.name(x, y, z) && !/leaves/.test(map.name(x, y, z)) ? undefined : wood("z")));
  for (const b of [-1, 1]) { map.set(X, STREET + 6, Z + b, wood("x")); map.set(X + 1, STREET + 6, Z + b * wide, wood("z")); } // between them hangs the board with the name (LANDMARKS)
  ridge(map, [X, STREET + 7, Z + wide], "z", 5, "stall");
  for (const b of [-wide, wide]) map.set(X + 1, STREET + 5, Z + b, "chochin_white"); // under the ends of the beam
  map.set(X, STREET + 1, Z - wide, "onsen_buckets[facing=east]");
}
