// The cat café in the foot of the tower. From outside it is the old wall of stone with a porch before the door and three windows
// cut into it; inside a floor of mats half a block high around a hearth, a warm table, a counter with fish, and shelves to climb.
import { old } from "../north.mjs";
import { blend, chance } from "../map-lib.mjs";
import { tatami } from "./01-furniture-wa.mjs";

const { CATS } = old;
const FLOOR = 52, TOP = 57, X0 = -4, X1 = 12, Z0 = 28, Z1 = 36; // the floor, the beams, the walls

export default function cats(map) {
  room(map);
  bank(map);
  steps(map);
  porch(map);
  windows(map);
  gate(map);
  hearth(map);
  warmTable(map);
  counter(map);
  lamps(map);
}

const plaster = blend({ sandstone: 3, smooth_sandstone: 2 }, 41);
const POSTS = { north: [X0, -1, 3, 4, 8, 11, X1], south: [X0, 0, 2, 6, X1], west: [Z0, 31, 35, Z1], east: [Z0, 29, 33, Z1] };

// Plaster between dark posts on a foot of boards; a ceiling of dark panels between beams.
function room(map) {
  const wall = (x, y, z) => {
    const north = z === Z0, south = z === Z1, along = north || south ? x : z, posts = POSTS[north ? "north" : south ? "south" : x === X0 ? "west" : "east"];
    if (y === TOP) return north ? undefined : `stripped_dark_oak_log[axis=${north || south ? "x" : "z"}]`; // the old stone shows outside
    return posts.includes(along) ? "stripped_dark_oak_log" : y === FLOOR + 1 ? "spruce_planks" : plaster(x, y, z);
  };
  map.fill([X0, FLOOR, Z0], [X1, TOP + 1, Z1], (x, y, z) => {
    const edge = x === X0 || x === X1 || z === Z0 || z === Z1;
    if (x >= 2 && x <= 6 && z >= 32 && z <= 34) return undefined; // the lift: a plank of the floor or the ceiling in it and nobody gets up
    if (y === TOP + 1) return edge ? undefined : "spruce_planks";
    if (y === FLOOR) return edge ? "stripped_dark_oak_log[axis=x]" : "spruce_planks";
    return edge ? wall(x, y, z) : null;
  });
  for (let x = X0 + 1; x < X1; x += 1) for (let z = Z0 + 1; z < Z1; z += 1) {
    if (x >= 2 && x <= 6 && z >= 32 && z <= 34) continue;
    const ew = z === Z0 + 1 || z === Z1 - 1, ns = x === X0 + 1 || x === 1 || x === 7 || x === X1 - 1;
    map.set(x, TOP, z, ew ? "stripped_dark_oak_log[axis=x]" : ns ? "stripped_dark_oak_log[axis=z]" : "dark_oak_trapdoor[half=top]");
  }
}

// The bank beside the steps: laid stones instead of bare rock, mossy at the foot, and a few evergreens on the ledge.
function bank(map) {
  const foot = blend({ mossy_stone_bricks: 3, cobblestone: 3, mossy_cobblestone: 2, andesite: 2 }, 44), upper = blend({ stone_bricks: 4, andesite: 3, tuff_bricks: 1, cracked_stone_bricks: 1 }, 45);
  map.fill([-7, 49, 21], [10, 53, 26], (x, y, z) => (map.name(x, y, z) === "cyan_terracotta" ? (y < 52 ? foot : upper)(x, y, z) : undefined));
  map.set(5, 53, 23, "wa_toro");
  for (const [x, y, z] of [[4, 53, 25], [5, 53, 25], [7, 53, 24], [6, 53, 25]]) if (!map.name(x, y, z) && map.name(x, y - 1, z)) map.set(x, y, z, x === 6 ? "azalea" : "spruce_leaves");
  for (const [z, tall] of [[25, 4], [24, 3]]) for (let h = 0; h < tall; h += 1) if (!map.name(8, 53 + h, z)) map.set(8, 53 + h, z, `bamboo[age=0,leaves=${h === tall - 1 ? "large" : h ? "small" : "none"}]`);
}

