// Anilay: people who watch and read anime together. A small theatre in the house as it was found: a stage with a curtain at its far
// end, mats to sit on, a gallery around two sides at the height of the windows, and under it shelves of manga and a warm table.
// Built after 82-north.mjs has moved the house, so everything here is where it is in the game.
import { STAGE } from "../../src/places.js";
import { tatami } from "./01-wa.mjs";

const [BLACK, RED, , , BLUE, PURPLE, , , , PINK, , YELLOW, , , , WHITE] = [...Array(16).keys()]; // dyes
const X = [-11, 5], Z = [-49, -40]; // the hall, inside its walls

export default function anilay(map) {
  const put = (x, y, z, state) => map.set(x, y, z, state), wall = (from, to, state) => map.fill(from, to, state);
  // Nothing inside but air: icicles under the roof, a bush that had grown into the porch.
  wall([X[0], 52, Z[0]], [X[1], 63, Z[1]], (x, y, z) => (/^icicle/.test(map.name(x, y, z) ?? "") ? null : undefined));
  map.festive(() => wall([X[0], 52, Z[0]], [X[1], 63, Z[1]], (x, y, z) => (/^icicle|^bulb/.test(map.name(x, y, z) ?? "") ? null : undefined)));
  wall([-5, 52, -38], [1, 59, -37], null);
  yard(map, put, wall); porch(map, put, wall); gallery(map, put, wall); stage(map, put, wall); seats(map, put, wall); library(map, put, wall); upstairs(map, put, wall);
  light(map, put);
  // Boards where one walks, mats where one sits.
  tatami(map, [-7, 52, -46], [-4, 52, -43], [-7, -46]); tatami(map, [0, 52, -46], [3, 52, -43], [0, -46]);
  wall([X[0], 52, Z[0]], [X[1], 52, Z[1]], (x, y, z) => (map.name(x, y, z) ? undefined : "boards_carpet"));
}

// ---- Before the house: a red gate, two foxes, steps, the name between the windows ----
function yard(map, put, wall) {
  for (const y of [50, 51, 52, 53, 54]) for (const x of [-3]) for (const z of [-31, -30, -29]) if (/fence|slab|wall|lantern/.test(map.name(x, y, z) ?? "")) put(x, y, z, null); // a lamp stood in the way to the gate
  const z = -32;
  for (const x of [-4, 0]) { put(x, 50, z, "torii_foot"); wall([x, 51, z], [x, 54, z], "torii_post"); put(x, 53, z, "torii_tie_post"); }
  for (const x of [-3, -2, -1]) put(x, 53, z, "torii_tie");
  put(-5, 53, z, "torii_tie_left"); put(1, 53, z, "torii_tie_right"); put(-2, 54, z, "torii_plaque");
  wall([-5, 55, z], [1, 55, z], "torii_top"); put(-6, 55, z, "torii_top_left"); put(2, 55, z, "torii_top_right");
  for (const x of [-3, -2, -1]) put(x, 52, z, "string_rope");
  // Steps up to the door, a stone on each side with a fox on it.
  for (let x = -4; x <= 0; x += 1) { put(x, 50, -34, "polished_andesite_stairs[facing=north]"); put(x, 50, -35, "polished_andesite"); put(x, 51, -35, "polished_andesite_stairs[facing=north]"); }
  put(1, 50, -35, "cracked_stone_bricks"); put(1, 51, -35, "polished_andesite"); put(1, 50, -34, "polished_andesite"); put(1, 51, -34, "polished_andesite");
  put(-5, 52, -34, "fox_statue[facing=south]"); put(1, 52, -34, "fox_statue[facing=south]");
  // The door, its little roof, a curtain with the sign of the fox.
  wall([-3, 52, -36], [-1, 53, -36], null);
  for (let x = -5; x <= 1; x += 1) put(x, 55, -35, "dark_oak_stairs[facing=north]");
  for (const x of [-3, -2, -1]) put(x, 54, -35, `cloth_banner_noren_rust${x === -2 ? "_mark" : ""}`);
  for (const x of [-5, -4, 0, 1]) put(x, 54, -35, x === -5 || x === 1 ? "spruce_fence" : "chochin_red");
  ["left", "mid", "right"].forEach((part, i) => { put(-3 + i, 58, -35, `kanban_top_${part}`); put(-3 + i, 57, -35, `kanban_low_${part}`); put(-3 + i, 59, -35, "dark_oak_stairs[facing=north]"); put(-3 + i, 56, -35, null); });
  // Flags on poles, as before every theatre.
  for (const [x, zz, y0, cloth, marks] of [[3, -35, 52, RED, [["mc", WHITE], ["bs", BLACK], ["ts", BLACK]]], [-7, -35, 53, PURPLE, [["mr", WHITE], ["bs", BLACK], ["ts", BLACK]]]]) {
    wall([x, y0, zz], [x, 57, zz], "spruce_fence");
    map.banner([x + 0.86, 56.9, zz], 0, cloth, marks, { off: 0, size: 1.7 });
  }
}

