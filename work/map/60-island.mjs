// The rest of the island: ways to the mini-games, the forge of skills, the well and the hole, the wood with the
// first night's hut, a round house of snow, the old temple, the shrine.
import { old } from "../north.mjs";

const { JUKEBOX, LUCKY, MINE, NOTEBLOCKS, PORTAL, PRESENTS, SHRINE, HOUSES, WARPS, SPAWN } = old;
import { gate, glimmer, ridge } from "./01-street.mjs";
import { blend, chance, disc } from "../map-lib.mjs";

export default function island(map) {
  well(map); range(map); wood(map); kamakura(map); temple(map); shrine(map); gates(map); mineEntrance(map);
  scatter(map);
  // Room for the presents and the lucky blocks (the blocks themselves come from other files).
  const wrong = [];
  for (const [x, y, z] of [...PRESENTS.map((p) => p.at), ...LUCKY]) {
    if (x > 40) continue; // what they stand on comes in 85-slopes.mjs
    if (!map.name(x, y - 1, z) || /carpet|grass$/.test(map.name(x, y - 1, z))) wrong.push(`${x}, ${y}, ${z}`);
    if (map.name(x, y, z)) console.log(`  ${map.name(x, y, z)} makes room at ${x}, ${y}, ${z}`);
    map.set(x, y, z, null);
  }
  if (wrong.length) throw new Error(`nothing under the presents or lucky blocks at ${wrong.join("; ")}`);
}

// The bubbles come up in a round of stones: nothing high stands here, because the shop
// behind it must be seen. Next to it is the one hole that everybody is warned about.
function well(map) {
  const [x, z] = MINE.lift;
  for (let dx = -1; dx <= 1; dx += 1) for (let dz = -1; dz <= 1; dz += 1) if (dx || dz) {
    if (!map.name(x + dx, 49, z + dz)) map.set(x + dx, 49, z + dz, "stone_bricks");
    map.sweep(x + dx, z + dz); map.fill([x + dx, 50, z + dz], [x + dx, 54, z + dz], null);
  }
  map.set(x - 1, 50, z - 1, "ny_yukimi"); map.set(x - 1, 51, z - 1, "light[level=11]"); // the ring of stones and one low lantern say enough
  const [[hx, hy, hz], [gx, , gz]] = MINE.hole;
  for (let a = hx - 1; a <= gx + 1; a += 1) for (let b = hz - 1; b <= gz + 1; b += 1) {
    const ew = a < hx || a > gx, ns = b < hz || b > gz;
    if (!ew && !ns) continue;
    if (!map.name(a, hy, b)) map.set(a, hy, b, "cracked_stone_bricks");
    map.sweep(a, b);
    map.fill([a, hy + 1, b], [a, hy + 3, b], null);
    if (a === gx && b === hz - 1) continue; // somebody has taken a piece out of the fence
    map.set(a, hy + 1, b, ew && ns ? "ny_fence_post" : `ny_fence[facing=${ns ? "south" : "east"}]`);
  }
  map.fill([hx, hy + 1, hz], [gx, hy + 3, gz], null);
}

