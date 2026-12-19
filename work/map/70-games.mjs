// The mini-games: the parkour over the roofs (src/course.js) and the blocks that the games put up and take away.
import { PAINT } from "../../src/dropper-levels.js";
import { FINISH, SECTIONS, START, STOPS, platform } from "../../src/course.js";
import { DROPPER, TNTRUN } from "../../src/places.js";
import { old } from "../north.mjs";
import { garland } from "./01-street.mjs";

const box = (from, to, texture, more = {}) => ({ from, to, faces: Object.fromEntries(["down", "up", "north", "south", "west", "east"].map((side) => [side, { texture, ...more }])) });

export default function games(map) {
  models(map);
  parkour(map);
  map.need(...Object.values(PAINT)); // the pictures in the dropper
  // The floors of the TNT run, and light without a lamp between them: whoever runs has to see the holes.
  map.need("sand", "gravel", "red_sand", "tnt", "iron_bars[north=true,south=true,west=false,east=false]");
  map.need("target", "gold_block", "rug_red", "rug_blue"); // what flies at the range
  for (const { from: [x0, y, z0], to: [x1, , z1] } of TNTRUN.floors) for (const x of [x0 + 3, x1 - 3]) for (const z of [z0 + 3, z1 - 3]) map.set(x, y + 2, z, "light");
  counter(map);
}

// A striped cloth on the counter of the range. It makes the counter a little higher than a block: fingers, whose
// jumps come by themselves, would hop over it into the void otherwise.
function counter(map) {
  for (const colour of ["red", "white"]) map.define(`cloth_${colour}`, { textures: { wool: `block/${colour}_wool` }, elements: [box([0, 0, 0], [16, 1, 16], "#wool", { uv: [0, 0, 16, 16] }), box([0, -5, 15.9], [16, 0, 16.4], "#wool", { uv: [0, 0, 16, 5] })] });
  const { counter: [tx, y, z] } = old.RANGE;
  for (let x = tx - 2; x <= tx + 4; x += 1) if (x !== tx) map.set(x, y, z, x % 2 ? "cloth_red" : "cloth_white");
}

// The bottom of the dropper: over red sandstone in the light of glowstone water looks like mud. One has to see from
// the top what to aim at, so the pool is lined with blue and lit by sea lanterns.
export function pool(map) {
  const [[x0, y0, z0], [x1, , z1]] = DROPPER.shaft, floor = y0 - 3, water = (x, z) => map.name(x, floor + 1, z) === "water";
  for (let x = x0 - 1; x <= x1 + 1; x += 1) for (let z = z0 - 1; z <= z1 + 1; z += 1) {
    const dx = Math.abs(x - (x0 + x1) / 2), dz = Math.abs(z - (z0 + z1) / 2);
    if (water(x, z)) map.set(x, floor, z, dx % 3 === 0 && dz % 3 === 0 ? "sea_lantern" : "light_blue_concrete");
    else if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => water(x + a, z + b)) && map.name(x, floor + 1, z) === "red_sandstone") map.set(x, floor + 1, z, "light_blue_concrete");
  }
}

