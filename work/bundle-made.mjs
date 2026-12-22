// Build step after work/fetch-minecraft-assets.py: models of what the game draws as creatures (chests, shulker boxes, heads,
// banners, statues, pots), with the game's own pictures, and models whose pictures are not 16 wide (signs, shelves, the bed
// of straw). The world keeps one array of 16x16 pictures, so the parts these models show are cut out and laid side by side
// into such pictures: a sheet of 64x64 that shows a quarter of itself costs what it shows.
//
// Usage: node work/bundle-made.mjs
// Writes assets/minecraft/models/made.json { name: { elements, boxes } } and assets/minecraft/textures/block/made/<n>.png.
// A made/ model faces south, a cut/ one is the game's block/ of the same name. work/build-map.mjs puts them into the list of blocks for building by hand; nothing else uses them.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { COLOURS, PAINTINGS } from "../src/creative.js";

const MC = "assets/minecraft", OUT = `${MC}/textures/block/made`, PX = 16;
const SIDES = ["down", "up", "north", "south", "west", "east"];
const strip = (ref) => ref.replace(/^minecraft:/, "");

// ---------- Pictures cut and packed ----------
const pictures = new Map();
async function picture(path) {
  if (!pictures.has(path)) {
    const { data, info } = await sharp(`${MC}/textures/${path}.png`).toColourspace("srgb").ensureAlpha().raw({ depth: "uchar" }).toBuffer({ resolveWithObject: true });
    pictures.set(path, { data, w: info.width, h: info.height });
  }
  return pictures.get(path);
}
const tiles = []; // { data, holes, free: [[x, y, w, h]] }
const cuts = new Map(); // what a piece looks like -> where it lies, so that the same piece is stored once
/** Puts a piece (a whole number of pixels, 16 x 16 at most) into a tile: { tile, x, y }, or null if nothing of it can be seen. */
function lay({ data, w: W, h: H }, x0, y0, w, h) {
  const bits = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const from = (Math.min(H - 1, y0 + y) * W + Math.min(W - 1, x0 + x)) * 4;
    data.copy(bits, (y * w + x) * 4, from, from + 4);
  }
  let seen = false, holes = false;
  for (let i = 3; i < bits.length; i += 4) if (bits[i] > 0) seen = true; else holes = true;
  if (!seen) return null;
  const key = `${w}x${h}:${createHash("md5").update(bits).digest("hex")}`;
  if (cuts.has(key)) return cuts.get(key);
  // The tightest free place among the last tiles: things of one kind stay together, and far away, where pictures blur, near their like.
  let best = null;
  for (let t = Math.max(0, tiles.length - 24); t < tiles.length; t += 1) if (tiles[t].holes === holes) for (const [i, [, , fw, fh]] of tiles[t].free.entries()) {
    if (fw < w || fh < h) continue;
    const waste = Math.min(fw - w, fh - h) * 100 + fw * fh;
    if (!best || waste < best.waste) best = { t, i, waste };
  }
  if (!best) { tiles.push({ data: Buffer.alloc(PX * PX * 4), holes, free: [[0, 0, PX, PX]], sum: [0, 0, 0, 0] }); best = { t: tiles.length - 1, i: 0 }; }
  const tile = tiles[best.t], [[x, y, fw, fh]] = tile.free.splice(best.i, 1);
  if (fw - w > fh - h) tile.free.push([x + w, y, fw - w, fh], [x, y + h, w, fh - h]); else tile.free.push([x + w, y, fw - w, h], [x, y + h, fw, fh - h]);
  tile.free = tile.free.filter(([, , a, b]) => a > 0 && b > 0);
  for (let j = 0; j < h; j += 1) bits.copy(tile.data, ((y + j) * PX + x) * 4, j * w * 4, (j + 1) * w * 4);
  for (let i = 0; i < bits.length; i += 4) if (bits[i + 3]) { for (let k = 0; k < 3; k += 1) tile.sum[k] += bits[i + k]; tile.sum[3] += 1; }
  const at = { tile: best.t, x, y };
  cuts.set(key, at);
  return at;
}