// A path behind the northern house to a deck over the void.
function range(map) {
  // Planks only where the ground of the island ends.
  const planks = blend({ spruce_planks: 5, stripped_spruce_wood: 1 }), floor = (x, y, z) => (/stone|terracotta|andesite|granite|grass_block|clay/.test(map.name(x, y, z) ?? "") ? undefined : planks(x, y, z));
  for (const x of [9, 10]) {
    map.fill([x, 50, -40], [x, 55, -19], (a, y, z) => (map.name(a, y, z) && (y < 53 || !/leaves|_wood$/.test(map.name(a, y, z))) && !(y === 50 && z < -24) && !(y === 51 && z < -25) ? null : undefined));
    for (let z = -35; z <= -20; z += 1) {
      const y = z > -24 ? 49 : z === -24 ? 50 : 51, state = z === -24 || z === -25 ? "spruce_stairs[facing=north]" : y === 49 ? (map.name(x, y, z) ? undefined : "packed_mud") : floor(x, y, z);
      if (state) map.set(x, y, z, state);
      if (!map.name(x, y - 1, z)) map.set(x, y - 1, z, "spruce_planks");
    }
  }
  for (let z = -35; z <= -25; z += 1) { map.set(11, 51, z, "stripped_spruce_log[axis=z]"); map.set(11, 52, z, "spruce_fence"); if (z % 5 === 0) map.set(11, 53, z, "lantern"); }
  map.fill([-3, 51, -40], [11, 51, -35], floor); map.fill([-3, 52, -40], [11, 56, -35], (x, y, z) => (map.name(x, y, z) && z > -41 && !(z === -35 && x < 8) ? null : undefined));
  map.fill([-3, 50, -40], [11, 50, -40], (x, y, z) => (map.name(x, y, z) ? undefined : "spruce_slab[type=top]"));
  map.fill([-3, 52, -40], [11, 52, -40], (x) => (x >= 1 && x <= 7 ? "stripped_spruce_log[axis=x]" : "spruce_fence")); // the counter
  for (const x of [-3, 11]) map.fill([x, 52, -39], [x, 52, -36], "spruce_fence");
  for (const x of [0, 8]) { map.fill([x, 52, -40], [x, 55, -40], "spruce_log"); map.fill([x, 52, -37], [x, 55, -37], "spruce_log"); }
  for (const z of [-40, -37]) map.fill([-1, 55, z], [9, 55, z], (x) => (map.name(x, 55, z) ? undefined : "stripped_dark_oak_log[axis=x]"));
  ridge(map, [-1, 56, -38], "x", 11, "stall");
  for (const x of [0, 4, 8]) map.set(x, 55, -36, x === 4 ? "chochin_white" : "chochin_red");
  map.set(0, 53, -40, "snow_block"); map.set(0, 53, -40, "spruce_log");
  for (const [x, y, z] of [[-1, 52, -38], [-2, 52, -38], [-2, 53, -38], [-1, 52, -39], [9, 52, -38], [10, 52, -38], [10, 53, -38], [9, 52, -39]]) map.set(x, y, z, "snow_block"); // ammunition
  map.set(3, 53, -40, "target"); map.set(5, 53, -40, "cup"); map.set(-2, 52, -36, "hay_block[axis=x]"); map.set(-1, 52, -36, "hay_block[axis=z]");
}

