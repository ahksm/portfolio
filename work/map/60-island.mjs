// The rest of the island: ways to the mini-games, the forge of skills, the well and the hole, the wood with the
// first night's hut, an igloo, the old temple, the shrine, and small things so that no street is empty.
import { BELL, FORGE, JUKEBOX, LUCKY, MINE, NOTEBLOCKS, PORTAL, PRESENTS, SHRINE, HOUSES, WARPS, SPAWN } from "../../src/places.js";
import { blend, chance, disc, frame, lamp } from "../map-lib.mjs";

export default function island(map) {
  well(map); forge(map); range(map); wood(map); igloo(map); temple(map); shrine(map); gates(map); mineEntrance(map);
  const [bx, by, bz] = BELL.at;
  map.set(bx, by - 1, bz, "chiseled_stone_bricks"); map.set(bx, by, bz, "bell");
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) map.set(bx + dx, by - 1, bz + dz, `stone_brick_stairs[facing=${dx > 0 ? "west" : dx < 0 ? "east" : dz > 0 ? "north" : "south"}]`);
  scatter(map);
  // Room for the presents and the lucky blocks (the blocks themselves come from other files).
  const wrong = [];
  for (const [x, y, z] of [...PRESENTS.map((p) => p.at), ...LUCKY]) {
    if (!map.name(x, y - 1, z) || /carpet|grass$/.test(map.name(x, y - 1, z))) wrong.push(`${x}, ${y}, ${z}`);
    if (map.name(x, y, z)) console.log(`  ${map.name(x, y, z)} makes room at ${x}, ${y}, ${z}`);
    map.set(x, y, z, null);
  }
  if (wrong.length) throw new Error(`nothing under the presents or lucky blocks at ${wrong.join("; ")}`);
}

// The bubbles come up in a well; next to it is the one hole that everybody is warned about.
function well(map) {
  const [x, z] = MINE.lift;
  for (let dx = -1; dx <= 1; dx += 1) for (let dz = -1; dz <= 1; dz += 1) if (dx || dz) map.set(x + dx, 49, z + dz, dx && dz ? "oxidized_cut_copper" : "prismarine_bricks");
  for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { map.fill([x + dx, 50, z + dz], [x + dx, 52, z + dz], "dark_oak_fence"); map.set(x + dx, 53, z + dz, "oxidized_cut_copper_slab"); }
  for (const [dx, dz, s] of [[1, 0, "west"], [-1, 0, "east"], [0, 1, "north"], [0, -1, "south"]]) map.set(x + dx, 53, z + dz, `oxidized_cut_copper_stairs[facing=${s}]`);
  map.set(x, 54, z, "oxidized_cut_copper_slab"); map.set(x, 53, z, "sea_lantern");
  const [[hx, hy, hz], [gx, , gz]] = MINE.hole;
  for (let a = hx - 1; a <= gx + 1; a += 1) for (let b = hz - 1; b <= gz + 1; b += 1) {
    const rim = a < hx || a > gx || b < hz || b > gz;
    if (!rim) continue;
    map.set(a, hy, b, chance(a, hy, b) < 0.5 ? "cracked_stone_bricks" : "stone_bricks");
    map.fill([a, hy + 1, b], [a, hy + 3, b], null);
    if (a === gx && b === hz - 1) continue; // somebody has taken a board out of the fence
    map.set(a, hy + 1, b, "spruce_fence");
  }
  map.fill([hx, hy + 1, hz], [gx, hy + 3, gz], null);
  map.set(hx - 1, hy + 2, hz - 1, "redstone_torch"); map.set(gx + 1, hy + 2, hz - 1, "redstone_torch");
  map.set(gx + 1, hy + 2, gz, "warning[facing=east]"); map.set(hx, hy + 2, hz - 1, "warning[facing=north]");
}

