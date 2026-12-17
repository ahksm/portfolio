// Anilay: people who watch and read anime together. A small theatre in the house as it was found: a stage with a curtain at its far
// end, mats to sit on, a gallery around two sides at the height of the windows, and under it shelves of manga and a warm table.
// Built after 82-north.mjs has moved the house, so everything here is where it is in the game.
import { STAGE } from "../../src/places.js";
import { tatami } from "./01-wa.mjs";
import { chance } from "../map-lib.mjs";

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
  const z = -33;
  // High enough that the door is seen below the tie beam and the name above the roof of the gate.
  for (const x of [-4, 0]) { put(x, 50, z, "torii_foot"); for (const y of [51, 52, 54]) put(x, y, z, "torii_post"); put(x, 53, z, "torii_tie_post"); }
  for (const x of [-3, -2, -1]) put(x, 53, z, "torii_tie");
  put(-5, 53, z, "torii_tie_left"); put(1, 53, z, "torii_tie_right");
  wall([-5, 55, z], [1, 55, z], "torii_top"); put(-6, 55, z, "torii_top_left"); put(2, 55, z, "torii_top_right");
  wall([-4, 49, -33], [0, 49, -30], (x, y, c) => (/grass|dirt|snow|mud/.test(map.name(x, y, c) ?? "") ? (chance(x, y, c, 171) < 0.7 ? "polished_andesite" : "stone_bricks") : undefined));
  for (let x = -4; x <= 0; x += 1) for (let c = -33; c <= -30; c += 1) map.sweep(x, c);
  // Raw ground showed beside the new steps: a dry stone wall in two terraces.
  wall([2, 50, -36], [8, 51, -33], (x, y, c) => (/^(grass_block|dirt|cyan_terracotta)$/.test(map.name(x, y, c) ?? "") ? ["andesite", "stone_bricks", "mossy_stone_bricks", "cracked_stone_bricks"][Math.floor(chance(x, y, c, 172) * 4)] : undefined));
  // Steps up to the door, a stone on each side with a fox on it.
  for (let x = -4; x <= 0; x += 1) { put(x, 50, -34, "polished_andesite_stairs[facing=north]"); put(x, 50, -35, "polished_andesite"); put(x, 51, -35, "polished_andesite_stairs[facing=north]"); }
  put(1, 50, -35, "cracked_stone_bricks"); put(1, 51, -35, "polished_andesite"); put(1, 50, -34, "polished_andesite"); put(1, 51, -34, "polished_andesite");
  put(-5, 52, -34, "fox_statue[facing=south]"); put(1, 52, -34, "fox_statue[facing=south]");
  // The door, its little roof, a curtain with the sign of the fox.
  wall([-3, 52, -36], [-1, 53, -36], null);
  for (let x = -5; x <= 1; x += 1) put(x, 55, -35, "dark_oak_stairs[facing=north]");
  for (const x of [-3, -2, -1]) put(x, 54, -35, `cloth_banner_noren_cream${x === -2 ? "_mark" : ""}`);
  for (const x of [-5, -4, 0, 1]) put(x, 54, -35, x === -5 || x === 1 ? "spruce_fence" : "chochin_red");
  ["left", "mid", "right"].forEach((part, i) => { put(-3 + i, 59, -35, `kanban_top_${part}`); put(-3 + i, 58, -35, `kanban_low_${part}`); }); // the eaves are its roof
  // Flags on poles beside it, as before every theatre.
  for (const [x, zz, y0, cloth, marks] of [[4, -36, 52, PURPLE, [["mr", WHITE], ["bs", PINK], ["ts", PINK]]], [7, -36, 52, RED, [["bs", WHITE], ["mc", WHITE], ["ts", BLACK]]]]) {
    wall([x, y0, zz], [x, 56, zz], "spruce_fence");
    map.banner([x + 0.82, 55.8, zz], 0, cloth, marks, { off: 0.1, size: 1.6 });
  }
}

