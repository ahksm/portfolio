// Sorevis: visits to barbers and salons. An old barber's shop (tokoya) in the house as it was found: its shelves carry the mirrors,
// and the day's visits hang by the door, a wooden plaque for each, those that are over turned to the wall.
import { paper, tatami } from "./01-wa.mjs";

export default function sorevis(map) {
  const put = (x, y, z, state) => map.set(x, y, z, state);
  front(map, put);

  // ---- The long room: places to sit before mirrors, on both sides of the way ----
  const mirror = (x, z, n, open) => { // z: the first place to the left of who looks into it
    const step = open === "east" ? -1 : 1;
    for (let i = 0; i < n; i += 1) put(x, 51, z + step * i, `mirror_${i === 0 ? "left" : i === n - 1 ? "right" : "mid"}[facing=${open}]`);
  };
  // West: three places. The middle of every shelf stays free, so that one can see oneself.
  mirror(-33, -9, 3, "east"); mirror(-33, -5, 3, "east"); mirror(-33, -2, 2, "east");
  for (const [z, state] of [[-11, "cup_bottles"], [-9, "cup_combs"], [-7, "cup_towels"], [-5, "white_candle[candles=3,lit=true]"], [-3, "cup_combs"], [-2, "potted_bamboo"]]) put(-32, 51, z, /cup_/.test(state) ? `${state}[facing=east]` : state);
  for (const z of [-10, -6, -2]) put(-31, 50, z, "barber_chair[facing=west]");
  // East: two places, and the corner where hair is washed.
  mirror(-25, -11, 3, "west"); mirror(-25, -7, 3, "west");
  for (const [z, state] of [[-11, "cup_towels"], [-9, "cup_vase"], [-7, "cup_combs"], [-5, "cup_bottles"]]) put(-26, 51, z, `${state}[facing=west]`);
  for (const z of [-10, -6]) put(-27, 50, z, "barber_chair[facing=east]");
  put(-26, 51, -3, "cup_basin[facing=west]"); put(-26, 51, -1, "cup_basin[facing=west]"); put(-25, 51, -2, "towel_rail[facing=west]"); put(-26, 51, -2, "cup_bottles[facing=west]"); put(-27, 50, -2, "stool");
  put(-27, 50, -1, "decorated_pot[facing=west]");
  put(-32, 51, 0, "cup_bottles[facing=east]"); put(-32, 51, 1, "cup_towels[facing=east]"); put(-33, 51, 0, "towel_rail[facing=east]");
  // Lamps of paper between the places, under the upper shelf, and paper walls from the floor to it.
  for (const z of [-8, -4]) { put(-32, 51, z, "andon"); put(-26, 51, z, "andon"); }
  for (const [x, z] of [[-31, -8], [-31, -4], [-27, -8], [-27, -4]]) { put(x, 50, z, "shoji_screen_foot[facing=south]"); put(x, 51, z, "shoji_screen[facing=south]"); }
  // What the scissors left behind.
  for (const [x, z, n, side] of [[-30, -10, 2, "north"], [-30, -6, 3, "east"], [-28, -6, 1, "south"], [-30, -2, 2, "west"]]) put(x, 50, z, `leaf_litter[segment_amount=${n},facing=${side}]`);
  // The far wall: towels and bottles in stock, small trees.
  put(-29, 50, -11, null); // the way to the present that stands behind the shelf
  for (const [x, state] of [[-32, "bonsai"], [-31, "cup_towels"], [-30, "cup_bottles"], [-28, "cup_bottles"], [-27, "cup_towels"], [-26, "bonsai"]]) put(x, 51, -11, `${state}[facing=south]`);
  put(-32, 51, -12, null); put(-32, 51, -12, "andon"); put(-26, 51, -12, "andon");
  // On the upper shelves.
  for (const [x, z, state] of [[-32, -9, "cup_towels[facing=east]"], [-32, -1, "potted_fern"], [-26, -6, "cup_towels[facing=west]"], [-26, -10, "potted_azalea_bush"], [-32, -5, "decorated_pot[facing=east]"]]) if (!map.name(x, 53, z)) put(x, 53, z, state);

  // ---- The hall: the plaques, and the counter before them ----
  for (const [z, ...kinds] of [[3, "a", "c"], [4, "b", "d"], [5, "c", "a"], [6, "d", "b"]]) {
    put(-33, 50, z, `tansu_${z % 2 ? "drawers" : "doors"}[facing=east]`);
    kinds.forEach((kind, i) => put(-33, 52 - i, z, `ema_${kind}[facing=east]`));
    put(-33, 53, z, "dark_oak_stairs[facing=west]"); put(-32, 53, z, "dark_oak_slab");
    if (z > 4) map.fill([-34, 50, z], [-34, 53, z], "spruce_planks"); // the wall steps back here, the board does not
  }
  put(-34, 55, 7, "chochin_white"); // over the stairs
  put(-32, 52, 3, "chochin_white"); put(-32, 52, 6, "chochin_white");
  for (const z of [4, 5]) put(-31, 50, z, "counter_lattice[facing=east]"); // two blocks stay free before the stairs
  put(-31, 51, 4, "cup_book[facing=west]"); put(-31, 51, 5, "cup_vase");
  for (const x of [-33, -32, -31]) put(x, 53, 7, `cloth_banner_noren_indigo${x === -32 ? "_mark" : ""}[facing=north]`); // it goes on up there

  // ---- The waiting corner: mats, tea, a scroll with a mountain ----
  map.fill([-29, 50, 7], [-25, 50, 7], "dark_oak_slab[type=top]"); // the shelf of the long room goes on here
  for (const [x, state] of [[-29, "bonsai[facing=north]"], [-28, "cup_manga[facing=north]"], [-26, "cup_vase"], [-25, "andon"]]) put(x, 51, 7, state);
  for (const x of [-30, -24]) map.fill([x, 50, 7], [x, 53, 7], "stripped_dark_oak_log");
  map.fill([-30, 54, 7], [-24, 54, 7], "stripped_dark_oak_log[axis=x]");
  paper(map, [-29, 52, 7], [-28, 53, 7], "north"); paper(map, [-26, 52, 7], [-25, 53, 7], "north");
  for (const x of [-29, -28, -26, -25]) put(x, 52, 7, "shoji_wall[facing=north]");
  put(-27, 53, 7, "cloth_banner_scroll_mountain[facing=north]");
  put(-27, 50, 6, "chabudai_tea_mat[facing=north]"); put(-28, 50, 6, "chabudai_cups_mat[facing=north]");
  put(-29, 50, 6, "cushion_indigo_mat"); put(-26, 50, 6, "cushion_rust_mat"); put(-28, 50, 5, "cushion_plum_mat"); put(-25, 50, 5, "cushion_ochre_mat");
  tatami(map, [-29, 50, 5], [-24, 50, 6], [-29, 5]);
  upstairs(map, put);
}

