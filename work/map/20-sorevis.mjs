// Sorevis: one platform for any kind of service. The old barber's shop (tokoya) of the house is now a row of small places, each for
// another kind of work: one barber's chair is left, then a lesson on a screen, a baker's counter with cakes to order, the bench of
// an electrician, a desk where a job is planned and priced, the sink a plumber is mending. A class sits by the stairs, and the
// plaques of those who come by subscription hang by the door.
import { paper, tatami } from "./01-wa.mjs";

const SIDES = ["down", "up", "north", "south", "west", "east"];
const box = (from, to, texture, sides = SIDES) => ({ from, to, faces: Object.fromEntries(sides.map((side) => [side, { texture: `#${texture}` }])) });

// What the game has no block for here: the tutor on a screen, a toolbox, wire and a bulb, tools on a board, the plan of a job.
function things(map) {
  const define = (name, textures, elements) => map.define(name, { textures: Object.fromEntries(Object.entries(textures).map(([key, texture]) => [key, `block/${texture}`])), elements });
  const mark = (x, y, w, h, t) => box([x, y, 9.2], [x + w, y + h, 9.35], t, ["south"]);
  define("screen_lesson", { case: "black_concrete", page: "white_concrete", skin: "white_terracotta", hair: "brown_concrete", shirt: "cyan_concrete", board: "green_concrete", chalk: "white_concrete" }, [
    box([1, 4, 7], [15, 15, 9], "case"), box([2, 5, 9], [14, 14, 9.2], "page"), box([7, 1, 7.5], [9, 4, 8.5], "case"), box([5, 0, 6], [11, 1, 10], "case"),
    mark(2.6, 5, 5.6, 2.6, "shirt"), mark(3.8, 7.6, 3.2, 3.2, "skin"), mark(3.6, 10.6, 3.6, 1.2, "hair"), mark(3.4, 8.4, 0.6, 2.4, "hair"), mark(6.8, 8.4, 0.6, 2.4, "hair"),
    mark(8.8, 6.4, 4.6, 5.6, "board"), ...[[10.6, 3], [9.4, 3.4], [8.2, 2.2]].map(([y, w]) => box([9.4, y, 9.35], [9.4 + w, y + 0.5, 9.45], "chalk", ["south"]))
  ]);
  define("cup_toolbox", { red: "red_concrete", dark: "black_concrete", steel: "iron_block" }, [
    box([3, 0, 5], [13, 4, 11], "red"), box([2.8, 4, 4.8], [13.2, 4.6, 11.2], "dark"), box([5, 4.6, 7.6], [5.8, 6.4, 8.4], "steel"), box([10.2, 4.6, 7.6], [11, 6.4, 8.4], "steel"), box([5, 6.4, 7.6], [11, 7, 8.4], "steel"),
    box([2, 0, 12.4], [9, 0.6, 13.4], "steel"), box([8.6, 0, 11.8], [10.4, 0.7, 14], "steel")
  ]);
  define("cup_wires", { copper: "cut_copper", dark: "black_concrete", glass: "white_stained_glass", base: "iron_block", red: "red_concrete", steel: "iron_block" }, [
    box([2, 0, 4], [8, 1.8, 10], "copper"), box([3.5, 1.8, 5.5], [6.5, 1.85, 8.5], "dark", ["up"]), box([7.6, 0.6, 6.6], [11, 1.2, 7.2], "copper"),
    box([10.6, 0, 9.6], [13, 1.6, 12], "base"), box([10.2, 1.6, 9.2], [13.4, 4.6, 12.4], "glass"), box([10, 0, 2.4], [14.4, 0.6, 3.4], "red"), box([10, 0, 4], [14.4, 0.6, 5], "red"), box([7.8, 0, 2.6], [10, 0.6, 4.8], "steel")
  ]);
  define("wa_tools", { board: "spruce_planks", rim: "dark_oak_planks", wood: "stripped_oak_log", steel: "iron_block", red: "red_concrete", dark: "black_concrete" }, [
    box([0, 3, 0], [16, 15, 0.8], "board"), box([0, 2.4, 0], [16, 3, 1.2], "rim"), box([0, 15, 0], [16, 15.6, 1.2], "rim"),
    box([2, 5, 0.8], [3, 12, 1.6], "wood"), box([0.8, 11, 0.8], [4.2, 13, 1.8], "steel"), // a hammer
    box([6, 5.4, 0.8], [7, 11, 1.4], "steel"), box([5.2, 11, 0.8], [7.8, 13.2, 1.4], "steel"), box([6, 12, 0.8], [7, 13.4, 1.5], "board"), // a wrench
    box([10, 5, 0.8], [11.2, 8.6, 1.8], "red"), box([10.3, 8.6, 0.8], [10.9, 13, 1.4], "steel"), // a screwdriver
    box([13, 5, 0.8], [13.8, 9, 1.4], "red"), box([14.4, 5, 0.8], [15.2, 9, 1.4], "red"), box([13.4, 9, 0.8], [14.8, 12.4, 1.5], "dark") // pliers
  ]);
  define("wa_plan", { rim: "dark_oak_planks", paper: "bone_block_side", line: "blue_concrete", red: "red_concrete" }, [ // two blocks wide, to the east
    box([0, 2, 0], [32, 15, 0.8], "rim"), box([1, 3, 0.8], [31, 14, 1], "paper", ["south"]),
    ...[[4, 5, 15, 0.6], [4, 11.4, 15, 0.6], [4, 5, 0.6, 7], [18.4, 5, 0.6, 7], [11, 5, 0.6, 4], [11, 10.2, 0.6, 1.8], [4, 8.6, 7.6, 0.6], [22, 11.4, 7, 0.5], [22, 9.6, 6, 0.5], [22, 7.8, 7, 0.5]].map(([x, y, w, h]) => box([x, y, 1], [x + w, y + h, 1.1], "line", ["south"])),
    box([22, 5, 1], [29, 6, 1.1], "red", ["south"])
  ]);
}

