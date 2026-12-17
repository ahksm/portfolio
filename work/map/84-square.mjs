// The winter square between the plaza and the northern quarter. Five blocks of the way to the club are always free;
// to the left of it the fair in one row, to the right the ice and behind it the tree, over the beginning the clock.
import { BELL, COUNTDOWN, LUCKY, PRESENTS, TREE } from "../../src/places.js";
import { LIGHTS } from "./00-blocks.mjs";
import { bench, blend, chance, disc, lamp, stall, string } from "../map-lib.mjs";
import { BY, EAST, SEAM, between, west } from "../north.mjs";

const COLOURS = Object.keys(LIGHTS), GIFTS = ["red", "green", "blue", "gold", "white"];
const WAY = [-1, 3]; // x of the way to the club
const FIRST = -10, LAST = SEAM - BY + 1; // its rows of z, south to north

export default function square(map) {
  ground(map);
  tree(map);
  rink(map);
  fair(map);
  clock(map);
  // Lamps only beside the way.
  for (const z of [-17, -24, -30]) for (const x of [WAY[0] - 2, WAY[1] + 2]) if (!map.name(x, 50, z)) lamp(map, x, 50, z, "z");
  // The bell beside the tree.
  const [bx, by, bz] = BELL.at;
  map.set(bx, by - 1, bz, "chiseled_stone_bricks"); map.set(bx, by, bz, "bell");
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) map.set(bx + dx, by - 1, bz + dz, `stone_brick_stairs[facing=${dx > 0 ? "west" : dx < 0 ? "east" : dz > 0 ? "north" : "south"}]`);
  // A fire in the far corner, between the ice and the mine's old gate.
  map.set(18, 50, -22, "campfire[lit=true]");
  bench(map, [17, 50, -24], [19, -24], "north"); bench(map, [20, 50, -23], [20, -21], "east"); map.set(16, 50, -22, "stripped_spruce_log[axis=z]"); map.set(16, 50, -21, "stripped_spruce_log[axis=z]");
  for (const [x, y, z] of [...PRESENTS.map((p) => p.at), ...LUCKY]) if (between(x, y, z) || (z > SEAM && z <= FIRST && x >= -9 && x <= EAST)) { if (!map.name(x, y - 1, z)) throw new Error(`nothing under ${x}, ${y}, ${z}`); map.set(x, y, z, null); map.festive(x, y, z, null); }

  // The wreath on the door of Anilay, and crumbs that the move left in the air.
  map.festive(-1, 55, -33, "wreath[facing=south]");
  for (const p of [[21, 54, -27], [21, 65, -33], [15, 59, -59], [15, 59, -58]]) map.set(...p, null);
  for (const p of [[-15, 65, -36], [20, 57, -37], [20, 58, -37], [20, 58, -36], [20, 58, -35], [20, 57, -34], [20, 57, -36], [20, 57, -35]]) if (/^bulb/.test(map.name(...p) ?? "")) map.set(...p, null); else map.festive(...p, null);
}

function ground(map) {
  const stones = blend({ polished_andesite: 5, polished_diorite: 3, andesite: 1 });
  for (let x = -9; x <= EAST; x += 1) for (let z = LAST; z <= FIRST; z += 1) {
    if (x < west(Math.min(z, SEAM))) continue;
    // Nothing of what stood here before: bushes, lamps, steps.
    for (let y = 50; y <= 64; y += 1) if (map.name(x, y, z) && !(x >= 19 && z >= -17) && !(x < -7 && y > 56)) map.set(x, y, z, null);
    const way = x >= WAY[0] && x <= WAY[1], across = z >= -13; // the way to the club; the street along the gardens
    const round = Math.abs(Math.hypot(x - TREE.at[0], z - TREE.at[2]) - 7) < 1.1;
    map.set(x, 49, z, way || across || round ? stones(x, 49, z) : chance(x, 49, z, 61) < 0.1 ? "coarse_dirt" : "grass_block");
    if (!map.name(x, 48, z)) map.set(x, 48, z, "dirt");
  }
}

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
  // Two strings of lights wind around it; balls hang from the tips of the branches.
  const FACES = [["south", 0, 1], ["north", 0, -1], ["east", 1, 0], ["west", -1, 0]];
  for (const k of leaf) {
    const [x, y, z] = k.split(",").map(Number), angle = Math.atan2(z - tz, x - tx) / (2 * Math.PI) + 0.5;
    const turn = (y - foot) / 3 + angle;
    for (const [facing, dx, dz] of FACES) {
      if (map.name(x + dx, y, z + dz)) continue;
      const step = Math.floor((angle * 2 * Math.PI * radius(y)) / 1.6);
      if (turn % 1 < 0.36 && (x - tx) * dx + (z - tz) * dz > 0) map.festive(x + dx, y, z + dz, `bulb_${COLOURS[(((step + y) % 6) + 6) % 6]}[facing=${facing}]`);
    }
    if (!map.name(x, y - 1, z) && !leaf.has(`${x},${y - 1},${z}`) && Math.hypot(x - tx, z - tz) > radius(y) - 1.1 && chance(x, y, z, 22) < 0.3) map.festive(x, y - 1, z, `ball_${["red", "gold", "blue", "white"][Math.floor(chance(x, y, z, 23) * 4)]}`);
  }
  map.festive(...TREE.star, "bulb_star");
  // A rug and the presents, close to the trunk.
  disc([tx, tz], 2.9, (x, z, d) => {
    if (map.name(x, ty, z) || !map.name(x, ty - 1, z)) return;
    const r = chance(x, ty, z, 24);
    map.festive(x, ty, z, d > 0.35 && r < 0.42 ? `gift_${GIFTS[Math.floor(chance(x, 1, z, 25) * 5)]}[facing=${["south", "east"][Math.floor(r * 50) % 2]}]` : d > 0.8 ? "white_carpet" : "red_carpet");
  });
}

