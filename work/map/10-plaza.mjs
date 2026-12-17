// The plaza: the New Year tree, the fair, the ice rink, lights on every roof.
import { BIRTHDAY, COUNTDOWN, TREE } from "../../src/places.js";
import { LIGHTS } from "./00-blocks.mjs";
import { bench, chance, disc, lamp, stall, string } from "../map-lib.mjs";

const COLOURS = Object.keys(LIGHTS), GIFTS = ["red", "green", "blue", "gold", "white"];

export default function plaza(map) {
  tree(map);
  rink(map);
  countdown(map);

  // The fair. Cocoa, gingerbread, toys for the tree.
  stall(map, [-14, 49, 12], "east", ["red_wool"], (f) => {
    f.set(1, 2, 0, "cup"); f.set(3, 2, 0, "cup"); f.set(2, 2, 0, "red_candle[candles=2,lit=true]");
    f.set(1, 2, 2, "barrel[facing=F]"); f.set(2, 2, 2, "smoker[facing=F,lit=true]"); f.set(3, 2, 2, "barrel[facing=F]"); f.set(1, 3, 2, "brown_concrete"); f.set(3, 3, 2, "brown_concrete"); f.set(1, 1, 1, "cauldron");
  });
  stall(map, [12, 49, -4], "east", ["green_wool"], (f) => {
    f.set(0, 2, 0, "cake"); f.set(1, 2, 0, "candle_cake[lit=true]"); f.set(3, 2, 0, "cake"); f.set(1, 2, 2, "barrel[facing=F]"); f.set(2, 2, 2, "furnace[facing=F,lit=true]"); f.set(3, 2, 2, "barrel[facing=F]"); f.set(1, 1, 1, "barrel[facing=up]");
  });
  stall(map, [-6, 49, -8], "north", ["light_blue_wool"], (f) => {
    map.festive(...f.at(1, 2, 0), "gift_red"); map.festive(...f.at(3, 2, 0), "gift_green"); map.festive(...f.at(2, 2, 0), "gift_gold");
    f.set(1, 2, 2, "chiseled_bookshelf[facing=F]"); f.set(2, 2, 2, "loom[facing=F]"); f.set(3, 2, 2, "barrel[facing=F]"); f.set(1, 1, 1, "barrel[facing=up]"); f.set(1, 2, 1, "potted_red_tulip");
  });

  // Fires to warm the hands at, with logs and benches around.
  for (const [x, z] of [[-10, -12], [3, 19]]) {
    map.set(x, 50, z, "campfire[lit=true]");
    map.set(x - 2, 50, z, "stripped_spruce_log[axis=z]"); map.set(x - 2, 50, z + 1, "stripped_spruce_log[axis=z]");
    bench(map, [x, 50, z - 2], [x + 1, z - 2], "north");
  }
  bench(map, [14, 50, 14], [13, 14], "south"); bench(map, [-12, 50, -2], [-12, 0], "west"); bench(map, [17, 50, 3], [17, 4], "east", "dark_oak"); bench(map, [-3, 50, 16], [-2, 16], "north", "dark_oak");
  for (const [x, z, axis] of [[-13, -9, "x"], [9, -4, "z"], [-13, 7, "z"], [15, 12, "x"], [8, 13, "z"], [-4, 19, "x"], [13, 2, "z"], [-2, -10, "z"], [4, -20, "x"], [18, -15, "x"], [-13, -17, "x"]]) if (!map.name(x, 50, z) && map.name(x, 49, z)) lamp(map, x, 50, z, axis);

  // Three snowmen of different tempers.
  for (const [x, z, look, hat] of [[-8, 11, "east", "black_carpet"], [16, -4, "west", "red_carpet"], [5, -19, "south", "flower_pot"]]) {
    map.set(x, 50, z, "snow_block"); map.set(x, 51, z, "snow_block"); map.set(x, 52, z, `carved_pumpkin[facing=${look}]`); map.set(x, 53, z, hat);
  }

  roofs(map);
  // Over the streets: warm lanterns all year, coloured lights for the holiday.
  for (const [x, y, z, axis] of [[-13, 58, -3, "x"], [-13, 58, 9, "x"], [15, 58, -1, "x"], [15, 58, 9, "x"], [-3, 58, -15, "z"], [5, 58, 18, "z"]]) string(map, [x, y, z], axis, { lights: "lanterns", sag: 2.2 });
  for (const [x, y, z, axis] of [[-13, 59, 0, "x"], [-13, 60, 6, "x"], [-13, 59, 12, "x"], [15, 59, -4, "x"], [15, 60, 3, "x"], [15, 59, 12, "x"], [-5, 60, -14, "z"], [-4, 60, 18, "z"], [1, 60, 18, "z"]]) string(map, [x, y, z], axis, { sag: 3 });
}

