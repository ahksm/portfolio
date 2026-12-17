// Corners that one can fall into but not climb out of, found by a robot that walks everywhere: they are filled in.
export default function corners(map) {
  const leaves = "jungle_leaves[persistent=true]";
  const fill = (a, b, state) => map.fill(a, b, (x, y, z) => { const n = map.name(x, y, z); return !n || /grass$|bluet|dandelion|poppy|daisy|fern/.test(n) ? state : undefined; });
  fill([-31, 48, 15], [-26, 55, 16], "andesite"); // behind the western hall
  fill([-22, 50, 0], [-20, 54, 0], "andesite"); fill([-22, 50, 8], [-20, 54, 8], "andesite"); fill([-23, 51, 13], [-20, 54, 13], "andesite"); // beside its porch
  fill([-18, 50, -12], [-17, 54, -9], leaves);
  fill([-11, 51, -22], [-7, 53, -21], leaves); fill([-6, 51, -22], [-4, 53, -21], leaves); // beside the porch of the club
  map.fill([18, 51, 10], [23, 57, 17], (x, y, z) => (/dark_oak_fence|glowstone|trapdoor/.test(map.name(x, y, z) ?? "") ? null : undefined)); // a lamp that barred the way out of a flower bed
  fill([38, 51, 18], [38, 52, 19], "stone"); fill([34, 53, 12], [35, 54, 12], "sandstone"); fill([17, 50, 8], [18, 50, 8], "polished_andesite");
  fill([-34, 63, -31], [-34, 65, -31], leaves); fill([-28, 62, 20], [-28, 64, 20], leaves);
  fill([3, 49, 27], [13, 52, 27], "spruce_planks"); // a trench along the café
  fill([11, 49, 24], [13, 50, 25], "cobblestone"); fill([37, 52, 29], [37, 54, 29], "stone"); fill([38, 52, 30], [38, 54, 30], "stone");
  // Holes between the plants, right through the crust into the mine.
  const holes = { polished_andesite: [[-6, 49, -5], [-5, 49, -5], [-4, 49, -6], [-3, 49, -6], [-2, 49, -6], [4, 49, -6], [5, 49, -6], [6, 49, -6], [7, 49, -5], [8, 49, -5], [7, 49, 12]], stone: [[35, 47, 3], [35, 48, 3], [35, 46, 3]], grass_block: [[13, 48, -18], [15, 48, -19], [19, 50, 22], [24, 50, 25], [24, 50, 26], [29, 49, -3], [30, 45, -32], [31, 45, -34], [37, 48, 17], [41, 48, 17]] };
  for (const [state, list] of Object.entries(holes)) for (const [x, y, z] of list) { map.set(x, y, z, state); if (!map.name(x, y - 1, z)) map.set(x, y - 1, z, "stone"); }
  for (const [x, y, z] of [[-4, 51, -2], [-21, 67, -35], [-34, 63, -31], [7, 51, -1], [-5, 51, 9], [23, 57, -28], [38, 56, -12], [20, 59, -31], [6, 51, 10], [-28, 62, 20], [18, 63, -44], [11, 57, -22], [-23, 63, 26], [36, 62, -6], [1, 55, 42], [11, 55, 38], [-23, 63, 28], [14, 54, 37]]) {
    const under = map.name(x, y - 1, z) ?? "spruce_leaves";
    fill([x, y, z], [x, y, z], /leaves/.test(under) ? `${under}[persistent=true]` : /slab|stairs|carpet/.test(under) ? "stone" : under);
  }
}
