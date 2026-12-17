// Seven houses around the plaza: one for every project, the last one free. Each can be told by its looks before its
// name is read.
import { old } from "../north.mjs";

const { HOUSES } = old;
import { blend, chance, frame, lamp } from "../map-lib.mjs";

const SIDE = { 0: [0, 1], 90: [-1, 0], 180: [0, -1], 270: [1, 0] };

export default function houses(map) {
  for (const build of [sorevis, ayalito, anilay, montix, ironlab, kartext, yours]) build(map, HOUSES.find((h) => h.project === build.name));
}

// The blank board that the game writes the name on, with a rim and lamps that shine on it.
function board(map, { at: [x, y, z], width, height, yaw }, face, rim) {
  const [dx, dz] = SIDE[yaw], bx = Math.round(x - dx * 0.51), bz = Math.round(z - dz * 0.51), along = dx ? [0, 1] : [1, 0];
  const y0 = Math.round(y - (height - 1) / 2), half = (width - 1) / 2;
  for (let u = -half - (rim ? 1 : 0); u <= half + (rim ? 1 : 0); u += 1) for (let h = 0; h < height; h += 1) map.set(bx + along[0] * u, y0 + h, bz + along[1] * u, Math.abs(u) > half ? rim : face);
  // Lanterns on brackets above the board, in front of it.
  for (const u of [-half - 1, half + 1]) { // beside the letters, not before them
    const a = bx + along[0] * u + dx, b = bz + along[1] * u + dz;
    if (!map.name(a, y0 + height, b) && !map.name(a, y0 + height - 1, b)) { map.set(a, y0 + height, b, "spruce_slab"); map.set(a, y0 + height - 1, b, "lantern[hanging=true]"); }
  }
  return { bx, y0, bz, along, half };
}
const swap = (map, a, b, what, state) => map.fill(a, b, (x, y, z) => { const n = map.name(x, y, z); return n && what.test(n) ? (typeof state === "function" ? state(x, y, z) : state) : undefined; });

// Sorevis: a salon. Cream and green, mirrors, chairs, a calendar where every slot is taken.
function sorevis(map, { sign }) {
  board(map, sign, "green_concrete", "stripped_birch_log");
  // The calendar on the wall across from the door: seven days, green is booked, gold is the next visitor.
  const cal = frame(map, [-32, 50, 7], "east");
  cal.fill([0, 0, 1], [6, 5, 1], (u, h) => (h === 5 ? "green_concrete" : h === 4 ? "white_concrete" : u === 2 && h === 2 ? "gold_block" : chance(u, h, 4, 7) < 0.72 ? "lime_concrete" : "white_concrete"));
  cal.set(3, 5, 1, "white_concrete");
  cal.fill([-1, 0, 1], [-1, 5, 1], "stripped_birch_log"); cal.fill([7, 0, 1], [7, 5, 1], "stripped_birch_log");
  // The front desk.
  const desk = frame(map, [-29, 50, 6], "east");
  desk.fill([0, 0, 0], [4, 0, 0], "smooth_quartz"); desk.set(0, 0, 1, "smooth_quartz"); desk.set(1, 1, 0, "screen_table[facing=B]"); desk.set(2, 1, 0, "screen_site[facing=B]"); desk.set(4, 1, 0, "potted_pink_tulip"); desk.set(0, 1, 0, "cup");
  desk.set(1, 0, 1, "birch_stairs[facing=F]"); desk.set(2, 0, 1, "birch_stairs[facing=F]");
  map.fill([-26, 50, 3], [-24, 50, 5], "green_carpet");
  // Places to work at on both sides of the long room: a mirror with lamps, a shelf, a chair.
  const things = ["potted_azalea_bush", "pink_candle[candles=3,lit=true]", "cup", "potted_white_tulip", "lime_candle[candles=2,lit=true]", "potted_allium"];
  [-11, -7, -3].forEach((z, i) => {
    for (const [open, at] of [["east", [-31, 50, z + 1]], ["west", [-27, 50, z - 1]]]) {
      const f = frame(map, at, open), n = i * 2 + (open === "west" ? 1 : 0);
      f.fill([0, 0, 1], [2, 4, 1], null); f.fill([0, 0, 1], [2, 0, 1], "smooth_quartz");
      f.fill([0, 1, 2], [2, 3, 2], (u, h) => (u === 1 || h === 2 ? "light_blue_stained_glass" : "smooth_sandstone")); f.fill([0, 1, 3], [2, 3, 3], "white_concrete");
      f.set(0, 1, 1, things[n]); f.set(2, 1, 1, things[(n + 3) % 6]); f.set(1, 4, 1, "ochre_froglight"); f.set(0, 4, 1, "stripped_birch_log[axis=U]"); f.set(2, 4, 1, "stripped_birch_log[axis=U]");
      f.set(1, 0, 0, "quartz_stairs[facing=F]");
    }
  });
  for (const z of [-9, -5, -1]) for (const x of [-32, -26]) { map.set(x, 50, z, "stripped_birch_log"); map.set(x, 51, z, "potted_fern"); }
  map.fill([-29, 50, -11], [-29, 50, 1], "green_carpet");
  // Somewhere to wait.
  for (const x of [-24, -23]) { map.set(x, 50, 8, "quartz_stairs[facing=south]"); }
  map.set(-25, 50, 8, "potted_azalea_bush"); map.set(-22, 50, 7, "potted_bamboo");
  // The porch.
  for (const z of [1, 7]) { map.set(-17, 50, z, "flower_pot"); map.set(-17, 50, z, "flowering_azalea"); }
  map.festive(-17, 53, 1, "wreath[facing=east]"); map.festive(-17, 53, 7, "wreath[facing=east]");
}

