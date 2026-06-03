// Maps pre-1.13 numeric (blockId, meta) -> modern { name, props } so the
// browser can resolve a model + rotation via the blockstate JSON.
// Covers every id:meta present in world-e901 (vanilla 1.12.2). Unknowns -> stone.

const COLORS = ["white", "orange", "magenta", "light_blue", "yellow", "lime", "pink", "gray",
  "light_gray", "cyan", "purple", "blue", "brown", "green", "red", "black"];
const WOOD = ["oak", "spruce", "birch", "jungle", "acacia", "dark_oak"];
// stairs facing meta: 0=east,1=west,2=south,3=north ; +4 => half=top
const STAIR_FACE = ["east", "west", "south", "north"];
function stairs(name, meta) {
  return { name, props: { facing: STAIR_FACE[meta & 3], half: (meta & 4) ? "top" : "bottom", shape: "straight" } };
}
// log axis from meta>>2: 0=y,1=x,2=z,3=all-sides(bark)
function logBlock(type, meta) {
  const a = (meta >> 2) & 3;
  if (a === 3) return { name: `${type}_wood`, props: { axis: "y" } };
  return { name: `${type}_log`, props: { axis: a === 1 ? "x" : a === 2 ? "z" : "y" } };
}
function slab(name, meta) { return { name, props: { type: (meta & 8) ? "top" : "bottom" } }; }

// FACING meta for furnace/chest/etc: 2=north,3=south,4=west,5=east
const HFACE = { 2: "north", 3: "south", 4: "west", 5: "east" };
// banner wall facing same mapping
const STONE_SLAB = ["smooth_stone", "sandstone", "oak", "cobblestone", "bricks", "stone_bricks", "nether_bricks", "quartz"];
const STONE_SLAB_NAME = ["smooth_stone_slab", "sandstone_slab", "petrified_oak_slab", "cobblestone_slab", "brick_slab", "stone_brick_slab", "nether_brick_slab", "quartz_slab"];
const STONE_DOUBLE = ["smooth_stone", "sandstone", "oak_planks", "cobblestone", "bricks", "stone_bricks", "nether_bricks", "quartz_block"];