// ---------- Faces cut into pieces of one tile ----------
// Corner order as in src/world.js.
const CORNERS = {
  down: [[0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 0, 1]], up: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]],
  north: [[1, 1, 0], [1, 0, 0], [0, 0, 0], [0, 1, 0]], south: [[0, 1, 1], [0, 0, 1], [1, 0, 1], [1, 1, 1]],
  west: [[0, 1, 0], [0, 0, 0], [0, 0, 1], [0, 1, 1]], east: [[1, 1, 1], [1, 0, 1], [1, 0, 0], [1, 1, 0]]
};
const neat = (v) => Math.round(v * 1e4) / 1e4;
const INSET = 0.02; // of a pixel: a neighbour in the tile never shows along an edge
/** An element whose faces hold { path, px: [u0, v0, u1, v1] in pixels of that picture, rotation } -> elements with pieces of tiles. */
async function carve({ from, to, faces, ...rest }) {
  const whole = {}, out = [];
  for (const [side, { path, px, rotation = 0, ...face }] of Object.entries(faces)) {
    const image = await picture(path), [u0, v0, u1, v1] = px, at = (i) => CORNERS[side][i].map((c, k) => (c ? to[k] : from[k]));
    const corner = (j) => at((j - rotation / 90 + 4) % 4), a = corner(0), down = corner(1).map((v, k) => v - a[k]), along = corner(3).map((v, k) => v - a[k]);
    // Along a picture: from the first pixel to the last in steps of whole tiles; a picture may lie the wrong way round.
    const steps = (p, q) => {
      const lo = Math.floor(Math.min(p, q) + 1e-4), hi = Math.ceil(Math.max(p, q) - 1e-4), list = [];
      for (let s = lo; s < hi; s += PX) { const e = Math.min(hi, s + PX), x = Math.max(s, Math.min(p, q)), y = Math.min(e, Math.max(p, q)); list.push({ pixel: s, size: e - s, x, y, share: p < q ? [(x - p) / (q - p), (y - p) / (q - p)] : [(p - y) / (p - q), (p - x) / (p - q)], back: p > q }); }
      return list;
    };
    for (const u of steps(u0, u1)) for (const v of steps(v0, v1)) {
      if (u.y - u.x < 1e-6 || v.y - v.x < 1e-6) continue;
      const spot = lay(image, u.pixel, v.pixel, u.size, v.size);
      if (!spot) continue;
      const span = ({ pixel, x, y, back }, base) => { const p = base + x - pixel + INSET, q = base + y - pixel - INSET; return back ? [q, p] : [p, q]; };
      const [U0, U1] = span(u, spot.x), [V0, V1] = span(v, spot.y);
      const piece = { ...face, texture: `block/made/${spot.tile}`, uv: [U0, V0, U1, V1].map(neat), ...(rotation ? { rotation } : {}) };
      if (u.share[0] < 1e-6 && u.share[1] > 1 - 1e-6 && v.share[0] < 1e-6 && v.share[1] > 1 - 1e-6) { whole[side] = piece; continue; }
      const p = a.map((c, k) => c + along[k] * u.share[0] + down[k] * v.share[0]), q = a.map((c, k) => c + along[k] * u.share[1] + down[k] * v.share[1]);
      out.push({ ...rest, from: p.map((c, k) => neat(Math.min(c, q[k]))), to: p.map((c, k) => neat(Math.max(c, q[k]))), faces: { [side]: piece } });
    }
  }
  if (Object.keys(whole).length) out.unshift({ ...rest, from: from.map(neat), to: to.map(neat), faces: whole });
  return out;
}

// ---------- The boxes of the game's creatures ----------
/**
 * A box of the game's code. uv: where its pictures begin; at, size: its corner and size; grow: how much larger on every side;
 * pose: [{ at: [x, y, z], turn: [x, y, z] in radians }], its own first, then those of what it hangs on.
 * placed: { scale, flip: [1, -1, -1], at } puts the model into the block. only: the sides to draw.
 */
