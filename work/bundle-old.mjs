// Build step: the old textures for the portal to childhood (src/features/nostalgia.js), in two small pictures.
//   textures/old/blocks.png   tiles of 16 x 16, 32 in a row; models/old.json says which one belongs to which texture
//   textures/old/skins.png    the skins of today's atlas that have an old look, each with its place there
// and the few pieces of the old interface that differ. Needs assets/minecraft/programmer_art/ and the
// result of work/bundle-entities.mjs.
import { mkdirSync, copyFileSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const ROOT = "assets/minecraft", OLD = `${ROOT}/programmer_art/textures`, OUT = `${ROOT}/textures/old`;
const PX = 16, ROW = 32;
mkdirSync(OUT, { recursive: true });
const picture = async (file) => {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { w: info.width, h: info.height, data };
};
const piece = (p, x, y, w, h) => Buffer.concat(Array.from({ length: h }, (_, line) => p.data.subarray(((y + line) * p.w + x) * 4, ((y + line) * p.w + x + w) * 4)));

// ---- Blocks ----
const tiles = [], blocks = {}; // "block/stone": [first tile, how many frames]
for (const file of readdirSync(`${OLD}/block`).filter((name) => name.endsWith(".png"))) {
  const p = await picture(`${OLD}/block/${file}`);
  if (p.w !== PX) throw new Error(`${file} is ${p.w} wide`);
  blocks[`block/${file.slice(0, -4)}`] = [tiles.length, p.h / PX];
  for (let y = 0; y < p.h; y += PX) tiles.push(piece(p, 0, y, PX, PX));
}
// Wool as it was before it was knitted, from the one picture that held all blocks of Beta 1.7.3.
const terrain = await picture(`${ROOT}/programmer_art/beta/terrain.png`);
const WOOL = { white: 64, black: 113, gray: 114, red: 129, pink: 130, green: 145, lime: 146, brown: 161, yellow: 162, blue: 177, light_blue: 178, purple: 193, magenta: 194, cyan: 209, orange: 210, light_gray: 225 };
for (const [colour, i] of Object.entries(WOOL)) {
  blocks[`block/${colour}_wool`] = [tiles.length, 1];
  tiles.push(piece(terrain, (i % 16) * PX, Math.floor(i / 16) * PX, PX, PX));
}
// What nobody had yet looks like what people built with instead: wool for concrete, plain stone for the depths.
const names = readdirSync(`${ROOT}/textures/block`).filter((name) => name.endsWith(".png")).map((name) => name.slice(0, -4));
const BEFORE = [
  [/^(\w+)_concrete$/, "$1_wool"], [/^deepslate_(\w+_ore)$/, "$1"], [/^(deepslate|deepslate_top|tuff|polished_tuff)$/, "stone"],
  [/^(cobbled_deepslate|blackstone|blackstone_top)$/, "cobblestone"], [/^(deepslate_tiles|deepslate_bricks|tuff_bricks)$/, "stone_bricks"],
  [/^cracked_deepslate_(tiles|bricks)$/, "cracked_stone_bricks"], [/^(polished_deepslate|chiseled_tuff_bricks)$/, "smooth_stone"],
  [/^((cracked_)?polished_blackstone_bricks)$/, "nether_bricks"], [/^stripped_(\w+)_log$/, "$1_planks"], [/^cherry_planks$/, "birch_planks"]
];
for (const name of names) {
  const rule = !blocks[`block/${name}`] && BEFORE.find(([test]) => test.test(name));
  const was = rule && blocks[`block/${name.replace(...rule)}`];
  if (was) blocks[`block/${name}`] = was;
}
const height = Math.ceil(tiles.length / ROW) * PX;
const sheet = Buffer.alloc(ROW * PX * height * 4);
tiles.forEach((data, i) => {
  const x = (i % ROW) * PX, y = Math.floor(i / ROW) * PX;
  for (let line = 0; line < PX; line += 1) data.copy(sheet, ((y + line) * ROW * PX + x) * 4, line * PX * 4, (line + 1) * PX * 4);
});
await sharp(sheet, { raw: { width: ROW * PX, height, channels: 4 } }).png({ compressionLevel: 9 }).toFile(`${OUT}/blocks.png`);

// ---- Skins ----
const { places } = JSON.parse(readFileSync(`${ROOT}/models/entities.json`, "utf8"));
const at = (p, x, y) => (y * p.w + x) * 4;
const clear = (p, [x0, y0, w, h]) => { for (let y = y0; y < y0 + h; y += 1) p.data.fill(0, at(p, x0, y), at(p, x0 + w - 1, y) + 4); return p; };
const under = (top, bottom) => {
  const out = { w: 64, h: 64, data: Buffer.alloc(64 * 64 * 4) };
  [top, bottom].forEach((p, i) => p.data.copy(out.data, i * 64 * 32 * 4, 0, 64 * 32 * 4));
  return out;
};
const skin = (name) => picture(`${OLD}/entity/${name}.png`);
const villager = clear(clear(await skin("villager/villager"), [32, 0, 32, 18]), [30, 47, 34, 17]); // the hood belongs to a shape the game no longer has
const skins = {};
for (const name of Object.keys(places)) if (name.startsWith("villager/")) skins[name] = villager; // one robe for all professions
for (const coat of ["red", "siamese", "black"]) skins[`cat/${coat}`] = skins[`cat/${coat}_asleep`] = await skin(`cat/${coat}`);
skins["cat/tabby"] = skins["cat/tabby_asleep"] = await skin("cat/ocelot"); // before there were eleven breeds
for (const coat of ["wolf", "wolf_snowy", "wolf_ashen", "wolf_black"]) skins[`wolf/${coat}`] = await skin("wolf/wolf");
skins["wolf/collar"] = await skin("wolf/wolf_collar");
for (const colour of ["blue", "green", "red_blue", "yellow_blue", "grey"]) skins[`parrot/${colour}`] = await skin(`parrot/parrot_${colour}`);
skins["polar_bear/polar_bear"] = await skin("bear/polarbear");
skins["snow_golem/snow_golem"] = await skin("snow_golem");
skins["entity/minecart"] = await skin("minecart");
skins.sheep = under(await skin("sheep/sheep"), await skin("sheep/sheep_wool"));
skins.pig = under(await skin("pig/temperate_pig"), await skin("equipment/pig_saddle/saddle"));
skins.chicken = await skin("chicken/temperate_chicken");
for (const item of readdirSync(`${OLD}/item`).filter((name) => name.endsWith(".png"))) {
  const p = await picture(`${OLD}/item/${item}`);
  if (p.w === PX && p.h === PX) skins[`item/${item.slice(0, -4)}`] = p;
}
const drawn = new Map(), found = {};
let x = 0, y = 0, row = 0;
for (const [name, p] of Object.entries(skins).sort(([, a], [, b]) => b.h - a.h || b.w - a.w)) {
  if (!drawn.has(p)) {
    if (x + p.w > 512) { x = 0; y += row; row = 0; }
    drawn.set(p, [x, y, p.w, p.h]);
    x += p.w; row = Math.max(row, p.h);
  }
  found[name] = drawn.get(p);
}
const wall = Buffer.alloc(512 * (y + row) * 4);
for (const [p, [px, py]] of drawn) for (let line = 0; line < p.h; line += 1) p.data.copy(wall, ((py + line) * 512 + px) * 4, line * p.w * 4, (line + 1) * p.w * 4);
await sharp(wall, { raw: { width: 512, height: y + row, channels: 4 } }).png({ compressionLevel: 9 }).toFile(`${OUT}/skins.png`);

// ---- Interface: only these pieces ever changed ----
for (const name of ["sprites/widget/button_highlighted", "sprites/widget/slider_handle_highlighted", "sprites/toast/wooden_planks", "menu_background", "menu_list_background"]) {
  copyFileSync(`${OLD}/gui/${name}.png`, `${OUT}/${name.split("/").at(-1)}.png`);
}

writeFileSync(`${ROOT}/models/old.json`, JSON.stringify({ blocks, skins: found }));
console.log(`old textures: ${Object.keys(blocks).length} blocks on ${tiles.length} tiles, ${Object.keys(found).length} skins and items -> ${OUT}`);
