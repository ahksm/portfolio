// The hall of skills under the eastern house: tuff and copper, four niches on either side with an ore in each,
// the boards over them, and at the end of the copper path a forge between two falls of lava.
import { blend, chance } from "../map-lib.mjs";
import { old } from "../north.mjs";

const { FORGE } = old;
const ORES = ["diamond_ore", "lapis_ore", "iron_ore", "gold_ore", "emerald_ore", "redstone_ore", "coal_ore", "copper_ore"];
const [X0, X1, Z0, Z1, FLOOR, TOP] = [21, 40, -1, 9, 34, 42]; // the shell, walls included
const PILLARS = [22, 26, 30, 34, 38];

export default function forge(map) {
  // What is left of the old cave around the hall: nobody sees it any more.
  map.fill([X0 + 1, FLOOR + 1, -9], [X1, 46, 15], (x, y, z) => (/^(light|moss_carpet|short_grass|fern|azalea|flowering_azalea|hanging_roots|spore_blossom|glow_lichen|lantern|.*vines?(_plant)?|pointed_dripstone|.*_(fence|stairs|slab|trapdoor|bars|log|furnace|table|cauldron)|grindstone|barrel|anvil|torch)$/.test(map.name(x, y, z) ?? "") ? null : undefined));

  // ---- The front: a mossy wall with an arch ----
  const rock = blend({ moss_block: 5, stone: 2, tuff: 2, mossy_cobblestone: 1 });
  map.fill([X0, FLOOR, -9], [X0, 46, 15], (x, y, z) => { const n = map.name(x, y, z); return !n || !map.name(x - 1, y, z) ? rock(x, y, z) : undefined; });

  // ---- The shell ----
  const bricks = blend({ tuff_bricks: 7, polished_tuff: 1 });
  map.fill([X0, FLOOR, Z0], [X1, TOP, Z1], (x, y, z) => {
    const side = z === Z0 || z === Z1, end = x === X0 || x === X1;
    if (y === FLOOR) return z >= 3 && z <= 5 ? "waxed_cut_copper" : (x + z) % 2 ? "polished_tuff" : "tuff_bricks";
    if (y === TOP) return z >= 3 && z <= 5 ? null : "tuff_bricks";
    if (side) return y <= 37 ? "deepslate_tiles" : "tuff_bricks";
    return end ? bricks(x, y, z) : null;
  });
  // The middle of the ceiling is one block higher.
  map.fill([X0, TOP, 2], [X1, TOP + 1, 6], (x, y, z) => (z === 2 || z === 6 || y === TOP + 1 || x === X0 || x === X1 ? "tuff_bricks" : null));
  for (const x of PILLARS) map.fill([x, TOP, 3], [x, TOP, 5], "waxed_cut_copper");

  // ---- The niches ----
  for (const [z, front, way] of [[0, 1, "south"], [8, 7, "north"]]) {
    map.fill([X0 + 1, 35, z], [X1 - 2, TOP - 1, z], (x, y) => (PILLARS.includes(x) ? (y === 35 || y === 41 ? "chiseled_tuff_bricks" : "polished_tuff") : y <= 37 ? null : y === 40 ? "waxed_cut_copper" : y === 41 ? "tuff_bricks" : "deepslate_tiles"));
    for (const x of PILLARS) { map.set(x, 35, front, `tuff_brick_stairs[facing=${way === "south" ? "north" : "south"}]`); map.set(x, 41, front, `tuff_brick_stairs[facing=${way === "south" ? "north" : "south"},half=top]`); map.set(x, 40, front, "lantern[hanging=true]"); }
  }
  FORGE.ores.forEach(([x, y, z], i) => {
    map.set(x, y, z, ORES[i]); map.set(x, y - 1, z, "chiseled_tuff_bricks"); map.set(x, y + 1, z, "waxed_copper_bulb[lit=true,powered=false]");
    for (const s of [-1, 1]) map.set(x + s, y - 1, z, `tuff_brick_stairs[facing=${s < 0 ? "east" : "west"}]`);
  });

  // ---- The arch ----
  map.fill([X0, 35, 2], [X0, 39, 6], (x, y, z) => (y === 39 && (z === 2 || z === 6) ? undefined : null));
  map.set(X0, 39, 2, "tuff_brick_stairs[facing=north,half=top]"); map.set(X0, 39, 6, "tuff_brick_stairs[facing=south,half=top]");
  map.fill([X0, 40, 1], [X0, 41, 7], "deepslate_tiles"); map.fill([X0, 42, 1], [X0, 42, 7], "waxed_cut_copper");
  for (const z of [1, 7]) { map.fill([X0, 35, z], [X0, 41, z], (x, y) => (y === 35 || y === 41 ? "chiseled_tuff_bricks" : "polished_tuff")); map.set(X0 - 1, 38, z, "lantern"); map.set(X0 - 1, 37, z, "tuff_brick_wall"); for (let y = 35; y < 37; y += 1) map.set(X0 - 1, y, z, "tuff_brick_wall"); }

  // ---- The forge at the end ----
  const E = X1 - 1; // the last free column
  for (const z of [1, 7]) { map.fill([E, 35, z], [E, 41, z], "lava"); map.fill([E - 1, 35, z], [E - 1, 41, z], "iron_bars"); }
  for (const z of [0, 8]) map.fill([E, 35, z], [E, 41, z], "polished_tuff");
  for (const z of [2, 6]) map.fill([E, 35, z], [E, 41, z], (x, y) => (y === 35 || y === 41 ? "chiseled_tuff_bricks" : "waxed_cut_copper"));
  map.fill([E, 35, 3], [E, 36, 5], (x, y, z) => (y === 35 ? "blast_furnace[facing=west,lit=true]" : z === 4 ? "waxed_copper_bulb[lit=true,powered=false]" : "blast_furnace[facing=west,lit=true]"));
  map.fill([E, 37, 3], [E, 41, 5], (x, y) => (y === 37 || y === 41 ? "waxed_cut_copper" : "deepslate_tiles"));
  for (const [x, z, what] of [[36, 6, "smithing_table"], [36, 2, "anvil[facing=north]"], [37, 2, "grindstone[face=floor,facing=south]"], [37, 6, "water_cauldron[level=3]"]]) map.set(x, 35, z, what);

  // The beam of the old cave hung before the sign.
  map.fill([12, 39, -2], [X0 - 1, 45, 9], (x, y, z) => (/_(log|wood|planks|fence|trapdoor|slab|stairs)$|^(glowstone|lantern|chain|light|cave_vines.*|pointed_dripstone|hanging_roots|spore_blossom|vine)$/.test(map.name(x, y, z) ?? "") && !(x <= 12 && y === 39) ? null : undefined));

  // ---- The way from the station: the pool of lava makes room ----
  const path = blend({ tuff_bricks: 4, polished_tuff: 2, moss_block: 1 });
  map.fill([16, FLOOR, 0], [X0 - 1, FLOOR, 6], (x, y, z) => (z >= 3 && z <= 5 && x > 17 ? "waxed_cut_copper" : path(x, y, z)));
  map.fill([16, FLOOR + 1, 0], [X0 - 1, FLOOR + 5, 6], (x, y, z) => (map.name(x, y, z) && !(x === X0 - 1 && (z === 1 || z === 7)) ? null : undefined));
  map.fill([13, FLOOR, 7], [X0 - 1, FLOOR, 7], (x, y, z) => (map.name(x, y, z) === "lava" ? (chance(x, y, z) < 0.5 ? "polished_tuff" : "tuff_bricks") : undefined));
  map.fill([X0 - 1, FLOOR, 8], [X0 - 1, FLOOR, 12], (x, y, z) => (map.name(x, y, z) === "lava" ? "magma_block" : undefined));
}