// ---- The porch: stone floor, shoes off ----
function porch(map, put, wall) {
  wall([-4, 52, -39], [0, 54, -39], null); wall([-4, 51, -39], [0, 51, -39], "stripped_dark_oak_log[axis=x]"); // the way into the hall; there was no floor below the wall
  put(1, 52, -38, "shoe_shelf[facing=west]"); put(1, 53, -38, "shoe_shelf[facing=west]"); put(1, 54, -38, "daruma[facing=west]"); put(1, 52, -37, "cup_umbrellas");
  put(-5, 52, -38, "tansu_drawers[facing=east]"); put(-5, 53, -38, "cup_vase"); put(-5, 52, -37, "shoe_shelf[facing=east]"); put(-5, 53, -37, "bonsai[facing=east]");
  put(-4, 54, -39, "ranma[facing=north]"); put(0, 54, -39, "ranma[facing=north]");
}

// ---- The gallery at the height of the windows, stairs of chests up to it ----
function gallery(map, put, wall) {
  wall([X[0], 55, -41], [X[1], 55, -40], "spruce_slab[type=top]"); wall([X[0], 55, Z[0]], [-8, 55, -42], "spruce_slab[type=top]");
  wall([-8, 55, Z[0]], [-8, 55, -42], "stripped_dark_oak_log[axis=z]"); wall([-8, 55, -41], [3, 55, -41], "stripped_dark_oak_log[axis=x]");
  for (const [x, z] of [[-8, -41], [-8, -49], [-5, -41], [1, -41]]) wall([x, 52, z], [x, 54, z], "stripped_dark_oak_log");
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
  wall([-6, 59, -40], [2, 59, -40], "stripped_dark_oak_log[axis=x]");
  put(-7, 58, -40, "cloth_banner_scroll_branch[facing=north]"); put(3, 58, -40, "cloth_banner_scroll_mountain[facing=north]");
}

// ---- The stage ----
function stage(map, put, wall) {
  wall([-6, 52, -49], [2, 52, -47], (x, y, z) => (z === -47 ? "stage_edge" : "birch_planks"));
  for (const x of [-6, 2]) wall([x, 53, -47], [x, 57, -47], "stripped_dark_oak_log");
  wall([-7, 58, -47], [3, 58, -47], "stripped_dark_oak_log[axis=x]"); wall([-7, 59, -47], [3, 59, -47], "dark_oak_slab");
  put(-7, 52, -48, "spruce_stairs[facing=east]"); put(3, 52, -48, "spruce_stairs[facing=west]");
  // The evening sky on a folding screen: the sun is gone, the moon is up, petals in the wind.
  const sky = [["gru", PINK], ["gra", BLUE]], hills = ["bts", BLACK];
  [[...sky, hills], [...sky, ["mc", YELLOW], hills], [...sky, ["bt", BLACK], ["bts", BLACK]], [...sky, hills], [...sky, ["tts", PINK], hills]].forEach((picture, i) => map.banner([-2 + (i - 2) * 1.4, 54.95, -49], 0, PURPLE, picture, { off: -0.4, size: 1.68 }));
  wall([-6, 56, -49], [2, 56, -49], "dark_oak_slab[type=bottom]");
  for (let x = STAGE.curtain.from[0]; x <= STAGE.curtain.to[0]; x += 1) put(x, 57, -47, `cloth_banner_valance_${STAGE.curtain.colours[(x - STAGE.curtain.from[0]) % 3]}`);
  const { from: [x0, y0, front], to: [x1, y1], colours } = STAGE.curtain;
  for (const x of [x0, x1]) for (let y = y0; y <= y1; y += 1) put(x, y, front, `cloth_banner_curtain_open${y === y0 ? "_hem" : ""}`);
  wall([-6, 57, -49], [2, 59, -49], (x, y, c) => (/slab|log/.test(map.name(x, y, c) ?? "") ? undefined : `cloth_banner_curtain_${y === 57 ? "black_hem" : "black"}`)); // it is evening behind the screen
  for (const colour of colours) map.need(`cloth_banner_curtain_${colour}`, `cloth_banner_curtain_${colour}_hem`);
  for (const [at, state] of Object.entries(STAGE.scenes[0])) put(...at.split(",").map(Number), state);
  for (const scene of STAGE.scenes) map.need(...Object.values(scene));
  for (const x of [-4, -2, 0]) put(x, 58, -48, "redstone_lamp[lit=true]"); // behind the beam; the lever is on the wall by the stairs
  put(...STAGE.drum, "taiko_mat[facing=south]");
}

