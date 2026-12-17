// Anilay: a club with a stage, a big screen, a glass room for voices and shelves of manga.
import { board, chance, frame, hang } from "../map-lib.mjs";
import { old } from "../north.mjs";

const { HOUSES } = old;

export default function anilay(map) {
  const { sign } = HOUSES.find((h) => h.project === "anilay");
  // The way in: two steps and a double door in the porch.
  map.fill([-4, 50, -19], [2, 53, -19], (x, y, z) => (/grass|azalea|leaves|bluet|fern/.test(map.name(x, y, z) ?? "") ? null : undefined));
  map.fill([-2, 52, -23], [0, 54, -20], null); map.fill([-2, 51, -23], [0, 51, -20], "polished_andesite");
  map.fill([-3, 50, -19], [1, 50, -19], "polished_andesite"); map.fill([-2, 51, -19], [0, 51, -19], "red_carpet");
  for (const x of [-2, -1, 0]) { map.set(x, 50, -18, "stone_brick_stairs[facing=north]"); map.set(x, 51, -19, "stone_brick_stairs[facing=north]"); }
  map.fill([-2, 54, -20], [0, 54, -20], "red_concrete");
  map.set(-2, 52, -20, "stripped_cherry_log"); map.set(-2, 53, -20, "stripped_cherry_log"); map.set(0, 52, -20, "stripped_cherry_log"); map.set(0, 53, -20, "stripped_cherry_log");
  map.door("anilay", [-1, 52, -20], "cherry_door", "north");
  map.fill([-3, 51, -23], [-3, 54, -21], "red_concrete"); map.fill([1, 51, -23], [1, 54, -21], "red_concrete"); map.fill([-2, 55, -23], [0, 55, -21], "black_concrete"); map.set(-1, 55, -22, "pearlescent_froglight");
  for (const x of [-2, -1, 0]) map.set(x, 55, -19, "cherry_slab");
  // The gate of a shrine around the porch: everybody knows what that means.
  for (const x of [-5, 3]) map.fill([x, 50, -18], [x, 57, -18], "red_concrete");
  map.fill([-6, 57, -18], [4, 57, -18], "red_concrete"); map.fill([-7, 58, -18], [5, 58, -18], "black_concrete"); map.set(-7, 59, -18, "black_concrete"); map.set(5, 59, -18, "black_concrete");
  board(map, sign, "black_concrete", "red_concrete");
  map.fill([-4, 54, -18], [2, 54, -18], "dark_oak_slab[type=top]");
  for (const x of [-4, 2]) map.set(x, 53, -18, "lantern[hanging=true]");

  const f = frame(map, [-11, 51, -24], "south"); // 17 wide, 10 deep, the floor is h = 0
  f.fill([0, 0, 0], [16, 0, 9], (u, h, v) => ((u + v) % 2 ? "black_concrete" : "gray_concrete"));
  f.fill([7, 0, 0], [9, 0, 5], "red_wool");
  // The stage.
  f.fill([3, 1, 7], [13, 1, 9], "cherry_planks"); f.fill([3, 1, 6], [13, 1, 6], "cherry_stairs[facing=B]");
  f.fill([4, 2, 9], [12, 6, 9], (u, h) => (u === 4 || u === 12 || h === 6 || h === 2 ? "black_concrete" : { 3: "red_concrete", 4: "red_concrete", 5: "red_concrete" }[h]));
  for (const [u, h] of [[7, 5], [7, 4], [7, 3], [8, 4]]) f.set(u, h, 9, "white_concrete"); // play
  for (const u of [3, 13]) { f.fill([u, 2, 8], [u, 3, 8], "note_block"); f.set(u, 4, 8, "pearlescent_froglight"); }
  f.set(8, 2, 7, "lightning_rod"); f.set(6, 2, 8, "jukebox"); f.set(10, 2, 8, "gold_block"); f.set(10, 3, 8, "light_weighted_pressure_plate"); // the coin economy
  f.fill([4, 8, 7], [12, 8, 7], (u) => (u % 2 ? "redstone_lamp[lit=true]" : "black_concrete"));
  // Seats.
  for (const v of [2, 4]) for (const u of [4, 5, 6, 10, 11, 12]) f.set(u, 1, v, "cherry_stairs[facing=F]");
  // The voice room.
  f.fill([0, 1, 0], [3, 4, 0], null); f.fill([3, 1, 0], [3, 3, 4], "light_blue_stained_glass"); f.fill([0, 1, 5], [3, 3, 5], "light_blue_stained_glass"); f.fill([0, 4, 0], [3, 4, 5], "blue_concrete");
  f.fill([3, 1, 2], [3, 2, 2], null); f.fill([0, 0, 0], [2, 0, 4], "blue_wool"); f.set(1, 4, 2, "pearlescent_froglight");
  f.set(1, 1, 2, "blue_concrete"); f.set(1, 2, 2, "lightning_rod"); f.set(0, 1, 1, "spruce_stairs[facing=L]"); f.set(0, 1, 3, "spruce_stairs[facing=L]"); f.set(1, 1, 4, "spruce_stairs[facing=B]"); f.set(2, 1, 0, "potted_blue_orchid");
  // Manga, and a table with noodles.
  f.fill([16, 1, 0], [16, 3, 5], (u, h, v) => (chance(u, h, v, 8) < 0.75 ? "bookshelf" : "chiseled_bookshelf[facing=L]")); f.fill([16, 4, 0], [16, 4, 5], "cherry_slab");
  f.set(14, 1, 3, "cherry_slab[type=top]"); f.set(14, 1, 2, "cherry_slab[type=top]"); f.set(14, 2, 2, "cup"); f.set(14, 2, 3, "screen_site[facing=R]"); f.set(13, 1, 2, "cherry_stairs[facing=L]"); f.set(13, 1, 3, "cherry_stairs[facing=L]");
  for (const [u, v] of [[2, 7], [14, 7]]) { f.set(u, 1, v, "cherry_leaves[persistent=true]"); f.set(u, 2, v, "cherry_leaves[persistent=true]"); }
  for (const [u, v] of [[5, 3], [11, 3], [8, 5], [2, 8], [14, 5]]) hang(map, f.at(u, 0, v), 51, "lantern[hanging=true]");
}
