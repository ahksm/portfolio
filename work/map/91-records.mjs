// The music room under the south-eastern cherry, by the lantern path to the hot spring: a small Japanese house where the
// playlist of the owner plays (src/features/playlist.js). Shelves of records, a record player under a round window over
// the void, two speakers, cushions round a low table; the name of the playlist over the records, the list of its tracks
// on the opposite wall. Its door looks onto the path.
// Outside: dark timber against white plaster, a roof of grey tiles with a gable at each end over a skirt that goes round
// (irimoya), a curved little gable over the door with a record in it, an engawa either side of the door, a shop window of
// records, two gramophone horns at the corners, a garden with a stone lantern on the west side, and across the path, where a
// knoll hid the door, a small forecourt. The roof is snowed in all over (map.snow).
import { RECORDS } from "../../src/places.js";
import { kanban, tatami } from "./01-furniture-wa.mjs";
import { blend, chance, hang } from "../map-lib.mjs";

const [[W, F, N], [E, TOP, S]] = RECORDS.box; // F: the floor; the walls stand on its edge
const SIDES = ["down", "up", "north", "south", "west", "east"];
const box = (from, to, texture, sides = SIDES) => ({ from, to, faces: Object.fromEntries(sides.map((side) => [side, { texture: `#${texture}` }])) });
const tilt = (element, angle, origin) => ({ ...element, rotation: { origin, axis: "z", angle } });
const rock = blend({ cobblestone: 3, mossy_cobblestone: 2, andesite: 3, stone: 2, tuff: 1 }, 371);
const plaster = blend({ smooth_quartz: 5, white_concrete_powder: 1 }, 372);

