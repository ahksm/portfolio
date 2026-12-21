// The winter square between the plaza and the northern quarter, on the evening before New Year. The way to the club runs
// under the clock and between two rows of small paper lanterns; to the left of it one group of three: the fisherman's
// stall, the mortar for the rice cakes, the stall with sweet rice wine; to the right the ice and behind it the tree.
import { BELL, COUNTDOWN, HOUSES, LUCKY, PRESENTS, TREE } from "../../src/places.js";
import { LIGHTS } from "./00-blocks.mjs";
import { garland, glimmer, post, ridge, stand } from "./01-street.mjs";
import { blend, chance, disc, frame } from "../map-lib.mjs";
import { BY, EAST, SEAM, between, west } from "../north.mjs";

const COLOURS = Object.keys(LIGHTS), GIFTS = ["red", "white", "gold"];
const WAY = [-1, 3]; // x of the way to the club
const POSTS = [-4, 6]; // the posts of the clock and the poles of the lanterns stand in two lines
const FIRST = -10, LAST = SEAM - BY + 1; // its rows of z, south to north

export default function square(map) {
  ground(map);
  clock(map);
  lanterns(map);
  fisherman(map); ricecakes(map); amazake(map);
  tree(map);
  rink(map);
  bell(map);
  fire(map);
  // Stepping stones from the way to the ice and from the fire to the bell.
  for (const [x, z] of [[4, -15], [5, -15], [6, -15], [18, -27], [19, -26], [19, -25]]) stand(map, x, 50, z, "ny_stones_carpet");
  for (const [x, y, z] of [...PRESENTS.map((p) => p.at), ...LUCKY]) if (between(x, y, z) || (z > SEAM && z <= FIRST && x >= -9 && x <= EAST)) { if (!map.name(x, y - 1, z)) throw new Error(`nothing under ${x}, ${y}, ${z}`); map.set(x, y, z, null); map.festive(x, y, z, null); }

  // Crumbs that the move left in the air.
  for (const p of [[21, 54, -27], [21, 65, -33], [15, 59, -59], [15, 59, -58]]) map.set(...p, null);
  for (const p of [[-15, 65, -36], [20, 57, -37], [20, 58, -37], [20, 58, -36], [20, 58, -35], [20, 57, -34], [20, 57, -36], [20, 57, -35]]) if (/^bulb/.test(map.name(...p) ?? "")) map.set(...p, null); else map.festive(...p, null);
}

function ground(map) {
  const stones = blend({ polished_andesite: 6, andesite: 1 }), paved = /diorite|andesite|stone|terracotta|planks/;
  for (let x = -9; x <= EAST; x += 1) for (let z = LAST; z <= FIRST; z += 1) {
    if (x < west(Math.min(z, SEAM))) continue;
    // Nothing of what stood here before: bushes, lamps, steps.
    for (let y = 50; y <= 64; y += 1) if (map.name(x, y, z) && !(x >= 19 && z >= -17) && !(x < -7 && y > 56) && !(x >= 17 && y >= 54 && /leaves|_wood$|_log$/.test(map.name(x, y, z)))) map.set(x, y, z, null);
    // The way to the club is new; where the island had a pavement before, it stays.
    const way = x >= WAY[0] && x <= WAY[1], old = paved.test(map.name(x, 49, z) ?? "") && z > SEAM;
    if (!old) map.set(x, 49, z, way || z >= -13 ? (way && (x === WAY[0] || x === WAY[1]) && z < -13 ? "stone_bricks" : stones(x, 49, z)) : "grass_block");
    if (!map.name(x, 48, z)) map.set(x, 48, z, "dirt");
    if (way && z >= -33) map.sweep(x, z);
  }
}

