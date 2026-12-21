// The room on top of the tower, where the contacts are: a coffered ceiling instead of the dark inside of the roof, a wall with a
// board for every way to write (src/features/study.js opens them), a hearth, a desk, a window to the east with a telescope.
import { old } from "../north.mjs";
import { tatami } from "./01-furniture-wa.mjs";

const { TOWER } = old;
const W = -6, E = 12, N = 27, S = 37, F = 81; // the inside of the room, its first layer above the floor

// ---- The boards: a frame, a field of colour and a picture made of little blocks, two blocks wide and two high ----
const PICTURES = {
  telegram: ["light_blue_concrete", { w: "white_concrete", g: "light_gray_concrete" }, ["..............ww", "...........wwwww", "........wwwwwww.", ".....wwwwwgwwww.", "..wwwwwwggwwwww.", "wwwwwwgggwwwww..", "...wwgggwwwwww..", "....wggwwwwww...", "....wgw.wwwww...", "....ww...www....", "....w......w...."]],
  email: ["red_concrete", { w: "white_concrete", r: "light_gray_concrete" }, ["wwwwwwwwwwwwwwww", "wrwwwwwwwwwwwwrw", "wwrwwwwwwwwwwrww", "wwwrwwwwwwwwrwww", "wwwwrrwwwwrrwwww", "wwwwwwrrrrwwwwww", "wwwwwwwwwwwwwwww", "wwwwwwwwwwwwwwww", "wwwwwwwwwwwwwwww", "wwwwwwwwwwwwwwww"]],
  github: ["black_concrete", { w: "white_concrete" }, ["..w..........w..", "..ww........ww..", "..wwwwwwwwwwww..", ".wwwwwwwwwwwwww.", ".wwww.wwww.wwww.", ".wwww.wwww.wwww.", ".wwwwwwwwwwwwww.", "..wwwwwwwwwwww..", "w...wwwwwwww....", ".w....wwww......", "..wwwwwwww......"]],
  resume: ["green_terracotta", { w: "white_concrete", k: "gray_concrete", r: "orange_concrete" }, ["...wwwwwwwwww...", "...wrrrwwwwww...", "...wrrrwkkkkw...", "...wrrrwwwwww...", "...wwwwwkkkkw...", "...wwwwwwwwww...", "...wkkkkkkkkw...", "...wwwwwwwwww...", "...wkkkkkkkkw...", "...wwwwwwwwww...", "...wkkkkkwwww...", "...wwwwwwwwww..."]]
};
function models(map) {
  const box = (from, to, texture) => ({ from, to, faces: Object.fromEntries(["up", "down", "north", "south", "west", "east"].map((side) => [side, { texture: `#${texture}` }])) });
  for (const [name, [field, ink, rows]] of Object.entries(PICTURES)) {
    const p = 1.2, left = 16 - rows[0].length * p / 2, elements = [box([0.4, 0.4, 0], [31.6, 31.6, 1], "dark_oak_planks"), box([2, 2, 0.8], [30, 11.4, 1.3], "stripped_dark_oak_log"), box([2, 12.6, 0.8], [30, 30, 1.4], field)];
    rows.forEach((row, j) => { for (let i = 0; i < row.length;) { let n = 1; while (row[i + n] === row[i]) n += 1; if (ink[row[i]]) elements.push(box([left + i * p, 28.4 - (j + 1) * p, 1.4], [left + (i + n) * p, 28.4 - j * p, 1.9], ink[row[i]])); i += n; } });
    map.define(`wa_post_${name}`, { textures: Object.fromEntries(["dark_oak_planks", "stripped_dark_oak_log", field, ...Object.values(ink)].map((t) => [t, `block/${t}`])), elements });
  }
}

export default function study(map) {
  models(map);
  // The daruma with one eye painted, as it is after a wish (src/features/study.js puts it there).
  const daruma = map.model("daruma");
  map.define("daruma_wish", { ...daruma, elements: [...daruma.elements, { from: [9.2, 5.2, 12.35], to: [10.6, 6.6, 12.85], faces: Object.fromEntries(["up", "down", "north", "south", "west", "east"].map((side) => [side, { texture: "#ink" }])) }] });
  map.need("daruma_wish[facing=north]");
  ceiling(map);
  walls(map);
  things(map);
}

// Beams in squares, woven bamboo between them, paper lanterns where they cross.
function ceiling(map) {
  map.fill([W, 84, N], [E, 94, S], (x, y, z) => (/chain|lantern/.test(map.name(x, y, z) ?? "") ? null : undefined));
  map.fill([W, 84, N], [E, 84, S], null);
  for (let x = W; x <= E; x += 1) for (let z = N; z <= S; z += 1) {
    const along = [N, 30, 34, S].includes(z), across = (x - W) % 3 === 0;
    map.set(x, 86, z, "bamboo_mosaic");
    map.set(x, 85, z, along ? "stripped_dark_oak_log[axis=x]" : across ? "stripped_dark_oak_log[axis=z]" : null);
  }
  for (const x of [-3, 3, 9]) for (const z of [30, 34]) map.set(x, 84, z, "wa_chochin_paper");
  for (const [x, z] of [[-4, 32], [0, 29], [0, 35], [4, 28], [4, 36], [8, 29], [8, 35], [10, 32]]) map.set(x, 83, z, "light[level=14]");
  map.fill([1, 84, 26], [5, 84, 26], "dark_oak_planks"); // over the door to the balcony
}

