// A small picture of a build for the owner's list (/admin/builds, worker/panel.js): the blocks that src/builder.js places for
// the plan, seen from above the south-east corner of the plot and from the south, as an SVG. It is drawn in the owner's
// browser (src/sketch-page.js), not in the Worker: a sculpture takes about 20 ms, twice the CPU a request gets on Workers Free.
// Nothing is drawn twice: every block shows three faces, each face is two triangles of one lattice, and of all the blocks over
// one triangle only the nearest is kept. Small things (flowers, torches, carpets, chains) are left out; glass and leaves are
// drawn as if solid.
//   sketch(plan) -> "<svg ...>...</svg>"   (about 20 KB; the plan as clean() in src/plan.js leaves it, as the gallery builds it)
//   sketchBlocks([[x, y, z, state], ...])   the same of blocks: a build made by hand (src/handmade.js)
import { SIZE, build } from "./builder.js";
import { AVERAGE } from "./sketch-colours.js"; // of the blocks for building by hand

// Too small to read in a picture this size: drawn as air, so what stands behind them shows.
const SMALL = /^(allium|azure_bluet|cornflower|dandelion|lily_of_the_valley|oxeye_daisy|poppy|pink_petals|fern|large_fern|short_grass|dead_bush|crimson_roots|crimson_fungus|nether_sprouts|seagrass|sugar_cane|sweet_berry_bush|cocoa|lily_pad|snow|end_rod|iron_chain|ladder|lantern|soul_lantern|flower_pot|campfire|lightning_rod|daruma|chochin_\w+|wa_andon|wa_bonsai|cup_wa_tea)$|_carpet$|_pressure_plate$/;
const DYES = {
  white: "#e9ecec", orange: "#f07613", magenta: "#bd44b3", light_blue: "#3aafd9", yellow: "#f8c627", lime: "#70b919", pink: "#ed8dac", gray: "#3e4447",
  light_gray: "#8e8e86", cyan: "#158991", purple: "#792aac", blue: "#35399d", brown: "#724728", green: "#546d1b", red: "#a12722", black: "#141519"
};
// The colour of a block, by its name: the first rule that matches, roughly the middle of its texture.
const COLOURS = [
  [/^water$/, "#3f76e4"], [/^lava$/, "#d25a12"], [/^magma_block$/, "#8e3d18"],
  [/^glass(_pane)?$/, "#cfe7ee"], [/^blue_ice$/, "#74a6f7"], [/^packed_ice$/, "#7da2e6"], [/ice$/, "#8db4fc"], [/^snow_block$/, "#f4fbfb"],
  [/^white_terracotta$/, "#d1b2a1"], [/^terracotta$/, "#985e43"],
  [/^cherry_leaves$/, "#e9a6c4"], [/^flowering_azalea_leaves$/, "#74803f"], [/^azalea(_leaves)?$/, "#5a7a2a"], [/^spruce_leaves$/, "#3d5f3d"], [/^birch_leaves$/, "#6b8f3f"],
  [/^dark_oak_leaves$/, "#3f6a1f"], [/^red_poplar_leaves$/, "#992c27"], [/^orange_poplar_leaves$/, "#bc5617"], [/^yellow_poplar_leaves$/, "#d68528"], [/leaves$/, "#4b8a2b"], [/^cactus$/, "#5a8a2e"],
  [/^grass_block$/, "#6a9a3c"], [/^moss_block$/, "#59702d"], [/^podzol$/, "#5b3f1d"], [/dirt$/, "#7a5537"], [/^dirt_path$/, "#94793f"], [/^gravel$/, "#847d7b"],
  [/^red_sand/, "#b5621f"], [/^sand$/, "#dbcfa3"], [/^clay$/, "#a0a6b3"], [/^packed_mud$|^mud_brick/, "#8e6b50"], [/^soul_soil$/, "#4c3a2e"],
  [/^stripped_birch/, "#c4b077"], [/^stripped_cherry/, "#d79499"], [/^stripped_crimson/, "#893a5b"], [/^stripped_dark_oak/, "#604a2e"], [/^stripped_/, "#74592f"],
  [/^birch_log$/, "#d8d7d2"], [/^cherry_log$/, "#36202b"], [/^crimson_stem$/, "#5c1a1e"], [/^jungle_log$/, "#554419"], [/^dark_oak_log$/, "#3c2e1a"], [/^spruce_(log|wood)$/, "#3b2612"], [/_log$|_wood$/, "#6d5533"],
  [/^dark_oak/, "#4a3018"], [/^spruce/, "#725430"], [/^birch/, "#c0af79"], [/^jungle/, "#a0734d"], [/^acacia/, "#a85a32"], [/^mangrove/, "#763631"], [/^cherry/, "#e2b2a6"],
  [/^bamboo/, "#c4af52"], [/^crimson_nylium$/, "#831f1f"], [/^crimson/, "#653147"], [/^warped/, "#2b6963"], [/^oak/, "#a2834f"],
  [/^shoji_wall$/, "#ede4cf"], [/^bookshelf$|^wa_shelf_books$/, "#745a36"], [/^crafting_table$/, "#81613a"], [/^barrel$|^wa_cask$/, "#86643b"], [/^lectern$/, "#ad8a51"],
  [/^wa_sack/, "#b9a37a"], [/^wa_table$/, "#6b4a2a"], [/^cushion_wa_red/, "#9a3b2b"], [/^cushion_wa_indigo/, "#2f3d6b"], [/^cushion_wa_ochre/, "#b08a3a"], [/^wa_tansu$/, "#7a4f2e"], [/^wa_taiko$/, "#9a3b2b"], [/^wa_bar$/, "#6b4a2a"], [/^wa_toro$/, "#8e8e86"], [/^enchanting_table$/, "#8b2828"],
  [/furnace$|^smoker$/, "#6e6e6e"], [/^anvil$/, "#444444"], [/^grindstone$/, "#8e8e8e"], [/^smithing_table$/, "#3a3b4a"], [/^lodestone$/, "#77787b"],
  [/^gilded_blackstone$/, "#382b26"], [/polished_blackstone/, "#332d34"], [/^blackstone/, "#2a2329"], [/^obsidian$/, "#0f0b19"], [/^basalt$/, "#505055"], [/^tuff$/, "#6c6d66"], [/^calcite$/, "#dfe0dc"],
  [/^deepslate_tile/, "#363637"], [/deepslate/, "#4a4a4d"],
  [/^mossy_/, "#6e775f"], [/^smooth_stone/, "#9e9e9e"], [/andesite/, "#848686"], [/^diorite/, "#bcbcbc"], [/granite/, "#9a6a59"], [/^(cracked_|chiseled_)?stone_brick/, "#7a7979"], [/^cobblestone|^stone/, "#7f7f7f"],
  [/^red_sandstone/, "#b5621f"], [/^smooth_sandstone/, "#e0d6aa"], [/sandstone/, "#d8cb9b"], [/^resin_brick/, "#c65e19"], [/^brick/, "#966153"],
  [/^red_nether_brick/, "#450709"], [/nether_brick/, "#2c161a"], [/^netherrack$/, "#612626"], [/^nether_wart_block$/, "#730303"], [/^shroomlight$/, "#f19646"],
  [/quartz/, "#ece6df"], [/^sea_lantern$/, "#acc8be"], [/^dark_prismarine/, "#335b4b"], [/prismarine/, "#63a29a"], [/^purpur/, "#a77aa7"],
  [/^(waxed_)?oxidized_/, "#4fab90"], [/^(waxed_)?weathered_/, "#6b9b6e"], [/^(waxed_)?exposed_/, "#a17d67"], [/copper/, "#bf6b50"], [/^iron_(block|bars)$/, "#d0d0d0"], [/^gold_block$/, "#f6d03d"], [/^diamond_block$/, "#62ede4"], [/^emerald_block$/, "#2acb57"],
  [/^pearlescent_froglight$/, "#f3e6e6"], [/^verdant_froglight$/, "#d4e8b6"]
];
const DYED = new RegExp(`^(${Object.keys(DYES).sort((a, b) => b.length - a.length).join("|")})_((concrete|wool)(_stairs|_slab)?|concrete_powder|cushion|terracotta|glazed_terracotta|stained_glass(_pane)?|shulker_box|banner|wall_banner)$`);
const FALLBACK = "#8a8a8a";