// Eight ores on stands, one for every group of skills, between the lava and the stage.
function forge(map) {
  const ores = ["diamond_ore", "lapis_ore", "iron_ore", "gold_ore", "emerald_ore", "redstone_ore", "coal_ore", "copper_ore"];
  FORGE.ores.forEach(([x, y, z], i) => {
    map.fill([x, y - 1, z], [x, y + 2, z], null);
    map.set(x, y - 1, z, "polished_blackstone_bricks"); map.set(x, y, z, ores[i]);
    for (const s of [-1, 1]) if (!map.name(x + s, y - 1, z)) map.set(x + s, y - 1, z, `polished_blackstone_brick_stairs[facing=${s > 0 ? "west" : "east"}]`);
  });
  map.fill([24, 34, 3], [34, 34, 5], (x, y, z) => (z === 4 ? "red_wool" : "polished_blackstone"));
  // The smithy by the lava.
  for (const [x, y, z, what] of [[17, 35, 12, "blast_furnace[facing=north,lit=true]"], [18, 35, 12, "blast_furnace[facing=north,lit=true]"], [19, 35, 12, "smithing_table"], [17, 36, 12, "iron_bars"], [18, 36, 12, "iron_bars"], [21, 35, 11, "anvil[facing=east]"], [23, 35, 10, "grindstone[face=floor,facing=north]"], [22, 35, 12, "water_cauldron[level=3]"], [20, 35, 12, "barrel[facing=up]"], [20, 36, 12, "lantern"]]) if (!map.name(x, y, z) || y === 35) map.set(x, y, z, what);
}

// A path behind the northern house to a deck over the void.
function range(map) {
  const floor = blend({ spruce_planks: 5, stripped_spruce_wood: 1 });
  for (const x of [9, 10]) {
    map.fill([x, 50, -40], [x, 55, -19], (a, y, z) => (z < -23 || y > 49 ? (map.name(a, y, z) ? null : undefined) : undefined));
    for (let z = -35; z <= -20; z += 1) { const y = z > -24 ? 49 : z === -24 ? 50 : 51; map.set(x, y, z, z === -24 || z === -25 ? "spruce_stairs[facing=north]" : y === 49 ? "packed_mud" : floor(x, y, z)); map.set(x, y - 1, z, "spruce_planks"); }
  }
  for (let z = -35; z <= -25; z += 1) { map.set(11, 51, z, "stripped_spruce_log[axis=z]"); map.set(11, 52, z, "spruce_fence"); if (z % 5 === 0) map.set(11, 53, z, "lantern"); }
  map.fill([-3, 51, -40], [11, 51, -35], floor); map.fill([-3, 52, -40], [11, 56, -35], (x, y, z) => (map.name(x, y, z) && z > -41 && !(z === -35 && x < 8) ? null : undefined));
  map.fill([-3, 50, -40], [11, 50, -40], (x, y, z) => (map.name(x, y, z) ? undefined : "spruce_slab[type=top]"));
  map.fill([-3, 52, -40], [11, 52, -40], (x) => (x >= 1 && x <= 7 ? "stripped_spruce_log[axis=x]" : "spruce_fence")); // the counter
  for (const x of [-3, 11]) map.fill([x, 52, -39], [x, 52, -36], "spruce_fence");
  for (const x of [0, 8]) { map.fill([x, 52, -40], [x, 55, -40], "spruce_log"); map.fill([x, 52, -37], [x, 55, -37], "spruce_log"); }
  for (let x = -1; x <= 9; x += 1) for (let z = -41; z <= -36; z += 1) map.set(x, 56, z, x % 2 ? "white_wool" : "light_blue_wool");
  for (const x of [2, 6]) map.set(x, 55, -38, "lantern[hanging=true]");
  map.set(0, 53, -40, "snow_block"); map.set(0, 53, -40, "spruce_log");
  for (const [x, y, z] of [[-1, 52, -38], [-2, 52, -38], [-2, 53, -38], [-1, 52, -39], [9, 52, -38], [10, 52, -38], [10, 53, -38], [9, 52, -39]]) map.set(x, y, z, "snow_block"); // ammunition
  map.set(3, 53, -40, "target"); map.set(5, 53, -40, "cup"); map.set(-2, 52, -36, "hay_block[axis=x]"); map.set(-1, 52, -36, "hay_block[axis=z]");
}

