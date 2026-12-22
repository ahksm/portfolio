// The whole cave grows as the game's own Lush Caves do. Radii, chances and weights are those of its world generation:
// moss_patch, moss_patch_ceiling, moss_vegetation, cave_vine, clay_pool_with_dripleaves, rooted_azalea_tree, spore_blossom,
// glow_lichen. Only where a patch starts is decided here: at even distances, so that bare rock stays between them.
// It comes after everything that was built, and leaves the ways, the rails and the rooms alone.
import { chance } from "../map-lib.mjs";
import { AROUND, SIDES, isDripstone, key, noise, rideCells, rockAt } from "../cave.mjs";
import { kept } from "./67-lush.mjs";

const { abs, floor, hypot, max, min, round } = Math;
const ROCK = /^(stone|andesite|granite|diorite|tuff|calcite|deepslate|cobbled_deepslate|dirt|coarse_dirt|rooted_dirt|gravel|moss_block|clay|mossy_cobblestone)$/;
const SOLID = /^(stone|andesite|granite|diorite|tuff|calcite|deepslate|cobbled_deepslate|polished_deepslate|cobblestone|mossy_cobblestone|dirt|coarse_dirt|rooted_dirt|grass_block|clay|gravel|moss_block|dripstone_block|smooth_basalt|amethyst_block|budding_amethyst|.*_ore)$/;
const PLANT = /^(light|short_grass|tall_grass|moss_carpet|azalea|flowering_azalea|vine|cave_vines|cave_vines_plant|glow_lichen|hanging_roots|spore_blossom|pointed_dripstone|big_dripleaf|big_dripleaf_stem|small_dripleaf|lily_pad|seagrass|sea_pickle|amethyst_cluster|.*_amethyst_bud|brown_mushroom|red_mushroom)$/;
const WET = /^(water|seagrass|sea_pickle|bubble_column)$/;
const FACING = ["north", "south", "west", "east"];
const SIDE = ([a, b, c]) => (b > 0 ? "up" : b < 0 ? "down" : a > 0 ? "east" : a < 0 ? "west" : c > 0 ? "south" : "north");
const parse = (k) => k.split(",").map(Number);
const between = (a, b, r) => a + floor(r * (b - a + 1)); // whole numbers, both ends count

