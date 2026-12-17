// The tower: a cat café in its foot, a lift of bubbles through its middle, the platform with the view on top.
import { old } from "../north.mjs";

const { CATS, TOWER } = old;
import { blend, chance, frame } from "../map-lib.mjs";

export default function tower(map) {
  cafe(map);
  lift(map);
  top(map);
}

const UP = [3, 33], DOWN = [5, 33]; // x and z of the two columns

function lift(map) {
  // A glass case with three ribs a storey; the cats like to watch it.
  for (let y = 52; y <= 80; y += 1) for (let x = 2; x <= 6; x += 1) for (let z = 32; z <= 34; z += 1) {
    const middle = z === 33 && (x === UP[0] || x === DOWN[0]);
    if (middle) { map.set(x, y, z, y === 52 ? (x === UP[0] ? "soul_sand" : "magma_block") : x === UP[0] ? "bubble_column_up" : y === 53 ? "water" : "bubble_column_down"); continue; }
    if (y === 80) continue;
    const corner = x % 2 === 0 && z !== 33;
    map.set(x, y, z, y === 52 || y === 58 || y === 79 ? "dark_prismarine" : corner ? "oxidized_cut_copper" : "glass");
  }
  for (const [x] of [UP, DOWN]) map.fill([x, 53, 32], [x, 54, 32], null); // in and out, towards the door
  for (const y of [61, 66, 71, 76]) map.set(4, y, 33, "sea_lantern"); 
  map.set(4, 53, 32, "sea_lantern"); map.set(4, 56, 33, "sea_lantern");
}

function top(map) {
  const planks = blend({ spruce_planks: 6, dark_oak_planks: 1 });
  map.fill([-5, 80, 27], [13, 80, 37], (x, y, z) => (map.name(x, y, z) === "spruce_planks" ? planks(x, y, z) : undefined));
  for (let x = 2; x <= 6; x += 1) for (let z = 32; z <= 34; z += 1) if (map.name(x, 80, z) && !/bubble/.test(map.name(x, 80, z))) map.set(x, 80, z, "dark_prismarine");
  map.set(4, 81, 33, "oxidized_cut_copper_slab"); map.set(4, 80, 33, "sea_lantern");
  // The way out to the north: the balcony to fly from, a runway with nothing at the end.
  map.fill([3, 81, 26], [5, 83, 26], null); map.fill([3, 81, 25], [5, 83, 25], null);
  map.fill([1, 80, 21], [7, 80, 25], (x, y, z) => (x < 3 || x > 5 ? "dark_oak_planks" : (z - 21) % 2 ? "white_concrete" : "red_concrete"));
  map.fill([1, 79, 23], [7, 79, 25], (x, y, z) => (map.name(x, y, z) ? undefined : z === 25 ? "dark_oak_planks" : "dark_oak_stairs[facing=south,half=top]"));
  map.fill([1, 81, 21], [1, 81, 25], "dark_oak_fence"); map.fill([7, 81, 21], [7, 81, 25], "dark_oak_fence"); map.set(2, 81, 21, "dark_oak_fence"); map.set(6, 81, 21, "dark_oak_fence");
  for (const x of [1, 7]) { map.set(x, 82, 21, "lantern"); map.set(x, 82, 25, null); }
  // And to the west, where the parkour ends.
  map.fill([-6, 81, 32], [-6, 83, 32], null); map.fill([-7, 81, 32], [-7, 83, 32], null);
  map.fill([-10, 80, 31], [-7, 80, 33], (x, y, z) => (x === -10 || z !== 32 ? "dark_oak_planks" : "gold_block"));
  for (const z of [31, 33]) map.fill([-9, 81, z], [-7, 81, z], "dark_oak_fence");
  map.set(-7, 79, 32, "dark_oak_stairs[facing=east,half=top]"); map.set(-8, 79, 32, "dark_oak_fence");
  // Contacts and fireworks on both sides of the door.
  const [ex, ey, ez] = TOWER.elytra, [bx, by, bz] = TOWER.button, [lx, ly, lz] = TOWER.lectern;
  map.set(lx, ly, lz, "lectern[facing=south,has_book=true]");
  map.set(lx - 1, ly, lz - 1, "bookshelf"); map.set(lx - 1, ly + 1, lz - 1, "lantern"); map.set(lx, ly, lz - 1, "chiseled_bookshelf[facing=south]"); map.set(lx, ly + 1, lz - 1, "potted_red_tulip");
  map.set(bx, by - 1, bz, "red_concrete"); map.set(bx, by, bz, "polished_blackstone_button[face=floor,facing=north]");
  for (const [x, z, h] of [[bx + 2, bz - 1, 1], [bx + 3, bz - 1, 2], [bx + 4, bz - 1, 1], [bx + 4, bz, 1]]) map.fill([x, 81, z], [x, 80 + h, z], (p, y, q) => `dispenser[facing=${y === 80 + h ? "up" : "south"}]`);
  map.set(bx + 3, 81, bz, "barrel[facing=up]"); 
  map.set(ex, ey, ez, "armor_stand[facing=south]"); map.set(ex, ey - 1, ez, "gold_block"); for (const [x, z] of [[ex - 1, ez], [ex, ez + 1], [ex + 1, ez], [ex, ez - 1]]) if (!map.name(x, ey, z)) map.set(x, ey, z, "purple_carpet");
  // A place to live in: rugs, a telescope, a desk, beams with lanterns.
  map.fill([-3, 81, 31], [0, 81, 35], (x, y, z) => (x === -3 || x === 0 || z === 31 || z === 35 ? "red_carpet" : "white_carpet"));
  map.set(-5, 81, 37, "bookshelf"); map.fill([-4, 81, 37], [-1, 82, 37], (x, y, z) => (chance(x, y, z) < 0.8 ? "bookshelf" : "chiseled_bookshelf[facing=north]")); map.set(-5, 82, 37, "bookshelf");
  map.set(-2, 81, 33, "dark_oak_fence"); map.set(-2, 82, 33, "dark_oak_pressure_plate"); map.set(-3, 81, 33, "dark_oak_stairs[facing=west]"); map.set(-1, 81, 33, "dark_oak_stairs[facing=east]");
  for (let x = 9; x <= 12; x += 1) map.set(x, 81, 37, x === 9 ? "barrel[facing=north]" : "dark_oak_slab[type=top]");
  map.set(10, 82, 37, "screen_code[facing=north]"); map.set(11, 82, 37, "screen_table[facing=north]"); map.set(12, 82, 37, "cup"); map.set(10, 81, 36, "dark_oak_stairs[facing=north]"); map.set(11, 81, 36, "dark_oak_stairs[facing=north]");
  map.set(12, 81, 33, "stone_brick_wall"); map.set(12, 82, 33, "lightning_rod[facing=east]"); map.set(11, 82, 33, "lightning_rod[facing=east]"); // the telescope
  map.set(12, 81, 30, "globe");
  for (const z of [29, 35]) for (const x of [-3, 1, 7, 11]) {
    let y = 83; while (y < 92 && !map.name(x, y, z)) y += 1;
    for (let h = y - 1; h > 84; h -= 1) map.set(x, h, z, "iron_chain");
    map.set(x, 84, z, "lantern[hanging=true]");
  }
  for (const [x, z] of [[-5, 27], [13, 27], [13, 37]]) { map.set(x, 81, z, "ochre_froglight"); map.set(x, 82, z, "spruce_slab"); }
}