// Steps of the parkour that the game has no block for. Models face south.
function models(map) {
  // Presents as large as a block, flying carpets, heads of half a block as on every parkour server.
  for (const [name, paper, ribbon] of [["red", "red_wool", "yellow_wool"], ["green", "green_wool", "red_wool"], ["gold", "yellow_wool", "red_wool"], ["blue", "light_blue_wool", "white_wool"]]) {
    map.define(`present_${name}`, { textures: { paper: `block/${paper}`, ribbon: `block/${ribbon}` }, elements: [box([0, 0, 0], [16, 16, 16], "#paper"), box([6, -0.1, -0.2], [10, 16.2, 16.2], "#ribbon"), box([-0.2, -0.1, 6], [16.2, 16.2, 10], "#ribbon")] });
  }
  for (const [name, wool, rim] of [["red", "red_wool", "yellow_wool"], ["blue", "blue_wool", "light_blue_wool"]]) {
    const tassels = [1, 4, 7, 10, 13].flatMap((x) => [box([x, -2, 0], [x + 1.5, 0.5, 0.5], "#rim"), box([x, -2, 15.5], [x + 1.5, 0.5, 16], "#rim")]);
    map.define(`rug_${name}`, { textures: { wool: `block/${wool}`, rim: `block/${rim}` }, elements: [box([0, 0, 0], [16, 1, 16], "#rim"), box([1.5, 0.1, 1.5], [14.5, 1.1, 14.5], "#wool"), box([6, 0.2, 6], [10, 1.2, 10], "#rim"), ...tassels] });
  }
  const cube = [[4, 0, 4], [12, 8, 12]], whole = { uv: [0, 0, 16, 16] };
  const head = box(...cube, "#side", whole);
  head.faces.south.texture = "#face"; head.faces.up.texture = head.faces.down.texture = "#top";
  map.define("head_pumpkin", { textures: { side: "block/pumpkin_side", face: "block/jack_o_lantern", top: "block/pumpkin_top" }, elements: [head] });
  const mark = (x, y, w, h) => box([x, y, 11.9], [x + w, y + h, 12.1], "#black");
  map.define("head_creeper", { textures: { skin: "block/lime_concrete_powder", black: "block/black_concrete" }, elements: [box(...cube, "#skin", whole), mark(5, 4, 2, 2), mark(9, 4, 2, 2), mark(7, 2, 2, 2), mark(6, 1, 1, 2), mark(9, 1, 1, 2)] });
  // A pillar of a candy cane: red and white by turns.
  map.define("candy", { textures: { red: "block/red_concrete", white: "block/white_concrete" }, elements: [box([0, 0, 0], [16, 16, 16], "#white"), box([-0.1, 0, -0.1], [16.1, 4, 16.1], "#red"), box([-0.1, 8, -0.1], [16.1, 12, 16.1], "#red")] });
  // The head of a reindeer: eyes, a red nose, antlers at the sides, where nobody has to land.
  const antler = (x, s) => [box([x, 15, 5], [x + 2, 25, 7], "#horn"), box([x + (s < 0 ? -4 : 2), 19, 5], [x + (s < 0 ? 0 : 6), 21, 7], "#horn"), box([x + (s < 0 ? -4 : 4), 21, 5], [x + (s < 0 ? -2 : 6), 24, 7], "#horn")];
  map.define("deer", { textures: { fur: "block/brown_wool", black: "block/black_concrete", nose: "block/red_concrete", muzzle: "block/brown_terracotta", horn: "block/stripped_oak_log" }, elements: [
    box([0, 0, 0], [16, 16, 16], "#fur"), box([4, 2, 16], [12, 8, 20], "#muzzle"), box([6, 5, 20], [10, 9, 22], "#nose"), box([2, 9, 15.9], [5, 12, 16.2], "#black"), box([11, 9, 15.9], [14, 12, 16.2], "#black"), ...antler(-2.1, -1), ...antler(16.1, 1)
  ] });
  // The number of a checkpoint: a red cloth under a bar on the post of its lantern, the digit three squares wide and five high.
  ["010110010010111", "111001111100111", "111001011001111", "101101111001001", "111100111001111", "111100111101111"].forEach((digit, i) => {
    const squares = [...digit].flatMap((on, k) => (on === "1" ? [box([5 + (k % 3) * 2, 11.6 - Math.floor(k / 3) * 2, 10.95], [7 + (k % 3) * 2, 13.6 - Math.floor(k / 3) * 2, 11.25], "#digit")] : []));
    map.define(`cloth_banner_number_${i + 1}`, { textures: { wood: `block/${i ? "dark_oak" : "spruce"}_planks`, cloth: "block/red_wool", digit: "block/white_wool" }, elements: [box([6, 0, 6], [10, 16, 10], "#wood"), box([2, 14, 9.8], [14, 15.4, 11.4], "#wood"), box([3, 1.6, 10.2], [13, 14, 11], "#cloth"), ...squares] });
  });
  // A flag on a pole of spruce, as high as a block; the cloth blows to the east.
  map.define("cloth_banner_flag", { textures: { pole: "block/spruce_planks", red: "block/red_wool", white: "block/white_wool" }, elements: [box([6, 0, 6], [10, 16, 10], "#pole"), box([10, 5, 7.6], [27, 15, 8.4], "#red"), box([10, 9, 7.5], [27, 11, 8.5], "#white")] });
  // The sack of presents that burst on the roof: on its side, the mouth to the south, what fell out of it before the mouth.
  map.define("sack", { textures: { cloth: "block/brown_wool", dark: "block/brown_terracotta", red: "block/red_wool", gold: "block/yellow_wool", ribbon: "block/white_wool" }, elements: [
    box([2, 0, 1], [14, 11, 13], "#cloth"), box([3, 1, 13], [13, 10, 15], "#cloth"), box([4, 2, 15], [12, 9, 16.4], "#dark"), box([5, 10, 3], [11, 12.5, 8], "#cloth"),
    box([3, 0, 16.5], [9, 5, 22], "#red"), box([5.5, -0.1, 16.3], [6.5, 5.2, 22.2], "#ribbon"), box([9.5, 0, 17.5], [13.5, 3.5, 21], "#gold")
  ] });
  // A layer of cake under the pink icing of a plate, and a white stick under a sweet.
  const cake = { textures: { side: "block/cake_side", bottom: "block/cake_bottom" }, elements: [{ from: [0, 0, 0], to: [16, 16, 16], faces: { down: { texture: "#bottom", uv: [1, 1, 15, 15] }, ...Object.fromEntries(["north", "south", "west", "east"].map((side) => [side, { texture: "#side", uv: [1, 8, 15, 16] }])) } }] };
  map.define("cake_layer", cake);
  map.define("candy_stick", { textures: { white: "block/white_concrete" }, elements: [box([6.5, 0, 6.5], [9.5, 16, 9.5], "#white")] });
}

