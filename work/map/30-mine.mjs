// The career mine: the hollow of the island with the station, the railway, a stage for every
// job, the wall of commits, the lake and the lift of bubbles that brings everybody back up.
import { old } from "../north.mjs";

const { COMMITS, MINE, TNTRUN } = old;
import { blend, chance, disc, frame } from "../map-lib.mjs";
import { DROPPER } from "../../src/places.js";
import { gate } from "./83-dropper.mjs";

const LAKE = 4; // the block height of its surface

// Two pictures for the last two stations, larger than a block: a chat with a link that has become a video, and a small Earth.
function models(map) {
  const SIDES = ["down", "up", "north", "south", "west", "east"];
  const C = { sky: "light_blue_concrete", back: "cyan_concrete", white: "white_concrete", ink: "black_concrete", blue: "blue_concrete", red: "red_concrete", grey: "gray_concrete", green: "lime_concrete", sea: "blue_concrete", land: "moss_block", sand: "sandstone_top", ice: "snow", dark: "dark_oak_planks" };
  const textures = Object.fromEntries(Object.entries(C).map(([k, v]) => [k, `block/${v}`]));
  // The chat: everything in pixels of a panel 48 wide and 40 high, every layer a little before the last one.
  let depth = 0;
  const X = (x) => 8 + (x - 24) * 1.3, Y = (y) => 12 + (y - 20) * 1.3;
  const flat = (x, y, w, h, colour) => ({ from: [X(x), Y(y), 0.2], to: [X(x + w), Y(y + h), 1.2 + (depth += 0.04)], faces: { south: { texture: `#${colour}` } } });
  const bubble = (x, y, w, h, colour) => [flat(x, y + 1, w, h - 2, colour), flat(x + 1, y, w - 2, h, colour)];
  const play = () => Array.from({ length: 10 }, (_, i) => flat(24.5 + i, 14.5 - (9 - i) * 0.55, 1, (9 - i) * 1.1 + 1, "white"));
  map.define("ny_chat", { textures, elements: [
    { from: [X(0), Y(0), 0], to: [X(48), Y(40), 1], faces: Object.fromEntries(SIDES.map((side) => [side, { texture: side === "south" ? "#sky" : "#dark" }])) },
    ...bubble(2, 31, 24, 7, "white"), flat(4, 34.6, 18, 1.2, "blue"), flat(4, 32.6, 12, 1.2, "blue"), // the link
    ...bubble(11, 2, 35, 26, "green"), flat(13, 5, 31, 21, "ink"), ...play(), flat(15, 7, 27, 1, "grey"), flat(15, 7, 10, 1, "red"), flat(24, 6.4, 2, 2.2, "white") // the video
  ] });
  // The Earth: voxels of four pixels, 11 across, only their outer faces.
  const R = 5.4, N = 5, size = 3.6, at = new Map();
  const land = (x, y, z) => Math.sin(x * 0.9 + 1.3) + Math.sin(z * 0.8 - y * 0.5) + Math.sin((x + y) * 0.7 + z * 0.4 + 2) > 0.45;
  for (let x = -N; x <= N; x += 1) for (let y = -N; y <= N; y += 1) for (let z = -N; z <= N; z += 1) if (Math.hypot(x, y, z) <= R) at.set(`${x},${y},${z}`, Math.abs(y) > 4.4 ? "ice" : land(x, y, z) ? (Math.abs(y) < 2 && land(x + 2, y, z - 2) ? "sand" : "land") : "sea");
  const NEXT = { down: [0, -1, 0], up: [0, 1, 0], north: [0, 0, -1], south: [0, 0, 1], west: [-1, 0, 0], east: [1, 0, 0] };
  const elements = [];
  for (const [k, colour] of at) {
    const [x, y, z] = k.split(",").map(Number), faces = {};
    for (const [side, [a, b, c]] of Object.entries(NEXT)) if (!at.has(`${x + a},${y + b},${z + c}`)) faces[side] = { texture: `#${colour}` };
    if (Object.keys(faces).length) elements.push({ from: [x, y, z].map((v) => 8 + (v - 0.5) * size), to: [x, y, z].map((v) => 8 + (v + 0.5) * size), faces });
  }
  map.define("ny_earth", { textures, elements });
}

