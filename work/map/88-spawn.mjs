// The pavilion one starts in. Its frame stays as it was built; the posts are red wood instead of plain clay, a cherry
// blossom lies in the glass of the floor with light under it, and lanterns, flowers and a straw rope make it a place.
import { chance } from "../map-lib.mjs";

const X = 1, Z = 4; // the middle

// Seen from above, north at the top. p: the petals, w: their hearts, y: the middle, the rest stays purple.
const BLOSSOM = [
  "...pp.pp...",
  "...ppppp...",
  ".pp.ppp.pp.",
  "pppp.p.pppp",
  ".pppp.pppp.",
  "..ppwywpp..",
  ".....w.....",
  "..ppp.ppp..",
  ".pppp.pppp.",
  ".ppp...ppp.",
  "..p.....p.."
];
const GLASS = { p: "pink_stained_glass", w: "white_stained_glass", y: "yellow_stained_glass" };
const POTS = ["potted_cherry_sapling", "potted_pink_tulip", "potted_azalea_bush"];

export default function spawn(map) {
  map.need("pink_stained_glass", "white_stained_glass", "yellow_stained_glass", "sea_lantern", ...POTS);
  // ---- The floor ----
  BLOSSOM.forEach((row, j) => [...row].forEach((c, i) => {
    const x = X - 5 + i, z = Z - 5 + j;
    if (!GLASS[c] || map.name(x, 52, z) !== "purple_stained_glass") return;
    map.set(x, 52, z, GLASS[c]);
    if ((i * 2 + j) % 5 === 0 && /amethyst/.test(map.name(x, 48, z) ?? "")) map.set(x, 48, z, "sea_lantern");
  }));
  // ---- The posts: lacquered wood on stone ----
  let wood = 0, pots = 0, flowers = 0;
  for (let x = -13; x <= 15; x += 1) for (let z = -8; z <= 16; z += 1) for (let y = 49; y <= 61; y += 1) {
    const name = map.name(x, y, z), near = Math.abs(x - X) <= 9 && Math.abs(z - Z) <= 11;
    if (name === "red_terracotta" && near) { map.set(x, y, z, "stripped_mangrove_log[axis=y]"); wood += 1; }
    else if (name === "jungle_planks" && y === 53 && near) map.set(x, y, z, "polished_deepslate");
    else if (name === "flower_pot") { map.set(x, y, z, POTS[(Math.abs(x - X) + Math.abs(z - Z)) % POTS.length]); pots += 1; } // the same on both sides
    else if (name === "jungle_leaves" && chance(x, y, z, 7) < 0.16) { map.set(x, y, z, "flowering_azalea_leaves[persistent=true]"); flowers += 1; }
  }
  // ---- Lanterns in the corners, high enough to walk under; a lamp and a twig of cherry at the foot of every post ----
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const x = X + a * 3, z = Z + b * 4;
    for (let y = 61; y > 57; y -= 1) map.set(x, y, z, "iron_chain[axis=y]");
    map.set(x, 57, z, "wa_chochin_red");
    map.set(x, 53, z, "wa_andon");
    map.set(X + a * 5, 53, Z + b * 3, `wa_vase_cherry_low[facing=${a < 0 ? "east" : "west"}]`);
  }
  // ---- A straw rope over both gates ----
  for (const z of [Z - 5, Z + 5]) for (let x = X - 3; x <= X + 3; x += 1) if (!map.name(x, 59, z)) map.set(x, 59, z, "string_rope");
  console.log(`  the spawn: ${wood} posts, ${pots} pots, ${flowers} flowers in the hedges`);
}