// ---- Models: they face south, [facing=...] turns them ----
const SLEEVES = ["black_terracotta", "white_terracotta", "red_terracotta", "black_concrete", "yellow_terracotta", "light_blue_terracotta", "brown_terracotta", "orange_terracotta", "black_terracotta", "cyan_terracotta", "white_concrete", "magenta_terracotta", "gray_concrete", "lime_terracotta"];
function models(map) {
  const make = (name, elements) => {
    const textures = Object.fromEntries([...new Set(elements.flatMap((e) => Object.values(e.faces).map((f) => f.texture.slice(1))))].map((t) => [t, `block/${t}`]));
    map.define(name, { textures, elements });
  };
  // Records on a wall: two rows of sleeves standing on edge, a few leaning; three mixes, so that neighbours differ.
  for (const [variant, salt] of [["a", 1], ["b", 2], ["c", 3]]) {
    const row = (y, n) => {
      const out = [];
      let x = 1.2;
      for (let i = 0; x < 14.4; i += 1) {
        const r = chance(i, y, salt, 381), thick = 0.7 + r * 0.6, sleeve = SLEEVES[Math.floor(chance(i, y, salt, 382) * SLEEVES.length)];
        if (r < 0.06 && x < 12) { x += 1.4; continue; } // a gap where a record is out
        const high = 5.6 + chance(i, y, salt, 383) * 0.5, lean = x > 11.5 && chance(y, n, salt, 384) < 0.5;
        const sleeveBox = box([x, y, 0.4], [x + thick, y + high, 5.4], sleeve);
        out.push(lean ? tilt(sleeveBox, -12, [x, y, 3]) : sleeveBox);
        x += thick + 0.05;
        if (lean) break;
      }
      return out;
    };
    make(`wa_shelf_records_${variant}`, [box([0, 0, 0], [16, 1.2, 6], "dark_oak_planks"), box([0, 7.6, 0], [16, 8.6, 6], "dark_oak_planks"), box([0, 15.2, 0], [16, 16, 6], "dark_oak_planks"),
      box([0, 0, 0], [1.2, 16, 5.6], "stripped_dark_oak_log"), box([14.8, 0, 0], [16, 16, 5.6], "stripped_dark_oak_log"), ...row(1.2, 0), ...row(8.6, 1)]);
  }
  // The record player on its low cabinet; the record on it turns in the code.
  make("wa_turntable", [
    box([0.5, 0, 1.5], [15.5, 9, 14.5], "dark_oak_planks"), box([1.5, 1.5, 14.5], [7.6, 7.5, 15], "stripped_spruce_log"), box([8.4, 1.5, 14.5], [14.5, 7.5, 15], "stripped_spruce_log"),
    box([7, 4, 15], [9, 5, 15.4], "iron_block"), box([0, 9, 1], [16, 10, 15], "stripped_dark_oak_log"),
    box([2, 10, 3], [11.6, 10.4, 12.6], "gray_concrete"), box([2.6, 10.4, 3.6], [11, 10.8, 12], "black_concrete"), box([5.9, 10.8, 6.9], [7.7, 10.9, 8.7], "red_terracotta"), box([6.6, 10.8, 7.6], [7, 11.4, 8], "iron_block"),
    box([12.4, 10, 10.6], [14.6, 11.4, 12.8], "iron_block"), box([13.1, 11.4, 5.2], [13.7, 12, 11.8], "iron_block"), box([11.6, 10.9, 4.4], [13.7, 11.5, 5.6], "black_concrete"),
    box([13.2, 10, 3], [14.6, 10.6, 4.4], "black_concrete")
  ]);
  // A speaker two blocks high: the large cone below, the small one above.
  make("wa_speaker", [box([1, 0, 2], [15, 16, 14], "dark_oak_planks"), box([1.5, 0, 14], [14.5, 1, 14.4], "stripped_dark_oak_log"), box([2.5, 2.5, 14], [13.5, 13.5, 14.3], "black_concrete"), box([4, 4, 14.3], [12, 12, 14.6], "gray_concrete"), box([6, 6, 14.6], [10, 10, 15], "black_concrete")]);
  make("wa_speaker_top", [box([1, 0, 2], [15, 11, 14], "dark_oak_planks"), box([0.5, 11, 1.5], [15.5, 12, 14.5], "stripped_dark_oak_log"), box([5, 3.5, 14], [11, 9.5, 14.3], "black_concrete"), box([6.5, 5, 14.3], [9.5, 8, 14.7], "iron_block"), box([7, 0.8, 14], [9, 1.6, 14.4], "gray_concrete")]);
  // A crate of records on the floor, their tops showing.
  make("wa_records_crate", [box([1, 0, 2], [15, 7, 14], "spruce_planks"), box([1, 7, 2], [15, 7.6, 3], "stripped_spruce_log"), box([1, 7, 13], [15, 7.6, 14], "stripped_spruce_log"),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => tilt(box([2 + i * 1.5, 1, 3], [2.9 + i * 1.5, 11, 13], SLEEVES[(i * 5 + 2) % SLEEVES.length]), i < 4 ? 8 : -8, [2.4 + i * 1.5, 1, 8]))]);

  // ---- Outside ----
  // A gramophone horn on an arm from a post, its mouth to the front; turned a little to one side or the other. wa_ in the name
  // lets the snow fall past it (src/world.js), as it does past the furniture.
  const horn = [box([7, 6.2, 0], [9, 7.8, 3.4], "iron_block"), box([7.1, 6.1, 3.4], [8.9, 7.9, 6], "gold_block"), box([6.2, 5.2, 6], [9.8, 8.8, 8.6], "gold_block"),
    box([5, 4, 8.6], [11, 10, 11], "gold_block"), box([3.4, 2.4, 11], [12.6, 11.6, 13.4], "gold_block"), box([1.4, 0.4, 13.4], [14.6, 13.6, 15.4], "gold_block"),
    box([2.6, 1.6, 15.4], [13.4, 12.4, 15.5], "black_concrete", ["south"])];
  for (const [name, angle] of [["wa_horn_left", 45], ["wa_horn_right", -45]]) make(name, horn.map((e) => ({ ...e, rotation: { origin: [8, 7, 0], axis: "y", angle } })));
  // A record as the crest in the curved gable over the door: black, a lighter groove, the red label, the hole.
  const round = (r, z, d, texture, sides) => [[r, r * 0.42], [r * 0.92, r * 0.62], [r * 0.78, r * 0.78], [r * 0.62, r * 0.92], [r * 0.42, r]].map(([w, h]) => box([8 - w, 8 - h, z], [8 + w, 8 + h, z + d], texture, sides));
  make("records_disc", [...round(7.4, 0, 1.2, "black_concrete"), ...round(5.2, 1.2, 0.1, "polished_deepslate", ["south"]), ...round(4.6, 1.3, 0.1, "black_concrete", ["south"]),
    ...round(2.6, 1.4, 0.2, "red_concrete"), box([7.4, 7.4, 1.6], [8.6, 8.6, 1.7], "white_concrete", ["south"]), box([6.4, 9.8, 1.6], [7.4, 10.4, 1.7], "white_concrete", ["south"])]);
  // A paper window with its lattice on both sides, for a wall that is seen from the room and from the path.
  const lattice = (z) => [[0, 0, 1, 16], [7.5, 0, 1, 16], [15, 0, 1, 16], [1, 0, 14, 0.9], [1, 8, 14, 0.8]].map(([x, y, w, h]) => box([x, y, z], [x + w, y + h, z + 0.8], "dark_oak_planks"));
  make("wa_shoji_lit_both", [box([0, 0, 7.4], [16, 16, 8.6], "bone_block_side"), ...lattice(6.6), ...lattice(8.6)]);
  // The shop window, three blocks wide and two high: a sleeve with its record half out in each pane, the frame dark; from the
  // room it is a paper window. wa_shoji_lit... in the name makes it glow (src/world.js), as the paper windows do.
  // cell: [column from the west, row from the floor]. facing=north turns x round: the west edge is at x = 16 of the model.
  const COVERS = ["light_blue_glazed_terracotta", "orange_glazed_terracotta", "magenta_glazed_terracotta", "yellow_glazed_terracotta", "cyan_glazed_terracotta", "red_glazed_terracotta"];
  for (let c = 0; c < 3; c += 1) for (let r = 0; r < 2; r += 1) {
    // From the room: paper in a lattice. Behind the glass, which there is none of: a dark back, a ledge, the frame in front.
    const frame = [box([0, 0, 0.6], [16, 16, 1.4], "bone_block_side"), ...[[0, 1], [7.5, 8.5], [15, 16]].map(([a, b]) => box([a, 0, 0], [b, 16, 0.6], "dark_oak_planks")),
      box([0, 7.6, 0], [16, 8.4, 0.6], "dark_oak_planks"), box([0, 0, 1.4], [16, 16, 7], "dark_oak_planks"), box([0, r ? 0 : 1.4, 7], [16, r ? 1 : 2.4, 15], "dark_oak_planks", ["up", "south"])];
    const post = (a, b) => box([a, 0, 12], [b, 16, 16.4], "stripped_dark_oak_log"), rail = (a, b) => box([-0.2, a, 12], [16.2, b, 16.4], "stripped_dark_oak_log");
    frame.push(r ? rail(15, 16) : rail(0, 1.4), r ? rail(0, 0.6) : rail(15.4, 16));
    frame.push(c === 0 ? post(14.6, 16.2) : post(15.4, 16), c === 2 ? post(-0.2, 1.4) : post(0, 0.6));
    const low = r ? 1 : 2.4, cover = COVERS[c * 2 + r];
    const sleeve = box([3.4, low, 10.4], [12.6, low + 9.2, 11.2], cover);
    const record = [box([4.4, low + 7.4, 9.4], [11.6, low + 10.6, 10], "black_concrete"), box([5.6, low + 10.6, 9.4], [10.4, low + 11.6, 10], "black_concrete"), box([7.2, low + 9.6, 10], [8.8, low + 10.6, 10.1], "red_concrete", ["south"])];
    make(`wa_shoji_lit_records_${c}${r}`, [...frame, ...record, { ...sleeve, rotation: { origin: [8, low, 10.8], axis: "x", angle: -8 } }]);
  }
}