// The gate with the clock at the beginning of the square, high enough to walk and to look through.
function clock(map) {
  const { at: [x0, y0, zf], width, height } = COUNTDOWN, z = Math.round(zf - 0.5), half = (width - 1) / 2, low = y0 - (height - 1) / 2, top = y0 + (height - 1) / 2;
  for (const s of [-1, 1]) {
    const x = x0 + s * (half + 1);
    map.set(x, 50, z, "polished_andesite"); map.fill([x, 51, z], [x, top, z], "stripped_dark_oak_log");
    map.set(x - s, low - 1, z, `dark_oak_stairs[facing=${s < 0 ? "west" : "east"},half=top]`);
  }
  map.fill([x0 - half + 1, low - 1, z], [x0 + half - 1, low - 1, z], "dark_oak_planks");
  for (let x = x0 - half + 1; x <= x0 + half - 1; x += 1) map.set(x, low - 2, z, "string_rope");
  map.fill([x0 - half, low, z], [x0 + half, top, z], "black_concrete");
  ridge(map, [x0 - half - 2, top + 1, z], "x", width + 4, "gate");
  // Nothing at its feet: it is the first thing one sees from the pavilion, and the way to the club goes through it.
}

// Two rows of paper lanterns along the way, one clean curve from pole to pole. The stall has its own, and nothing may hang
// before its board. Only the east row has lanterns now: the west one hung between the way and the stalls, which have their own
// (20.12, "too much noise"); its poles stay, they keep the way to the booth of the cinema off the glass case of smari.
function lanterns(map) {
  for (const x of POSTS) {
    for (const z of [-22, -31]) { stand(map, x, 50, z, "roof_post_foot"); post(map, x, 50, z, 5); map.set(x, 55, z, "dark_oak_slab"); }
    if (x > 0) { garland(map, [x, 55.1, -13], [x, 54.3, -21], { sag: 1.3 }); garland(map, [x, 54.3, -23], [x, 54.3, -30], { sag: 1.2 }); }
  }
}

// ---- The fair ----
// A yatai: four posts, a counter, a curved roof that comes out over the guests. Five blocks long, seen from the counter.
function yatai(map, at, open, cloth) {
  const f = frame(map, at, open), [x, y, z] = f.at(0, 5, 1);
  f.fill([0, 1, 0], [4, 8, 2], null);
  f.fill([0, 0, 0], [4, 0, 2], "spruce_planks");
  for (const u of [0, 4]) for (const v of [0, 2]) f.fill([u, 1, v], [u, 3, v], "stripped_dark_oak_log");
  for (const v of [0, 2]) f.fill([0, 4, v], [4, 4, v], "stripped_dark_oak_log[axis=U]");
  f.fill([1, 1, 0], [3, 1, 0], "spruce_planks");
  f.fill([1, 1, 2], [3, 1, 2], "dark_oak_planks"); f.fill([1, 2, 2], [3, 3, 2], "shoji_wall[facing=F]");
  ridge(map, [x, y, z], /east|west/.test(open) ? "z" : "x", 5, "stall");
  for (let u = 0; u <= 4; u += 1) f.set(u, 4, -1, u === 0 || u === 4 ? "chochin_red" : `cloth_banner_short_${cloth}[facing=F]`);
  // No snow under the eaves, and no grass where everybody stands.
  for (let u = 0; u <= 4; u += 1) for (let v = -1; v <= 3; v += 1) { const [a, b, c] = f.at(u, 0, v); map.sweep(a, c); if (v === -1) map.set(a, b, c, "packed_mud"); }
  return f;
}