function cuboid(sheet, { uv: [u, v], at: [x, y, z], size: [w, h, d], px = [w, h, d], grow = 0, mirror = false, pose = [], only = SIDES, cut = null }, { scale = 1, flip = [1, 1, 1], at: origin = [0, 0, 0] }) {
  const lo = [x - grow, y - grow, z - grow], hi = [x + w + grow, y + h + grow, z + d + grow], [W, H, D] = px;
  if (mirror) [lo[0], hi[0]] = [hi[0], lo[0]];
  const P = (a, b, c) => [a ? hi[0] : lo[0], b ? hi[1] : lo[1], c ? hi[2] : lo[2]];
  const p7 = P(0, 0, 0), p0 = P(1, 0, 0), p1 = P(1, 1, 0), p2 = P(0, 1, 0), p3 = P(0, 0, 1), p4 = P(1, 0, 1), p5 = P(1, 1, 1), p6 = P(0, 1, 1);
  const [f4, f5, f6, f7, f8, f9, f10, f11, f12] = [u, u + D, u + D + W, u + D + W + W, u + D + W + D, u + D + W + D + W, v, v + D, v + D + H];
  const list = { down: [[p4, p3, p7, p0], f5, f10, f6, f11], up: [[p1, p2, p6, p5], f6, f11, f7, f10], west: [[p7, p3, p6, p2], f4, f11, f5, f12], north: [[p0, p7, p2, p1], f5, f11, f6, f12], east: [[p4, p0, p1, p5], f6, f11, f8, f12], south: [[p3, p4, p5, p6], f8, f11, f9, f12] };
  // Where a corner is: the offsets of what it hangs on are added, the turns stay with the element.
  const shift = pose.reduce((sum, one) => sum.map((c, k) => c + (one.at?.[k] ?? 0)), [0, 0, 0]);
  const put = (p) => p.map((c, k) => origin[k] + flip[k] * scale * (c + shift[k]));
  const turns = [];
  let pivot = shift.slice();
  for (const one of pose) {
    const point = origin.map((c, k) => neat(c + flip[k] * scale * pivot[k]));
    (one.turn ?? []).forEach((angle, k) => { if (angle) turns.push({ origin: point, axis: "xyz"[k], angle: neat((angle * 180 / Math.PI) * flip[(k + 1) % 3] * flip[(k + 2) % 3]) }); });
    pivot = pivot.map((c, k) => c - (one.at?.[k] ?? 0));
  }
  const corners = [put(lo), put(hi)], from = [0, 1, 2].map((k) => Math.min(corners[0][k], corners[1][k])), to = [0, 1, 2].map((k) => Math.max(corners[0][k], corners[1][k])), faces = {};
  for (const [name, [points, u0, v0, u1, v1]] of Object.entries(list)) {
    if (!only.includes(name)) continue;
    const uvs = [[u1, v0], [u0, v0], [u0, v1], [u1, v1]], where = points.map((p) => put(p).map(neat));
    const k = { down: 1, up: 1, north: 2, south: 2, west: 0, east: 0 }[name], high = where[0][k] > (from[k] + to[k]) / 2 || (from[k] === to[k] && flip[k] * (/up|south|east/.test(name) ? 1 : -1) > 0);
    const side = [["west", "east"], ["down", "up"], ["north", "south"]][k][high ? 1 : 0];
    const [c0, c1, c2] = [0, 1, 2].map((i) => { const corner = CORNERS[side][i].map((c, n) => neat(c ? to[n] : from[n])); return uvs[where.findIndex((p) => p.every((c, n) => Math.abs(c - corner[n]) < 1e-3 || n === k))]; });
    faces[side] = c0[0] === c1[0] ? { path: sheet, px: [c0[0], c0[1], c2[0], c2[1]] } : { path: sheet, px: [c0[0], c2[1], c2[0], c0[1]], rotation: 90 };
  }
  const element = { from, to, faces, ...(turns.length ? { rotation: turns } : {}) };
  return cut ? trim(element, ...cut) : element;
}
// Only what lies between two heights: the lid of a box covers the top of its lower half.
function trim(element, lo, hi) {
  const [, y0] = element.from, [, y1] = element.to, faces = {};
  for (const [side, face] of Object.entries(element.faces)) {
    if (side === "up" || side === "down") { faces[side] = face; continue; }
    const [u0, v0, u1, v1] = face.px, v = (y) => v0 + (v1 - v0) * (y1 - y) / (y1 - y0); // corner 0 of a side is at its top
    faces[side] = { ...face, px: [u0, v(hi), u1, v(lo)] };
  }
  return { ...element, from: [element.from[0], lo, element.from[2]], to: [element.to[0], hi, element.to[2]], faces };
}

