// Kartext: a shop in the bank below the pavilion, closed for now and left in good order: shutters half shut, two boards over the
// door, white cloths over the shelves, one lantern that somebody keeps burning, and the corner where the goods were photographed.
import { HOUSES } from "../../src/places.js";
import { blend } from "../map-lib.mjs";
import { kanban, tatami } from "./01-furniture-wa.mjs";

const X0 = -14, X1 = -8, FRONT = 18, BACK = 24;

export default function kartext(map) {
  const { sign } = HOUSES.find((h) => h.project === "kartext");
  const plaster = blend({ smooth_sandstone: 4, sandstone: 1 }, 21), foot = blend({ cobblestone: 3, andesite: 3, mossy_cobblestone: 1 }, 22);
  map.fill([X0, 49, FRONT], [X1, 49, BACK], (x, y, z) => (x === X0 || x === X1 || z === FRONT || z === BACK ? foot(x, y, z) : "spruce_planks"));
  map.fill([X0 + 1, 50, FRONT + 1], [X1 - 1, 53, BACK - 1], null);
  map.fill([X0, 50, FRONT], [X1, 53, BACK], (x, y, z) => (z === FRONT ? undefined : x === X0 || x === X1 || z === BACK ? ((z - FRONT) % 3 === 0 && z !== BACK ? "stripped_dark_oak_log" : y === 50 ? "spruce_planks" : plaster(x, y, z)) : undefined));
  front(map, sign); roof(map); inside(map);
}

function front(map, sign) {
  map.fill([X0, 50, FRONT], [X1, 52, FRONT], null);
  for (const x of [X0, -11, X1]) map.fill([x, 50, FRONT], [x, 52, FRONT], "dark_oak_log");
  // The wide window: one shutter closed, one pushed aside.
  map.fill([-13, 50, FRONT], [-12, 50, FRONT], "spruce_planks"); map.fill([-13, 50, 17], [-12, 50, 17], "wa_koshi[facing=north]");
  map.fill([-13, 51, FRONT], [-12, 52, FRONT], "wa_window[facing=north]"); map.set(-12, 51, FRONT, "wa_window_old[facing=north]"); map.fill([-13, 51, 17], [-13, 52, 17], "wa_shutter[facing=north]");
  map.set(-9, 50, FRONT, "spruce_planks"); map.set(-9, 51, FRONT, "wa_window[facing=north]"); map.set(-9, 52, FRONT, "wa_window[facing=north]"); map.set(-9, 52, 17, "wa_shutter[facing=north]"); map.set(-9, 50, 17, "wa_koshi[facing=north]");
  map.set(-10, 50, FRONT, "oak_door[facing=south,half=lower,hinge=left,open=false]"); map.set(-10, 51, FRONT, "oak_door[facing=south,half=upper,hinge=left,open=false]"); map.set(-10, 52, FRONT, "wa_window[facing=north]");
  map.set(-10, 50, 17, "spruce_trapdoor[facing=north,half=top,open=true]"); map.set(-10, 51, 17, "spruce_trapdoor[facing=north,half=bottom,open=true]"); // boards, src/places.js
  kanban(map, sign, { roof: null, lamp: null, rim: "dark_oak_log", face: "stripped_spruce_log" });
  map.set(X0, 52, 17, "wa_chochin_paper"); map.set(X0, 50, 17, "potted_dead_bush");
}

function roof(map) {
  const tile = blend({ nether_brick: 5, deepslate_tile: 1 }, 23);
  for (let x = X0 - 1; x <= X1 + 1; x += 1) {
    if (!map.name(x, 54, 17)) map.set(x, 54, 17, x < X0 || x > X1 ? "smooth_sandstone_stairs[facing=" + (x < X0 ? "west" : "east") + "]" : `${tile(x, 54, 17)}_slab`);
    map.set(x, 54, FRONT, `${tile(x, 54, FRONT)}_stairs[facing=south]`); map.set(x, 55, 19, `${tile(x, 55, 19)}_stairs[facing=south]`); map.set(x, 54, 19, "dark_oak_planks");
    if (x >= X0 && x <= X1) map.set(x, 53, 17, x === X0 || x === X1 ? "dark_oak_stairs[facing=south,half=top]" : null); // rafters, but none before the name
  }
  map.fill([X0, 54, 20], [X1, 54, BACK], (x, y, z) => (map.name(x, y, z) ? undefined : "dark_oak_planks"));
}

function inside(map) {
  map.fill([X0 + 1, 53, FRONT + 1], [X1 - 1, 53, BACK - 1], (x, y, z) => (z % 2 === 0 ? "stripped_dark_oak_log[axis=x]" : null));
  map.set(-11, 53, 21, "redstone_lamp[lit=false]"); map.set(-9, 52, 20, "lantern[hanging=true]"); map.set(-13, 52, 22, "cobweb");
  // Mats in the back half, swept; the counter by the window with the rolled up cloth of the door on it.
  tatami(map, 50, [-12, 20], [-10, 22]);
  map.set(-13, 50, 19, "cloth_wa_low"); map.set(-12, 50, 19, "cloth_wa_low"); map.set(-13, 51, 19, "cup_wa_rolled_low");
  map.set(-13, 50, 21, "cloth_wa_chair[facing=east]");
  // Along the back: cupboards under cloths, one chest of drawers still open to the eye, books in order.
  map.set(-13, 50, 23, "cloth_wa_tall[facing=north]"); map.set(-12, 50, 23, "cloth_wa_tall[facing=north]");
  map.set(-11, 50, 23, "wa_tansu[facing=north]"); map.set(-10, 50, 23, "wa_tansu[facing=north]"); map.set(-11, 51, 23, "wa_shelf_books[facing=north]"); map.set(-10, 51, 23, "cup_wa_tea[facing=north]"); map.set(-10, 52, 23, "scroll_wa_blank_banner[facing=north]");
  // The corner where the goods were photographed: one picture of a thing, and the rest was written by itself.
  map.set(-9, 50, 23, "wa_paper_stage[facing=north]"); map.set(-9, 50, 21, "wa_camera[facing=south]");
  map.set(-9, 50, 19, "wa_broom[facing=west]");
  for (const at of [[-12, 52, 21], [-10, 52, 19]]) map.set(...at, "light[level=10]"); // the day behind the paper windows
}