// ---- Upstairs, where the barber lives: towels are washed and dried at the stairs, then the room with the heated table and the
// kitchen along its wall, and behind the paper walls a desk at the window and the bed. The furnaces, benches and chests that
// filled the long room in heaps are put to use or gone; the walls, windows and lamps are as they were. ----
function upstairs(map, put) {
  const F = 57, HEAPS = /^(crafting_table|ender_chest|jukebox|furnace)$/;
  map.fill([-34, F, -13], [-24, F + 2, 9], (x, y, z) => (HEAPS.test(map.name(x, y, z) ?? "") ? null : undefined));
  const pillow = (from, to, texture) => ({ from, to, faces: Object.fromEntries(["down", "up", "north", "south", "west", "east"].map((side) => [side, { texture: `#${texture}` }])) });
  const bed = { white: "block/white_wool", quilt: "block/blue_wool", rim: "block/light_blue_wool" };
  map.define("futon_head", { textures: bed, elements: [pillow([1, 0, 1], [15, 2.6, 16], "white"), pillow([3.5, 2.6, 2.5], [12.5, 5, 7.5], "white"), pillow([0.4, 2.6, 10], [15.6, 4.8, 12], "rim"), pillow([0.4, 2.6, 12], [15.6, 4.6, 16], "quilt")] });
  map.define("futon_foot", { textures: bed, elements: [pillow([1, 0, 0], [15, 2.6, 15], "white"), pillow([0.4, 0.6, 0], [15.6, 4.6, 15.4], "quilt")] });

  // Two walls of posts and paper, each with a way through its middle.
  for (const z of [-6, 2]) {
    for (const x of [-34, -31, -27, -24]) map.fill([x, F, z], [x, F + 1, z], "stripped_dark_oak_log");
    map.fill([-34, F + 2, z], [-24, F + 2, z], "stripped_dark_oak_log[axis=x]");
    for (const x of [-33, -32, -26, -25]) { put(x, F, z, "shoji_screen_foot[facing=south]"); put(x, F + 1, z, "shoji_screen[facing=south]"); }
    for (const x of [-30, -29, -28]) put(x, F + 3, z, "ranma[facing=south]");
  }

  // At the stairs: cauldron, tubs, towels on their rails, what is dry lies in the cupboards.
  for (const z of [3, 4, 5, 6]) { put(-34, F, z, `tansu_${z % 2 ? "doors" : "drawers"}[facing=east]`); put(-34, F + 1, z, z === 5 ? "bonsai[facing=east]" : "cup_towels[facing=east]"); }
  put(-34, F, 7, "barrel[facing=up]"); put(-34, F, 8, "cup_umbrellas");
  put(-24, F, 3, "water_cauldron[level=3]"); put(-24, F, 4, "barrel[facing=up]"); put(-24, F + 1, 4, "cup_basin[facing=west]"); put(-24, F, 5, "wa_stool");
  for (const z of [3, 5, 6]) put(-24, F + 1, z, "towel_rail[facing=west]");
  put(-24, F, 6, "shoe_shelf[facing=west]");

  // The room: a heated table in the middle, the alcove with scroll and pine, books.
  put(-30, F, -3, "kotatsu_fruit[facing=south]"); put(-29, F, -3, "kotatsu_snacks[facing=west]"); put(-29, F, -2, "kotatsu_tea[facing=north]"); put(-30, F, -2, "kotatsu_bare[facing=east]");
  put(-30, F, -4, "cushion_indigo_mat"); put(-28, F, -3, "cushion_rust_mat"); put(-29, F, -1, "cushion_plum_mat"); put(-31, F, -2, "cushion_ochre_mat");
  for (const z of [-5, -4, 0, 1]) for (const h of z < -3 ? [0, 1, 2] : [0, 1]) put(-34, F + h, z, h || z < -3 ? `manga_${"abcd"[((z + h) % 4 + 4) % 4]}[facing=east]` : "tansu_drawers[facing=east]");
  for (const z of [-3, -1]) map.fill([-34, F, z], [-34, F + 2, z], "stripped_dark_oak_log");
  put(-34, F + 2, -2, "stripped_dark_oak_log[axis=z]"); put(-34, F + 1, -2, "cloth_banner_scroll_mountain[facing=east]"); put(-34, F, -2, "bonsai[facing=east]");
  // The kitchen: one furnace is enough.
  for (const [z, low, top] of [[-5, "tansu_doors[facing=west]", "cup_bottles[facing=west]"], [-4, "smoker[facing=west,lit=true]", "wa_kettle"], [-3, "furnace[facing=west,lit=false]", null], [-2, "crafting_table", "cup_tea[facing=west]"], [-1, "barrel[facing=west]", "decorated_pot[facing=west]"], [0, "tansu_drawers[facing=west]", "cup_vase"]]) { put(-24, F, z, low); if (top) put(-24, F + 1, z, top); }
  put(-25, F, 1, "andon_mat"); put(-33, F, -5, "andon_mat");

  // Behind the paper: the desk under the window, shelves, two futons.
  put(-31, F, -12, "chabudai_paper_mat[facing=north]"); put(-30, F, -12, "chabudai_ink_mat[facing=north]"); put(-30, F, -11, "cushion_teal_mat"); put(-32, F, -12, "andon_mat");
  for (let z = -12; z <= -8; z += 1) for (const h of [0, 1]) put(-34, F + h, z, h ? `manga_${"abcd"[((z * 3) % 4 + 4) % 4]}[facing=east]` : `tansu_${z % 2 ? "drawers" : "doors"}[facing=east]`);
  put(-34, F + 2, -10, "daruma[facing=east]"); put(-34, F + 2, -8, "cup_vase");
  for (const x of [-27, -25]) { put(x, F, -12, "futon_head[facing=south]"); put(x, F, -11, "futon_foot[facing=south]"); }
  put(-26, F, -12, "andon_mat"); put(-24, F, -9, "tansu_doors[facing=west]"); put(-24, F, -8, "tansu_drawers[facing=west]"); put(-24, F + 1, -8, "bonsai[facing=west]"); put(-24, F + 1, -9, "cup_manga[facing=west]");
  put(-29, F + 1, -13, "cloth_banner_scroll_branch[facing=south]");

  tatami(map, [-34, F, -13], [-24, F, -7], [-34, -13]); tatami(map, [-33, F, -5], [-25, F, 1], [-33, -5]);
  map.fill([-34, F, 3], [-24, F, 9], (x, y, z) => (map.name(x, y, z) || !map.name(x, y - 1, z) || /slab/.test(map.name(x, y - 1, z)) ? undefined : "boards_carpet"));
}

// The street side: the name between the two windows, a curtain in the door, the pole.
function front(map, put) {
  const ROW = { 2: "right", 3: "mid", 4: "mid", 5: "mid", 6: "left" };
  for (const [z, part] of Object.entries(ROW)) { put(-18, 58, +z, `kanban_top_${part}[facing=east]`); put(-18, 57, +z, `kanban_low_${part}[facing=east]`); }
  for (let z = 1; z <= 7; z += 1) put(-18, 59, z, "dark_oak_stairs[facing=west]");
  put(-18, 56, 6, "spruce_fence"); // the other brackets are there since the house was built
  for (const z of [2, 6]) put(-18, 55, z, "chochin_white");
  for (let z = 2; z <= 6; z += 1) put(-20, 54, z, `cloth_banner_noren_indigo${z % 2 ? "" : "_mark"}[facing=east]`);
  put(-18, 50, 7, "barber_pole");
}
