// A glass case for every house, three blocks by two: what the project is about, in miniature. They stand in the beds round the
// pavilion, each facing the street with its house (STANDS in src/places.js). Here are the cases and the
// scenery; who lives in them is in src/features/stands.js. A scene is 48 wide, 32 deep and 16 high, in pixels of a block:
// u from the left of whoever looks at it, h upwards, w from the back to the front; the ground is at h = 2.
import { STANDS } from "../../src/places.js";

const SIDES = ["down", "up", "north", "south", "west", "east"];
const { abs, floor, max, min } = Math;
const box = (u, h, w, du, dh, dw, texture, sides = SIDES) => ({ from: [u, h, w], to: [u + du, h + dh, w + dw], faces: Object.fromEntries(sides.map((side) => [side, { texture: `#${texture}` }])) });
const ground = (texture, u = 0, w = 0, du = 48, dw = 32, h = 1.6) => { const out = []; for (let a = floor(u / 16) * 16; a < u + du; a += 16) for (let b = floor(w / 16) * 16; b < w + dw; b += 16) { const x = max(a, u), z = max(b, w); out.push(box(x, h === 1.6 ? 0 : h, z, min(a + 16, u + du) - x, h === 1.6 ? 2 : 0.15, min(b + 16, w + dw) - z, texture)); } return out; };
const wall = (texture, u, du, high, w = 0, dw = 1) => { const out = []; for (let a = u; a < u + du; a += 16) out.push(box(a, 2, w, min(16, u + du - a), high, dw, texture)); return out; };
const screen = (u, h, w, du = 4, dh = 2.8, lit = "light_blue_concrete") => [box(u, h, w, du, dh, 0.5, "black_concrete"), box(u + 0.3, h + 0.3, w + 0.5, du - 0.6, dh - 0.6, 0.15, lit), box(u + du / 2 - 0.4, h - 0.8, w, 0.8, 0.8, 0.5, "black_concrete")];
const desk = (u, w, du = 8, wood = "spruce_planks", dw = 3.6) => [box(u, 5.2, w, du, 0.7, dw, wood), ...[[0.2, 0.2], [du - 0.9, 0.2], [0.2, dw - 0.9], [du - 0.9, dw - 0.9]].map(([a, b]) => box(u + a, 2, w + b, 0.7, 3.2, 0.7, "dark_oak_planks"))];
const stool = (u, w, texture = "spruce_planks") => [box(u - 1.4, 3.4, w - 1.4, 2.8, 0.7, 2.8, texture), box(u - 0.4, 2, w - 0.4, 0.8, 1.4, 0.8, "dark_oak_planks")];
const cushion = (u, w, texture) => box(u - 1.8, 2, w - 1.8, 3.6, 0.7, 3.6, texture);
const lamp = (u, w, high = 10) => [box(u - 0.4, 2, w - 0.4, 0.8, high, 0.8, "black_concrete"), box(u - 1.2, 2 + high, w - 1.2, 2.4, 2.4, 2.4, "shroomlight")];
const plant = (u, w) => [box(u - 1.2, 2, w - 1.2, 2.4, 2, 2.4, "terracotta"), box(u - 1.8, 4, w - 1.8, 3.6, 3.4, 3.6, "moss_block")];