// ---- What stood here: a knoll, a small spruce. The floor, and rock under it where the slope falls away ----
function ground(map) {
  map.fill([W, F + 1, N], [E, TOP, S], null);
  for (let x = W; x <= E; x += 1) for (let z = N; z <= S; z += 1) {
    const edge = x === W || x === E || z === N || z === S;
    map.set(x, F, z, edge ? "polished_andesite" : "spruce_planks");
    let low = F - 1;
    while (low > F - 12 && (!map.name(x, low, z) || /leaves|grass$|fern|snow|ladder/.test(map.name(x, low, z)))) low -= 1;
    if (low > F - 12) { for (let y = F - 1; y > low; y -= 1) map.set(x, y, z, rock(x, y, z)); continue; }
    // Over the void: a rock that narrows downwards, as the island does.
    const deep = Math.round(1.5 + Math.min(S - z, z - N) * 1.1 + Math.min(E - x, x - W) * 0.35 + chance(x, 0, z, 373) * 1.5);
    for (let y = F - 1; y >= F - deep; y -= 1) map.set(x, y, z, rock(x, y, z));
  }
}

// ---- Walls: a sill and posts of dark timber, white plaster, a beam on top ----
function walls(map) {
  const posts = new Set([`${W},${N}`, `${E},${N}`, `${W},${S}`, `${E},${S}`, `25,${N}`, `27,${N}`, `23,${S}`, `29,${S}`, `${W},38`, `${E},38`]);
  for (let x = W; x <= E; x += 1) for (let z = N; z <= S; z += 1) {
    if (x !== W && x !== E && z !== N && z !== S) continue;
    const axis = z === N || z === S ? "x" : "z";
    for (let y = F + 1; y <= F + 5; y += 1) {
      if (posts.has(`${x},${z}`)) map.set(x, y, z, "stripped_dark_oak_log");
      else map.set(x, y, z, y === F + 5 || y === F + 1 ? `stripped_dark_oak_log[axis=${axis}]` : plaster(x, y, z));
    }
  }
  // The two boards of src/features/playlist.js are read off dark wood; outside, the same boards make a band along the side.
  map.fill([E, F + 2, N + 1], [E, F + 4, S - 1], "dark_oak_planks");
  map.fill([W, F + 4, N + 1], [W, F + 4, S - 1], "dark_oak_planks");
  // The door, and the name over it, outside, where the path goes by.
  const [dx, dy] = RECORDS.door;
  map.fill([dx, dy, N], [dx, dy + 1, N], null);
  map.set(dx, dy + 2, N, "stripped_dark_oak_log[axis=x]");
  kanban(map, RECORDS.sign, { roof: null, lamp: null, ends: false });
  // West of the door the shop window, east of it a paper window as wide.
  for (let c = 0; c < 3; c += 1) for (let r = 0; r < 2; r += 1) map.set(22 + c, F + 2 + r, N, `wa_shoji_lit_records_${c}${r}[facing=north]`);
  map.fill([28, F + 2, N], [30, F + 3, N], "wa_shoji_lit_both");
  // A round window over the void.
  for (const [x, y] of [[25, 57], [26, 57], [27, 57], [24, 58], [25, 58], [26, 58], [27, 58], [28, 58], [25, 59], [26, 59], [27, 59]]) map.set(x, y, S, "glass");
}