// Panels below, paper windows between posts above them.
function walls(map) {
  const wall = (x, z, facing, post, bare = false) => { for (const [h, what] of [[0, "wa_panel"], [1, post ? "wa_post" : "wa_shoji_lit"], [2, post ? "wa_post" : "wa_shoji_lit"]]) if (!bare && !map.name(x, F + h, z)) map.set(x, F + h, z, `${what}[facing=${facing}]`); };
  for (const z of [27, 37]) { map.set(13, F, z, "acacia_planks"); map.set(13, F + 1, z, "acacia_planks"); }
  // East: the window, with a round top, over the garden.
  for (let z = 30; z <= 34; z += 1) for (let h = 1; h <= 3; h += 1) if (h < 3 || (z > 30 && z < 34)) map.set(13, F + h, z, "glass");
  for (let z = N + 1; z < S; z += 1) {
    if (z < 31 || z > 33) wall(W, z, "east", z === 30 || z === 34);
    if (z < 30) wall(E, z, "west", z === 29);
  }
  for (let x = W; x <= E; x += 1) if (x < 2 || x > 6) wall(x, N, "south", [W, -2, 1, 7, E].includes(x));
  for (const x of [2, 6]) map.fill([x, F, N], [x, F + 2, N], (a, b, c) => map.name(a, b, c) ?? "wa_post[facing=south]");
  // South: letters below, the boards over them.
  const { y, z, boards } = TOWER.wall;
  for (let x = -2; x <= 10; x += 1) map.set(x, F, z, "wa_tansu[facing=north]");
  for (const { id, x } of boards) map.set(x + 1, y, z, `wa_post_${id}[facing=north]`);
  map.fill([1, y + 2, z + 1], [5, y + 2, z + 1], (a, b, c) => map.name(a, b, c) ?? "stone_bricks"); // the word over the boards (src/features/study.js) hangs on it
  for (const x of [1, 7]) map.fill([x, y, z], [x, y + 1, z], "wa_post[facing=north]");
  map.fill([4, y, z], [4, y + 1, z], "wa_shelf_letters[facing=north]");
  map.fill([-5, F, z], [-3, F + 2, z], "bookshelf"); map.set(-4, F + 1, z, "chiseled_bookshelf[facing=north]"); map.set(-2, y, z, "wa_shelf_books[facing=north]"); map.set(-2, y + 1, z, "wa_post[facing=north]"); map.fill([W, F, z], [W, F + 2, z], "wa_post[facing=north]");
  map.set(11, F, z, "wa_tansu[facing=north]"); map.set(10, y, z, "wa_bonsai[facing=north]"); map.set(10, y + 1, z, "wa_shelf_books[facing=north]"); map.set(11, y + 1, z, "wa_shelf_books[facing=north]"); map.set(...TOWER.daruma, "daruma[facing=north]");
  map.fill([E, F, z], [E, F + 2, z], "wa_post[facing=north]");
}

function things(map) {
  const [lx, ly, lz] = TOWER.lectern, [tx, ty, tz] = TOWER.telescope;
  map.set(lx, ly, lz, "lectern[facing=north,has_book=true]");
  // The desk under the window, the telescope at the other end of it.
  for (const z of [35, 36]) map.set(E, F, z, "dark_oak_slab[type=top]");
  map.set(E, F + 1, 35, "screen_code[facing=west]"); map.set(E, F + 1, 36, "screen_table[facing=west]"); map.set(E, F + 2, 35, "wa_shelf_books[facing=west]"); map.set(E, F + 2, 36, "wa_shelf_books[facing=west]"); map.set(11, F, 35, "dark_oak_stairs[facing=west]"); map.set(11, F, 36, "wa_stool"); map.set(11, F + 1, 36, "cup_wa_tea_low[facing=west]");
  map.set(tx, ty - 1, tz, "stone_brick_wall"); map.set(tx, ty, tz, "lightning_rod[facing=east]"); map.set(tx - 1, ty, tz, "lightning_rod[facing=east]");
  map.set(E, F, 30, "globe");
  // The hearth, sunk into the floor, a kettle over it.
  map.set(9, 80, 32, "campfire[lit=true,facing=east]"); map.set(9, 79, 32, "deepslate_bricks");
  for (const [x, z] of [[8, 31], [9, 31], [10, 31], [8, 32], [10, 32], [8, 33], [9, 33], [10, 33]]) map.set(x, 80, z, "polished_deepslate");
  map.set(9, F + 1, 32, "wa_kettle"); map.fill([9, F + 2, 32], [9, 84, 32], "iron_chain");
  map.set(8, F, 30, "cushion_wa_indigo"); map.set(10, F, 30, "cushion_wa_red"); map.set(10, F, 34, "cushion_wa_green");
  tatami(map, F, [7, 29], [11, 34], (x, z) => x > 7 && x < 11 && z > 30 && z < 34);
  // West: whoever comes off the parkour walks in between; tea for them.
  map.set(-3, F, 35, "wa_table"); map.set(-3, F + 1, 35, "cup_wa_set_low"); map.set(-2, F, 35, "cushion_wa_red"); map.set(-3, F, 34, "cushion_wa_indigo");
  tatami(map, F, [-5, 34], [-1, 36], (x, z) => x === -5 && z === 35);
  // The corner of the wings.
  const [ex, ey] = TOWER.elytra;
  map.set(ex, ey + 1, N, "scroll_wa_pine_banner[facing=south]"); map.set(-4, F, N, "wa_tansu[facing=south]"); map.set(-4, F + 1, N, "wa_vase_pine[facing=south]"); map.set(-5, F, N, "wa_tansu[facing=south]"); map.set(-5, F + 1, N, "cup_wa_mikan[facing=south]"); map.set(-3, F, 28, "cup_wa_geta[facing=south]");
  for (const [x, z] of [[-5, 29], [7, 28], [11, 28]]) if (!map.name(x, F, z) || /carpet/.test(map.name(x, F, z))) map.set(x, F, z, "wa_andon");
}
