// The free house: glass, light and flowers, so that somebody would like to move in.
import { board, chance } from "../map-lib.mjs";
import { old } from "../north.mjs";

const { HOUSES } = old;

export default function yours(map) {
  const { sign } = HOUSES.find((h) => h.project === "yours");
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