// What may be cut away to make room for a jump.
const SOFT = /_leaves$|^pink_wool$|_stained_glass$|^spruce_wood$|^spruce_fence$|^bulb|^icicle|^vine$/;

function parkour(map) {
  // Room for the jumps: the crowns of the cherry trees open up around them. room: every cell that has to stay free, with
  // the stops and jumps that need it; the scenery below may not take any of it.
  const own = new Set(STOPS.flatMap(({ cells }) => cells.map(String))), hard = new Map(), room = new Map();
  let cut = 0;
  const open = (x, y, z, why) => {
    if (why !== undefined) { const at = String([x, y, z]); if (!room.has(at)) room.set(at, new Set()); room.get(at).add(why); }
    if (why === "finish") return; // the tower is not cut into
    for (const layer of [(fn) => fn(), (fn) => map.festive(fn)]) layer(() => {
      const name = map.name(x, y, z);
      if (!name || own.has(String([x, y, z]))) return;
      if (SOFT.test(name)) { map.set(x, y, z, null); cut += 1; } else hard.set(`${x}, ${y}, ${z}`, name);
    });
  };
  const near = (from, to) => from.cells.flatMap((a) => to.cells.map((b) => [Math.hypot(a[0] - b[0], a[2] - b[2]), a, b])).sort((a, b) => a[0] - b[0])[0];
  STOPS.forEach((to, i) => {
    // Beside and right under a step there is nothing to land on by mistake, around the slime least of all. Below the step
    // itself something may be built: nobody can stand there.
    const r = to.block === "slime_block" ? 2 : 1;
    for (const [x, y, z] of to.cells) if (!to.start && !to.finish) for (let dx = -r; dx <= r; dx += 1) for (let dz = -r; dz <= r; dz += 1) for (let h = -1; h <= 4; h += 1) open(x + dx, y + h, z + dz, dx || dz || h > 0 ? i : undefined);
    if (!i) return;
    const [far, a, b] = near(STOPS[i - 1], to), low = Math.min(a[1], b[1]), high = Math.max(a[1], b[1]);
    for (let k = 0; k <= far * 2; k += 1) {
      const x = Math.round(a[0] + ((b[0] - a[0]) * k) / (far * 2)), z = Math.round(a[2] + ((b[2] - a[2]) * k) / (far * 2));
      for (let dx = -1; dx <= 1; dx += 1) for (let dz = -1; dz <= 1; dz += 1) for (let y = low + 1; y <= high + 4; y += 1) open(x + dx, y, z + dz, to.finish ? "finish" : `jump ${i}`);
    }
  });
  if (hard.size) console.log(`  beside the parkour: ${[...hard].map(([at, name]) => `${name} ${at}`).join("; ")}`);
  // Scenery goes anywhere but into that room; mine: the stop whose own room a thing may use (the post of a plate). Right under
  // a step nobody can stand, so there only the lines of the jumps count.
  const refused = [];
  const free = (x, y, z, mine) => {
    const at = String([x, y, z]), why = [...(room.get(at) ?? [])], under = own.has(String([x, y + 1, z]));
    return !own.has(at) && why.every((w) => w === mine || (under && typeof w === "number"));
  };
  const put = (x, y, z, state, mine) => {
    if (!free(x, y, z, mine)) { refused.push(`${state.replace(/\[.*/, "")} ${x}, ${y}, ${z}`); return false; }
    map.set(x, y, z, state);
    return true;
  };
  put.free = free;

  const [px, py, pz] = START.plate;
  map.set(px, py, pz, "light_weighted_pressure_plate");
  // From the landing behind the green gate three steps lead up to the plate, so nobody has to jump before the start.
  for (let z = pz - 2; z <= pz; z += 1) {
    for (const x of [px + 1, px + 2]) map.set(x, py - 2, z, "polished_andesite");
    map.set(px + 1, py - 1, z, "polished_andesite_stairs[facing=west,half=bottom,shape=straight]");
  }
  for (const { steps } of SECTIONS) for (const { cells, block, ladder } of steps) {
    for (const cell of cells) map.set(...cell, block);
    if (ladder) {
      const [[x, y0, z], [, y1]] = ladder, [cx, , cz] = cells[0];
      for (let y = y0; y <= y1; y += 1) map.set(x, y, z, `ladder[facing=${x < cx ? "west" : x > cx ? "east" : z < cz ? "north" : "south"}]`);
    }
  }
  SECTIONS.forEach((section, i) => { if (section.checkpoint) checkpoint(map, put, section, i + 1, STOPS.findIndex((stop) => stop.checkpoint === section.checkpoint)); });
  street(map, put);
  presents(map, put);
  frost(map, put);
  sweets(map, put);
  roofs(map, put);
  sleigh(map);

  const [[x0, y0, z0], [x1, , z1]] = FINISH.floor;
  for (let z = z0; z <= z1; z += 1) if (!map.name(x0, y0, z)) map.set(x0, y0, z, "dark_oak_planks");
  map.set(...FINISH.plate, "light_weighted_pressure_plate");
  console.log(`  parkour: ${STOPS.length - 1} jumps, ${cut} blocks of the trees cut away, up to ${x1}, ${z1}`);
  if (refused.length) console.log(`  kept out of the way of the jumps: ${refused.join("; ")}`);
}