export default function mine(map) {
  models(map);
  const { path, stations } = MINE;
  const onRails = new Set(path.map(([x, , z]) => `${x},${z}`));
  // Does a block get in the way of somebody in the cart?
  const way = new Map();
  for (const [x, y, z] of path) for (let h = 0; h < 3; h += 1) way.set(`${x},${y + h},${z}`, true);
  const clear = (x, y, z) => !way.has(`${x},${y},${z}`);
  const put = (x, y, z, state, over = false) => { if (clear(x, y, z) && (over || !map.name(x, y, z))) map.set(x, y, z, state); };

  takeDown(map);

  // ---- The hollow: every air block that can be reached from its middle ----
  const hollow = new Set(), queue = [[0, 10, -10]];
  hollow.add("0,10,-10");
  while (queue.length) {
    const [x, y, z] = queue.pop();
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const t = [x + dx, y + dy, z + dz], k = t.join();
      if (hollow.has(k) || t[1] > 47 || t[1] < 0 || Math.abs(t[0]) > 52 || Math.abs(t[2]) > 52 || map.name(...t)) continue;
      hollow.add(k); queue.push(t);
    }
  }
  const isAir = (x, y, z) => hollow.has(`${x},${y},${z}`) && !map.name(x, y, z);

  rock(map, hollow);

  // ---- The lake ----
  for (const k of hollow) {
    const [x, y, z] = k.split(",").map(Number);
    if (y > LAKE || y < 1) continue;
    map.set(x, y, z, "water");
  }
  // Light under the water, in patches like lily pads of glowstone.
  for (const [x, z, r, light] of [[-9, -8, 2.5, "sea_lantern"], [2, 14, 2.2, "sea_lantern"], [8, -6, 2.2, "sea_lantern"], [-12, 12, 1.6, "ochre_froglight"], [9, 9, 2, "verdant_froglight"], [-2, 1, 2.6, "pearlescent_froglight"], [-13, 3, 1.5, "sea_lantern"]]) {
    disc([x, z], r, (a, b, d) => { if (map.name(a, 1, b) === "water" && chance(a, 1, b, 3) > d * 0.8) map.set(a, 0, b, light); });
  }

  // ---- The railway ----
  const deck = blend({ spruce_planks: 6, dark_oak_planks: 2, oak_planks: 1 });
  path.forEach(([x, y, z], i) => {
    for (let h = 0; h < 3; h += 1) if (y + h < 49 || z < 25) map.set(x, y + h, z, null);
    if (y < 49) map.set(x, y - 1, z, deck(x, y, z));
  });
  map.rails(path, (i) => {
    const [, y] = path[i], climbs = path[i + 1] && path[i + 1][1] > y;
    return i < 3 || (climbs ? i % 2 === 0 : i % 9 === 4) ? "powered_rail" : "rail";
  });
  map.set(9, 34, 2, "spruce_planks"); map.set(9, 35, 2, "stripped_spruce_log[axis=x]"); // the buffer at the start

  // Trestles under the bridges and wooden frames around the rails.
  path.forEach(([x, y, z], i) => {
    const p = path[i - 1], n = path[i + 1];
    if (!p || !n || y > 46) return;
    const alongX = p[2] === n[2], straight = alongX || p[0] === n[0];
    if (!straight) return;
    const side = (s) => (alongX ? [x, z + s] : [x + s, z]);
    const underHole = (a, b) => a >= MINE.hole[0][0] && a <= MINE.hole[1][0] && b >= MINE.hole[0][2] && b <= MINE.hole[1][2]; // whoever jumps lands in the lake
    if (i % 6 === 2) { // a pier down to the rock, at most 14 blocks
      let low = y - 2;
      while (low > y - 16 && low >= 0 && (!map.name(x, low, z) || map.name(x, low, z) === "water") && clear(x, low, z)) low -= 1;
      if (map.name(x, low, z) && clear(x, low, z)) for (let h = low + 1; h < y - 1; h += 1) map.set(x, h, z, h === y - 2 ? "stripped_spruce_log" : "spruce_fence");
      for (const s of [-1, 1]) { const [a, b] = side(s); if (!map.name(a, y - 1, b) && clear(a, y - 1, b) && !underHole(a, b)) map.set(a, y - 1, b, `spruce_stairs[facing=${alongX ? (s < 0 ? "south" : "north") : s < 0 ? "east" : "west"},half=top]`); }
    }
    const onStage = stations.some((s) => Math.abs(s.rail - i) < 5);
    if (i % 8 === 5 && !onStage && p[1] === y && n[1] === y) { // a frame with a lantern, as in an abandoned mineshaft
      const free = [-1, 1].every((s) => { const [a, b] = side(s); return !underHole(a, b) && [0, 1, 2, 3].every((h) => !map.name(a, y - 1 + h, b) && !onRails.has(`${a},${b}`)); }) && !map.name(x, y + 3, z);
      if (!free) return;
      for (const s of [-1, 1]) { const [a, b] = side(s); map.fill([a, y - 1, b], [a, y + 2, b], "spruce_fence"); map.set(a, y + 3, b, "spruce_planks"); map.set(a, y + 4, b, "spruce_slab"); }
      map.set(x, y + 3, z, `stripped_spruce_log[axis=${alongX ? "z" : "x"}]`);
      const [a, b] = side(1);
      map.set(alongX ? a + 1 : a, y + 3, alongX ? b : b + 1, `wall_torch[facing=${alongX ? "east" : "south"}]`);
    }
  });

  station(map);
  commits(map);
  for (const [n, s] of stations.entries()) stage(map, s, STAGES[n]);

  // ---- The lift of bubbles and the hole above the lake ----
  const [lx, lz] = MINE.lift;
  map.set(lx, 0, lz, "soul_sand");
  for (let y = 1; y <= 49; y += 1) {
    map.set(lx, y, lz, "bubble_column_up");
    if (y > LAKE && y < 49) {
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) map.set(lx + dx, y, lz + dz, y % 12 === 8 ? "chiseled_copper" : "glass");
      if (y % 12 === 8) for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) map.set(lx + dx, y, lz + dz, "copper_block");
    }
  }
  for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { map.fill([lx + dx, 1, lz + dz], [lx + dx, LAKE + 1, lz + dz], "copper_block"); map.set(lx + dx, LAKE + 2, lz + dz, "lantern"); }
  // Open above the water on all four sides, with a landing stage around it that reaches the line of the railway: nobody has to dive.
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) map.fill([lx + dx, LAKE + 1, lz + dz], [lx + dx, LAKE + 2, lz + dz], null);
  const pier = blend({ spruce_planks: 4, dark_oak_planks: 1 });
  map.fill([lx - 2, LAKE, lz - 2], [lx + 2, LAKE, lz + 2], (x, y, z) => (Math.max(Math.abs(x - lx), Math.abs(z - lz)) === 2 || Math.abs(x - lx) + Math.abs(z - lz) === 1 ? pier(x, y, z) : undefined));
  map.fill([lx - 1, LAKE, lz - 4], [lx, LAKE, lz - 3], pier);
  const [[hx, hy, hz], [gx, , gz]] = MINE.hole;
  map.fill([hx, hy, hz], [gx, hy, gz], null);
  map.fill([hx - 1, 1, hz - 1], [gx + 1, LAKE, gz + 1], (x, y, z) => (hollow.has(`${x},${y},${z}`) ? "water" : undefined)); // no ice where people land
  map.fill([hx - 1, 0, hz - 1], [gx + 1, 0, gz + 1], "prismarine");

  arena(map);
  gateRoom(map);
  void isAir; void put;
}