// Ayalito: the first hall is full of coffee machines, the second is the store behind them.
function ayalito(map, { sign }) {
  board(map, sign, "brown_concrete", "stripped_jungle_log");
  swap(map, [23, 54, -1], [46, 62, 21], /^(furnace|note_block|crafting_table)$/, (x, y, z) => (z < 8 && x < 32 ? null : `barrel[facing=${["up", "west", "south", "up"][Math.floor(chance(x, y, z) * 4)]}]`));
  // A cup over the gate.
  for (const z of [3, 9]) { map.set(17, 54, z, "brown_concrete"); map.set(17, 55, z, "white_concrete"); }
  const bar = frame(map, [25, 54, 3], "south");
  bar.fill([0, 1, 0], [6, 3, 2], null);
  for (let u = 1; u <= 5; u += 1) {
    const odd = u % 2;
    bar.set(u, 1, 2, "dropper[facing=F]"); bar.set(u, 2, 2, "dispenser[facing=F]"); bar.set(u, 3, 2, odd ? "ochre_froglight" : "brown_concrete"); bar.set(u, 4, 2, "stripped_jungle_log[axis=U]");
    bar.set(u, 1, 1, odd ? "cup" : "polished_blackstone_pressure_plate");
  }
  bar.set(0, 1, 2, "stripped_jungle_log"); bar.set(0, 2, 2, "stripped_jungle_log"); bar.set(0, 3, 2, "stripped_jungle_log"); bar.set(6, 1, 2, "stripped_jungle_log"); bar.set(6, 2, 2, "stripped_jungle_log"); bar.set(6, 3, 2, "stripped_jungle_log");
  bar.set(0, 1, 1, "barrel[facing=up]"); bar.set(0, 2, 1, "potted_jungle_sapling"); bar.set(6, 1, 1, "composter[level=0]");
  for (const u of [2, 4]) { bar.set(u, 1, -1, "dark_oak_fence"); bar.set(u, 2, -1, "brown_carpet"); }
  // The store: shelves to the ceiling, a line of rails for the carts, a code to scan at the end.
  const store = frame(map, [26, 54, 10], "north"); // the visitor looks south, right is west
  map.fill([25, 55, 10], [30, 58, 18], (x, y, z) => (/slab|fence|note|barrel|crafting|furnace/.test(map.name(x, y, z) ?? "") ? null : undefined));
  for (const x of [25, 31]) for (let z = 10; z <= 18; z += 1) {
    if (z % 4 === 2) { map.fill([x, 55, z], [x, 58, z], "stripped_jungle_log"); continue; }
    for (const y of [55, 57]) if (chance(x, y, z, 3) < 0.85) map.set(x, y, z, `barrel[facing=${x < 28 ? "east" : "west"}]`);
    map.set(x, 56, z, "jungle_slab[type=bottom]"); if (chance(x, 58, z, 3) < 0.5) map.set(x, 58, z, "barrel[facing=up]");
  }
  for (let z = 10; z <= 18; z += 1) map.set(28, 55, z, z === 10 || z === 18 ? "rail" : "rail");
  const code = ["#####", "#.#.#", "##.##", ".#.#.", "###.#"];
  code.forEach((row, i) => [...row].forEach((c, u) => map.set(26 + u, 59 - i, 19, c === "#" ? "black_concrete" : "white_concrete")));
  void store;
  // A map of the routes on the floor of the eastern wing: machines stand on it, the way between them is red.
  map.fill([37, 53, 6], [42, 53, 10], (x, y, z) => ((x + z) % 2 ? "green_wool" : "lime_wool"));
  for (const [x, z] of [[38, 6], [38, 7], [38, 8], [39, 8], [40, 8], [41, 8], [42, 8], [42, 9], [40, 9], [40, 10]]) map.set(x, 53, z, "red_wool");
  map.fill([37, 54, 6], [40, 56, 10], (x, y, z) => (/barrel|lantern|dispenser/.test(map.name(x, y, z) ?? "") ? null : undefined));
  map.set(38, 54, 6, "dispenser[facing=south]"); map.set(42, 54, 9, "dispenser[facing=west]"); map.set(40, 54, 10, "dispenser[facing=north]");
  map.set(37, 54, 10, "lantern"); map.set(41, 55, 7, "cup");
  lampPair(map, [17, 50, 4], [17, 50, 4], "z"); // not by the stairs of the pavilion: the way to the seventh house
}
const lampPair = (map, a, b, axis) => { for (const p of [a, b]) if (!map.name(...p) && !map.name(p[0], p[1] + 1, p[2])) lamp(map, ...p, axis); };