// Where a thing can be put on top of what is below it, between two heights: the free cell over the highest block.
const onTop = (map, x, z, low, high) => { for (let y = high; y >= low; y -= 1) if (map.name(x, y, z)) return y + 1; return null; };
const SIDES4 = [[1, 0, "east", "west"], [-1, 0, "west", "east"], [0, 1, "south", "north"], [0, -1, "north", "south"]]; // dx, dz, the side it is on, facing back

// ---- The checkpoints: small places of their own ----
// Under the floor of a plate: the underside narrows to the middle and something hangs below it. The plate of the ice is a
// piece of the frozen cloud, that of the sweets a cake on a plate, the deck on the roofs stands on a post; the sleigh is
// a thing of its own.
const UNDERSIDES = {
  spruce_planks: { block: "stripped_spruce_log", wood: "spruce", fence: "spruce_fence", hang: "lantern[hanging=true]" },
  snow_block: { block: "stone_bricks", wood: "stone_brick", fence: "dark_oak_fence", hang: "lantern[hanging=true]", icicles: true },
  packed_ice: { ice: true, fence: "dark_oak_fence" },
  pink_wool: { cake: true, fence: "dark_oak_fence" },
  dark_oak_planks: { block: "dark_oak_log", wood: "dark_oak", fence: "dark_oak_fence", hang: "lantern[hanging=true]", pillar: true },
  red_concrete: { fence: "dark_oak_fence" }
};

