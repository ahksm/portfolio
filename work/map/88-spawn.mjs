// The pavilion one starts in. Its frame stays as it was built; the posts are red wood instead of plain clay. The floor is
// parquet with a cherry blossom laid in it, and in the four corners between the gates somebody is at home: a hearth with a
// kettle over it, a heated table, tea, a cat that brings luck. The ways to the gates stay three blocks wide.
import { chance } from "../map-lib.mjs";

const X = 1, Z = 4; // the middle

// Seen from above, north at the top. p: the petals, w: their hearts, y: the middle; around it lies dark wood.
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
const WOOD = { p: "cherry_planks", w: "birch_planks", y: "bamboo_planks", ".": "spruce_planks" };
const POTS = ["potted_cherry_sapling", "potted_pink_tulip", "potted_azalea_bush"];

export default function spawn(map) {
  map.need(...Object.values(WOOD), ...POTS);
  // ---- The floor ----
  BLOSSOM.forEach((row, j) => [...row].forEach((c, i) => { const x = X - 5 + i, z = Z - 5 + j; if (/_stained_glass$/.test(map.name(x, 52, z) ?? "")) map.set(x, 52, z, WOOD[c]); }));
  for (let x = X - 8; x <= X + 8; x += 1) for (let z = Z - 8; z <= Z + 8; z += 1) if (map.name(x, 52, z) === "polished_andesite") map.set(x, 52, z, "dark_oak_planks"); // a frame around it
  corners(map);
  // ---- The posts: lacquered wood on stone ----
  let wood = 0, pots = 0, flowers = 0;
  for (let x = -13; x <= 15; x += 1) for (let z = -8; z <= 16; z += 1) for (let y = 49; y <= 61; y += 1) {
    const name = map.name(x, y, z), near = Math.abs(x - X) <= 9 && Math.abs(z - Z) <= 11;
    if (name === "red_terracotta" && near) { map.set(x, y, z, "stripped_mangrove_log[axis=y]"); wood += 1; }
    else if (name === "jungle_planks" && y === 53 && near) map.set(x, y, z, "polished_deepslate");
    // The pots on the middle posts of the bridges go: from the pavilion they stood in a row before every view out of it.
    else if (name === "flower_pot" && y > 52 && (Math.abs(x - X) > 6 || Math.abs(z - Z) > 6)) map.set(x, y, z, null);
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

// Between the ways, two blocks deep each.
function corners(map) {
  const put = (x, z, state, y = 53) => map.set(x, y, z, state);
  // North-west: a fire in the floor. The kettle hangs from the roof on its hook, as over every old hearth.
  map.set(-2, 52, 1, "campfire[facing=south,lit=true]"); map.set(-2, 51, 1, "polished_deepslate");
  let top = 54; while (top < 64 && !map.name(-2, top, 1)) top += 1;
  for (let y = 55; y < top; y += 1) map.set(-2, y, 1, "iron_chain[axis=y]");
  put(-2, 1, "wa_kettle[facing=south]", 54);
  put(-3, 1, "cushion_wa_indigo[facing=east]"); put(-2, 2, "cushion_wa_red[facing=north]"); put(-1, 1, "cushion_wa_indigo[facing=west]");
  // North-east: the heated table with its blanket, mandarins on it.
  for (const [x, z, f] of [[4, 2, "south"], [3, 2, "west"], [3, 1, "north"], [4, 1, "east"]]) put(x, z, `kotatsu_wa_red[facing=${f}]`);
  put(3, 1, "cup_wa_mikan_low[facing=west]", 54); put(4, 2, "cup_wa_tea_low[facing=south]", 54); put(5, 2, "cushion_wa_red[facing=west]"); put(5, 1, "cushion_wa_indigo[facing=west]");
  // South-west: tea for two.
  put(-2, 7, "wa_table[facing=south]"); put(-2, 7, "cup_wa_set_low[facing=north]", 54); put(-3, 7, "cushion_wa_red[facing=east]"); put(-1, 7, "cushion_wa_red[facing=west]");
  // South-east: luck, a small tree, something to read.
  put(4, 7, "wa_tansu[facing=north]"); put(4, 7, "wa_neko[facing=north]", 54); put(5, 6, "wa_bonsai[facing=west]"); put(3, 7, "wa_sack[facing=north]"); put(4, 6, "cushion_wa_indigo[facing=south]");
}