// From the plaza up through the bank: steps of stone between low walls.
function steps(map) {
  const stone = blend({ stone_bricks: 4, andesite: 2, cracked_stone_bricks: 1, mossy_stone_bricks: 1 }, 42);
  map.fill([-1, 50, 22], [3, 58, 25], (x, y, z) => (y > 49 + Math.min(3, z - 21) ? (map.name(x, y, z) ? null : undefined) : undefined));
  for (let i = 0; i < 3; i += 1) for (const x of [0, 1, 2]) { map.set(x, 50 + i, 22 + i, `${chance(x, i, 5) < 0.3 ? "andesite" : "stone_brick"}_stairs[facing=south]`); map.fill([x, 48, 22 + i], [x, 49 + i, 22 + i], "cobblestone"); }
  for (const x of [-1, 3]) for (let z = 22; z <= 25; z += 1) { const y = Math.min(FLOOR, 49 + z - 21); map.fill([x, 49, z], [x, y, z], stone); if (z < 24) map.set(x, y + 1, z, z === 22 ? "wa_toro" : "stone_brick_slab"); }
  map.fill([-1, 50, 25], [3, 51, 27], "cobblestone"); map.fill([-1, FLOOR, 25], [3, FLOOR, 27], (x, y, z) => (x < 0 || x > 2 ? stone(x, y, z) : "polished_andesite"));
}

// Two posts, a beam and a small roof like those of the old houses: dark tiles with a pale rim, its corners turned up.
function porch(map) {
  map.fill([0, 53, 26], [2, 55, 27], null);
  for (const x of [-1, 3]) { map.fill([x, 53, 26], [x, 55, 27], "stripped_dark_oak_log"); map.fill([x, 53, 24], [x, 55, 24], "stripped_dark_oak_log"); map.fill([x, 56, 25], [x, 56, 27], "stripped_dark_oak_log[axis=z]"); }
  map.fill([-2, 56, 24], [4, 56, 24], "stripped_dark_oak_log[axis=x]"); map.fill([0, 56, 26], [2, 56, 27], "stripped_dark_oak_log[axis=x]"); map.fill([0, 56, 25], [2, 56, 25], "dark_oak_trapdoor[half=top]");
  const tile = blend({ nether_brick: 5, deepslate_tile: 1 }, 43), solid = { nether_brick: "nether_bricks", deepslate_tile: "deepslate_tiles", smooth_sandstone: "smooth_sandstone" };
  for (let z = 23; z <= 27; z += 1) {
    const rim = z === 23, stuff = (x, y) => (rim ? "smooth_sandstone" : tile(x, y, z));
    for (const s of [-1, 1]) {
      const up = s < 0 ? "east" : "west", down = s < 0 ? "west" : "east";
      map.set(1 + s * 4, 57, z, rim ? `smooth_sandstone_stairs[facing=${down}]` : "smooth_sandstone_slab");
      map.set(1 + s * 3, 57, z, `${stuff(1 + s * 3, 57)}_slab`);
      map.set(1 + s * 2, 57, z, `${stuff(1 + s * 2, 57)}_stairs[facing=${up}]`);
      map.set(1 + s, 58, z, `${stuff(1 + s, 58)}_slab`); if (!rim) map.set(1 + s, 57, z, solid[stuff(1 + s, 57)]);
    }
    map.set(1, 58, z, rim ? "smooth_sandstone" : "nether_bricks"); map.set(1, 59, z, rim ? "smooth_sandstone_stairs[facing=north]" : "nether_brick_slab"); if (!rim) map.set(1, 57, z, "nether_bricks");
  }
  for (const x of [0, 1, 2]) map.set(x, 57, 24, "dark_oak_planks");
  map.set(1, 56, 23, "wa_board_cat[facing=north]");
  for (const x of [0, 1, 2]) map.set(x, 55, 26, `noren_wa_indigo_${x === 1 ? "paw" : "x"}_banner[facing=north]`.replace("_x_", "_"));
  for (const x of [-2, 4]) map.set(x, 55, 24, "wa_chochin_paper");
  // The door between two windows of paper.
  map.door("cats", [1, 53, Z0], "spruce_door", "south");
  for (const x of [0, 2]) { map.set(x, 53, Z0, "spruce_planks"); map.fill([x, 54, Z0], [x, 55, Z0], "wa_window[facing=north]"); }
  map.set(1, 55, Z0, "wa_window[facing=north]");
  map.festive(() => { for (const x of [0, 2]) map.set(x, 53, 27, "wa_kadomatsu[facing=north]"); });
}