// ---- The porch: stone floor, shoes off ----
function porch(map, put, wall) {
  wall([-4, 52, -39], [0, 54, -39], null); // the way into the hall
  put(1, 52, -38, "shoe_shelf[facing=west]"); put(1, 53, -38, "shoe_shelf[facing=west]"); put(1, 54, -38, "daruma[facing=west]"); put(1, 52, -37, "cup_umbrellas");
  put(-5, 52, -38, "tansu_drawers[facing=east]"); put(-5, 53, -38, "cup_vase"); put(-5, 52, -37, "shoe_shelf[facing=east]"); put(-5, 53, -37, "bonsai[facing=east]");
  put(-4, 54, -39, "ranma[facing=north]"); put(0, 54, -39, "ranma[facing=north]");
}

// ---- The gallery at the height of the windows, stairs of chests up to it ----
function gallery(map, put, wall) {
  wall([X[0], 55, -41], [X[1], 55, -40], "spruce_slab[type=top]"); wall([X[0], 55, Z[0]], [-8, 55, -42], "spruce_slab[type=top]");
  wall([-8, 55, Z[0]], [-8, 55, -42], "stripped_dark_oak_log[axis=z]"); wall([-8, 55, -41], [3, 55, -41], "stripped_dark_oak_log[axis=x]");
  for (const [x, z] of [[-8, -41], [-8, -48], [-5, -41], [1, -41]]) wall([x, 52, z], [x, 54, z], "stripped_dark_oak_log");
  for (let x = -8; x <= 3; x += 1) put(x, 56, -41, "dark_oak_fence");
  for (let z = Z[0]; z <= -42; z += 1) put(-8, 56, z, "dark_oak_fence");
  // The stairs: every step is a chest.
  for (let i = 0; i < 4; i += 1) for (const x of [4, 5]) {
    put(x, 52 + i, -45 + i, "spruce_stairs[facing=south]");
    for (let h = 0; h < i; h += 1) put(x, 52 + h, -45 + i, `tansu_${(h + i) % 2 ? "drawers" : "doors"}[facing=west]`);
  }
  for (const y of [52, 53, 54]) wall([4, y, -41], [4, y, -40], y === 52 ? "tansu_doors[facing=west]" : `manga_${"ab"[y - 53]}[facing=west]`);
  // The bay over the porch is a part of it.
  wall([-5, 55, -38], [1, 55, -37], "spruce_slab[type=top]");
  wall([-4, 56, -39], [0, 58, -39], null);
}