// ---- Mats with cushions on both sides of the way ----
function seats(map, put) {
  for (const [x, z, what] of [[-6, -45, "cushion_indigo"], [-5, -45, "cushion_teal"], [-4, -44, "cushion_ochre"], [-6, -43, "cushion_rust"], [-5, -43, "cushion_plum"], [0, -45, "cushion_rust"], [1, -45, "cushion_ochre"], [2, -44, "cushion_indigo"], [0, -43, "cushion_moss"], [1, -43, "cushion_plum"]]) put(x, 52, z, `${what}_mat`);
  put(-6, 52, -44, "chabudai_tea_mat"); put(-5, 52, -44, "chabudai_cups_mat"); put(1, 52, -44, "cup_popcorn_mat"); put(3, 52, -43, "cup_manga_mat");
}

// ---- Under the gallery: manga to the ceiling, a heated table ----
function library(map, put, wall) {
  wall([-11, 52, -49], [-11, 54, -43], (x, y, z) => `manga_${"abcd"[(((y * 3 + z * 5) % 4) + 4) % 4]}[facing=east]`);
  wall([-10, 52, -49], [-9, 54, -49], (x, y) => `manga_${"abcd"[(((y * 2 + x * 3) % 4) + 4) % 4]}[facing=south]`);
  put(-10, 52, -46, "kotatsu_fruit[facing=south]"); put(-9, 52, -46, "kotatsu_snacks[facing=west]"); put(-9, 52, -45, "kotatsu_tea[facing=north]"); put(-10, 52, -45, "kotatsu_bare[facing=east]");
  put(-10, 52, -47, "cushion_teal_mat"); put(-8, 52, -46, "cushion_ochre_mat"); put(-9, 52, -44, "cushion_indigo_mat"); put(-10, 52, -44, "cup_manga_mat");
  tatami(map, [-10, 52, -48], [-8, 52, -43], [-10, -48]);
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
  put(-10, 56, -45, "chabudai_tea_mat[facing=east]"); put(-10, 56, -46, "chabudai_cups_mat[facing=east]"); put(-9, 56, -45, "cushion_rust_mat"); put(-9, 56, -47, "cushion_indigo_mat"); put(-10, 56, -48, "cup_manga_mat"); put(-9, 56, -43, "cushion_moss_mat");
  tatami(map, [-11, 56, -49], [-9, 56, -42], [-11, -49]);
  // Places in the bay, with the square below the windows.
  put(-4, 56, -37, "chabudai_tea_mat"); put(-3, 56, -37, "chabudai_cups_mat"); put(-5, 56, -37, "cushion_ochre_mat"); put(-2, 56, -37, "cushion_teal_mat"); put(1, 56, -37, "bonsai_mat[facing=north]"); put(-5, 56, -38, "andon_mat"); put(0, 56, -38, "cushion_plum_mat"); put(1, 56, -38, "cup_manga_mat");
  tatami(map, [-5, 56, -38], [1, 56, -37], [-5, -38]);
  for (const [x, what] of [[-6, "cushion_rust"], [-3, "cushion_plum"], [-2, "cushion_moss"], [2, "cushion_ochre"]]) put(x, 56, -40, what);
  put(-11, 56, -40, "tansu_doors[facing=east]"); put(-11, 57, -40, "cup_vase");
}

// ---- Beams, a lattice of bamboo below the roof, lanterns at many heights ----
function light(map, put) {
  for (const x of [-8, -2, 4]) map.fill([x, 60, -49], [x, 60, -40], "stripped_dark_oak_log[axis=z]");
  for (const z of [-48, -45, -42]) map.fill([X[0], 61, z], [X[1], 61, z], (x, y) => (map.name(x, y, z) ? undefined : "stripped_bamboo_block[axis=x]"));
  // On chains from the beams and the bamboo.
  for (const [x, y, z, kind] of [[-5, 57, -45, "white"], [1, 57, -45, "white"], [-2, 56, -44, "red"], [4, 58, -47, "white"], [-10, 59, -45, "white"]]) {
    put(x, y, z, `chochin_${kind}`);
    for (let h = y + 1; h < 62 && !map.name(x, h, z); h += 1) put(x, h, z, "iron_chain");
  }
  for (const x of [-6, 2]) put(x, 57, -46, "chochin_red"); // at the posts of the stage, the valance stays free
  for (const x of [-7, -4, 0, 3]) put(x, 54, -42, "chochin_red"); // before the gallery
  for (const [x, y, z] of [[-9, 54, -46], [-9, 54, -41], [2, 54, -40], [-2, 59, -37]]) put(x, y, z, "chochin_white");
}
