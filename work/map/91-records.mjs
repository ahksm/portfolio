// The music room under the south-eastern cherry, by the lantern path to the hot spring: a small Japanese house where the
// playlist of the owner plays (src/features/playlist.js). Shelves of records, a record player under a round window over
// the void, two speakers, cushions round a low table; the name of the playlist over the records, the list of its tracks
// on the opposite wall. Its door is the stone gap between two lanterns of the path (work/map/87-garden.mjs).
import { RECORDS } from "../../src/places.js";
import { tatami } from "./01-furniture-wa.mjs";
import { blend, chance, hang } from "../map-lib.mjs";

const [[W, F, N], [E, TOP, S]] = RECORDS.box; // F: the floor; the walls stand on its edge
const SIDES = ["down", "up", "north", "south", "west", "east"];
const box = (from, to, texture, sides = SIDES) => ({ from, to, faces: Object.fromEntries(sides.map((side) => [side, { texture: `#${texture}` }])) });
const tilt = (element, angle, origin) => ({ ...element, rotation: { origin, axis: "z", angle } });
const rock = blend({ cobblestone: 3, mossy_cobblestone: 2, andesite: 3, stone: 2, tuff: 1 }, 371);
const plaster = blend({ smooth_sandstone: 3, calcite: 2, white_terracotta: 1 }, 372);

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

// ---- Walls: a foot of boards, plaster, a beam on top, dark posts; the round window to the south, paper windows to the north ----
function walls(map) {
  const posts = new Set([`${W},${N}`, `${E},${N}`, `${W},${S}`, `${E},${S}`, `25,${N}`, `27,${N}`, `23,${S}`, `29,${S}`, `${W},38`, `${E},38`]);
  for (let x = W; x <= E; x += 1) for (let z = N; z <= S; z += 1) {
    if (x !== W && x !== E && z !== N && z !== S) continue;
    const axis = z === N || z === S ? "x" : "z";
    for (let y = F + 1; y <= F + 5; y += 1) {
      if (posts.has(`${x},${z}`)) map.set(x, y, z, "stripped_dark_oak_log");
      else map.set(x, y, z, y === F + 5 ? `stripped_dark_oak_log[axis=${axis}]` : y === F + 1 ? "spruce_planks" : plaster(x, y, z));
    }
  }
  // The two boards of src/features/playlist.js are read off dark wood.
  map.fill([E, F + 2, 35], [E, F + 4, 41], "dark_oak_planks");
  map.fill([W, F + 4, 35], [W, F + 4, 41], "dark_oak_planks");
  // The door, and the name over it, outside, where the path goes by.
  const [dx, dy] = RECORDS.door;
  map.fill([dx, dy, N], [dx, dy + 1, N], null);
  map.set(dx, dy + 2, N, "stripped_dark_oak_log[axis=x]");
  map.fill([dx - 1, dy + 3, N], [dx + 1, dy + 3, N], "stripped_dark_oak_log[axis=x]");
  for (const x of [23, 29]) map.set(x, F + 3, N, "wa_shoji_lit[facing=south]");
  // A round window over the void.
  for (const [x, y] of [[25, 57], [26, 57], [27, 57], [24, 58], [25, 58], [26, 58], [27, 58], [28, 58], [25, 59], [26, 59], [27, 59]]) map.set(x, y, S, "glass");
}

// ---- The roof: half a block a step up to the middle, from the eaves of spruce to a ridge under the cherry ----
function roof(map) {
  for (let ring = 0; ring <= 5; ring += 1) {
    const y = F + 6 + Math.floor(ring / 2), full = ring % 2 === 1;
    for (let x = W + ring; x <= E - ring; x += 1) for (let z = N + ring; z <= S - ring; z += 1) {
      if (x !== W + ring && x !== E - ring && z !== N + ring && z !== S - ring) continue;
      const bare = chance(x >> 1, 9, z >> 1, 374) < 0.25;
      map.set(x, y, z, ring === 0 ? `spruce_slab[type=bottom${bare ? ",warm=true" : ""}]` : full ? `dark_oak_planks${bare ? "[warm=true]" : ""}` : `dark_oak_slab[type=bottom${bare ? ",warm=true" : ""}]`);
    }
  }
  // Inside, a ceiling of woven bamboo between two beams. The beams lie in the ceiling: hanging lower, they hid the tops of the boards.
  for (let x = W + 2; x <= E - 2; x += 1) for (let z = N + 2; z <= S - 2; z += 1) map.set(x, F + 6, z, "bamboo_mosaic");
  for (let z = N + 1; z <= S - 1; z += 1) for (const x of [24, 28]) map.set(x, F + 6, z, "stripped_dark_oak_log[axis=z]");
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
  things(map);
}