// Deep in the old wall: glass behind half a screen of paper, a small roof over it, and a sill wide enough for a cat.
function windows(map) {
  for (const [a, b, paper] of [[-3, -2, [-3]], [5, 7, [5, 7]], [9, 10, [10]]]) {
    map.fill([a, 54, 26], [b, 54, 27], null); map.fill([a, 55, 26], [b, 55, 27], null);
    for (let x = a; x <= b; x += 1) for (const y of [54, 55]) { map.set(x, y, Z0, "glass"); if (paper.includes(x)) map.set(x, y, 27, "birch_trapdoor[facing=north,open=true]"); }
    for (let x = a; x <= b; x += 1) { map.set(x, 53, 27, "stripped_dark_oak_log[axis=x]"); map.set(x, 56, 27, "stripped_dark_oak_log[axis=x]"); }
    for (let x = a - 1; x <= b + 1; x += 1) if (!map.name(x, 56, 26)) map.set(x, 56, 26, "nether_brick_slab");
    for (let x = a; x <= b; x += 1) map.set(x, 53, 29, "spruce_trapdoor[half=top]");
  }
  // To the garden behind, and paper with light behind it where there is only rock.
  for (const x of [3, 4, 5]) map.fill([x, 54, Z1], [x, 55, Z1], "glass");
  for (const z of [30, 31, 32]) { for (const y of [54, 55]) map.set(X1, y, z, "wa_shoji_lit[facing=west]"); for (let y = 53; y <= 56; y += 1) if (!map.name(X1 + 1, y, z)) map.set(X1 + 1, y, z, "cobblestone"); }
  map.set(-1, 54, 35, "wa_shoji_lit_round[facing=north]");
}

// Where the bubbles go up and where they come down: a red gate with a cloth over each opening that says which is which.
function gate(map) {
  for (const x of [2, 4, 6]) map.fill([x, 53, 32], [x, 55, 32], "stripped_mangrove_log");
  map.fill([2, 56, 32], [6, 56, 32], "stripped_mangrove_log[axis=x]");
  map.fill([2, TOP, 32], [6, TOP, 32], "dark_oak_planks");
  map.set(1, 56, 32, "mangrove_stairs[facing=west]"); map.set(7, 56, 32, "mangrove_stairs[facing=east]");
  map.set(3, 55, 32, "noren_wa_red_up_banner[facing=north]"); map.set(5, 55, 32, "noren_wa_indigo_down_banner[facing=north]");
  for (const x of [3, 5]) map.set(x, FLOOR, 31, "polished_andesite");
  map.set(4, 55, 31, "wa_chochin_red");
  for (const y of [53, 55]) map.set(4, y, 33, "ochre_froglight"); // the water is lit from between the columns
}

// West: mats around a hearth, a kettle on its hook, and an alcove for the master of the house.
function hearth(map) {
  for (let z = 30; z <= 35; z += 1) map.set(0, 53, z, "spruce_slab");
  for (let x = -3; x < 0; x += 1) map.set(x, 53, 30, "spruce_slab");
  map.set(-2, 53, 33, "campfire[lit=true,facing=north]");
  tatami(map, 53, [-3, 31], [-1, 35], () => false, "deck");
  map.set(-2, TOP, 33, "iron_chain"); map.set(-2, 56, 33, "iron_chain"); map.set(-2, 55, 33, "iron_chain"); map.set(-2, 54, 33, "wa_kettle[facing=east]");
  for (const [x, z, colour] of [[-3, 32, "red"], [-1, 32, "indigo"], [-3, 34, "ochre"], [-1, 34, "red"]]) map.set(x, 54, z, `cushion_wa_${colour}_low`);
  map.set(0, 54, 35, "wa_andon_low"); map.set(-3, 54, 35, "wa_tansu_low[facing=north]"); map.set(-3, 55, 35, "wa_bonsai_low[facing=north]");
  // The alcove, one block into the rock.
  map.fill([X0 - 1, 53, 31], [X0 - 1, 56, 35], (x, y, z) => plaster(x, y, z));
  map.fill([X0, 54, 32], [X0, 56, 34], null);
  for (const z of [32, 33, 34]) { map.set(X0, 53, z, "wa_toko[facing=east]"); map.set(X0, 56, z, "stripped_spruce_log[axis=z]"); }
  map.set(X0, 55, 33, "scroll_wa_cat_banner[facing=east]"); map.set(X0, 54, 32, "wa_neko_low[facing=east]"); map.set(X0, 54, 34, "wa_vase_cherry_low[facing=east]");
  // Shoes stay below.
  map.set(-3, 53, 29, "barrel[facing=up]"); map.set(-2, 53, 29, "spruce_trapdoor[half=top]"); map.set(0, 53, 29, "cup_wa_geta[facing=west]");
}