// The wood in the south-east: a path from the plaza, the hut of the first night, a portal half sunk in the ground.
function wood(map) {
  const way = blend({ coarse_dirt: 3, podzol: 2, dirt_path: 0, gravel: 1, rooted_dirt: 1 });
  map.fill([15, 50, 12], [19, 54, 22], (x, y, z) => (/leaves|log$|wood$|azalea/.test(map.name(x, y, z) ?? "") && !(y === 50 && x > 18) && !(x === 15 && z > 15) ? null : undefined));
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

// A kamakura under the old pine in the north-east: a round house of snow with a warm light in it, tea on a low table,
// a candle in the niche over the entrance; children have built smaller ones beside it.
function kamakura(map) {
  const [cx, cy, cz] = [16, 48, -26], floor = cy + 1, R = 3.9;
  // Room for the dome and a way to its entrance, nothing more: the branches of the pine stay.
  map.fill([cx - 4, floor, cz - 4], [cx + 4, floor + 4, cz + 6], (x, y, z) => (map.name(x, y, z) && (Math.hypot(x - cx, z - cz) < R + 0.6 || (Math.abs(x - cx) < 2 && z > cz && y < floor + 3)) ? null : undefined));
  disc([cx, cz], 4.6, (x, z) => { if (map.name(x, cy, z)) return; map.set(x, cy, z, "snow_block"); if (!map.name(x, cy - 1, z)) map.set(x, cy - 1, z, "dirt"); });
  // The dome: whole blocks, and layers of snow where the curve ends inside a block.
  const high = (x, z) => { const d = R * R - x * x - z * z; return d > 0 ? Math.sqrt(d) + 0.35 : 0; }, inner = (x, y, z) => Math.hypot(x, (y + 0.5) * 1.02, z) < 2.75;
  for (let x = -4; x <= 4; x += 1) for (let z = -4; z <= 4; z += 1) for (let y = 0, h = high(x, z); y < h; y += 1) {
    if (inner(x, y, z)) continue;
    const layers = Math.round(Math.min(1, h - y) * 8);
    if (layers) map.set(cx + x, floor + y, cz + z, layers > 7 ? "snow_block" : `snow[layers=${layers}]`);
  }
  // The entrance: a thick round rim, two blocks high.
  const RIM = [["snow_block", "snow_block", "snow[layers=2]"], [null, null, "snow_block"], [null, null, "snow_block", "snow[layers=5]"]]; // from the side to the middle
  for (const z of [3, 4]) for (let a = -2; a <= 2; a += 1) RIM[2 - Math.abs(a)].forEach((state, h) => map.set(cx + a, floor + h, cz + z, state));
  map.fill([cx - 1, floor, cz + 2], [cx + 1, floor + 1, cz + 2], null);
  map.set(cx, floor + 2, cz + 4, "white_candle[lit=true]");
  map.fill([cx - 1, floor, cz + 3], [cx + 1, floor, cz + 4], "snow[layers=1]"); // blown in
  // Inside. The middle is free: a present lies at the back wall.
  disc([cx, cz], 2.8, (x, z, d) => { if (!map.name(x, floor, z)) map.set(x, floor, z, d < 0.6 ? "red_carpet" : "white_carpet"); });
  map.set(cx - 1, floor, cz, "chabudai_tea[facing=east]"); map.set(cx - 1, floor, cz - 1, "cushion_rust"); map.set(cx - 1, floor, cz + 1, "cushion_indigo"); map.set(cx + 1, floor, cz - 2, "andon"); map.set(cx - 1, floor, cz - 2, "ny_kagami");
  map.set(cx, floor + 2, cz, "chochin_white");
  for (const [x, z, facing] of [[cx + 3, cz + 6, "west"], [cx + 4, cz + 8, "west"], [cx - 3, cz + 7, "east"]]) if (map.name(x, cy, z) && !map.name(x, floor, z)) glimmer(map, x, floor, z, `ny_kamakura[facing=${facing}]`);
}

// The temple in the south-west: notes to play on, a record player, gold from the old days.
function temple(map) {
  NOTEBLOCKS.forEach(({ at: [x, y, z] }, i) => { map.set(x, y, z, "note_block"); map.set(x, y - 1, z, "gold_block"); map.set(x, y, z + 1, i % 2 ? "red_candle[lit=true]" : "green_candle[lit=true]"); });
  const [x, y, z] = JUKEBOX.at;
  map.set(x, y, z, "jukebox"); map.set(x, y - 1, z, "gold_block");
  for (let a = -2; a <= 2; a += 1) for (let b = 1; b <= 1; b += 1) map.set(x + a, y, z - b, a % 2 ? "white_carpet" : "red_carpet");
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

// What leads to every mini-game: the same gate everywhere, the cloth in it has another colour each time.
function gates(map) {
  gate(map, [-5, 50, 18], "x", 1, "indigo"); // the dropper
  gate(map, [-21, 55, 17], "z", 2, "green"); // the parkour
  gate(map, [17, 51, 15], "x", 2, "ochre", 0); // the wood with the hut, beside the board of the free house
  gate(map, [9, 50, -21], "x", 2, "red"); // the snowballs
  // In the mine, before the floors that fall away.
  for (const s of [-1, 1]) { map.fill([13 + s * 2, 31, 5], [13 + s * 2, 34, 5], "tnt"); map.set(13 + s * 2, 35, 5, "lantern"); }
  for (let k = -1; k <= 1; k += 1) { map.set(13 + k, 34, 5, "tnt"); map.fill([13 + k, 31, 5], [13 + k, 33, 5], null); }
}

// The gatehouse in the north-east is the old way down to the forge and the mine.
function mineEntrance(map) {
  // Two posts and a double beam before the arch of sandstone, in line with it; the rails come out beside the steps.
  map.fill([20, 50, -16], [23, 52, -13], null);
  for (const z of [-17, -13]) { map.set(21, 50, z, "cobblestone"); map.fill([21, 51, z], [21, 53, z], "dark_oak_log"); }
  map.fill([21, 54, -18], [21, 54, -12], "dark_oak_log[axis=z]");
  map.set(21, 53, -16, "dark_oak_stairs[facing=north,half=top]"); map.set(21, 53, -14, "dark_oak_stairs[facing=south,half=top]");
  map.fill([20, 55, -17], [20, 55, -12], "dark_oak_slab"); map.fill([21, 55, -18], [21, 55, -12], "dark_oak_planks"); map.fill([22, 55, -18], [22, 55, -12], "dark_oak_slab");
  map.set(21, 53, -15, "lantern[hanging=true]"); for (const z of [-18, -12]) map.set(21, 53, z, "lantern[hanging=true]");
  map.set(20, 54, -15, "pickaxes[facing=west]");
  for (let x = 20; x <= 24; x += 1) map.set(x, 50, -16, "rail[shape=east_west]");
  map.set(22, 50, -12, "barrel[facing=up]"); map.set(22, 50, -17, "barrel[facing=north]");
}

// Out in the snow, away from the streets: boulders, mushrooms, small firs. Not on polished andesite: that is the paving of paths.
const isLeafy = (n) => /leaves|wood$|log$|wool$|icicle|^bulb|^string|vine/.test(n);
function scatter(map) {
  const quiet = [...HOUSES.flatMap((h) => [h.villager.feet, h.door.feet]), ...WARPS.map((w) => w.feet), SPAWN.feet, ...PRESENTS.map((p) => p.at), ...LUCKY];
  for (let x = -46; x <= 46; x += 1) for (let z = -46; z <= 46; z += 1) {
    if (Math.abs(x) < 22 && Math.abs(z) < 22) continue;
    let y = 62; while (y > 40 && !map.name(x, y, z)) y -= 1;
    if (y < 42 || y > 56 || !/^(grass_block|stone|andesite|cyan_terracotta|cobblestone|clay|diorite)$/.test(map.name(x, y, z)) || quiet.some(([a, , c]) => Math.abs(a - x) < 3 && Math.abs(c - z) < 3)) continue;
    const roofed = (h) => h < 84 && ((map.name(x, h, z) && !isLeafy(map.name(x, h, z))) || roofed(h + 1));
    if (roofed(63)) continue; // the floor of a room is no ground
    const r = chance(x, 0, z, 42);
    if (r < 0.012) { map.fill([x, y + 1, z], [x, y + 2, z], "spruce_log"); for (const [h, w] of [[3, 2], [4, 1], [5, 1]]) disc([x, z], w + 0.3, (a, b) => { if (!map.name(a, y + h, b)) map.set(a, y + h, b, "spruce_leaves[persistent=true]"); }); map.set(x, y + 3, z, "spruce_log"); map.set(x, y + 6, z, "spruce_leaves[persistent=true]"); }
    else if (r < 0.02) map.set(x, y + 1, z, "cobblestone"); else if (r < 0.026) map.set(x, y + 1, z, "mossy_cobblestone_slab"); else if (r < 0.034) map.set(x, y + 1, z, "sweet_berry_bush[age=3]"); else if (r < 0.038) map.set(x, y + 1, z, "lantern");
  }
}