// The rock itself is plain here; 67-lush.mjs lays moss and dripstone over it.
function rock(map, hollow) {
  const seen = new Set();
  for (const k of hollow) {
    const [x, y, z] = k.split(",").map(Number);
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const t = [x + dx, y + dy, z + dz], name = map.name(...t);
      if (!name || seen.has(t.join())) continue;
      seen.add(t.join());
      if (t[1] > 45 || !/^(stone|andesite|cyan_terracotta|polished_andesite|clay|cracked_stone_bricks|stone_bricks|granite|dirt|cobblestone)$/.test(name)) continue;
      if ((t[0] > 10 && t[1] > 32 && t[2] > -12 && t[2] < 19 && t[0] < 40)) continue; // the forge keeps its walls
      map.set(...t, t[1] < 16 ? "deepslate" : "stone");
    }
  }
}

// The platform where the cave opens into the hollow.
function station(map) {
  const floor = blend({ spruce_planks: 5, oak_planks: 1 });
  map.fill([8, 34, -1], [15, 34, 4], (x, y, z) => (x === 9 && z < 2 ? undefined : x === 10 ? "polished_andesite" : floor(x, y, z)));
  map.fill([10, 35, -1], [15, 38, 4], null);
  map.fill([8, 35, -1], [8, 38, 4], null);
  for (const [x, z] of [[15, -1], [15, 4], [12, 4]]) for (let y = 33; y > 20; y -= 1) { if (map.name(x, y, z)) break; map.set(x, y, z, y === 33 ? "stripped_spruce_log" : "spruce_fence"); }
  // A small roof over the waiting cart. Behind the rails there is only a fence: from here one looks over the whole cave.
  map.fill([8, 35, 0], [8, 35, 3], "spruce_fence");
  for (const z of [-1, 4]) map.fill([8, 35, z], [8, 38, z], "dark_oak_log");
  for (const z of [-1, 4]) { map.set(11, 35, z, "polished_deepslate"); map.fill([11, 36, z], [11, 37, z], "dark_oak_log"); map.fill([9, 38, z], [12, 38, z], "stripped_dark_oak_log[axis=x]"); }
  map.fill([9, 39, 0], [12, 39, 3], "dark_oak_planks");
  for (const [z, y, side] of [[-2, 38, "south"], [-1, 39, "south"], [0, 40, "south"], [1, 41, "south"], [2, 41, "north"], [3, 40, "north"], [4, 39, "north"]]) map.fill([9, y, z], [13, y, z], `nether_brick_stairs[facing=${side}]`);
  for (const [x, type] of [[8, "dark_oak_planks"], [12, "dark_oak_planks"]]) { map.fill([x, 39, 0], [x, 40, 3], (a, y, z) => (y === 40 && (z === 0 || z === 3) ? undefined : type)); }
  map.fill([13, 39, 0], [13, 39, 3], "dark_oak_slab[type=top]");
  for (const z of [0, 3]) map.set(11, 38, z, "lantern[hanging=true]");
  map.set(9, 38, 2, "lantern[hanging=true]");
  map.fill([10, 35, 4], [11, 35, 4], "spruce_fence"); map.fill([14, 35, 4], [15, 35, 4], "spruce_fence");
  // Luggage, a map of the line, a bench.
  map.set(15, 35, 3, "barrel[facing=up]"); map.set(15, 36, 3, "lantern"); map.set(14, 35, 3, "barrel[facing=west]");
  map.set(12, 35, -1, "spruce_stairs[facing=north]"); map.set(13, 35, -1, "spruce_stairs[facing=north]"); map.set(14, 35, -1, null);

  // Down to the wall of commits: stairs through the rock, then a bridge over the rails.
  map.fill([13, 28, -13], [15, 37, -2], (x, y, z) => (y > 34 - Math.min(6, -1 - z) ? (map.name(x, y, z) ? null : undefined) : undefined));
  for (let i = 0; i < 6; i += 1) {
    const z = -2 - i, y = 33 - i;
    for (const x of [13, 14]) { map.set(x, y, z, "spruce_stairs[facing=south]"); map.set(x, y - 1, z, "spruce_planks"); map.fill([x, y + 1, z], [x, y + 3, z], null); }
    for (const x of [12, 15]) { if (!map.name(x, y, z)) map.set(x, y, z, "spruce_planks"); if (!map.name(x, y + 1, z)) map.set(x, y + 1, z, "spruce_fence"); }
  }
  map.set(14, 35, -1, null); map.set(13, 35, -1, null); map.set(12, 35, -1, "spruce_stairs[facing=east]");
  map.fill([12, 28, -8], [15, 28, -13], floor); map.fill([12, 29, -8], [14, 31, -13], null);
  map.fill([8, 28, -13], [11, 28, -12], floor); map.fill([8, 29, -13], [11, 31, -12], null);
  for (let z = -8; z >= -13; z -= 1) map.set(15, 29, z, "spruce_fence");
  map.fill([8, 29, -14], [15, 29, -14], "spruce_fence"); map.fill([8, 28, -14], [15, 28, -14], "spruce_slab[type=top]");
  map.fill([10, 29, -11], [11, 29, -11], "spruce_fence"); map.fill([10, 28, -11], [11, 28, -11], "spruce_slab[type=top]");
  map.set(12, 29, -9, "spruce_fence"); map.set(12, 29, -10, "spruce_fence"); map.set(15, 30, -10, "lantern"); map.set(12, 29, -11, "spruce_fence"); map.set(12, 29, -8, "spruce_fence");
  map.set(10, 30, -14, "lantern");
}