const SCENES = {
  // One street, a different service in every place: a bakery that makes cakes to order, a lesson on a screen, a group class
  // before a mirror, a house whose lamp went out. The electrician waits for a call on the bench in front.
  sorevis: () => [
    ...ground("spruce_planks", 0, 0, 12, 14), ...ground("birch_planks", 12, 0, 10, 14), ...ground("cherry_planks", 22, 0, 13.6, 14), ...ground("moss_block", 35.6, 0, 12.4, 18), ...ground("stone_bricks", 0, 14, 35.6, 18), ...ground("stone_bricks", 35.6, 18, 12.4, 14), ...ground("stone_bricks", 40, 11, 4, 7, 2),
    ...wall("bricks", 0, 12, 12), ...wall("white_concrete", 12, 10, 12), ...wall("birch_planks", 22, 13.6, 12), ...[11.6, 21.6, 35.2].map((u) => box(u, 2, 0, 0.8, 12.6, 1.6, "dark_oak_planks")), box(0, 13.6, 0, 35.6, 0.8, 1.8, "dark_oak_planks"),
    // The bakery: the oven with embers in its mouth, bread and a cake on the shelves, the counter with two more.
    box(0.6, 2, 1, 5.6, 7.4, 4.2, "bricks"), box(1.2, 9.4, 1.4, 4.4, 1.2, 3.4, "bricks"), box(2, 3.6, 5.2, 3.2, 2.6, 0.2, "black_concrete"), box(2.4, 3.6, 5.3, 2.4, 1, 0.2, "shroomlight"),
    ...[7.2, 10.4].map((h) => box(7, h, 1, 4.4, 0.5, 2.6, "spruce_planks")), box(7.4, 7.7, 1.4, 1.6, 1.2, 1.8, "orange_terracotta"), box(9.4, 7.7, 1.4, 1.6, 1, 1.8, "orange_terracotta"), box(7.8, 10.9, 1.4, 2, 1.4, 2, "white_concrete"), box(7.8, 12.3, 1.4, 2, 0.4, 2, "pink_concrete"),
    box(0.8, 2, 9, 10.4, 3.2, 3.2, "spruce_planks"), box(0.4, 5.2, 8.8, 11.2, 0.5, 3.6, "dark_oak_planks"), // low enough to see the baker over it
    ...[1.6, 8.6].flatMap((u) => [box(u, 5.7, 9.6, 2.2, 1.5, 2.2, "white_concrete"), box(u, 7.2, 9.6, 2.2, 0.4, 2.2, "pink_concrete"), box(u + 0.8, 7.6, 10.4, 0.6, 0.6, 0.6, "red_concrete")]),
    // The lesson: a desk, the screen with the tutor (src/features/stands.js) high enough to be seen over the pupil, a lamp.
    ...desk(12.8, 1.2, 8, "birch_planks", 3.4), ...screen(13.6, 7.6, 1.4, 6, 4.2), box(16.2, 5.9, 1.4, 0.8, 1.7, 0.5, "black_concrete"), ...stool(19.2, 8.6), ...lamp(20.6, 4, 9),
    // The class: wall bars on both sides, a clock, the teacher on a low stage, a mat for each of the three.
    ...[22.8, 25, 31.8, 34].map((u) => box(u, 2, 1, 0.6, 11, 0.8, "spruce_planks")), ...[3.6, 5.4, 7.2, 9, 10.8, 12.6].flatMap((h) => [box(22.8, h, 1.2, 2.8, 0.4, 0.4, "stripped_spruce_log"), box(31.8, h, 1.2, 2.8, 0.4, 0.4, "stripped_spruce_log")]),
    box(27.4, 9.6, 1, 3, 3, 0.4, "dark_oak_planks"), box(27.8, 10, 1.4, 2.2, 2.2, 0.1, "white_concrete"), box(28.8, 11, 1.5, 0.3, 1, 0.1, "black_concrete"), box(28.8, 11, 1.5, 0.9, 0.3, 0.1, "black_concrete"),
    box(25.8, 2, 1.6, 6, 2.6, 5, "spruce_planks"), box(25.6, 4.6, 1.4, 6.4, 0.3, 5.4, "dark_oak_planks"),
    ...[[24.6, 10.6, "lime_wool"], [28.8, 11.4, "light_blue_wool"], [33, 10.6, "pink_wool"]].map(([u, w, t]) => box(u - 1.5, 2, w - 2.4, 3, 0.25, 4.8, t)),
    // The house: white walls, the roof, the door with its step and the bracket of the lamp, a window.
    box(35.6, 2, 1, 12.2, 9.4, 9.6, "white_concrete"), ...[35.6, 47].map((u) => box(u, 2, 10.2, 0.8, 9.4, 0.8, "dark_oak_planks")), box(35.6, 10.6, 10.2, 12.2, 0.8, 0.8, "dark_oak_planks"), box(35.2, 11.4, 0.4, 12.6, 1, 12.2, "dark_oak_planks"), box(36.2, 12.4, 1.4, 11, 1, 9.6, "dark_oak_planks"),
    box(40, 2, 10.6, 4, 7, 0.5, "dark_oak_planks"), box(40.5, 2.5, 11.1, 3, 6, 0.1, "spruce_planks"), box(42.8, 4.8, 11.1, 0.5, 0.8, 0.3, "gold_block"), box(39.4, 2, 11.1, 5.2, 0.4, 1.6, "stone"), box(41.6, 11, 10.6, 0.8, 0.4, 1.6, "black_concrete"),
    box(44.6, 4.6, 10.6, 2.4, 3, 0.4, "dark_oak_planks"), box(44.9, 4.9, 11, 1.8, 2.4, 0.1, "white_concrete"), box(36.4, 4.6, 10.6, 2.4, 3, 0.4, "dark_oak_planks"), box(36.7, 4.9, 11, 1.8, 2.4, 0.1, "white_concrete"), ...plant(46, 15.4),
    // The street: the electrician's bench along the left glass, a lamp.
    box(0.8, 3.4, 18, 2.6, 0.7, 9, "spruce_planks"), ...[18.4, 25.6].map((w) => box(1.2, 2, w, 1.8, 1.4, 0.8, "dark_oak_planks")), ...lamp(46, 30, 9)
  ],
  // The warehouse, the road, three coffee machines.
  ayalito: () => [
    ...ground("polished_andesite"), ...ground("gray_concrete", 0, 20, 48, 9, 2), ...[2, 11, 20, 29, 38].map((u) => box(u, 2.15, 24.2, 5, 0.1, 0.6, "white_concrete")), ...wall("bricks", 0, 16, 12), ...wall("smooth_stone", 16, 32, 12), box(15.4, 2, 0, 1.2, 10, 12, "bricks"),
    ...[4, 8.4].flatMap((h) => [box(1, h, 1.2, 13, 0.6, 4, "spruce_planks")]), ...[1, 13.2].map((u) => box(u, 2, 1.2, 0.8, 9, 4, "dark_oak_planks")),
    ...[[2.2, 4.6, "barrel_side"], [5.6, 4.6, "brown_concrete"], [9.2, 4.6, "barrel_side"], [2.6, 9, "brown_concrete"], [6.4, 9, "barrel_side"], [10, 9, "brown_concrete"], [4, 2, "barrel_side"], [8, 2, "brown_concrete"]].map(([u, h, t]) => box(u, h, 1.8, 2.8, h === 2 ? 1.8 : 2.4, 2.8, t)),
    ...[22, 31, 40].flatMap((u) => [box(u - 2.8, 2, 1.6, 5.6, 9.6, 4.8, "red_concrete"), box(u - 2.2, 7.6, 6.4, 4.4, 3.2, 0.2, "shroomlight"), box(u - 1.4, 3.6, 6.4, 2.8, 2.8, 0.2, "black_concrete"), box(u - 0.4, 5.6, 6.5, 0.8, 0.8, 0.8, "iron_block"), box(u - 0.7, 3.6, 6.5, 1.4, 1.5, 1.3, "white_concrete"), box(u + 1.7, 5.4, 6.4, 0.6, 1.4, 0.3, "lime_concrete")]),
    ...plant(46, 17), ...lamp(18, 17.6, 9)
  ],
  // A room with a film on the wall, and a round table where they only talk.
  anilay: () => [
    ...ground("dark_oak_planks"), ...wall("purple_concrete", 0, 48, 13), ...wall("dark_oak_planks", 0, 48, 2.4, 1, 0.4), box(4.4, 4.6, 1, 23.2, 9.4, 0.5, "black_concrete"), box(30.6, 2, 0, 1, 10, 9, "dark_oak_planks"),
    ...[[8, 14, "red"], [14, 14, "cyan"], [20, 14, "orange"], [11, 20, "blue"], [17, 20, "lime"], [24, 20, "purple"]].map(([u, w, c]) => cushion(u, w, `${c}_concrete`)), box(34.6, 5.4, 10.6, 8, 0.7, 8, "spruce_planks"), box(38, 2, 14, 1.2, 3.4, 1.2, "dark_oak_planks"), box(37.6, 6.1, 13.6, 2, 1.8, 2, "gold_block"),
    ...[[33, 14.6], [44.4, 14.6], [38.6, 20.6]].flatMap(([u, w]) => stool(u, w)), ...[3.2, 8].map((h) => box(33, h, 1, 13, 0.5, 2.4, "spruce_planks")), ...Array.from({ length: 20 }, (_, i) => box(33.4 + (i % 10) * 1.25, i < 10 ? 3.7 : 8.5, 1.2, 1, 2.4 + (i * 7 % 4) * 0.35, 1.8, ["red", "orange", "lime", "cyan", "blue", "white"][(i * 5) % 6] + "_concrete")), ...lamp(29, 28, 7)
  ],
  // Black and gold: somebody asks, the machine makes a picture, it goes to the wall.
  montix: () => [
    ...ground("black_concrete"), ...[6, 42].map((u) => box(u, 2, 0, 0.5, 0.12, 32, "gold_block")), box(0, 2, 25, 48, 0.12, 0.5, "gold_block"), ...wall("black_concrete", 0, 48, 13), box(0, 14, 1, 48, 0.6, 0.4, "gold_block"),
    ...desk(3, 8, 9, "gray_concrete"), ...screen(5, 6.6, 8.4, 5, 3.2, "orange_concrete"), ...stool(7.5, 14.4, "gold_block"),
    box(19, 2, 3, 10, 1.4, 8, "gold_block"), box(19.8, 3.4, 3.6, 8.4, 8, 6.8, "obsidian"), box(19.4, 11.4, 3.2, 9.2, 1, 7.6, "gold_block"), box(21.4, 5, 10.4, 5.2, 5, 0.2, "purple_concrete"), box(20.6, 4.2, 10.3, 6.8, 0.6, 0.6, "gold_block"), box(20.6, 10, 10.3, 6.8, 0.6, 0.6, "gold_block"),
    ...[34, 40, 46].flatMap((u) => [box(u - 2.6, 5, 1, 5.2, 5.2, 0.5, "gold_block"), box(u - 2.1, 5.5, 1.5, 4.2, 4.2, 0.1, "black_concrete")]), ...plant(45, 28)
  ],
  // An agency: whoever writes from the site and whoever writes from Telegram end up in one conversation.
  ironlab: () => [
    ...ground("spruce_planks", 12, 0, 24), ...ground("polished_andesite", 0, 0, 12), ...ground("stone_bricks", 36, 0, 12), ...wall("white_concrete", 12, 24, 13), ...wall("bricks", 0, 12, 10), ...wall("stone_bricks", 36, 12, 7),
    box(11.4, 2, 0, 1.2, 7, 10, "dark_oak_planks"), box(35.4, 2, 0, 1.2, 7, 10, "dark_oak_planks"), ...desk(2, 6, 7), ...screen(3.4, 6.6, 6.4), ...stool(5.5, 12), box(39, 2, 8, 7, 1.8, 3, "dark_oak_planks"), box(39, 3.8, 7.4, 7, 2.2, 0.7, "dark_oak_planks"), ...lamp(46, 22),
    ...desk(14, 16, 7), ...screen(16, 6.6, 16.4), ...stool(17.5, 22), ...desk(27, 16, 7), ...screen(29, 6.6, 16.4), ...stool(30.5, 22),
    box(19, 4, 1, 10, 7, 0.5, "black_concrete"), box(19.5, 4.5, 1.5, 9, 6, 0.15, "light_blue_concrete"), ...[[20, 9, 4.4], [23.6, 7.6, 4.4], [20, 6.2, 5], [23.6, 4.9, 4.2]].map(([u, h, du], i) => box(u, h, 1.65, du, 0.9, 0.12, i % 2 ? "lime_concrete" : "white_concrete")),
    ...[15.4, 32.6].flatMap((u, i) => [box(u - 1.6, 8.4, 1, 3.2, 3.2, 0.4, "black_concrete"), box(u - 1.3, 8.7, 1.4, 2.6, 2.6, 0.1, "white_concrete"), box(u - 0.15, 10, 1.5, 0.3, 1.1, 0.1, "black_concrete"), box(u - (i ? 1 : 0), 9.9, 1.5, 1, 0.3, 0.1, "red_concrete")])
  ],
  // A pool one throws links into; what comes out is a film, a song, a picture.
  smari: () => [
    ...ground("cherry_planks"), box(17, 2, 9, 14, 2.6, 1.4, "dark_oak_planks"), box(17, 2, 21.6, 14, 2.6, 1.4, "dark_oak_planks"), box(17, 2, 10.4, 1.4, 2.6, 11.2, "dark_oak_planks"), box(29.6, 2, 10.4, 1.4, 2.6, 11.2, "dark_oak_planks"), box(18.4, 2, 10.4, 11.2, 1.8, 11.2, "blue_ice"),
    ...[[17.4, 9.4], [29.8, 9.4]].map(([u, w]) => box(u, 4.6, w, 0.8, 7.4, 0.8, "dark_oak_planks")), box(15, 12, 6, 18, 0.8, 6, "cyan_concrete"), box(15, 11.2, 11.6, 18, 0.8, 0.8, "white_concrete"), ...[16, 20, 24, 28].map((u) => box(u, 12.1, 6.1, 2, 0.8, 5.8, "white_concrete")), ...[4, 44].flatMap((u) => plant(u, 5)), ...cushion3(6, 26), ...lamp(45, 27, 8), ...wall("spruce_planks", 0, 48, 3)
  ],
  // On pause. The camera still looks at the cup, the screen is off, somebody has gone to sleep.
  kartext: () => [
    ...ground("spruce_planks"), ...wall("birch_planks", 0, 48, 12), box(3, 2, 2, 12, 9, 0.4, "white_concrete"), box(3, 2, 2.4, 12, 0.3, 7, "white_concrete"), box(6.6, 2.3, 4, 4.8, 2.6, 4, "quartz_block_side"), box(7.8, 4.9, 5, 2, 2.2, 2, "red_concrete"), box(9.8, 5.4, 5.6, 0.7, 1.2, 0.8, "red_concrete"),
    ...[[8.4, 17], [7.2, 19.4], [10.2, 19.4]].map(([u, w]) => box(u, 2, w, 0.6, 5, 0.6, "black_concrete")), box(7.6, 7, 16.6, 3, 2.2, 3, "black_concrete"), box(8.4, 7.5, 15.6, 1.4, 1.2, 1, "gray_concrete"),
    ...desk(20, 3, 9), ...screen(22.4, 6.6, 3.4, 4.4, 3, "gray_concrete"), ...stool(24.5, 9.6), box(20, 5.9, 4, 1.6, 2, 1.6, "terracotta"), ...[[18, 24], [21.4, 25], [19.4, 24.4]].map(([u, w], i) => box(u, i === 2 ? 5 : 2, w, 3, 3, 3, "barrel_top")),
    box(33, 2, 6, 12, 1.6, 7, "dark_oak_planks"), box(33, 3.6, 6, 12, 0.8, 7, "white_wool"), box(42.4, 4.4, 6.6, 2.4, 0.8, 5.8, "white_wool"), box(22, 9.8, 1, 5, 2.6, 0.4, "orange_concrete"), ...[23.4, 25].map((u) => box(u, 10.2, 1.4, 0.7, 1.8, 0.2, "white_concrete")), ...plant(45, 28)
  ]
};
function cushion3(u, w) { return [cushion(u, w, "cyan_concrete"), cushion(u + 6, w, "orange_concrete"), cushion(u + 30, w, "purple_concrete")]; }

