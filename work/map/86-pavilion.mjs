// The music pavilion by the start of the parkour: an open hall of red posts with an aisle around it, built long ago with an
// altar of gold in the middle that told nobody anything. Now a temple bell hangs there from a beam, with a striker of wood on
// two ropes beside it (src/features/pavilion.js swings it); two drums stand at the northern door, a koto at the southern end
// beside the jukebox, and in the western aisle one sits on cushions at low tables and looks out over the edge of the island.
// The note blocks along the south and the jukebox stay as 60-island.mjs put them.
import { JUKEBOX, PAVILION } from "../../src/places.js";
import { kadomatsu } from "./01-street.mjs";

const SIDES = ["down", "up", "north", "south", "west", "east"];
const HALL = { x: [-21, -15], z: [25, 39], floor: 54 }; // inside the posts

// A thing larger than a block, cut along the cells it covers: every cell gets the pieces inside it as a model of its own,
// so that each part can be bumped into and pointed at. elements: boxes without turns, measured from the lower corner of
// the cell `at`. Sides that lie on a cut are left out: the next piece goes on there.
function cut(map, name, [x, y, z], textures, elements) {
  const cells = new Map(), AXES = [["west", "east"], ["down", "up"], ["north", "south"]];
  for (const e of elements) {
    const lo = e.from.map((v) => Math.floor(v / 16)), hi = e.to.map((v) => Math.ceil(v / 16) - 1);
    for (let a = lo[0]; a <= hi[0]; a += 1) for (let b = lo[1]; b <= hi[1]; b += 1) for (let c = lo[2]; c <= hi[2]; c += 1) {
      const base = [a, b, c].map((v) => v * 16), from = e.from.map((v, i) => Math.max(v, base[i]) - base[i]), to = e.to.map((v, i) => Math.min(v, base[i] + 16) - base[i]);
      if (from.some((v, i) => to[i] - v < 0.01)) continue;
      const faces = { ...e.faces };
      AXES.forEach(([low, high], i) => { if (e.from[i] < base[i]) delete faces[low]; if (e.to[i] > base[i] + 16) delete faces[high]; });
      const key = `${a},${b},${c}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push({ from, to, faces });
    }
  }
  [...cells].forEach(([key, parts], i) => {
    const [a, b, c] = key.split(",").map(Number);
    map.define(`${name}_${i}`, { textures, elements: parts });
    map.set(x + a, y + b, z + c, `${name}_${i}`);
  });
  return cells.size;
}

// The bell: bronze gone green, half as tall again as a visitor and as wide as one is tall, rounded by two crossed boxes in every layer.
// Measured from the middle of its rim; the rim hangs `rim` over the floor of the hall.
function bell(map) {
  const { at, rim } = PAVILION.bell, lift = (rim - (at[1] - 0.5)) * 16;
  const part = ([x0, y0, z0], [x1, y1, z1], texture, under = texture) => ({ from: [8 + x0, lift + y0, 8 + z0], to: [8 + x1, lift + y1, 8 + z1], faces: Object.fromEntries(SIDES.map((s) => [s, { texture: `#${s === "down" ? under : texture}` }])) });
  // The second box is a hair lower, or the tops of both would flicker where they overlap.
  const round = (r, k, y0, y1, texture, under) => [part([-r, y0, k - r], [r, y1, r - k], texture, under), part([k - r, y0 + 0.1, -r], [r - k, y1 - 0.1, r], texture, under)];
  // A box on each of the four flat sides at `r` from the middle, `out` deep, from w0 to w1 across the side.
  const around = (r, out, [y0, y1], [w0, w1], texture) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => {
    const span = (d) => (d ? [Math.min(d * r, d * (r + out)), Math.max(d * r, d * (r + out))] : [w0, w1]), [x0, x1] = span(dx), [z0, z1] = span(dz);
    return part([x0, y0, z0], [x1, y1, z1], texture);
  });
  const elements = [
    ...round(14.5, 4.5, 0, 2.5, "bronze", "dark"), ...round(13.5, 4, 2.5, 19.5, "bronze", "dark"), ...round(14, 4.2, 19.5, 21.5, "band"),
    ...round(13, 4, 21.5, 35, "bronze"), ...round(13.4, 4.2, 35, 36.2, "band"), ...round(12, 3.8, 36.2, 38, "bronze"), ...round(10.2, 3.2, 38, 39.6, "bronze"), ...round(7.5, 2.4, 39.6, 41, "band"),
    // The loop it hangs by, a dragon with a head at each end, up to the beam.
    part([-4.8, 41, -1.8], [-1.8, 45, 1.8], "band"), part([1.8, 41, -1.8], [4.8, 45, 1.8], "band"), part([-4.8, 44.2, -1.8], [4.8, 46.4, 1.8], "band"),
    part([-6.6, 41, -1.2], [-4.8, 42.8, 1.2], "band"), part([4.8, 41, -1.2], [6.6, 42.8, 1.2], "band"),
    // The upper half in panels, rows of knobs in each.
    ...around(13, 0.5, [21.5, 35], [-0.8, 0.8], "band"),
    ...[24, 27.5, 31].flatMap((y) => [-6.5, -3, 3, 6.5].flatMap((w) => around(13, 0.9, [y, y + 1.8], [w - 0.9, w + 0.9], "knob"))),
    // Where the striker hits, east and west: a round seat, rubbed bright.
    ...[1, -1].flatMap((s) => [part([Math.min(s * 13.5, s * 14.2), 14.4, -2], [Math.max(s * 13.5, s * 14.2), 19.2, 2], "seat"), part([Math.min(s * 13.5, s * 14.2), 15.2, -2.8], [Math.max(s * 13.5, s * 14.2), 18.4, 2.8], "seat")])
  ];
  const textures = { bronze: "block/weathered_copper", band: "block/weathered_cut_copper", knob: "block/weathered_copper", seat: "block/exposed_copper", dark: "block/polished_blackstone" };
  return cut(map, "bonsho", [at[0], at[1], at[2]], textures, elements);
}

// The striker: a log on two ropes from the beam, and a rope with a red end to pull it back by. They are never put into the
// world: the feature draws them where they swing, the log level as it goes, each rope turning about its knot under the beam.
// Drawn for the cell PAVILION.striker.at; the log is 0.5 px from the seat on the bell, the ropes reach from its middle to the beam.
function striker(map) {
  const { at: [cx, cy, cz], pivot } = PAVILION.striker, o = [cx - 0.5, cy - 0.5, cz - 0.5], px = (w, i) => (w - o[i]) * 16;
  const box = (from, to, texture, ends = texture) => ({ from, to, faces: Object.fromEntries(SIDES.map((s) => [s, { texture: `#${/west|east/.test(s) ? ends : texture}` }])) });
  const end = px(PAVILION.bell.at[0] + (14.2 + 0.5) / 16, 0), length = 24, high = 2.4, top = px(pivot[1], 1), mid = 8;
  const ropes = [px(pivot[0] - 0.45, 0), px(pivot[0] + 0.45, 0)];
  map.define("bonsho_striker", {
    textures: { wood: "block/stripped_oak_log", ring: "block/stripped_oak_log_top", rope: "block/white_wool", red: "block/red_wool" },
    elements: [
      box([end, high - 3, mid - 2.2], [end + length, high + 3, mid + 2.2], "wood", "ring"), box([end, high - 2.2, mid - 3], [end + length, high + 2.2, mid + 3], "wood", "ring"),
      ...ropes.map((x) => box([x - 1, high - 3.2, mid - 3.2], [x + 1, high + 3.2, mid + 3.2], "rope")),
      box([end + length - 1.8, -16 + 2.5, mid - 0.6], [end + length - 0.6, high - 2.8, mid + 0.6], "rope"), box([end + length - 2.2, -16, mid - 1], [end + length - 0.2, -16 + 2.5, mid + 1], "red")
    ]
  });
  map.define("bonsho_rope", { textures: { rope: "block/white_wool" }, elements: [box([7.4, high, 7.4], [8.6, top, 8.6], "rope")] });
  map.need("bonsho_striker", "bonsho_rope");
}

// A koto on two low feet: a long board of paulownia, thirteen strings of silk, a bridge under each in a slanting row. The strings
// are thin and pale, so that the wood shows between them.
function koto(map) {
  const box = (from, to, texture) => ({ from, to, faces: Object.fromEntries(SIDES.map((s) => [s, { texture: `#${texture}` }])) });
  const strings = Array.from({ length: 13 }, (_, i) => 5.3 + i * 0.45);
  map.define("wa_koto", {
    textures: { body: "block/stripped_spruce_log", dark: "block/dark_oak_planks", string: "block/stripped_birch_log", bridge: "block/bone_block_side" },
    elements: [
      box([-4.5, 0, 4.5], [-2.5, 2.5, 11.5], "dark"), box([18.5, 0, 4.5], [20.5, 2.5, 11.5], "dark"),
      box([-6, 2.5, 4], [22, 5, 12], "body"), box([-5, 5, 5], [21, 5.6, 11], "body"), box([-6, 2.5, 4], [-4.6, 6.2, 12], "dark"), box([20.6, 2.5, 4], [22, 6.2, 12], "dark"),
      ...strings.map((z) => box([-4.6, 6.6, z], [20.6, 6.76, z + 0.14], "string")),
      ...strings.map((z, i) => box([0.5 + i * 1.25, 5.6, z - 0.15], [1.1 + i * 1.25, 7, z + 0.37], "bridge"))
    ]
  });
}

export default function pavilion(map) {
  const [x0, x1] = HALL.x, [z0, z1] = HALL.z, F = HALL.floor, put = (x, y, z, state) => { if (map.name(x, y, z)) throw new Error(`${map.name(x, y, z)} at ${x}, ${y}, ${z}, where the pavilion wants ${state}`); map.set(x, y, z, state); };
  // The old altar, its candelabra of fence and torches, and the carpets before the jukebox go.
  map.fill([x0, 55, z0], [x1, 64, z1], (x, y, z) => (/^(smooth_stone(_slab)?|gold_block|acacia_fence|torch|(red|white)_carpet)$/.test(map.name(x, y, z) ?? "") ? null : undefined));
  // A floor without holes and without lamps in it; stone under the bell.
  const { at: [bx, , bz], beam } = PAVILION.bell;
  map.fill([x0, F, z0], [x1, F, z1], (x, y, z) => (Math.abs(x - bx) <= 1 && Math.abs(z - bz) <= 1 ? "polished_andesite" : /^(glowstone|diamond_block)$/.test(map.name(x, y, z) ?? "") || !map.name(x, y, z) ? "spruce_planks" : undefined));
  // The beam across the hall, its ends in the posts of the walls.
  for (let x = x0; x <= x1; x += 1) map.set(x, beam, bz, "stripped_dark_oak_log[axis=x]");
  console.log(`  a bell of ${bell(map)} pieces`);
  striker(map); koto(map);

  for (const [x, y, z, facing] of PAVILION.drums) put(x, y, z, `wa_taiko[facing=${facing}]`);
  const { at: kat, seat } = PAVILION.koto;
  put(...kat, "wa_koto[facing=north]"); put(...seat, "cushion_rust");
  // Light: red lanterns on chains down the middle of the hall, paper lamps on the floor.
  for (const z of [27, 29, 35, 37]) { put(bx, 61, z, "chochin_red"); for (let y = 62; y <= 64; y += 1) put(bx, y, z, "iron_chain[axis=y]"); }
  for (const [x, z] of [[x0, z0], [x1, z0], [x1, 38]]) put(x, 55, z, "andon");
  const [jx, jy, jz] = JUKEBOX.at;
  put(jx + 1, jy, jz - 1, "cushion_indigo"); // one to listen from

  // In the western aisle, facing the edge of the island: low tables by the rail, cushions behind them.
  for (const [z, table, cushion] of [[26, "chabudai_tea", "cushion_plum"], [27, "chabudai_cups", "cushion_ochre"], [37, "chabudai_cups", "cushion_teal"], [38, "chabudai_tea", "cushion_indigo"]]) {
    put(-25, 55, z, `${table}[facing=east]`); put(-24, 55, z, cushion);
  }
  for (const z of [25, 39]) put(-25, 55, z, "andon");
  // The spruce outside the rail reached over the tables; what of it is inside the rail is cut back.
  map.fill([-25, 56, 36], [-23, 58, 41], (x, y, z) => (map.name(x, y, z) === "spruce_leaves" ? null : undefined));

  // The board over the northern door: logs laid across the posts, a little roof outwards with a lantern at each end.
  const { at: [, by, bz0], width } = PAVILION.board, wall = Math.round(bz0 + 0.51), low = Math.round(by - 0.5), half = (width - 1) / 2;
  for (let x = bx - half; x <= bx + half; x += 1) for (let y = low; y <= low + 1; y += 1) map.set(x, y, wall, "stripped_dark_oak_log[axis=x]");
  for (let y = low + 2; y <= 63; y += 1) if (!map.name(bx, y, wall)) map.set(bx, y, wall, "birch_fence");
  // Trapdoors, not slabs: 87-evening.mjs would take slabs for eaves and hang a lantern before the board.
  for (let x = bx - half - 1; x <= bx + half + 1; x += 1) put(x, low + 2, wall - 1, "dark_oak_trapdoor[facing=south,half=bottom]");
  for (const x of [bx - half - 1, bx + half + 1]) put(x, low + 1, wall - 1, "chochin_red");
  // For the holidays: pine and bamboo at the door, a rope of straw with paper in it.
  map.festive(bx, 57, wall, "noren_wa_rope_banner");
  kadomatsu(map, [[bx - 1, 55, wall - 1, "north"], [bx + 1, 55, wall - 1, "north"]]);
}