// The wall of commits with its frame and the balcony in front of it.
function commits(map) {
  const [x0, y0, z0] = COMMITS.at, x1 = x0 + 52, y1 = y0 + 6;
  map.fill([x0 - 2, y0 - 2, z0 - 1], [x1 + 2, y1 + 2, z0 - 1], blend({ deepslate_tiles: 6, cracked_deepslate_tiles: 1, deepslate_bricks: 1 }));
  map.fill([x0 - 1, y0 - 1, z0], [x1 + 1, y1 + 1, z0], (x, y) => (x < x0 || x > x1 || y < y0 || y > y1 ? ((x - x0) % 4 === 2 && (y < y0 || y > y1) ? "ochre_froglight" : "polished_deepslate") : null));
  map.fill([x0 - 1, y1 + 1, z0 + 1], [x1 + 1, y1 + 1, z0 + 1], "deepslate_tile_stairs[facing=north,half=top]");
  map.fill([x0 - 1, y0 - 2, z0], [x1 + 1, y0 - 2, z0], "deepslate_tile_stairs[facing=north,half=top]");
  map.fill([x0, y0, z0 + 1], [x1, y1, z0 + 3], (x, y, z) => (map.name(x, y, z) ? null : undefined)); // nothing in front of it
  // The balcony hangs on the wall of the glass shaft.
  const floor = blend({ spruce_planks: 5, dark_oak_planks: 1 });
  map.fill([-7, 28, -9], [7, 28, -4], (x, y, z) => (map.name(x, y, z) ? undefined : x === -7 || x === 7 || z === -9 ? "stripped_spruce_log[axis=x]" : floor(x, y, z)));
  map.fill([6, 28, -13], [7, 28, -10], floor); map.fill([5, 29, -13], [5, 29, -10], "spruce_fence"); map.fill([5, 28, -13], [5, 28, -10], "spruce_slab[type=top]"); map.fill([6, 29, -14], [7, 29, -14], "spruce_fence"); map.fill([6, 28, -14], [7, 28, -14], "spruce_slab[type=top]");
  map.fill([6, 29, -13], [7, 31, -4], null);
  map.fill([-7, 29, -9], [5, 29, -9], "spruce_fence"); map.fill([-7, 29, -8], [-7, 29, -4], "spruce_fence"); map.fill([7, 29, -10], [7, 29, -4], "spruce_fence"); map.fill([8, 29, -11], [8, 29, -11], "spruce_fence");
  map.fill([8, 28, -11], [8, 28, -11], "spruce_slab[type=top]");
  // It goes on to where the newest days are, at the end of the wall.
  map.fill([15, 29, -13], [15, 29, -12], null);
  map.fill([16, 28, -13], [26, 28, -11], floor); map.fill([16, 28, -14], [26, 28, -14], "spruce_slab[type=top]");
  map.fill([16, 29, -14], [26, 29, -14], "spruce_fence"); map.fill([16, 29, -11], [26, 29, -11], "spruce_fence"); map.fill([26, 29, -13], [26, 29, -12], "spruce_fence");
  for (const x of [16, 21, 26]) { map.set(x, 30, -11, "lantern"); map.fill([x, 25, -12], [x, 27, -12], "spruce_fence"); map.set(x, 27, -13, "spruce_stairs[facing=south,half=top]"); }
  for (const x of [-7, 5]) map.set(x, 30, -9, "lantern");
  for (const x of [-6, -2, 2, 6]) { map.set(x, 27, -4, "spruce_fence"); map.set(x, 26, -4, "spruce_fence"); map.set(x, 27, -5, "spruce_stairs[facing=south,half=top]"); }
  // Somewhere to sit and look.
  for (const x of [-4, -3, -1, 0]) map.set(x, 29, -5, "dark_oak_stairs[facing=south]");
  map.set(-2, 29, -5, "barrel[facing=up]"); map.set(-2, 30, -5, "potted_fern");
}

