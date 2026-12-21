// IronLab: a small dojo in the cellar under the eastern hall. The walls of stone, the beams and the slope of earth behind are the
// original ones; the cellar was bare and dark, so it got mats, boards, paper windows with light behind them and a stage.
import { HOUSES } from "../../src/places.js";
import { blend } from "../map-lib.mjs";
import { kanban, tatami } from "./01-furniture-wa.mjs";

export default function ironlab(map) {
  const { sign } = HOUSES.find((h) => h.project === "ironlab");
  entrance(map, sign);
  room(map);
  stage(map);
}

function entrance(map, sign) {
  // A passage through the bed of bushes in front, edged with stones.
  map.fill([17, 50, 0], [22, 53, 2], null); map.fill([17, 51, -1], [22, 53, -1], null);
  map.fill([18, 49, 0], [23, 49, 2], blend({ polished_andesite: 4, andesite: 2, stone: 1 }, 5));
  map.fill([18, 50, -1], [21, 50, -1], blend({ mossy_cobblestone: 2, cobblestone: 2, andesite: 1 }, 6));
  map.door("ironlab", [23, 50, 1], "spruce_door", "east");
  for (const z of [0, 2]) map.fill([22, 50, z], [22, 51, z], "stripped_dark_oak_log");
  map.fill([22, 50, -1], [22, 51, -1], "wa_koshi[facing=west]"); map.fill([22, 50, 3], [22, 51, 3], (x, y, z) => map.name(x, y, z) ?? "wa_koshi[facing=west]");
  kanban(map, sign, { ends: false, lamp: null });
  map.set(21, 52, -2, "wa_chochin_red"); map.set(21, 53, -2, "dark_oak_slab");
  map.set(21, 51, -1, "wa_bonsai[facing=south]"); // no stone lantern before it: it stood between the door and the name, and the red one hangs over the door
}

function room(map) {
  const wall = (x, z, facing, low, mid, high) => [low, mid, high].forEach((what, i) => { if (what) map.set(x, 50 + i, z, `${what}[facing=${facing}]`); });
  // The northern wall was bare rock: plaster in the colour of the beams overhead.
  const plaster = blend({ smooth_sandstone: 3, sandstone: 2 }, 7);
  map.fill([24, 51, -1], [32, 52, -1], (x, y, z) => (map.name(x, y, z) ? plaster(x, y, z) : undefined));
  map.fill([24, 50, 0], [24, 50, 2], "boards_wa_carpet"); map.fill([24, 50, 3], [24, 50, 6], "boards_wa_carpet");
  // North: swords, the shelf of the house god, three clocks for three time zones.
  wall(25, 0, "south", "wa_panel_light", "wa_post", "wa_post"); wall(26, 0, "south", "wa_panel_light", "wa_bokken"); wall(27, 0, "south", "wa_panel_light"); wall(28, 0, "south", "wa_panel_light", "wa_post", "wa_kamidana"); wall(29, 0, "south", "wa_panel_light");
  for (const [x, name] of [[30, "a"], [31, "b"], [32, "c"]]) wall(x, 0, "south", "wa_panel_light", null, `wa_clock_${name}`);
  // East: paper windows between posts.
  for (let z = 1; z <= 9; z += 1) { if (z % 3 === 0) wall(32, z, "west", "wa_panel_light", "wa_post", "wa_post"); else wall(32, z, "west", "wa_panel_light", "wa_shoji_lit", "wa_shoji_lit"); }
  // West: weights, under the stairs a niche with more of them.
  for (const z of [7, 8, 9]) wall(24, z, "east", z === 9 ? "wa_panel_light" : "wa_dumbbells", z === 8 ? "wa_post" : "wa_shoji_lit", z === 8 ? "wa_post" : "wa_shoji_lit");
  map.set(23, 50, 5, "wa_kettlebells[facing=east]"); map.set(23, 50, 6, "barrel[facing=east]"); map.set(23, 50, 4, "wa_andon");
  map.set(24, 51, 2, "wa_post[facing=east]"); map.set(24, 52, 2, "wa_post[facing=east]"); map.set(24, 51, 3, "wa_shoji_lit[facing=east]"); map.set(24, 52, 3, "wa_shoji_lit[facing=east]");
  // The desk of the master: letters from everywhere in one shelf.
  map.set(31, 50, 1, "wa_table_end[facing=north]"); map.set(31, 50, 2, "wa_table_end[facing=south]"); map.set(31, 51, 1, "cup_wa_ink_low[facing=west]"); map.set(31, 51, 2, "cup_wa_tea_low[facing=west]"); map.set(30, 50, 2, "cushion_wa_indigo");
  map.set(32, 51, 2, "wa_shelf_letters[facing=west]"); map.set(32, 51, 1, "wa_shelf_letters[facing=west]");
  map.set(31, 50, 6, "wa_barbell[facing=west]");
  map.set(24, 50, 0, "cup_wa_geta[facing=south]");
  // A beam, lanterns, the mats.
  map.fill([24, 53, 2], [32, 53, 2], "stripped_dark_oak_log[axis=x]");
  for (const [x, z] of [[26, 4], [30, 4], [26, 8], [30, 8]]) map.set(x, 53, z, "wa_chochin_paper");
  tatami(map, 50, [25, 1], [31, 9]);
  // Boards where furniture stands on the bare earth, and a little more light than the lamps give.
  for (let x = 24; x <= 32; x += 1) for (let z = 0; z <= 9; z += 1) if (map.name(x, 49, z) === "grass_block" && !/carpet$/.test(map.name(x, 50, z) ?? "")) map.set(x, 49, z, "dark_oak_planks");
  for (const [x, z] of [[27, 2], [29, 5], [27, 7], [25, 5], [30, 8]]) map.set(x, 52, z, "light[level=14]");
}

// Two steps up, on the earth that rises behind the room: the drum, a scroll, a pine.
function stage(map) {
  map.fill([31, 50, 10], [32, 50, 10], null); map.fill([31, 49, 10], [32, 49, 10], "spruce_planks");
  map.fill([24, 50, 10], [32, 50, 10], "spruce_stairs[facing=south]");
  map.fill([31, 51, 12], [32, 51, 12], null); map.fill([31, 50, 12], [32, 50, 12], "spruce_planks");
  map.fill([24, 52, 13], [32, 53, 13], "spruce_planks"); map.set(24, 51, 13, "spruce_planks");
  for (let x = 24; x <= 32; x += 1) {
    const post = [24, 27, 29, 32].includes(x), middle = x === 28;
    map.set(x, 51, 12, post ? "wa_post[facing=north]" : middle ? "wa_panel_light[facing=north]" : "wa_shoji_lit[facing=north]");
    map.set(x, 52, 12, post ? "wa_post[facing=north]" : middle ? null : "wa_shoji_lit[facing=north]");
    map.set(x, 53, 12, middle ? "scroll_wa_enso_banner[facing=north]" : "stripped_dark_oak_log[axis=x]");
  }
  map.fill([24, 50, 11], [32, 50, 12], "spruce_planks");
  for (const x of [24, 25, 26, 27, 28, 29, 30]) map.set(x, 53, 10, "noren_wa_rope_banner[facing=north]");
  map.set(30, 51, 11, "wa_taiko[facing=north]"); map.set(28, 51, 11, "wa_vase_pine[facing=north]"); map.set(25, 51, 11, "wa_andon"); map.set(26, 51, 11, "cushion_wa_red");
  for (const x of [26, 29, 31]) map.set(x, 52, 11, "light[level=14]");
}
