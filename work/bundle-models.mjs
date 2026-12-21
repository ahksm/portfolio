// Build step: bundle every block model referenced by BLOCK_MODELS (plus its
// parent chain) into one JSON so the browser fetches 1 file instead of ~125.
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const MODELS = "assets/minecraft/models";

// Model names used by src/main.js BLOCK_MODELS (+ fallback + thin portal).
const seeds = [
  "block/grass_block", "block/dirt", "block/stone", "block/cobblestone",
  "block/mossy_cobblestone", "block/stone_bricks", "block/mossy_stone_bricks",
  "block/cracked_stone_bricks", "block/smooth_stone", "block/sand", "block/sandstone",
  "block/gravel", "block/bricks", "block/oak_planks", "block/spruce_planks",
  "block/oak_log", "block/spruce_log", "block/oak_leaves", "block/glass",
  "block/white_stained_glass", "block/light_blue_stained_glass", "block/blue_stained_glass",
  "block/quartz_block", "block/bookshelf", "block/crafting_table", "block/lectern",
  "block/bedrock", "block/glowstone", "block/sea_lantern", "block/shroomlight",
  "block/redstone_lamp", "block/iron_block", "block/gold_block", "block/diamond_block",
  "block/emerald_block", "block/lapis_block", "block/redstone_block", "block/piston",
  "block/lever", "block/netherrack", "block/nether_bricks", "block/soul_sand",
  "block/soul_soil", "block/magma_block", "block/obsidian", "block/crying_obsidian",
  "block/nether_portal_ns",
  // Japanese-style palette (sky-islands rebuild)
  "block/dark_oak_planks", "block/dark_oak_log", "block/cherry_planks",
  "block/cherry_log", "block/cherry_leaves", "block/bamboo_planks",
  "block/red_concrete", "block/red_terracotta", "block/white_concrete",
  "block/white_terracotta", "block/deepslate_tiles", "block/polished_andesite",
  "block/andesite", "block/lantern",
  "block/oak_stairs", "block/spruce_stairs", "block/dark_oak_stairs",
  "block/stone_brick_stairs", "block/deepslate_tile_stairs", "block/cobblestone_stairs",
  "block/oak_slab", "block/spruce_slab", "block/stone_brick_slab",
  "block/smooth_stone_slab", "block/deepslate_tile_slab",
  // Winter (src/world.js)
  "block/snow_height2", "block/snow_height4", "block/grass_block_snow", "block/ice"
];

const strip = (ref) => ref.replace(/^minecraft:/, "");
const bundle = {};
const queue = [...seeds];

while (queue.length) {
  const name = strip(queue.shift());
  if (bundle[name] !== undefined) {
    continue;
  }
  const file = `${MODELS}/${name}.json`;
  if (!existsSync(file)) {
    bundle[name] = {};
    continue;
  }
  const json = JSON.parse(readFileSync(file, "utf8"));
  bundle[name] = json;
  if (json.parent) {
    queue.push(json.parent);
  }
}

writeFileSync(`${MODELS}/block-bundle.json`, JSON.stringify(bundle));
console.log(`bundled ${Object.keys(bundle).length} models -> ${MODELS}/block-bundle.json`);