// A platform, its golden plate, what it rests on, and a post at the corner that is in nobody's way: a lantern on top and,
// turned to where one comes from, a cloth with the number of the plate.
function checkpoint(map, put, { checkpoint: at, floor }, n, index) {
  const [x, y, z] = at, kind = UNDERSIDES[floor];
  for (const cell of platform(at)) map.set(...cell, floor);
  map.set(x, y + 1, z, "light_weighted_pressure_plate");
  const corners = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  if (kind.block) {
    put(x, y - 1, z, kind.block, index); put(x, y - 2, z, kind.block, index);
    for (const [dx, dz, , back] of SIDES4) put(x + dx, y - 1, z + dz, `${kind.wood}_stairs[facing=${back},half=top]`, index);
    for (const [dx, dz] of corners) put(x + dx, y - 1, z + dz, `${kind.wood}_slab[type=top]`, index);
    if (kind.pillar) { // down to the ridge, with a lantern on each side under the deck
      for (let h = y - 3; h > y - 9 && !map.name(x, h, z); h -= 1) put(x, h, z, kind.block, index);
      for (const [dx, dz] of SIDES4) put(x + dx, y - 2, z + dz, kind.hang, index);
    } else put(x, y - 3, z, kind.hang, index);
    if (kind.icicles) for (const [dx, dz] of corners) put(x + dx, y - 2, z + dz, "icicle_long", index);
  }
  if (kind.ice) {
    put(x, y - 1, z, "packed_ice", index); put(x, y - 2, z, "blue_ice", index); put(x, y - 3, z, "icicle_long", index);
    for (const [dx, dz] of SIDES4) { put(x + dx, y - 1, z + dz, "packed_ice", index); put(x + dx, y - 2, z + dz, "icicle_long", index); }
    for (const [dx, dz] of corners) put(x + dx, y - 1, z + dz, "icicle_short", index);
  }
  if (kind.cake) for (const [cx, , cz] of platform(at)) { put(cx, y - 1, cz, "cake_layer", index); put(cx, y - 2, cz, "smooth_quartz_slab[type=top]", index); }

  // The post: of the places beside a corner the one furthest from every other step, where nothing else has to stay free.
  const others = STOPS.filter((stop, i) => Math.abs(i - index) <= 6 && i !== index);
  let best = null;
  for (const [dx, dz] of corners) for (const [a, b] of [[dx * 2, dz], [dx, dz * 2]]) {
    const cells = [-1, 0, 1, 2].map((h) => [x + a, y + h, z + b]);
    if (cells.some(([p, q, r], k) => (k ? map.name(p, q, r) : false) || !put.free(p, q, r, index))) continue;
    const room = Math.min(...others.flatMap(({ cells: theirs }) => theirs.map(([p, , q]) => Math.hypot(p - x - a, q - z - b))));
    if (!best || room > best.room) best = { room, a, b };
  }
  if (!best) { console.log(`  no room for the post of checkpoint ${n}`); return; }
  const [ax, az] = [x + best.a, z + best.b], [fx, , fz] = STOPS[index - 1].cells.reduce((p, c) => (Math.hypot(c[0] - x, c[2] - z) < Math.hypot(p[0] - x, p[2] - z) ? c : p));
  const facing = Math.abs(fx - ax) > Math.abs(fz - az) ? (fx > ax ? "east" : "west") : fz > az ? "south" : "north";
  if (kind.block && !map.name(ax, y - 1, az)) put(ax, y - 1, az, kind.block, index);
  if (kind.ice && !map.name(ax, y - 1, az)) put(ax, y - 1, az, "packed_ice", index);
  put(ax, y, az, kind.fence, index);
  put(ax, y + 1, az, `cloth_banner_number_${n}[facing=${facing}]`, index);
  put(ax, y + 2, az, "lantern", index);
}

// ---- What explains every part of the way ----

// Christmas Street: a lantern hangs under every beam, a garland runs along the house, a wreath between its windows.
function street(map, put) {
  for (const [x, y, z] of [[-27, 54, 19], [-29, 54, 20], [-31, 55, 19]]) put(x, y, z, "lantern[hanging=true]");
  try { garland(map, [-26, 59.45, 18], [-33, 59.45, 18], { sag: 0.4, every: 2 }); } catch (error) { console.log(`  no garland on the street of the parkour: ${error.message}`); }
  // Flat on the wall, an arm's length beside the jumps: a wreath is in nobody's way.
  for (const x of [-29, -26]) if (map.name(x, 58, 17) && !map.name(x, 58, 18)) map.set(x, 58, 18, "wreath");
}

// The presents fell out of the sleigh: its sack got caught on the roof above them and burst, a few more lie in the snow.
function presents(map, put) {
  if (map.name(-36, 64, 14) && !map.name(-36, 65, 14)) put(-36, 65, 14, "sack[facing=west]"); // on the slope over the eave, the mouth to the edge
  for (const [x, z, gift] of [[-36, 13, "gift_red"], [-36, 15, "gift_gold"], [-34, 15, "gift_blue"], [-35, 12, "gift_white"]]) { const h = onTop(map, x, z, 60, 70); if (h) put(x, h, z, gift); }
}

