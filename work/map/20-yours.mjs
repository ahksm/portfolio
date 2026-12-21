// The free house: a tea room of four and a half mats for somebody's next project. It stands on the edge of the slope on a base of
// stones, with a veranda in front; nothing in it but light, paper and ink, tea for two, and an alcove with an empty scroll.
import { HOUSES } from "../../src/places.js";
import { blend } from "../map-lib.mjs";
import { kanban, tatami } from "./01-furniture-wa.mjs";

const X0 = 9, X1 = 15, Z0 = 17, Z1 = 24, MIDDLE = 12;

export default function yours(map) {
  const { sign } = HOUSES.find((h) => h.project === "yours");
  // Room for it: a lamp stood in front of the door, a tree in the middle.
  map.fill([10, 50, 13], [14, 56, 16], (x, y, z) => (/anvil|wall$|glowstone|trapdoor/.test(map.name(x, y, z) ?? "") ? null : undefined));
  map.fill([8, 50, 14], [18, 64, 25], (x, y, z) => (/leaves|log$|spruce_wood|grass$|bluet|poppy|dandelion|daisy/.test(map.name(x, y, z) ?? "") ? null : undefined));
  map.fill([X0, 52, 15], [X1, 60, Z1], null); map.fill([8, 50, 14], [14, 51, 15], null);
  const stones = blend({ cobblestone: 4, andesite: 3, stone: 2, mossy_cobblestone: 2, stone_bricks: 1 }, 12);
  map.fill([X0, 49, 16], [X1, 50, Z1], stones);
  map.fill([X0, 51, 16], [X1, 51, Z1], (x, y, z) => (z === 16 ? "spruce_planks" : "stripped_spruce_log[axis=z]"));
  front(map, sign); walls(map); roof(map); inside(map); garden(map);
}

const post = (map, x, z, y0 = 52, y1 = 54) => map.fill([x, y0, z], [x, y1, z], "dark_oak_log");

function front(map, sign) {
  map.fill([11, 50, 14], [13, 50, 14], "stone_brick_stairs[facing=south]"); map.fill([11, 50, 15], [13, 50, 15], "stone_bricks"); map.fill([11, 51, 15], [13, 51, 15], "stone_brick_stairs[facing=south]");
  for (const x of [X0, 11, 13, X1]) post(map, x, Z0);
  map.door("yours", [MIDDLE, 52, Z0], "spruce_door", "south");
  map.set(MIDDLE, 54, Z0, "wa_window[facing=north]");
  for (const x of [10, 14]) { map.set(x, 52, Z0, "spruce_planks"); map.set(x, 52, 16, "wa_koshi[facing=north]"); map.fill([x, 53, Z0], [x, 54, Z0], "wa_window[facing=north]"); }
  // The veranda: posts at its corners, a rail, shoes by the door.
  for (const x of [X0, X1]) { map.fill([x, 52, 16], [x, 54, 16], "stripped_spruce_log"); map.set(x === X0 ? 10 : 14, 50, 15, "wa_toro"); } // the stone lanterns at the steps, the villager stands beside one
  map.set(11, 52, 16, "cup_wa_geta[facing=north]");
  kanban(map, sign, { roof: null, ends: false, lamp: null });
  for (const x of [10, 14]) map.set(x, 54, 16, "wa_chochin_paper");
  for (const x of [11, 12, 13]) map.set(x, 54, 16, `noren_wa_green${x === 12 ? "_mark" : ""}_banner[facing=north]`);
}

function walls(map) {
  const plaster = () => "smooth_sandstone"; // plain and clean
  for (const x of [X0, X1]) for (let z = Z0 + 1; z <= Z1; z += 1) {
    if (z === 20 || z === Z1) { post(map, x, z); continue; }
    const window = x === X0 ? z < 20 : z > 20 && z < 23;
    map.set(x, 52, z, window ? "spruce_planks" : "spruce_planks");
    map.fill([x, 53, z], [x, 54, z], window ? `wa_window[facing=${x === X0 ? "west" : "east"}]` : plaster);
  }
  for (let x = X0 + 1; x < X1; x += 1) map.fill([x, 52, Z1], [x, 54, Z1], (a, y, b) => (x === MIDDLE ? "dark_oak_log" : y === 52 ? "spruce_planks" : plaster(a, y, b)));
}