// Downloads by link: somebody sits at the tub and waits for a bite, what he has caught hangs under the roof. What is
// written in the letter goes through the slot of the red box into the hopper and comes out of the barrel.
function fisherman(map) {
  const f = yatai(map, [-6, 49, -15], "east", "indigo");
  f.set(3, 1, 0, "jukebox"); f.set(2, 2, 0, "cup_tea[facing=F]"); f.set(3, 2, 1, "light[level=13]");
  ["left", "mid", "right"].forEach((part, i) => f.set(1 + i, 3, 0, `ny_catch_${part}[facing=F]`));
  f.set(3, 1, 2, "barrel[facing=F]"); f.set(2, 1, 2, "barrel[facing=F]"); f.set(1, 1, 2, "barrel[facing=F]");
  // The post box stands back, behind the line of the counter: between it and the glass case of smari three blocks stay free,
  // where people go from the way to the club to the cinema (89-ways.mjs).
  for (const [u, v] of [[-1, 0], [5, 2], [5, 3]]) { const [a, b, c] = f.at(u, 0, v); map.set(a, b, c, "packed_mud"); map.sweep(a, c); }
  f.set(5, 1, 2, "hopper[facing=B]"); f.set(5, 2, 2, "ny_postbox[facing=F]"); f.set(5, 1, 3, "barrel[facing=F]");
  f.set(-1, 1, 0, "ny_tub[facing=F]");
  // The seller gets in by a low gate at either end; without them the gap behind the counter looked like a way through.
  for (const u of [0, 4]) f.set(u, 1, 1, "spruce_fence_gate[facing=R]");
  ["left", "mid", "right"].forEach((part, i) => f.set(1 + i, 6, 0, `ny_board_${part}[facing=F]`));
  for (const x of [-9, -8]) for (let z = -18; z <= -13; z += 1) if (map.name(x, 49, z) === "grass_block") map.set(x, 49, z, "snow_block"); // a strip of summer was left behind it
  const sign = HOUSES.find((h) => h.project === "smari").sign.at, [x, y, z] = f.at(2, 6, 0);
  if (Math.abs(sign[0] - x) > 0.5 || Math.abs(sign[1] - y) > 0.7 || sign[2] !== z) throw new Error(`the board of smari is at ${x}, ${y}, ${z}`);
}

// Rice is steamed, beaten in the mortar and made into round cakes.
function ricecakes(map) {
  // In the quiet corner between the fish stall and the way west to the cinema, facing that way: one sees them in passing
  // and the way keeps its width (work/check-props.mjs).
  stand(map, -8, 50, -22, "ny_usu[facing=north]"); stand(map, -9, 50, -22, "ny_steamer[facing=north]"); stand(map, -9, 50, -21, "ny_keg_red[facing=north]"); stand(map, -8, 50, -21, "ny_kine[facing=north]");
  map.festive(-9, 51, -21, "ny_kagami[facing=north]");
}

// Sweet rice wine, hot from the kettle.
function amazake(map) {
  const f = yatai(map, [-6, 49, -28], "east", "red");
  f.set(3, 1, 0, "furnace[facing=F,lit=true]"); f.set(3, 2, 0, "cauldron"); f.set(1, 2, 0, "cup_tea[facing=F]"); f.set(2, 2, 0, "daruma[facing=F]");
  f.set(1, 1, 2, "ny_keg_indigo[facing=F]"); f.set(2, 1, 2, "ny_keg_red[facing=F]"); f.set(3, 1, 2, "ny_keg_pine[facing=F]");
}