// ---- One small stage for every job ----
// A box of 7 x 6 that is open towards the rails, with a board for the sign above the opening.
function stage(map, { set: [[x0, y0, z0], [x1, , z1]], open, sign }, { walls, floor, roof, trim, light = "lantern[hanging=true]", build }) {
  const corner = { east: [x1, y0, z1], west: [x0, y0, z0], north: [x1, y0, z0], south: [x0, y0, z1] }[open];
  const f = frame(map, corner, open), solid = (s) => (typeof s === "function" ? s : () => s);
  const w = solid(walls), g = solid(floor);
  f.fill([0, 0, 0], [6, 0, 5], (u, h, v) => g(...f.at(u, h, v)));
  f.fill([0, 1, 0], [6, 6, 5], null);
  f.fill([0, 1, 1], [0, 5, 5], (u, h, v) => w(...f.at(u, h, v)));
  f.fill([6, 1, 1], [6, 5, 5], (u, h, v) => w(...f.at(u, h, v)));
  f.fill([1, 1, 5], [5, 5, 5], (u, h, v) => w(...f.at(u, h, v)));
  f.fill([0, 1, 0], [0, 4, 0], trim); f.fill([6, 1, 0], [6, 4, 0], trim);
  f.fill([0, 5, 0], [6, 6, 0], "dark_oak_planks"); // the board
  f.fill([0, 6, 1], [6, 6, 5], roof);
  f.fill([-1, 7, 0], [7, 7, 0], "spruce_slab"); f.fill([0, 7, 1], [6, 7, 1], "spruce_slab");
  f.set(-1, 5, 0, "wall_torch[facing=L]"); f.set(7, 5, 0, "wall_torch[facing=R]");
  for (const u of [1, 5]) f.set(u, 5, 1, "ochre_froglight"); // footlights behind the board
  if (light) f.set(3, 5, 3, light);
  // A step from the rails to the stage, and beams under it.
  f.fill([0, 0, -1], [6, 0, -1], (u, h, v) => (map.name(...f.at(u, h, v)) ? undefined : "spruce_slab[type=top]"));
  for (const [u, v] of [[0, 0], [6, 0], [0, 5], [6, 5]]) { const [x, y, z] = f.at(u, -1, v); for (let h = y; h > y - 14; h -= 1) { if (map.name(x, h, z) && map.name(x, h, z) !== "water") break; map.set(x, h, z, "stripped_dark_oak_log"); } }
  build(f);
  void sign;
}