function tree(map) {
  const [tx, ty, tz] = TREE.at, top = TREE.star[1], foot = ty + 3;
  // Its branches need the room that other trees took.
  map.fill([tx - 8, ty, tz - 6], [tx + 14, top + 1, tz + 8], (x, y, z) => (/leaves|_log$|_wood$|vine/.test(map.name(x, y, z) ?? "") && z > -19 ? null : undefined));
  map.fill([tx, ty, tz], [tx, top - 1, tz], "spruce_log");
  for (const [x, z, axis] of [[1, 0, "x"], [-1, 0, "x"], [0, 1, "z"], [0, -1, "z"]]) map.set(tx + x, ty, tz + z, `spruce_wood[axis=${axis}]`);
  const radius = (y) => { const t = (y - foot) / (top - foot); return 5.9 * (1 - t) ** 0.9 + 0.5 - (((y - foot) % 3) * 0.75) * (1 - t * 0.5); };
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
    if (!map.name(x, y - 1, z) && !leaf.has(`${x},${y - 1},${z}`) && Math.hypot(x - tx, z - tz) > radius(y) - 1.1 && chance(x, y, z, 22) < 0.34) map.festive(x, y - 1, z, `ball_${["red", "gold", "blue", "white"][Math.floor(chance(x, y, z, 23) * 4)]}`);
  }
  map.festive(...TREE.star, "bulb_star");
  // A rug and the presents.
  disc([tx, tz], 4.3, (x, z, d) => {
    if (map.name(x, ty, z) || !map.name(x, ty - 1, z)) return;
    const r = chance(x, ty, z, 24);
    map.festive(x, ty, z, d > 0.35 && d < 0.95 && r < 0.36 && !(x > 2 && z > -13) ? `gift_${GIFTS[Math.floor(chance(x, 1, z, 25) * 5)]}[facing=${["south", "east"][Math.floor(r * 50) % 2]}]` : d > 0.8 ? "white_carpet" : "red_carpet");
  });
}

// Ice with a fence of snow and fences, a gap on two sides.
function rink(map) {
  const [cx, cz, rx, rz] = [14.5, -9, 5.4, 4.2];
  for (let x = 7; x <= 22; x += 1) for (let z = -15; z <= -3; z += 1) {
    const d = Math.hypot((x - cx) / rx, (z - cz) / rz), rim = Math.hypot((x - cx) / (rx + 1), (z - cz) / (rz + 1));
    if (d <= 1) {
      map.fill([x, 50, z], [x, 53, z], (a, b, c) => (/leaves|log|wood|carpet|grass/.test(map.name(a, b, c) ?? "") ? null : undefined));
      if (map.name(x, 50, z)) continue;
      map.set(x, 49, z, Math.abs(Math.hypot(x - cx, (z - cz) * 1.2) - 2.6) < 0.5 ? "blue_ice" : "packed_ice");
    } else if (rim <= 1 && !map.name(x, 50, z) && map.name(x, 49, z) && !(Math.abs(z + 9) < 1.5 && x < cx) && !(Math.abs(x - 15) < 1.5 && z > cz)) {
      map.set(x, 50, z, "spruce_fence");
      if ((x * 7 + z * 3) % 5 === 0) map.set(x, 51, z, "lantern");
    }
  }
}

