// The stairs down from the station of the mine: north to the wall of commits, south to TNT Run; and the old well behind the
// cats. Until 20.12 a second flight came down to the station from the plaza, behind the bridge of the spawn, under a gate
// with a board "Mine", and the mine had two ways in. It is gone: the one way in is the gatehouse in the north-east
// (mineEntrance in 60-island.mjs, its tunnel in 69-entrance.mjs).
import { chance } from "../map-lib.mjs";

const ROCK = /^(stone|andesite|granite|diorite|tuff|calcite|deepslate|.*basalt|dirt|coarse_dirt|grass_block|clay|gravel|moss_block|dripstone_block|polished_(andesite|diorite)|snow.*|short_grass|fern|.*terracotta|glowstone|cobblestone|mossy_cobblestone)$/;

export default function descent(map) {
  const each = ([x0, x1], [y0, y1], [z0, z1], fn) => { for (let x = x0; x <= x1; x += 1) for (let y = y0; y <= y1; y += 1) for (let z = z0; z <= z1; z += 1) fn(x, y, z); };

  // ---- Over the station and where that flight came through, the cave looked up at the underside of the paving, tiles and
  // the bricks of the lane. One skin of rock under it, as the vault has elsewhere (66-ceiling.mjs); the grotto dresses it. ----
  const skin = (x, z) => !map.name(x, 48, z) && map.name(x, 49, z) && !map.name(x, 47, z);
  const under = [[8, -9]], seen = new Set(["8,-9"]);
  for (const [x, z] of under) for (const [a, b] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]]) {
    if (a < -4 || a > 19 || b < -12 || b > 2 || seen.has(`${a},${b}`) || !skin(a, b)) continue;
    seen.add(`${a},${b}`); under.push([a, b]);
  }
  if (under.length > 200) throw new Error(`the skin under the plaza spreads too far: ${under.length} columns`);
  for (const [x, z] of under) map.set(x, 48, z, ["stone", "andesite", "stone", "tuff"][Math.floor(chance(x, 48, z, 7) * 4)]);
  // The foot of that flight stood on the way from the gate to the station. Trodden ground there again: on bare rock the
  // grotto would plant a tree in the middle of the way.
  each([14, 20], [34, 34], [-4, -2], (x, y, z) => { if (/^(stone|andesite|tuff|gravel|dirt|coarse_dirt)$/.test(map.name(x, y, z) ?? "") && !map.name(x, y + 1, z)) map.set(x, y, z, chance(x, y, z, 9) < 0.55 ? "cobblestone" : "packed_mud"); });

  // ---- Up on the plaza, where that flight began: a small garden of snow behind a low bamboo fence, a dwarf pine and a stone
  // lantern in it. It takes the place the opening took, so the street beside it, its bench and lamps stay as they were. ----
  const G = { x: [4, 11], z: [-11, -7], y: 49 };
  each(G.x, [G.y + 1, G.y + 4], G.z, (x, y, z) => { if (map.name(x, y, z) && !/^snow$/.test(map.name(x, y, z))) throw new Error(`the garden behind the bridge is not free at ${x}, ${y}, ${z}: ${map.name(x, y, z)}`); });
  each(G.x, [G.y, G.y], G.z, (x, y, z) => {
    const ew = x === G.x[0] || x === G.x[1], ns = z === G.z[0] || z === G.z[1];
    if (map.name(x, y + 1, z)) map.set(x, y + 1, z, null); // the rim of snow round the ice reaches in at one corner
    if (ew || ns) { map.set(x, y + 1, z, ew && ns ? "ny_fence_post" : `ny_fence[facing=${ns ? "south" : "east"}]`); return; }
    map.set(x, y, z, chance(x, y, z, 10) < 0.2 ? "podzol" : "grass_block"); // the snow lies on it
  });
  map.fill([9, 50, -9], [9, 51, -9], "spruce_log");
  for (const [x, y, z] of [[8, 51, -9], [10, 51, -9], [9, 51, -10], [9, 51, -8], [8, 51, -10], [10, 51, -8], [9, 52, -9], [8, 52, -9], [10, 52, -9], [9, 52, -10], [9, 52, -8], [9, 53, -9]]) map.set(x, y, z, "spruce_leaves[persistent=true]");
  map.set(6, 50, -10, "andesite_wall"); map.set(6, 51, -10, "toro_head");
  map.set(6, 50, -8, "mossy_cobblestone"); map.set(7, 50, -8, "andesite_slab");

  // ---- From the station on down: north to the wall of commits, south to TNT run. The vault of the cave had buried both. ----
  const clear = (x, y, z) => { if (map.name(x, y, z)) map.set(x, y, z, null); };
  for (let i = 0; i < 7; i += 1) for (const x of [12, 13]) {
    const y = 34 - i, z = -1 - i;
    for (let h = y + 1; h <= Math.max(y + 3, z > -5 ? 37 : 0); h += 1) if (h !== 34 || z > -5) clear(x, h, z);
    map.set(x, y, z, "spruce_stairs[facing=south]"); if (!map.name(x, y - 1, z)) map.set(x, y - 1, z, "spruce_planks");
  }
  for (let z = -4; z <= -2; z += 1) for (const x of [11, 14]) if (!/_stairs|stripped/.test(map.name(x, 35, z) ?? "")) map.set(x, 35, z, "spruce_fence");
  for (let x = 11; x <= 14; x += 1) { clear(x, 36, -5); map.set(x, 35, -5, "spruce_fence"); }
  for (const x of [11, 14]) map.set(x, 36, -2, "lantern");
  for (const [x, y, z] of [[11, 31, -5], [11, 29, -8]]) if (map.name(x, y, z) && !map.name(x + 1, y, z)) map.set(x, y, z, "ochre_froglight");

  each([12, 14], [29, 31], [-11, -8], (x, y, z) => { if (!/ladder/.test(map.name(x, y, z) ?? "")) clear(x, y, z); }); // the corridor to the gallery
  each([12, 14], [28, 28], [-11, -8], (x, y, z) => map.set(x, y, z, chance(x, y, z) < 0.25 ? "oak_planks" : "spruce_planks"));
  each([11, 15], [28, 32], [-11, -8], (x, y, z) => { if ((y === 32 || x === 11 || x === 15) && z > -11 && !map.name(x, y, z)) map.set(x, y, z, "stone"); });
  map.set(12, 31, -10, "lantern[hanging=true]");

  each([11, 15], [35, 38], [5, 8], (x, y, z) => { if (/^(stone|andesite|tuff|copper_ore|.*moss.*)$/.test(map.name(x, y, z) ?? "")) map.set(x, y, z, null); });
  each([12, 15], [31, 33], [9, 10], clear);
  each([11, 16], [30, 34], [8, 11], (x, y, z) => { // a landing with a floor and walls
    const inside = x >= 12 && x <= 15 && z >= 9 && z <= 10;
    if (y === 34 ? !map.name(x, y, z) : inside ? y === 30 : (z > 8 || x === 11) && (!map.name(x, y, z) || ROCK.test(map.name(x, y, z)))) map.set(x, y, z, y === 30 ? "deepslate_tiles" : chance(x, y, z) < 0.25 ? "cracked_deepslate_bricks" : "deepslate_bricks");
  });
  for (let i = 0; i < 4; i += 1) for (const x of [12, 13]) { const y = 34 - i, z = 5 + i; for (let h = y + 1; h <= y + 3; h += 1) clear(x, h, z); map.set(x, y, z, "spruce_stairs[facing=north]"); map.set(x, y - 1, z, "spruce_planks"); }
  for (let z = 3; z <= 8; z += 1) { clear(14, 31, z); clear(14, 32, z); if (z > 4) clear(14, 33, z); map.set(14, 30, z, "polished_deepslate"); } // along the sand to the place to start from
  for (const [x, y, z] of [[15, 33, 9], [12, 33, 10]]) map.set(x, y, z, "lantern[hanging=true]");
  for (const y of [31, 32]) map.set(15, y, 10, "tnt");
  for (let z = 6; z <= 8; z += 1) for (const x of [11, 14]) map.set(x, 35, z, "spruce_fence");
  for (const x of [12, 13]) map.set(x, 35, 9, map.name(x, 35, 9) ?? "spruce_fence");
  for (const x of [11, 14]) map.set(x, 36, 8, "lantern");

  // ---- The old well behind the cats: one climbs down it to what nobody talks about. Its gap used to face the wall of the café. ----
  map.set(-1, 52, 40, null); map.set(-1, 52, 37, "mossy_cobblestone_wall"); map.set(-1, 51, 41, "mossy_cobblestone_stairs[facing=north]");
  for (const x of [-2, 0]) { map.set(x, 51, 41, "mossy_cobblestone"); map.set(x, 52, 41, x ? "soul_lantern" : "potted_dead_bush"); }
  for (const x of [-2, -1, 0]) for (const h of [52, 53]) clear(x, h, 42);
}