// ---- The tree, the ice, the bell ----
function tree(map) {
  const [tx, ty, tz] = TREE.at, top = TREE.star[1], foot = ty + 4; // four blocks of air below the branches
  map.fill([tx, ty, tz], [tx, top - 1, tz], "spruce_log");
  for (const [x, z, axis] of [[1, 0, "x"], [-1, 0, "x"], [0, 1, "z"], [0, -1, "z"]]) map.set(tx + x, ty, tz + z, `spruce_wood[axis=${axis}]`);
  const radius = (y) => { const t = (y - foot) / (top - foot); return 5.6 * (1 - t) ** 0.9 + 0.5 - (((y - foot) % 3) * 0.75) * (1 - t * 0.5); };
  const leaf = new Set();
  for (let y = foot; y < top; y += 1) {
    const r = radius(y);
    disc([tx, tz], Math.ceil(r), (x, z) => {
      const d = Math.hypot(x - tx, z - tz);
      if (d > r + (chance(x, y, z, 21) - 0.5) * 0.5 || (x === tx && z === tz) || map.name(x, y, z)) return;
      map.set(x, y, z, "spruce_leaves[persistent=true]"); leaf.add(`${x},${y},${z}`);
    });
  }
  // Two strings of lights wind around it; balls hang from the tips of the branches. The only coloured lights of the island.
  const FACES = [["south", 0, 1], ["north", 0, -1], ["east", 1, 0], ["west", -1, 0]];
  for (const k of leaf) {
    const [x, y, z] = k.split(",").map(Number), angle = Math.atan2(z - tz, x - tx) / (2 * Math.PI) + 0.5;
    const turn = (y - foot) / 3 + angle;
    for (const [facing, dx, dz] of FACES) {
      if (map.name(x + dx, y, z + dz)) continue;
      const step = Math.floor((angle * 2 * Math.PI * radius(y)) / 1.6);
      if (turn % 1 < 0.36 && (x - tx) * dx + (z - tz) * dz > 0) map.festive(x + dx, y, z + dz, `bulb_${COLOURS[(((step + y) % 6) + 6) % 6]}[facing=${facing}]`);
    }
    if (!map.name(x, y - 1, z) && !leaf.has(`${x},${y - 1},${z}`) && Math.hypot(x - tx, z - tz) > radius(y) - 1.1 && chance(x, y, z, 22) < 0.3) map.festive(x, y - 1, z, `ball_${["red", "gold", "red", "white"][Math.floor(chance(x, y, z, 23) * 4)]}`);
  }
  map.festive(...TREE.star, "bulb_star");
  // A red cloth and the presents, close to the trunk.
  disc([tx, tz], 2.3, (x, z, d) => {
    if (map.name(x, ty, z) || !map.name(x, ty - 1, z)) return;
    const r = chance(x, ty, z, 24);
    map.festive(x, ty, z, d > 0.35 && r < 0.5 ? `gift_${GIFTS[Math.floor(chance(x, 1, z, 25) * 3)]}[facing=${["south", "east"][Math.floor(r * 50) % 2]}]` : "red_carpet");
  });
}

// Ice with a bank of shovelled snow around it, gaps in the west and the south, a stone lantern beside each gap.
function rink(map) {
  const [cx, cz, rx, rz] = [12.5, -15, 4.7, 3.7];
  for (let x = 6; x <= 19; x += 1) for (let z = -20; z <= -10; z += 1) {
    const d = Math.hypot((x - cx) / rx, (z - cz) / rz), rim = Math.hypot((x - cx) / (rx + 1), (z - cz) / (rz + 1));
    if (d <= 1) map.set(x, 49, z, d < 0.5 ? "ice" : "packed_ice");
    else if (rim <= 1 && !(Math.abs(z - cz) < 1.5 && x < cx) && !(Math.abs(x - cx) < 1.6 && z > cz)) map.set(x, 50, z, `snow[layers=${2 + Math.round(chance(x, 50, z, 26))}]`); // a low rim: three to five layers stood round the ice as a white wall
  }
  glimmer(map, 7, 50, -13, "ny_yukimi"); glimmer(map, 12, 50, -11, "ny_yukimi"); // on the quiet sides of the gaps: people cross the ice from west to east
}

// A little belfry beside the tree: two posts and a roof, so that the bell hangs free, and a lantern over it.
function bell(map) {
  const [x, y, z] = BELL.at;
  for (let a = -1; a <= 1; a += 1) for (let b = -1; b <= 1; b += 1) { map.set(x + a, 49, z + b, "stone_bricks"); map.sweep(x + a, z + b); }
  for (const b of [-1, 1]) post(map, x, 50, z + b, 3);
  map.fill([x, 53, z - 1], [x, 53, z + 1], "stripped_dark_oak_log[axis=z]");
  map.set(x, y - 1, z, "chiseled_stone_bricks"); map.set(x, y, z, "bell"); map.set(x, 52, z, "chochin_white");
  ridge(map, [x, 54, z - 1], "z", 3, "stall");
}

// A fire in the far corner, with a red bench under a paper umbrella.
function fire(map) {
  map.set(18, 50, -22, "campfire[lit=true]");
  ["left", "mid", "right"].forEach((part, i) => stand(map, 17 + i, 50, -24, `ny_bench_${part}`));
  stand(map, 16, 50, -25, "ny_umbrella");
  map.set(16, 50, -22, "stripped_spruce_log[axis=z]"); map.set(16, 50, -21, "stripped_spruce_log[axis=z]");
}
