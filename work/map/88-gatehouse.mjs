// The way down to the dropper. It was a pit in the southern plaza, right on the way to the cats, with a portal in a room below.
// Now a small gatehouse stands at the end of the main street, beside the red gate of Anilay: a roof, two paper lanterns, the name
// on a board, and on the wall at the back a picture of what waits below: the shaft from above, the water at its bottom and somebody
// falling. Under the picture broad stairs go down into the room one jumps from (83-dropper.mjs), four blocks below the street.
import { blend } from "../map-lib.mjs";
import { DROPPER } from "../../src/places.js";
import { ridge } from "./01-street.mjs";

const { x: [X0, X1], front, back } = DROPPER.gate, MID = (X0 + X1) / 2, STREET = 49;

export default function gatehouse(map) {
  const stones = blend({ stone_bricks: 6, cracked_stone_bricks: 1, mossy_stone_bricks: 1 }, 83), floor = blend({ polished_andesite: 3, stone_bricks: 2 }, 84), log = (axis) => `stripped_dark_oak_log[axis=${axis}]`;
  map.fill([X0, STREET + 1, back], [X1, STREET + 8, front + 1], null);

  // ---- The stairs, three wide, and the walls that hold the earth back; then the opening in the wall of the room ----
  for (let i = 0, z = front; z >= back; i += 1, z -= 1) {
    map.fill([X0, 45, z], [X1, STREET + 1, z], stones);
    map.fill([X0 + 1, STREET - i, z], [X1 - 1, STREET + 1, z], null);
    map.fill([X0 + 1, STREET - i, z], [X1 - 1, STREET - i, z], "stone_brick_stairs[facing=south]");
  }
  map.fill([X0 + 1, 46, back - 1], [X1 - 1, 48, back - 1], null);
  for (let x = X0; x <= X1; x += 1) for (let z = back; z <= front + 3; z += 1) map.sweep(x, z);
  map.fill([X0 + 1, STREET, front + 1], [X1 - 1, STREET, front + 3], floor); // from the street to the first step

  // ---- The house: posts on low walls, a beam all round, open at the sides, the board over the door (LANDMARKS, 88-guides.mjs) ----
  for (const x of [X0, X1]) {
    for (const z of [back, front]) map.fill([x, STREET + 2, z], [x, STREET + 3, z], log("y"));
    map.fill([x, STREET + 2, back + 1], [x, STREET + 2, front - 1], "dark_oak_fence");
    map.fill([x, STREET + 4, back + 1], [x, STREET + 5, front - 1], (px, y) => (y === STREET + 4 ? log("z") : "dark_oak_planks"));
    map.fill([x, STREET + 4, back], [x, STREET + 5, back], log("y"));
  }
  map.fill([X0 + 1, STREET + 1, back], [X1 - 1, STREET + 1, back], log("x")); map.fill([X0 + 1, STREET + 2, back], [X1 - 1, STREET + 5, back], "dark_oak_planks");
  ridge(map, [X0 - 1, STREET + 6, front - 1], "x", X1 - X0 + 3, "stall");
  // The paper lanterns hang under the ends of the roof, as at the well: over the door they hid the one who falls in the picture.
  for (const x of [X0 - 1, X1 + 1]) map.set(x, STREET + 5, front - 1, "chochin_white");
  for (const x of [X0 + 1, X1 - 1]) map.set(x, STREET, back, "lantern[hanging=true]");
  map.set(MID, STREET + 3, front, "light[level=12]");
  picture(map);
}

// The picture over the stairs, three blocks by three, in pixels from its lower left corner: square rings of stone, each a little
// smaller, darker and further back than the one round it, water in the middle, somebody with arms and legs spread above it.
function picture(map) {
  const T = { wood: "stripped_dark_oak_log", a: "stone_bricks", b: "polished_andesite", c: "deepslate_bricks", d: "deepslate_tiles", dark: "black_concrete", water: "blue_ice", light: "light_blue_concrete", hair: "brown_concrete", shirt: "cyan_concrete", skin: "white_terracotta", legs: "blue_concrete" };
  const elements = [], S = 46, C = S / 2;
  // Cut where a block ends, so that every piece has the part of the texture that belongs there.
  const put = (u0, v0, u1, v1, z0, z1, texture) => {
    for (let a = u0; a < u1;) { const b = Math.min(u1, (Math.floor(a / 16) + 1) * 16); for (let c = v0; c < v1;) { const d = Math.min(v1, (Math.floor(c / 16) + 1) * 16), u = Math.floor(a / 16) * 16, v = Math.floor(c / 16) * 16; elements.push({ from: [a - 15, c - 15, z0], to: [b - 15, d - 15, z1], faces: Object.fromEntries(["south", "up", "down", "west", "east"].map((side) => [side, { texture: `#${texture}`, uv: [a - u, 16 - (d - v), b - u, 16 - (c - v)] }])) }); c = d; } a = b; }
  };
  const ring = (outer, inner, depth, texture) => { put(C - outer, C - outer, C + outer, C - inner, 0, depth, texture); put(C - outer, C + inner, C + outer, C + outer, 0, depth, texture); put(C - outer, C - inner, C - inner, C + inner, 0, depth, texture); put(C + inner, C - inner, C + outer, C + inner, 0, depth, texture); };
  ring(23, 21.5, 4, "wood"); ring(21.5, 17, 3.2, "a"); ring(17, 13.5, 2.6, "b"); ring(13.5, 10.5, 2, "c"); ring(10.5, 8, 1.5, "d"); ring(8, 6, 1, "dark"); ring(6, 3, 0.6, "water"); put(C - 3, C - 3, C + 3, C + 3, 0, 0.5, "light");
  // Seen from above: hair, shoulders and hands, legs. Up and to the left of the water, so that both are seen.
  const x = C - 9, y = C + 7, near = 5;
  for (const [u, v, w, h, texture, up = 0] of [[-2, -3, 4, 6, "shirt"], [-7, 1, 5, 2, "shirt"], [2, 1, 5, 2, "shirt"], [-9, 1.4, 2, 2, "skin"], [7, 1.4, 2, 2, "skin"], [-3.4, -9, 2.4, 6.4, "legs"], [1, -9, 2.4, 6.4, "legs"], [-2, 2.6, 4, 4, "hair", 0.6]]) put(x + u, y + v, x + u + w, y + v + h, near - 1.4, near + up, texture);
  map.define("dropper_view", { textures: Object.fromEntries(Object.entries(T).map(([key, name]) => [key, `block/${name}`])), elements });
  map.set(MID, STREET + 2, back + 1, "dropper_view");
}