// The wood in the south-east: a path from the plaza, the hut of the first night, a portal half sunk in the ground.
function wood(map) {
  const way = blend({ coarse_dirt: 3, podzol: 2, dirt_path: 0, gravel: 1, rooted_dirt: 1 });
  map.fill([15, 50, 12], [19, 54, 22], (x, y, z) => (/leaves|log$|wood$|azalea/.test(map.name(x, y, z) ?? "") && !(y === 50 && x > 18) ? null : undefined));
  map.set(14, 50, 13, "spruce_stairs[facing=east]"); map.set(14, 50, 12, "spruce_stairs[facing=east]"); map.fill([14, 51, 12], [14, 53, 13], null); map.fill([14, 49, 12], [14, 49, 13], "coarse_dirt");
  for (let x = 15; x <= 18; x += 1) for (const z of [12, 13]) { map.set(x, 50, z, way(x, 50, z)); map.set(x, 49, z, "dirt"); map.fill([x, 51, z], [x, 53, z], null); }
  for (let z = 14; z <= 25; z += 1) for (const x of [17, 18]) { const y = z < 16 ? 50 : 51; map.set(x, y, z, z === 16 ? "spruce_stairs[facing=south]" : way(x, y, z)); map.fill([x, 46, z], [x, y - 1, z], (a, b, c) => (map.name(a, b, c) && b < 49 ? undefined : "dirt")); map.fill([x, y + 1, z], [x, 54, z], null); }
  map.fill([16, 51, 23], [22, 51, 27], (x, y, z) => { if (/log$|wood$/.test(map.name(x, y, z) ?? "")) return undefined; return (x + z) % 4 ? "grass_block" : way(x, y, z); }); map.fill([16, 50, 23], [23, 50, 27], "dirt"); map.fill([17, 52, 23], [22, 55, 27], (x, y, z) => (map.name(x, y, z) ? null : undefined));
  // The hut: dirt, a torch, a bed, a hole for a window. Everybody has built it once.
  map.fill([19, 51, 17], [23, 51, 21], "grass_block"); map.fill([19, 50, 17], [23, 50, 21], "dirt");
  map.fill([19, 52, 17], [23, 55, 21], (x, y, z) => (x === 19 || x === 23 || z === 17 || z === 21 || y === 55 ? (chance(x, y, z) < 0.1 && y < 55 ? "oak_planks" : "dirt") : null));
  map.fill([19, 52, 19], [19, 53, 19], null); map.set(19, 52, 19, "oak_door[facing=east,half=lower,hinge=left,open=true]"); map.set(19, 53, 19, "oak_door[facing=east,half=upper,hinge=left,open=true]");
  map.set(21, 53, 21, null); map.set(18, 53, 18, "wall_torch[facing=west]"); map.set(22, 53, 18, "wall_torch[facing=west]");
  map.set(22, 52, 20, "bed_red_head[facing=west]"); map.set(21, 52, 20, "bed_red_foot[facing=west]"); map.set(20, 52, 18, "crafting_table"); map.set(21, 52, 18, "furnace[facing=south,lit=true]"); map.set(22, 52, 18, "barrel[facing=up]");
  map.fill([20, 56, 18], [21, 56, 19], "dirt"); map.set(20, 57, 18, "poppy");
  // The portal, with netherrack creeping out of it.
  const [x, y, z0] = PORTAL.from, [, y1, z1] = PORTAL.to;
  map.fill([x - 1, y - 1, z0 - 4], [x + 2, y - 1, z1 + 3], (a, b, c) => (chance(a, b, c, 8) < 0.75 ? (chance(a, b, c, 9) < 0.2 ? "magma_block" : "netherrack") : undefined));
  map.fill([x - 1, y, z0 - 2], [x + 1, y1 + 3, z1 + 2], (a, b, c) => (map.name(a, b, c) ? null : undefined));
  map.fill([x, y - 1, z0 - 1], [x, y1 + 1, z1 + 1], (a, b, c) => (b < y || b > y1 || c < z0 || c > z1 ? (chance(a, b, c, 10) < 0.25 ? "crying_obsidian" : "obsidian") : "nether_portal[axis=z]"));
  map.set(x, y, z0 - 2, "gold_block"); map.set(x, y, z1 + 2, "netherrack"); map.set(x, y + 1, z1 + 2, "stone_brick_wall"); map.set(x - 1, y, z1 + 2, "stone_brick_stairs[facing=east]"); map.set(x, y + 1, z0 - 2, "lantern");
}

