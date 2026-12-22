// Turns the imported Minecraft world into a few merged meshes: hidden faces are
// dropped, smooth light and corner shading are baked per vertex as the game does,
// and a winter pass covers everything open to the sky with snow.
import * as THREE from "three";
import { early, PAUSES, pause } from "./early.js";

const PX = 16;
const KINDS = ["solid", "cutout", "blend"];
const CHUNK = { solid: 26, cutout: 52 }; // a mesh costs time when it is first sent to the graphics card, so there are not too many
const isWhole = (box) => box.every((v) => Math.abs(v) === 0.5);
const DIRS = [[0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0]];
const SHADE = [0.5, 1, 0.8, 0.8, 0.6, 0.6];
const FACE_NAMES = ["down", "up", "north", "south", "west", "east"];
// Corner order of the game's own block renderer (counter-clockwise from outside).
const CORNERS = {
  down: [[0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 0, 1]],
  up: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]],
  north: [[1, 1, 0], [1, 0, 0], [0, 0, 0], [0, 1, 0]],
  south: [[0, 1, 1], [0, 0, 1], [1, 0, 1], [1, 1, 1]],
  west: [[0, 1, 0], [0, 0, 0], [0, 0, 1], [0, 1, 1]],
  east: [[1, 1, 1], [1, 0, 1], [1, 0, 0], [1, 1, 0]]
};
// Texture coordinates of a point (0..16) seen from each side.
const PROJECT = [
  (x, y, z) => [x, 16 - z], (x, y, z) => [x, z], (x, y) => [16 - x, 16 - y],
  (x, y) => [x, 16 - y], (x, y, z) => [z, 16 - y], (x, y, z) => [16 - z, 16 - y]
];
const rgb = (hex) => new THREE.Color(hex).toArray(); // linear
const TINT = { grass: rgb(0x80b497), foliage: rgb(0x60a17b), birch: rgb(0x80a755), spruce: rgb(0x619961), water: rgb(0x3938c9), cave: rgb(0x3f76e4), warm: rgb(0x7fc9d8), savanna: rgb(0xbfb755), lush: rgb(0x79c05a), lushleaf: rgb(0x59ae30), river: rgb(0x3f86d4), item: rgb(0x7cbd6b), litter: rgb(0x8f7a5a), ripe: rgb(0xe0c71c), dust: rgb(0x4b0000) }; // frozen outside, the usual blue in the mine, milky in the hot spring, clear under the glass of Genesis
const WHITE = [1, 1, 1];

const isPlant = (n) => /^(short_grass|tall_grass|fern|large_fern|dandelion|poppy|azure_bluet|oxeye_daisy|.*_tulip|cornflower|allium)$/.test(n);
const isGlass = (n) => /^glass$|_stained_glass$/.test(n);
const isPane = (n) => /glass_pane$/.test(n);
// Columns of bubbles are water that pushes up or pulls down.
const isWater = (n) => n === "water" || /^(bubble_column|(tall_)?seagrass$|kelp|sea_pickle$)/.test(n); // plants under water stand in it
const isFluid = (n) => /^(lava|water|bubble_column.*)$/.test(n);
const POOL = { tint: TINT.cave, emit: 0, liquid: "water", opaque: false }; // the water that a plant stands in
// Snow falls past these onto what is below them.
const isThin = (n) => /(^|_)bush$|_painting$|_fence$|_gate$|_wall$|_door$|_trapdoor$|torch$|_pane$|_bars$|^potted_|flower_pot|_carpet$|anvil|chest$|(^|_)lantern$|banner|rail$|_button$|^lever$|candle|campfire|chain$|_rod$|_head$|_skull$|dripstone$|amethyst_(cluster|bud)|lichen|^ladder$|vine|^cobweb$|hopper|cauldron|_bed$|^bell$|grindstone|lectern|stonecutter|brewing_stand|_sign$|^board|^bulb|^string|^wreath|^icicle|pressure_plate|coral|pickle|^barrel$|composter|_cake$|^cake$|scaffolding|^bed_|decorated_pot|^cup|^gift|^ball_|^screen|^cushion|^bowl$|^fish$|^globe$|^warning$|^pickaxes$|^scratcher$|^armor_stand$|^leaf_litter$|_petals$|^head_|^rug_|^present_|^deer$|^candy$|^chochin|^andon|^cloth_|^shoji|^kanban|^barber_pole$|^toro_|^onsen_|^bamboo$|^guide_/.test(n);
// Furniture of work/map/01-furniture-wa.mjs: no snow on it, and some of it is lit from inside.
const isFurniture = (n) => /^(wa|cloth_wa|mine|cup_mine|stand)_/.test(n);
const isLitFurniture = (n) => /^(wa_(andon|chochin|shoji_lit|vending_\w+_top)|mine_(lamp|helmets|stove|table)$|stand_)/.test(n);
const isCanopy = (n) => /_leaves$|^pink_wool$|_stained_glass$/.test(n);
// What roofs are laid with. Tiles are always a roof, timber and sandstone only high above the streets.
const isRoofing = (n, y) => (/^(red_)?nether_brick|^(cracked_)?deepslate_tile|^nether_wart_block$|^netherrack$/.test(n) && y > 52) || (/^(dark_oak|spruce|crimson|sandstone|smooth_sandstone|end_stone_brick|red_sandstone)_(stairs|slab|planks)$/.test(n) && y > 55);

// How much light a block gives, 0..15, as in the game.
function emission(name, props) {
  if (isLitFurniture(name)) return /^stand_/.test(name) ? 5 : /shoji|vending|helmets|table/.test(name) ? 9 : 12;
  if (/^screen/.test(name)) return 8;
  if (name === "bulb_star" || /^(chochin|andon|string_lamps|ny_lit_lamp|toro_)/.test(name)) return 14; // paper lanterns (work/map/01-wa.mjs, 01-street.mjs)
  if (/^guide_lamp/.test(name)) return 11; // the small lamp on top of a signpost (work/map/88-guides.mjs)
  if (/^bulb/.test(name)) return 7; // strings of lights (work/map), see `twinkle` in sky.js
  if (props?.lit === "false") return 0;
  if (/^cave_vines/.test(name)) return props?.berries === "true" ? 14 : 0;
  if (/candle/.test(name)) return props?.lit === "true" ? 3 * Number(props.candles ?? 1) : 0;
  if (/copper_bulb$/.test(name)) return props?.lit === "true" ? /oxidized/.test(name) ? 4 : /weathered/.test(name) ? 8 : /exposed/.test(name) ? 12 : 15 : 0;
  if (/^(redstone_lamp|.*furnace|smoker)$/.test(name)) return props?.lit === "true" ? (name === "redstone_lamp" ? 15 : 13) : 0;
  if (name === "sea_pickle") return 3 + 3 * Number(props?.pickles ?? 1); // in the game only under water; here it always glows
  if (/^(glowstone|sea_lantern|lava|lava_cauldron|lantern|\w*copper_lantern|respawn_anchor|jack_o_lantern|shroomlight|campfire|fire|beacon|conduit|end_portal|.*_froglight)$/.test(name)) return 15;
  if (/^redstone_(wall_)?torch$/.test(name)) return 7;
  if (/^soul_(wall_)?(torch|lantern|campfire|fire)$/.test(name)) return 10;
  if (/torch$|fire$|^end_rod$/.test(name)) return 14;
  return { nether_portal: 11, crying_obsidian: 10, ender_chest: 7, glow_lichen: 7, enchanting_table: 7, sculk_catalyst: 6, vault: 6, trial_spawner: 4, amethyst_cluster: 5, large_amethyst_bud: 4, medium_amethyst_bud: 2, small_amethyst_bud: 1, firefly_bush: 2, lucky_block: 5, magma_block: 3, brown_mushroom: 1, sculk_sensor: 1, calibrated_sculk_sensor: 1, brewing_stand: 1, dragon_egg: 1, end_portal_frame: 1 }[name] ?? 0;
}

// The dyes of old Japanese cloth, for the parts of the furniture that are marked for it; and mats that are still a little green.
const DYES = { indigo: 0x35507f, red: 0x9c352c, green: 0x5d6e42, ochre: 0xbf8a3c, brown: 0x70492f };

// What the game dyes its banners with (work/bundle-made.mjs has them white).
export const CLOTH = {
  white: 0xf9fffe, light_gray: 0x9d9d97, gray: 0x474f52, black: 0x1d1d21, brown: 0x835432, red: 0xb02e26, orange: 0xf9801d, yellow: 0xfed83d,
  lime: 0x80c71f, green: 0x5e7c16, cyan: 0x169c9c, light_blue: 0x3ab3da, blue: 0x3c44aa, purple: 0x8932b8, magenta: 0xc74ebd, pink: 0xf38baa
};

function tintFor(name, props) {
  const cloth = CLOTH[/^(\w+?)(?:_wall)?_banner$/.exec(name)?.[1]];
  if (cloth) return rgb(cloth);
  const dye = /^(?:tatami|\w+_wa)_(\w+?)(?:_|$)/.exec(name)?.[1];
  if (dye === "wa") return rgb(0xd9dfab);
  if (DYES[dye]) return rgb(DYES[dye]);
  if (name.startsWith("savanna_")) return TINT.savanna; // under the dome of Genesis it is another climate
  if (props?.lush) return /grass/.test(name) ? TINT.lush : TINT.lushleaf; // down in the cave it is never winter
  if (/^(grass_block|short_grass|tall_grass|fern|large_fern|bush|potted_fern|sugar_cane|pink_petals|wildflowers)$/.test(name)) return TINT.grass; // of the petals the stems
  if (name === "water_cauldron") return TINT.cave; // fetched from somewhere warmer
  if (isWater(name)) return props?.warm ? TINT.warm : props?.river ? TINT.river : TINT.water;
  if (name === "wreath") return TINT.spruce;
  if (/(cherry|azalea|pale_oak|poplar)_leaves$/.test(name)) return WHITE; // their pictures have their own colours
  if (name === "birch_leaves") return TINT.birch;
  if (name === "spruce_leaves") return TINT.spruce;
  if (/_leaves$|vine|^lily_pad$/.test(name)) return TINT.foliage;
  if (name === "leaf_litter") return TINT.litter;
  if (/^(melon|pumpkin)_stem$/.test(name)) return TINT.ripe;
  if (name === "redstone_wire") return TINT.dust;
  return WHITE;
}

// Cheap smooth noise for drifts, 0..1.
function noise(x, z, scale) {
  const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const fx = x / scale, fz = z / scale, ix = Math.floor(fx), iz = Math.floor(fz);
  const u = fx - ix, v = fz - iz;
  const a = hash(ix, iz) * (1 - u) + hash(ix + 1, iz) * u;
  const b = hash(ix, iz + 1) * (1 - u) + hash(ix + 1, iz + 1) * u;
  return a * (1 - v) + b * v;
}

// ---------- Textures: one array texture, one layer per 16x16 tile ----------

// How long a frame of a moving texture lasts (the game keeps this in .mcmeta files), in ticks; the rest take 2.
const FRAME_TICKS = { prismarine: 60, sea_lantern: 5, lantern: 8, magma: 8, campfire_log: 20, command_block: 10, blast_furnace: 10, smoker: 4, stem: 10, portal: 1 };

// The built site has the textures of all blocks in one picture (work/build-site.mjs), because 400 files took a phone
// seconds. list: the first tile of a texture and how many there are, 32 in a row.
/* global __BUILT__ */
export async function packedTiles(base, sheetName) {
  if (typeof __BUILT__ === "undefined") return () => null;
  const [list, sheet] = await Promise.all([
    early(`${base}/${sheetName}.json`).then((r) => { if (!r.ok) throw new Error(`no textures: ${r.status}`); return r.json(); }), image(`${base}/${sheetName}.png`)
  ]);
  const { data } = sheet.getContext("2d").getImageData(0, 0, sheet.width, sheet.height), row = sheet.width * 4;
  const cut = (i) => {
    const out = new Uint8ClampedArray(PX * PX * 4), from = Math.floor(i / 32) * PX * row + (i % 32) * PX * 4;
    for (let y = 0; y < PX; y += 1) out.set(data.subarray(from + y * row, from + y * row + PX * 4), y * PX * 4);
    return out;
  };
  return (path) => list[path] && Array.from({ length: list[path][1] }, (_, i) => cut(list[path][0] + i));
}

// The pictures of the blocks for building by hand (src/features/creative.js) are an array of their own, which comes when
// somebody is near the plot: a phone's array holds 2048 pictures, both together are more. Its layers count from here on, and
// the shader looks into the other array for them (src/sky.js).
export const MORE = 4096;
class TextureLayers {
  constructor(base, sheet = "blocks", first = 0) { this.base = base; this.sheet = sheet; this.first = first; this.info = new Map(); this.tiles = []; }

  add(name, tiles, alpha) {
    const info = { layer: this.first + this.tiles.length, frames: tiles.length, alpha };
    this.tiles.push(...tiles);
    this.info.set(name, info);
    return info;
  }

  async load(paths) {
    const packed = await packedTiles(this.base, this.sheet);
    const single = async (path) => {
      const canvas = await image(`${this.base}/${path}.png`);
      return Array.from({ length: Math.max(1, Math.floor(canvas.height / canvas.width)) }, (_, f) => tile(canvas, 0, f * canvas.width, canvas.width));
    };
    await Promise.all([...paths].map(async (path) => {
      const tiles = packed(path) ?? await single(path), frames = tiles.length;
      if (path === "block/lava_still") for (let f = frames - 2; f > 0; f -= 1) tiles.push(tiles[f]); // plays back and forth
      this.add(path, tiles, alphaClass(tiles[0])).frames += 256 * (Object.entries(FRAME_TICKS).find(([name]) => path.includes(name))?.[1] ?? 2);
    }));
  }