const STAGES = [
  { // Education: a classroom
    walls: blend({ bookshelf: 3, spruce_planks: 1 }), floor: "oak_planks", roof: "spruce_planks", trim: "stripped_oak_log",
    build(f) {
      f.front(5, 4, ["sOOOs", "sbbbs", "sbbbs", "ooooo"], { s: "bookshelf", b: "black_concrete", o: "oak_planks", O: "stripped_oak_log[axis=U]" }, 1);
      f.set(2, 1, 4, "oak_slab"); f.set(2, 2, 4, "white_candle[candles=2,lit=true]"); f.set(3, 1, 4, "lectern[facing=F,has_book=true]"); f.set(4, 1, 4, "chiseled_bookshelf[facing=F]"); f.set(4, 2, 4, "potted_azalea_bush");
      for (const u of [1, 3, 5]) { f.set(u, 1, 2, "oak_stairs[facing=F,half=top]"); f.set(u, 1, 1, "spruce_stairs[facing=F]"); }
      f.set(1, 2, 2, "cup"); f.set(5, 2, 2, "screen_code[facing=F]"); f.set(3, 2, 2, "red_candle");
      f.set(1, 1, 4, "barrel[facing=up]"); f.set(1, 2, 4, "white_carpet"); f.set(5, 1, 4, "bookshelf"); f.set(5, 2, 4, "enchanting_table");
    }
  },
  { // Mirasoft: the first desk, boxes for a marketplace
    walls: blend({ white_concrete: 4, light_gray_concrete: 1 }), floor: "spruce_planks", roof: "smooth_stone", trim: "stripped_birch_log",
    build(f) {
      f.front(5, 4, ["wwwww", "gyyyg", "gyyyg", "wwwww"], { w: "white_concrete", g: "lime_concrete", y: "glass" }, 1);
      f.set(2, 1, 4, "birch_slab[type=top]"); f.set(3, 1, 4, "birch_slab[type=top]"); f.set(4, 1, 4, "birch_slab[type=top]");
      f.set(2, 2, 4, "screen_code[facing=F]"); f.set(3, 2, 4, "screen_site[facing=F]"); f.set(4, 2, 4, "cup"); f.set(3, 1, 3, "birch_stairs[facing=F]");
      f.set(1, 1, 4, "barrel[facing=F]"); f.set(1, 2, 4, "barrel[facing=up]"); f.set(1, 3, 4, "barrel[facing=R]"); f.set(1, 1, 3, "barrel[facing=up]"); f.set(1, 2, 3, "gift_gold");
      f.set(5, 1, 4, "potted_bamboo"); f.set(5, 1, 2, "barrel[facing=up]"); f.set(5, 1, 1, "barrel[facing=L]"); f.set(5, 2, 2, "barrel[facing=F]");
      f.fill([2, 1, 1], [4, 1, 2], "lime_carpet");
    }
  },
  { // amoCRM: a funnel that turns calls into deals
    walls: blend({ blue_concrete: 3, light_blue_concrete: 1 }), floor: "polished_andesite", roof: "blue_concrete", trim: "quartz_pillar", light: null,
    build(f) {
      f.front(4, 4, ["LLLLL", " lll ", "  h  ", "  G  "], { L: "light_blue_concrete", l: "cyan_concrete", h: "hopper[facing=down]", G: "gold_block" }, 1);
      f.front(3, 4, ["S...s", ".S.s."], { S: "quartz_stairs[facing=R,half=top]", s: "quartz_stairs[facing=L,half=top]" }, 1);
      f.set(2, 1, 4, "raw_gold_block"); f.set(4, 1, 4, "emerald_block"); f.set(3, 1, 3, "gold_block"); f.set(2, 1, 3, "light_weighted_pressure_plate");
      f.set(1, 1, 2, "smooth_quartz_slab[type=top]"); f.set(1, 2, 2, "screen_table[facing=F]"); f.set(1, 1, 1, "quartz_stairs[facing=F]");
      f.set(5, 1, 2, "smooth_quartz_slab[type=top]"); f.set(5, 2, 2, "screen_table[facing=F]"); f.set(5, 1, 1, "quartz_stairs[facing=F]");
      f.set(1, 5, 3, "sea_lantern"); f.set(5, 5, 3, "sea_lantern");
    }
  },
  { // Web Themes Development: a workshop where sites get their looks
    walls: "stripped_dark_oak_wood", floor: "dark_oak_planks", roof: "dark_oak_planks", trim: "dark_oak_log",
    build(f) {
      f.front(5, 4, ["abacb", "cdedc", "fgfhf", "ooooo"], { a: "white_concrete", b: "orange_glazed_terracotta", c: "cyan_glazed_terracotta", d: "yellow_glazed_terracotta", e: "magenta_glazed_terracotta", f: "light_blue_glazed_terracotta", g: "lime_glazed_terracotta", h: "pink_glazed_terracotta", o: "dark_oak_planks" }, 1);
      for (const [u, colour] of [[1, "red"], [2, "yellow"], [4, "blue"]]) { f.set(u, 1, 4, "cauldron"); f.set(u, 2, 4, `${colour}_carpet`); }
      f.set(3, 1, 4, "loom[facing=F]"); f.set(5, 1, 4, "cartography_table");
      f.set(1, 1, 2, "crafting_table"); f.set(1, 2, 2, "screen_site[facing=F]"); f.set(5, 1, 2, "smithing_table"); f.set(5, 2, 2, "screen_code[facing=F]");
      f.set(1, 1, 1, "dark_oak_stairs[facing=F]"); f.set(5, 1, 1, "dark_oak_stairs[facing=F]"); f.set(3, 1, 2, "magenta_carpet"); f.set(3, 1, 1, "orange_carpet"); f.set(2, 1, 2, "yellow_carpet");
    }
  },
  { // Codico: a browser window as big as the wall
    walls: "gray_concrete", floor: "light_gray_concrete", roof: "gray_concrete", trim: "polished_deepslate", light: null,
    build(f) {
      f.front(5, 5, ["rygLL", "bbbbb", "bwwcc", "WWWcc", "WgWWW"], { r: "red_concrete", y: "yellow_concrete", g: "lime_concrete", L: "light_gray_concrete", b: "light_blue_concrete", w: "sea_lantern", c: "orange_concrete", W: "white_concrete" }, 1);
      f.set(2, 1, 2, "dark_oak_slab[type=top]"); f.set(3, 1, 2, "dark_oak_slab[type=top]"); f.set(4, 1, 2, "dark_oak_slab[type=top]");
      f.set(2, 2, 2, "screen_code[facing=F]"); f.set(3, 2, 2, "screen_code[facing=F]"); f.set(4, 2, 2, "cup"); f.set(3, 1, 1, "black_concrete"); f.set(3, 1, 1, "spruce_stairs[facing=F]");
      f.set(1, 1, 4, "potted_fern"); f.set(5, 1, 4, "barrel[facing=up]"); f.set(5, 2, 4, "potted_cactus"); f.set(1, 5, 2, "pearlescent_froglight"); f.set(5, 5, 2, "pearlescent_froglight");
    }
  },
  { // Sorevis: one desk for orders of every kind: a cake, a lesson on a screen, a call-out with the toolbox
    walls: blend({ smooth_sandstone: 4, birch_planks: 1 }), floor: "birch_planks", roof: "dark_oak_planks", trim: "green_concrete",
    build(f) {
      f.front(5, 4, ["GGGGG", "wgwwg", "gwwgw", "SSSSS"], { G: "green_concrete", g: "lime_concrete", w: "white_concrete", S: "smooth_sandstone" }, 1);
      f.set(1, 1, 3, "quartz_stairs[facing=L]"); f.set(1, 2, 4, "cake"); f.set(1, 1, 4, "smooth_quartz"); f.set(2, 1, 4, "smooth_quartz_slab[type=top]"); f.set(2, 2, 4, "pink_candle[candles=2,lit=true]");
      f.set(5, 1, 3, "quartz_stairs[facing=R]"); f.set(5, 1, 4, "smooth_quartz"); f.set(5, 2, 4, "cup_toolbox[facing=F]"); f.set(4, 1, 4, "smooth_quartz_slab[type=top]"); f.set(4, 2, 4, "screen_lesson[facing=F]");
      f.set(3, 1, 2, "dark_oak_slab[type=top]"); f.set(3, 2, 2, "screen_table[facing=F]"); f.set(3, 1, 3, "green_carpet"); f.set(3, 1, 4, "green_carpet"); f.set(2, 1, 2, "green_carpet"); f.set(4, 1, 2, "green_carpet"); f.set(1, 1, 1, "potted_azalea_bush"); f.set(5, 1, 1, "potted_azalea_bush");
    }
  },
  { // Ayalito: coffee machines and the store behind them
    walls: blend({ brown_concrete: 2, stripped_jungle_wood: 3 }), floor: "jungle_planks", roof: "jungle_planks", trim: "stripped_jungle_log",
    build(f) {
      for (const [u, light] of [[1, "ochre_froglight"], [2, "ochre_froglight"], [3, "ochre_froglight"]]) { f.set(u, 1, 4, "dropper[facing=F]"); f.set(u, 2, 4, "dispenser[facing=F]"); f.set(u, 3, 4, light); f.set(u, 4, 4, "brown_concrete"); f.set(u, 1, 3, u === 2 ? "cup" : "polished_blackstone_pressure_plate"); }
      f.set(4, 1, 4, "barrel[facing=F]"); f.set(5, 1, 4, "barrel[facing=F]"); f.set(4, 2, 4, "barrel[facing=up]"); f.set(5, 2, 4, "barrel[facing=F]"); f.set(5, 3, 4, "barrel[facing=up]"); f.set(5, 1, 3, "barrel[facing=up]"); f.set(5, 2, 3, "screen_table[facing=F]");
      f.set(1, 1, 1, "jungle_fence"); f.set(1, 2, 1, "brown_carpet"); f.set(5, 1, 1, "composter[level=0]"); f.set(3, 1, 1, "brown_carpet"); f.set(2, 1, 2, "brown_carpet"); f.set(3, 1, 2, "brown_carpet");
    }
    },
  { // smari: a link goes in, a video comes out
    walls: "stripped_dark_oak_wood", floor: "dark_oak_planks", roof: "dark_oak_planks", trim: "stripped_dark_oak_log",
    build(f) {
      f.set(3, 2, 4, "ny_chat[facing=F]"); f.set(3, 2, 3, "light[level=12]");
      ["left", "mid", "right"].forEach((part, i) => f.set(2 + i, 5, 1, `ny_catch_${part}[facing=F]`)); // what it has caught
      f.set(1, 1, 4, "barrel[facing=up]"); f.set(1, 2, 4, "cup_tea[facing=F]"); f.set(1, 1, 3, "barrel[facing=R]"); f.set(1, 1, 2, "ny_tub[facing=F]");
      f.set(5, 1, 4, "jukebox"); f.set(5, 1, 3, "note_block"); f.set(5, 1, 2, "ny_postbox[facing=F]");
      f.fill([2, 1, 1], [4, 1, 3], "light_blue_carpet"); f.fill([3, 1, 1], [3, 1, 3], "white_carpet");
    }
  },
  { // Genesis: a small Earth over the savanna where its people live
    walls: (x, y) => (y > 30 ? "light_blue_concrete" : y > 29 ? "white_concrete" : "orange_terracotta"), floor: blend({ grass_block: 4, coarse_dirt: 1 }), roof: "waxed_oxidized_cut_copper", trim: "stripped_dark_oak_log", light: null,
    build(f) {
      f.set(3, 3, 3, "ny_earth[facing=F]"); f.set(3, 5, 3, "iron_chain"); f.set(3, 3, 1, "light[level=13]");
      const tree = (u, v, tall) => { for (let h = 1; h <= tall; h += 1) f.set(u, h, v, h === tall ? "savanna_trunk_fork" : "savanna_trunk"); f.set(u, tall + 1, v, "savanna_crown"); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!f.name(u + a, tall + 1, v + b)) f.set(u + a, tall + 1, v + b, "savanna_crown_small"); };
      tree(1, 4, 2); tree(5, 3, 1);
      f.set(4, 1, 2, "campfire[lit=true]"); for (const [u, v] of [[2, 1], [1, 2], [5, 1], [2, 4], [4, 4], [3, 3]]) f.set(u, 1, v, "short_dry_grass");
    }
  }
];