// An igloo among the slopes in the north-east, with a warm light in its tunnel.
function igloo(map) {
  const [cx, cy, cz] = [15, 48, -25];
  map.fill([cx - 4, cy + 1, cz - 4], [cx + 4, cy + 7, cz + 8], (x, y, z) => (/leaves|grass|bluet|wool|log$|wood$/.test(map.name(x, y, z) ?? "") || map.name(x, y, z) ? null : undefined));
  disc([cx, cz], 5, (x, z) => { map.set(x, cy, z, "snow_block"); if (!map.name(x, cy - 1, z)) map.set(x, cy - 1, z, "dirt"); });
  for (let x = -3; x <= 3; x += 1) for (let y = 0; y <= 3; y += 1) for (let z = -3; z <= 3; z += 1) {
    const r = Math.hypot(x, y * 1.02, z);
    if (r < 3.7 && r >= 2.75) map.set(cx + x, cy + 1 + y, cz + z, "snow_block"); else if (r < 2.75) map.set(cx + x, cy + 1 + y, cz + z, null);
  }
  for (let z = 3; z <= 5; z += 1) { map.fill([cx - 1, cy, cz + z], [cx + 1, cy, cz + z], "snow_block"); map.fill([cx - 1, cy + 1, cz + z], [cx + 1, cy + 3, cz + z], "snow_block"); map.fill([cx, cy + 1, cz + z], [cx, cy + 2, cz + z], null); }
  map.fill([cx - 1, cy + 1, cz - 2], [cx + 1, cy + 1, cz + 2], "white_carpet"); map.set(cx, cy + 1, cz + 3, "white_carpet");
  map.set(cx - 2, cy + 1, cz - 1, "bed_red_head[facing=south]"); map.set(cx - 2, cy + 1, cz, "bed_red_foot[facing=south]");
  map.set(cx + 2, cy + 1, cz - 1, "crafting_table"); map.set(cx + 2, cy + 1, cz, "furnace[facing=west,lit=true]"); map.set(cx + 2, cy + 1, cz + 1, "redstone_torch");
  map.set(cx - 1, cy + 2, cz - 2, "ice"); map.set(cx, cy + 4, cz, "ice"); map.set(cx, cy + 4, cz, "snow_block");
  for (let z = cz + 6; z <= -17; z += 1) for (const x of [cx - 1, cx]) if (map.name(x, 48, z) && !map.name(x, 49, z)) map.set(x, 48, z, "packed_mud");
  lamp(map, cx - 3, cy + 1, cz + 6, "x", 2);
}

// The temple in the south-west: notes to play on, a record player, gold from the old days.
function temple(map) {
  NOTEBLOCKS.forEach(({ at: [x, y, z] }, i) => { map.set(x, y, z, "note_block"); map.set(x, y - 1, z, "gold_block"); map.set(x, y, z + 1, i % 2 ? "red_candle[lit=true]" : "green_candle[lit=true]"); });
  const [x, y, z] = JUKEBOX.at;
  map.set(x, y, z, "jukebox"); map.set(x, y - 1, z, "gold_block");
  for (let a = -2; a <= 2; a += 1) for (let b = 1; b <= 1; b += 1) map.set(x + a, y, z - b, ["red_carpet", "yellow_carpet", "lime_carpet", "light_blue_carpet", "magenta_carpet"][a + 2]);
  for (const [a, b] of [[-24, 22], [-10, 22], [-24, 42], [-10, 42]]) if (!map.name(a, 55, b)) { map.set(a, 55, b, "stone_brick_wall"); map.set(a, 56, b, "lantern"); }
}