const made = {};
async function make(name, elements, boxes, extra = {}) {
  made[`made/${name}`] = { textures: {}, ...extra, elements: await elements.reduce(async (list, one) => [...await list, ...await carve(one)], []), ...(boxes ? { boxes } : {}) };
}
const plain = (path, from, to, sides) => ({ from, to, faces: Object.fromEntries(Object.entries(sides).map(([side, px]) => [side, { path, px }])) });
const AROUND = ["north", "south", "west", "east"];

// Chests: the lid covers the first pixel of the body. Two side by side share one picture each.
const chest = (sheet, part) => {
  const [x, w] = { single: [1, 14], right: [1, 15], left: [0, 15] }[part], but = { single: "", right: "east", left: "west" }[part], sides = SIDES.filter((side) => side !== but), here = {};
  const lock = { single: [7, 2], right: [15, 1], left: [0, 1] }[part];
  return [
    cuboid(sheet, { uv: [0, 19], at: [x, 0, 1], size: [w, 10, 14], only: sides.filter((side) => side !== "up"), cut: [0, 9] }, here),
    cuboid(sheet, { uv: [0, 0], at: [x, 9, 1], size: [w, 5, 14], only: sides }, here),
    cuboid(sheet, { uv: [0, 0], at: [lock[0], 7, 15], size: [lock[1], 4, 1], only: SIDES.filter((side) => side !== "north" && side !== but) }, here)
  ];
};
const CHESTS = { chest: "normal", trapped_chest: "trapped", ender_chest: "ender", copper_chest: "copper", exposed_copper_chest: "copper_exposed", weathered_copper_chest: "copper_weathered", oxidized_copper_chest: "copper_oxidized" };
for (const [name, sheet] of Object.entries(CHESTS)) {
  await make(name, chest(`entity/chest/${sheet}`, "single"), [[1, 0, 1, 15, 14, 15]]);
  if (name === "ender_chest") continue;
  await make(`${name}_left`, chest(`entity/chest/${sheet}_left`, "left"), [[0, 0, 1, 15, 14, 15]]);
  await make(`${name}_right`, chest(`entity/chest/${sheet}_right`, "right"), [[1, 0, 1, 16, 14, 15]]);
}
for (const colour of ["", ...COLOURS]) {
  const sheet = `entity/shulker/shulker${colour && `_${colour}`}`, here = { flip: [1, -1, -1], at: [8, 24, 8] };
  await make(`${colour && `${colour}_`}shulker_box`, [
    cuboid(sheet, { uv: [0, 28], at: [-8, 16, -8], size: [16, 8, 16], only: ["up", ...AROUND], cut: [0, 4] }, here), // upside down: its "up" is the floor
    cuboid(sheet, { uv: [0, 28], at: [-8, 16, -8], size: [16, 8, 16], grow: -0.04, only: AROUND, cut: [3, 8] }, here), // seen through the notches of the lid
    cuboid(sheet, { uv: [0, 0], at: [-8, 8, -8], size: [16, 12, 16], only: ["down", ...AROUND] }, here)
  ], [[0, 0, 0, 16, 16, 16]]);
}
// The cloth of a banner is white here, the world dyes it (tintindex): one picture for sixteen banners.
{
  const here = { scale: 2 / 3, flip: [1, -1, -1], at: [8, 0, 8] }, wood = "entity/banner_base", dyed = (element) => { for (const face of Object.values(element.faces)) face.tintindex = 0; return element; };
  const cloth = (at) => dyed(cuboid("entity/banner/base", { uv: [0, 0], at: [-10, 0, -2], size: [20, 40, 1], pose: [{ at, turn: [-0.0125 * Math.PI, 0, 0] }] }, here)); // hangs a hair away from its pole, as it does in no wind
  await make("banner", [cuboid(wood, { uv: [44, 0], at: [-1, -42, -1], size: [2, 42, 2] }, here), cuboid(wood, { uv: [0, 42], at: [-10, -44, -1], size: [20, 2, 2] }, here), cloth([0, -44, 0])], [[4, 0, 4, 12, 16, 12]]);
  await make("wall_banner", [cuboid(wood, { uv: [0, 42], at: [-10, -20.5, 9.5], size: [20, 2, 2] }, here), cloth([0, -20.5, 10.5])], [[0, 0, 0, 16, 12.5, 2]]);
}
// Heads, on the ground and on a wall.
{
  const HEAD = { uv: [0, 0], at: [-4, -8, -4], size: [8, 8, 8] };
  const HEADS = {
    skeleton_skull: ["entity/skeleton/skeleton", [HEAD]], wither_skeleton_skull: ["entity/skeleton/wither_skeleton", [HEAD]], creeper_head: ["entity/creeper/creeper", [HEAD]],
    zombie_head: ["entity/zombie/zombie", [HEAD, { ...HEAD, uv: [32, 0], grow: 0.25 }]], player_head: ["entity/player/wide/steve", [HEAD, { ...HEAD, uv: [32, 0], grow: 0.25 }]],
    piglin_head: ["entity/piglin/piglin", [
      { uv: [0, 0], at: [-5, -8, -4], size: [10, 8, 8] }, { uv: [31, 1], at: [-2, -4, -5], size: [4, 4, 1] }, { uv: [2, 4], at: [2, -2, -5], size: [1, 2, 1] }, { uv: [2, 0], at: [-3, -2, -5], size: [1, 2, 1] },
      { uv: [51, 6], at: [0, 0, -2], size: [1, 5, 4], pose: [{ at: [4.5, -6, 0], turn: [0, 0, -Math.PI / 6] }] }, { uv: [39, 6], at: [-1, 0, -2], size: [1, 5, 4], pose: [{ at: [-4.5, -6, 0], turn: [0, 0, Math.PI / 6] }] }
    ]],
    dragon_head: ["entity/enderdragon/dragon", [
      { uv: [176, 44], at: [-6, -1, -24], size: [12, 5, 16] }, { uv: [112, 30], at: [-8, -8, -10], size: [16, 16, 16] },
      { uv: [0, 0], at: [-5, -12, -4], size: [2, 4, 6], mirror: true }, { uv: [112, 0], at: [-5, -3, -22], size: [2, 2, 4], mirror: true }, { uv: [0, 0], at: [3, -12, -4], size: [2, 4, 6] }, { uv: [112, 0], at: [3, -3, -22], size: [2, 2, 4] },
      { uv: [176, 65], at: [-6, 0, -16], size: [12, 4, 16], pose: [{ at: [0, 4, -8], turn: [0.2, 0, 0] }] }
    ], 0.75, -7.986666]
  };
  for (const [name, [sheet, parts, scale = 1, lift = 0]] of Object.entries(HEADS)) {
    const high = -lift * 1, half = name === "piglin_head" ? 5 : 4, flip = [1, -1, -1]; // looks south
    await make(name, parts.map((part) => cuboid(sheet, part, { scale, flip, at: [8, high, 8] })), name === "dragon_head" ? [[2, 0, 2, 14, 14, 16]] : [[8 - half, 0, 4, 8 + half, 8, 12]]);
    await make(name.replace(/_(head|skull)$/, "_wall_$1"), parts.map((part) => cuboid(sheet, part, { scale, flip, at: [8, 4 + high, 4] })), name === "dragon_head" ? [[2, 4, 0, 14, 16, 12]] : [[8 - half, 4, 0, 8 + half, 12, 8]]);
  }
}
// Statues of the copper golem, in the four ways it can stand; boxes and turns as in the game's model of each pose.
{
  const G = -0.015, arm = (at, turn, hung) => [{ at, turn }, hung], thin = { uv: [37, 8], size: [2, 4, 2], grow: G }, ball = { uv: [37, 0], size: [4, 4, 4], grow: G };
  const head = (dy, dz, at) => [{ uv: [0, 0], at: [-4, dy, dz], size: [8, 5, 10], pose: [at] }, { uv: [56, 0], at: [-1, dy + 3, dz - 1], size: [2, 3, 2], pose: [at] }, { ...thin, at: [-1, dy - 4, dz + 4], pose: [at] }, { ...ball, at: [-2, dy - 8, dz + 3], pose: [at] }];
  const POSES = {
    standing: [
      { uv: [0, 15], at: [-4, -6, -3], size: [8, 6, 6], pose: [{ at: [0, -5, 0] }] }, ...head(-5, -5, { at: [0, -11, 0] }),
      { uv: [36, 16], at: [-3, -1, -2], size: [3, 10, 4], pose: [{ at: [-4, -11, 0] }] }, { uv: [50, 16], at: [0, -1, -2], size: [3, 10, 4], pose: [{ at: [4, -11, 0] }] },
      { uv: [0, 27], at: [-4, 0, -2], size: [4, 5, 4], pose: [{ at: [0, -5, 0] }] }, { uv: [16, 27], at: [0, 0, -2], size: [4, 5, 4], pose: [{ at: [0, -5, 0] }] }
    ],
    running: [
      { uv: [0, 15], at: [-4.02, -6.116, -3.5], size: [8, 6, 6], pose: arm([1.1, 0.1, 0.7], [0.1204, -0.0064, -0.0779], { at: [-1.064, -5, 0] }) }, ...head(-5.1, -5, { at: [-0.364, -10.6, -1.8] }),
      { uv: [36, 16], at: [-3.052, -1.11, -2.036], size: [3, 10, 4], pose: arm([0.7, -0.248, -1.62], [1.0036, 0, 0], { at: [-5.064, -11, 0] }) }, { uv: [50, 16], at: [0.032, -1.1, -2], size: [3, 10, 4], pose: arm([0.732, 0, 0], [-0.8715, -0.0535, -0.0449], { at: [2.936, -11, 0] }) },
      { uv: [0, 27], at: [-1.856, -0.1, -1.09], size: [4, 5, 4], pose: arm([1.048, 0, -0.9], [-0.8727, 0, 0], { at: [-3.064, -5, 0] }) }, { uv: [16, 27], at: [-2.088, -0.1, -2], size: [4, 5, 4], pose: arm([1, 0, 0], [0.7854, 0, 0], { at: [0.936, -5, 0] }) }
    ],
    sitting: [
      { uv: [0, 15], at: [-4, -3, -3.525], size: [8, 6, 6], pose: [{ at: [0, -3, 2.325] }] }, ...head(-3, -7.325, { at: [0, -9, 2.125] }),
      { uv: [36, 16], at: [-3.075, -0.9733, -1.9966], size: [3, 10, 4], pose: arm([0, 0.0893, 0.1198], [-1.0472, 0, 0], { at: [-4, -8.6, 0.525], turn: [0.4363, 0, 0] }) }, { uv: [50, 16], at: [0.075, -1.0443, -1.8997], size: [3, 10, 4], pose: arm([0, -0.0015, -0.0808], [-1.0472, 0, 0], { at: [4, -8.6, 0.625], turn: [0.4363, 0, 0] }) },
      { uv: [0, 27], at: [-2, 0.975, 0], size: [4, 5, 4], pose: arm([0.05, -1.9, 1.075], [-1.5708, 0, 0], { at: [-2.1, -2.1, -2.075] }) }, { uv: [16, 27], at: [-2, 0.975, 0], size: [4, 5, 4], pose: arm([0.05, -2, 1.075], [-1.5708, 0, 0], { at: [2, -2, -2.075] }) }
    ],
    star: [
      { uv: [0, 15], at: [-4, -6, -3], size: [8, 6, 6], pose: [{ at: [0, -5, 0] }] }, ...head(-5, -5, { at: [0, -11, 0] }),
      { uv: [36, 16], at: [-1.5, -5, -2], size: [3, 10, 4], pose: arm([1, 1, 0], [0, 0, 1.9199], { at: [-4, -11, 0] }) }, { uv: [50, 16], at: [-1.5, -5, -2], size: [3, 10, 4], pose: arm([-1, 1, 0], [0, 0, -1.9199], { at: [4, -11, 0] }) },
      { uv: [0, 27], at: [-2, -2.5, -2], size: [4, 5, 4], pose: arm([0.35, 2, 0.01], [0, 0, 0.2618], { at: [-3, -5, 0] }) }, { uv: [16, 27], at: [-2, -2.5, -2], size: [4, 5, 4], pose: arm([1.65, 2, 0], [0, 0, -0.2618], { at: [1, -5, 0] }) }
    ]
  };
  for (const age of ["", "exposed_", "weathered_", "oxidized_"]) for (const [pose, parts] of Object.entries(POSES))
    await make(`${age}copper_golem_statue_${pose}`, parts.map((part) => cuboid(`entity/copper_golem/${age}copper_golem`, part, { flip: [1, -1, -1], at: [8, 0, 8] })), [[3, 0, 3, 13, 14, 13]]);
}
{
  const pot = "entity/decorated_pot/decorated_pot_base", side = "entity/decorated_pot/decorated_pot_side", here = { flip: [1, -1, -1], at: [0, 37, 16] };
  await make("decorated_pot", [
    plain(side, [1, 0, 1], [15, 16, 15], Object.fromEntries(AROUND.map((one) => [one, [1, 0, 15, 16]]))), plain(pot, [1, 0, 1], [15, 16, 15], { up: [14, 13, 28, 27], down: [0, 13, 14, 27] }),
    cuboid(pot, { uv: [0, 5], at: [5, 20, 5], size: [6, 1, 6], grow: 0.2, only: AROUND }, here), cuboid(pot, { uv: [0, 0], at: [4, 17, 4], size: [8, 3, 8], grow: -0.1 }, here)
  ], [[1, 0, 1, 15, 16, 15]]);
}
await make("conduit", [cuboid("entity/conduit/base", { uv: [0, 0], at: [-3, -3, -3], size: [6, 6, 6] }, { at: [8, 8, 8] })], [[5, 5, 5, 11, 11, 11]]);
// Under the beam of the block's own model hangs the bell.
await make("bell", [cuboid("entity/bell/bell_body", { uv: [0, 0], at: [5, 6, 5], size: [6, 7, 6] }, {}), cuboid("entity/bell/bell_body", { uv: [0, 13], at: [4, 4, 4], size: [8, 2, 8] }, {})], [[4, 4, 4, 12, 13, 12]]);
// A cushion of 26.3: in the game it is no block, but it lies in a room like one.
for (const colour of COLOURS) await make(`${colour}_cushion`, [cuboid(`entity/cushion/${colour}_cushion`, { uv: [0, 0], at: [-8, -4, -8], size: [16, 4, 16], grow: -0.005 }, { flip: [1, -1, -1], at: [8, 0, 8] })], [[0, 0, 0, 16, 4, 16]]);
// Paintings: a plate a pixel thick on the wall behind, its middle where the game has it (an even number of blocks reaches
// further to the right and up), with the wood of its back on the edges.
for (const [size, names] of Object.entries(PAINTINGS)) for (const name of names.split(" ")) {
  const [w, h] = size.split("x").map(Number), x0 = -16 * Math.floor((w - 1) / 2), y0 = -16 * Math.floor((h - 1) / 2), x1 = x0 + w * 16, y1 = y0 + h * 16, wood = "painting/back";
  const across = (x) => plain(wood, [x, y0, 0], [x + 16, y1, 1], { up: [0, 0, 16, 1], down: [0, 15, 16, 16] }), along = (y) => plain(wood, [x0, y, 0], [x1, y + 16, 1], { west: [0, 0, 1, 16], east: [15, 0, 16, 16] });
  const back = (x, y) => plain(wood, [x, y, 0], [x + 16, y + 16, 1], { north: [0, 0, 16, 16] }), steps = (from, n) => Array.from({ length: n }, (_, i) => from + i * 16);
  await make(`${name}_painting`, [plain(`painting/${name}`, [x0, y0, 0], [x1, y1, 1], { south: [0, 0, w * 16, h * 16] }), ...steps(x0, w).map(across), ...steps(y0, h).map(along), ...steps(x0, w).flatMap((x) => steps(y0, h).map((y) => back(x, y)))], [[0, 0, 0, 16, 16, 1]]);
}