// Room for the TNT run: pillars, lights, a basin with a ladder back to the start. The floors come from 70-games.mjs.
function arena(map) {
  const [{ from: [x0, top, z0], to: [x1, , z1] }] = TNTRUN.floors, low = 16;
  const a = [x0 - 1, z0 - 1], b = [x1 + 1, z1 + 1];
  map.fill([a[0], low - 1, a[1]], [b[0], top + 4, b[1]], (x, y, z) => (map.name(x, y, z) && y < top + 4 ? null : undefined));
  map.fill([a[0], low - 1, a[1]], [b[0], low - 1, b[1]], blend({ deepslate_tiles: 5, cracked_deepslate_tiles: 1, sea_lantern: 0.25 }));
  map.fill([a[0], low, a[1]], [b[0], low + 1, b[1]], (x, y, z) => (x === a[0] || x === b[0] || z === a[1] || z === b[1] ? "polished_deepslate" : y === low ? "water" : null));
  for (const x of [a[0], b[0]]) for (const z of [a[1], b[1]]) map.fill([x, low + 1, z], [x, top + 3, z], (p, y) => (y % 4 === 1 ? "ochre_froglight" : "polished_deepslate"));
  for (const y of [top + 3]) { map.fill([a[0], y, a[1]], [b[0], y, a[1]], "polished_deepslate_slab"); map.fill([a[0], y, b[1]], [b[0], y, b[1]], "polished_deepslate_slab"); map.fill([a[0], y, a[1]], [a[0], y, b[1]], "polished_deepslate_slab"); map.fill([b[0], y, a[1]], [b[0], y, b[1]], "polished_deepslate_slab"); }
  // Walls all around: it lies inside the cliff now. The cart passes on its southern side and looks in.
  const brick = blend({ deepslate_bricks: 6, cracked_deepslate_bricks: 1, deepslate_tiles: 2 }, 3);
  map.fill([a[0], low + 2, a[1]], [b[0], top + 3, b[1]], (x, y, z) => {
    if ((x !== a[0] && x !== b[0] && z !== a[1] && z !== b[1]) || ((x === a[0] || x === b[0]) && (z === a[1] || z === b[1]))) return undefined;
    if (x === a[0] && y > top) return undefined; // towards the place to start from
    return z === b[1] && y % 5 > 1 && y < top && (x - a[0]) % 4 > 1 ? "iron_bars" : y % 5 === 4 ? "polished_deepslate" : brick(x, y, z);
  });
  for (const [p, q] of [[[b[0] + 1, a[1] - 1], [b[0] + 1, b[1]]], [[a[0], a[1] - 1], [b[0], a[1] - 1]]]) map.fill([p[0], low - 1, p[1]], [q[0], top + 3, q[1]], (x, y, z) => (map.name(x, y, z) ? undefined : "stone")); // no gap behind them
  // The place to start from, and stairs to it from the station above.
  const [sx, sy, sz] = TNTRUN.start, y0 = Math.round(sy - 0.5);
  map.fill([sx - 1, y0, sz - 2], [sx + 1, y0, 8], (x, y, z) => (x === x0 ? undefined : blend({ deepslate_tiles: 3, polished_deepslate: 1 })(x, y, z)));
  map.fill([sx - 1, y0 + 1, sz - 2], [sx + 1, y0 + 3, 8], (x, y, z) => (y === y0 + 3 && z < 5 ? undefined : null));
  for (let i = 0; i < 4; i += 1) for (const x of [sx - 1, sx]) { const y = 34 - i, z = 5 + i; map.fill([x, y, z], [x, y + 3, z], null); map.set(x, y, z, "spruce_stairs[facing=north]"); map.set(x, y - 1, z, "spruce_planks"); }
  for (let z = -1; z <= 8; z += 1) if (z < 0 || z > 2) map.set(sx + 1, y0 + 1, z, "iron_bars");
  for (let z = -1; z <= 8; z += 1) map.set(sx - 1, y0 + 1, z, z > 4 ? null : "iron_bars");
  map.set(sx - 1, y0 + 2, -1, "lantern"); map.set(sx + 1, y0 + 2, 3, "lantern"); map.set(sx + 1, y0 + 2, -1, "lantern");
  // Out of the water: a ladder on the western side.
  for (let y = low; y <= y0; y += 1) { map.set(a[0], y, sz + 3, y === low ? "water" : null); map.set(a[0] - 1, y, sz + 3, "polished_deepslate"); map.set(a[0], y, sz + 3, y > low ? "ladder[facing=east]" : "water"); }
  map.set(a[0], y0 + 1, sz + 3, null);
  map.set(a[0] - 1, y0, sz + 3, "polished_deepslate"); map.set(a[0] - 1, y0 + 1, sz + 3, null);
}

