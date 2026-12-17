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
  for (const z of [4, 5, 6]) put(-31, 50, z, "counter_lattice[facing=east]");
  put(-31, 51, 4, "cup_book[facing=west]"); put(-31, 51, 6, "cup_vase");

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