// The cat café: warm wood, wool everywhere, a fire, a counter with fish.
function cafe(map) {
  const wall = blend({ spruce_planks: 4, stripped_spruce_wood: 1 }), floor = blend({ oak_planks: 5, birch_planks: 1 });
  map.fill([-4, 52, 28], [12, 58, 36], (x, y, z) => (y === 52 ? floor(x, y, z) : y === 58 ? "spruce_planks" : x === -4 || x === 12 || z === 28 || z === 36 ? wall(x, y, z) : null));
  // From the plaza: steps through the cliff, a small yard with a lantern, the door.
  map.fill([-1, 50, 22], [3, 58, 27], (x, y, z) => (y > 49 + Math.min(3, z - 21) ? (map.name(x, y, z) ? null : undefined) : undefined));
  for (let i = 0; i < 3; i += 1) for (const x of [0, 1, 2]) { map.set(x, 50 + i, 22 + i, "spruce_stairs[facing=south]"); map.fill([x, 48, 22 + i], [x, 49 + i, 22 + i], "cobblestone"); }
  map.fill([-1, 52, 25], [3, 52, 27], (x, y, z) => (x < 0 || x > 2 ? "cobblestone" : floor(x, y, z))); map.fill([-1, 50, 25], [3, 51, 27], "cobblestone");
  for (const x of [-1, 3]) for (let z = 22; z <= 27; z += 1) { const y = Math.min(52, 49 + z - 21); map.fill([x, 49, z], [x, y, z], "cobblestone"); map.set(x, y + 1, z, "cobblestone_wall"); if (z === 22 || z === 27) map.set(x, y + 2, z, "lantern"); }
  map.door("cats", [1, 53, 28], "spruce_door", "south");
  map.festive(1, 55, 27, "wreath[facing=north]");
  // The sign needs no letters.
  ["o...o", "ooooo", "okoko", "wwpww", ".www."].forEach((row, i) => [...row].forEach((c, u) => { if (c !== ".") map.set(3 - u, 60 - i, 27, { o: "orange_wool", k: "black_wool", w: "white_wool", p: "pink_wool" }[c]); }));
  // Windows with candles.
  for (const [x, z] of [[-2, 28], [-1, 28], [5, 28], [6, 28], [9, 28], [10, 28], [0, 36], [1, 36], [8, 36], [9, 36]]) map.fill([x, 54, z], [x, 55, z], "glass_pane[east=true,west=true]");
  for (const z of [31, 32]) map.fill([12, 54, z], [12, 55, z], "glass_pane[north=true,south=true]");
  map.fill([-2, 53, 27], [10, 56, 26], (x, y, z) => (x < -1 || x > 3 ? (/grass|leaves|terracotta|andesite|stone$/.test(map.name(x, y, z) ?? "") && y > 53 ? null : undefined) : undefined));
  for (const [x, colour] of [[-2, "white"], [6, "red"], [9, "white"]]) map.set(x, 53, 29, "spruce_slab[type=top]"), map.set(x, 54, 29, `${colour}_candle[candles=${x === 6 ? 3 : 2},lit=true]`);

  // The fire on the western wall.
  map.fill([-4, 53, 31], [-4, 57, 34], "bricks"); map.fill([-3, 53, 31], [-3, 57, 34], (x, y, z) => (z === 31 || z === 34 || y > 54 ? "bricks" : null));
  for (const z of [32, 33]) { map.set(-3, 53, z, z === 32 ? "campfire[lit=true,facing=east]" : "campfire[lit=true,facing=east]"); map.set(-4, 53, z, "nether_bricks"); map.set(-3, 52, z, "bricks"); }
  for (let z = 31; z <= 34; z += 1) map.set(-2, 55, z, "spruce_slab[type=top]"); 
  map.set(-2, 56, 31, "potted_fern"); map.set(-2, 56, 34, "white_candle[candles=3,lit=true]");
  for (const z of [32, 33]) map.festive(-2, 54, z, z === 32 ? "ball_red" : "ball_gold");
  map.fill([-2, 53, 31], [0, 53, 34], (x, y, z) => ((x + z) % 2 ? "white_carpet" : "orange_carpet"));
  map.set(0, 53, 30, "spruce_stairs[facing=east]"); map.set(0, 53, 35, "bed_white_head[facing=south]"); map.set(-1, 53, 35, "cushion_red"); map.set(-3, 53, 35, "cushion_blue"); map.set(-3, 53, 30, "cushion_gold");

  // The eastern half: a climbing wall, scratching posts, a counter.
  const climb = [[11, 54, 30, "orange_wool"], [11, 55, 31, "spruce_slab[type=top]"], [11, 56, 33, "white_wool"], [11, 55, 34, "spruce_slab[type=top]"], [11, 54, 35, "spruce_slab[type=top]"], [10, 56, 35, "light_blue_wool"], [8, 56, 35, "spruce_slab[type=top]"], [7, 56, 35, "spruce_slab[type=top]"]];
  for (const [x, y, z, state] of climb) map.set(x, y, z, state);
  for (const [x, z, h, top] of [[10, 30, 2, "orange_carpet"], [8, 32, 3, "white_carpet"]]) { map.fill([x, 53, z], [x, 52 + h, z], "scratcher"); map.set(x, 53 + h, z, top); }
  map.fill([8, 53, 34], [10, 53, 34], "spruce_planks"); map.set(8, 54, 34, "fish"); map.set(10, 54, 34, "fish"); map.set(9, 54, 34, "cup"); map.set(8, 53, 35, "barrel[facing=up]"); map.set(9, 53, 35, "smoker[facing=north,lit=true]"); map.set(7, 53, 35, "barrel[facing=up]"); map.set(7, 53, 34, null);
  const [cx, cy, cz] = CATS.bowl; map.set(cx, cy, cz, "bowl");
  map.set(5, 53, 35, "cushion_green"); map.set(3, 53, 35, "cushion_red"); map.set(7, 53, 29, "cushion_blue"); map.set(11, 53, 32, "cushion_gold"); map.set(4, 53, 29, "potted_azalea_bush");
  map.set(11, 53, 29, "bed_pink_head[facing=west]"); 
  for (const [x, z] of [[-1, 30], [8, 30], [1, 34], [10, 32]]) map.set(x, 57, z, "lantern[hanging=true]");
  const f = frame(map, [-4, 52, 28], "south"); void f;
}