// ---- The stage ----
function stage(map, put, wall) {
  wall([-6, 52, -49], [2, 52, -47], (x, y, z) => (z === -47 ? "stripped_dark_oak_log[axis=x]" : "birch_planks"));
  for (const x of [-6, 2]) wall([x, 53, -47], [x, 57, -47], "stripped_dark_oak_log");
  wall([-7, 58, -47], [3, 58, -47], "stripped_dark_oak_log[axis=x]"); wall([-7, 59, -47], [3, 59, -47], "dark_oak_slab");
  put(-7, 52, -48, "spruce_stairs[facing=east]"); put(3, 52, -48, "spruce_stairs[facing=west]");
  // The evening sky on a folding screen: the sun is gone, the moon is up, petals in the wind.
  const sky = [["gru", PINK], ["gra", BLUE]], hills = ["bts", BLACK];
  [[...sky, hills], [...sky, ["mc", YELLOW], hills], [...sky, ["bt", BLACK], ["bts", BLACK]], [...sky, hills], [...sky, ["flo", PINK], hills]].forEach((picture, i) => map.banner([-2 + (i - 2) * 1.4, 54.95, -49], 0, PURPLE, picture, { off: -0.4, size: 1.68 }));
  wall([-6, 56, -49], [2, 56, -49], "dark_oak_slab[type=bottom]");
  for (let x = STAGE.curtain.from[0]; x <= STAGE.curtain.to[0]; x += 1) put(x, 57, -47, `cloth_banner_valance_${STAGE.curtain.colours[(x - STAGE.curtain.from[0]) % 3]}`);
  for (const x of [STAGE.curtain.from[0], STAGE.curtain.to[0]]) for (let y = 53; y <= 56; y += 1) put(x, y, -47, `cloth_banner_curtain_black${y === 53 ? "_hem" : ""}`);
  put(-2, 53, -48, "cushion_plum"); put(-3, 53, -48, "cup_tea"); put(-5, 53, -49, "andon"); put(1, 53, -49, "andon"); put(-4, 53, -49, "bonsai"); put(0, 53, -49, "cup_vase");
  put(...STAGE.drum, "taiko[facing=south]");
}

// ---- Mats with cushions on both sides of the way ----
function seats(map, put) {
  for (const [x, z, what] of [[-6, -45, "cushion_indigo"], [-5, -45, "cushion_teal"], [-4, -44, "cushion_ochre"], [-6, -43, "cushion_rust"], [-5, -43, "cushion_plum"], [0, -45, "cushion_rust"], [1, -45, "cushion_ochre"], [2, -44, "cushion_indigo"], [0, -43, "cushion_moss"], [1, -43, "cushion_plum"]]) put(x, 52, z, `${what}_mat`);
  put(-6, 52, -44, "chabudai_tea_mat"); put(-5, 52, -44, "chabudai_cups_mat"); put(1, 52, -44, "cup_popcorn"); put(3, 52, -43, "cup_manga");
}

// ---- Under the gallery: manga to the ceiling, a heated table ----
function library(map, put, wall) {
  wall([-11, 52, -49], [-11, 54, -43], (x, y, z) => `manga_${"abcd"[(((y * 3 + z * 5) % 4) + 4) % 4]}[facing=east]`);
  wall([-10, 52, -49], [-9, 54, -49], (x, y) => `manga_${"abcd"[(((y * 2 + x * 3) % 4) + 4) % 4]}[facing=south]`);
  put(-10, 52, -46, "kotatsu_fruit[facing=south]"); put(-9, 52, -46, "kotatsu_snacks[facing=west]"); put(-9, 52, -45, "kotatsu_tea[facing=north]"); put(-10, 52, -45, "kotatsu_bare[facing=east]");
  put(-10, 52, -47, "cushion_teal"); put(-8, 52, -46, "cushion_ochre"); put(-9, 52, -44, "cushion_indigo"); put(-10, 52, -44, "cup_manga");
  // What is sold: sweets, popcorn, tea.
  for (const z of [-41, -40]) put(-7, 52, z, "counter_lattice[facing=east]");
  put(-7, 53, -40, "cup_popcorn"); put(-7, 53, -41, "cup_tea[facing=east]");
  wall([-11, 52, -41], [-11, 52, -40], "tansu_drawers[facing=east]"); put(-11, 53, -41, "smoker[facing=east,lit=true]"); put(-11, 53, -40, "cup_bottles[facing=east]"); put(-10, 52, -40, "barrel[facing=up]"); put(-10, 53, -40, "cup_popcorn");
  // Across from it: faces, and a box for coins.
  put(2, 52, -40, "coin_box[facing=west]"); put(3, 52, -40, "tansu_drawers[facing=west]"); put(3, 53, -40, "daruma[facing=west]");
  [["fox", -46, 55], ["demon", -47, 54], ["old", -48, 55], ["fox", -49, 54]].forEach(([face, z, y]) => put(5, y, z, `mask_${face}[facing=west]`));
  put(5, 52, -49, "tansu_doors[facing=west]"); put(5, 53, -49, "bonsai[facing=west]"); put(5, 52, -48, "tansu_drawers[facing=west]"); put(5, 53, -48, "andon");
}