export function legacyToModern(id, meta) {
  switch (id) {
    case 1: return { name: ["stone", "granite", "polished_granite", "diorite", "polished_diorite", "andesite", "polished_andesite"][meta] || "stone" };
    case 2: return { name: "grass_block", props: { snowy: "false" } };
    case 3: return { name: ["dirt", "coarse_dirt", "podzol"][meta] || "dirt" };
    case 4: return { name: "cobblestone" };
    case 5: return { name: `${WOOD[meta] || "oak"}_planks` };
    case 7: return { name: "bedrock" };
    case 9: return { name: "water", props: { level: "0" } };
    case 10: case 11: return { name: "lava", props: { level: "0" } };
    case 12: return { name: meta === 1 ? "red_sand" : "sand" };
    case 13: return { name: "gravel" };
    case 14: return { name: "gold_ore" };
    case 15: return { name: "iron_ore" };
    case 16: return { name: "coal_ore" };
    case 17: return logBlock(["oak", "spruce", "birch", "jungle"][meta & 3], meta);
    case 18: return { name: `${["oak", "spruce", "birch", "jungle"][meta & 3]}_leaves`, props: { persistent: "true", distance: "1" } };
    case 19: return { name: "sponge" };
    case 20: return { name: "glass" };
    case 24: return { name: ["sandstone", "chiseled_sandstone", "smooth_sandstone"][meta] || "sandstone" };
    case 25: return { name: "note_block" };
    case 31: return { name: meta === 2 ? "fern" : "short_grass" }; // 1=grass,2=fern
    case 35: return { name: `${COLORS[meta]}_wool` };
    case 37: return { name: "dandelion" };
    case 38: return { name: ["poppy", "blue_orchid", "allium", "azure_bluet", "red_tulip", "orange_tulip", "white_tulip", "pink_tulip", "oxeye_daisy"][meta] || "poppy" };
    case 41: return { name: "gold_block" };
    case 42: return { name: "iron_block" };
    case 43: return { name: STONE_DOUBLE[meta & 7] || "smooth_stone" }; // double slab -> full block
    case 44: return slab(STONE_SLAB_NAME[meta & 7] || "stone_slab", meta);
    case 45: return { name: "bricks" };
    case 46: return { name: "tnt" };
    case 47: return { name: "bookshelf" };
    case 48: return { name: "mossy_cobblestone" };
    case 49: return { name: "obsidian" };
    case 50: return { name: meta >= 1 && meta <= 4 ? "wall_torch" : "torch", props: meta >= 1 && meta <= 4 ? { facing: ["east", "west", "south", "north"][meta - 1] } : undefined };
    case 53: return stairs("oak_stairs", meta);
    case 54: return { name: "chest", props: { facing: HFACE[meta] || "north", type: "single" } };
    case 56: return { name: "diamond_ore" };
    case 57: return { name: "diamond_block" };
    case 58: return { name: "crafting_table" };
    case 61: case 62: return { name: "furnace", props: { facing: HFACE[meta] || "north", lit: id === 62 ? "true" : "false" } };
    case 64: return { name: "oak_door", props: doorProps(meta) };
    case 67: return stairs("cobblestone_stairs", meta);
    case 80: return { name: "snow_block" };
    case 82: return { name: "clay" };
    case 84: return { name: "jukebox" };
    case 85: return { name: "oak_fence" };
    case 87: return { name: "netherrack" };
    case 89: return { name: "glowstone" };
    case 95: return { name: `${COLORS[meta]}_stained_glass` };
    case 96: return { name: "oak_trapdoor", props: trapProps(meta) };
    case 98: return { name: ["stone_bricks", "mossy_stone_bricks", "cracked_stone_bricks", "chiseled_stone_bricks"][meta] || "stone_bricks" };
    case 102: return { name: "glass_pane" };
    case 108: return stairs("brick_stairs", meta);
    case 109: return stairs("stone_brick_stairs", meta);
    case 112: return { name: "nether_bricks" };
    case 113: return { name: "nether_brick_fence" };
    case 114: return stairs("nether_brick_stairs", meta);
    case 121: return { name: "end_stone" };
    case 125: return { name: `${WOOD[meta & 7] || "oak"}_planks` }; // double wooden slab -> planks
    case 126: return slab(`${WOOD[meta & 7] || "oak"}_slab`, meta);
    case 128: return stairs("sandstone_stairs", meta);
    case 129: return { name: "emerald_ore" };
    case 130: return { name: "ender_chest", props: { facing: HFACE[meta] || "north" } };
    case 133: return { name: "emerald_block" };
    case 134: return stairs("spruce_stairs", meta);
    case 135: return stairs("birch_stairs", meta);
    case 136: return stairs("jungle_stairs", meta);
    case 139: return { name: meta === 1 ? "mossy_cobblestone_wall" : "cobblestone_wall" };
    case 140: return { name: "flower_pot" };
    case 145: return { name: "anvil", props: { facing: (meta & 1) ? "west" : "north" } };
    case 155: return { name: "quartz_block" };
    case 156: return stairs("quartz_stairs", meta);
    case 159: return { name: `${COLORS[meta]}_terracotta` };
    case 160: return { name: `${COLORS[meta]}_stained_glass_pane` };
    case 161: return { name: `${["acacia", "dark_oak"][meta & 1]}_leaves`, props: { persistent: "true", distance: "1" } };
    case 162: return logBlock(["acacia", "dark_oak"][meta & 1], meta);
    case 163: return stairs("acacia_stairs", meta);
    case 164: return stairs("dark_oak_stairs", meta);
    case 166: return { name: "barrier", skip: true };
    case 167: return { name: "iron_trapdoor", props: trapProps(meta) };
    case 170: return { name: "hay_block", props: { axis: ["y", "x", "z"][(meta >> 2) & 3] || "y" } };
    case 171: return { name: `${COLORS[meta]}_carpet` };
    case 172: return { name: "terracotta" };
    case 173: return { name: "coal_block" };
    case 175: return { name: "tall_grass", props: { half: (meta & 8) ? "upper" : "lower" }, skip: (meta & 8) ? false : false }; // double plant (approx)
    case 176: return { name: "white_banner", banner: true, props: { rotation: String(meta) } };
    case 177: return { name: "white_wall_banner", banner: true, wall: true, props: { facing: HFACE[meta] || "north" } };
    case 179: return { name: ["red_sandstone", "chiseled_red_sandstone", "smooth_red_sandstone"][meta] || "red_sandstone" };
    case 180: return stairs("red_sandstone_stairs", meta);
    case 183: return { name: "spruce_fence_gate", props: fenceGate(meta) };
    case 184: return { name: "birch_fence_gate", props: fenceGate(meta) };
    case 185: return { name: "jungle_fence_gate", props: fenceGate(meta) };
    case 186: return { name: "dark_oak_fence_gate", props: fenceGate(meta) };
    case 187: return { name: "acacia_fence_gate", props: fenceGate(meta) };
    case 188: return { name: "spruce_fence" };
    case 189: return { name: "birch_fence" };
    case 190: return { name: "jungle_fence" };
    case 191: return { name: "dark_oak_fence" };
    case 192: return { name: "acacia_fence" };
    case 193: return { name: "spruce_door", props: doorProps(meta) };
    case 194: return { name: "birch_door", props: doorProps(meta) };
    case 195: return { name: "jungle_door", props: doorProps(meta) };
    case 196: return { name: "acacia_door", props: doorProps(meta) };
    case 197: return { name: "dark_oak_door", props: doorProps(meta) };
    case 206: return { name: "end_stone_bricks" };
    case 215: return { name: "red_nether_bricks" };
    case 216: return { name: "bone_block", props: { axis: ["y", "x", "z"][(meta >> 2) & 3] || "y" } };
    case 219: case 220: case 221: case 222: case 223: case 224: case 225: case 226:
    case 227: case 228: case 229: case 230: case 231: case 232: case 233: case 234:
      return { name: `${COLORS[id - 219]}_shulker_box` };
    case 251: return { name: `${COLORS[meta]}_concrete` };
    case 252: return { name: `${COLORS[meta]}_concrete_powder` };
    default: return { name: "stone", unknown: `${id}:${meta}` };
  }
}

// Door meta: lower half stores facing+open; upper half stores hinge+powered (bit3=upper).
function doorProps(meta) {
  const upper = (meta & 8) !== 0;
  if (upper) return { half: "upper", hinge: (meta & 1) ? "right" : "left", powered: "false", facing: "north", open: "false" };
  return { half: "lower", facing: ["east", "south", "west", "north"][meta & 3], open: (meta & 4) ? "true" : "false", hinge: "left", powered: "false" };
}
// Trapdoor meta (1.12): bits0-1 facing 0=south,1=north,2=east,3=west; +4 open; +8 top half.
function trapProps(meta) {
  return { facing: ["south", "north", "east", "west"][meta & 3], open: (meta & 4) ? "true" : "false", half: (meta & 8) ? "top" : "bottom" };
}
function fenceGate(meta) {
  return { facing: ["south", "west", "north", "east"][meta & 3], open: (meta & 4) ? "true" : "false", in_wall: "false" };
}