// Under the tower, at the end of a ladder nobody mentions.
function shrine(map) {
  const rock = blend({ deepslate: 4, cobbled_deepslate: 2, blackstone: 2, tuff: 1 }), floor = blend({ netherrack: 3, blackstone: 2, cobbled_deepslate: 2, soul_sand: 0.5 });
  map.fill([-10, 27, 32], [1, 33, 39], (x, y, z) => {
    const inside = x > -10 && x < 1 && y > 28 && y < 33 && z < 37 && z > 32, corridor = x >= -2 && x <= 0 && y > 28 && y < 32 && z >= 36 && z <= 38;
    if (inside || corridor) return null;
    return z === 32 ? (y === 28 && x > -10 && x < 1 ? "blackstone" : y === 29 && x > -10 && x < 1 ? (x === -4 || x === -5 ? null : "nether_brick_fence") : undefined) : y === 28 ? floor(x, y, z) : y === 27 && map.name(x, y, z) ? undefined : rock(x, y, z);
  });
  const [x, y, z] = SHRINE.at;
  map.fill([x - 1, y - 1, z - 1], [x + 1, y - 1, z + 1], "gold_block");
  map.set(x, y, z, "netherrack");
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) map.set(x + dx, y, z + dz, "redstone_torch");
  for (const [a, b] of [[-9, 33], [0, 33], [-9, 36]]) { map.set(a, 29, b, "soul_soil"); map.set(a, 30, b, "soul_fire"); }
  map.set(-8, 32, 35, "cobweb"); map.set(-3, 32, 36, "cobweb"); map.set(0, 31, 36, "cobweb"); map.set(-3, 29, 36, "carved_pumpkin[facing=west]"); map.set(-9, 29, 35, "cobweb");
  // The ladder, up to an old well behind the tower.
  map.fill([-2, 29, 38], [0, 53, 40], (a, h, b) => (a === -1 && b === 39 ? (h < 52 ? "ladder[facing=north]" : null) : a === -1 && b === 38 && h < 32 ? null : b === 40 && a === -1 ? "cobblestone" : h < 51 ? (map.name(a, h, b) ?? "cobblestone") && (map.name(a, h, b) ? undefined : "cobblestone") : undefined));
  map.fill([-2, 29, 38], [0, 31, 38], null); map.fill([-1, 28, 38], [-1, 28, 39], "blackstone");
  for (let h = 29; h <= 51; h += 1) { map.set(-1, h, 39, "ladder[facing=north]"); map.set(-1, h, 40, "cobblestone"); if (h > 31) map.set(-1, h, 38, null); for (const a of [-2, 0]) for (const b of [38, 39]) if (h > 31 || b === 39) if (!map.name(a, h, b)) map.set(a, h, b, "cobblestone"); if (h > 31 && !map.name(-1, h, 37)) map.set(-1, h, 37, "cobblestone"); }
  for (let a = -2; a <= 0; a += 1) for (let b = 37; b <= 40; b += 1) { const hole = a === -1 && (b === 38 || b === 39); map.fill([a, 52, b], [a, 55, b], null); if (!hole) map.set(a, 51, b, "mossy_cobblestone"), map.set(a, 52, b, "mossy_cobblestone_wall"); else if (b === 38) map.set(a, 51, b, null); }
  map.set(-1, 52, 37, "mossy_cobblestone_slab"); map.set(-1, 52, 40, "mossy_cobblestone_wall");
}

// What leads to every mini-game: a gate of its own colour with lanterns.
function gates(map) {
  const gate = ([x, y, z], axis, wide, post, beam) => {
    const at = (k, h) => (axis === "x" ? [x + k, y + h, z] : [x, y + h, z + k]);
    for (const s of [-1, 1]) { for (let h = 0; h < 3; h += 1) map.set(...at(s * wide, h), post); map.set(...at(s * wide, 3), beam); map.set(...at(s * wide, 4), "lantern"); }
    for (let k = -wide + 1; k < wide; k += 1) { map.set(...at(k, 3), beam); map.fill(at(k, 0), at(k, 2), null); }
    return at;
  };
  gate([-5, 50, 18], "x", 1, "prismarine_wall", "prismarine_bricks"); map.set(-5, 53, 18, "sea_lantern");
  gate([-21, 55, 17], "z", 2, "lime_wool", "emerald_block");
  gate([17, 51, 15], "x", 2, "oak_fence", "mossy_cobblestone"); map.set(18, 54, 15, "mossy_cobblestone");
  gate([9, 50, -21], "x", 2, "snow_block", "packed_ice");
  gate([13, 31, 5], "x", 2, "tnt", "tnt");
}

// The gatehouse in the north-east is the old way down to the forge and the mine.
function mineEntrance(map) {
  map.set(21, 50, -12, "barrel[facing=up]"); map.set(21, 51, -12, "lantern"); map.set(21, 50, -17, "barrel[facing=west]");
  for (const z of [-13, -14, -15]) if (!map.name(22, 50, z)) map.set(22, 50, z, z === -14 ? "rail[shape=east_west]" : null);
  map.set(20, 50, -14, "rail[shape=east_west]"); map.set(21, 50, -14, "rail[shape=east_west]");
  for (const z of [-16, -12]) { map.fill([20, 50, z], [20, 52, z], "stripped_spruce_log"); }
  map.fill([20, 53, -16], [20, 53, -12], "stripped_spruce_log[axis=z]"); map.set(20, 52, -15, "lantern[hanging=true]"); map.set(20, 52, -13, "lantern[hanging=true]");
  map.set(19, 53, -14, "pickaxes[facing=west]");
}