// A gable like those of the old houses: steep at the ridge, flat at the eaves, pale at the rims and lifted at the corners.
function roof(map) {
  const tile = blend({ nether_brick: 5, deepslate_tile: 1 }, 15), solid = { nether_brick: "nether_bricks", deepslate_tile: "deepslate_tiles", smooth_sandstone: "smooth_sandstone" };
  for (let z = 15; z <= Z1 + 1; z += 1) {
    const rim = z === 15 || z === Z1 + 1;
    for (const s of [-1, 1]) {
      const side = s < 0 ? "east" : "west", stuff = (d, y) => (rim ? "smooth_sandstone" : tile(MIDDLE + s * d, y, z)), at = (d, y, make) => map.set(MIDDLE + s * d, y, z, make(stuff(d, y)));
      at(4, 55, (m) => `${m}_slab`); at(3, 55, (m) => solid[m]); at(2, 56, (m) => `${m}_stairs[facing=${side}]`); at(1, 57, (m) => `${m}_stairs[facing=${side}]`);
      if (!rim) { map.set(MIDDLE + s, 56, z, "spruce_planks"); map.set(MIDDLE + s * 4, 54, z, z % 2 ? `dark_oak_stairs[facing=${side},half=top]` : null); } else { at(2, 55, (m) => `${m}_stairs[facing=${s < 0 ? "west" : "east"},half=top]`); at(1, 56, (m) => `${m}_stairs[facing=${s < 0 ? "west" : "east"},half=top]`); }
    }
    map.set(MIDDLE, 57, z, rim ? "smooth_sandstone" : "spruce_planks"); map.set(MIDDLE, 58, z, rim ? "smooth_sandstone" : "nether_bricks"); map.set(MIDDLE, 59, z, rim ? "smooth_sandstone_slab" : "nether_brick_slab");
    if (rim) for (const s of [-1, 1]) map.set(MIDDLE + s * 4, 55, z, `smooth_sandstone_stairs[facing=${s < 0 ? "west" : "east"}]`);
  }
  for (const [z, f] of [[15, "north"], [Z1 + 1, "south"]]) { map.set(MIDDLE, 59, z, `smooth_sandstone_stairs[facing=${f}]`); }
  // The faces of the gable behind the rim.
  for (const z of [16, Z1]) { map.fill([11, 56, z], [13, 56, z], "dark_oak_planks"); map.set(MIDDLE, 57, z, "dark_oak_planks"); for (const x of [10, 14]) if (z === Z1) map.set(x, 55, z, "dark_oak_planks"); }
  map.set(MIDDLE, 56, 15, "oak_trapdoor[facing=north,half=bottom,open=true]");
}

function inside(map) {
  // A ceiling of woven bamboo between dark beams.
  map.fill([10, 55, Z0], [14, 55, Z1 - 1], (x, y, z) => (x === MIDDLE || z === 20 ? `stripped_dark_oak_log[axis=${x === MIDDLE ? "z" : "x"}]` : "bamboo_mosaic"));
  tatami(map, 52, [10, 18], [14, 22], (x, z) => x === 12 && z === 20);
  map.set(12, 52, 20, "tatami_wa_half_carpet");
  // The alcove: a step of dark wood, an empty scroll, a branch in a vase; beside it a round window.
  map.set(10, 52, 23, "wa_alcove_cherry[facing=north]"); map.set(11, 52, 23, "wa_alcove[facing=north]"); map.fill([12, 52, 23], [12, 54, 23], "stripped_oak_log");
  map.set(11, 54, 23, "scroll_wa_blank_banner[facing=north]");
  map.set(14, 52, 23, "wa_shoji_lit_round[facing=north]"); map.fill([13, 54, 23], [14, 54, 23], "wa_panel[facing=north]");
  // Tea for two, paper and ink.
  map.set(12, 52, 21, "wa_table_end[facing=west]"); map.set(13, 52, 21, "wa_table_end[facing=east]"); map.set(13, 53, 21, "cup_wa_tea_low[facing=north]"); map.set(12, 53, 21, "cup_wa_ink_low[facing=north]");
  map.set(12, 52, 22, "cushion_wa_indigo"); map.set(13, 52, 20, "cushion_wa_red");
  map.set(14, 52, 18, "wa_andon"); map.set(10, 52, 18, "wa_bonsai[facing=south]");
  map.set(12, 54, 20, "light[level=12]");
}

function garden(map) {
  // The stone basin that stood here, at the edge of the east street, is gone: a quieter corner.
}