export default function sorevis(map) {
  const put = (x, y, z, state) => map.set(x, y, z, state);
  things(map);
  front(map, put);

  // ---- The long room: on both sides of the way, places behind paper screens, each for its own kind of work ----
  const mirror = (x, z, n, open) => { // z: the first place to the left of who looks into it
    const step = open === "east" ? -1 : 1;
    for (let i = 0; i < n; i += 1) put(x, 51, z + step * i, `mirror_${i === 0 ? "left" : i === n - 1 ? "right" : "mid"}[facing=${open}]`);
  };
  // West, at the far end: one barber's chair, the mirror before it, combs and bottles.
  mirror(-33, -9, 3, "east"); put(-32, 51, -9, "cup_combs[facing=east]"); put(-31, 50, -10, "barber_chair[facing=west]");
  put(-30, 50, -10, "leaf_litter[segment_amount=2,facing=north]"); // what the scissors left behind
  // West, in the middle: a lesson on a screen, the book open beside it, ink, a stool. Books where the mirror hung.
  put(-32, 51, -7, "cup_book[facing=east]"); put(-32, 51, -6, "screen_lesson[facing=east]"); put(-32, 51, -5, "cup_wa_ink[facing=east]"); put(-31, 50, -6, "wa_stool");
  put(-33, 51, -7, "manga_a[facing=east]"); put(-33, 51, -5, "manga_c[facing=east]");
  // West, near the hall: the baker's counter. The cake on it may be eaten (src/features/blocks.js); more on the shelf, a slice with tea.
  put(-31, 50, -2, "wa_bar[facing=east]"); put(-31, 51, -2, "cake"); put(-32, 51, -3, "cup_wa_cake[facing=east]"); put(-32, 51, -2, "decorated_pot[facing=east]");
  put(-33, 51, -3, "wa_shelf_jars[facing=east]"); put(-33, 51, -2, "wa_shelf_cups[facing=east]"); put(-32, 51, 0, "cup_wa_set[facing=east]"); put(-32, 51, 1, "cup_vase");
  // East, at the far end: the electrician's bench: tools on the wall between two pipes, wire and a bulb, his box, a lamp he mends.
  put(-25, 51, -10, "wa_tools[facing=west]"); put(-25, 51, -11, "mine_pipe[facing=west]"); put(-25, 51, -9, "mine_pipe[facing=west]");
  put(-26, 51, -10, "cup_wires[facing=west]"); put(-26, 51, -9, "lantern"); put(-27, 50, -10, "wa_stool");
  // East, in the middle: a job planned and priced: the plan on the wall, the ledger with the abacus, the sums on a screen.
  put(-25, 51, -7, "wa_plan[facing=west]"); put(-25, 51, -5, "cup_vase"); put(-26, 51, -7, "cup_wa_ledger[facing=west]"); put(-26, 51, -6, "screen_table[facing=west]"); put(-26, 51, -5, "cup_book[facing=west]"); put(-27, 50, -6, "wa_stool");
  // East, near the hall: a sink with a leak, the plumber's box under the pipe.
  put(-26, 51, -3, "cup_basin[facing=west]"); put(-26, 51, -1, "cup_basin[facing=west]"); put(-25, 51, -2, "mine_pipe[facing=west]"); put(-26, 51, -2, "cup_toolbox[facing=west]"); put(-27, 50, -2, "stool");
  put(-27, 50, -1, "decorated_pot[facing=west]");
  put(-33, 51, 0, "wa_shelf_tins[facing=east]");
  // Lamps of paper between the places, under the upper shelf, and paper walls from the floor to it.
  for (const z of [-8, -4]) { put(-32, 51, z, "andon"); put(-26, 51, z, "andon"); }
  for (const [x, z] of [[-31, -8], [-31, -4], [-27, -8], [-27, -4]]) { put(x, 50, z, "shoji_screen_foot[facing=south]"); put(x, 51, z, "shoji_screen[facing=south]"); }
  // The far wall: what is kept in stock, small trees.
  put(-29, 50, -11, null); // the way to the present that stands behind the shelf
  for (const [x, state] of [[-32, "bonsai"], [-31, "cup_towels"], [-30, "cup_bottles"], [-28, "cup_book"], [-27, "cup_toolbox"], [-26, "bonsai"]]) put(x, 51, -11, `${state}[facing=south]`);
  put(-32, 51, -12, null); put(-32, 51, -12, "andon"); put(-26, 51, -12, "andon");
  // On the upper shelves.
  for (const [x, z, state] of [[-32, -9, "cup_towels[facing=east]"], [-32, -1, "potted_fern"], [-26, -6, "cup_book[facing=west]"], [-26, -10, "potted_azalea_bush"], [-32, -5, "decorated_pot[facing=east]"]]) if (!map.name(x, 53, z)) put(x, 53, z, state);

  // ---- The hall: a plaque for everybody who comes by subscription, as in a dojo, and the counter where orders and money come in ----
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

  // ---- The class: four low desks with paper and ink, the teacher's board before them, a scroll with a mountain ----
  map.fill([-29, 50, 7], [-25, 50, 7], "dark_oak_slab[type=top]"); // the shelf of the long room goes on here
  for (const [x, state] of [[-29, "bonsai[facing=north]"], [-28, "cup_wa_ink[facing=north]"], [-26, "cup_vase"], [-25, "andon"]]) put(x, 51, 7, state);
  for (const x of [-30, -24]) map.fill([x, 50, 7], [x, 53, 7], "stripped_dark_oak_log");
  map.fill([-30, 54, 7], [-24, 54, 7], "stripped_dark_oak_log[axis=x]");
  paper(map, [-29, 52, 7], [-28, 53, 7], "north"); paper(map, [-26, 52, 7], [-25, 53, 7], "north");
  for (const x of [-29, -28, -26, -25]) put(x, 52, 7, "shoji_wall[facing=north]");
  put(-27, 53, 7, "cloth_banner_scroll_mountain[facing=north]");
  put(-29, 50, 6, "easel[facing=east]"); put(-29, 50, 5, "cushion_ochre_mat");
  for (const [x, z, desk, cushion] of [[-27, 5, "paper", "indigo"], [-27, 6, "ink", "rust"], [-25, 5, "ink", "plum"], [-25, 6, "paper", "teal"]]) { put(x, 50, z, `chabudai_${desk}_mat[facing=east]`); put(x + 1, 50, z, `cushion_${cushion}_mat`); }
  tatami(map, [-29, 50, 5], [-24, 50, 6], [-29, 5]);
  upstairs(map, put);
}

// ---- Upstairs, where they live: towels are washed and dried at the stairs, then the room with the heated table and the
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

// The street side: the name between the two windows, a curtain in the door, a paper lamp.
function front(map, put) {
  const ROW = { 2: "right", 3: "mid", 4: "mid", 5: "mid", 6: "left" };
  for (const [z, part] of Object.entries(ROW)) { put(-18, 58, +z, `kanban_top_${part}[facing=east]`); put(-18, 57, +z, `kanban_low_${part}[facing=east]`); }
  for (let z = 1; z <= 7; z += 1) put(-18, 59, z, "dark_oak_stairs[facing=west]");
  put(-18, 56, 6, "spruce_fence"); // the other brackets are there since the house was built
  for (const z of [2, 6]) put(-18, 55, z, "chochin_white");
  for (let z = 2; z <= 6; z += 1) put(-20, 54, z, `cloth_banner_noren_indigo${z % 2 ? "" : "_mark"}[facing=east]`);
  put(-18, 50, 7, "andon");
}
