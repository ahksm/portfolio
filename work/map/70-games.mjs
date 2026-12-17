// The mini-games: the parkour over the roofs (src/course.js) and the blocks that the games put up and take away.
import { PAINT } from "../../src/dropper-levels.js";
import { FINISH, SECTIONS, START, STOPS, platform } from "../../src/course.js";
import { DROPPER, TNTRUN } from "../../src/places.js";
import { old } from "../north.mjs";

const box = (from, to, texture, more = {}) => ({ from, to, faces: Object.fromEntries(["down", "up", "north", "south", "west", "east"].map((side) => [side, { texture, ...more }])) });

export default function games(map) {
  models(map);
  parkour(map);
  map.need(...Object.values(PAINT)); // the pictures in the dropper
  // The floors of the TNT run, and light without a lamp between them: whoever runs has to see the holes.
  map.need("sand", "gravel", "red_sand", "tnt", "iron_bars[north=true,south=true,west=false,east=false]");
  map.need("target", "gold_block", "rug_red", "rug_blue"); // what flies at the range
  for (const { from: [x0, y, z0], to: [x1, , z1] } of TNTRUN.floors) for (const x of [x0 + 3, x1 - 3]) for (const z of [z0 + 3, z1 - 3]) map.set(x, y + 2, z, "light");
  pool(map);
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
function pool(map) {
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
}

// What may be cut away to make room for a jump.
const SOFT = /_leaves$|^pink_wool$|_stained_glass$|^spruce_wood$|^spruce_fence$|^bulb|^icicle|^vine$/;

function parkour(map) {
  // Room for the jumps: the crowns of the cherry trees open up around them.
  const own = new Set(STOPS.flatMap(({ cells }) => cells.map(String))), hard = new Map();
  let cut = 0;
  const open = (x, y, z) => {
    for (const layer of [(fn) => fn(), (fn) => map.festive(fn)]) layer(() => {
      const name = map.name(x, y, z);
      if (!name || own.has(String([x, y, z]))) return;
      if (SOFT.test(name)) { map.set(x, y, z, null); cut += 1; } else hard.set(`${x}, ${y}, ${z}`, name);
    });
  };
  const near = (from, to) => from.cells.flatMap((a) => to.cells.map((b) => [Math.hypot(a[0] - b[0], a[2] - b[2]), a, b])).sort((a, b) => a[0] - b[0])[0];
  STOPS.forEach((to, i) => {
    // Beside and right under a step there is nothing to land on by mistake, around the slime least of all.
    const r = to.block === "slime_block" ? 2 : 1;
    for (const [x, y, z] of to.cells) if (!to.start && !to.finish) for (let dx = -r; dx <= r; dx += 1) for (let dz = -r; dz <= r; dz += 1) for (let h = -1; h <= 4; h += 1) open(x + dx, y + h, z + dz);
    if (!i || to.finish) return;
    const [far, a, b] = near(STOPS[i - 1], to), low = Math.min(a[1], b[1]), high = Math.max(a[1], b[1]);
    for (let k = 0; k <= far * 2; k += 1) {
      const x = Math.round(a[0] + ((b[0] - a[0]) * k) / (far * 2)), z = Math.round(a[2] + ((b[2] - a[2]) * k) / (far * 2));
      for (let dx = -1; dx <= 1; dx += 1) for (let dz = -1; dz <= 1; dz += 1) for (let y = low + 1; y <= high + 4; y += 1) open(x + dx, y, z + dz);
    }
  });
  if (hard.size) console.log(`  beside the parkour: ${[...hard].map(([at, name]) => `${name} ${at}`).join("; ")}`);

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
  SECTIONS.forEach((section, i) => { if (section.checkpoint) checkpoint(map, section, STOPS.filter((stop) => stop.section === i || stop.section === i + 1)); });
  for (const [x, y, z, what] of [[-29, 75, -10], [-29, 75, -8], [-29, 75, -5, "dark_oak_log"], [-29, 76, -2, "bricks"], [-29, 76, 2, "bricks"], [-29, 76, 4, "spruce_fence"]]) stand(map, x, y, z, what);
  sleigh(map);

  const [[x0, y0, z0], [x1, , z1]] = FINISH.floor;
  for (let z = z0; z <= z1; z += 1) if (!map.name(x0, y0, z)) map.set(x0, y0, z, "dark_oak_planks");
  map.set(...FINISH.plate, "light_weighted_pressure_plate");
  console.log(`  parkour: ${STOPS.length - 1} jumps, ${cut} blocks of the trees cut away, up to ${x1}, ${z1}`);
}

// What a step on the roofs stands on.
function stand(map, x, y, z, what = "bricks") {
  for (let h = y - 1; h > y - 5 && !map.name(x, h, z); h -= 1) map.set(x, h, z, what);
}

// A platform, its golden plate and a lantern at the corner that is in nobody's way.
function checkpoint(map, { checkpoint: at, floor }, stops) {
  const [x, y, z] = at;
  for (const cell of platform(at)) map.set(...cell, floor);
  map.set(x, y + 1, z, "light_weighted_pressure_plate");
  let best = null;
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) for (const [a, b] of [[dx * 2, dz], [dx, dz * 2]]) {
    if (map.name(x + a, y, z + b) || map.name(x + a, y + 1, z + b)) continue;
    const room = Math.min(...stops.flatMap(({ cells, checkpoint: same }) => (same === at ? [] : cells.map(([p, , q]) => Math.hypot(p - x - a, q - z - b)))));
    if (!best || room > best.room) best = { room, a, b };
  }
  if (!best) return;
  map.set(x + best.a, y, z + best.b, "dark_oak_fence"); map.set(x + best.a, y + 1, z + best.b, "dark_oak_fence"); map.set(x + best.a, y + 2, z + best.b, "lantern");
}

// The sleigh on its way to the tower, with a bag, runners and two reindeer in front.
function sleigh(map) {
  map.fill([-18, 78, 12], [-18, 78, 14], "red_concrete");
  for (const z of [11, 15]) { map.fill([-20, 78, z], [-17, 78, z], "red_concrete"); map.set(-17, 79, z, "red_concrete"); map.set(-17, 80, z, "gold_block"); map.fill([-20, 79, z], [-18, 79, z], "red_nether_brick_slab"); }
  map.fill([-21, 79, 14], [-21, 80, 14], "brown_wool"); map.set(-20, 79, 14, "gift_green"); map.set(-21, 81, 14, "gift_red");
  for (const z of [12, 14]) { map.fill([-23, 76, z], [-16, 76, z], "gold_block"); for (const x of [-21, -18]) map.set(x, 77, z, "red_nether_bricks"); map.set(-15, 77, z, null); }
  for (const [x, y, z] of [[-15, 77, 13], [-14, 77, 13], [-10, 78, 15], [-10, 78, 16]]) map.set(x, y, z, "dark_oak_fence"); // the legs
}