  pixels(tiles = this.tiles) {
    const size = PX * PX * 4, data = new Uint8Array(size * tiles.length);
    tiles.forEach((t, i) => data.set(bleed(t), i * size));
    return data;
  }

  texture() {
    const texture = new THREE.DataArrayTexture(this.pixels(), PX, PX, this.tiles.length);
    texture.format = THREE.RGBAFormat;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
    return texture;
  }
}

/** An array of one empty picture, until the real one is there: a shader may not be left without. */
export function emptyLayers() {
  const texture = new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1);
  texture.format = THREE.RGBAFormat; texture.needsUpdate = true;
  return texture;
}

export function image(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.width; c.height = img.height;
      c.getContext("2d", { willReadFrequently: true }).drawImage(img, 0, 0);
      resolve(c);
    };
    let tries = 0;
    img.onerror = () => { // the same patience as in early.js
      if (tries < PAUSES.length) pause(PAUSES[tries++]).then(() => { img.src = src; }); else reject(new Error(`no image ${src}`));
    };
    img.src = src;
  });
}

function tile(source, sx, sy, size) {
  const c = document.createElement("canvas");
  c.width = c.height = PX;
  const x = c.getContext("2d", { willReadFrequently: true });
  x.imageSmoothingEnabled = false;
  x.drawImage(source, sx, sy, size, size, 0, 0, PX, PX);
  return x.getImageData(0, 0, PX, PX).data;
}

function alphaClass(t) {
  let cut = false;
  for (let i = 3; i < t.length; i += 4) {
    if (t[i] > 0 && t[i] < 255) return "blend";
    if (t[i] === 0) cut = true;
  }
  return cut ? "cutout" : "solid";
}

// Gives see-through pixels the average colour so that mipmaps get no dark rims.
function bleed(t) {
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < t.length; i += 4) if (t[i + 3]) { r += t[i]; g += t[i + 1]; b += t[i + 2]; n += 1; }
  if (!n || n === PX * PX) return t;
  const out = new Uint8ClampedArray(t);
  for (let i = 0; i < t.length; i += 4) if (!t[i + 3]) { out[i] = r / n; out[i + 1] = g / n; out[i + 2] = b / n; }
  return out;
}

// A tile with another one over it in a colour (linear, as the block shader tints).
function painted(tile, over, tint) {
  const out = new Uint8ClampedArray(tile);
  for (let i = 0; i < out.length; i += 4) if (over[i + 3]) for (let k = 0; k < 3; k += 1) out[i + k] = 255 * ((over[i + k] / 255) ** 2.2 * tint[k]) ** (1 / 2.2);
  return out;
}

// Sixteen variants of a glass tile: the frame stays only on unconnected edges
// (bit 1 left, 2 right, 4 bottom, 8 top).
function glassTiles(base) {
  const at = (x, y) => (y * PX + x) * 4;
  const copy = (to, i, j) => { for (let k = 0; k < 4; k += 1) to[i + k] = base[j + k]; };
  const inner = new Uint8ClampedArray(base);
  const E = PX - 1;
  for (let i = 0; i < PX; i += 1) { copy(inner, at(i, 0), at(i, 1)); copy(inner, at(i, E), at(i, E - 1)); }
  for (let i = 0; i < PX; i += 1) { copy(inner, at(0, i), at(1, Math.min(E - 1, Math.max(1, i)))); copy(inner, at(E, i), at(E - 1, Math.min(E - 1, Math.max(1, i)))); }
  return Array.from({ length: 16 }, (_, mask) => {
    const t = new Uint8ClampedArray(inner);
    for (let i = 0; i < PX; i += 1) {
      if (mask & 1) copy(t, at(0, i), at(0, i));
      if (mask & 2) copy(t, at(E, i), at(E, i));
      if (mask & 4) copy(t, at(i, E), at(i, E));
      if (mask & 8) copy(t, at(i, 0), at(i, 0));
    }
    return t;
  });
}

// Chests and shulker boxes are entities in the game; cut their sheets into tiles.
async function entityTiles(layers, texturesBase) {
  const compose = (name, sheet, draws) => {
    const c = document.createElement("canvas"); c.width = c.height = PX;
    const x = c.getContext("2d", { willReadFrequently: true });
    for (const [sx, sy, w, h, dx, dy, flip] of draws) {
      x.save();
      if (flip) { x.translate(0, dy + h); x.scale(1, -1); x.drawImage(sheet, sx, sy, w, h, dx, 0, w, h); }
      else x.drawImage(sheet, sx, sy, w, h, dx, dy, w, h);
      x.restore();
    }
    layers.add(name, [x.getImageData(0, 0, PX, PX).data], "solid");
  };
  const [ender, shulker, normal] = await Promise.all(["entity/chest/ender", "entity/shulker/shulker_purple", "entity/chest/normal"].map((p) => image(`${texturesBase}/${p}.png`)));
  const chestSide = (sx) => [[sx, 33, 14, 10, 1, 6, true], [sx, 14, 14, 5, 1, 2, true]];
  compose("chest/top", ender, [[28, 0, 14, 14, 1, 1]]);
  compose("chest/front", ender, [...chestSide(42), [1, 1, 2, 4, 7, 5]]);
  compose("chest/side", ender, chestSide(0));
  compose("chest/oak_top", normal, [[28, 0, 14, 14, 1, 1]]);
  compose("chest/oak_front", normal, [...chestSide(42), [1, 1, 2, 4, 7, 5]]);
  compose("chest/oak_side", normal, chestSide(0));
  compose("shulker/top", shulker, [[16, 0, 16, 16, 0, 0]]);
  compose("shulker/side", shulker, [[0, 44, 16, 8, 0, 8], [0, 16, 16, 12, 0, 0]]);
  layers.add("lucky/side", [luckyTile()], "solid");
}

// The lucky block is not of the game: yellow, a light and a dark edge, a rivet in every corner and the question.
const QUESTION = [".WWWW.", "WW..WW", "WW..WW", "....WW", "...WW.", "..WW..", "..WW..", "......", "..WW..", "..WW.."];
function luckyTile() {
  const t = new Uint8ClampedArray(PX * PX * 4), white = (x, y) => QUESTION[y - 3]?.[x - 5] === "W";
  for (let y = 0; y < PX; y += 1) for (let x = 0; x < PX; x += 1) {
    const corner = (x === 2 || x === 13) && (y === 2 || y === 13), grain = ((x * 7 + y * 13 + x * y * 5) % 5) * 3 - 6;
    const colour = white(x, y) ? [255, 255, 250] : white(x - 1, y - 1) || corner ? [166, 98, 10] : y === 15 || x === 15 ? [176, 108, 14] : !y || !x ? [255, 226, 120] : [246 + grain, 190 + grain, 40 + grain];
    t.set([...colour, 255], (y * PX + x) * 4);
  }
  return t;
}
const box = (from, to, side, top, front = side) => ({
  elements: [{ from, to, faces: { up: { texture: top }, down: { texture: top }, north: { texture: front }, south: { texture: side }, west: { texture: side }, east: { texture: side } } }],
  textures: {}
});
const ENTITY_MODELS = {
  ender_chest: box([1, 0, 1], [15, 14, 15], "chest/side", "chest/top", "chest/front"),
  trapped_chest: box([1, 0, 1], [15, 14, 15], "chest/oak_side", "chest/oak_top", "chest/oak_front"),
  purple_shulker_box: box([0, 0, 0], [16, 16, 16], "shulker/side", "shulker/top"),
  chest: box([1, 0, 1], [15, 14, 15], "chest/side", "chest/top") // src/features/presents.js draws it, this is what one bumps into
};
const isMade = (part) => /^(made|cut)\//.test(part.model ?? ""); // drawn from a model of work/bundle-made.mjs, as on the plot
const FACING = { north: 0, east: 90, south: 180, west: 270 };

// ---------- Models -> quads ----------

function rotate(p, axis, degrees) {
  const a = (degrees * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), [x, y, z] = p;
  if (axis === "x") return [x, y * c - z * s, y * s + z * c];
  if (axis === "y") return [x * c + z * s, y, -x * s + z * c];
  return [x * c - y * s, x * s + y * c, z];
}

function nearestDir(v) {
  let best = 0, score = -Infinity;
  DIRS.forEach((d, i) => { const s = d[0] * v[0] + d[1] * v[1] + d[2] * v[2]; if (s > score) { score = s; best = i; } });
  return best;
}

// One model placed with the blockstate's x/y rotation -> quads centred on the cell.
function modelQuads({ elements, textures }, rx, ry, uvLock, lift) {
  const turn = (p) => rotate(rotate(p, "x", -rx), "y", -ry);
  const texture = (ref) => { let t = ref; for (let i = 0; i < 8 && t?.startsWith("#"); i += 1) t = textures[t.slice(1)]; return t?.replace("minecraft:", ""); };
  const quads = [];
  elements.forEach((element, order) => {
    const { from, to } = element, turns = [element.rotation].flat().filter(Boolean); // own models may turn about two axes
    for (const name of FACE_NAMES) {
      const face = element.faces?.[name];
      const tex = face && texture(face.texture);
      if (!tex) continue;
      const own = FACE_NAMES.indexOf(name);
      const uv = face.uv ?? [...PROJECT[own](...CORNERS[name][0].map((c, i) => (c ? to[i] : from[i]))), ...PROJECT[own](...CORNERS[name][2].map((c, i) => (c ? to[i] : from[i])))];
      const points = CORNERS[name].map((corner) => {
        let p = corner.map((c, i) => (c ? to[i] : from[i]) - 8);
        for (const r of turns) {
          const o = r.origin.map((v) => v - 8);
          let q = rotate(p.map((v, i) => v - o[i]), r.axis, r.angle);
          if (r.rescale) { const k = 1 / Math.cos((r.angle * Math.PI) / 180); q = q.map((v, i) => ("xyz"[i] === r.axis ? v : v * k)); }
          p = q.map((v, i) => v + o[i]);
        }
        return turn(p);
      });
      const e1 = points[1].map((v, i) => v - points[0][i]), e2 = points[2].map((v, i) => v - points[0][i]);
      const n = new THREE.Vector3().crossVectors(new THREE.Vector3(...e1), new THREE.Vector3(...e2)).normalize().toArray();
      const dir = nearestDir(n);
      const straight = Math.abs(n[0] * DIRS[dir][0] + n[1] * DIRS[dir][1] + n[2] * DIRS[dir][2]) > 0.999;
      // Overlay faces (grass sides) share the plane below them: lift them a hair.
      const raise = order && /overlay/.test(tex) ? 0.02 : 0;
      quads.push({
        pos: points.map((p) => p.map((v, i) => (v + n[i] * raise + (i === 1 ? lift : 0)) / PX)),
        uv: points.map((p, i) => {
          if (uvLock && straight) return PROJECT[dir](p[0] + 8, p[1] + 8, p[2] + 8).map((v) => v / PX);
          const j = (i + (face.rotation ?? 0) / 90) % 4;
          return [(j < 2 ? uv[0] : uv[2]) / PX, (j === 0 || j === 3 ? uv[1] : uv[3]) / PX];
        }),
        normal: n, dir, straight, tex,
        tint: face.tintindex !== undefined,
        shade: element.shade === false ? 1 : SHADE[dir],
        cull: face.cullface && !lift ? nearestDir(turn(DIRS[FACE_NAMES.indexOf(face.cullface)])) : -1
      });
    }
  });
  return quads;
}