// The ice broke off a frozen cloud that hangs above it: a few round heaps of snow run together, ice in patches on the
// underside, icicles under the cloud and under every piece of ice.
const noise = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
function frost(map, put) {
  const blobs = [[-45, -1, 4.4, 5], [-47.6, 2.8, 2.6, 2.6], [-42.4, -4.2, 2.6, 2.8], [-43.6, 3.6, 2.8, 2.2], [-47.4, -4.4, 2, 2.2]], base = 72;
  for (let x = -52; x <= -38; x += 1) for (let z = -9; z <= 8; z += 1) {
    const k = Math.max(...blobs.map(([bx, bz, rx, rz]) => 1 - ((x - bx) / rx) ** 2 - ((z - bz) / rz) ** 2)) + (noise(x, z) - 0.5) * 0.2;
    if (k <= 0) continue;
    const bottom = base - (k > 0.5 ? 1 : 0), top = base + Math.round(k * 2.6);
    for (let y = bottom; y <= top; y += 1) if (!map.name(x, y, z)) put(x, y, z, y === bottom && noise(Math.floor(x / 2), Math.floor(z / 2) + 40) < 0.4 ? "packed_ice" : "snow_block");
    if (noise(x + 7, z - 3) < 0.35 && !map.name(x, bottom - 1, z)) put(x, bottom - 1, z, noise(z, x) < 0.5 ? "icicle_long" : "icicle_short");
  }
  STOPS.forEach((stop, i) => { if (/ice$/.test(stop.block ?? "")) for (const [x, y, z] of stop.cells) if (!map.name(x, y - 1, z)) put(x, y - 1, z, (x + z) % 2 ? "icicle_long" : "icicle_short", i); });
}

// The sweets are lollipops on sticks; the plate after them is a cake.
function sweets(map, put) {
  STOPS.forEach((stop, i) => { if (/^(red_wool|pink_stained_glass_pane)/.test(stop.block ?? "")) for (const [x, y, z] of stop.cells) for (let h = 1; h <= 2; h += 1) if (!map.name(x, y - h, z)) put(x, y - h, z, "candy_stick", i); });
}

// The steps on the ridge are chimneys: of brick, with a collar of stone where they come out of the roof. A flag flies on the pole.
function roofs(map, put) {
  for (const [x, y, z, what] of [[-29, 75, -10], [-29, 75, -8], [-29, 75, -5], [-29, 76, -2], [-29, 76, 2], [-29, 76, 4, "spruce_fence"]]) stand(map, x, y, z, what);
  for (const z of [-10, -5, -2, 2]) {
    let y = 74;
    while (map.name(-29, y - 1, z) === "bricks") y -= 1;
    for (const [dx, dz, , back] of SIDES4) if (!map.name(-29 + dx, y, z + dz)) put(-29 + dx, y, z + dz, `stone_brick_stairs[facing=${back},half=bottom]`);
  }
  if (map.name(-29, 75, 4) === "spruce_fence") map.set(-29, 75, 4, "cloth_banner_flag[facing=south]"); // under the step itself: in nobody's way
}

// What a step on the roofs stands on.
function stand(map, x, y, z, what = "bricks") {
  for (let h = y - 1; h > y - 5 && !map.name(x, h, z); h -= 1) map.set(x, h, z, what);
}

// The sleigh on its way to the tower, with a bag, runners and two reindeer in front.
function sleigh(map) {
  map.fill([-18, 78, 12], [-18, 78, 14], "red_concrete");
  for (const z of [11, 15]) { map.fill([-20, 78, z], [-17, 78, z], "red_concrete"); map.set(-17, 79, z, "red_concrete"); map.set(-17, 80, z, "gold_block"); map.fill([-20, 79, z], [-18, 79, z], "red_nether_brick_slab"); }
  map.fill([-21, 79, 14], [-21, 80, 14], "brown_wool"); map.set(-20, 79, 14, "gift_green"); map.set(-21, 81, 14, "gift_red");
  for (const z of [12, 14]) { map.fill([-23, 76, z], [-16, 76, z], "gold_block"); for (const x of [-21, -18]) map.set(x, 77, z, "red_nether_bricks"); map.set(-15, 77, z, null); }
  for (const [x, y, z] of [[-15, 77, 13], [-14, 77, 13], [-10, 78, 15], [-10, 78, 16]]) map.set(x, y, z, "dark_oak_fence"); // the legs
}