// ---- The roof: grey tiles, a gable at each end over a skirt that goes round, a curved little gable over the door ----
// Seen from the side, a step of half a block at the eaves and of a whole one at the ridge, so the roof curves as old roofs do.
// [y, what] by the distance from the ridge.
const PROFILE = [[F + 10, "ridge"], [F + 9, "stairs"], [F + 8, "stairs"], [F + 7, "stairs"], [F + 7, "slab"], [F + 6, "stairs"], [F + 6, "slab"]];
const RIDGE = (N + S) / 2, MIDDLE = (W + E) / 2;
const tiles = blend({ deepslate_tiles: 7, cracked_deepslate_tiles: 1 }, 375);
const LEAVES = /_leaves$|^pink_wool$/;
function roof(map) {
  // trim: the boards along the edges of the gables are of dark wood, as the posts are.
  const tile = (x, y, z, what, facing, trim = false) => {
    const kind = trim ? "dark_oak" : "deepslate_tile";
    map.set(x, y, z, what === "slab" ? `${kind}_slab[type=bottom]` : what === "top" ? `${kind}_slab[type=top]` : what === "stairs" ? `${kind}_stairs[facing=${facing}]` : trim ? "dark_oak_planks" : tiles(x, y, z));
  };
  const clearAbove = (x, y, z) => { for (let h = y + 1; h <= y + 2; h += 1) if (LEAVES.test(map.name(x, h, z) ?? "")) map.set(x, h, z, null); };
  for (let x = W - 1; x <= E + 1; x += 1) for (let z = N - 1; z <= S + 1; z += 1) {
    const dx = Math.abs(x - MIDDLE), dz = Math.abs(z - RIDGE), inward = x < MIDDLE ? "east" : "west";
    for (let y = F + 6; y <= F + 11; y += 1) if (LEAVES.test(map.name(x, y, z) ?? "")) map.set(x, y, z, null); // the branches stay
    // The skirt at the ends: an eave all round, and under the gable it rises half a block to the wall of the gable.
    if (dx === 6) { tile(x, F + 6, z, "slab"); clearAbove(x, F + 6, z); continue; }
    const [y, what] = PROFILE[dz];
    if (dx === 5 && dz <= 4) tile(x, F + 6, z, "stairs", inward);
    const edge = dx === 5 && dz <= 4;
    if (what === "ridge") { tile(x, y, z, "full", null, edge); if (dx < 5) map.set(x, y + 1, z, "deepslate_tile_slab[type=bottom]"); }
    else tile(x, y, z, what, z < RIDGE ? "south" : "north", edge);
    clearAbove(x, y + (what === "ridge" ? 1 : 0), z);
    // Under the slopes: the gable walls at the ends, timber and plaster; the rest is solid, so that no hollow is left.
    if (dx <= 4 && dz <= 4) for (let h = F + 7; h < y; h += 1) {
      map.set(x, h, z, dx < 4 ? "dark_oak_planks" : h === F + 7 ? "stripped_dark_oak_log[axis=z]" : dz === 0 ? "stripped_dark_oak_log" : plaster(x, h, z));
    }
  }
  // The ends of the ridge rise; the corners of the eaves are lifted half a block.
  for (const x of [W, E]) { map.set(x, F + 11, RIDGE, "deepslate_tile_wall"); map.set(x, F + 12, RIDGE, "deepslate_tile_slab[type=bottom]"); }
  for (const x of [W - 1, E + 1]) for (const z of [N - 1, S + 1]) tile(x, F + 6, z, "top");
  // Brackets under the eaves where the posts are.
  for (const z of [N, RIDGE, S]) { map.set(W - 1, F + 5, z, "dark_oak_stairs[facing=east,half=top]"); map.set(E + 1, F + 5, z, "dark_oak_stairs[facing=west,half=top]"); }
  for (const x of [W, 23, 29, E]) map.set(x, F + 5, S + 1, "dark_oak_stairs[facing=north,half=top]");
  // The curved gable over the door (karahafu): two rows of tiles that arch, their ends lifted, and a record in the arch.
  for (const z of [N - 2, N - 1]) for (let x = 22; x <= 30; x += 1) {
    const d = Math.abs(x - MIDDLE);
    const front = z === N - 2;
    if (d === 4) tile(x, F + 6, z, "top", null, front);
    else if (d === 3) tile(x, F + 6, z, "slab", null, front);
    else if (d === 2) tile(x, F + 6, z, "stairs", x < MIDDLE ? "east" : "west", front);
    else { tile(x, F + 7, z, "slab", null, front); map.set(x, F + 6, z, z === N - 1 ? plaster(x, F + 6, z) : d ? null : "records_disc[facing=north]"); }
    clearAbove(x, F + 7, z);
  }
  for (const x of [23, 29]) map.set(x, F + 5, N - 1, "dark_oak_stairs[facing=south,half=top]");
  // Snowed in, as an old roof in winter is: under the cherry the snow would lie only in a few patches.
  for (let x = W - 1; x <= E + 1; x += 1) for (let z = N - 2; z <= S + 1; z += 1) map.snow(x, z);
  // Inside, a ceiling of woven bamboo between two beams, in a frame of boards. The beams lie in the ceiling: hanging lower, they
  // hid the tops of the boards.
  for (let x = W + 1; x <= E - 1; x += 1) for (let z = N + 1; z <= S - 1; z += 1) {
    const rim = x === W + 1 || x === E - 1 || z === N + 1 || z === S - 1;
    map.set(x, F + 6, z, rim ? "dark_oak_planks" : x === 24 || x === 28 ? "stripped_dark_oak_log[axis=z]" : "bamboo_mosaic");
  }
}