// The walls for the two countdowns, one above the other on two legs: New Year and the owner's birthday.
function countdown(map) {
  const [x0, low, zf] = COUNTDOWN.at, z = Math.round(zf - 0.5), half = (COUNTDOWN.width - 1) / 2, h = (COUNTDOWN.height - 1) / 2;
  const top = BIRTHDAY.at[1] + (BIRTHDAY.height - 1) / 2;
  map.fill([x0 - half - 1, 50, z - 1], [x0 + half + 1, top + 2, z + 1], (a, b, c) => (/leaves|log|wood/.test(map.name(a, b, c) ?? "") ? null : undefined));
  // The old street lamp in front of them moves to their right.
  for (let y = 50; y <= 54; y += 1) for (let x = 10; x <= 12; x += 1) for (let c = -13; c <= -11; c += 1) if (/anvil|cobblestone_wall|oak_trapdoor|glowstone/.test(map.name(x, y, c) ?? "")) map.set(x, y, c, null);
  lamp(map, x0 + half + 3, 50, z, "z");
  for (const s of [-1, 1]) map.fill([x0 + s * (half + 1), 50, z], [x0 + s * (half + 1), top + 1, z], "stripped_dark_oak_log");
  map.fill([x0 - half, low - h - 1, z], [x0 + half, low - h - 1, z], "dark_oak_slab[type=top]");
  map.fill([x0 - half, low - h, z], [x0 + half, top, z], "black_concrete");
  map.fill([x0 - half, low + h + 1, z], [x0 + half, BIRTHDAY.at[1] - (BIRTHDAY.height - 1) / 2 - 1, z], "stripped_dark_oak_log[axis=x]");
  map.fill([x0 - half, top + 1, z], [x0 + half, top + 1, z], "dark_oak_slab");
  for (let x = x0 - half; x <= x0 + half; x += 1) for (const y of [low + h + 1, top + 1]) map.festive(x, y, z + 1, `bulbs_0${(x + 30) % 3}[facing=south]`);
}

// Along the edge of every roof around the plaza: icicles, and lights for the holiday.
function roofs(map) {
  const top = new Map(), R = 47;
  const roof = (n) => /^(nether_brick|red_nether_brick|dark_oak|end_stone_brick|sandstone|spruce|polished_blackstone|deepslate)_?(s|stairs|slab|bricks|planks|brick)?/.test(n) && !/log|wood|fence|leaves|trapdoor/.test(n);
  for (let x = -R; x <= R; x += 1) for (let z = -R; z <= R; z += 1) { let y = 90; while (y > 49 && !map.name(x, y, z)) y -= 1; if (y > 52) top.set(`${x},${z}`, y); }
  const at = (x, z) => top.get(`${x},${z}`) ?? 0;
  for (const [k, y] of top) {
    const [x, z] = k.split(",").map(Number);
    if (y > 76 || !roof(map.name(x, y, z))) continue;
    const under = !map.name(x, y - 1, z) && !map.name(x, y - 2, z) && !map.name(x, y - 3, z);
    if (under) { const r = chance(x, y, z, 31); if (r < 0.5 && !/slab/.test(map.name(x, y, z))) map.set(x, y - 1, z, `icicle_${r < 0.22 ? "long" : "short"}[facing=${r < 0.12 || r > 0.4 ? "south" : "east"}]`); }
    if (Math.hypot(x - 1, z - 4) > 46) continue;
    const open = [["south", 0, 1], ["north", 0, -1], ["east", 1, 0], ["west", -1, 0]].filter(([, dx, dz]) => at(x + dx, z + dz) < y - 3);
    if (open.length !== 1 && open.length !== 2) continue;
    for (const [, dx, dz] of open) if (!map.name(x + dx, y, z + dz)) map.festive(x + dx, y, z + dz, `bulbs_0${(((x + z) % 3) + 3) % 3}[facing=${dz ? "south" : "east"}]`);
  }
}
