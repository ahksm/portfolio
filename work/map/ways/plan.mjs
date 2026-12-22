// Where the ways of the island run: only the plan, no stone. The stone and what stands beside a way are the style's
// (1.mjs, 2.mjs, ...), and ../89-ways.mjs brings the two together. To change a way, change its line here, and nothing else.
//
// Three kinds of way: "main", the one street from the clock to the club; "lane", every street and side lane past the houses;
// "garden", the walks round the tree, behind the ice, through the wood, over the hill. A style may give each its own width.
export const WIDE = { main: 5, lane: 3, garden: 2 };

// line: the middle of the way from point to point, along x or z. A way of an even width has one block more in the south or the
// east; lean: [-1, 1] turns that round for x (or for z). wide: its own width, whatever the style wants: there is no more room.
// y: the block one walks on, 49 where nothing else is said. boxes: [x0, x1, z0, z1, y], both ends belong to it: squares, landings
// and the ends of ways at a door. steps: [x0, x1, z0, z1, y, the side it climbs to]. but: what of it belongs to a bridge, a wall
// or a tree. narrow: one block is enough there.
export const PLAN = [
  // From the landing under the clock to the forecourt of the club, where the way goes on through the red gate.
  { name: "main street", kind: "main", line: [[1, -13], [1, -29]] },
  { name: "forecourt of the club", kind: "main", boxes: [[-3, 3, -32, -30], [-3, -1, -33, -33]] },
  { name: "north landing", kind: "main", boxes: [[-2, 4, -12, -11], [-3, -2, -10, -9], [4, 5, -10, -9], [-1, 3, -10, -10]] },
  // One straight line from Montix past the landing to the stair of Genesis.
  { name: "north street, west", kind: "lane", line: [[-2, -7], [-12, -7]] },
  { name: "north street, east", kind: "lane", line: [[4, -7], [21, -7]] },
  { name: "Montix", kind: "lane", line: [[-12, -8], [-12, -12]] },
  { name: "door of Montix", kind: "lane", boxes: [[-15, -14, -13, -12]] },
  // Down past Sorevis and the west bridge to Kartext and the steps of the parkour.
  { name: "west street", kind: "lane", line: [[-12, -7], [-12, 0], [-14, 0], [-14, 12]] },
  { name: "door of Sorevis", kind: "lane", boxes: [[-20, -16, 3, 5]] },
  { name: "yard of Kartext", kind: "lane", boxes: [[-15, -11, 13, 16]] },
  // Round the south of the pavilion: past the lift and the gate of the dropper to the south stairs, and on to the east street.
  { name: "south street, west", kind: "lane", line: [[-12, 11], [-4, 11]] },
  { name: "by the dropper", kind: "lane", wide: 2, line: [[-3, 11], [-3, 17]] },
  { name: "gate of the dropper", kind: "lane", narrow: true, boxes: [[-4, -4, 17, 17]] }, // the steps down are one block wide themselves
  { name: "south landing", kind: "lane", boxes: [[-3, 2, 18, 20], [3, 6, 18, 19], [-4, -4, 19, 19], [0, 2, 21, 21]] },
  { name: "by the mine exit", kind: "lane", line: [[5, 14], [5, 17]] },
  { name: "south street, east", kind: "lane", line: [[5, 12], [13, 12]] },
  // Past IronLab, the east bridge (its last step takes one of the three blocks) and Ayalito to the gate of the wood.
  { name: "east street", kind: "lane", line: [[15, -5], [15, 10]], but: [[14, 14, 2, 6]] },
  { name: "door of IronLab", kind: "lane", boxes: [[17, 17, 0, 1]] },
  { name: "before the gate of the wood", kind: "lane", boxes: [[14, 18, 12, 13], [14, 17, 11, 11]] },
  { name: "stair of Genesis", kind: "lane", steps: [[22, 22, -8, -6, 50, "east"], [24, 24, -8, -6, 51, "east"], [26, 26, -8, -6, 52, "east"], [28, 28, -8, -6, 53, "east"], [31, 31, -8, -6, 54, "east"], [32, 32, -8, -6, 55, "east"]],
    boxes: [[23, 23, -8, -6, 50], [25, 25, -8, -6, 51], [27, 27, -8, -6, 52], [29, 30, -8, -6, 53], [33, 35, -8, -6, 55]] },
  { name: "door of Genesis", kind: "lane", y: 55, boxes: [[34, 36, -10, -9], [36, 37, -12, -10]] },
  // North to the gate of the mine, and behind the ice back to the main street.
  { name: "mine street", kind: "lane", line: [[18, -9], [18, -20]] },
  { name: "gate of the mine", kind: "lane", boxes: [[20, 20, -15, -14]] },
  { name: "behind the ice", kind: "garden", line: [[4, -20], [16, -20]] },
  // The round of the New Year tree: two blocks to walk round its bed, open to the street and to the way behind the ice.
  { name: "round of the tree", kind: "garden", boxes: [[10, 14, -31, -23], [8, 16, -29, -25], [9, 15, -30, -24]], but: [[10, 14, -28, -26], [11, 13, -29, -25]] },
  { name: "to the tree", kind: "lane", line: [[4, -27], [7, -27]] },
  { name: "from the ice to the tree", kind: "lane", line: [[12, -22], [12, -21]] },
  // Through the gate of the range, up the steps and along the club to the range.
  { name: "range", kind: "lane", line: [[9, -30], [9, -39]], steps: [[8, 10, -40, -40, 50, "north"], [8, 10, -41, -41, 51, "north"]] },
  { name: "walk behind the club", kind: "lane", y: 51, line: [[9, -42], [9, -51]] },
  // Down to the plot where the AI builds, past the snow house. A spruce leans over its beginning.
  { name: "to the builder", kind: "lane", y: 48, line: [[12, -35], [25, -35]], but: [[11, 13, -36, -36]], steps: [[11, 11, -35, -34, 49, "west"]] },
  { name: "before the plot", kind: "lane", y: 48, boxes: [[24, 25, -36, -36], [24, 28, -38, -36]] },
  { name: "door of the snow house", kind: "lane", y: 48, boxes: [[15, 17, -37, -36]] },
  // From the edge of the main street, along the wall of the cinema; the last blocks run between it and the club.
  { name: "cinema", kind: "lane", lean: [-1, 1], line: [[-2, -28], [-13, -28], [-13, -42]], but: [[-12, -12, -44, -40]] },
  { name: "door of the cinema", kind: "lane", wide: 2, line: [[-15, -34], [-19, -34]] },
  { name: "door of the booth", kind: "lane", boxes: [[-14, -13, -26, -26], [-13, -13, -25, -25]] },
  // Up through the wood past the music room, down to the hot spring.
  { name: "gate of the wood", kind: "garden", y: 50, boxes: [[16, 18, 15, 15]], steps: [[16, 18, 14, 14, 50, "south"], [16, 18, 16, 16, 51, "south"]] },
  { name: "steps to the cats and the tower", kind: "lane", steps: [[0, 2, 22, 22, 50, "south"], [0, 2, 23, 23, 51, "south"], [0, 2, 24, 24, 52, "south"]] },
  { name: "wood", kind: "garden", y: 51, line: [[17, 17], [17, 25]] },
  { name: "up the hill", kind: "garden", y: 51, boxes: [[17, 20, 26, 27], [19, 20, 30, 31, 53], [22, 24, 30, 31, 54], [26, 30, 30, 31, 55], [28, 30, 29, 29, 55]],
    steps: [[19, 20, 28, 28, 52, "south"], [19, 20, 29, 29, 53, "south"], [21, 21, 30, 31, 54, "east"], [25, 25, 30, 31, 55, "east"]] },
  // At the foot of the hill the way turns north, past the bench under the umbrella to the water.
  { name: "down to the hot spring", kind: "garden", boxes: [[32, 35, 29, 30, 54], [38, 38, 28, 30, 52], [42, 42, 28, 29, 49], [42, 44, 26, 27, 49], [45, 45, 26, 26, 49]],
    steps: [[31, 31, 29, 30, 55, "west"], [36, 36, 29, 30, 54, "west"], [37, 37, 29, 30, 53, "west"], [39, 39, 28, 29, 52, "west"], [40, 40, 28, 29, 51, "west"], [41, 41, 28, 29, 50, "west"]] }
];