// Parts of a model that lie in one plane, or almost, flicker against each other: the card cannot tell which is in front.
// The upper one cuts its place out of the lower one; if both are equally high, the smaller one is the upper.
// solid(quad): no holes in the picture; with holes it is lifted a hair instead. Parts turned in their plane or tilted
// (letters on a shelf, records in a crate, a board turned to the corner) cannot be cut: the lower one is lifted.
const NEAR_PLANE = 0.02, HAIR = 0.001, LIFT = 0.006;
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// Do two convex outlines in one plane overlap by more than a hair? Separating axes, the edges of both.
function overlaps(a, b) {
  for (const poly of [a, b]) for (let i = 0; i < poly.length; i += 1) {
    const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % poly.length], nx = y0 - y1, ny = x1 - x0, l = Math.hypot(nx, ny);
    if (l < 1e-9) continue;
    const span = (p) => p.map(([x, y]) => (x * nx + y * ny) / l), sa = span(a), sb = span(b);
    if (Math.min(Math.max(...sa), Math.max(...sb)) - Math.max(Math.min(...sa), Math.min(...sb)) < HAIR) return false;
  }
  return true;
}
function untangle(quads, solid) {
  const flat = new Map();
  const out = [];
  for (const [order, q] of quads.entries()) {
    const n = q.normal, high = dot3(n, q.pos[0]);
    if (q.pos.some((p) => Math.abs(dot3(n, p) - high) > 1e-4)) { out.push(q); continue; }
    const key = q.straight ? `d${q.dir}` : n.map((c) => Math.round(c * 500)).join();
    // Two directions in the plane: along the axes where it faces along one, else any pair at right angles to it.
    const axis = q.dir >> 1 === 0 ? 1 : q.dir >> 1 === 1 ? 2 : 0; // DIRS: y, z, x
    const side = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], s0 = new THREE.Vector3(...side).cross(new THREE.Vector3(...n)).normalize().toArray(), s1 = new THREE.Vector3(...n).cross(new THREE.Vector3(...s0)).toArray();
    const u = (axis + 1) % 3, v = (axis + 2) % 3, U = q.pos.map((p) => p[u]), V = q.pos.map((p) => p[v]);
    const r = [Math.min(...U), Math.min(...V), Math.max(...U), Math.max(...V)];
    const rect = q.straight && q.pos.every((p) => [r[0], r[2]].some((e) => Math.abs(p[u] - e) < 1e-4) && [r[1], r[3]].some((e) => Math.abs(p[v] - e) < 1e-4));
    const poly = q.pos.map((p) => [dot3(p, s0), dot3(p, s1)]);
    const area = Math.abs(poly.reduce((sum, [x, y], i) => sum + x * poly[(i + 1) % 4][1] - poly[(i + 1) % 4][0] * y, 0)) / 2;
    if (!flat.has(key)) flat.set(key, []);
    flat.get(key).push({ q, order, axis, u, v, r, rect, poly, high, area });
  }
  for (const list of flat.values()) {
    if (list.length === 1) { out.push(list[0].q); continue; }
    list.sort((a, b) => (Math.abs(a.high - b.high) > 0.0005 ? b.high - a.high : a.area - b.area || b.order - a.order));
    list.forEach((one, i) => {
      let pieces = [one.r], lift = 0;
      for (const up of list.slice(0, i)) {
        if (up.high - one.high > NEAR_PLANE) continue;
        if (!one.rect || !up.rect) { // turned or tilted: no cutting
          if (overlaps(one.poly, up.poly) && up.high - one.high < LIFT) lift = Math.max(lift, LIFT - (up.high - one.high));
          continue;
        }
        const cut = [Math.max(up.r[0], one.r[0]), Math.max(up.r[1], one.r[1]), Math.min(up.r[2], one.r[2]), Math.min(up.r[3], one.r[3])];
        if (cut[2] - cut[0] < HAIR || cut[3] - cut[1] < HAIR) continue;
        if (!solid(up.q)) { if (up.high - one.high < LIFT) lift = Math.max(lift, LIFT - (up.high - one.high)); continue; }
        // A hair of the lower one stays under the edge, or the sky would glitter through the seam.
        const [a, b, c, d] = cut.map((e, k) => (Math.abs(e - one.r[k]) < HAIR ? one.r[k] : e + (k < 2 ? HAIR : -HAIR)));
        pieces = pieces.flatMap(([x0, y0, x1, y1]) => {
          const x2 = Math.max(x0, a), x3 = Math.min(x1, c), y2 = Math.max(y0, b), y3 = Math.min(y1, d);
          if (x3 <= x2 || y3 <= y2) return [[x0, y0, x1, y1]];
          return [[x0, y0, x1, y2], [x0, y3, x1, y1], [x0, y2, x2, y3], [x3, y2, x1, y3]].filter(([m, n, o, p]) => o - m > 1e-5 && p - n > 1e-5);
        });
      }
      const { q, r, u, v, axis } = one;
      one.high -= lift; // the next ones are measured against where it is now: a row of records goes down step by step
      if (!lift && pieces.length === 1 && pieces[0] === r) { out.push(q); return; }
      if (!one.rect) { out.push({ ...q, pos: q.pos.map((p) => p.map((c, k) => c - lift * q.normal[k])) }); return; }
      const [A, B, , D] = q.pos, ab = [B[u] - A[u], B[v] - A[v]], ad = [D[u] - A[u], D[v] - A[v]], det = ab[0] * ad[1] - ab[1] * ad[0];
      for (const piece of pieces) {
        const pos = q.pos.map((p) => {
          const to = [...p];
          to[u] = Math.abs(p[u] - r[0]) < 1e-4 ? piece[0] : piece[2]; to[v] = Math.abs(p[v] - r[1]) < 1e-4 ? piece[1] : piece[3];
          to[axis] -= lift * Math.sign(q.normal[axis]);
          return to;
        });
        out.push({ ...q, pos, uv: pos.map((p) => {
          const x = p[u] - A[u], y = p[v] - A[v], s = (x * ad[1] - y * ad[0]) / det, t = (ab[0] * y - ab[1] * x) / det;
          return [0, 1].map((k) => q.uv[0][k] + s * (q.uv[1][k] - q.uv[0][k]) + t * (q.uv[3][k] - q.uv[0][k]));
        }) });
      }
    });
  }
  return out;
}

// Collision boxes of a model, in cell units around the centre. Also used by work/check-parkour.mjs.
export function modelBoxes(model, rx, ry, tall) {
  // What was cut to pieces says itself what one bumps into; a head that looks between two sides has the box of the nearest.
  const list = model.boxes ? model.boxes.map((b) => ({ from: b.slice(0, 3), to: b.slice(3) })) : model.elements, way = Math.round(ry / 90) * 90;
  return list.map(({ from, to }) => {
    const a = rotate(rotate(from.map((v) => v - 8), "x", -rx), "y", -way), b = rotate(rotate(to.map((v) => v - 8), "x", -rx), "y", -way);
    const whole = (v) => Math.round(v * 1e4) / 1e4 / PX; // turning leaves crumbs behind the comma
    const lo = a.map((v, i) => whole(Math.min(v, b[i]))), hi = a.map((v, i) => whole(Math.max(v, b[i])));
    if (tall) { lo[1] = -0.5; hi[1] = 1; } // fences and walls cannot be jumped
    return [...lo, ...hi];
  });
}
// What one points at of a plant: the game's box, [name, from its middle to its side, from, to], in pixels.
const PLANT_BOXES = [
  [/^(kelp|fire|soul_fire)$/, 8, 0, 9], [/^(kelp_plant|cobweb|pitcher_plant|(tall_grass|large_fern|tall_dry_grass|sunflower|lilac|rose_bush|peony|tall_seagrass))$/, 8, 0, 16], [/^(cave_vines|weeping_vines_plant)/, 7, 0, 16], [/^sweet_berry_bush$/, 7, 0, 16],
  [/^(wheat|carrots|potatoes|beetroots|nether_wart|torchflower_crop)$/, 8, 0, 14], [/^(melon|pumpkin)_stem$/, 1, 0, 16], [/^twisting_vines/, 4, 0, 15], [/^weeping_vines$/, 4, 9, 16], [/^pale_hanging_moss$/, 7, 2, 16], [/^hanging_roots$/, 6, 10, 16], [/^spore_blossom$/, 6, 13, 16],
  [/^(brown|red)_mushroom$/, 3, 0, 6], [/^(crimson|warped)_fungus$/, 4, 0, 9], [/^nether_sprouts$/, 6, 0, 3], [/^bamboo_sapling$/, 4, 0, 12], [/_sapling$|^mangrove_propagule$|^seagrass$/, 6, 0, 12], [/^sugar_cane$/, 6, 0, 16], [/_coral$/, 6, 0, 15], [/^cactus_flower$/, 7, 0, 12],
  [/^(short_grass|fern|dead_bush|bush|firefly_bush|short_dry_grass|red_shrub|(crimson|warped)_roots)$/, 6, 0, 13],
  [/^((golden_)?dandelion|torchflower|poppy|blue_orchid|allium|azure_bluet|\w+_tulip|oxeye_daisy|cornflower|wither_rose|lily_of_the_valley|(open|closed)_eyeblossom)$/, 3, 0, 10]
];
const SPIKES = { tip: [3, 0, 11], tip_merge: [3, 0, 16], frustum: [4, 0, 16], middle: [5, 0, 16], base: [6, 0, 16] }, BUDS = { amethyst_cluster: [5, 7], large_amethyst_bud: [5, 5], medium_amethyst_bud: [5, 4], small_amethyst_bud: [4, 3] };
function plantBox(name, props = {}) {
  const upright = (half, from, to) => [-half, from - 8, -half, half, to - 8, half].map((v) => v / PX);
  if (/^(pointed_dripstone|sulfur_spike)$/.test(name)) { const [half, from, to] = SPIKES[props?.thickness ?? "tip"]; return props?.vertical_direction === "down" ? upright(half, 16 - to, 16 - from) : upright(half, from, to); }
  if (BUDS[name]) { // out of the face it grows on
    const [half, long] = BUDS[name], way = { up: [1, 1], down: [1, -1], south: [2, 1], north: [2, -1], east: [0, 1], west: [0, -1] }[props?.facing ?? "up"], lo = [-half, -half, -half], hi = [half, half, half];
    [lo[way[0]], hi[way[0]]] = way[1] > 0 ? [-8, long - 8] : [8 - long, 8];
    return [...lo, ...hi].map((v) => v / PX);
  }
  const found = PLANT_BOXES.find(([names]) => names.test(name));
  return found ? upright(...found.slice(1)) : null;
}
// What one bumps into and stands on where the game has another box than the model: not on the flames of a campfire or the
// saw of a stonecutter, a little into soul sand. In pixels. Also used by the checks in work/.
const BUMPS = [
  [/^(soul_)?campfire$/, [0, 0, 0, 16, 7, 16]], [/^stonecutter$/, [0, 0, 0, 16, 9, 16]], [/^(repeater|comparator)$/, [0, 0, 0, 16, 2, 16]], [/^decorated_pot$/, [1, 0, 1, 15, 16, 15]],
  [/^(soul_sand|mud)$/, [0, 0, 0, 16, 14, 16]], [/^(honey_block|cactus)$/, [1, 0, 1, 15, 15, 15]], [/^enchanting_table$/, [0, 0, 0, 16, 12, 16]], [/^sculk_(sensor|shrieker)$|^calibrated_sculk_sensor$/, [0, 0, 0, 16, 8, 16]]
];
export const bumpOf = (name) => { const box = BUMPS.find(([names]) => names.test(name))?.[1]; return box ? [box.map((v) => (v - 8) / PX)] : null; };
// The pictures on the faces of every box of a model, in the order of modelBoxes().
function modelSkins({ elements, textures, boxes }) {
  if (boxes) return boxes.map(() => []);
  const texture = (ref) => { let t = ref; for (let i = 0; i < 8 && t?.startsWith("#"); i += 1) t = textures[t.slice(1)]; return t?.replace("minecraft:", ""); };
  return elements.map((element) => Object.values(element.faces ?? {}).map((face) => texture(face.texture)).filter(Boolean));
}

// ---------- The world ----------

// Snow on stairs that rise to the east, in the block above them: a layer on each of the two steps. Only the faces one can see.
const STAIR_SNOW = (() => {
  const layer = (from, to, sides) => ({ from, to, faces: Object.fromEntries(["up", ...sides].map((side) => [side, { texture: "block/snow" }])) });
  const high = ([x0, z0, x1, z1], sides) => layer([x0, 0, z0], [x1, 2, z1], sides), low = ([x0, z0, x1, z1], sides) => layer([x0, -8, z0], [x1, -6, z1], sides);
  const model = (...elements) => ({ elements, textures: {} });
  return {
    straight: (sides) => model(high([8, 0, 16, 16], ["west", ...sides]), low([0, 0, 8, 16], ["west", ...sides])),
    outer: () => model(high([8, 8, 16, 16], ["west", "north"]), low([0, 0, 8, 16], ["west", "north"]), low([8, 0, 16, 8], ["north"])),
    inner: () => model(high([8, 0, 16, 16], ["west"]), high([0, 8, 8, 16], ["north"]), low([0, 0, 8, 8], ["west", "north"]))
  };
})();

// Below this height the sky is never near: water that falls into the mine stays water.
const WINTER_FLOOR = 40;
// Above this height only places without a ray of daylight belong to the hollow of the island.
const ROOF = 49;

// Decoration the player walks through.
export const PASSABLE = /(_carpet$|_painting$|item_frame$|torch$|(corn|sun|torch|cactus_)flower|wildflower|^flower_|dandelion|poppy|orchid|allium|tulip|daisy|bluet|rose_bush|peony|lilac|sunflower|short_grass|^grass$|tall_grass|fern|sapling|sprout|(brown|red)_mushroom$|vines?(_plant)?$|^ladder$|wheat|carrots|potatoes|beetroots|(melon|pumpkin)_stem|sign|banner|lever|_button|^rail$|_rail$|pressure_plate|cobweb|sea_pickle|flower_pot|^bubble_column|^board|^bulb|^string|^wreath|^icicle|^cup|^gift|^ball_|^screen|^cushion|^bowl$|^fish$|^warning$|^pickaxes$|_petals$|wildflowers|leaf_litter|^onsen_(noren|geta|ropes|towels)|(^|_)bush$|_fungus$|(crimson|warped)_roots$|^sugar_cane$|dry_grass$|hanging_roots|spore_blossom|^small_dripleaf$|seagrass$|^kelp|_coral(_wall)?(_fan)?$|glow_lichen|sculk_vein|resin_clump|hanging_moss|pitcher_plant|eyeblossom|lily_of_the_valley|wither_rose|propagule|frogspawn|red_shrub|^nether_portal$|^(soul_)?fire$|redstone_wire|tripwire|_wart$)/;

/**
 * data (assets/imported/world.json, written by work/build-map.mjs):
 *   center, bounds { lo, hi }, palette [{ name, props, parts }], blocks [[x, y, z, palette index]],
 *   festive [[x, y, z, palette index or -1 for air]]: the New Year decorations, laid over the blocks,
 *   dynamic [{ id, at: [x, y, z] from the centre, states: { name: palette index }, initial }]: blocks that change,
 *   glow [[x, y, z, level]]: light in the open without a lamp, swept [[x, z]]: ground without snow, snowed [[x, z]]: a roof white all over,
 *   needs { state: palette index }: blocks only the features use, toggles [[index, index]]: doors and what they turn into.
 */