// The glass around and over it, as a part of the same models: a block is one model. Only the gleam of the glass is drawn, its
// white rims would hide what is inside; the frame is dark wood.
const pane = (part) => ({ ...part, faces: Object.fromEntries(Object.entries(part.faces).map(([side, face]) => [side, { ...face, uv: [1.6, 1.6, 14.4, 14.4] }])) });
const glass = () => {
  const out = [], wood = "stripped_dark_oak_log";
  for (const u of [0, 16, 32]) out.push(pane(box(u, 2, 31.7, 16, 13.6, 0.2, "glass", ["south"])), pane(box(u, 2, 0.1, 16, 13.6, 0.2, "glass", ["north"])), ...[0, 16].map((w) => pane(box(u, 15.8, w, 16, 0.1, 16, "glass", ["up"]))), ...[-0.2, 31.2].flatMap((w) => [box(u, 15.2, w, 16, 1, 1, wood), box(u, 0, w, 16, 2.4, 1, wood)]));
  for (const w of [0, 16]) out.push(pane(box(0.1, 2, w, 0.2, 13.6, 16, "glass", ["west"])), pane(box(47.7, 2, w, 0.2, 13.6, 16, "glass", ["east"])), ...[-0.2, 47.2].flatMap((u) => [box(u, 15.2, w, 1, 1, 16, wood), box(u, 0, w, 1, 2.4, 16, wood)]));
  for (const [u, w] of [[-0.2, -0.2], [47.2, -0.2], [-0.2, 31.2], [47.2, 31.2]]) out.push(box(u, 0, w, 1, 16.2, 1, wood));
  // Two small paper lanterns on the front corners, the same on every case.
  for (const u of [-1, 46.4]) out.push(box(u, 16.2, 30.4, 2.6, 3.4, 2.6, "bone_block_side"), box(u - 0.5, 19.6, 29.9, 3.6, 0.8, 3.6, "dark_oak_planks"));
  return out;
};