// ---------- Models of the game whose pictures are larger than a tile, and beds, which show a third of theirs ----------
const read = (name) => JSON.parse(readFileSync(`${MC}/models/${name}.json`, "utf8")), chain = (name) => { const list = []; for (let k = name; k && existsSync(`${MC}/models/${k}.json`); k = strip(read(k).parent ?? "")) list.push(read(k)); return list; };
const wide = new Map(); // picture of a block -> is it another size than a tile
async function odd(path) { if (!wide.has(path)) wide.set(path, existsSync(`${MC}/textures/${path}.png`) && (await picture(path)).w !== PX); return wide.get(path); }
const cutModels = [];
for (const file of readdirSync(`${MC}/models/block`).sort()) {
  const name = `block/${file.replace(/\.json$/, "")}`;
  if (!file.endsWith(".json") || /^block\/(lava|water|template_)/.test(name)) continue;
  const parts = chain(name), textures = Object.assign({}, ...parts.slice().reverse().map((m) => m.textures ?? {})), elements = parts.find((m) => m.elements)?.elements;
  if (!elements) continue;
  const resolve = (ref) => { let t = ref; for (let n = 0; n < 12 && (t?.sprite ?? t)?.startsWith("#"); n += 1) t = textures[(t.sprite ?? t).slice(1)]; return strip(t?.sprite ?? t ?? ""); };
  const used = [...new Set(elements.flatMap((e) => Object.values(e.faces ?? {}).map((face) => resolve(face.texture))))];
  if (!/_bed_(head|foot)$/.test(name) && !(await Promise.all(used.map(odd))).some(Boolean)) continue;
  const list = [];
  for (const { from, to, faces, rotation, shade } of elements) {
    const own = {};
    for (const [side, face] of Object.entries(faces ?? {})) {
      const path = resolve(face.texture), { w } = await picture(path), k = w / 16;
      const PROJECT = { down: (x, y, z) => [x, 16 - z], up: (x, y, z) => [x, z], north: (x, y) => [16 - x, 16 - y], south: (x, y) => [x, 16 - y], west: (x, y, z) => [z, 16 - y], east: (x, y, z) => [16 - z, 16 - y] }[side];
      const uv = face.uv ?? [...PROJECT(...CORNERS[side][0].map((c, i) => (c ? to[i] : from[i]))), ...PROJECT(...CORNERS[side][2].map((c, i) => (c ? to[i] : from[i])))];
      own[side] = { path, px: uv.map((v) => v * k), ...(face.rotation ? { rotation: face.rotation } : {}) };
    }
    list.push(...await carve({ from, to, faces: own, ...(rotation ? { rotation } : {}), ...(shade === false ? { shade } : {}) }));
  }
  made[`cut/${name.slice(6)}`] = { textures: {}, elements: list, boxes: elements.filter(({ rotation }) => ![rotation].flat().some((r) => r && r.angle % 90)).map(({ from, to }) => [...from.map((v, i) => Math.min(v, to[i])), ...to.map((v, i) => Math.max(v, from[i]))]).filter(([a, b, c, d, e, f]) => Math.min(d - a, e - b, f - c) > 0.5) };
  if (/_sign/.test(name)) made[`cut/${name.slice(6)}`].boxes = /wall_sign$/.test(name) ? [[0, 4.5, 0, 16, 12.5, 2]] : /wall_hanging/.test(name) ? [[0, 14, 6, 16, 16, 10], [1, 0, 7, 15, 10, 9]] : /hanging/.test(name) ? [[3, 0, 3, 13, 16, 13]] : [[4, 0, 4, 12, 16, 12]];
  cutModels.push(name);
}

// ---------- Written ----------
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const [i, { data, holes, sum }] of tiles.entries()) {
  // What is left of a tile gets the colour of the rest, or it would grow dark or thin from afar.
  for (let k = 0; k < data.length; k += 4) if (!data[k + 3]) { for (let c = 0; c < 3; c += 1) data[k + c] = sum[c] / sum[3]; data[k + 3] = holes ? 0 : 255; }
  await sharp(data, { raw: { width: PX, height: PX, channels: 4 } }).png({ compressionLevel: 9, palette: false }).toFile(`${OUT}/${i}.png`);
}
writeFileSync(`${MC}/models/made.json`, JSON.stringify(made));
const full = tiles.reduce((n, { free }) => n + 1 - free.reduce((a, [, , w, h]) => a + w * h, 0) / PX / PX, 0);
console.log(`${Object.keys(made).length} models of what is no plain block (${cutModels.length} cut from the game's), ${tiles.length} pictures, ${Math.round((full / tiles.length) * 100)} % of them used`);