// Floors of houses, bridges and gates that a way runs onto: nothing is laid or put down there. [x0, x1, z0, z1]
export const OPEN = [[-2, 4, 23, 27], [19, 32, 32, 33], [18, 22, -1, 2], [-23, -21, 3, 5], [-18, -16, -16, -12], [-15, -14, -14, -14], [-16, -10, 17, 17], [-12, -12, -26, -24], [21, 21, -16, -14], [36, 40, -8, -5], [38, 43, -18, -9], [27, 48, -39, -39], [15, 17, -38, -38], [7, 11, -52, -52], [-15, -15, -42, -41], [41, 46, 25, 25], [45, 46, 26, 27], [43, 43, 29, 30], [-6, -4, 18, 20], [-5, -5, 14, 17], [-19, -16, -35, -35]];
// Rooms at the height of a way, the wheat field, the shore of the hot spring and the lectern before the plot: no snow is laid there.
export const INSIDE = [[24, 36, -42, -40], [16, 19, -33, -30], [41, 47, 16, 25], [-30, -17, 1, 8], [-30, -16, -29, -13], [-30, -15, -44, -35], [21, 32, -17, -12], [18, 32, -2, 3], [-13, -9, -27, -23], [-5, 7, -5, 13], [9, 15, 16, 26], [11, 17, 15, 15], [13, 19, -44, -38]];
// Here the square ends a block above the way to the builder: its edge is a low wall, the front of the wheat field too.
export const TERRACE = [[11, 19, -33, -33]];