// Ice with a fence around it and gaps in the west and the south.
function rink(map) {
  const [cx, cz, rx, rz] = [12.5, -15, 4.7, 3.7];
  for (let x = 6; x <= 19; x += 1) for (let z = -20; z <= -10; z += 1) {
    const d = Math.hypot((x - cx) / rx, (z - cz) / rz), rim = Math.hypot((x - cx) / (rx + 1), (z - cz) / (rz + 1));
    if (d <= 1) map.set(x, 49, z, Math.abs(Math.hypot(x - cx, (z - cz) * 1.2) - 2.6) < 0.5 ? "blue_ice" : "packed_ice");
    else if (rim <= 1 && !(Math.abs(z - cz) < 1.5 && x < cx) && !(Math.abs(x - cx) < 1.6 && z > cz)) {
      map.set(x, 50, z, "spruce_fence");
      if ((x * 7 + z * 3) % 5 === 0) map.set(x, 51, z, "lantern");
    }
  }
}

// Cocoa, gingerbread, toys for the tree: three stalls in a row, their backs to the studio.
function fair(map) {
  stall(map, [-6, 49, -17], "east", ["red_wool"], (f) => {
    f.set(1, 2, 0, "cup"); f.set(3, 2, 0, "cup"); f.set(2, 2, 0, "red_candle[candles=2,lit=true]");
    f.set(1, 2, 2, "barrel[facing=F]"); f.set(2, 2, 2, "smoker[facing=F,lit=true]"); f.set(3, 2, 2, "barrel[facing=F]"); f.set(1, 3, 2, "brown_concrete"); f.set(3, 3, 2, "brown_concrete"); f.set(1, 1, 1, "cauldron");
  });
  stall(map, [-6, 49, -23], "east", ["green_wool"], (f) => {
    f.set(0, 2, 0, "cake"); f.set(1, 2, 0, "candle_cake[lit=true]"); f.set(3, 2, 0, "cake"); f.set(1, 2, 2, "barrel[facing=F]"); f.set(2, 2, 2, "furnace[facing=F,lit=true]"); f.set(3, 2, 2, "barrel[facing=F]"); f.set(1, 1, 1, "barrel[facing=up]");
  });
  stall(map, [-6, 49, -29], "east", ["light_blue_wool"], (f) => {
    map.festive(...f.at(1, 2, 0), "gift_red"); map.festive(...f.at(3, 2, 0), "gift_green"); map.festive(...f.at(2, 2, 0), "gift_gold");
    f.set(1, 2, 2, "chiseled_bookshelf[facing=F]"); f.set(2, 2, 2, "loom[facing=F]"); f.set(3, 2, 2, "barrel[facing=F]"); f.set(1, 1, 1, "barrel[facing=up]"); f.set(1, 2, 1, "potted_red_tulip");
  });
}

// The gate with the clock at the beginning of the square, high enough to walk and to look through.
function clock(map) {
  const { at: [x0, y0, zf], width, height } = COUNTDOWN, z = Math.round(zf - 0.5), half = (width - 1) / 2, low = y0 - (height - 1) / 2, top = y0 + (height - 1) / 2;
  for (const s of [-1, 1]) {
    const x = x0 + s * (half + 1);
    map.set(x, 50, z, "polished_blackstone_bricks"); map.fill([x, 51, z], [x, top + 1, z], "stripped_dark_oak_log");
    map.set(x, top + 2, z, "dark_oak_slab");
    map.set(x - s, low - 2, z, "lantern[hanging=true]"); map.set(x - s, low - 1, z, `dark_oak_stairs[facing=${s < 0 ? "west" : "east"},half=top]`);
  }
  map.fill([x0 - half + 1, low - 1, z], [x0 + half - 1, low - 1, z], "dark_oak_slab[type=top]");
  map.fill([x0 - half, low, z], [x0 + half, top, z], "black_concrete");
  map.fill([x0 - half, top + 1, z], [x0 + half, top + 1, z], "dark_oak_slab");
  for (let x = x0 - half; x <= x0 + half; x += 1) for (const s of [-1, 1]) map.festive(x, top + 1, z + s, `bulbs_0${(x + 30) % 3}[facing=${s > 0 ? "south" : "north"}]`);
  void string;
}
