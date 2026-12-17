// The straight way into the mine: a flight of steps from the plaza, right behind the bridge of the spawn, down through the
// roof of the great cave to the station. DESCENT in src/places.js holds where its sign hangs, GUIDES the signposts.
import { AROUND, key } from "../cave.mjs";
import { chance } from "../map-lib.mjs";
import { GUIDES, MINE } from "../../src/places.js";

const A = { x: 5, z: [-10, -8], y: 49, n: 10 }; // to the east, one down with every block
const LANDING = { x: [15, 17], z: [-10, -8], y: 39 };
const B = { x: [15, 17], z: -7, y: 39, n: 5 }; // to the south
const ROCK = /^(stone|andesite|granite|diorite|tuff|calcite|deepslate|.*basalt|dirt|coarse_dirt|grass_block|clay|gravel|moss_block|dripstone_block|polished_(andesite|diorite)|snow.*|short_grass|fern|.*terracotta|glowstone|cobblestone|mossy_cobblestone)$/;

export default function descent(map) {
  const each = ([x0, x1], [y0, y1], [z0, z1], fn) => { for (let x = x0; x <= x1; x += 1) for (let y = y0; y <= y1; y += 1) for (let z = z0; z <= z1; z += 1) fn(x, y, z); };
  const rails = new Set(MINE.path.map(([x, , z]) => `${Math.round(x)},${Math.round(z)}`));
  const open = new Set(), dig = (x, y, z) => { open.add(key(x, y, z)); const n = map.name(x, y, z); if (n && (ROCK.test(n) || y >= 50)) map.set(x, y, z, null); };

  // ---- Out of the rock: four blocks over every step, open to the sky as far as the plaza is in the way of one's head ----
  for (let i = 0; i < A.n; i += 1) each([A.x + i, A.x + i], [A.y - i + 1, i < 6 ? 53 : Math.max(A.y - i + 4, 45)], A.z, dig);
  each(LANDING.x, [LANDING.y + 1, LANDING.y + 5], LANDING.z, dig);
  for (let i = 0; i < B.n; i += 1) each(B.x, [B.y - i + 1, B.y - i + 5], [B.z + i, B.z + i], dig);
  // The cut through the plaza gets walls of masonry.
  for (const k of open) {
    const [x, y, z] = k.split(",").map(Number);
    if (y > 49 || y < 45) continue;
    for (const [a, b, c] of AROUND) {
      const t = [x + a, y + b, z + c], n = map.name(...t);
      if (!open.has(key(...t)) && t[1] > 44 && t[1] < 50 && (!n || ROCK.test(n)) && (t[2] < A.z[0] || t[2] > A.z[1] || t[0] > A.x + 5)) map.set(...t, chance(...t) < 0.3 ? "mossy_stone_bricks" : chance(...t, 3) < 0.2 ? "cracked_stone_bricks" : "stone_bricks");
    }
  }

  // ---- Steps on two beams ----
  const step = (x, y, z, facing, deep) => {
    map.set(x, y, z, `${deep ? "dark_oak" : chance(x, y, z) < 0.3 ? "mossy_stone_brick" : "stone_brick"}_stairs[facing=${facing}]`);
    if (!map.name(x, y - 1, z) || ROCK.test(map.name(x, y - 1, z))) map.set(x, y - 1, z, deep ? `stripped_dark_oak_log[axis=${facing === "west" ? "x" : "z"}]` : "stone_bricks");
  };
  for (let i = 0; i < A.n; i += 1) for (let z = A.z[0]; z <= A.z[1]; z += 1) step(A.x + i, A.y - i, z, "west", i > 4);
  each(LANDING.x, [LANDING.y, LANDING.y], LANDING.z, (x, y, z) => { map.set(x, y, z, x === 16 && z === -9 ? "stripped_spruce_log" : "spruce_planks"); map.set(x, y - 1, z, "stripped_dark_oak_log[axis=x]"); });
  for (let i = 0; i < B.n; i += 1) for (let x = B.x[0]; x <= B.x[1]; x += 1) step(x, B.y - i, B.z + i, "north", true);

  // ---- Railings, lanterns, posts down to the ground of the cave ----
  const rail = (x, y, z, light) => {
    if (map.name(x, y, z) && !/chain|fence/.test(map.name(x, y, z))) return;
    map.set(x, y, z, "stripped_dark_oak_log[axis=x]"); map.set(x, y + 1, z, "dark_oak_fence");
    if (light) map.set(x, y + 2, z, "lantern");
  };
  for (let i = 5; i < A.n; i += 1) for (const z of [A.z[0] - 1, A.z[1] + 1]) if (A.y - i < 45) rail(A.x + i, A.y - i, z, i === 7);
  for (let x = 15; x <= 18; x += 1) rail(x, LANDING.y, A.z[0] - 1, x === 18);
  for (let z = -10; z <= -8; z += 1) rail(18, LANDING.y, z);
  for (let i = 0; i < B.n; i += 1) for (const x of [B.x[0] - 1, B.x[1] + 1]) rail(x, B.y - i, B.z + i, i === 0 || i === 4);
  for (const [x, z, y] of [[14, -11, 38], [18, -11, 38], [18, -7, 38], [14, -7, 38], [9, -11, 43], [9, -7, 43]]) {
    if (rails.has(`${x},${z}`)) continue;
    for (let h = y; h > y - 24; h -= 1) { const n = map.name(x, h, z); if (n && !/chain|fence|stripped_dark_oak/.test(n)) break; map.set(x, h, z, "dark_oak_log"); }
  }
  // Around the opening in the plaza, and a gate before the first step.
  for (let x = A.x; x <= A.x + 6; x += 1) for (const z of [A.z[0] - 1, A.z[1] + 1]) { map.set(x, 50, z, x === A.x + 6 ? "stone_bricks" : "dark_oak_fence"); if (x === A.x + 6) map.set(x, 51, z, "lantern"); }
  for (let z = A.z[0]; z <= A.z[1]; z += 1) map.set(A.x + 6, 50, z, "dark_oak_fence");
  for (const z of [A.z[0] - 1, A.z[1] + 1]) { map.fill([4, 50, z], [4, 53, z], "dark_oak_log"); map.set(4, 49, z, "stone_bricks"); map.set(3, 52, z, "spruce_trapdoor[facing=west,half=top,open=false]"); }
  for (let z = A.z[0] - 2; z <= A.z[1] + 2; z += 1) { map.set(4, 54, z, "stripped_dark_oak_log[axis=z]"); map.set(4, 55, z, "dark_oak_slab[type=bottom]"); if (z > A.z[0] - 2 && z < A.z[1] + 2) map.set(5, 54, z, "dark_oak_stairs[facing=west,half=bottom]"); }
  for (const z of [A.z[0], A.z[1]]) map.set(4, 53, z, "lantern[hanging=true]");
  map.set(3, 51, -9, null); // the bridge of the spawn lets one out on this side as well
  each([4, 4], [49, 49], A.z, (x, y, z) => map.set(x, y, z, "polished_andesite"));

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

  // ---- The signposts: boards on two posts ----
  for (const { at: [x, y, z], yaw, width, rows } of GUIDES) {
    const along = yaw % 180 ? [0, 1] : [1, 0], half = (width - 1) / 2, back = { 0: [0, -0.51], 180: [0, 0.51], 90: [0.51, 0], 270: [-0.51, 0] }[yaw];
    const bx = x + back[0], bz = z + back[1], top = Math.round(y + (rows.length - 1) / 2);
    for (let u = -half; u <= half; u += 1) for (let h = 0; h < rows.length; h += 1) map.set(Math.round(bx + along[0] * u), top - h, Math.round(bz + along[1] * u), "dark_oak_planks");
    for (const u of [-half, half]) {
      const a = Math.round(bx + along[0] * u), c = Math.round(bz + along[1] * u);
      for (let h = top - rows.length; h > top - rows.length - 7 && !map.name(a, h, c); h -= 1) map.set(a, h, c, "dark_oak_fence");
      map.set(a, top + 1, c, "lantern");
    }
  }
}