export async function createWorld({ data, baker, texturesBase, festive = true }) {
  const [ccx, ccy, ccz] = data.center;
  const pad = 2;
  const lo = data.bounds.lo.map((v, i) => v - data.center[i] - pad), hi = data.bounds.hi.map((v, i) => v - data.center[i] + pad);
  const [sx, sy, sz] = hi.map((v, i) => v - lo[i] + 1);
  const layerSize = sx * sz;
  const STEP = DIRS.map(([x, y, z]) => x + z * sx + y * layerSize);
  const index = (x, y, z) => (x - lo[0]) + (z - lo[2]) * sx + (y - lo[1]) * layerSize;
  const inside = (x, y, z) => x >= lo[0] && x <= hi[0] && y >= lo[1] && y <= hi[1] && z >= lo[2] && z <= hi[2];

  // Cells hold palette index + 1; 0 is air.
  const palette = data.palette.map(({ name, props, parts }) => ({ name, props, parts }));
  const cells = new Uint16Array(sx * sy * sz);
  for (const [x, y, z, p] of data.blocks) cells[index(x - ccx, y - ccy, z - ccz)] = p + 1;
  if (festive) for (const [x, y, z, p] of data.festive ?? []) cells[index(x - ccx, y - ccy, z - ccz)] = p + 1;
  const addType = (name, model, lift = 0) => palette.push({ name, props: null, parts: [{ model, x: 0, y: 0, lift }] });

  // ---- Winter ----
  const SNOW = [addType("snow", "block/snow_height2"), addType("snow", "block/snow_height4")];
  const SNOW_ON_SLAB = addType("snow", "block/snow_height2", -8);
  const SNOWY_GRASS = addType("grass_block", "block/grass_block_snow");
  const ICE = addType("ice", "block/ice");
  const heights = new Float32Array(layerSize).fill(-1e3); // top of the highest block, for snowfall
  const swept = new Set((data.swept ?? []).map(([x, z]) => x - ccx - lo[0] + (z - ccz - lo[2]) * sx));
  const snowed = new Set((data.snowed ?? []).map(([x, z]) => x - ccx - lo[0] + (z - ccz - lo[2]) * sx)); // map.snow() in work/build-map.mjs

  // Roofs: the snow lies in whole fields. It stays longer on the side that looks north, it has slid down from the ridge, and it
  // fills the hollows between the rows of tiles, which are laid one high, one low. tops: how high every roof is, for the way it rises.
  const tops = new Float32Array(layerSize).fill(NaN);
  for (let c = 0; c < layerSize; c += 1) {
    for (let y = hi[1] - 1; y > 52; y -= 1) {
      const type = cells[c + (y - lo[1]) * layerSize] && palette[cells[c + (y - lo[1]) * layerSize] - 1];
      if (!type || isThin(type.name) || isCanopy(type.name) || /^ny_/.test(type.name)) continue;
      if (isRoofing(type.name, y)) tops[c] = y + (/_stairs$/.test(type.name) ? 0.25 : /_slab$/.test(type.name) && type.props?.type === "bottom" ? 0 : 0.5);
      break;
    }
  }
  const roofAt = (x, z) => (x < lo[0] || x > hi[0] || z < lo[2] || z > hi[2] ? NaN : tops[x - lo[0] + (z - lo[2]) * sx]);
  const WAYS = { east: [1, 0], south: [0, 1], west: [-1, 0], north: [0, -1] };
  // Which way is up, from the roof two blocks around; null on a flat one.
  function rise(x, z) {
    const here = roofAt(x, z), slope = (dx, dz) => {
      const a = roofAt(x + dx * 2, z + dz * 2), b = roofAt(x - dx * 2, z - dz * 2), near = (h) => !Number.isNaN(h) && Math.abs(h - here) < 5;
      return near(a) && near(b) ? a - b : near(a) ? (a - here) * 2 : near(b) ? (here - b) * 2 : 0;
    };
    const gx = slope(1, 0), gz = slope(0, 1), size = Math.hypot(gx, gz);
    return size < 0.6 ? null : [gx / size, gz / size];
  }
  const once = (fn, known = new Map()) => (x, z) => { const c = x - lo[0] + (z - lo[2]) * sx; if (!known.has(c)) known.set(c, fn(x, z)); return known.get(c); };
  const lies = once((x, z) => !Number.isNaN(roofAt(x, z)) && field(x, z));
  const snowy = once((x, z) => lies(x, z) && Object.values(WAYS).filter(([dx, dz]) => lies(x + dx, z + dz)).length > 1); // no crumbs
  function field(x, z) {
    if (snowed.has(x - lo[0] + (z - lo[2]) * sx)) return true;
    const up = rise(x, z), n = noise(x + 40, z + 13, 8) * 0.8 + noise(x, z, 3) * 0.2;
    if (!up) return n > 0.4;
    let high = 0, h = roofAt(x, z); // steps to the ridge
    while (high < 7) { const next = roofAt(Math.round(x + up[0] * (high + 1)), Math.round(z + up[1] * (high + 1))); if (Number.isNaN(next) || next < h - 0.3 || next > h + 4) break; h = next; high += 1; }
    return high > 1 + noise(x + 7, z + 3, 4) * 2.5 && n < 0.44 + up[1] * 0.22 + Math.min(high, 6) * 0.03;
  }
  // How high the snow comes: level with the higher rows of tiles on both sides of a hollow.
  function level(x, z) {
    const here = roofAt(x, z), up = rise(x, z) ?? [0, 0], across = Math.abs(up[0]) >= Math.abs(up[1]) ? [0, 1] : [1, 0];
    let top = here;
    for (const s of [-1, 1]) { const px = x + across[0] * s, pz = z + across[1] * s, h = roofAt(px, pz); if (h > here && h - here < 1.1 && snowy(px, pz)) top = Math.max(top, h); }
    return top;
  }
  const roofSnow = new Map(), LEFT = { east: [0, -1], north: [-1, 0], west: [0, 1], south: [1, 0] };
  const layer = (key, own, y = 0) => { if (!roofSnow.has(key)) roofSnow.set(key, palette.push({ name: "snow", props: null, parts: [{ own: own(), x: 0, y }] })); return roofSnow.get(key); };
  function layOnRoof(type, i, x, y, z) {
    if (cells[i + layerSize] || emission(type.name, type.props) || /sandstone/.test(type.name) || !snowy(x, z)) return;
    if (/_stairs$/.test(type.name) && type.props?.half !== "top") {
      const shape = (type.props?.shape ?? "straight").split("_")[0], [dx, dz] = LEFT[type.props?.facing ?? "north"], turn = type.parts[0].y;
      const open = shape === "straight" ? [["north", 1], ["south", -1]].filter(([, s]) => !(Math.abs(roofAt(x + dx * s, z + dz * s) - y - 0.25) < 0.6 && snowy(x + dx * s, z + dz * s))).map(([side]) => side) : [];
      cells[i + layerSize] = layer(`${shape}${turn}${open}`, () => STAIR_SNOW[shape](open), turn);
      return;
    }
    // In sixteenths, from the floor of the block above the roof.
    const floor = y + 0.5, low = Math.round((roofAt(x, z) - floor) * 16), high = Math.round((level(x, z) - floor) * 16) + 2, sides = [];
    for (const [side, [dx, dz]] of Object.entries(WAYS)) {
      const h = roofAt(x + dx, z + dz), more = snowy(x + dx, z + dz), next = Number.isNaN(h) ? -99 : Math.round(((more ? level(x + dx, z + dz) : h) - floor) * 16) + (more ? 2 : 0);
      if (next >= high) continue;
      // Down the slope the front of a tile is covered as well, so that the field does not fall apart into squares.
      sides.push([side, Math.max(next, more && next >= high - 24 ? -32 : low)]);
    }
    cells[i + layerSize] = layer(`${low},${high},${sides}`, () => ({ textures: {}, elements: [
      { from: [0, low, 0], to: [16, high, 16], faces: { up: { texture: "block/snow" } } },
      ...sides.map(([side, from]) => { // a hair before the tile
        const [dx, dz] = WAYS[side], a = [dx > 0 ? 16 : 0, from, dz > 0 ? 16 : 0], b = [dx < 0 ? 0 : 16, high, dz < 0 ? 0 : 16], out = from < low ? 0.3 : 0;
        return { from: [a[0] + dx * out, a[1], a[2] + dz * out], to: [b[0] + dx * out, b[1], b[2] + dz * out], faces: { [side]: { texture: "block/snow", uv: [0, 0, 16, Math.min(16, high - from)] } } };
      })
    ] }));
  }
  for (let z = lo[2]; z <= hi[2]; z += 1) {
    for (let x = lo[0]; x <= hi[0]; x += 1) {
      let canopy = false;
      for (let y = hi[1] - 1; y >= WINTER_FLOOR; y -= 1) {
        const i = index(x, y, z);
        const type = cells[i] && palette[cells[i] - 1];
        if (!type) continue;
        const { name } = type;
        if (name === "wheat" && swept.has((x - lo[0]) + (z - lo[2]) * sx)) break;
        if (isPlant(name)) { if (!canopy || noise(x, z, 3) > 0.35) cells[i] = 0; continue; }
        const column = (x - lo[0]) + (z - lo[2]) * sx;
        if (heights[column] < -999) heights[column] = y + 0.5;
        // Things of the New Year street let it pass, its own roofs and the swept ways stay bare (work/map/01-street.mjs).
        if (/^ny_/.test(name)) continue;
        if (isRoofing(name, y)) { layOnRoof(type, i, x, y, z); break; }
        if (/^roof_/.test(name) || (y < 53 && swept.has(column) && !isThin(name) && !isCanopy(name) && !isWater(name))) break;
        if (isWater(name)) { if (!canopy && name === "water" && !type.props?.open && !type.props?.warm && !type.props?.river) cells[i] = ICE; break; }
        if (isThin(name) || isFurniture(name)) continue;
        const slab = /_slab$/.test(name) && type.props?.type === "bottom";
        // warm: swept, or so near to hot water that no snow stays on it (work/map/87-garden.mjs).
        const bare = type.props?.warm || isFluid(name) || emission(name, type.props) || /_stairs$|ice$|^snow|^magma_block$|^dirt_path$|^slime_block$/.test(name);
        if (!bare && !cells[i + layerSize]) {
          const n = noise(x, z, 5), fine = noise(x + 91, z + 17, 1.7);
          const keep = /glass$/.test(name) ? fine > 0.55 : name === "pink_wool" ? fine > 0.3 : name === "cherry_leaves" ? n > 0.5 : canopy ? n > 0.3 : true;
          if (keep) cells[i + layerSize] = slab ? SNOW_ON_SLAB : SNOW[!isCanopy(name) && n > 0.55 ? 1 : 0];
        }
        if (!isCanopy(name)) break;
        canopy = true;
      }
    }
  }
  const snowTypes = new Set([...SNOW, SNOW_ON_SLAB]);
  const grassTypes = new Set(palette.flatMap((t, i) => (t.name === "grass_block" ? [i + 1] : [])));
  for (let i = 0; i < cells.length - layerSize; i += 1) {
    if (grassTypes.has(cells[i]) && snowTypes.has(cells[i + layerSize])) cells[i] = SNOWY_GRASS;
  }

  // ---- Block types: quads, collision, textures ----
  const layers = new TextureLayers(texturesBase);
  await entityTiles(layers, texturesBase);
  const wanted = new Set(["block/water_still", "block/water_flow", "block/lava_still"]);
  // A kind of block made ready: its faces, what one bumps into, the pictures it needs (into `wanted`). models: of its parts,
  // merged with their parents. extend() uses it too.
  function prepare(type, models) {
    const { name } = type;
    type.glass = isGlass(name); type.pane = isPane(name); type.fluid = isFluid(name);
    type.emit = emission(name, type.props);
    type.paper = /^toro_/.test(name) ? /froglight/ : null; // of a stone lantern only the window shines
    type.liquid = isWater(name) || type.props?.waterlogged === "true" ? "water" : type.fluid ? name : null;
    type.tint = tintFor(name, type.props);
    if (type.glass || type.pane) wanted.add(type.tex = `block/${name.replace(/_pane$/, "")}`);
    type.quads = []; type.boxes = []; type.skins = []; // skins: the pictures on each box, for sightBox()
    const tall = type.tall = /_fence$|_wall$|_fence_gate$/.test(name);
    for (const [i, part] of type.parts.entries()) {
      let model = isMade(part) ? null : ENTITY_MODELS[name], { x, y } = part;
      if (model) y = FACING[type.props?.facing] ?? 0;
      else model = part.own ?? models[i];
      type.boxes.push(...modelBoxes(model, x, y, tall));
      if (tall) (type.outline ??= []).push(...modelBoxes(model, x, y, false)); // what one points at: the shape, not the 1.5 one bumps into
      type.skins.push(...modelSkins(model));
      if (!type.glass && !type.pane && !type.fluid && (name !== "chest" || isMade(part))) type.quads.push(...modelQuads(model, x, y, /_(stairs|wall|fence)$/.test(name) && name !== "bamboo_fence", part.lift ?? 0));
    }
    if (name.startsWith("savanna_")) type.boxes.length = 1; // the ground; nobody gets caught in its grass
    const plant = !type.parts.some((part) => part.own) && plantBox(name, type.props); // two crossed planes are hard to point at
    if (plant) { type.outline = [plant]; if (!PASSABLE.test(name) || /^cave_vines/.test(name)) { type.boxes = [plant]; type.skins = [[]]; } }
    const bump = bumpOf(name);
    if (bump) { type.shape = type.boxes; if (!type.boxes.some(isWhole)) type.outline ??= type.boxes; type.boxes = bump; type.skins = [[]]; } // seen and pointed at as it is drawn
    if (/^guide_sign/.test(name)) type.boxes = []; // the arrows of a signpost are turned; the feature that writes on them makes them clickable
    for (const q of type.quads) if (!layers.info.has(q.tex)) wanted.add(q.tex);
  }
  for (const type of palette) prepare(type, await Promise.all(type.parts.map((part) => (part.own || (ENTITY_MODELS[type.name] && !isMade(part)) ? null : baker.model(part.model)))));
  await layers.load(wanted);
  let more = null; // the second array, see extend()
  const tileAt = (layer) => (layer >= MORE ? more.tiles[layer - MORE] : layers.tiles[layer]);
  // The grass on the side of a block is a second face in the same plane, which flickers from afar: paint it on.
  const painting = layers.info.has("block/grass_block_side_overlay");
  const FOR_ITEMS = "block/grass_block_side@"; // the same in the green a slot and the hand have in the game, whatever grows here in the cold
  const paint = (type) => { if (painting && type.quads.some((q) => /side_overlay/.test(q.tex))) type.quads = type.quads.filter((q) => !/side_overlay/.test(q.tex)).map((q) => (q.tex === "block/grass_block_side" ? { ...q, tex: "block/grass_block_side#" } : q)); };
  if (painting) {
    const tileOf = (name) => layers.tiles[layers.info.get(name).layer];
    layers.add("block/grass_block_side#", [painted(tileOf("block/grass_block_side"), tileOf("block/grass_block_side_overlay"), TINT.grass)], "solid");
    for (const type of palette) paint(type);
  }
  const full = new Map(); // quad's picture and its part of it -> no holes
  const solid = ({ tex, uv }) => {
    const us = uv.map((p) => p[0]), vs = uv.map((p) => p[1]), part = [Math.min(...us), Math.min(...vs), Math.max(...us), Math.max(...vs)], key = `${tex}|${part}`;
    if (!full.has(key)) {
      const info = layers.info.get(tex), tile = tileAt(info.layer);
      let whole = info.alpha !== "blend";
      for (let y = Math.max(0, Math.floor(part[1] * PX + 0.01)); whole && y < Math.min(PX, part[3] * PX - 0.01); y += 1) for (let x = Math.max(0, Math.floor(part[0] * PX + 0.01)); x < Math.min(PX, part[2] * PX - 0.01); x += 1) if (tile[(y * PX + x) * 4 + 3] < 128) { whole = false; break; }
      full.set(key, whole);
    }
    return full.get(key);
  };
  // What a kind is once its pictures are there: whole or not, what stops light, what one walks through.
  function finish(type) {
    if (type.quads.length > 1) type.quads = untangle(type.quads, solid);
    if (type.glass || type.pane) type.ctm = layers.info.get(`${type.tex}#`) ?? layers.add(`${type.tex}#`, glassTiles(tileAt(layers.info.get(type.tex).layer)), "blend");
    const cube = (type.shape ?? type.boxes).some(isWhole);
    type.cube = cube && !type.pane && !type.fluid;
    type.opaque = type.cube && !type.glass && type.quads.every((q) => /overlay/.test(q.tex) || layers.info.get(q.tex).alpha === "solid");
    type.shadesCorners = type.cube && !type.glass && type.name !== "ice";
    type.stopsLight = type.opaque || /_slab$|_stairs$/.test(type.name);
    type.leaves = type.name.endsWith("_leaves");
    type.solid = !type.fluid && type.name !== "snow" && !isPlant(type.name) && !PASSABLE.test(type.name);
  }
  for (const type of palette) finish(type);
  const at = (i) => (cells[i] ? palette[cells[i] - 1] : null);

  const glow = new Map((data.glow ?? []).map(([x, y, z, level]) => [index(x - ccx, y - ccy, z - ccz), level])); // cell -> level

  // ---- Light: the game's flood fill, 15 levels, separately for sky and lamps ----
  let dimming = new Uint8Array(palette.length + 1); // what a step into this block costs; 16: no light gets in
  palette.forEach((type, i) => { dimming[i + 1] = type.stopsLight ? 16 : type.leaves ? 1 : 0; });
  const flood = (seed) => {
    const light = new Uint8Array(cells.length);
    const levels = Array.from({ length: 16 }, () => []);
    const put = (i, level) => { if (level > light[i]) { light[i] = level; levels[level].push(i); } };
    seed(put);
    for (let level = 15; level > 1; level -= 1) {
      for (const i of levels[level]) {
        if (light[i] !== level) continue;
        const x = i % sx, z = Math.floor((i % layerSize) / sx), y = Math.floor(i / layerSize);
        for (let d = 0; d < 6; d += 1) { // this runs millions of times
          const way = DIRS[d], a = x + way[0], b = y + way[1], c = z + way[2];
          if (a < 0 || a >= sx || b < 0 || b >= sy || c < 0 || c >= sz) continue;
          const j = i + STEP[d], cost = dimming[cells[j]];
          if (cost < 16 && light[j] < level - 1) put(j, level - 1 - cost);
        }
      }
    }
    // Slabs and stairs stop light but have visible faces inside their own cell.
    for (let i = layerSize; i < cells.length - layerSize; i += 1) {
      const type = at(i);
      if (type?.stopsLight && !type.opaque) light[i] = Math.max(light[i], ...STEP.map((s) => light[i + s]));
    }
    return light;
  };
  const sky = flood((put) => {
    for (let c = 0; c < layerSize; c += 1) {
      let level = 15;
      for (let y = sy - 1; y >= 0 && level > 0; y -= 1) {
        const i = c + y * layerSize, type = at(i);
        if (type?.stopsLight) break;
        if (type?.leaves) level -= 1;
        if (level > 0) put(i, level);
      }
    }
  });
  const lamp = flood((put) => {
    for (let i = 0; i < cells.length; i += 1) { const e = at(i)?.emit; if (e) put(i, e); }
    for (const [i, level] of glow) if (!at(i)?.stopsLight) put(i, level);
  });
  const lightAt = (x, y, z) => {
    const [a, b, c] = [Math.round(x), Math.round(y), Math.round(z)];
    return inside(a, b, c) ? [sky[index(a, b, c)] / 15, lamp[index(a, b, c)] / 15] : [1, 0];
  };

  // Light and corner shading at one vertex: the four cells in front of the face,
  // weighted by distance (at a block corner that is the plain average).
  const out = [0, 0, 0], own = [0, 0, 0], cell = [0, 0, 0], blocked = [false, false, false, false], idx = [0, 0, 0, 0]; // used again for every vertex
  const sample = (p, q, bx, by, bz) => {
    own[0] = bx; own[1] = by; own[2] = bz;
    if (!q.straight) { const i = index(bx, by, bz); out[0] = sky[i] / 15; out[1] = lamp[i] / 15; out[2] = 1; return; }
    const a = q.dir >> 1, axis = a === 0 ? 1 : a === 1 ? 2 : 0; // down/up -> y, north/south -> z, west/east -> x
    const b = (axis + 1) % 3, c = (axis + 2) % 3;
    cell[axis] = Math.floor(p[axis] + 0.5 + 0.01 * DIRS[q.dir][axis]);
    const b0 = Math.floor(p[b]), c0 = Math.floor(p[c]), fb = p[b] - b0, fc = p[c] - c0;
    for (let k = 0; k < 4; k += 1) {
      cell[b] = b0 + (k & 1); cell[c] = c0 + (k >> 1);
      idx[k] = inside(cell[0], cell[1], cell[2]) ? index(cell[0], cell[1], cell[2]) : -1;
      blocked[k] = idx[k] >= 0 && Boolean(at(idx[k])?.shadesCorners);
    }
    const diagonal = (b0 + 1 === own[b] ? 0 : 1) + (c0 + 1 === own[c] ? 0 : 2);
    if (fb && fc && blocked[diagonal ^ 1] && blocked[diagonal ^ 2]) blocked[diagonal] = true;
    let s = 0, l = 0, ao = 0, w = 0;
    for (let k = 0; k < 4; k += 1) {
      const weight = (k & 1 ? fb : 1 - fb) * (k >> 1 ? fc : 1 - fc);
      if (!weight) continue;
      ao += weight * (blocked[k] ? 0.2 : 1);
      if (blocked[k]) continue;
      s += weight * (idx[k] < 0 ? 15 : sky[idx[k]]); l += weight * (idx[k] < 0 ? 0 : lamp[idx[k]]); w += weight;
    }
    if (w < 0.01) { const i = index(bx, by, bz); s = sky[i]; l = lamp[i]; w = 1; }
    out[0] = s / w / 15; out[1] = l / w / 15; out[2] = ao;
  };

  // ---- What lies under the plaza: the mine, the caves, the shafts ----
  // Everything that faces them gets meshes of its own, so that only the half of the island one is in has to be drawn.
  const under = new Uint8Array(cells.length), mouths = [];
  {
    const queue = [index(0, 10, -10)], lid = index(lo[0], ROOF, lo[2]);
    for (const [x, y, z] of data.deeps ?? []) queue.push(index(x - data.center[0], y - data.center[1], z - data.center[2]));
    for (const i of queue) under[i] = 1;
    while (queue.length) {
      const i = queue.pop();
      if (i % sx === 0 || i % sx === sx - 1) { console.warn("the mine is open to the sky somewhere"); under.fill(0); mouths.length = 0; break; }
      for (const step of STEP) {
        const j = i + step;
        const t = at(j);
        if (j < 0 || under[j] || t?.stopsLight || t?.glass) continue;
        if (j >= lid && sky[j]) { // daylight comes in here: an opening
          if (under[j] !== 2) mouths.push([j % sx + lo[0], Math.floor(j / layerSize) + lo[1], Math.floor((j % layerSize) / sx) + lo[2], sky[j]]);
          under[j] = 2; continue;
        }
        under[j] = 1; queue.push(j);
      }
    }
  }
  // Air does not get into stairs and slabs, but the wall behind them can be seen past them.
  for (let pass = 0; pass < 3; pass += 1) {
    const beside = [];
    for (let i = layerSize; i < cells.length - layerSize; i += 1) if (cells[i] && !under[i] && !at(i).opaque && STEP.some((step) => under[i + step] === 1)) beside.push(i);
    for (const i of beside) under[i] = 1;
  }
  const isUnder = (q, type, i) => {
    if (type.opaque) return under[i + STEP[q.dir]] === 1;
    return under[i] === 1 || STEP.some((step) => under[i + step] === 1);
  };

  // ---- Meshing ----
  let builders = new Map();
  let whole = false; // all into one mesh per kind
  const builder = (kind, below, x, y, z) => {
    const size = CHUNK[kind], part = (v) => Math.floor(v / size); // see-through faces are sorted together, so they are not cut up
    const chunk = whole || !size ? 0 : (part(x - lo[0]) * 64 + part(y - lo[1])) * 64 + part(z - lo[2]);
    const key = (chunk * 2 + (below && !whole ? 1 : 0)) * 4 + KINDS.indexOf(kind);
    if (!builders.has(key)) builders.set(key, Object.assign(new Builder(), { kind, under: !whole && below }));
    return builders.get(key);
  };
  const ao = [0, 0, 0, 0], p = [0, 0, 0];
  // Models reach into the cells around them and lie against their sides, so two of them, or a model and a wall, may
  // share a plane: a map on the wall, snow on a beam, the beams of a gate, the leaves of an azalea against the rock.
  // Everything but whole opaque blocks (and glass and water, which keep no depth) is drawn a hair nearer to the eye, and
  // never by the same hair as any of its 26 neighbours, so one of the two always wins (sky.js, aTint.a).
  const lean = (type, x, y, z) => (type.opaque || type.glass || type.pane || type.fluid || type.liquid ? 0 : 1 + ((x + 2 * y + 4 * z) & 7));
  const emit = (q, info, type, x, y, z, wave = 0, variant = 0) => {
    const b = builder(info.alpha, isUnder(q, type, index(x, y, z)), x, y, z), bias = lean(type, x, y, z);
    b.grow();
    for (let k = 0; k < 4; k += 1) {
      const corner = q.pos[k];
      p[0] = corner[0] + x; p[1] = corner[1] + y; p[2] = corner[2] + z;
      sample(p, q, x, y, z);
      ao[k] = out[2] + (out[0] + out[1]) * 0.01;
      b.vertex(p, q.normal, q.uv[k], info.layer + variant, variant ? 1 : info.frames, wave, type.paper && !type.paper.test(q.tex) ? 0 : type.emit, out, q.shade, q.tint ? type.tint : WHITE, bias);
    }
    b.quad(ao[0] + ao[2] < ao[1] + ao[3], index(x, y, z));
  };

  function draw(type, i, x, y, z) {
    if (type.glass) glassBlock(type, i, x, y, z);
    else if (type.pane) glassPane(type, i, x, y, z);
    else if (type.fluid) fluid(type, i, x, y, z);
    else {
      if (type.liquid) fluid(POOL, i, x, y, z);
      type.wave ??= type.leaves ? 1 : isPlant(type.name) ? 2 : type.name === "ice" ? 3 : 0;
      type.blinks ??= /^bulb/.test(type.name);
      // Every bulb blinks in its own rhythm, neighbours never together.
      const blink = type.blinks ? 4 + ((x * 3 + y * 5 + z * 7) % 8 + 8) % 8 : 0;
      for (const q of type.quads) {
        if (q.cull >= 0) {
          const next = at(i + STEP[q.cull]);
          if (next?.opaque || (type.name === "ice" && next?.name === "ice") || (type.name === "snow" && next === type)) continue;
        }
        emit(q, layers.info.get(q.tex), type, x, y, z, blink || type.wave);
      }
    }
  }
  const geometries = () => [...builders.values()].map((b) => ({ kind: b.kind, under: b.under, geometry: b.geometry(), cells: b.cell.slice(0, b.n / 4), centers: b.kind === "blend" ? b.centers() : null }));

  for (let y = lo[1] + 1; y < hi[1]; y += 1) {
    for (let z = lo[2] + 1; z < hi[2]; z += 1) {
      for (let x = lo[0] + 1; x < hi[0]; x += 1) {
        const i = index(x, y, z), type = at(i);
        if (type) draw(type, i, x, y, z);
      }
    }
  }
  const parts = geometries();

  // Where small fires burn and bubbles rise (src/effects.js).
  const effects = { flames: [], bubbles: [], smoke: [], steam: [] };
  for (let i = 0; i < cells.length; i += 1) {
    const type = at(i);
    if (!type) continue;
    const { name, props } = type, x = i % sx + lo[0], y = Math.floor(i / layerSize) + lo[1], z = Math.floor((i % layerSize) / sx) + lo[2];
    const flames = FLAMES.find(([test]) => test.test(name))?.[1](props ?? {});
    if (flames) for (const [a, b, c, size] of flames) effects.flames.push([x + a, y + b, z + c, size, /soul/.test(name) ? 1 : 0]);
    if (/^bubble_column/.test(name)) effects.bubbles.push([x, y, z, /down$/.test(name) ? -1 : 1]);
    if (/campfire$/.test(name) && props?.lit !== "false") effects.smoke.push([x, y, z]);
    if (name === "water" && props?.warm && !at(i + layerSize)) effects.steam.push([x, y, z]);
  }

  // Blocks that change have a mesh of their own for every state.
  whole = true;
  const dynamic = new Map();
  for (const { id, at: [x, y, z], states, initial } of data.dynamic ?? []) {
    const i = index(x, y, z), options = {};
    for (const [name, p] of Object.entries(states)) {
      builders = new Map();
      const type = p < 0 ? null : palette[p];
      if (type) draw(type, i, x, y, z);
      options[name] = { type, parts: geometries().map((part) => ({ ...part, under: under[i] === 1 })) };
    }
    dynamic.set(id, { id, at: [x, y, z], states: options, state: initial });
  }

  function connects(i) { const t = at(i); return Boolean(t?.glass || t?.pane); }

  function glassBlock(type, i, x, y, z) {
    for (const f of GLASS_FACES) {
      const next = at(i + STEP[f.dir]);
      if (next?.glass || next?.opaque) continue; // a pane is a thin sheet: the face behind it is seen round it
      const same = (v, s) => cells[i + s * (v[0] + v[2] * sx + v[1] * layerSize)] === cells[i];
      const mask = (same(f.u, -1) ? 0 : 1) | (same(f.u, 1) ? 0 : 2) | (same(f.v, -1) ? 0 : 4) | (same(f.v, 1) ? 0 : 8);
      emit(f, type.ctm, type, x, y, z, 3, mask);
    }
  }

  function glassPane(type, i, x, y, z) {
    const solid = (s) => Boolean(at(i + s)?.solid);
    const arms = [[4, 5], [2, 3]].map(([a, b]) => [solid(STEP[a]), solid(STEP[b])]); // west/east, north/south
    const alone = !arms.flat().some(Boolean);
    arms.forEach(([back, front], k) => {
      if (!back && !front && !(alone && k === 0)) return;
      const from = back ? -0.5 : -0.0625, to = front ? 0.5 : 0.0625;
      const a = k === 0 ? 1 : sx; // step along the sheet
      const edges = (connects(i - a) ? 0 : 1) | (connects(i + a) ? 0 : 2) | (connects(i - layerSize) ? 0 : 4) | (connects(i + layerSize) ? 0 : 8);
      const point = (s, t) => (k === 0 ? [s, t, 0] : [0, t, s]);
      const ring = [[from, -0.5], [to, -0.5], [to, 0.5], [from, 0.5]];
      const uv = ring.map(([s, t]) => [s + 0.5, 0.5 - t]);
      const dir = k === 0 ? 3 : 4; // the winding above faces south, or west
      for (const flip of [false, true]) {
        const order = flip ? [1, 0, 3, 2] : [0, 1, 2, 3], d = flip ? dir ^ 1 : dir;
        emit({ pos: order.map((n) => point(...ring[n])), uv: order.map((n) => uv[n]), normal: DIRS[d], dir: d, straight: true, shade: SHADE[d] }, type.ctm, type, x, y, z, 3, edges);
      }
    });
  }

  function fluid(type, i, x, y, z) {
    const top = at(i + layerSize)?.liquid === type.liquid ? 0.5 : 0.375;
    const still = layers.info.get(`block/${type.liquid}_still`), flow = type.props?.level === "8" ? layers.info.get("block/water_flow") : still; // a thin fall
    const wet = type.liquid === "water" && type !== POOL && y < WINTER_FLOOR ? (type.inCave ??= { ...type, tint: TINT.cave }) : type;
    for (const f of GLASS_FACES) {
      const next = at(i + STEP[f.dir]);
      if ((next && next.liquid === type.liquid) || next?.opaque || (type.liquid === "water" && next?.name === "ice")) continue;
      emit({ ...f, pos: f.pos.map(([a, b, c]) => [a, Math.min(b, top), c]), tint: type.liquid === "water" }, f.dir > 1 ? flow : still, wet, x, y, z);
    }
  }

  // The map as the player's body and eyes meet it; changing blocks lie over the fixed ones.
  const overlay = new Map(); // cell -> type or null
  const loose = new Map(); // blocks of the games, inside the world and out over the void (src/blocks.js): spot -> type
  const spot = (x, y, z) => (x + 512) + (y + 512) * 1024 + (z + 512) * 1048576;
  const typeAt = (x, y, z) => {
    if (loose.size) { const put = loose.get(spot(x, y, z)); if (put) return put; }
    if (!inside(x, y, z)) return null;
    const i = index(x, y, z), changed = overlay.get(i);
    return changed === undefined ? at(i) : changed;
  };
  // Can an eye at a see the point b? Whole opaque blocks hide it, and so do the boxes of stairs, slabs and doors, and
  // of every model the parts painted without holes that make up a piece wide in two directions: paper walls, windows,
  // chests of drawers, and a roof of many narrow steps as well as a board. Glass, water, leaves, plants, fences, the
  // game's stone walls and thin posts standing alone do not. In the cells of a and b a whole block does not count.
  const wide = (box) => { const [p, q] = [box[3] - box[0], box[4] - box[1], box[5] - box[2]].sort((m, n) => n - m); return p >= 0.75 && q >= 0.45; };
  const sightBox = (type) => (type.sight ??= type.opaque ? 2
    : type.stopsLight || /_door$|_trapdoor$/.test(type.name) ? type.boxes
    : type.glass || type.pane || type.fluid || type.leaves || isPlant(type.name) || /_fence$|_fence_gate$/.test(type.name) || (/_wall$/.test(type.name) && !/^shoji/.test(type.name)) || !type.quads.length ? 0
    : screens(type));
  function screens(type) {
    const boxes = type.boxes.filter((box, n) => type.skins[n]?.length && type.skins[n].every((tex) => layers.info.get(tex)?.alpha === "solid"))
      .map((box) => (type.tall ? [...box.slice(0, 4), Math.min(box[4], 0.5), box[5]] : box)); // walls are made too high to jump over; the eye sees them as they are
    // Boxes that touch are one piece. A piece counts when, seen along one of the three axes, the box around all of it
    // is wide and its boxes cover at least half of that: a roof of narrow steps or a lattice does, a cord with a lamp not.
    const piece = boxes.map((box, n) => n), root = (n) => (piece[n] === n ? n : (piece[n] = root(piece[n])));
    const touch = (p, q) => p[0] <= q[3] + 0.02 && q[0] <= p[3] + 0.02 && p[1] <= q[4] + 0.02 && q[1] <= p[4] + 0.02 && p[2] <= q[5] + 0.02 && q[2] <= p[5] + 0.02;
    for (let m = 1; m < boxes.length; m += 1) for (let n = 0; n < m; n += 1) if (touch(boxes[m], boxes[n])) piece[root(m)] = root(n);
    const hull = new Map(), counted = new Map();
    boxes.forEach((box, n) => { const r = root(n), h = hull.get(r); hull.set(r, h ? h.map((v, k) => (k < 3 ? Math.min(v, box[k]) : Math.max(v, box[k]))) : box); });
    const counts = (r) => {
      if (!counted.has(r)) counted.set(r, [0, 1, 2].some((k) => {
        const h = hull.get(r), [u, v] = [0, 1, 2].filter((j) => j !== k), [p, q] = [h[u + 3] - h[u], h[v + 3] - h[v]].sort((m, n) => n - m);
        if (p < 0.75 || q < 0.45) return false;
        let hit = 0; // of 16 x 16 points over the face of the piece, how many its boxes cover
        for (let i = 0; i < 16; i += 1) for (let j = 0; j < 16; j += 1) {
          const a = h[u] + ((i + 0.5) / 16) * (h[u + 3] - h[u]), b = h[v] + ((j + 0.5) / 16) * (h[v + 3] - h[v]);
          if (boxes.some((box, n) => root(n) === r && a >= box[u] && a <= box[u + 3] && b >= box[v] && b <= box[v + 3])) hit += 1;
        }
        return hit >= 128;
      }));
      return counted.get(r);
    };
    return boxes.filter((box, n) => wide(box) || counts(root(n)));
  }
  // Whether the line from a along d (to a + d = b) goes through one of the boxes of a cell. A box that a or b is inside
  // of does not count: the eye in a doorway, a tag in its own board.
  function crosses(boxes, cell, a, d, b) {
    const holds = (box, p) => p[0] > cell[0] + box[0] - 1e-6 && p[0] < cell[0] + box[3] + 1e-6 && p[1] > cell[1] + box[1] - 1e-6 && p[1] < cell[1] + box[4] + 1e-6 && p[2] > cell[2] + box[2] - 1e-6 && p[2] < cell[2] + box[5] + 1e-6;
    for (const box of boxes) {
      if (holds(box, a) || holds(box, b)) continue;
      let near = 0, far = 1;
      for (let k = 0; k < 3 && near <= far; k += 1) {
        const lo = cell[k] + box[k], hi = cell[k] + box[k + 3];
        if (Math.abs(d[k]) < 1e-9) { if (a[k] < lo || a[k] > hi) far = -1; continue; }
        const t0 = (lo - a[k]) / d[k], t1 = (hi - a[k]) / d[k];
        near = Math.max(near, Math.min(t0, t1)); far = Math.min(far, Math.max(t0, t1));
      }
      if (near <= far) return true;
    }
    return false;
  }
  // Models that reach out of their cell (a roof of a stall covers two blocks on each side of its ridge), listed under
  // every cell they reach into: cell -> [x, y, z, type, ...]. Made once while loading; the map does not grow such things.
  const reach = reaching();
  function reaching() {
    const found = new Map();
    const out = palette.map((type) => {
      const boxes = sightBox(type);
      if (!boxes?.length || boxes.every((box) => box.every((v) => Math.abs(v) <= 0.5 + 1e-6))) return null;
      const near = new Set();
      for (const box of boxes) {
        const from = box.slice(0, 3).map((v) => Math.round(v + 1e-6)), to = box.slice(3).map((v) => Math.round(v - 1e-6));
        for (let x = from[0]; x <= to[0]; x += 1) for (let y = from[1]; y <= to[1]; y += 1) for (let z = from[2]; z <= to[2]; z += 1) if (x || y || z) near.add(`${x},${y},${z}`);
      }
      return [...near].map((key) => key.split(",").map(Number));
    });
    for (let i = 0; i < cells.length; i += 1) {
      const around = cells[i] && out[cells[i] - 1];
      if (!around) continue;
      const x = (i % sx) + lo[0], z = (Math.floor(i / sx) % sz) + lo[2], y = Math.floor(i / layerSize) + lo[1];
      for (const [dx, dy, dz] of around) {
        if (!inside(x + dx, y + dy, z + dz)) continue;
        const j = index(x + dx, y + dy, z + dz);
        if (at(j)?.opaque) continue;
        if (!found.has(j)) found.set(j, []);
        found.get(j).push(x, y, z, palette[cells[i] - 1]);
      }
    }
    return found;
  }
  // Flat things drawn apart from the blocks that hide what is behind them too (the banners): [corner, edge, edge at a right angle].
  const flats = [];
  const screen = (corner, u, v) => flats.push([corner, u, v]);
  const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  function across([o, u, v], a, d) {
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], towards = dot(n, d);
    if (Math.abs(towards) < 1e-9) return false;
    const t = (dot(n, o) - dot(n, a)) / towards;
    if (t <= 0.001 || t >= 0.999) return false; // a or b on the cloth itself
    const p = [0, 1, 2].map((k) => a[k] + d[k] * t - o[k]), s = dot(p, u) / dot(u, u), r = dot(p, v) / dot(v, v);
    return s >= 0 && s <= 1 && r >= 0 && r <= 1;
  }
  function sees(ax, ay, az, bx, by, bz) {
    const a = [ax, ay, az], b = [bx, by, bz], d = [bx - ax, by - ay, bz - az], cell = a.map(Math.round), end = b.map(Math.round);
    for (const flat of flats) if (across(flat, a, d)) return false;
    const step = d.map(Math.sign), next = d.map((v, k) => (v ? (cell[k] + step[k] * 0.5 - a[k]) / v : Infinity)), delta = d.map((v) => (v ? Math.abs(1 / v) : Infinity));
    // What in this cell stands across the line: its own block, and parts of models from the cells around that reach
    // into it. In the cells of a and b a whole block does not count, only the parts of models.
    const stops = (ends) => {
      const list = inside(cell[0], cell[1], cell[2]) && reach.get(index(cell[0], cell[1], cell[2]));
      if (list) for (let n = 0; n < list.length; n += 4) {
        const home = [list[n], list[n + 1], list[n + 2]], type = list[n + 3];
        if (typeAt(home[0], home[1], home[2]) === type && crosses(sightBox(type), home, a, d, b)) return true;
      }
      const type = typeAt(cell[0], cell[1], cell[2]), kind = type && sightBox(type);
      return kind === 2 ? !ends : Boolean(kind && kind.length && crosses(kind, cell, a, d, b));
    };
    if (stops(true)) return false;
    for (let n = 0; n < 400; n += 1) {
      const k = next[0] < next[1] ? (next[0] < next[2] ? 0 : 2) : next[1] < next[2] ? 1 : 2;
      if (next[k] > 1) return true;
      cell[k] += step[k]; next[k] += delta[k];
      const last = cell[0] === end[0] && cell[1] === end[1] && cell[2] === end[2];
      if (stops(last)) return false;
      if (last) return true;
    }
    return true;
  }

  // Puts a changing block into one of its states; the caller shows the mesh.
  function setState(id, name) {
    const block = dynamic.get(id), state = block?.states[name];
    if (!state) return null;
    block.state = name;
    overlay.set(index(...block.at), state.type);
    return block;
  }
  for (const { id, state } of dynamic.values()) setState(id, state);

  const twins = new Map((data.toggles ?? []).flatMap(([a, b]) => [[b + 1, a + 1], [a + 1, b + 1]])); // both ways, though the map may know only one of the two

  // ---- Any other block can change as well: mined, opened, broken ----
  // What is baked into the big meshes is folded away for the block and its neighbours, and all of it is drawn
  // again into a small mesh of its own, one for every part of the world.
  const patches = new Map(); // key -> { cells, parts: what was drawn last }
  const patched = new Set();
  const stateOf = (what) => {
    if (what === null) return 0;
    if (typeof what === "number") return what;
    if (waiting.has(what)) learn(what);
    return (data.needs?.[what] ?? -2) + 1;
  };
  // The big meshes hold a million quads, in the order of their cells (y, then z, then x: see the loops above): the first
  // one of a cell or later is found by halving, not by looking at them all.
  const firstOf = (owners, cell) => { let a = 0, b = owners.length; while (a < b) { const m = (a + b) >> 1; if (owners[m] < cell) a = m + 1; else b = m; } return a; };
  // Quads that changed, in rising order, as a few stretches for the graphics card: small gaps go along.
  function send(attribute, size, runs) {
    let [from, to] = runs[0];
    const add = () => attribute.addUpdateRange(from * size, (to - from) * size);
    for (const [a, b] of runs) { if (a - to > 2000) { add(); from = a; } to = Math.max(to, b); }
    add();
    attribute.needsUpdate = true;
  }
  function fold(cellsToFold) {
    const order = [...cellsToFold].sort((a, b) => a - b);
    for (const { geometry, cells: owners } of parts) {
      const { position } = geometry.attributes, runs = [];
      for (const cell of order) {
        const start = firstOf(owners, cell);
        let q = start;
        for (; owners[q] === cell; q += 1) for (let v = 1; v < 4; v += 1) for (let k = 0; k < 3; k += 1) position.array[(q * 4 + v) * 3 + k] = position.array[q * 12 + k];
        if (q > start) runs.push([start, q]);
      }
      if (runs.length) send(position, 12, runs);
    }
  }
  // One block by itself around the origin, in full light: [{ kind, geometry }]. The light comes with every copy of it.
  function shape(state) {
    const type = palette[stateOf(state) - 1];
    if (!type) { console.warn("no such block:", state); return []; }
    const faces = type.glass || type.pane ? GLASS_FACES.map((f) => (type.pane ? { ...f, pos: f.pos.map(([a, b, c]) => [a / 8, b, c / 8]) } : f)) : type.quads;
    return build(faces, type.ctm, type.tint, type.emit);
  }
  function build(faces, ctm, tint, emit) {
    const made = new Map(), full = [1, 0, 1];
    for (const q of faces) {
      const info = ctm ?? layers.info.get(q.tex), tile = ctm ? 15 : 0; // glass with a frame on every side
      if (!made.has(info.alpha)) made.set(info.alpha, new Builder());
      const b = made.get(info.alpha);
      b.grow();
      for (let k = 0; k < 4; k += 1) b.vertex(q.pos[k], q.normal, q.uv[k], info.layer + tile, tile ? 1 : info.frames, ctm ? 3 : 0, emit, full, q.shade, q.tint ? tint : WHITE);
      b.quad(false, 0);
    }
    return [...made].map(([kind, b]) => ({ kind, geometry: b.geometry() }));
  }
  // Puts a block of the games into the way of the player, or takes it out (null). Draws nothing.
  function putLoose(x, y, z, state) {
    const type = state === null ? null : palette[stateOf(state) - 1];
    if (type) loose.set(spot(x, y, z), type); else loose.delete(spot(x, y, z));
    return type;
  }
  // A lamp has gone on or off. lights: [[x, y, z, how far it reaches]]. Its surroundings are lit again as at the start,
  // from everything that still shines in them and from what comes in from outside, and the vertices there get the new light.
  // drawn: the patches that are drawn again anyway, with the new light.
  const moved = new Set(); // cells that change() has given another block: the light on what lies beside them is from before
  function relight(lights, drawn) {
    const a = [0, 1, 2].map((k) => Math.max(lo[k] + 1, Math.min(...lights.map((l) => l[k] - l[3])))), b = [0, 1, 2].map((k) => Math.min(hi[k] - 1, Math.max(...lights.map((l) => l[k] + l[3]))));
    const within = (x, y, z) => x >= a[0] && x <= b[0] && y >= a[1] && y <= b[1] && z >= a[2] && z <= b[2];
    // The box and one cell round it have numbers of their own: an array as big as the world for every lamp took longer than the light.
    const wx = b[0] - a[0] + 3, wz = b[2] - a[2] + 3, inBox = new Uint8Array(wx * wz * (b[1] - a[1] + 3)), NEAR = DIRS.map(([x, y, z]) => x + z * wx + y * wx * wz);
    const levels = Array.from({ length: 16 }, () => []), slabs = [], was = new Uint8Array(inBox.length);
    for (let y = a[1] - 1, n = 0; y <= b[1] + 1; y += 1) for (let z = a[2] - 1; z <= b[2] + 1; z += 1) for (let x = a[0] - 1, i = index(x, y, z); x <= b[0] + 1; x += 1, i += 1, n += 1) {
      const type = at(i);
      was[n] = lamp[i];
      if (within(x, y, z)) { inBox[n] = 1; lamp[i] = Math.max(type?.emit ?? 0, type?.stopsLight ? 0 : glow.get(i) ?? 0); if (type?.stopsLight && !type.opaque) slabs.push(i); }
      const level = type?.stopsLight ? type.emit : lamp[i];
      if (level) levels[level].push(i, n);
    }
    for (let level = 15; level > 1; level -= 1) for (let k = 0, list = levels[level]; k < list.length; k += 2) {
      const i = list[k], n = list[k + 1];
      if (lamp[i] > level) continue;
      for (let d = 0; d < 6; d += 1) {
        const j = i + STEP[d], m = n + NEAR[d];
        if (!inBox[m] || lamp[j] >= level - 1) continue; // a cell outside the box is never asked for its neighbours: those lie in it
        const type = at(j), next = level - 1 - (type?.name.endsWith("_leaves") ? 1 : 0);
        if (type?.stopsLight || lamp[j] >= next) continue;
        lamp[j] = next; levels[next].push(j, m);
      }
    }
    for (const i of slabs) lamp[i] = Math.max(lamp[i], ...STEP.map((s) => lamp[i + s]));
    // Only what lies beside a cell with another light than before is lit again.
    const other = new Uint8Array(inBox.length), rows = new Uint8Array(wz * (b[1] - a[1] + 3));
    for (let y = a[1], n; y <= b[1]; y += 1) for (let z = a[2]; z <= b[2]; z += 1) {
      n = ((y - a[1] + 1) * wz + z - a[2] + 1) * wx + 1;
      for (let x = a[0], i = index(x, y, z); x <= b[0]; x += 1, i += 1, n += 1) if (lamp[i] !== was[n] || moved.delete(i)) for (let u = -1; u <= 1; u += 1) for (let v = -1; v <= 1; v += 1) { const m = n + (u * wz + v) * wx; other[m - 1] = other[m] = other[m + 1] = 1; rows[(y - a[1] + 1 + u) * wz + z - a[2] + 1 + v] = 1; }
    }
    const changedAt = (x, y, z) => within(x, y, z) && other[((y - a[1] + 1) * wz + z - a[2] + 1) * wx + x - a[0] + 1];
    const q = { straight: true, dir: 0 }, p = [0, 0, 0], n = [0, 0, 0];
    const light = ({ position, normal, aLight }, k, x, y, z) => {
      for (let c = 0; c < 3; c += 1) n[c] = normal.array[k * 16 + c];
      const straight = DIRS.findIndex((d) => d[0] * n[0] + d[1] * n[1] + d[2] * n[2] > 125);
      q.straight = straight >= 0; q.dir = straight;
      for (let v = k * 4; v < k * 4 + 4; v += 1) {
        for (let c = 0; c < 3; c += 1) p[c] = position.array[v * 3 + c];
        sample(p, q, x, y, z);
        aLight.array[v * 4 + 1] = out[1] * 255;
      }
    };
    for (const { geometry, cells: owners } of parts) {
      const runs = [];
      for (let y = a[1]; y <= b[1]; y += 1) for (let z = a[2]; z <= b[2]; z += 1) {
        if (!rows[(y - a[1] + 1) * wz + z - a[2] + 1]) continue;
        const row = index(0, y, z);
        for (let k = firstOf(owners, row + a[0]); owners[k] <= row + b[0]; k += 1) if (changedAt(owners[k] - row, y, z)) { light(geometry.attributes, k, owners[k] - row, y, z); runs.push([k, k + 1]); }
      }
      if (runs.length) send(geometry.attributes.aLight, 16, runs);
    }
    // The small meshes: those of blocks that change by themselves, and the patches near by that nothing else redraws.
    const small = [...dynamic.values()].flatMap(({ states }) => Object.values(states).flatMap((state) => state.parts));
    for (const [key, patch] of patches) if (!drawn.has(key) && patch.parts && key.split("|").every((part, k) => { const start = Number(part) * 16 + lo[k]; return start <= b[k] && start + 15 >= a[k]; })) small.push(...patch.parts);
    for (const { geometry, cells: owners } of small) {
      const runs = [];
      for (let k = 0; k < owners.length; k += 1) {
        const i = owners[k], x = i % sx + lo[0], y = Math.floor(i / layerSize) + lo[1], z = Math.floor((i % layerSize) / sx) + lo[2];
        if (changedAt(x, y, z)) { light(geometry.attributes, k, x, y, z); runs.push([k, k + 1]); }
      }
      if (runs.length) send(geometry.attributes.aLight, 16, runs);
    }
  }
  /**
   * list: [{ at: [x, y, z], to }], to: a state from data.needs ("deepslate_coal_ore"), a number from stateAt(), or null for air.
   * Returns [{ key, parts }]: the meshes that take the place of those returned under the same key before.
   */
  function change(list) {
    const fresh = new Set(), redraw = new Set(), lights = [];
    for (const { at: [x, y, z], to } of list) {
      const i = index(x, y, z), next = stateOf(to);
      if (next < 0 || !inside(x, y, z)) { console.warn("no such block:", to); continue; }
      const glow = at(i)?.emit ?? 0;
      cells[i] = next;
      moved.add(i);
      const type = at(i);
      if ((type?.emit ?? 0) !== glow) lights.push([x, y, z, Math.max(glow, type?.emit ?? 0)]);
      if (!type?.stopsLight) { // what was hidden in the rock gets the light of its neighbours
        sky[i] = Math.max(sky[i], ...STEP.map((s) => sky[i + s] - 1)); lamp[i] = Math.max(lamp[i], type?.emit ?? 0, ...STEP.map((s) => lamp[i + s] - 1));
        if (!under[i] && STEP.some((s) => under[i + s] === 1)) under[i] = 1;
      }
      for (const step of [0, ...STEP]) {
        const j = i + step;
        if (step && !cells[j] && !patched.has(j)) continue;
        const [a, b, c] = [j % sx, Math.floor(j / layerSize), Math.floor((j % layerSize) / sx)], key = `${a >> 4}|${b >> 4}|${c >> 4}`;
        if (!patches.has(key)) patches.set(key, { cells: new Set() });
        patches.get(key).cells.add(j);
        redraw.add(key);
        if (!patched.has(j)) { patched.add(j); fresh.add(j); }
      }
    }
    fold(fresh);
    if (lights.length) relight(lights, redraw);
    whole = false; // faces towards the mine and towards the surface apart
    return [...redraw].map((key) => {
      builders = new Map();
      for (const i of patches.get(key).cells) if (at(i)) draw(at(i), i, i % sx + lo[0], Math.floor(i / layerSize) + lo[1], Math.floor((i % layerSize) / sx) + lo[2]);
      return { key, parts: patches.get(key).parts = geometries() };
    });
  }

  /**
   * More kinds after the start (assets/imported/hand.json, written by work/build-map.mjs), so that change() can put them:
   * { models: [name], states: { "name[props]": [model, x, y, ...] }, props: { state: what the name leaves out }, own: { model:
   * json }, anew: [states the island draws otherwise], textures, glass: [their pictures] }. There are thousands and a visitor
   * uses a few dozen, so each is made ready only when it is first asked for (learn()).
   */
  const waiting = new Map(); // state -> what is known of it until somebody needs it
  const uMore = { value: emptyLayers() }; // the second array of pictures, as all shaders of blocks have it
  async function extend({ models, states, props, own, anew = [], textures = [], glass = [] }) {
    more = new TextureLayers(texturesBase, "more", MORE);
    await more.load(new Set(textures.filter((tex) => !layers.info.has(tex))));
    for (const [tex, info] of more.info) layers.info.set(tex, info);
    if (painting) { const tileOf = (name) => tileAt(layers.info.get(name).layer); layers.info.set(FOR_ITEMS, more.add(FOR_ITEMS, [painted(tileOf("block/grass_block_side"), tileOf("block/grass_block_side_overlay"), TINT.item)], "solid")); }
    for (const tex of glass) if (!layers.info.has(`${tex}#`)) layers.info.set(`${tex}#`, more.add(`${tex}#`, glassTiles(tileAt(layers.info.get(tex).layer)), "blend"));
    uMore.value.dispose(); uMore.value = more.texture();
    data.needs ??= {};
    baker.ingest(own);
    for (const state of anew) delete data.needs[state];
    for (const [state, parts] of Object.entries(states)) if (data.needs[state] === undefined) waiting.set(state, () => {
      const [, name, list] = /^(\w+)(?:\[(.*)\])?$/.exec(state), said = props[state] ?? (list ? Object.fromEntries(list.split(",").map((pair) => pair.split("="))) : null);
      return { name, props: said, parts: Array.from({ length: parts.length / 3 }, (_, i) => ({ model: models[parts[i * 3]], x: parts[i * 3 + 1], y: parts[i * 3 + 2] })) };
    });
  }
  function learn(state) {
    const type = waiting.get(state)(), { parts } = type;
    waiting.delete(state);
    prepare(type, parts.map((part) => baker.modelNow(part.model)));
    paint(type);
    if (type.quads.some((q) => !layers.info.has(q.tex)) || ((type.glass || type.pane) && !layers.info.has(`${type.tex}#`))) { console.warn("no picture for", state); return; }
    finish(type);
    palette.push(type);
    data.needs[state] = palette.length - 1;
    if (dimming.length <= palette.length) { const longer = new Uint8Array(palette.length * 2); longer.set(dimming); dimming = longer; }
    dimming[palette.length] = type.stopsLight ? 16 : type.leaves ? 1 : 0;
    named?.set(palette.length, state);
  }
  /**
   * A thing as it is in a slot or in the hand (src/items.js), from models of blocks: [[model, x, y, dx, dy, dz], ...], the last
   * three in sixteenths. tint: the colour its item has in the game. [{ kind, geometry }] as shape() gives them.
   */
  function assemble(parts, tint = WHITE) {
    let quads = [];
    for (const [model, x = 0, y = 0, ...off] of parts) for (const q of modelQuads(baker.modelNow(model), x, y, false, 0)) quads.push(off.some(Boolean) ? { ...q, pos: q.pos.map((p) => p.map((v, i) => v + off[i] / PX)) } : q);
    quads = quads.filter((q) => layers.info.has(q.tex)); // the picture of a particle
    const made = { quads };
    paint(made);
    if (layers.info.has(FOR_ITEMS)) for (const q of made.quads) if (q.tex === "block/grass_block_side#") q.tex = FOR_ITEMS;
    return build(untangle(made.quads, solid), null, tint, 0);
  }

  const texture = layers.texture();
  let named = null; // palette index + 1 -> its name in data.needs
  return {
    group: new THREE.Group(), texture, uMore, parts, effects, dynamic, setState, lightAt, change, shape, assemble, putLoose, extend,
    // The first picture on a block, 16 x 16 x 4 bytes, for the bits it breaks into; null if it has none. What light it gives, 0..15.
    pixelsOf: (state) => { const type = palette[stateOf(state) - 1], tex = type?.quads[0]?.tex ?? type?.tex; return layers.info.has(tex) ? { data: tileAt(layers.info.get(tex).layer), tint: type.quads[0]?.tint ? type.tint : WHITE } : null; },
    emits: (state) => palette[stateOf(state) - 1]?.emit ?? 0,
    // What to give change() to bring a block back, and what a door or gate turns into (undefined: it does not move).
    stateAt: (x, y, z) => cells[index(x, y, z)], twinOf: (x, y, z) => twins.get(cells[index(x, y, z)]),
    knows: (state) => stateOf(state) > 0, // a state change() can put: one of data.needs
    needs: data.needs ?? {}, // all of those: "name[props]" -> palette index
    // What change() takes to put back the block that stateAt() gave: its name in data.needs when it is there.
    stateName(state) {
      named ??= new Map(Object.entries(data.needs ?? {}).map(([name, i]) => [i + 1, name]));
      const type = palette[state - 1];
      return state ? named.get(state) ?? (type?.props ? `${type.name}[${Object.entries(type.props).map((pair) => pair.join("=")).join(",")}]` : type?.name) ?? null : null;
    },
    propsAt: (x, y, z) => typeAt(x, y, z)?.props ?? {},
    boxesOf: (state) => { const type = palette[stateOf(state) - 1]; return type?.solid ? type.boxes : []; },
    // The block at a place, e.g. "stone_bricks"; undefined for air.
    nameAt: (x, y, z) => typeAt(x, y, z)?.name,
    // Is this place below the plaza, and the openings between above and below.
    under: (x, y, z) => { const c = [x, y, z].map(Math.round); return inside(...c) && under[index(...c)] === 1; }, mouths,
    solidAt: (x, y, z) => Boolean(typeAt(x, y, z)?.solid),
    // A whole block one cannot see through, at any point of it; sees() is in its place above.
    opaqueAt: (x, y, z) => Boolean(typeAt(Math.round(x), Math.round(y), Math.round(z))?.opaque), sees, screen,
    // All blocks whose name fits, in the order of the world: [{ x, y, z, name }].
    find(names) {
      const fits = palette.map(({ name }) => names.test(name)), found = [];
      for (let i = 0; i < cells.length; i += 1) {
        if (cells[i] && fits[cells[i] - 1]) found.push({ x: (i % sx) + lo[0], y: Math.floor(i / layerSize) + lo[1], z: Math.floor((i % layerSize) / sx) + lo[2], name: palette[cells[i] - 1].name });
      }
      return found;
    },
    // Collision boxes of a block that is not a full cube.
    boxesAt(x, y, z) { const type = typeAt(x, y, z); return type && (!type.cube || type.shape) ? type.boxes : undefined; },
    // What the crosshair can point at: everything but air and water.
    outlineAt(x, y, z) { const type = typeAt(x, y, z); return type && !type.fluid && type.boxes.length ? type.outline ?? type.boxes : null; },
    heights: { data: heights, width: sx, depth: sz, x: lo[0], z: lo[2] },
    bounds: { lo, hi }
  };
}

