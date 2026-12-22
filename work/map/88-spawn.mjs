// The pavilion one starts in. Its frame stays as it was built; the posts are red wood instead of plain clay. The floor is
// parquet with a cherry blossom laid in it. It is the first thing a newcomer sees, so it is kept calm: two of the corners
// between the gates are furnished (a heated table, tea for two), the other two stay open floor, no pots on the rails and no
// flowers in the hedges. The ways to the gates stay three blocks wide.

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

export default function spawn(map) {
  map.need(...Object.values(WOOD));
  // ---- The floor ----
  BLOSSOM.forEach((row, j) => [...row].forEach((c, i) => { const x = X - 5 + i, z = Z - 5 + j; if (/_stained_glass$/.test(map.name(x, 52, z) ?? "")) map.set(x, 52, z, WOOD[c]); }));
  for (let x = X - 8; x <= X + 8; x += 1) for (let z = Z - 8; z <= Z + 8; z += 1) if (map.name(x, 52, z) === "polished_andesite") map.set(x, 52, z, "dark_oak_planks"); // a frame around it
  corners(map);
  // ---- The posts: lacquered wood on stone ----
  let wood = 0, pots = 0;
  for (let x = -13; x <= 15; x += 1) for (let z = -8; z <= 16; z += 1) for (let y = 49; y <= 61; y += 1) {
    const name = map.name(x, y, z), near = Math.abs(x - X) <= 9 && Math.abs(z - Z) <= 11;
    if (name === "red_terracotta" && near) { map.set(x, y, z, "stripped_mangrove_log[axis=y]"); wood += 1; }
    else if (name === "jungle_planks" && y === 53 && near) map.set(x, y, z, "polished_deepslate");
    // No pots on the rails and the posts of the bridges: they stood in a row before every view out of the pavilion. The end
    // posts of the bridges, a block lower, keep one: 89-ways.mjs puts a lantern there instead, where the street begins.
    else if (name === "flower_pot" && y === 52) map.set(x, y, z, "potted_azalea_bush");
    else if (name === "flower_pot") { map.set(x, y, z, null); pots += 1; }
  }
  // ---- Lanterns in the corners, high enough to walk under; a floor lamp by the two corners where one sits ----
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const x = X + a * 3, z = Z + b * 4;
    for (let y = 61; y > 57; y -= 1) map.set(x, y, z, "iron_chain[axis=y]");
    map.set(x, 57, z, "wa_chochin_red");
    if (a !== b) map.set(x, 53, z, "wa_andon");
  }
  // ---- A straw rope over both gates ----
  for (const z of [Z - 5, Z + 5]) for (let x = X - 3; x <= X + 3; x += 1) if (!map.name(x, 59, z)) map.set(x, 59, z, "string_rope");
  console.log(`  the spawn: ${wood} posts, ${pots} pots taken off`);
}

// Between the ways, two blocks deep each; the north-west and the south-east corner stay empty.
function corners(map) {
  const put = (x, z, state, y = 53) => map.set(x, y, z, state);
  // North-east: the heated table with its blanket, mandarins on it.
  for (const [x, z, f] of [[4, 2, "south"], [3, 2, "west"], [3, 1, "north"], [4, 1, "east"]]) put(x, z, `kotatsu_wa_red[facing=${f}]`);
  put(3, 1, "cup_wa_mikan_low[facing=west]", 54); put(4, 2, "cup_wa_tea_low[facing=south]", 54); put(5, 2, "cushion_wa_red[facing=west]"); put(5, 1, "cushion_wa_indigo[facing=west]");
  // South-west: tea for two.
  put(-2, 7, "wa_table[facing=south]"); put(-2, 7, "cup_wa_set_low[facing=north]", 54); put(-3, 7, "cushion_wa_red[facing=east]"); put(-1, 7, "cushion_wa_red[facing=west]");
}