// ---- The porch: an engawa on either side of the door, a stone to step on, lanterns, two gramophone horns ----
function porch(map) {
  const z = N - 1;
  // What the lantern path had put before the wall: two lanterns and the stones of a gate.
  map.fill([W - 1, F + 1, z], [E + 1, F + 5, z], null);
  for (let x = W - 1; x <= E + 1; x += 1) if (!map.name(x, F, z) || /grass_block|short_grass/.test(map.name(x, F, z))) map.set(x, F, z, rock(x, F, z));
  for (let x = W; x <= E; x += 1) map.set(x, F, z, x >= 25 && x <= 27 ? "smooth_stone[warm=true]" : "polished_andesite");
  for (const [a, b] of [[W, 24], [28, E]]) map.fill([a, F + 1, z], [b, F + 1, z], "spruce_slab[type=bottom]");
  for (let zz = N; zz <= S - 1; zz += 1) map.set(W - 1, F + 1, zz, "spruce_slab[type=bottom]");
  // Posts at the corners of the eaves, red lanterns under the ends of the curved gable, light for the name and the record.
  for (const x of [W - 1, E + 1]) map.fill([x, F + 1, z], [x, F + 5, z], "stripped_dark_oak_log");
  for (const x of [22, 30]) map.set(x, F + 5, z, "wa_chochin_red");
  map.set(MIDDLE, F + 4, z - 1, "light[level=13]");
  // The horns on the corner posts, turned outwards a little.
  map.set(W - 1, F + 4, z - 1, "wa_horn_left[facing=north]");
  map.set(E + 1, F + 4, z - 1, "wa_horn_right[facing=north]");
}