// Flames on wicks: [test, (props) => [[x, y, z, size], ...]], from the middle of the block.
const WALL = { north: [0, 0.27], south: [0, -0.27], east: [-0.27, 0], west: [0.27, 0] };
const WICKS = { 1: [[0, 0, 0]], 2: [[-0.125, -0.0625, 0], [0.125, 0, -0.0625]], 3: [[0, -0.1875, 0.125], [-0.125, -0.0625, 0], [0.0625, 0, -0.0625]], 4: [[-0.0625, -0.1875, 0.0625], [0.125, -0.0625, 0.0625], [-0.125, -0.0625, -0.125], [0.0625, 0, -0.125]] };
const FLAMES = [
  [/^(soul_)?wall_torch$/, (p) => { const [a, c] = WALL[p.facing] ?? [0, 0]; return [[a, 0.42, c, 0.2]]; }],
  [/^(soul_)?torch$/, () => [[0, 0.2, 0, 0.2]]],
  [/candle$/, (p) => (p.lit === "true" ? (WICKS[p.candles] ?? WICKS[1]).map(([a, b, c]) => [a, 0.03 + b, c, 0.13]) : null)]
];

const GLASS_FACES = [
  { dir: 1, u: [1, 0, 0], v: [0, 0, -1] }, { dir: 0, u: [1, 0, 0], v: [0, 0, 1] },
  { dir: 2, u: [-1, 0, 0], v: [0, 1, 0] }, { dir: 3, u: [1, 0, 0], v: [0, 1, 0] },
  { dir: 5, u: [0, 0, -1], v: [0, 1, 0] }, { dir: 4, u: [0, 0, 1], v: [0, 1, 0] }
].map((f) => ({
  ...f, normal: DIRS[f.dir], straight: true, shade: SHADE[f.dir],
  pos: [[0, 0], [1, 0], [1, 1], [0, 1]].map(([s, t]) => [0, 1, 2].map((i) => DIRS[f.dir][i] * 0.5 + f.u[i] * (s - 0.5) + f.v[i] * (t - 0.5))),
  uv: [[0, 1], [1, 1], [1, 0], [0, 0]]
}));