// Where a light stands: "tall" ones in pairs on the main street, "low" ones on the other ways, a light at least every eight
// blocks (work/check-paving.mjs). Never before a stall, in a mouth or between a visitor and what he should see. What a light
// looks like is the style's. The fires, the lamps of the houses and the lights of the tree do the rest.
export const LAMPS = [
  ...[[-3, 50, -15], [5, 50, -15], [-3, 50, -23], [5, 50, -23]].map((at) => ({ at, tall: true })),
  ...[[-6, 50, -10], [-6, 50, -4], [8, 50, -4], [7, 50, -10], [-9, 50, -3], [12, 50, -3], [12, 50, 9], [8, 50, 15], [15, 50, -13], [9, 50, -22], [14, 50, -17], [6, 50, -35], [-7, 50, -25], [-11, 50, -30], [-11, 50, -36], [20, 49, -31], [21, 49, -37],
    [26, 54, -4], [28, 54, -4]].map((at) => ({ at, tall: false })) // the last two on the ledge beside the stair of Genesis
];

// ---- What the ways found when they came ----
// What stood in the way of a way: the old steps to the wood (its street goes on at one height to the gate), the ragged foot of
// the steps to the parkour, a hedge over the stair of Genesis, a piece of a wall on the hill that held nothing any more.
// [x0, x1, y0, y1, z0, z1, which blocks: all where nothing is said]
export const AWAY = [[18, 18, 50, 50, -1, -1], [-15, -15, 50, 51, -31, -31], [14, 17, 50, 51, 11, 13], [18, 18, 50, 52, 11, 13], [-15, -13, 50, 50, 15, 16], [-15, -15, 50, 50, 17, 17], [22, 36, 51, 57, -9, -9, /leaves/], [22, 36, 51, 57, -5, -5, /leaves/], [26, 27, 56, 57, 29, 29]];
// The old mixed floors that a way touches are calm, one stone and no patches: the porch of IronLab, the floor under the noren of
// Sorevis and its two flower beds, the porch of the dropper, the foot of the shop of Kartext, the terrace of Genesis, the floor
// of the range, the gate of the mine with the feet of its two posts, the threshold of the dirt hut, the edge of the hot spring
// from the way to the tub. All of them are swept. And the earth that showed in the snow beside the snow house and under the
// bridges. PORCH is the stone of the style. [x0, x1, z0, z1, state, y, which blocks]
export const PORCH = "porch";
export const FLOORS = [
  ...[48, 49, 50].map((y) => [18, 20, -41, -37, "snow_block", y, /grass_block|dirt/]), [-5, 7, -5, 13, "snow_block", 49, /grass_block/],
  [18, 22, 0, 2, PORCH, 49], [18, 18, -1, -1, PORCH, 49], [21, 24, -17, -12, PORCH, 49], [21, 21, -17, -17, PORCH, 50], [21, 21, -13, -13, PORCH, 50], [19, 19, 19, 19, "oak_planks", 51],
  [42, 42, 17, 25, PORCH, 49], [43, 43, 24, 25, PORCH, 49], [44, 45, 25, 25, PORCH, 49], [45, 46, 26, 27, PORCH, 49], [43, 43, 29, 29, PORCH, 49],
  [-15, -9, 17, 17, PORCH, 49, /grass_block|andesite|cobblestone|stone$|prismarine|diorite/], [-23, -21, 2, 6, PORCH, 49, /diorite/], [-18, -17, 0, 1, PORCH, 49], [-18, -17, 7, 8, PORCH, 49],
  [-6, -4, 18, 20, PORCH, 49, /diorite/], [36, 43, -18, -9, "stone_bricks", 55, /cracked|mossy|gravel|tuff/], [-1, 10, -55, -52, "cyan_terracotta", 51, /cracked|andesite|clay/]
];
// Where the edge of the island was ragged beside a way: a bay of sky at the square before the plot, and nothing at all at the
// foot of the steps to the hot spring. Three blocks of ground, the top one as said.
export const FILLED = [[21, 22, -39, -38, "snow_block"], [41, 42, 30, 30, "stone"]];
// The pit where the steps to the dropper go down: a low rail on a stone rim round three sides, lanterns on two posts of it. It
// is open in the south, where the steps begin.
export const PIT = { rail: [[-6, -6, 13, 17], [-5, -4, 13, 13], [-4, -4, 14, 16]], lamps: [[-6, 13], [-4, 16]], steps: [[-5, 46, 14], [-5, 47, 15], [-5, 48, 16], [-5, 49, 17]] };