// Barrels, firewood, pots and heaps of snow along the walls, thin enough not to be in the way.
function scatter(map) {
  const quiet = [...HOUSES.flatMap((h) => [h.villager.feet, h.door.feet]), ...WARPS.map((w) => w.feet), SPAWN.feet, ...PRESENTS.map((p) => p.at), ...LUCKY, [1, 50, -18], [4, 50, -11], [1, 50, 21], [7, 50, 18]];
  const solid = (n) => n && !/slab|stairs|carpet|leaves|grass|fence|lantern|glass|pane|door|rail|ice|bulb|snow|sign|candle|pot|barrel|campfire|wall$|torch|button|warning/.test(n);
  for (let x = -20; x <= 21; x += 1) for (let z = -20; z <= 21; z += 1) {
    if (!solid(map.name(x, 49, z)) || [50, 51, 52].some((y) => map.name(x, y, z)) || Math.hypot(x - 14.5, z + 9) < 7) continue;
    if (quiet.some(([a, , c]) => Math.abs(a - x) < 2.5 && Math.abs(c - z) < 2.5)) continue;
    const sides = [["north", 0, -1], ["south", 0, 1], ["west", -1, 0], ["east", 1, 0]].filter(([, dx, dz]) => solid(map.name(x + dx, 50, z + dz)) && map.name(x + dx, 51, z + dz));
    if (!sides.length || sides.length > 2) continue;
    const r = chance(x, 50, z, 41), [back] = sides[0], axis = /th$/.test(back) ? "z" : "x";
    if (r < 0.05) { map.set(x, 50, z, "barrel[facing=up]"); if (r < 0.025) map.set(x, 51, z, r < 0.012 ? "lantern" : "potted_spruce_sapling"); }
    else if (r < 0.11) { map.set(x, 50, z, `spruce_log[axis=${axis}]`); if (r < 0.085) map.set(x, 51, z, `spruce_log[axis=${axis}]`); }
    else if (r < 0.14) map.set(x, 50, z, "hay_block[axis=y]");
    else if (r < 0.17) map.set(x, 50, z, "snow_block");
    else if (r < 0.2) map.set(x, 50, z, "flowering_azalea");
    else if (r < 0.22) map.set(x, 50, z, "composter[level=0]");
  }
  // Out in the snow: boulders, stumps, mushrooms, small firs.
  for (let x = -46; x <= 46; x += 1) for (let z = -46; z <= 46; z += 1) {
    if (Math.abs(x) < 22 && Math.abs(z) < 22) continue;
    let y = 62; while (y > 40 && !map.name(x, y, z)) y -= 1;
    if (y < 42 || y > 56 || !/^(grass_block|stone|andesite|cyan_terracotta|polished_andesite|cobblestone|clay|diorite)$/.test(map.name(x, y, z)) || quiet.some(([a, , c]) => Math.abs(a - x) < 3 && Math.abs(c - z) < 3)) continue;
    const r = chance(x, 0, z, 42);
    if (r < 0.012) { map.fill([x, y + 1, z], [x, y + 2, z], "spruce_log"); for (const [h, w] of [[3, 2], [4, 1], [5, 1]]) disc([x, z], w + 0.3, (a, b) => { if (!map.name(a, y + h, b)) map.set(a, y + h, b, "spruce_leaves[persistent=true]"); }); map.set(x, y + 3, z, "spruce_log"); map.set(x, y + 6, z, "spruce_leaves[persistent=true]"); }
    else if (r < 0.02) map.set(x, y + 1, z, "cobblestone"); else if (r < 0.026) map.set(x, y + 1, z, "mossy_cobblestone_slab"); else if (r < 0.034) map.set(x, y + 1, z, "sweet_berry_bush[age=3]"); else if (r < 0.038) map.set(x, y + 1, z, "lantern");
  }
}