// The shaft of the dropper stood in the middle of the cave. Its blocks are kept for 83-dropper.mjs, which builds it up
// again under the north: [[x, y, z] from its middle, state].
export const SHAFT = [];
function takeDown(map) {
  const X = 1, Z = 4;
  map.each((x, y, z, { name, props }) => {
    const a = Math.abs(x - X), b = Math.abs(z - Z);
    if (y < 5 || y > 47 || Math.max(a, b, (a + b) / 1.4) > 7.6) return;
    SHAFT.push([[x - X, y, z - Z], name + (props && Object.keys(props).length ? `[${Object.entries(props).map((p) => p.join("=")).join()}]` : "")]);
  });
  for (const [[x, y, z]] of SHAFT) map.set(x + X, y, z + Z, null);
  for (let i = SHAFT.length - 1; i >= 0; i -= 1) if (SHAFT[i][0][1] < 17) SHAFT.splice(i, 1);
}

// The room beside the plaza from which one used to jump into it: a portal leads to the dropper now.
function gateRoom(map) {
  const wall = blend({ stone_bricks: 5, cracked_stone_bricks: 1, mossy_stone_bricks: 1 });
  map.fill([-7, 44, 9], [5, 49, 14], (x, y, z) => (y === 49 ? (map.name(x, y, z) ? undefined : "stone_bricks") : x === -7 || x === 5 || z <= 10 || z === 14 || y === 44 || y === 48 && z === 11 ? wall(x, y, z) : y === 45 ? "polished_andesite" : null));
  gate(map, DROPPER.gate, "north");
  map.set(-1, 47, 11, "wall_torch[facing=south]"); map.set(3, 47, 11, "wall_torch[facing=south]");
  map.set(-5, 48, 12, "lantern[hanging=true]"); map.set(4, 46, 13, "barrel[facing=up]"); map.set(4, 47, 13, "lantern"); map.set(-6, 46, 11, "barrel[facing=south]");
  // Stairs from the plaza, west of the steps of the pavilion.
  for (let i = 0; i < 4; i += 1) {
    const z = 17 - i, y = 49 - i;
    map.fill([-5, y, z], [-5, 51, z], (x, h) => (h > 50 && z === 14 && map.name(x, h, z) ? undefined : null));
    map.set(-5, y, z, "stone_brick_stairs[facing=south]");
    map.set(-5, y - 1, z, "stone_bricks");
    for (const x of [-6, -4]) map.fill([x, 44, z], [x, 48, z], wall);
  }
  map.fill([-5, 46, 14], [-5, 48, 14], (x, y) => (y === 46 ? "stone_brick_stairs[facing=south]" : null));
}