// Growable vertex buffers.
class Builder {
  constructor() { this.n = 0; this.cap = 0; this.index = []; }

  grow() {
    if (this.n + 4 <= this.cap) return;
    this.cap = Math.max(1024, this.cap * 2);
    const bigger = (old, Type, size) => { const a = new Type(this.cap * size); if (old) a.set(old); return a; };
    this.position = bigger(this.position, Float32Array, 3);
    this.normal = bigger(this.normal, Int8Array, 4);
    this.uv = bigger(this.uv, Float32Array, 2);
    this.tex = bigger(this.tex, Uint16Array, 4);
    this.light = bigger(this.light, Uint8Array, 4);
    this.tint = bigger(this.tint, Uint8Array, 4);
    this.cell = bigger(this.cell, Uint32Array, 0.25);
  }

  // bias: how many steps of depth nearer the eye it is drawn (src/sky.js), 0 for blocks.
  vertex(p, n, uv, layer, frames, wave, emit, light, shade, tint, bias = 0) {
    const i = this.n, a = i * 2, b = i * 3, c = i * 4; // written cell by cell: there are a million of these
    this.position[b] = p[0]; this.position[b + 1] = p[1]; this.position[b + 2] = p[2];
    this.normal[c] = n[0] * 127; this.normal[c + 1] = n[1] * 127; this.normal[c + 2] = n[2] * 127;
    this.uv[a] = uv[0]; this.uv[a + 1] = uv[1];
    this.tex[c] = layer; this.tex[c + 1] = frames; this.tex[c + 2] = wave; this.tex[c + 3] = emit;
    this.light[c] = light[0] * 255; this.light[c + 1] = light[1] * 255; this.light[c + 2] = light[2] * 255; this.light[c + 3] = shade * 255;
    this.tint[c] = tint[0] * 255; this.tint[c + 1] = tint[1] * 255; this.tint[c + 2] = tint[2] * 255; this.tint[c + 3] = 255 - bias;
    this.n += 1;
  }