// ---- Before the door, across the path: a knoll with a stack of field stones hid the door; now a forecourt and a small garden ----
const paved = blend({ polished_andesite: 3, smooth_stone: 2, stone: 1 }, 378);
function forecourt(map) {
  const z0 = 25, z1 = 29, x0 = 25, x1 = 30;
  for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) {
    const way = z === z1 && x >= 28; // the lantern path itself (work/map/87-garden.mjs)
    if (way) continue;
    for (let y = F + 1; y <= F + 4; y += 1) if (!/leaves|_log$|_wood$/.test(map.name(x, y, z) ?? "")) map.set(x, y, z, null);
    // The path widens before the door; behind it raked gravel in a rim of moss.
    const rim = z === z0 || x === x0 || x === x1 || z === z1 - 1;
    map.set(x, F, z, z === z1 ? `${paved(x, F, z)}[warm=true]` : rim ? (chance(x, 3, z, 379) < 0.6 ? "moss_block" : "mossy_cobblestone") : "gravel");
    for (let y = F - 1; y > F - 4 && !map.name(x, y, z); y -= 1) map.set(x, y, z, rock(x, y, z));
  }
  // A stone lantern for the door, a round stone, and a small pine clipped into clouds, leaning towards the house.
  map.set(x0, F + 1, z0 + 1, "andesite_wall"); map.set(x0, F + 2, z0 + 1, "toro_head");
  map.set(27, F + 1, 27, "mossy_cobblestone_slab[type=bottom]");
  map.set(29, F + 1, 26, "spruce_wood"); map.set(29, F + 2, 26, "spruce_wood"); map.set(28, F + 3, 27, "spruce_wood");
  for (const [x, y, z, r] of [[29, F + 3, 26, 1.2], [28, F + 4, 27, 1.5], [28, F + 5, 27, 0.8], [30, F + 2, 25, 0.8]]) {
    for (let a = x - 2; a <= x + 2; a += 1) for (let b = z - 2; b <= z + 2; b += 1) {
      if (Math.hypot(a - x, b - z) <= r && a >= x0 && a <= x1 && b >= z0 && b < z1 - 1 && !map.name(a, y, b)) map.set(a, y, b, "spruce_leaves[persistent=true]");
    }
  }
  for (const [x, z] of [[26, 26], [27, 28], [30, 27]]) if (!map.name(x, F + 1, z)) map.set(x, F + 1, z, "pink_petals[flower_amount=2,facing=east]");
}

