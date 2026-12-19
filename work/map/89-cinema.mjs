// The cinema of the watchlist: a small closed room between Montix and Anilay, built where the island had a notch over the
// void, on a body of rock of its own. Timber and plaster outside, a low roof; inside a screen on the west wall, three rows
// of cushions that rise to the back, a projector, popcorn. The picture on the screen and the words on the board over the
// door are drawn by src/features/watchlist.js. Coordinates: CINEMA in src/places.js.
import { CINEMA } from "../../src/places.js";
import { chance } from "../map-lib.mjs";
import { kanban } from "./01-furniture-wa.mjs";

const [[X0, FLOOR, Z0], [X1, ROOF, Z1]] = CINEMA.box;
const ROCK = ["stone", "andesite", "stone", "tuff", "cobblestone"];
const rock = (x, y, z) => ROCK[Math.floor(chance(x, y, z, 241) * ROCK.length)];
const DOOR = CINEMA.door.z;
const SEATS = [-45, -42]; // the rows of cushions take the north part of the room, the aisle from the door the south part

export default function cinema(map) {
  models(map);
  ground(map);
  walls(map);
  roof(map);
  room(map);
  console.log("  the cinema of the watchlist");
}

// ---- Things the game has no block for. Models face south; [facing=...] turns them. ----
function models(map) {
  const SIDES = ["down", "up", "north", "south", "west", "east"];
  const box = (from, to, texture) => ({ from, to, faces: Object.fromEntries(SIDES.map((side) => [side, { texture: `#${texture}` }])) });
  const make = (name, textures, elements) => map.define(name, { textures: Object.fromEntries(Object.entries(textures).map(([k, v]) => [k, `block/${v}`])), elements });
  // A reel of film standing on its edge: a disc of steel with three holes, the film wound round the hub.
  const disc = (z0, z1, texture) => [box([2, 5, z0], [14, 13, z1], texture), box([5, 2, z0], [11, 16, z1], texture), box([3, 3, z0], [13, 15, z1], texture)];
  make("wa_reel", { steel: "iron_block", film: "black_concrete", hole: "polished_blackstone", foot: "dark_oak_planks" }, [
    ...disc(7, 9, "steel"), box([4.5, 5.5, 6.8], [11.5, 12.5, 9.2], "film"), box([7, 8, 6.6], [9, 10, 9.4], "steel"),
    ...[[7, 12.4], [4.4, 6], [9.6, 6]].map(([x, y]) => box([x, y, 6.7], [x + 2, y + 1.6, 9.3], "hole")), box([4, 0, 6], [12, 2, 10], "foot")
  ]);
  // Flat round tins for the film, one on another.
  make("cup_film_cans", { tin: "iron_block", rim: "light_gray_concrete", label: "red_concrete" }, [0, 1, 2].flatMap((i) => [
    box([3 + i * 0.6, i * 1.6, 3 - i * 0.4], [13 + i * 0.6, i * 1.6 + 1.4, 13 - i * 0.4], "tin"), box([2.8 + i * 0.6, i * 1.6 + 1.2, 2.8 - i * 0.4], [13.2 + i * 0.6, i * 1.6 + 1.6, 13.2 - i * 0.4], "rim"),
    box([6 + i * 0.6, i * 1.6 + 0.3, 12.9 - i * 0.4], [10 + i * 0.6, i * 1.6 + 1.1, 13.1 - i * 0.4], "label")
  ]));
  // A machine for popcorn, two blocks high, red and white, the corn heaped behind its window. Its upper half shines
  // as the drinks machines do (wa_vending_..._top in src/world.js).
  const coat = { red: "red_concrete", white: "white_concrete", corn: "yellow_wool", puff: "white_wool", butter: "yellow_terracotta", dark: "black_concrete", steel: "iron_block" };
  make("wa_vending_popcorn_low", coat, [
    box([0.5, 0.8, 1], [15.5, 16, 14], "red"), box([1.4, 0, 2], [14.6, 0.8, 13], "dark"), box([2, 2, 14], [14, 7, 14.3], "dark"), box([2.6, 2.6, 14.3], [13.4, 6.4, 14.5], "steel"),
    ...[2.4, 6.4, 10.4].map((x) => box([x, 9, 14], [x + 3.2, 15, 14.3], "white")), box([1, 15, 13.6], [15, 16, 14.6], "white")
  ]);
  make("wa_vending_popcorn_top", coat, [
    box([0.5, 0, 1], [15.5, 15, 13], "red"), box([0.5, 0, 13], [2, 12, 14.4], "white"), box([14, 0, 13], [15.5, 12, 14.4], "white"),
    box([2, 0, 13], [14, 1.2, 14.4], "white"), box([2, 1.2, 13], [14, 6, 13.6], "corn"),
    ...[[3, 5.4], [6.2, 6.2], [9.4, 5.2], [11.6, 6.4], [4.6, 7.4], [8, 7.6], [10.6, 8.2], [6, 9]].map(([x, y]) => box([x, y - 1.6, 12.8], [x + 1.6, y, 13.8], x % 2 > 1 ? "puff" : "butter")),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => box([0.5 + i * 1.875, 12, 12.6], [0.5 + (i + 1) * 1.875, 15.4, 14.6], i % 2 ? "white" : "red")),
    box([0, 15, 0.5], [16, 16.4, 15], "white")
  ]);
}

