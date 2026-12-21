// What the miners of old left behind in the great cave: four galleries that come out of its walls on broken bridges, chains
// from the vault that carry the balcony, lamps on long chains, a fall of lava where the rock is dark. Nobody can get up there.
import { chance } from "../map-lib.mjs";
import { AROUND, LAKE, POOLS, SIDES, inLake, inPool, key, noise, rideCells, rockAt } from "../cave.mjs";
import { old } from "../north.mjs";

const { MINE } = old, { abs, floor, hypot } = Math;
const ROCK = /^(stone|andesite|granite|diorite|tuff|calcite|deepslate|gravel|dirt|clay|dripstone_block|moss_block|smooth_basalt|.*_ore)$/;
const SOFT = /^(light|pointed_dripstone|glow_lichen|cave_vines|cave_vines_plant|vine|cobweb|short_grass|moss_carpet|azalea|flowering_azalea)$/;

export default function mineshaft(map) {
  const ride = rideCells(), free = (x, y, z) => { const n = map.name(x, y, z); return (!n || SOFT.test(n)) && !ride.has(key(x, y, z)); };
  const put = (x, y, z, state) => { if (!free(x, y, z)) return false; map.set(x, y, z, state); return true; };
  // A chain from a place up to the rock; returns how many links it has, 0 if it would not hold.
  const chain = (x, y, z, most = 26) => { let h = y; while (free(x, h, z) && h - y < most) h += 1; if (!ROCK.test(map.name(x, h, z) ?? "")) return 0; for (let i = y; i < h; i += 1) map.set(x, i, z, "iron_chain[axis=y]"); return h - y; };
  const said = [];

  // ---- The galleries: [x, height of the floor, z somewhere in the open, the way into the hall, length of the bridge] ----
  for (const [x0, y, z0, [dx, dz], long] of [[-14, 33, 1, [1, 0], 7], [-17, 37, 14, [0, -1], 5], [-9, 37, -14, [0, 1], 6], [22, 37, 30, [-1, 0], 4]]) {
    let [x, z] = [x0, z0], far = 0;
    while (!ROCK.test(map.name(x, y, z) ?? "") && far < 40) { x -= dx; z -= dz; far += 1; }
    if (far >= 40) { said.push(`no wall behind ${x0}, ${z0}`); continue; }
    const at = (u, h, v) => [x + dx * v + dz * u, y + h, z + dz * v - dx * u], axis = dx ? "z" : "x", DEEP = 5;
    // A snout of rock with the gallery in it.
    for (let v = -1; v <= DEEP; v += 1) for (let u = -4; u <= 4; u += 1) for (let h = -4; h <= 6; h += 1) {
      const t = at(u, h, v), open = v >= 0 && abs(u) <= 1 && h >= 1 && h <= 3, out = hypot(Math.max(0, abs(u) - 1.5), Math.max(0, h > 1 ? h - 3 : 0 - h));
      if (open) { if (ROCK.test(map.name(...t) ?? "") || free(...t)) map.set(...t, null); continue; }
      if (out <= 1.6 + noise(t[0] / 3, t[1] / 3, t[2] / 3, 51) * 1.8 - Math.max(0, v - 3) * 0.6 && free(...t)) map.set(...t, rockAt(...t, h < 0 ? "down" : "side"));
    }
    // Timbers, a rail that ends in the air, planks that have fallen out.
    for (let v = 0; v <= DEEP + long; v += 1) {
      const bridge = v > DEEP;
      for (let u = -1; u <= 1; u += 1) { const t = at(u, 0, v), hole = bridge && chance(...t, 52) < 0.1 + (v - DEEP) / long * 0.42; if (!hole && (bridge ? free(...t) : true) && !ride.has(key(...t))) map.set(...t, u ? "oak_planks" : "dark_oak_planks"); }
      if (map.name(...at(0, 0, v)) && chance(x, v, z, 53) < 0.86) put(...at(0, 1, v), `rail[shape=${dx ? "east_west" : "north_south"}]`);
      if (v % 3 === 1 && v <= DEEP) { for (const u of [-1, 1]) for (const h of [1, 2]) map.set(...at(u, h, v), "oak_fence"); for (const u of [-1, 0, 1]) map.set(...at(u, 3, v), u ? "oak_planks" : `stripped_oak_log[axis=${axis}]`); }
    }
    for (const u of [-1, 1]) { // the bridge hangs on two chains
      const v = DEEP + 3, t = at(u, 0, v);
      if (!map.name(...t)) put(...t, "oak_planks");
      if (put(...at(u, 1, v), "oak_fence")) chain(...at(u, 2, v));
    }
    for (const [u, h, v] of [[-1, 3, 0], [1, 3, 0], [1, 2, 0], [-1, 3, 2], [1, 3, 3]]) { const t = at(u, h, v); if (!map.name(...t)) map.set(...t, "cobweb"); }
    const lamp = at(0, 2, 4); if (map.name(lamp[0], lamp[1] + 1, lamp[2])) map.set(...lamp, "lantern[hanging=true]");
    put(...at(1, 1, 2), "chest[facing=" + (dx > 0 ? "east" : dx < 0 ? "west" : dz > 0 ? "south" : "north") + "]");
    said.push(`a gallery at ${x}, ${y}, ${z}`);
  }

  // ---- The balcony over the hall hangs on chains now that the tower behind it is gone ----
  let links = 0;
  for (const [x, z] of [[-7, -9], [5, -9], [-7, -4], [7, -4], [16, -11], [26, -11]]) { let y = 29; while (map.name(x, y, z) && y < 34) y += 1; links += chain(x, y, z); }
  // ---- Lamps of the mine, each at a height of its own ----
  let lamps = 0;
  for (const [x, z, y] of [[-17, -5, 30], [-4, 16, 27], [2, -16, 33], [14, 22, 34], [-20, 18, 31], [10, -20, 36], [-3, 6, 25], [26, -16, 29]]) {
    if (!free(x, y, z) || !chain(x, y + 1, z, 22)) continue;
    map.set(x, y, z, "lantern[hanging=true]"); lamps += 1;
  }

  // ---- The fall of lava: where the rock is dark, against the wall, far from the water and from the cart ----
  let best = null;
  const near = new Set(); for (const [a, b, c] of MINE.path) for (let i = -4; i <= 4; i += 1) for (let j = -4; j <= 4; j += 1) for (let h = -3; h <= 6; h += 1) near.add(key(a + i, b + h, c + j));
  const ok = (x, y, z) => free(x, y, z) && !near.has(key(x, y, z));
  for (let x = -34; x <= 38; x += 1) for (let z = -32; z <= 34; z += 1) {
    if (POOLS.some((p) => inPool(p, x, z) < 1.7) || inLake(x, z) > -3 || MINE.stations.some(({ set: [[a, , c], [d, , f]] }) => x > Math.min(a, d) - 5 && x < Math.max(a, d) + 5 && z > Math.min(c, f) - 5 && z < Math.max(c, f) + 5)) continue;
    for (const [a, , c] of SIDES) for (let y = LAKE + 1; y < 22; y += 1) {
      if (!ok(x, y, z) || free(x, y - 1, z) || !ROCK.test(map.name(x, y - 1, z) ?? "")) continue;
      let h = y, held = 0;
      while (h < 30 && ok(x, h, z)) { if (ROCK.test(map.name(x - a, h, z - c) ?? "")) held += 1; h += 1; }
      const room = [3, 8, 12].flatMap((up) => [-3, 0, 3].map((s) => { let i = 1; while (i < 16 && free(x + a * i + c * s, y + up, z + c * i + a * s)) i += 1; return i; })).reduce((p, q) => p + q, 0) / 6; // to be seen from afar
      const flat = [-2, -1, 0, 1, 2].flatMap((i) => [0, 1, 2, 3].map((j) => [x + a * j + c * i, y - 1, z + c * j + a * i])).filter((t) => ROCK.test(map.name(...t) ?? "")).length;
      const score = held + room * 1.2 + flat * 0.5;
      if (h - y > 6 && flat >= 9 && (!best || score > best.score)) best = { score, x, y, z, top: Math.min(h, y + 15), a, c };
    }
  }
  if (best) {
    const { x, y, z, top, a, c } = best;
    for (let i = -3; i <= 3; i += 1) for (let j = -1; j <= 4; j += 1) {
      const t = [x + a * j + c * i, y - 1, z + c * j + a * i], d = hypot(i / 1.15, j - 1.2) + (chance(...t, 54) - 0.5) * 0.5, n = map.name(...t) ?? "";
      if (d < 1.9 && ROCK.test(n) && ROCK.test(map.name(t[0], t[1] - 1, t[2]) ?? "stone")) { map.set(...t, "lava"); if (!map.name(t[0], t[1] - 1, t[2])) map.set(t[0], t[1] - 1, t[2], "blackstone"); for (const [p, , q] of SIDES) { const s = [t[0] + p, t[1], t[2] + q]; if (!map.name(...s)) map.set(...s, "blackstone"); } if (SOFT.test(map.name(t[0], t[1] + 1, t[2]) ?? "")) map.set(t[0], t[1] + 1, t[2], null); }
      else if (d < 3.2 && ROCK.test(n)) map.set(...t, ["blackstone", "magma_block", "smooth_basalt", "basalt[axis=y]"][floor(chance(...t, 55) ** 1.5 * 4)]);
    }
    for (let h = y; h < top; h += 1) map.set(x, h, z, "lava");
    for (const [p, , q] of SIDES) if ((p !== a || q !== c) && ROCK.test(map.name(x + p, top - 1, z + q) ?? "")) map.set(x + p, top - 1, z + q, "magma_block");
    said.push(`lava from ${top - 1} to ${y} at ${x}, ${z}`);
  }

  // ---- Glow lichen in a few patches on the bare walls ----
  let lichen = 0;
  for (const [cx, cy, cz, r] of [[-22, 28, -6, 5], [-14, 36, 24, 5], [14, 38, -24, 5], [32, 28, 8, 4], [24, 40, 30, 5], [-24, 38, 4, 5]]) for (let x = cx - r - 3; x <= cx + r + 3; x += 1) for (let y = cy - r; y <= cy + r; y += 1) for (let z = cz - r - 3; z <= cz + r + 3; z += 1) {
    if (map.name(x, y, z) || !free(x, y, z) || noise(x / 2.2, y / 2.2, z / 2.2, 56) < 0.7) continue;
    const on = SIDES.filter(([a, b, c]) => /^(stone|tuff|andesite|deepslate|dripstone_block)$/.test(map.name(x + a, y + b, z + c) ?? ""));
    if (!on.length) continue;
    map.set(x, y, z, `glow_lichen[${on.map(([a, b, c]) => `${b > 0 ? "up" : b < 0 ? "down" : a > 0 ? "east" : a < 0 ? "west" : c > 0 ? "south" : "north"}=true`).join()}]`); lichen += 1;
  }
  console.log(`  ${said.join(", ")}; ${links} links on the balcony, ${lamps} lamps, ${lichen} lichen`);
}