// ---- The garden on the west side: raked gravel and moss, a stone lantern, a water basin, a small pine, bamboo at the edge ----
function garden(map) {
  const x0 = 17, x1 = W - 2;
  for (let x = x0; x <= x1; x += 1) for (let z = N; z <= S; z += 1) {
    for (let y = F + 1; y <= F + 8; y += 1) map.set(x, y, z, null);
    map.set(x, F, z, (x + z) % 4 === 0 && chance(x, 1, z, 376) < 0.7 ? "moss_block" : chance(x, 2, z, 377) < 0.25 ? "moss_block" : "gravel");
    for (let y = F - 1; y > F - 4 && !map.name(x, y, z); y -= 1) map.set(x, y, z, rock(x, y, z));
  }
  // Stepping stones from the corner of the engawa to the lantern and the basin.
  for (const [x, z] of [[19, 34], [18, 36], [19, 38], [18, 40]]) map.set(x, F, z, "smooth_stone");
  const toro = (x, z) => { map.set(x, F + 1, z, "andesite_wall"); map.set(x, F + 2, z, "toro_head"); };
  toro(17, 35);
  map.set(17, F + 1, 39, "wa_tsukubai[facing=east]");
  // A pine clipped into clouds, leaning towards the house.
  for (const [x, y, z] of [[17, F + 1, 42], [17, F + 2, 42], [18, F + 3, 42], [18, F + 4, 41]]) map.set(x, y, z, "spruce_wood");
  const pad = (cx, y, cz, r) => { for (let x = cx - 2; x <= cx + 2; x += 1) for (let z = cz - 2; z <= cz + 2; z += 1) if (Math.hypot(x - cx, z - cz) <= r && !map.name(x, y, z) && x <= x1) map.set(x, y, z, "spruce_leaves[persistent=true]"); };
  pad(18, F + 5, 41, 1.6); pad(18, F + 6, 41, 0.8); pad(17, F + 3, 43, 1.1); pad(19, F + 4, 39, 0.9);
  // Bamboo and a low fence where the island ends.
  for (let x = x0; x <= x1; x += 1) if (!map.name(x, F + 1, S)) map.set(x, F + 1, S, "bamboo_fence");
  for (const [x, z, tall] of [[17, 33, 6], [18, 33, 5], [17, 34, 4]]) for (let k = 1; k <= tall; k += 1) map.set(x, F + k, z, `bamboo[age=1,leaves=${k >= tall - 1 ? "large" : k === tall - 2 ? "small" : "none"}]`);
  for (const [x, z] of [[19, 35], [17, 37], [19, 41], [18, 38]]) if (!map.name(x, F + 1, z)) map.set(x, F + 1, z, "pink_petals[flower_amount=3,facing=north]");
}

// ---- Inside ----
function things(map) {
  const y = F + 1;
  // West: the wall of records under the board with the name of the playlist.
  for (let z = 35; z <= 41; z += 1) for (let h = 0; h < 3; h += 1) map.set(W + 1, y + h, z, `wa_shelf_records_${"abc"[(z * 2 + h * 5) % 3]}[facing=east]`);
  // South: the record player under the window, a speaker at each side, crates of records.
  const [px, , pz] = RECORDS.turntable;
  map.set(px, y, pz, "wa_turntable[facing=north]");
  for (const x of [23, 29]) { map.set(x, y, pz, "wa_speaker[facing=north]"); map.set(x, y + 1, pz, "wa_speaker_top[facing=north]"); }
  for (const x of [24, 28]) map.set(x, y, pz, "wa_records_crate[facing=north]");
  map.set(25, y, pz, "wa_tansu[facing=north]"); map.set(25, y + 1, pz, "cup_wa_tea[facing=north]");
  map.set(27, y, pz, "wa_tansu[facing=north]"); map.set(27, y + 1, pz, "wa_bonsai[facing=north]");
  map.set(W + 1, y, pz, "wa_andon"); map.set(E - 1, y, pz, "potted_bamboo");
  // The middle: mats, a low table with tea, cushions that face the speakers.
  map.set(26, y, 38, "wa_table"); map.set(26, y + 1, 38, "cup_wa_set_low[facing=south]");
  for (const [x, z, dye] of [[25, 39, "red"], [27, 39, "indigo"], [26, 37, "ochre"], [29, 39, "green"]]) map.set(x, y, z, `cushion_wa_${dye}`);
  tatami(map, y, [24, 36], [28, 41], (x, z) => (x === 26 && z === 38) || z === 41);
  // North, beside the door: a chest of drawers with a vase, lamps in the corners.
  map.set(23, y, N + 1, "wa_tansu[facing=south]"); map.set(23, y + 1, N + 1, "wa_vase_pine[facing=south]");
  map.set(29, y, N + 1, "wa_records_crate[facing=south]");
  map.set(W + 1, y, N + 1, "wa_andon"); map.set(E - 1, y, N + 1, "wa_andon");
  // Paper lanterns down the middle, out of the way of the boards, a lantern on a chain over the table, and a little light that
  // nobody sees.
  for (const z of [36, 40]) map.set(26, F + 5, z, "wa_chochin_paper");
  hang(map, [26, 0, 38], F, "lantern[hanging=true]");
  for (const [x, z] of [[23, 35], [29, 35], [26, 41], [29, 38]]) if (!map.name(x, F + 3, z)) map.set(x, F + 3, z, "light[level=12]");
}

export default function records(map) {
  models(map);
  ground(map);
  walls(map);
  roof(map);
  porch(map);
  forecourt(map);
  garden(map);
  things(map);
}