// Anilay: a club with a stage, a big screen, a glass room for voices and shelves of manga.
function anilay(map, { sign }) {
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
// A lamp on a chain from the ceiling, two and a half blocks over the floor.
function hang(map, [x, , z], floor, what) {
  let y = floor + 4;
  while (y < floor + 12 && !map.name(x, y, z)) y += 1;
  if (y >= floor + 12) return;
  for (let h = y - 1; h > floor + 4; h -= 1) map.set(x, h, z, "iron_chain");
  map.set(x, floor + 4, z, what);
}

// Montix: a studio where everything is gold on black.
function montix(map, { sign }) {
  const gold = blend({ gold_block: 3, raw_gold_block: 1 });
  const a = [-27, 49, -26], b = [-9, 57, -11];
  swap(map, a, b, /^(granite|jungle_planks|stone|clay|cracked_stone_bricks|cyan_terracotta|andesite|polished_andesite|diorite|polished_diorite|smooth_stone)$/, (x, y, z) => {
    if (y === 49) return (x + z) % 4 === 0 ? "polished_blackstone" : "blackstone";
    if (z > -13 || x > -11) return undefined; // the outside keeps its stone
    return y === 53 ? "gold_block" : y > 53 ? "black_concrete" : "polished_blackstone_bricks";
  });
  swap(map, a, b, /shulker/, "gold_block"); swap(map, a, b, /purple_stained_glass_pane/, "yellow_stained_glass_pane");
  swap(map, a, b, /diamond_block/, gold); swap(map, a, b, /smooth_stone_slab/, "polished_blackstone_slab"); swap(map, a, b, /iron_trapdoor/, null);
  board(map, sign, "black_concrete", "gold_block");
  for (const x of [-14, -8]) map.fill([x, 50, -16], [x, 53, -16], (p, y, z) => (map.name(p, y, z) ? undefined : "polished_blackstone_wall"));
  // A photo booth: a white background with lights, a camera, frames with finished pictures.
  map.set(-15, 50, -15, "observer[facing=north]"); map.set(-15, 51, -15, "end_rod"); 
  for (const [x, y, z, what] of [[-23, 51, -19, "ochre_froglight"], [-17, 51, -22, "ochre_froglight"], [-20, 56, -18, "ochre_froglight"], [-17, 56, -15, "ochre_froglight"], [-22, 56, -21, "ochre_froglight"]]) if (map.name(x, y, z) || y > 55) map.set(x, y, z, what);
}

// IronLab: a workshop under the eastern hall, black and red, with a machine that is nearly finished.
function ironlab(map, { sign }) {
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

// Kartext: closed for now. Boards on the door, dust and cobwebs behind the windows.
function kartext(map, { sign }) {
  const wood = blend({ stripped_oak_wood: 3, oak_planks: 5, spruce_planks: 1 });
  map.fill([-14, 49, 18], [-8, 54, 23], (x, y, z) => (x === -14 || x === -8 || z === 18 || z === 23 ? wood(x, y, z) : y === 49 ? blend({ oak_planks: 4, coarse_dirt: 1 })(x, y, z) : y === 54 ? "oak_planks" : null));
  for (const x of [-14, -8]) map.fill([x, 50, 18], [x, 53, 18], "oak_log");
  board(map, sign, "spruce_planks");
  map.fill([-15, 54, 17], [-7, 54, 17], (x, y, z) => (map.name(x, y, z) ? undefined : chance(x, 1, 1, 9) < 0.8 ? "oak_slab" : null)); // the awning has holes
  map.fill([-15, 55, 18], [-7, 55, 18], (x, y, z) => (map.name(x, y, z) ? undefined : "oak_slab"));
  // Windows with cracks, a door that nobody opens.
  for (const x of [-13, -12, -9]) map.set(x, 51, 18, chance(x, 2, 2, 4) < 0.7 ? "glass_pane[east=true,west=true]" : "cobweb");
  map.set(-13, 52, 18, "glass_pane[east=true,west=true]"); map.set(-12, 52, 18, "cobweb"); map.set(-9, 52, 18, "glass_pane[east=true,west=true]");
  map.set(-10, 50, 18, "oak_door[facing=south,half=lower,hinge=left,open=false]"); map.set(-10, 51, 18, "oak_door[facing=south,half=upper,hinge=left,open=false]");
  map.set(-10, 50, 17, "spruce_trapdoor[facing=north,half=top,open=true]"); map.set(-10, 51, 17, "spruce_trapdoor[facing=north,half=bottom,open=true]"); // boards
  map.set(-11, 50, 17, "barrel[facing=up]"); map.set(-11, 51, 17, "cobweb"); map.set(-13, 50, 17, "dead_bush"); map.set(-13, 49, 17, "coarse_dirt");
  // Inside: a photo corner, shelves of goods, webs over everything.
  map.fill([-13, 50, 22], [-11, 52, 22], "white_concrete"); map.fill([-13, 50, 21], [-11, 50, 21], "white_carpet"); map.set(-12, 50, 21, "red_wool"); map.set(-12, 50, 20, "observer[facing=south]");
  for (const [x, y, z] of [[-9, 50, 22], [-9, 51, 22], [-9, 50, 21], [-9, 51, 21], [-9, 50, 20], [-10, 50, 22]]) map.set(x, y, z, "barrel[facing=west]");
  for (const [x, y, z] of [[-13, 52, 19], [-11, 53, 20], [-9, 52, 20], [-10, 52, 22], [-13, 53, 21], [-9, 53, 19], [-13, 50, 19], [-11, 51, 21], [-10, 51, 19]]) map.set(x, y, z, "cobweb");
  map.set(-9, 52, 21, "soul_lantern"); map.set(-11, 53, 19, "redstone_lamp[lit=false]"); map.set(-9, 51, 20, "potted_dead_bush");
}

// The free house: glass, light and flowers, so that somebody would like to move in.
function yours(map, { sign }) {
  const [x0, x1, z0, z1] = [9, 15, 16, 23];
  map.fill([10, 50, 13], [14, 56, 15], (x, y, z) => (/anvil|wall$|glowstone|trapdoor/.test(map.name(x, y, z) ?? "") ? null : undefined)); // a lamp stood in front of the door
  map.fill([x0 - 1, 49, z0 - 2], [x1 + 3, 64, z1 + 1], (x, y, z) => { const n = map.name(x, y, z) ?? ""; return (y > 49 && /leaves|log$|spruce_wood|grass$|bluet|poppy|dandelion|daisy/.test(n)) ? null : undefined; });
  map.fill([x0, 49, z0], [x1, 57, z1], null);
  map.fill([x0, 49, z0], [x1, 49, z1], (x, y, z) => (x === 12 ? "birch_planks" : x === x0 || x === x1 || z === z0 || z === z1 ? "stripped_birch_log[axis=x]" : "moss_block"));
  const post = (x, z) => map.fill([x, 50, z], [x, 53, z], "stripped_birch_log");
  for (const x of [x0, 11, 13, x1]) { post(x, z0); post(x, z1); }
  for (const z of [z0 + 3, z0 + 5]) { post(x0, z); post(x1, z); }
  for (const x of [x0, x1]) map.fill([x, 50, z0 + 1], [x, 53, z1 - 1], (p, y, z) => (map.name(p, y, z) ? undefined : y === 50 ? "pink_terracotta" : "glass"));
  for (const z of [z0, z1]) map.fill([x0 + 1, 50, z], [x1 - 1, 53, z], (x, y, p) => (map.name(x, y, p) ? undefined : x === 12 && z === z0 && y < 52 ? null : y === 50 ? "pink_terracotta" : "glass"));
  // The roof: a gable of glass on birch ribs.
  for (let z = z0; z <= z1; z += 1) for (let x = x0; x <= x1; x += 1) { const h = 54 + Math.min(x - x0, x1 - x); map.set(x, h, z, (z - z0) % 3 === 1 || z === z1 ? "stripped_birch_log[axis=z]" : h === 57 ? "birch_planks" : "glass"); if (z === z1 || z === z0) for (let y = 54; y < h; y += 1) map.set(x, y, z, "glass"); }
  for (const x of [x0 - 1, x1 + 1]) map.fill([x, 53, z0], [x, 53, z1], (p, y, z) => (map.name(p, y, z) ? undefined : "birch_slab[type=top]"));
  board(map, sign, "pink_terracotta");
  map.door("yours", [12, 50, z0], "birch_door", "south");
  map.festive(11, 52, z0 - 1, "wreath[facing=north]"); map.festive(13, 52, z0 - 1, "wreath[facing=north]");
  // Beds of flowers in steps, a counter with bouquets, a pond with lilies.
  const flowers = ["red_tulip", "pink_tulip", "white_tulip", "orange_tulip", "allium", "azure_bluet", "oxeye_daisy", "cornflower", "lily_of_the_valley", "poppy", "dandelion", "blue_orchid"];
  for (let z = z0 + 1; z < z1; z += 1) for (const [x, y] of [[10, 51], [11, 50], [13, 50], [14, 51]]) {
    if (z > z0 + 4 && x > 12) continue;
    if (y === 51) { map.set(x, 50, z, "moss_block"); }
    map.set(x, y, z, flowers[Math.floor(chance(x, y, z, 6) * flowers.length)]);
  }
  map.fill([13, 50, z0 + 5], [13, 50, z0 + 6], "cherry_planks"); map.set(13, 51, z0 + 5, "potted_red_tulip"); map.set(13, 51, z0 + 6, "potted_allium"); map.set(14, 50, z0 + 6, null); map.set(14, 50, z0 + 5, "barrel[facing=up]"); map.set(14, 51, z0 + 5, "screen_site[facing=west]");
  map.set(12, 53, z0 + 2, "lantern[hanging=true]"); map.set(12, 54, z0 + 2, "iron_chain"); map.set(12, 55, z0 + 2, "iron_chain"); map.set(12, 56, z0 + 2, "iron_chain"); map.set(12, 53, z0 + 5, "lantern[hanging=true]"); for (const y of [54, 55, 56]) map.set(12, y, z0 + 5, "iron_chain");
  for (const x of [10, 14]) map.set(x, 53, z0 + 4, "spore_blossom");
  // Outside: tubs with flowering bushes.
  for (const x of [10, 14]) map.set(x, 50, z0 - 1, "flowering_azalea");
}