// East: a table with a blanket and a fire under it, and shelves along the paper windows to climb on.
function warmTable(map) {
  for (const [x, z, f] of [[10, 31, "south"], [9, 31, "west"], [9, 30, "north"], [10, 30, "east"]]) map.set(x, 53, z, `kotatsu_wa_red[facing=${f}]`);
  map.set(9, 54, 31, "cup_wa_mikan_low"); map.set(10, 54, 30, "cup_wa_tea_low[facing=west]");
  for (const [x, z, colour] of [[8, 30, "indigo"], [9, 32, "ochre"], [11, 32, "indigo"], [7, 29, "ochre"]]) map.set(x, 53, z, `cushion_wa_${colour}`);
  tatami(map, 53, [8, 29], [11, 32]);
  const climb = [[11, 53, 30], [11, 54, 31], [11, 55, 32], [11, 55, 33], [11, 55, 34]];
  for (const [x, y, z] of climb) { map.set(x, y, z, "spruce_trapdoor[half=top]"); map.set(x, y + 1, z, "moss_carpet"); }
  map.fill([11, 53, 29], [11, 56, 29], "stripped_spruce_log"); map.set(11, 53, 31, "scratcher");
}

// A counter with today's fish, the stove and the tins behind it.
function counter(map) {
  for (const x of [8, 9, 10]) map.set(x, 53, 34, "wa_bar[facing=north]");
  map.set(11, 53, 34, "wa_cask[facing=north]"); map.set(8, 54, 34, "fish[facing=north]"); map.set(10, 54, 34, "fish[facing=north]"); map.set(9, 54, 34, "cup_wa_kettles[facing=north]");
  map.set(8, 53, 35, "barrel[facing=up]"); map.set(9, 53, 35, "smoker[facing=north,lit=true]"); map.set(10, 53, 35, "wa_tansu[facing=north]");
  for (const [x, low, high] of [[8, "cups", "tins"], [9, "jars", "cups"], [10, "tins", "jars"]]) { map.set(x, 55, 35, `wa_shelf_${low}[facing=north]`); map.set(x, 56, 35, `wa_shelf_${high}[facing=north]`); }
  map.set(...CATS.bowl, "bowl");
  // Behind the lift: cushions at the window to the garden, books to read to a cat.
  for (const [x, colour] of [[3, "red"], [5, "indigo"]]) map.set(x, 53, 35, `cushion_wa_${colour}`);
  for (const x of [1, 7, 8]) for (const y of [53, 54]) map.set(x, y, Z1, "chiseled_bookshelf[facing=north,slot_0_occupied=true,slot_1_occupied=true,slot_2_occupied=false,slot_3_occupied=true,slot_4_occupied=true,slot_5_occupied=true]");
  map.set(7, 53, 35, "potted_azalea_bush");
}

function lamps(map) {
  for (const [x, z, low] of [[-2, 31, 56], [0, 33, 56], [4, 30, 56], [9, 31, 56], [8, 33, 56], [10, 33, 56]]) { map.set(x, TOP, z, "iron_chain"); map.set(x, low, z, "wa_chochin_paper"); }
  for (const at of [[1, 55, 30], [-1, 55, 35], [6, 55, 30], [9, 55, 29], [9, 55, 33], [4, 54, 35]]) if (!map.name(...at)) map.set(...at, "light[level=12]");
}