// ---- On the gallery ----
function upstairs(map, put, wall) {
  for (let z = -48; z <= -43; z += 1) if (z !== -46) put(-11, 56, z, `manga_${"abcd"[-z % 4]}[facing=east]`);
  put(-10, 56, -45, "chabudai_tea_mat[facing=east]"); put(-10, 56, -46, "chabudai_cups_mat[facing=east]"); put(-9, 56, -45, "cushion_rust_mat"); put(-9, 56, -47, "cushion_indigo_mat"); put(-10, 56, -48, "cup_manga"); put(-9, 56, -43, "cushion_moss_mat");
  tatami(map, [-11, 56, -49], [-9, 56, -42], [-11, -49]);
  // Places in the bay, with the square below the windows.
  put(-4, 56, -37, "chabudai_tea_mat"); put(-3, 56, -37, "chabudai_cups_mat"); put(-5, 56, -37, "cushion_ochre_mat"); put(-2, 56, -37, "cushion_teal_mat"); put(1, 56, -37, "bonsai_mat[facing=north]"); put(-5, 56, -38, "andon_mat"); put(0, 56, -38, "cushion_plum_mat"); put(1, 56, -38, "cup_manga");
  tatami(map, [-5, 56, -38], [1, 56, -37], [-5, -38]);
  for (const [x, what] of [[-6, "cushion_rust"], [-3, "cushion_plum"], [-2, "cushion_moss"], [2, "cushion_ochre"]]) put(x, 56, -40, what);
  put(-11, 56, -40, "tansu_doors[facing=east]"); put(-11, 57, -40, "cup_vase");
}

// ---- Beams, a lattice of bamboo below the roof, lanterns at many heights ----
function light(map, put) {
  for (const x of [-8, -2, 4]) map.fill([x, 60, -49], [x, 60, -40], "stripped_dark_oak_log[axis=z]");
  for (const z of [-48, -45, -42]) map.fill([X[0], 61, z], [X[1], 61, z], (x, y) => (map.name(x, y, z) ? undefined : "bamboo_block[axis=x]"));
  for (const [x, y, z, kind] of [[-5, 57, -44, "white_low"], [1, 57, -44, "white_low"], [-2, 56, -44, "red_low"], [4, 58, -47, "white_low"]]) {
    put(x, y, z, `chochin_${kind}`);
    for (let h = y + 2; h < 61 && !map.name(x, h, z); h += 1) put(x, h, z, "iron_chain");
  }
  for (const x of [-6, -4, -2, 0, 2]) put(x, 57, -46, "chochin_red"); // below the beam of the stage
  for (const x of [-7, -3, -1, 3]) put(x, 54, -42, "chochin_red"); // before the gallery
  for (const [x, y, z] of [[-9, 54, -46], [-9, 54, -41], [2, 54, -40], [-10, 59, -44], [-2, 59, -37], [-2, 54, -38]]) put(x, y, z, "chochin_white");
}