export default function stands(map) {
  for (const [project, scene] of Object.entries(SCENES)) {
    const cells = Array.from({ length: 6 }, () => []);
    for (const part of [...scene(), ...glass()]) {
      const i = min(2, max(0, floor((part.from[0] + part.to[0]) / 32))), k = min(1, max(0, floor((part.from[2] + part.to[2]) / 32))), shift = ([u, h, w]) => [u - i * 16, h, w - k * 16];
      cells[k * 3 + i].push({ ...part, from: shift(part.from), to: shift(part.to) });
    }
    cells.forEach((elements, n) => map.define(`stand_${project}_${n}`, { textures: Object.fromEntries([...new Set(elements.flatMap((e) => Object.values(e.faces).map((f) => f.texture.slice(1))))].map((t) => [t, `block/${t}`])), elements }));
  }
  map.fill([-18, 50, 11], [-17, 52, 13], null); // a niche in the garden wall of Sorevis for the case of Kartext, off the west street
  for (const { project, at: [x, y, z], face: [fx, fz] } of STANDS) {
    const facing = fx > 0 ? "east" : fx < 0 ? "west" : fz > 0 ? "south" : "north", [rx, rz] = [fz, -fx];
    for (let i = 0; i < 3; i += 1) for (let k = 0; k < 2; k += 1) {
      const a = x + rx * (i - 1) + fx * k, c = z + rz * (i - 1) + fz * k;
      for (let h = 0; h < 3; h += 1) { const n = map.name(a, y + h, c); if (n && !/snow|carpet|grass|petals|litter|light|dandelion|poppy|bluet|daisy|tulip|cornflower|allium|fern|^spruce_wood$|leaves$/.test(n)) throw new Error(`${n} stands where the case of ${project} should: ${a}, ${y + h}, ${c}`); map.set(a, y + h, c, null); }
      map.set(a, y, c, k ? "dark_oak_planks" : "stripped_dark_oak_log[axis=y]");
      map.set(a, y + 1, c, `stand_${project}_${k * 3 + i}[facing=${facing}]`);
    }
    map.set(x + fx, y + 2, z + fz, "light[level=11]");
  }
  console.log(`  ${STANDS.length} glass cases`);
}