/** The colour of a state as "#rrggbb", null for what is not drawn; FALLBACK for a name no rule knows. */
export function colour(state) {
  if (!state) return null;
  const name = state.replace(/\[.*$/, "");
  const said = rule(name);
  return said !== undefined ? said : AVERAGE.has(name) ? AVERAGE.get(name) : FALLBACK;
}
/** What the rules above say of a name: a colour, null for what is not drawn, undefined when none knows it. */
export function rule(name) {
  if (SMALL.test(name)) return null;
  const dyed = DYED.exec(name) ?? /^bed_()(\w+)_(head|foot)$/.exec(name);
  if (dyed) return dyed[1] ? (dyed[2].startsWith("stained_glass") ? mix(DYES[dyed[1]], "#ffffff", 0.45) : DYES[dyed[1]]) : DYES[dyed[2]];
  return COLOURS.find(([test]) => test.test(name))?.[1];
}
export const known = (state) => colour(state) !== FALLBACK;

const mix = (a, b, share) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - share) + parseInt(b.slice(i, i + 2), 16) * share).toString(16).padStart(2, "0")).join("")}`;
const shade = (hex, light) => mix(hex, "#000000", 1 - light);
const LIGHT = { top: 1, south: 0.8, east: 0.64 }; // the sun is behind the viewer's left shoulder

/**
 * The picture of a plan: the build from above its south-east corner, and beside it straight from the south, where the
 * visitors stand (a sculpture faces them, and its outline is what a heart or a rude joke is told by).
 * Above the corner: on the screen x grows with x - z and y with x + z - 2y (both in half blocks), so the blocks on one line
 * (x+1, y+1, z+1) cover each other and the one with the greater x + y + z is in front. A block's hexagon is six triangles:
 * two of its top, two of its south face, two of its east face.
 */
export function sketch(plan) {
  return sketchBlocks(build(plan));
}
/** The same picture of blocks: [[x, y, z, state]] in plot cells, as build() gives them or a build made by hand. */
export function sketchBlocks(list) {
  const cells = new Map(); // "x,y,z" -> state: the last word on a cell counts, null is air
  for (const [x, y, z, state] of list) cells.set(`${x},${y},${z}`, state);
  const corner = new Map(), south = new Map(); // triangle -> [depth, fill, k, v, right]; "x,y" -> [z, hex]
  const put = (k, right, v, depth, fill) => {
    const key = `${k},${v},${right ? 1 : 0}`, was = corner.get(key);
    if (!was || was[0] < depth) corner.set(key, [depth, fill, k, v, right]);
  };
  for (const [cell, state] of cells) {
    const hex = colour(state);
    if (!hex) continue;
    const [x, y, z] = cell.split(",").map(Number), X = x - z, B = x + z - 2 * y, depth = x + y + z;
    const top = shade(hex, LIGHT.top), side = shade(hex, LIGHT.south), east = shade(hex, LIGHT.east);
    put(X - 1, true, B - 2, depth, top); put(X, false, B - 2, depth, top);
    put(X - 1, false, B - 1, depth, side); put(X - 1, true, B, depth, side);
    put(X, true, B - 1, depth, east); put(X, false, B, depth, east);
    const seen = south.get(`${x},${y}`);
    if (!seen || seen[0] < z) south.set(`${x},${y}`, [z, hex]);
  }
  if (!corner.size) return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2 1"/>';
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [, , k, v] of corner.values()) { x0 = Math.min(x0, k); x1 = Math.max(x1, k + 1); y0 = Math.min(y0, v); y1 = Math.max(y1, v + 2); }
  // One path a colour; a triangle with its upright side on the left is "M x y v2 l1-1 z", on the right "M x+1 y v2 l-1-1 z".
  const paths = new Map(), add = (fill, d) => { if (!paths.has(fill)) paths.set(fill, []); paths.get(fill).push(d); };
  for (const [, fill, k, v, right] of corner.values()) add(fill, `M${k - x0 + (right ? 1 : 0)} ${v - y0}v2l${right ? -1 : 1}-1z`);
  const iso = [...paths].map(([fill, list]) => `<path fill="${fill}" stroke="${fill}" d="${list.join("")}"/>`).join("");
  // From the south: the nearest block of every column, darker the farther back it stands; one rectangle a run of a colour.
  paths.clear();
  let top = -Infinity, bottom = Infinity;
  for (const key of south.keys()) { const y = Number(key.split(",")[1]); top = Math.max(top, y); bottom = Math.min(bottom, y); }
  for (let y = top; y >= bottom; y -= 1) {
    let run = null;
    const end = () => { if (run) add(run.fill, `M${run.from} ${top - y}h${run.n}v1h-${run.n}z`); run = null; };
    for (let x = 0; x < WIDE; x += 1) {
      const seen = south.get(`${x},${y}`), fill = seen && shade(seen[1], 0.5 + 0.5 * Math.max(0, seen[0]) / (WIDE - 1));
      if (run && fill === run.fill) run.n += 1; else { end(); if (fill) run = { fill, from: x, n: 1 }; }
    }
    end();
  }
  const flat = [...paths].map(([fill, list]) => `<path fill="${fill}" d="${list.join("")}"/>`).join("");
  // Half blocks are as high as they are wide in the numbers of the corner view, which is drawn half as high: a top is twice
  // as wide as it is high. The view from the south has blocks of one unit, as high as a block of the corner view.
  const w = x1 - x0, h = (y1 - y0) / 2, high = top - bottom + 1, gap = 4, all = w + gap + WIDE, tall = Math.max(h, high);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${all} ${tall}" width="${all * 4}" height="${tall * 4}">`
    + `<g transform="translate(0 ${tall - h}) scale(1 .5)" stroke-width=".08" stroke-linejoin="round">${iso}</g>`
    + `<g transform="translate(${w + gap} ${tall - high})" shape-rendering="crispEdges">${flat}</g></svg>`;
}
const WIDE = SIZE.w; // the plot, from west to east