// ---- A body of rock below, as under the rest of the island: deepest in the middle, a lip of stones round its edge ----
function ground(map) {
  const edge = (x, z) => Math.min(x - X0, X1 - x, z - Z0, Z1 - z); // 0 under the walls
  let body = 0;
  for (let x = X0; x <= X1; x += 1) for (let z = Z0; z <= Z1; z += 1) {
    const deep = Math.round(2 + edge(x, z) * 1.7 + chance(x >> 1, 7, z >> 1, 242) * 2.5);
    for (let y = FLOOR - 1; y >= FLOOR - 1 - deep; y -= 1) if (!map.name(x, y, z)) { map.set(x, y, z, rock(x, y, z)); body += 1; }
  }
  // Where the island is not right beside it: a few stones under the edge, so that the room does not stand on a box.
  for (let x = X0 - 1; x <= X1; x += 1) for (let z = Z0 - 1; z <= Z1; z += 1) {
    if (x >= X0 && z >= Z0) continue;
    const lip = chance(x, 9, z, 243);
    if (lip < 0.35) continue;
    for (let y = FLOOR - 1; y >= FLOOR - 1 - Math.round(lip * 2.4); y -= 1) if (!map.name(x, y, z)) map.set(x, y, z, y === FLOOR - 1 && lip > 0.8 ? "grass_block" : rock(x, y, z));
  }
  // The gap in the ground between the room and the cherry: a strip of grass before the south wall.
  for (let x = -18; x <= X1; x += 1) {
    if (!map.name(x, FLOOR - 1, Z1 + 1)) map.set(x, FLOOR - 1, Z1 + 1, "grass_block");
    if (!map.name(x, FLOOR - 2, Z1 + 1)) map.set(x, FLOOR - 2, Z1 + 1, "dirt");
  }
  return body;
}

// ---- Walls: a stone footing, dark boards, plaster above, posts and a beam of dark timber ----
function walls(map) {
  const outer = (x, z) => x === X0 || x === X1 || z === Z0 || z === Z1;
  const post = (x, z) => (x === X0 || x === X1) && (z === Z0 || z === Z1) || ((z === Z0 || z === Z1) && x === -20) || (x === X1 && (z === DOOR[0] - 1 || z === DOOR[1] + 1));
  for (let x = X0; x <= X1; x += 1) for (let z = Z0; z <= Z1; z += 1) {
    map.set(x, FLOOR, z, outer(x, z) ? "polished_andesite" : "dark_oak_planks");
    for (let y = FLOOR + 1; y < ROOF; y += 1) {
      if (!outer(x, z)) { map.set(x, y, z, null); continue; }
      const along = z === Z0 || z === Z1 ? "x" : "z";
      map.set(x, y, z, post(x, z) ? "stripped_dark_oak_log" : y === FLOOR + 1 ? "andesite" : y === ROOF - 1 ? `stripped_dark_oak_log[axis=${along}]` : y <= FLOOR + 4 ? "dark_oak_planks" : "mud_bricks");
    }
  }
  // The door: three wide and three high, a red curtain over its top as before a shop (above the head, so that
  // work/check-ways.mjs, which counts banners as walls, sees the way in), the name of the place over it.
  for (let z = DOOR[0]; z <= DOOR[1]; z += 1) {
    map.set(X1, FLOOR + 1, z, null); map.set(X1, FLOOR + 2, z, null);
    map.set(X1, FLOOR + 3, z, `noren_wa_red${z === -40 ? "_mark" : ""}_banner[facing=east]`);
    if (!map.name(X1 + 1, FLOOR, z)) map.set(X1 + 1, FLOOR, z, "grass_block"); // the lane before it
  }
  // The board keeps the posts beside it; a little roof over the lane shelters it and its lanterns.
  kanban(map, CINEMA.sign, { lamp: "wa_chochin_red", roof: false, ends: false });
  for (let z = DOOR[0] - 1; z <= DOOR[1] + 1; z += 1) map.set(X1 + 1, Math.round(CINEMA.sign.at[1]) + 1, z, "dark_oak_stairs[facing=west]");
}