const RANK = { main: 0, lane: 1, garden: 2 };
export const within = (list, x, z) => list.some(([x0, x1, z0, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1);

/** The plan as blocks: "x,z" -> { x, z, y, kind, way (name), step (the side it climbs to) or null, box (part of a landing or a square) }. */
export function cells(widths = {}) {
  const out = new Map(), wides = { ...WIDE, ...widths };
  for (const { name, kind, wide = wides[kind], lean = [1, 1], line = [], y = 49, boxes = [], steps = [], but = [] } of PLAN) {
    const put = (x, z, h, step, box) => {
      if (within(but, x, z)) return;
      const k = `${x},${z}`, there = out.get(k);
      if (there && there.y !== h) throw new Error(`two heights of the ways "${there.way}" and "${name}" at ${k}`);
      if (!there) out.set(k, { x, z, y: h, kind, way: name, step, box });
      else if (RANK[kind] < RANK[there.kind]) { there.kind = kind; there.way = name; } // the greater street goes through
    };
    const least = Math.floor((wide - 1) / 2), most = Math.floor(wide / 2), across = (along) => (lean[along === "z" ? 0 : 1] > 0 ? [-least, most] : [-most, least]);
    line.forEach(([x, z], i) => {
      if (!i) return;
      const [p, q] = line[i - 1], along = x === p ? "z" : "x", [low, high] = across(along);
      if (x !== p && z !== q) throw new Error(`the way "${name}" runs across from ${p}, ${q} to ${x}, ${z}`);
      for (let t = Math.min(p + q, x + z); t <= Math.max(p + q, x + z); t += 1) for (let a = low; a <= high; a += 1) { const [u, v] = along === "z" ? [x + a, t - x] : [t - z, z + a]; put(u, v, y, null, false); }
      if (i + 1 < line.length) { const [l, h] = across("z"), [m, n] = across("x"); for (let a = l; a <= h; a += 1) for (let b = m; b <= n; b += 1) put(x + a, z + b, y, null, false); } // the corner
    });
    for (const [x0, x1, z0, z1, h = y] of boxes) for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) put(x, z, h, null, true);
    for (const [x0, x1, z0, z1, h, up] of steps) for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) put(x, z, h, up, false);
  }
  return out;
}