export default function grotto(map) {
  const ride = rideCells();
  // ---- The open cave, as one could fly through it ----
  const open = new Set([key(0, 10, -10)]), queue = [[0, 10, -10]], built = new Set(), lava = [];
  const passes = (n) => !n || PLANT.test(n) || /^(.*lantern|.*chain.*|.*torch|.*rail|.*fence|.*slab|.*carpet|cobweb|soul_fire|.*button|.*sign)$/.test(n);
  while (queue.length) {
    const [x, y, z] = queue.pop();
    for (const [a, b, c] of AROUND) {
      const t = [x + a, y + b, z + c], k = key(...t);
      if (t[1] > 47 || t[1] < 2 || open.has(k) || abs(t[0]) > 52 || abs(t[2]) > 52) continue;
      if (passes(map.name(...t)) && !WET.test(map.name(x, y, z) ?? "")) { open.add(k); queue.push(t); }
    }
  }
  if ([[-52, 30, 0], [52, 30, 0], [0, 30, -52], [0, 30, 52]].some((t) => open.has(key(...t)))) throw new Error("the cave is open to the outside: moss would grow all over the island");
  // What somebody built, and a little around it: nothing of rock or wood grows there.
  map.each((x, y, z, { name }) => {
    if (y > 50) return;
    if (/lava|fire|magma/.test(name)) lava.push([x, y, z]);
    if (PLANT.test(name) || SOLID.test(name) || WET.test(name)) return;
    for (let a = -2; a <= 2; a += 1) for (let c = -2; c <= 2; c += 1) for (let h = -3; h <= 4; h += 1) built.add(key(x + a, y + h, z + c));
  });
  const free = (x, y, z) => { const k = key(x, y, z), n = map.name(x, y, z); return open.has(k) && (!n || n === "light") && !ride.has(k) && !kept(x, y, z); };
  const wild = (x, y, z) => free(x, y, z) && !built.has(key(x, y, z));
  const rock = (x, y, z) => ROCK.test(map.name(x, y, z) ?? "");
  const hard = (x, y, z) => SOLID.test(map.name(x, y, z) ?? "");
  const hot = (x, y, z, r) => lava.some(([a, b, c]) => abs(a - x) <= r && abs(b - y) <= r && abs(c - z) <= r);
  const room = (x, y, z, way, most = 24) => { let n = 0; while (n < most && free(x, y + way * n, z)) n += 1; return n; };
  // Places at even distances: the order is that of chance, and no two are nearer than `apart`.
  const spread = (cells, apart, salt, most = 1e9) => { const got = []; for (const t of [...cells].sort((a, b) => chance(...a, salt) - chance(...b, salt))) { if (got.length >= most) break; if (got.every((s) => hypot(s[0] - t[0], (s[1] - t[1]) * 1.5, s[2] - t[2]) >= apart)) got.push(t); } return got; };
  const count = {}, add = (what, n = 1) => { count[what] = (count[what] ?? 0) + n; };
  const put = (x, y, z, state) => { map.set(x, y, z, state); add(state.replace(/\[.*/, "")); };
  const surface = (way) => [...open].map(parse).filter(([x, y, z]) => rock(x, y + way, z) && free(x, y, z));

  ledges(); hills(); bulges(); strata();
  const pools = water();
  const floorMoss = patches(-1, 8.2, 301), roofMoss = patches(1, 9, 302);
  roots(); trees(); plants(); vines(); blossoms(); lichen(); lights();
  // Down here it is never winter: what is tinted has the green of the biome (tintFor in src/world.js).
  map.each((x, y, z, { name, props }) => { if (y < 48 && /^(short_grass|tall_grass|vine|lily_pad)$/.test(name) && !props?.lush) map.set(x, y, z, `${name}[${[...Object.entries(props ?? {}).map(([p, v]) => `${p}=${v}`), "lush=true"].join()}]`); });
  console.log(`  grotto: ${Object.entries(count).map(([n, c]) => `${c} ${n}`).join(", ")}`);

  // ---- The shape ----
  // Shelves along the walls at a few heights, as water leaves them: wide here and gone there, thinner below than on top.
  function ledges() {
    const far = new Map(), line = [];
    for (const k of open) { const [x, y, z] = parse(k); if (SIDES.some(([a, , c]) => hard(x + a, y, z + c) && !open.has(key(x + a, y, z + c)))) { far.set(k, 1); line.push([x, y, z]); } }
    for (const [x, y, z] of line) { const d = far.get(key(x, y, z)); if (d < 5) for (const [a, , c] of SIDES) { const k = key(x + a, y, z + c); if (open.has(k) && !far.has(k)) { far.set(k, d + 1); line.push([x + a, y, z + c]); } } }
    const grown = [];
    for (const [k, d] of far) {
      const [x, y, z] = parse(k);
      if (y < 9 || y > 43 || !wild(x, y, z)) continue;
      for (const [i, level] of [11, 16, 21, 26, 31, 36, 41].entries()) {
        const top = level + round((noise(x / 13, i * 7, z / 13, 311) - 0.5) * 5), wide = (noise(x / 7, i * 5, z / 7, 312) - 0.47) * 15;
        const deep = top - y; // 0: the top layer
        if (deep < 0 || deep > 2 || d > min(4.4, wide) - deep * 1.3) continue;
        // Whoever stands below or above keeps their head free.
        let clear = true; for (let h = 1; h <= 4 && clear; h += 1) clear = open.has(key(x, top + h, z)) && open.has(key(x, top - 2 - h, z));
        if (clear) grown.push([x, y, z]);
      }
    }
    for (const t of grown) { open.delete(key(...t)); map.set(...t, rockAt(...t, "side")); }
    add("ledge", grown.length);
  }
  // No wall is flat: lumps a block deep stick out of it, and where it was flat over a large piece, some two blocks.
  function bulges() {
    const grown = [];
    for (const k of open) {
      const [x, y, z] = parse(k);
      if (y < 7 || y > 45 || !wild(x, y, z) || hot(x, y, z, 2)) continue;
      const on = SIDES.filter(([a, , c]) => hard(x + a, y, z + c) && !open.has(key(x + a, y, z + c)));
      if (!on.length) continue;
      const [a, , c] = on[0];
      let flat = 0; for (let u = -2; u <= 2; u += 1) for (let h = -2; h <= 2; h += 1) if (hard(x + a + (a ? 0 : u), y + h, z + c + (a ? u : 0)) && open.has(key(x + (a ? 0 : u), y + h, z + (a ? u : 0)))) flat += 1;
      if (flat < 14 || noise(x / 2.7, y / 2.1, z / 2.7, 314) < (flat > 21 ? 0.44 : 0.52)) continue;
      // Beside the floor only where enough of it is left to walk on.
      let low = 0; while (low < 3 && open.has(key(x, y - low - 1, z))) low += 1;
      if (low < 3 && wide(x, y - low, z) < 15) continue;
      grown.push([x, y, z]);
    }
    for (const t of grown) { open.delete(key(...t)); map.set(...t, rockAt(...t, "side")); }
    add("bulge", grown.length);
  }
  // Rock lies in layers, and breaks: thin bands of another stone, rubble and earth in pockets, no two steps the same grey.
  function strata() {
    const BANDS = ["tuff", "andesite", "granite", "cobblestone", "diorite", "andesite", "tuff"];
    for (const k of [...open]) for (const [a, b, c] of AROUND) {
      const [x, y, z] = parse(k), t = [x + a, y + b, z + c], n = map.name(...t);
      if (open.has(key(...t)) || !/^(stone|deepslate)$/.test(n ?? "") || kept(...t)) continue;
      const layer = t[1] + (noise(t[0] / 12, 3, t[2] / 12, 315) - 0.5) * 7, band = floor(layer / 4.5), deepDown = n === "deepslate";
      const lump = noise(t[0] / 3.2, t[1] / 2.6, t[2] / 3.2, 316), crack = chance(...t, 317);
      if (lump > 0.74) map.set(...t, deepDown ? "cobbled_deepslate" : crack < 0.6 ? "cobblestone" : "mossy_cobblestone");
      else if (lump < 0.2) map.set(...t, b < 0 ? "coarse_dirt" : deepDown ? "tuff" : crack < 0.7 ? "dirt" : "gravel");
      else if (layer - band * 4.5 < 1.25 && crack < 0.86) map.set(...t, deepDown ? (band % 2 ? "tuff" : "cobbled_deepslate") : BANDS[((band % 7) + 7) % 7]);
    }
  }
  // Low humps in the wide flat places, never two steps at once.
  function hills() {
    const raised = [];
    for (const [x, y, z] of surface(-1)) {
      if (!wild(x, y, z) || y < 9 || noise(x / 4.2, y / 9, z / 4.2, 313) < 0.6 || hot(x, y, z, 3)) continue;
      if ([1, 2, 3].every((h) => open.has(key(x, y + h, z))) && wide(x, y, z) > 19) raised.push([x, y, z]);
    }
    for (const t of raised) { open.delete(key(...t)); map.set(...t, rockAt(...t, "up")); }
    add("hump", raised.length);
  }
  function wide(x, y, z) { let n = 0; for (let a = -2; a <= 2; a += 1) for (let c = -2; c <= 2; c += 1) if (open.has(key(x + a, y, z + c)) && hard(x + a, y - 1, z + c)) n += 1; return n; }

  // ---- The game's vegetation_patch: columns around a place, the corners left out, the edge ragged ----
  function patch([ox, oy, oz], way, rx, rz, range, edge, salt, fn) {
    for (let a = -rx; a <= rx; a += 1) for (let c = -rz; c <= rz; c += 1) {
      const ex = abs(a) === rx, ez = abs(c) === rz, x = ox + a, z = oz + c;
      if ((ex && ez) || ((ex || ez) && chance(x, oy, z, salt) > edge)) continue;
      let y = oy;
      for (let i = 0; i < range && open.has(key(x, y, z)); i += 1) y += way;
      for (let i = 0; i < range && !open.has(key(x, y, z)); i += 1) y -= way;
      if (open.has(key(x, y, z)) && rock(x, y + way, z) && !kept(x, y, z)) fn(x, y, z);
    }
  }
  // Pools on the upper floors as well: clay, and water where it would stay.
  function water() {
    const flat = surface(-1).filter(([x, y, z]) => y > 14 && wild(x, y, z) && wide(x, y, z) > 22 && !isDripstone(x, y - 1, z) && !hot(x, y, z, 7)), all = [];
    for (const at of spread(flat, 13, 303, 12)) {
      const clay = new Set();
      patch(at, -1, between(3, 5, chance(...at, 304)), between(3, 5, chance(...at, 305)), 2, 0.7, 306, (x, y, z) => { if (wild(x, y, z) && !hot(x, y, z, 5)) clay.add(key(x, y - 1, z)); });
      if (clay.size < 14) continue;
      for (const k of clay) put(...parse(k), "clay");
      const wet = [...clay].map(parse).filter(([x, y, z]) => SIDES.every(([a, , c]) => hard(x + a, y, z + c)) && wide(x, y + 1, z) > 14);
      for (const [x, y, z] of wet) { if (!map.name(x, y - 1, z)) map.set(x, y - 1, z, "clay"); if (hard(x, y - 1, z)) { put(x, y, z, "water"); all.push([x, y, z]); } }
    }
    return all;
  }
  // Moss on the ground and under the roof.
  function patches(way, apart, salt) {
    const moss = new Set();
    for (const at of spread(surface(way).filter(([x, y, z]) => !hot(x, y, z, 5) && !isDripstone(x, y + way, z)), apart, salt)) {
      patch(at, way, between(4, 7, chance(...at, salt + 10)) , between(4, 7, chance(...at, salt + 20)), 5, 0.3, salt + 30, (x, y, z) => {
        if (map.name(x, y + way, z) === "clay" || hot(x, y, z, 3)) return;
        if (map.name(x, y + way, z) !== "moss_block") put(x, y + way, z, "moss_block");
        moss.add(key(x, y, z));
      });
    }
    return moss;
  }

  // ---- What grows ----
  // Under an azalea tree of the world above: its roots come through the roof.
  function roots() {
    const roof = surface(1).filter(([x, y, z]) => room(x, y, z, -1) > 5 && !hot(x, y, z, 6));
    for (const [x, y, z] of spread(roof, 13, 321, 14)) for (let i = 0; i < 26; i += 1) {
      const off = (s) => floor(chance(x, i, z, s) * 3) - floor(chance(x, i, z, s + 1) * 3), [a, c] = [x + off(322), z + off(324)];
      for (let h = y + 2; h >= y - 2; h -= 1) if (open.has(key(a, h, c)) && rock(a, h + 1, c)) {
        put(a, h + 1, c, "rooted_dirt"); roofMoss.delete(key(a, h, c));
        if (i % 3 && free(a, h, c)) put(a, h, c, "hanging_roots");
        break;
      }
    }
  }
  // And a few whole trees, where there is height for them.
  function trees() {
    const spots = [...floorMoss].map(parse).filter(([x, y, z]) => wild(x, y, z) && room(x, y, z, 1) >= 9 && wide(x, y, z) > 20 && hard(x, y - 1, z));
    for (const [x, y, z] of spread(spots, 15, 331, 9)) {
      const high = between(4, 6, chance(x, y, z, 332)), [dx, , dz] = SIDES[floor(chance(x, y, z, 333) * 4)], bend = between(1, 2, chance(x, y, z, 334)), tops = [];
      let a = x, c = z, h = y;
      const log = (axis) => { if (free(a, h, c)) { put(a, h, c, `oak_log[axis=${axis}]`); open.delete(key(a, h, c)); } };
      for (let i = 0; i < high; i += 1) { if (i + 1 >= high + floor(chance(x, i, z, 335) * 2)) { a += dx; c += dz; } log("y"); if (i >= 3) tops.push([a, h, c]); h += 1; }
      for (let i = 0; i <= bend; i += 1) { log(dx ? "x" : "z"); tops.push([a, h, c]); a += dx; c += dz; }
      put(x, y - 1, z, "rooted_dirt");
      for (const [n, [p, q, r]] of tops.entries()) for (let i = 0; i < 50; i += 1) {
        const off = (s, r0) => floor(chance(p * 7 + n, i, r, s) * r0) - floor(chance(p * 7 + n, i, r, s + 1) * r0), t = [p + off(341, 3), q + off(343, 2), r + off(345, 3)];
        if (wild(...t) && t[1] > y + 2) { put(...t, chance(...t, 347) < 0.25 ? "flowering_azalea_leaves" : "azalea_leaves"); open.delete(key(...t)); }
      }
    }
  }
  function plants() {
    // moss_vegetation: eight of ten places, by weight 50 short grass, 10 tall, 25 carpet, 7 azalea, 4 in flower.
    for (const k of floorMoss) {
      const [x, y, z] = parse(k), q = chance(x, y, z, 352) * 96;
      if (!free(x, y, z) || chance(x, y, z, 351) > 0.8) continue;
      if (q < 50) put(x, y, z, "short_grass");
      else if (q < 60) { if (free(x, y + 1, z)) { put(x, y, z, "tall_grass[half=lower]"); map.set(x, y + 1, z, "tall_grass[half=upper]"); } }
      else if (q < 85 || !wild(x, y, z) || wide(x, y, z) < 20) put(x, y, z, "moss_carpet"); // a bush is never in the way
      else put(x, y, z, q < 92 ? "azalea" : "flowering_azalea");
    }
    // dripleaf: in the water and on the clay beside it.
    const stands = new Set();
    const leaf = (x, y, z, wet) => { // y: the lowest block of the plant
      if (SIDES.some(([a, , c]) => stands.has(key(x + a, 0, z + c)))) return;
      const facing = FACING[floor(chance(x, y, z, 361) * 4)], high = room(x, wet ? y + 1 : y, z, 1) - (wet ? 0 : 1), w = wet ? ",waterlogged=true" : "";
      if (high < 2) return;
      stands.add(key(x, 0, z));
      if (chance(x, y, z, 362) < 0.5) { put(x, y, z, `small_dripleaf[facing=${facing},half=lower${w}]`); map.set(x, y + 1, z, `small_dripleaf[facing=${facing},half=upper]`); return; }
      const tall = min(high - 1, (wet ? 1 : 0) + floor(chance(x, y, z, 363) * 4.4));
      for (let h = 0; h < tall; h += 1) map.set(x, y + h, z, `big_dripleaf_stem[facing=${facing}${h ? "" : w}]`);
      put(x, y + tall, z, `big_dripleaf[facing=${facing},tilt=none]`);
    };
    for (const [x, y, z] of pools) if (chance(x, y, z, 364) < 0.16) leaf(x, y, z, true);
    for (const [x, y, z] of surface(-1)) if (y > 14 && map.name(x, y - 1, z) === "clay" && wild(x, y, z) && chance(x, y, z, 365) < 0.08) leaf(x, y, z, false);
  }
  // cave_vine in the moss and, longer, anywhere else. One walks under them with a block to spare.
  function vines() {
    const hang = (x, y, z, long) => {
      const deep = room(x, y, z, -1, 26), end = min(long, deep >= 26 ? long : deep - 3);
      for (let h = 0; h < end; h += 1) put(x, y - h, z, `${h === end - 1 ? "cave_vines" : "cave_vines_plant"}[berries=${chance(x, y - h, z, 373) < 0.2}]`);
    };
    for (const [x, y, z] of surface(1)) {
      const r = chance(x, y, z, 371), n = chance(x, y, z, 372), i = chance(z, x, y, 374);
      if (hot(x, y, z, 3) || !wild(x, y, z) || isDripstone(x, y + 1, z)) continue;
      if (roofMoss.has(key(x, y, z))) { if (r < 0.1) hang(x, y, z, 1 + (i < 5 / 6 ? floor(n * 4) : 1 + floor(n * 7))); else if (r < 0.17) hang(x, y, z, 1 + (i < 2 / 15 ? floor(n * 20) : i < 5 / 15 ? floor(n * 3) : floor(n * 7))); }
      else if (r < 0.012) hang(x, y, z, 1 + floor(n * 7));
    }
  }
  function blossoms() { for (const [x, y, z] of spread([...roofMoss].map(parse).filter(([x, y, z]) => free(x, y, z) && room(x, y, z, -1) > 4), 7.5, 381)) put(x, y, z, "spore_blossom"); }
  // glow_lichen: it starts somewhere on bare rock and creeps on with even chances. Some walls have vines instead.
  function lichen() {
    const walls = [...open].map(parse).filter(([x, y, z]) => y > 6 && free(x, y, z) && SIDES.some(([a, , c]) => rock(x + a, y, z + c)));
    for (const at of spread(walls, 7.5, 391)) {
      const line = [at], seen = new Set([key(...at)]), creeper = chance(...at, 392) < 0.22 && !hot(...at, 8);
      for (const [x, y, z] of line) {
        const on = (creeper ? SIDES : [...SIDES, [0, 1, 0]]).filter(([a, b, c]) => rock(x + a, y + b, z + c) && map.name(x + a, y + b, z + c) !== "moss_block");
        if (!on.length || !free(x, y, z)) continue;
        if (creeper) { const s = SIDE(on[0]); for (let h = 0; h < 1 + floor(chance(x, y, z, 393) * 5) && free(x, y - h, z); h += 1) put(x, y - h, z, `vine[${s}=true]`); if (line.length < 5) for (const [a, b, c] of SIDES) { const t = [x + a, y + b, z + c]; if (!seen.has(key(...t)) && chance(...t, 394) < 0.6) { seen.add(key(...t)); line.push(t); } } continue; }
        put(x, y, z, `glow_lichen[${on.map((s) => `${SIDE(s)}=true`).join()}]`);
        if (line.length < 11) for (const [a, b, c] of AROUND) { const t = [x + a, y + b, z + c]; if (!seen.has(key(...t)) && chance(...t, 395) < 0.5) { seen.add(key(...t)); line.push(t); } }
      }
    }
  }
  // Soft light without a lamp over what has grown, so that it is seen.
  function lights() {
    for (const [x, y, z] of spread([...floorMoss].map(parse), 7, 399)) if (!map.name(x, y + 3, z) && free(x, y + 3, z)) put(x, y + 3, z, "light");
  }
}