// ---- A low roof of dark wood: eaves all round, two steps in, flat on top under the cherry ----
function roof(map) {
  const corner = { "-1,-1": ["south", "outer_left"], "1,-1": ["south", "outer_right"], "-1,1": ["north", "outer_right"], "1,1": ["north", "outer_left"] };
  for (let k = 0; k <= 2; k += 1) {
    const a = X0 - 1 + k, b = X1 + 1 - k, c = Z0 - 1 + k, d = Z1 + 1 - k, y = ROOF + k;
    for (let x = a; x <= b; x += 1) for (let z = c; z <= d; z += 1) {
      const sx = x === a ? -1 : x === b ? 1 : 0, sz = z === c ? -1 : z === d ? 1 : 0;
      if (sx && sz) { const [facing, shape] = corner[`${sx},${sz}`]; map.set(x, y, z, `dark_oak_stairs[facing=${facing},shape=${shape}]`); continue; }
      if (sx || sz) { map.set(x, y, z, `dark_oak_stairs[facing=${sz < 0 ? "south" : sz > 0 ? "north" : sx < 0 ? "east" : "west"}]`); continue; }
      map.set(x, y, z, k === 2 ? "dark_oak_slab" : "dark_oak_planks");
    }
  }
}

// ---- Inside ----
function room(map) {
  const put = (x, y, z, state) => map.set(x, y, z, state);
  const [north, south] = [Z0 + 1, Z1 - 1];
  // The stage under the screen, a valance over it and the curtain drawn aside at both ends.
  for (let z = north; z <= south; z += 1) { put(X0 + 1, FLOOR + 1, z, "stage_edge[facing=east]"); put(X0 + 1, ROOF - 1, z, "cloth_banner_valance_rust[facing=east]"); }
  for (const z of [north, south]) for (let y = FLOOR + 2; y < ROOF - 1; y += 1) put(X0 + 1, y, z, `cloth_banner_curtain_rust${y === FLOOR + 2 ? "_hem" : ""}[facing=east]`);
  // Three rows of cushions, each a step higher than the one before.
  for (let x = -20; x <= X1 - 1; x += 1) for (let z = SEATS[0]; z <= SEATS[1]; z += 1) { put(x, FLOOR + 1, z, "dark_oak_planks"); if (x >= -18) put(x, FLOOR + 2, z, "dark_oak_planks"); }
  for (const [x, y] of [[-21, FLOOR + 1], [-19, FLOOR + 2], [-17, FLOOR + 3]]) for (let z = SEATS[0]; z <= SEATS[1]; z += 1) put(x, y, z, `cushion_wa_${(x + z) % 3 ? "red" : "ochre"}`);
  // On the step before each row: popcorn and tea.
  for (const [x, y, z, thing] of [[-22, FLOOR + 1, -44, "cup_popcorn"], [-22, FLOOR + 1, -42, "cup_popcorn"], [-20, FLOOR + 2, -45, "cup_popcorn"], [-20, FLOOR + 2, -43, "cup_wa_tea"], [-18, FLOOR + 3, -44, "cup_popcorn"], [-18, FLOOR + 3, -42, "cup_popcorn"]]) put(x, y, z, thing);
  // The projector at the back, aimed at the screen; reels and tins beside it and in the front corner.
  put(X1 - 1, FLOOR + 3, -43, "wa_camera[facing=west]");
  put(X1 - 1, FLOOR + 3, -45, "wa_reel[facing=west]"); put(X1 - 1, FLOOR + 3, -44, "cup_film_cans");
  put(X0 + 2, FLOOR + 1, north, "wa_reel[facing=east]"); put(X0 + 2, FLOOR + 1, north + 1, "cup_film_cans");
  // A red carpet from the door to the stage, the popcorn machine by the door.
  for (let x = X0 + 2; x <= X1 - 1; x += 1) for (let z = DOOR[0]; z <= south; z += 1) put(x, FLOOR + 1, z, "red_carpet");
  put(X1 - 1, FLOOR + 1, south, "wa_vending_popcorn_low[facing=north]"); put(X1 - 1, FLOOR + 2, south, "wa_vending_popcorn_top[facing=north]");
  // Red lanterns under the ceiling, two plain ones between them and paper lamps in two corners: no corner of the room is
  // dark enough for work/find-voids.mjs to take it for a cavity and fill it.
  for (const [x, z] of [[-22, -40], [-17, -40], [-20, -44]]) put(x, ROOF - 1, z, "wa_chochin_red");
  for (const [x, z] of [[-23, -42], [-18, -42]]) put(x, ROOF - 1, z, "lantern[hanging=true]");
  put(X0 + 2, FLOOR + 1, south, "wa_andon"); put(X1 - 1, FLOOR + 3, -42, "wa_andon");
}