  // Split the quad along the brighter diagonal, or corner shading looks lopsided. cell: the block it belongs to.
  quad(flip, cell) {
    const i = this.n - 4;
    this.cell[i / 4] = cell;
    if (flip) this.index.push(i + 1, i + 2, i + 3, i + 1, i + 3, i);
    else this.index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    const set = (name, array, size, normalized) => g.setAttribute(name, new THREE.BufferAttribute(array.slice(0, this.n * size), size, normalized));
    set("position", this.position, 3); set("normal", this.normal, 4, true); set("uv", this.uv, 2);
    set("aTex", this.tex, 4); set("aLight", this.light, 4, true); set("aTint", this.tint, 4, true);
    g.setIndex(new THREE.BufferAttribute(new (this.n > 65535 ? Uint32Array : Uint16Array)(this.index), 1));
    g.computeBoundingSphere();
    return g;
  }

  centers() {
    const c = new Float32Array((this.n / 4) * 3);
    for (let q = 0; q < this.n / 4; q += 1) for (let k = 0; k < 3; k += 1) c[q * 3 + k] = (this.position[q * 12 + k] + this.position[q * 12 + 6 + k]) / 2;
    return c;
  }
}

// Draw order for see-through faces: far to near, by buckets of a quarter block.
export function sortFarToNear(geometry, centers, eye) {
  const count = centers.length / 3, buckets = 1024;
  const start = new Uint32Array(buckets + 1), bucket = new Uint16Array(count);
  for (let q = 0; q < count; q += 1) {
    const d = Math.hypot(centers[q * 3] - eye.x, centers[q * 3 + 1] - eye.y, centers[q * 3 + 2] - eye.z);
    bucket[q] = buckets - 1 - Math.min(buckets - 1, Math.floor(d * 4));
    start[bucket[q] + 1] += 1;
  }
  for (let b = 0; b < buckets; b += 1) start[b + 1] += start[b];
  const index = geometry.index.array;
  for (let q = 0; q < count; q += 1) {
    const o = start[bucket[q]] * 6, v = q * 4;
    start[bucket[q]] += 1;
    index[o] = v; index[o + 1] = v + 1; index[o + 2] = v + 2; index[o + 3] = v; index[o + 4] = v + 2; index[o + 5] = v + 3;
  }
  geometry.index.needsUpdate = true;
}
