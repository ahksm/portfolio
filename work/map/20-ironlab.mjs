// IronLab: a workshop under the eastern hall, black and red, with a machine that is nearly finished.
import { blend, board, frame } from "../map-lib.mjs";
import { old } from "../north.mjs";

const { HOUSES } = old;

export default function ironlab(map) {
  const { sign } = HOUSES.find((h) => h.project === "ironlab");
  const wall = blend({ polished_blackstone_bricks: 6, cracked_polished_blackstone_bricks: 1 }), floor = blend({ deepslate_tiles: 5, cracked_deepslate_tiles: 1 });
  map.fill([17, 50, -3], [22, 53, 2], (x, y, z) => (map.name(x, y, z) && !/lantern|fence$/.test(map.name(x, y, z)) ? null : undefined)); // the flower bed in front
  map.fill([17, 49, -3], [23, 49, 2], (x, y, z) => ((x + z) % 3 ? "polished_andesite" : "stone_bricks"));
  map.fill([24, 49, 0], [33, 49, 10], (x, y, z) => (x === 24 || x === 33 || z === 0 || z === 10 ? "red_concrete" : floor(x, y, z)));
  map.fill([24, 50, 0], [33, 53, 10], null);
  map.fill([23, 50, -1], [23, 53, 11], wall); map.fill([34, 50, -1], [34, 53, 11], wall); map.fill([23, 50, -1], [34, 53, -1], wall); map.fill([23, 50, 11], [34, 53, 11], wall);
  // The front: half black, half red, like the logo.
  map.fill([22, 50, -2], [22, 53, 3], (x, y, z) => (z === -2 || z === 3 ? "polished_blackstone_wall" : y === 53 ? "polished_blackstone_slab" : z < 1 ? "black_concrete" : "red_concrete"));
  board(map, sign, "black_concrete");
  map.fill([22, 50, 1], [23, 51, 1], null); map.set(22, 52, 1, "black_concrete"); map.set(23, 52, 1, "polished_blackstone_bricks");
  map.door("ironlab", [22, 50, 1], "iron_door", "east");
  map.festive(21, 52, -2, "wreath[facing=west]");
  const f = frame(map, [24, 49, 0], "west"); // looks east: right is south; 11 wide, 10 deep
  f.front(9, 4, ["KKKWWWRRRRR", "KKKKWRRRRRR", "KKKKWRRRRRR", "KKKWWWRRRRR"], { K: "black_concrete", R: "red_concrete", W: "white_concrete" }, 0);
  f.fill([10, 1, 9], [10, 4, 9], "red_concrete");
  // Benches, forges, sparks.
  f.set(0, 1, 8, "anvil[facing=R]"); f.set(0, 1, 7, "smithing_table"); f.set(0, 1, 6, "blast_furnace[facing=R,lit=true]"); f.set(0, 2, 6, "blast_furnace[facing=R,lit=true]"); f.set(0, 1, 5, "blast_furnace[facing=R,lit=true]"); f.set(0, 1, 4, "grindstone[face=floor,facing=R]"); f.set(0, 1, 3, "crafting_table"); f.set(0, 2, 3, "screen_code[facing=R]"); f.set(0, 1, 2, "barrel[facing=up]"); f.set(0, 2, 2, "barrel[facing=R]");
  f.set(0, 2, 7, "potted_cactus");
  for (const v of [2, 3, 5, 6]) f.set(10, 1, v, "polished_blackstone_slab[type=top]");
  f.set(10, 2, 2, "screen_table[facing=L]"); f.set(10, 2, 3, "screen_code[facing=L]"); f.set(10, 2, 5, "screen_site[facing=L]"); f.set(10, 2, 6, "cup"); f.set(9, 1, 3, "dark_oak_stairs[facing=L]"); f.set(9, 1, 5, "dark_oak_stairs[facing=L]"); f.set(10, 1, 4, "barrel[facing=up]"); f.set(10, 1, 7, "stonecutter[facing=L]");
  // The iron golem on its stand: one arm is still on the bench.
  f.fill([6, 1, 5], [8, 1, 7], "polished_blackstone_slab"); f.set(7, 2, 6, "iron_block"); f.set(7, 3, 6, "iron_block"); f.set(6, 3, 6, "iron_block"); f.set(7, 4, 6, "carved_pumpkin[facing=F]"); f.set(8, 3, 6, "lightning_rod[facing=R]"); f.set(7, 1, 6, "redstone_block"); f.set(8, 2, 6, "iron_chain");
  f.set(8, 1, 8, "iron_block"); f.set(2, 1, 8, "redstone_block");
  for (const [u, v] of [[2, 3], [8, 3], [2, 7], [8, 7]]) f.set(u, 5, v, "redstone_lamp[lit=true]");
  for (const [u, v] of [[0, 9], [10, 0]]) f.set(u, 1, v, "lantern");
}
