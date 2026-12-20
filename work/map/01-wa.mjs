// Furniture and cloths of a Japanese house that the game has no block for: mats, paper walls, lanterns, low tables,
// cushions, hanging cloths, and what stands in the barber's, the painter's and the theatre (20-*.mjs).
// All textures are the game's. A model faces south (towards +z); [facing=...] turns it, SE turns it by half a corner.
// Names decide how a thing behaves (src/world.js): cup_, cushion_, cloth_banner_, string_ and ..._carpet are walked through,
// chochin_ and andon shine.
const SIDES = ["down", "up", "north", "south", "west", "east"];
const box = (from, to, texture) => ({ from, to, faces: Object.fromEntries(SIDES.map((side) => [side, { texture: `#${texture}` }])) });
// One side of a thing only, for paper and paint that lie flat on something.
const flat = (side, from, to, texture) => ({ from, to, faces: { [side]: { texture: `#${texture}` } } });
const turned = (element, axis, angle, origin = [8, 8, 8]) => ({ ...element, rotation: { origin, axis, angle } });
const SE = (elements) => elements.map((e) => turned(e, "y", 45));

const T = { // what the letters of the models stand for
  dark: "dark_oak_planks", black: "stripped_dark_oak_log", spruce: "stripped_spruce_log", boards: "spruce_planks", birch: "stripped_birch_log", oak: "stripped_oak_log",
  bamboo: "bamboo_planks", straw: "stripped_bamboo_block", hay: "hay_block_top", paper: "bone_block_side", white: "white_wool", linen: "quartz_block_bottom", ink: "black_wool", iron: "polished_blackstone", steel: "iron_block",
  indigo: "blue_wool", navy: "blue_terracotta", red: "red_wool", rust: "red_terracotta", earth: "terracotta", amber: "orange_terracotta", ochre: "yellow_terracotta", moss: "green_terracotta", leaf: "moss_block", plum: "purple_terracotta", teal: "cyan_wool",
  sky: "light_blue_terracotta", stone: "cyan_terracotta", grey: "light_gray_concrete_powder", pink: "pink_wool", rose: "pink_terracotta", clay: "packed_mud", brown: "brown_wool", water: "light_blue_wool", gold: "yellow_wool", lime: "lime_terracotta", orange: "orange_wool", bark: "spruce_log", copper: "cut_copper"
};

export default function wa(map) {
  const define = (name, elements) => {
    const used = new Set(elements.flatMap((e) => Object.values(e.faces).map((f) => f.texture.slice(1))));
    for (const key of used) if (!T[key]) throw new Error(`no texture "${key}" for ${name}`);
    map.define(name, { textures: Object.fromEntries([...used].map((key) => [key, `block/${T[key]}`])), elements });
  };
  // The same thing standing on a mat, because a place holds one block.
  const MAT = [box([0, 0, 0], [16, 1, 16], "birch")];
  const both = (name, elements) => { define(name, elements); define(`${name}_mat`, [...MAT, ...elements.map((e) => ({ ...e, from: e.from.map((v, i) => (i === 1 ? v + 1 : v)), to: e.to.map((v, i) => (i === 1 ? v + 1 : v)) }))]); };

  // ---- The room ----
  define("tatami_carpet", [...MAT, box([0, 0, 0], [1.2, 1.08, 16], "moss"), box([14.8, 0, 0], [16, 1.08, 16], "moss")]); // half a mat, its long side runs north to south
  const shoji = (z, foot) => [
    box([1, foot ? 8 : 0, z + 0.6], [15, 16, z + 1.4], "paper"), ...(foot ? [box([1, 1, z + 0.5], [15, 7, z + 1.5], "boards"), box([0, 7, z + 0.1], [16, 8.2, z + 1.9], "dark")] : [box([1, 7.4, z + 0.3], [15, 8.4, z + 1.7], "dark")]),
    box([0, 0, z], [1.4, 16, z + 2], "dark"), box([14.6, 0, z], [16, 16, z + 2], "dark"), box([1.4, 14.8, z], [14.6, 16, z + 2], "dark"), box([1.4, 0, z], [14.6, 1.2, z + 2], "dark"),
    box([7.5, foot ? 8 : 1.2, z + 0.3], [8.5, 14.8, z + 1.7], "dark")
  ];
  define("shoji_wall", shoji(0)); define("shoji_wall_foot", shoji(0, true));
  define("shoji_screen", shoji(7)); define("shoji_screen_foot", [...shoji(7, true), box([0, 0, 4], [1.4, 1, 12], "dark"), box([14.6, 0, 4], [16, 1, 12], "dark")]);
  // Sliding doors: closed, and pushed aside to the left or to the right, behind the wall next to them.
  const aside = (elements, by) => elements.map((e) => ({ ...e, from: [e.from[0] + by, e.from[1], e.from[2] - 2.2], to: [e.to[0] + by, e.to[1], e.to[2] - 2.2] }));
  for (const [half, foot] of [["", false], ["_foot", true]]) { define(`shoji_open_left${half}`, aside(shoji(7, foot), -13.5)); define(`shoji_open_right${half}`, aside(shoji(7, foot), 13.5)); }
  // The lattice over a wall of paper.
  define("ranma", [box([0, 0, 0], [16, 1.5, 2], "dark"), box([0, 14.5, 0], [16, 16, 2], "dark"), ...[0, 3.6, 7.2, 10.8, 14.4].map((x) => box([x, 1.5, 0.4], [x + 1.5, 14.5, 1.6], "spruce")), box([0, 7.4, 0.6], [16, 8.4, 1.8], "spruce")]);

  // The name of a house: a thin board in a frame, mounted on what is behind it. The game writes on it.
  const board = (l, r, t, b, x0 = 0, x1 = 16) => [
    box([x0, 0, 0], [x1, 16, 4], "black"), ...(l ? [box([x0, 0, 0], [x0 + 1.6, 16, 5.4], "oak")] : []), ...(r ? [box([x1 - 1.6, 0, 0], [x1, 16, 5.4], "oak")] : []),
    ...(t ? [box([x0, 14.6, 0], [x1, 16, 5.4], "oak")] : []), ...(b ? [box([x0, 0, 0], [x1, 1.4, 5.4], "oak")] : [])
  ];
  for (const [row, t, b] of [["top", 1, 0], ["low", 0, 1]]) for (const [col, l, r] of [["left", 1, 0], ["mid", 0, 0], ["right", 0, 1]]) {
    define(`kanban_${row}_${col}`, board(l, r, t, b));
    // Across a corner a block is 22.6 long. The little roof belongs to it, stairs cannot stand like that.
    const x0 = l ? -9 : -3.32, x1 = r ? 25 : 19.32;
    define(`kanban_se_${row}_${col}`, SE([...board(l, r, t, b, x0, x1).map((e) => ({ ...e, from: [e.from[0], e.from[1], e.from[2] + 8.2], to: [e.to[0], e.to[1], e.to[2] + 8.2] })),
      ...(t ? [box([x0 - (l ? 2 : 0), 16, 5], [x1 + (r ? 2 : 0), 17.5, 17], "dark"), box([x0 - (l ? 1 : 0), 17.5, 5], [x1 + (r ? 1 : 0), 19, 14], "dark"), box([x0, 19, 5], [x1, 20.5, 11], "dark")] : [])]));
  }

  // ---- Light ----
  const chochin = (paper, band) => [
    box([4, 1.5, 4], [12, 13, 12], paper), box([3, 3, 3], [13, 11.5, 13], paper), box([2.4, 5, 5], [13.6, 9.5, 11], paper), box([5, 5, 2.4], [11, 9.5, 13.6], paper),
    ...[4.2, 10].map((y) => box([2.8, y, 2.8], [13.2, y + 0.5, 13.2], band)), box([5, 0.6, 5], [11, 1.6, 11], "black"), box([5, 12.9, 5], [11, 14, 11], "black"), box([7.6, 14, 7.6], [8.4, 16, 8.4], "black")
  ];
  // The festival one is red above and below, its light comes out of the white paper between.
  const festival = [...chochin("paper", "ink"), ...[[1.6, 4.6], [10, 13.1]].flatMap(([a, b]) => [box([3.9, a, 3.9], [12.1, b, 12.1], "red"), box([2.9, Math.max(a, 2.9), 2.9], [13.1, Math.min(b, 11.6), 13.1], "red")])];
  define("chochin_white", chochin("paper", "red")); define("chochin_red", festival);
  // With a long cord, for high rooms.
  for (const [name, body] of [["white", chochin("paper", "red")], ["red", festival]]) define(`chochin_${name}_low`, [...body, box([7.7, 16, 7.7], [8.3, 32, 8.3], "black")]);
  const andon = [
    box([3, 0, 3], [13, 1.2, 13], "dark"), box([3.8, 1.2, 3.8], [12.2, 13, 12.2], "paper"), ...[[3, 3], [12, 3], [3, 12], [12, 12]].map(([x, z]) => box([x, 1.2, z], [x + 1, 14.5, z + 1], "dark")),
    ...[[[3, 6.6, 3.4], [13, 7.2, 12.6]], [[3.4, 6.6, 3], [12.6, 7.2, 13]]].map(([a, b]) => box(a, b, "dark")), box([2.6, 13, 2.6], [13.4, 14, 13.4], "dark"), box([5, 14, 7.5], [11, 16, 8.5], "dark")
  ];
  both("andon", andon);

  // ---- To sit and to eat ----
  for (const [name, wool, knot] of [["indigo", "indigo", "gold"], ["plum", "plum", "white"], ["ochre", "ochre", "rust"], ["rust", "rust", "gold"], ["moss", "moss", "white"], ["teal", "teal", "white"]]) {
    both(`cushion_${name}`, [box([1.5, 0, 1.5], [14.5, 2.6, 14.5], wool), box([2.3, 2.6, 2.3], [13.7, 3.4, 13.7], wool), box([7.4, 3.2, 7.4], [8.6, 3.7, 8.6], knot), ...[[1, 1], [14, 1], [1, 14], [14, 14]].map(([x, z]) => box([x, 0.6, z], [x + 1, 1.8, z + 1], knot))]);
  }
  // A low table, whole or in a row; what stands on it belongs to the model.
  const table = (l, r) => [box([0, 5.5, 1], [16, 7, 15], "black"), box([0, 4.5, 2], [16, 5.5, 14], "dark"), ...(l ? [box([1, 0, 2], [2.8, 4.5, 4], "dark"), box([1, 0, 12], [2.8, 4.5, 14], "dark")] : []), ...(r ? [box([13.2, 0, 2], [15, 4.5, 4], "dark"), box([13.2, 0, 12], [15, 4.5, 14], "dark")] : [])];
  const cup = (x, z, y = 7) => [box([x, y, z], [x + 2.4, y + 2.2, z + 2.4], "stone"), box([x + 0.4, y + 2.1, z + 0.4], [x + 2, y + 2.25, z + 2], "lime")];
  const kettle = (x, z, y = 7) => [box([x, y, z], [x + 6, y + 4, z + 6], "iron"), box([x + 1, y + 4, z + 1], [x + 5, y + 4.8, z + 5], "iron"), box([x + 2.5, y + 4.8, z + 2.5], [x + 3.5, y + 5.6, z + 3.5], "copper"), box([x - 1.8, y + 2.2, z + 2.4], [x, y + 3.4, z + 3.6], "iron"), box([x + 0.4, y + 4, z + 2.7], [x + 1, y + 7, z + 3.3], "iron"), box([x + 5, y + 4, z + 2.7], [x + 5.6, y + 7, z + 3.3], "iron"), box([x + 0.4, y + 7, z + 2.7], [x + 5.6, y + 7.6, z + 3.3], "iron")];
  both("chabudai_tea", [...table(1, 0), box([4, 7, 3], [14, 7.5, 13], "rust"), ...kettle(6.5, 5, 7.5)]);
  both("chabudai_cups", [...table(0, 1), ...cup(3, 3.5), ...cup(9.5, 9), box([2, 7, 9.5], [6.5, 7.6, 14], "stone"), box([2.8, 7.6, 10.2], [4.3, 8.8, 11.7], "pink"), box([4.2, 7.6, 11.8], [5.7, 8.8, 13.3], "leaf")]);

  // ---- Cloth and paper on walls ----
  // A short curtain over a door: two strips to a block, a pole, a white hem. mark: a sign sewn on, [x, y, width, height, colour] (on both sides).
  const noren = (cloth, hem, mark = [], long = -4) => [
    box([0, 14, 7.2], [16, 15.4, 8.8], "dark"), ...[[0.3, 7.5, 7.6], [8.5, 7.5, 7.9]].flatMap(([x, w, z]) => [box([x, long + 2, z], [x + w, 13, z + 0.5], cloth), box([x, long, z], [x + w, long + 2, z + 0.5], hem), box([x + 1, 13, z], [x + 2.4, 15.6, z + 0.6], cloth), box([x + w - 2.4, 13, z], [x + w - 1, 15.6, z + 0.6], cloth)]),
    ...mark.map(([x, y, w, h, colour]) => box([x, y, 7.45], [x + w, y + h, 8.55], colour))
  ];
  const COMB = [[4, 6, 8, 1.6, "white"], ...[4, 5.7, 7.4, 9.1, 10.8].map((x) => [x, 1.5, 1, 4.6, "white"])];
  const BRUSH = [[7.2, 4.5, 1.8, 6.5, "white"], [6.4, 3.4, 3.4, 1.3, "white"], [6.8, 0.4, 2.6, 3, "red"], [7.4, -1, 1.4, 1.4, "red"]];
  const FOX = [[4, 2, 8, 5, "white"], [4, 7, 2, 2.4, "white"], [10, 7, 2, 2.4, "white"], [6.4, 0.4, 3.2, 1.6, "white"], [5.2, 4.2, 1.8, 0.8, "red"], [9, 4.2, 1.8, 0.8, "red"], [7.5, 5.4, 1, 1.6, "red"]];
  for (const [name, cloth, hem, mark] of [["indigo", "indigo", "white", COMB], ["plum", "plum", "white", BRUSH], ["rust", "red", "white", FOX], ["cream", "white", "red", FOX.map(([x, y, w, h, c]) => [x, y, w, h, c === "white" ? "red" : "white"])]]) { define(`cloth_banner_noren_${name}`, noren(cloth, hem)); define(`cloth_banner_noren_${name}_mark`, noren(cloth, hem, mark)); }
  // The same across a corner, three blocks of it below a board; the middle one carries the brush.
  for (const [name, sign] of [["", []], ["_mark", BRUSH]]) define(`cloth_banner_noren_se_plum${name}`, SE([box([-3.4, 14, 12.6], [19.4, 15.4, 14], "dark"), ...[[-3, 13], [8.3, 13.3]].flatMap(([x, z]) => [box([x, -2, z], [x + 10.7, 14, z + 0.5], "plum"), box([x, -4, z], [x + 10.7, -2, z + 0.5], "white")]), ...sign.map(([x, y, w, h, colour]) => box([x, y + 0.5, 12.9], [x + w, y + 0.5 + h, 13.95], colour))]));
  // Scrolls with a picture in ink, as tall as two blocks, on the wall behind them: a mountain and the sun, a branch with blossoms.
  const scroll = (cloth, picture) => [box([2, 13.4, 0.2], [14, 14.6, 1.4], "black"), box([3, -13, 0.3], [13, 13.4, 0.7], cloth), box([4, -9, 0.4], [12, 9, 0.85], "paper"), box([2, -14.2, 0.2], [14, -13, 1.6], "black"), box([7.7, 14.6, 0.4], [8.3, 16, 0.8], "red"), ...picture.map(([x, y, w, h, colour]) => flat("south", [x, y, 0.4], [x + w, y + h, 0.92], colour))];
  define("cloth_banner_scroll_mountain", scroll("navy", [[4, -9, 8, 2, "grey"], [4.6, -7, 7, 1.6, "grey"], [5.4, -5.4, 5, 1.6, "stone"], [6.2, -3.8, 3.4, 1.5, "stone"], [7, -2.3, 1.8, 1.2, "white"], [8.4, 2.6, 2.4, 2.4, "red"], [5, 6, 1, 1.6, "ink"]]));
  define("cloth_banner_scroll_branch", scroll("plum", [[4, -6, 1, 8, "bark"], [5, 0, 1, 4, "bark"], [6, 3, 1, 3, "bark"], [7, 5, 2.4, 1, "bark"], [5, -3.5, 3, 1, "bark"], [8, -2.8, 2, 1, "bark"], [6.6, 6, 1.4, 1.4, "pink"], [9, 4.4, 1.6, 1.6, "pink"], [4.6, 3.6, 1.3, 1.3, "rose"], [9.8, -2.2, 1.4, 1.4, "pink"], [7, -4.6, 1.2, 1.2, "rose"], [10, -7.6, 1.2, 1.2, "red"]]));

  // ---- Pots and small things on shelves ----
  both("bonsai", [
    box([2, 1, 4.5], [14, 4, 11.5], "stone"), box([3, 0, 5.5], [5, 1, 10.5], "stone"), box([11, 0, 5.5], [13, 1, 10.5], "stone"), box([2.6, 3.8, 5.1], [13.4, 4.3, 10.9], "leaf"), box([6.4, 4, 7], [8.6, 7, 9], "bark"), box([7.8, 6, 7.1], [9.6, 9.4, 8.9], "bark"), box([6.2, 8.6, 7.2], [8.6, 10.2, 8.8], "bark"),
    box([1.4, 9.6, 5], [8, 11.6, 11], "leaf"), box([2.6, 11.6, 6], [7, 12.8, 10], "leaf"), box([8.4, 8.4, 5.6], [14.6, 10.2, 10.6], "leaf"), box([9.6, 10.2, 6.4], [13.4, 11.4, 9.8], "leaf"), box([5.4, 13, 6], [11, 14.8, 10], "leaf"), box([6.6, 14.8, 6.8], [9.8, 15.8, 9.2], "leaf"), box([8, 9, 7.4], [9, 13, 8.6], "bark")
  ]);
  define("cup_vase", [box([6, 0, 6], [10, 1, 10], "stone"), box([5, 1, 5], [11, 5, 11], "navy"), box([6.4, 5, 6.4], [9.6, 7.4, 9.6], "navy"), box([6, 7.4, 6], [10, 8, 10], "navy"), turned(box([7.6, 7, 7.6], [8.3, 18, 8.3], "bark"), "z", 22.5, [8, 7, 8]), turned(box([7.6, 7, 7.6], [8.2, 14, 8.2], "bark"), "z", -22.5, [8, 7, 8]), box([4.2, 15, 7], [6, 16.8, 8.8], "pink"), box([3.2, 17.6, 7.4], [4.6, 19, 8.8], "rose"), box([5.8, 12, 7.8], [7.2, 13.4, 9.2], "pink"), box([10, 12.6, 7], [11.6, 14.2, 8.6], "pink")]);
  define("cup_tea", [box([1.5, 0, 2.5], [14.5, 0.7, 13.5], "rust"), ...kettle(2.8, 4.6, 0.7), ...cup(10.6, 4.4, 0.7), ...cup(10.2, 9, 0.7)]);

  // ---- The barber's ----
  // A mirror in three parts on the shelf of the house; its glass is level with the front of the block behind the shelf.
  const glints = [[3.4, 9], [5.4, 5]].map(([x, h]) => turned(flat("south", [x, 9 - h / 2, 14], [x + 1, 11 + h / 2, 14.62], "white"), "z", -45, [x, 10, 14]));
  const mirror = (l, r, shine = true) => [
    box([l ? 2 : 0, 2, 13.4], [r ? 14 : 16, 21.5, 14.6], "grey"), box([0, 0, 13], [16, 2, 16], "black"), box([0, 21.5, 13], [16, 23.6, 16], "black"),
    box([0, 2, 13], [l ? 2 : 0.8, 21.5, l ? 16 : 15.4], "black"), box([r ? 14 : 15.2, 2, 13], [16, 21.5, r ? 16 : 15.4], "black"), ...(shine ? glints : [])
  ];
  define("mirror_left", mirror(1, 0)); define("mirror_mid", mirror(0, 0, false)); define("mirror_right", mirror(0, 1)); define("mirror_one", mirror(1, 1));
  define("barber_chair", [
    box([3, 0, 3], [13, 1.4, 13], "black"), box([6, 1.4, 6], [10, 5, 10], "steel"), box([2, 5, 2], [14, 7, 14.5], "dark"), box([2.8, 7, 3], [13.2, 9.4, 14.2], "rust"), box([2.6, 7, 0.6], [13.4, 21, 2], "dark"), box([3.4, 9, 2], [12.6, 20, 3.6], "rust"),
    box([5.4, 21, 0.8], [6.4, 23, 1.8], "steel"), box([9.6, 21, 0.8], [10.6, 23, 1.8], "steel"), box([4.4, 23, 0.4], [11.6, 26.4, 3], "rust"),
    ...[1, 13].flatMap((x) => [box([x, 7, 11], [x + 2, 12.6, 12.6], "dark"), box([x, 7, 1.6], [x + 2, 12.6, 3.2], "dark"), box([x - 0.2, 12.6, 1.4], [x + 2.2, 14, 13.4], "oak")]), box([3.4, 2.4, 14.5], [12.6, 3.4, 18], "dark"), box([4, 3.4, 14.5], [5, 5.4, 15.5], "steel"), box([11, 3.4, 14.5], [12, 5.4, 15.5], "steel")
  ]);
  const COMBS = (x, z, y = 0.7) => [box([x, y, z], [x + 6, y + 0.5, z + 1], "oak"), ...[0, 1.25, 2.5, 3.75, 5].map((d) => box([x + d, y, z + 1], [x + d + 0.7, y + 0.5, z + 2.6], "oak"))];
  define("cup_combs", [box([1, 0, 2], [15, 0.7, 14], "spruce"), ...COMBS(2, 3), ...COMBS(8.6, 10), turned(box([10, 0.7, 3], [10.8, 1.2, 9], "steel"), "y", 22.5, [10.4, 1, 6]), turned(box([10, 0.8, 3], [10.8, 1.3, 9], "steel"), "y", -22.5, [10.4, 1, 6]), box([8.6, 0.7, 7.6], [10, 1.3, 9], "ink"), box([11, 0.7, 7.6], [12.4, 1.3, 9], "ink"), box([2.5, 0.7, 8], [5.5, 3.8, 11], "stone"), box([3.4, 3.8, 8.9], [4.6, 5.4, 10.1], "oak"), box([3, 5.4, 8.5], [5, 7.8, 10.5], "linen")]);
  define("cup_bottles", [[2, 4, 7, "amber"], [6.4, 3, 9, "teal"], [10.6, 5, 6, "ochre"], [7.6, 9.4, 5, "plum"], [3, 9.4, 4, "linen"]].flatMap(([x, z, h, colour]) => [box([x, 0, z], [x + 3.4, h, z + 3.4], colour), box([x + 1, h, z + 1], [x + 2.4, h + 1.6, z + 2.4], "linen"), box([x + 0.8, h + 1.6, z + 0.8], [x + 2.6, h + 2.4, z + 2.6], "dark")]));
  const roll = (x, y, z, w, colour) => [box([x, y, z], [x + w, y + 3, z + 3], colour), box([x + w - 2.2, y - 0.02, z - 0.04], [x + w - 1.4, y + 3.04, z + 3.04], "indigo")];
  define("cup_towels", [box([1, 0, 2], [15, 0.8, 14], "spruce"), ...[2.8, 6.4, 10].flatMap((z) => roll(2.5, 0.8, z, 11, "linen")), ...[4.6, 8.2].flatMap((z) => roll(2.5, 3.8, z, 11, "linen")), ...roll(2.5, 6.8, 6.4, 11, "linen")]);
  define("cup_basin", [box([3, 0, 3], [13, 0.8, 13], "spruce"), ...[[[2.6, 0, 2.6], [13.4, 5, 3.8]], [[2.6, 0, 12.2], [13.4, 5, 13.4]], [[2.6, 0, 3.8], [3.8, 5, 12.2]], [[12.2, 0, 3.8], [13.4, 5, 12.2]]].map(([a, b]) => box(a, b, "spruce")), box([3.8, 0.8, 3.8], [12.2, 3.8, 12.2], "water"), ...[1, 3.4].map((y) => box([2.4, y, 2.4], [13.6, y + 0.5, 13.6], "dark")), turned(box([7, 4.4, 3], [8, 5.2, 15], "oak"), "y", 22.5), box([4.6, 3.6, 5], [8, 6, 8.4], "oak")]);
  define("towel_rail", [box([0, 12, 2], [16, 13, 3], "dark"), box([1, 11, 0], [2, 13.4, 3], "dark"), box([14, 11, 0], [15, 13.4, 3], "dark"), ...[[2.6, "linen", "indigo", 2], [6.6, "indigo", "white", 3.4], [10.6, "linen", "rust", 1.4]].flatMap(([x, cloth, stripe, y]) => [box([x, y, 1.6], [x + 3.2, 13.4, 3.4], cloth), box([x - 0.02, y + 1.4, 1.56], [x + 3.22, y + 2.4, 3.44], stripe)])]);
  // The pole of every barber.
  define("barber_pole", [
    box([4.5, 0, 4.5], [11.5, 2, 11.5], "black"), box([5.4, 2, 5.4], [10.6, 4, 10.6], "oak"), box([6, 4, 6], [10, 24, 10], "linen"), box([5.4, 24, 5.4], [10.6, 26, 10.6], "oak"), box([6.4, 26, 6.4], [9.6, 28.6, 9.6], "gold"),
    ...Array.from({ length: 10 }, (_, i) => { const y = 4.3 + i * 2, colour = i % 2 ? "indigo" : "red"; return [["south", 0], ["east", 0.5], ["north", 1], ["west", 1.5]].flatMap(([side, lift]) => [0, 1, 2, 3].map((k) => { const h = y + lift + k * 0.12, along = [6 + k, 7 + k]; return side === "south" ? flat(side, [along[0], h, 9], [along[1], Math.min(24, h + 1), 10.04], colour) : side === "north" ? flat(side, [16 - along[1], h, 5.96], [16 - along[0], Math.min(24, h + 1), 7], colour) : side === "east" ? flat(side, [9, h, 16 - along[1]], [10.04, Math.min(24, h + 1), 16 - along[0]], colour) : flat(side, [5.96, h, along[0]], [7, Math.min(24, h + 1), along[1]], colour); })); }).flat()
  ]);
  // Wooden plaques on hooks: one for every visit of the day, those that are over hang with their back to the room.
  const plaque = (x, y, kind, n) => {
    const wood = kind ? "birch" : "spruce", z = 4.6 + ((n * 7) % 3) * 0.25;
    return [box([x, y, z], [x + 4.4, y + 3, z + 0.6], wood), box([x + 0.8, y + 3, z], [x + 3.6, y + 3.7, z + 0.6], wood), box([x + 1.6, y + 3.7, z], [x + 2.8, y + 4.3, z + 0.6], wood), box([x + 2, y + 4.2, z + 0.1], [x + 2.4, y + 5.4, z + 0.4], "red"),
      ...(kind === 1 ? [flat("south", [x + 0.8, y + 0.7, z], [x + 1.6, y + 2.6, z + 0.64], "ink"), flat("south", [x + 2.1, y + 1.2, z], [x + 2.8, y + 2.6, z + 0.64], "ink"), flat("south", [x + 3.2, y + 0.5, z], [x + 3.9, y + 1.2, z + 0.64], "red")] : kind === 2 ? [flat("south", [x + 1.4, y + 0.8, z], [x + 3, y + 2.4, z + 0.64], "rust")] : kind === 3 ? [flat("south", [x + 0.7, y + 0.8, z], [x + 3.7, y + 1.3, z + 0.64], "moss"), flat("south", [x + 1.2, y + 1.9, z], [x + 3.2, y + 2.4, z + 0.64], "moss")] : [box([x + 0.4, y + 0.5, z + 0.5], [x + 4, y + 0.9, z + 0.8], "dark")])];
  };
  const rails = [box([0, 0, 0], [16, 16, 2], "dark"), ...[5.8, 13.8].flatMap((y) => [box([0, y, 2], [16, y + 0.9, 4.4], "oak")])];
  [[1, 0, 2, 3, 1, 1], [0, 1, 1, 2, 0, 3], [3, 1, 0, 1, 2, 1], [1, 2, 1, 0, 0, 1]].forEach((kinds, n) => define(`ema_${"abcd"[n]}`, [...rails, ...kinds.flatMap((kind, i) => (n === 3 && i === 4 ? [] : plaque(0.5 + (i % 3) * 5.3, i < 3 ? 8.9 : 0.9, kind, i + n)))]));
  // Where one is received: a counter with a lattice, the book of the day, a chest with iron on it.
  const lattice = (open) => [box([0, 0, 1], [16, 13.4, 14], "black"), ...[0, 2.3, 4.6, 6.9, 9.2, 11.5, 13.8].map((x) => box([x + 0.4, 1.4, 14], [x + 1.6, 12.4, 15], "oak")), box([0, 0, 14], [16, 1.4, 15.4], "dark"), box([0, 12.4, 14], [16, 13.4, 15.4], "dark"), box([0, 13.4, 0], [16, 16, 16], "oak"), ...open];
  define("counter_lattice", lattice([]));
  define("cup_book", [box([2, 0, 3], [14, 0.6, 13], "dark"), box([2.6, 0.6, 3.6], [8, 1.4, 12.4], "paper"), box([8.1, 0.6, 3.6], [13.4, 1.4, 12.4], "paper"), ...[4.6, 6, 7.4, 8.8].flatMap((z, i) => [flat("up", [3.4, 0.6, z], [6.8 - (i % 2), 1.44, z + 0.5], "ink"), flat("up", [9, 0.6, z], [11.6 + (i % 2), 1.44, z + 0.5], "ink")]), turned(box([14.2, 0.2, 4], [14.9, 0.9, 11], "oak"), "y", 22.5, [14.5, 0.5, 8])]);
  const tansu = (fronts) => [box([0, 0, 1], [16, 16, 14.4], "spruce"), box([0, 15, 0.6], [16, 16, 15], "dark"), box([0, 0, 0.8], [16, 1, 14.8], "dark"), box([0, 1, 13.8], [1, 15, 14.8], "dark"), box([15, 1, 13.8], [16, 15, 14.8], "dark"), ...fronts];
  const drawer = (x0, x1, y0, y1) => [box([x0, y0, 14], [x1, y1, 14.9], "boards"), box([(x0 + x1) / 2 - 1.6, (y0 + y1) / 2 - 0.4, 14.9], [(x0 + x1) / 2 + 1.6, (y0 + y1) / 2 + 0.4, 15.4], "iron"), box([x0, y0, 14.1], [x0 + 1, y0 + 1, 15.05], "iron"), box([x1 - 1, y1 - 1, 14.1], [x1, y1, 15.05], "iron")];
  define("tansu_drawers", tansu([...drawer(1.4, 14.6, 1.6, 5.6), ...drawer(1.4, 7.7, 6.2, 10.2), ...drawer(8.3, 14.6, 6.2, 10.2), ...drawer(1.4, 14.6, 10.8, 14.6)]));
  define("tansu_doors", tansu([...drawer(1.4, 7.7, 1.6, 9.8), ...drawer(8.3, 14.6, 1.6, 9.8), ...drawer(1.4, 7.7, 10.6, 14.6), ...drawer(8.3, 14.6, 10.6, 14.6)]));

  // ---- The painter's ----
  // A panel of a folding screen as tall as three blocks, across the corners of a wall that runs like a stair; the picture is a banner before it.
  define("byobu_panel", SE([box([-3.2, 1, 8], [19.2, 45, 9], "paper"), box([-3.3, 0, 7.6], [-1.9, 46, 9.8], "black"), box([17.9, 0, 7.6], [19.3, 46, 9.8], "black"), box([-1.9, 44.4, 7.6], [17.9, 46, 9.8], "black"), box([-1.9, 0.4, 7.6], [17.9, 2.4, 9.8], "black")]));
  const pots = (list) => list.flatMap(([x, z, colour, h = 4]) => [box([x, 0, z], [x + 5, h, z + 5], "clay"), box([x + 0.8, h - 0.4, z + 0.8], [x + 4.2, h + 0.2, z + 4.2], colour), box([x + 1.6, h - 1.6, z + 4.9], [x + 3.4, h, z + 5.2], colour)]);
  define("cup_dyes_a", pots([[0.6, 1, "indigo", 5], [8.6, 0.6, "teal"], [2.2, 9, "rust"], [10, 8.4, "ochre", 5.4]])); define("cup_dyes_b", pots([[1, 2, "red", 5.6], [9.4, 1.4, "plum", 4], [0.8, 9.6, "ink"], [8, 9, "moss", 5]]));
  define("cup_dyes_c", pots([[1.6, 0.8, "ochre"], [9, 2.4, "ink", 6], [4.6, 9.4, "teal", 5]]));
  define("cup_brushes", [box([5, 0, 5], [11, 6.4, 11], "navy"), box([5.6, 6, 5.6], [10.4, 6.5, 10.4], "ink"), ...[[6, 6, 15, 22.5, "ink"], [8.6, 6.6, 16, -22.5, "linen"], [7.4, 8.8, 17, 0, "rust"], [9, 9, 13, 0, "ink"]].flatMap(([x, z, h, a, tip]) => [turned(box([x, 4, z], [x + 0.8, h - 3, z + 0.8], "oak"), "z", a, [8, 5, 8]), turned(box([x - 0.3, h - 3, z - 0.3], [x + 1.1, h, z + 1.1], tip), "z", a, [8, 5, 8])])]);
  define("brush_rack", [box([0, 12.6, 0], [16, 13.8, 3], "dark"), ...[[1, 0, "ink"], [3.6, 1.6, "linen"], [6.2, -1, "ink"], [8.8, 2, "rust"], [11.4, 0.4, "linen"], [13.8, 2.6, "ink"]].flatMap(([x, y, tip]) => [box([x + 0.4, y + 4, 1.2], [x + 1.2, 12.6, 2], "oak"), box([x, y + 2.8, 0.9], [x + 1.6, y + 4.2, 2.3], "black"), box([x + 0.1, y, 1], [x + 1.5, y + 2.8, 2.2], tip)])]);
  define("scroll_rack", [box([0, 0, 0], [16, 16, 1], "dark"), box([0, 0, 1], [1, 16, 12], "dark"), box([15, 0, 1], [16, 16, 12], "dark"), ...[0, 5.2, 10.4, 15].map((y) => box([1, y, 1], [15, y + 1, 12], "dark")),
    ...[[1.6, 1], [5, 1], [8.4, 1], [3.2, 6.2], [6.6, 6.2], [11.4, 6.2], [1.6, 11.4], [8, 11.4], [11.4, 11.4]].flatMap(([x, y], i) => [box([x, y, 2], [x + 3, y + 3, 12 + ((i * 5) % 3) * 0.6], i % 4 === 2 ? "linen" : "paper"), box([x + 1, y + 1, 11], [x + 2, y + 2, 13.8 + ((i * 5) % 3) * 0.6], "dark"), box([x - 0.05, y - 0.05, 7], [x + 3.05, y + 3.05, 8], ["red", "indigo", "moss"][i % 3])])]);
  // Tubs of dye, and the cloth that has been in them, three blocks long (or one, _short) over a pole of bamboo.
  for (const [name, colour] of [["indigo", "indigo"], ["plum", "plum"], ["teal", "teal"], ["rust", "rust"]]) define(`vat_${name}`, [
    box([1, 0, 1], [15, 1, 15], "spruce"), box([0.6, 0, 0.6], [15.4, 15, 2.2], "spruce"), box([0.6, 0, 13.8], [15.4, 15, 15.4], "spruce"), box([0.6, 0, 2.2], [2.2, 15, 13.8], "spruce"), box([13.8, 0, 2.2], [15.4, 15, 13.8], "spruce"), box([2.2, 1, 2.2], [13.8, 14, 13.8], colour), ...[[[0.4, 15, 0.4], [15.6, 16, 2]], [[0.4, 15, 14], [15.6, 16, 15.6]], [[0.4, 15, 2], [2, 16, 14]], [[14, 15, 2], [15.6, 16, 14]]].map(([a, b]) => box(a, b, "oak")),
    ...[2.4, 10.4].map((y) => box([0.2, y, 0.2], [15.8, y + 1.2, 15.8], "black")), ...(name === "plum" || name === "teal" ? [turned(box([7, 13.6, 3], [8, 14.6, 23], "oak"), "x", -22.5, [8, 14, 8])] : [])
  ]);
  const silk = (x, w, colour, from, to, z = 7.7) => box([x, from, z], [x + w, to, z + 0.5], colour);
  for (const [name, colour, mark] of [["indigo", "indigo", "water"], ["plum", "plum", "rose"], ["teal", "teal", "white"]]) {
    define(`cloth_banner_silk_${name}_top`, [box([0, 12.4, 7.1], [16, 14.2, 8.9], "bamboo"), silk(1.6, 12.8, colour, 0, 14.6), silk(1.6, 12.8, colour, 4, 14.6, 8.4), box([1.6, 14.2, 7.7], [14.4, 14.8, 8.9], colour)]);
    define(`cloth_banner_silk_${name}`, [silk(1.6, 12.8, colour, 0, 16), ...[[3, 11], [8.6, 12.6], [5.6, 6], [11, 5], [3.4, 1.4], [8.4, 1]].map(([x, y]) => box([x, y, 7.55], [x + 1.7, y + 1.7, 8.35], mark))]);
    define(`cloth_banner_silk_${name}_end`, [silk(1.6, 12.8, colour, 1, 16), box([1.6, 4.6, 7.6], [14.4, 5.6, 8.3], mark), box([1.6, 2.2, 7.6], [14.4, 3.8, 8.3], mark)]);
    // One block long, pole and hem in one: for a room where a long cloth would hide what hangs behind it.
    define(`cloth_banner_silk_${name}_short`, [box([0, 12.4, 7.1], [16, 14.2, 8.9], "bamboo"), silk(1.6, 12.8, colour, 1, 14.6), silk(1.6, 12.8, colour, 6, 14.6, 8.4), box([1.6, 14.2, 7.7], [14.4, 14.8, 8.9], colour), box([1.6, 4.6, 7.6], [14.4, 5.6, 8.3], mark), box([1.6, 2.2, 7.6], [14.4, 3.8, 8.3], mark)]);
  }
  define("string_bamboo", [box([0, 12.4, 7.1], [16, 14.2, 8.9], "bamboo"), box([7, 12.2, 6.9], [7.8, 14.4, 9.1], "oak")]);
  // Pictures as flat pieces of colour, [x, y, width, height, colour], 0..12 wide and 0..10 high: the mountain, the wave, the bridge in rain, the moon.
  const PICTURES = {
    mountain: [[0, 0, 12, 10, "sky"], [7.6, 6.6, 2.4, 2.4, "red"], [1, 0, 10, 2, "indigo"], [2, 2, 8, 1.6, "indigo"], [3.2, 3.6, 5.6, 1.5, "indigo"], [4.4, 5.1, 3.2, 1.3, "white"], [5.2, 6.4, 1.6, 0.8, "white"], [0, 0, 12, 1, "moss"]],
    wave: [[0, 0, 12, 10, "ochre"], [0, 0, 12, 3, "indigo"], [0, 3, 5, 3, "indigo"], [1, 6, 4.4, 1.6, "indigo"], [4.4, 5, 2.6, 1.2, "white"], [2, 7.6, 4, 0.9, "white"], [6.4, 4, 1.4, 1.2, "white"], [7, 0.8, 4, 0.8, "white"], [8.6, 2.6, 1.6, 1.8, "white"]],
    moon: [[0, 0, 12, 10, "navy"], [3, 4.6, 4, 4, "gold"], [0, 0, 12, 1.4, "ink"], [8.6, 1.4, 1, 6, "ink"], [6.4, 5.6, 5.4, 1, "ink"], [7.4, 3, 4, 0.9, "ink"]],
    crane: [[0, 0, 12, 10, "rose"], [0, 0, 12, 2, "teal"], [4, 2.6, 4, 2.4, "white"], [7.6, 4.6, 1, 3.4, "white"], [8, 7.6, 1.8, 1, "ink"], [3, 3.6, 1.4, 1.4, "ink"], [5.4, 0.6, 0.6, 2, "ink"]],
    sketch: [[1, 1, 9, 0.4, "grey"], [2.4, 2.6, 0.5, 3, "grey"], [2.9, 5.4, 1.6, 0.5, "grey"], [4.4, 5.8, 2.4, 0.5, "grey"], [6.8, 4.2, 0.5, 1.8, "grey"], [7.4, 2.4, 0.5, 2, "grey"], [8, 7, 2, 0.4, "grey"], [8, 8.6, 2, 0.4, "grey"], [8, 7.4, 0.4, 1.2, "grey"], [9.6, 7.4, 0.4, 1.2, "grey"]]
  };
  // Prints on a line to dry, a picture on both sides.
  const hung = (name, y) => [box([1, y, 7.75], [15, y + 12, 8.25], "paper"), ...PICTURES[name].flatMap(([x, b, w, h, colour], i) => [flat("south", [x + 2, y + 1 + b, 7.8], [x + 2 + w, y + 1 + b + h, 8.28 + i * 0.015], colour), flat("north", [14 - x - w, y + 1 + b, 7.72 - i * 0.015], [14 - x, y + 1 + b + h, 8.2], colour)]), ...[3, 12].map((x) => box([x, y + 11, 7.3], [x + 1, y + 13.4, 8.7], "oak"))];
  const line = box([0, 13, 7.8], [16, 13.4, 8.2], "brown");
  for (const name of Object.keys(PICTURES)) define(`string_print_${name}`, [line, ...hung(name, 1)]);
  define("string_bare", [line]);
  // An easel as tall as two blocks with a picture that is half done, and a stool.
  define("easel", [turned(box([1, 0, 6.6], [2.4, 30, 8], "oak"), "z", -4, [1, 0, 7]), turned(box([13.6, 0, 6.6], [15, 30, 8], "oak"), "z", 4, [15, 0, 7]), turned(box([7.3, 0, 1], [8.7, 28, 2.4], "oak"), "x", 10, [8, 28, 6]), box([0.6, 9, 6.8], [15.4, 10.4, 10.4], "oak"), box([0.2, 10.4, 8], [15.8, 25, 9], "paper"), box([3, 25, 7], [13, 26.2, 8.6], "oak"),
    ...PICTURES.sketch.map(([x, y, w, h, colour]) => flat("south", [x + 2, 13 + y, 8], [x + 2 + w, 13 + y + h, 9.04], colour)), ...[[0.8, 11, 14.4, 1.6, "moss"], [0.8, 12.6, 9, 1.4, "indigo"], [3, 14, 5, 1.6, "indigo"], [9.8, 12.6, 3, 0.8, "indigo"]].map(([x, y, w, h, colour]) => flat("south", [x, y, 8], [x + w, y + h, 9.08], colour))]);
  both("stool", [box([2.5, 6.4, 2.5], [13.5, 8, 13.5], "oak"), ...[[3.4, 3.4], [11, 3.4], [3.4, 11], [11, 11]].map(([x, z]) => box([x, 0, z], [x + 1.6, 6.4, z + 1.6], "dark")), box([3.4, 2.4, 7.2], [12.6, 3.4, 8.8], "dark")]);
  // The table of the painter: paper with a drawing, the ink stone, a brush laid down.
  both("chabudai_paper", [...table(1, 0), box([3, 7, 2.6], [16, 7.3, 13.4], "paper"), ...[[4, 8, 3, 0.8, "indigo"], [5, 6.6, 8, 1.4, "indigo"], [7, 5, 4, 1.6, "indigo"], [11.6, 3.6, 1.8, 1.8, "red"], [4, 10.6, 11, 0.5, "stone"]].map(([x, z, w, h, colour]) => flat("up", [x, 7, z], [x + w, 7.35, z + h], colour))]);
  both("chabudai_ink", [...table(0, 1), box([0, 7, 2.6], [4, 7.3, 13.4], "paper"), box([7, 7, 3], [11.6, 8, 8.6], "iron"), box([7.6, 7.8, 3.6], [11, 8.1, 6.4], "ink"), turned(box([6, 7.4, 10], [13.4, 8.1, 10.7], "oak"), "y", 22.5, [10, 8, 10]), turned(box([4, 7.3, 9.7], [6, 8.3, 11], "ink"), "y", 22.5, [10, 8, 10]), ...[[12.4, 4, "red"], [12.4, 7.4, "teal"]].flatMap(([x, z, colour]) => [box([x, 7, z], [x + 2.6, 8.4, z + 2.6], "linen"), box([x + 0.5, 8.3, z + 0.5], [x + 2.1, 8.5, z + 2.1], colour)])]);
  // A long picture unrolled on the floor: its first end, the middle, and the end where nothing is painted yet.
  const strip = (picture, end) => [box([0, 0, 2], [16, 0.4, 14], "paper"), ...picture.map(([x, z, w, h, colour]) => flat("up", [x, 0, z], [x + w, 0.45, z + h], colour)), ...(end === "left" ? [box([0, 0, 1], [2.4, 2.4, 15], "paper"), box([0.6, 0.6, 0.2], [1.8, 1.8, 15.8], "dark")] : end === "right" ? [box([12.6, 0, 1], [16, 3, 15], "paper"), box([13.6, 0.8, 0.2], [15, 2.2, 15.8], "dark")] : [])];
  define("scroll_left_carpet", strip([[3, 9, 13, 3, "teal"], [4, 7, 6, 2, "moss"], [5.4, 5.6, 3, 1.4, "moss"], [12, 4, 2.6, 2.6, "red"], [10, 8, 6, 1, "stone"]], "left"));
  define("scroll_mid_carpet", strip([[0, 9, 16, 3, "teal"], [2, 5, 9, 4, "indigo"], [4, 3.6, 5, 1.4, "indigo"], [5.4, 3, 2.2, 1, "white"], [11, 7.6, 4, 1.4, "stone"]]));
  define("scroll_right_carpet", strip([[0, 9, 5, 2, "teal"], [0, 8.6, 9, 0.4, "grey"], [3, 5, 0.4, 3.6, "grey"], [3.4, 4.8, 3, 0.4, "grey"], [6.4, 5, 0.4, 2.4, "grey"]], "right"));
  define("cup_spots", [["ink", 3, 4, 2.6], ["teal", 9, 10, 1.8], ["rust", 11.6, 4.4, 1.4], ["ink", 5.2, 11.6, 1]].map(([colour, x, z, s]) => flat("up", [x, 0, z], [x + s, 0.12, z + s * 0.8], colour)));

  // ---- The theatre ----
  // Books of one series in a row, two rows to a block: many thin backs, white paper above them.
  const manga = (colours, gaps) => [box([0, 0, 0], [16, 16, 1], "dark"), ...[0, 7.6, 15].map((y) => box([0, y, 1], [16, y + 1, 12], "spruce")), box([0, 1, 1], [0.8, 15, 12], "spruce"), box([15.2, 1, 1], [16, 15, 12], "spruce"),
    ...[[1, 0], [8.6, 1]].flatMap(([y, row]) => Array.from({ length: 9 }, (_, i) => { const x = 1 + i * 1.57, colour = colours[(i * (row ? 1 : 2) + row * 2) % colours.length], h = 5 + ((i * 3 + row) % 3) * 0.4, out = 10.2 + ((i * 5 + row * 2) % 4) * 0.3; return gaps.includes(i + row * 9) ? [] : [box([x, y, 3], [x + 1.4, y + h, out], colour), box([x + 0.2, y + 0.3, 3.2], [x + 1.2, y + h + 0.06, out - 0.4], "linen"), flat("south", [x + 0.3, y + h - 1.9, 3], [x + 1.1, y + h - 0.9, out + 0.04], "white")]; })).flat()];
  define("manga_a", manga(["red", "gold", "indigo"], [5, 6])); define("manga_b", manga(["teal", "rose", "white", "ink"], [13])); define("manga_c", manga(["orange", "indigo", "leaf"], [0, 16, 17])); define("manga_d", manga(["plum", "pink", "ochre", "teal"], [8]));
  both("cup_manga", [...[[0, "red"], [1.1, "indigo"], [2.2, "gold"], [3.3, "teal"]].map(([y, colour], i) => [box([3 + (i % 2), y, 4 + ((i * 2) % 3)], [10 + (i % 2), y + 1, 13 + ((i * 2) % 3)], colour), box([3.2 + (i % 2), y + 0.15, 4.2 + ((i * 2) % 3)], [10.2 + (i % 2), y + 0.85, 13.1 + ((i * 2) % 3)], "linen")]).flat(), box([10.6, 0, 2], [15, 0.5, 8], "linen"), flat("up", [11, 0, 2.6], [12.6, 0.55, 5], "ink"), flat("up", [13, 0, 4], [14.6, 0.55, 7], "stone")]);
  // A corner of the heated table: the quilt lies on the floor around it. Four of them make the table.
  const kotatsu = (things) => [box([1.6, 0, 1.6], [16, 5.4, 16], "red"), box([0, 0, 0], [16, 1.6, 16], "red"), box([0.8, 1.6, 0.8], [16, 3, 16], "red"), box([2.6, 5.4, 2.6], [16, 6.4, 16], "indigo"), box([-0.03, 0.4, -0.03], [16, 0.9, 16], "gold"), box([3, 6.4, 3], [16, 8, 16], "oak"), ...things];
  both("kotatsu_bare", kotatsu([box([7, 8, 6], [12, 8.6, 13], "indigo"), box([7.3, 8.5, 6.3], [11.7, 8.9, 12.7], "linen")]));
  both("kotatsu_fruit", kotatsu([box([7, 8, 7], [15, 9, 15], "oak"), box([6.6, 8.8, 6.6], [15.4, 10, 7.4], "oak"), box([6.6, 8.8, 14.6], [15.4, 10, 15.4], "oak"), box([6.6, 8.8, 7.4], [7.4, 10, 14.6], "oak"), box([14.6, 8.8, 7.4], [15.4, 10, 14.6], "oak"), ...[[7.8, 7.8, 9], [11, 8, 9], [8, 11.2, 9], [11.2, 11.2, 9], [9.6, 9.6, 11.2]].flatMap(([x, z, y]) => [box([x, y, z], [x + 3, y + 2.5, z + 3], "orange"), box([x + 1.1, y + 2.5, z + 1.1], [x + 1.9, y + 2.9, z + 1.9], "leaf")])]));
  both("kotatsu_tea", kotatsu([...kettle(8.4, 8.4, 8), ...cup(5, 12.6, 8)]));
  both("kotatsu_snacks", kotatsu([box([5.6, 8, 9], [13, 8.6, 13.6], "stone"), ...[9.8, 11.8].flatMap((z) => [box([4.4, 9, z + 0.4], [13, 9.3, z + 0.7], "oak"), ...[["pink", 6.2], ["linen", 8], ["leaf", 9.8]].map(([colour, x]) => box([x, 8.6, z - 0.2], [x + 1.6, 9.9, z + 1.2], colour))]), ...cup(12.2, 4.6, 8)]));
  both("cup_popcorn", [box([4, 0, 4], [12, 1, 12], "red"), box([3.6, 1, 3.6], [12.4, 8, 12.4], "linen"), ...[4.6, 7.4, 10.2].flatMap((v) => [box([v, 1, 3.54], [v + 1.2, 8, 12.46], "red"), box([3.54, 1, v], [12.46, 8, v + 1.2], "red")]), box([4.2, 7, 4.2], [11.8, 9, 11.8], "gold"), box([5, 9, 5.4], [8, 10.4, 8.4], "linen"), box([8.4, 9, 7.6], [11, 10, 10.4], "linen"), box([6, 9, 9], [8, 10, 11], "gold")]);
  // Faces on the wall.
  define("mask_fox", [box([3.4, 3, 0], [12.6, 11, 2], "linen"), box([4.6, 1.6, 0], [11.4, 3, 2.2], "linen"), box([5.8, 2.4, 2], [10.2, 6, 4], "linen"), box([7.2, 4.8, 4], [8.8, 6, 4.6], "ink"), box([3.4, 11, 0], [6, 14, 1.4], "linen"), box([10, 11, 0], [12.6, 14, 1.4], "linen"), box([4.2, 11, 1], [5.2, 13, 1.6], "red"), box([10.8, 11, 1], [11.8, 13, 1.6], "red"), box([4.4, 7.2, 1.8], [6.8, 8, 2.2], "ink"), box([9.2, 7.2, 1.8], [11.6, 8, 2.2], "ink"), box([4, 8.2, 1.8], [5, 9, 2.15], "red"), box([11, 8.2, 1.8], [12, 9, 2.15], "red"), box([7.4, 8.6, 1.8], [8.6, 10.8, 2.15], "red"), box([3.8, 4.4, 1.8], [5.6, 4.9, 2.1], "red"), box([10.4, 4.4, 1.8], [12.2, 4.9, 2.1], "red"), box([2.2, 6, 0.2], [3.4, 7, 1], "red"), box([12.6, 6, 0.2], [13.8, 7, 1], "red")]);
  define("mask_demon", [box([3.4, 2, 0], [12.6, 12, 2], "red"), box([4.4, 12, 0.4], [5.8, 15.4, 1.8], "ochre"), box([10.2, 12, 0.4], [11.6, 15.4, 1.8], "ochre"), box([4.2, 8.6, 1.8], [7, 9.8, 3], "ink"), box([9, 8.6, 1.8], [11.8, 9.8, 3], "ink"), box([4.8, 7.2, 1.8], [6.4, 8.4, 2.3], "gold"), box([9.6, 7.2, 1.8], [11.2, 8.4, 2.3], "gold"), box([7, 5.4, 1.8], [9, 8, 3.8], "red"), box([4.8, 3.2, 1.8], [11.2, 4.8, 2.4], "ink"), box([5.2, 4, 2.2], [6, 5.6, 2.8], "linen"), box([10, 4, 2.2], [10.8, 5.6, 2.8], "linen")]);
  define("mask_old", [box([3.8, 3, 0], [12.2, 13, 2], "oak"), box([4.6, 8.6, 1.8], [7, 9.2, 2.2], "ink"), box([9, 8.6, 1.8], [11.4, 9.2, 2.2], "ink"), box([4.4, 10, 1.8], [7, 11, 2.6], "white"), box([9, 10, 1.8], [11.6, 11, 2.6], "white"), box([7.2, 6.6, 1.8], [8.8, 9, 3.2], "oak"), box([5.6, 5, 1.8], [10.4, 5.6, 2.2], "rust"), box([6.4, -0.6, 0.6], [9.6, 4, 2.4], "white")]);
  // The curtain of the theatre, black, green and the colour of a persimmon, in folds; the last one is gathered with a cord.
  const folds = (cloth, y = 0) => [0, 4, 8, 12].map((x, i) => box([x, y, 7 + (i % 2) * 1.4], [x + 4, 16, 8.4 + (i % 2) * 1.4], cloth));
  for (const [name, cloth] of [["black", "ink"], ["green", "moss"], ["rust", "amber"]]) { define(`cloth_banner_curtain_${name}`, folds(cloth)); define(`cloth_banner_curtain_${name}_hem`, [...folds(cloth, 1), box([0, 0, 6.8], [16, 1.4, 10], "gold")]); define(`cloth_banner_valance_${name}`, [...folds(cloth, 7), box([0, 6, 6.8], [16, 7.2, 10], "gold")]); }
  // Drawn aside it shows all three of its colours.
  const three = (y) => [["ink", 0, 5.4], ["moss", 5.4, 10.6], ["amber", 10.6, 16]].map(([cloth, a, b], i) => box([a, y, 6.4 + (i % 2) * 1.6], [b, 16, 8.6 + (i % 2) * 1.6], cloth));
  define("cloth_banner_curtain_open", three(0)); define("cloth_banner_curtain_open_hem", [...three(1), box([0, 0, 6], [16, 1.4, 10.6], "gold")]);
  // A drum on its stand, a box for coins, a doll one paints an eye on, a fish for the wind.
  both("taiko", [box([2, 0, 5], [14, 1.4, 11], "dark"), ...[2, 12.4].map((x) => box([x, 1.4, 6.6], [x + 1.6, 12, 9.4], "dark")), box([3.4, 4, 2.4], [12.6, 13.2, 13.6], "rust"), box([2.6, 5.4, 3], [13.4, 11.8, 13], "rust"), box([4.8, 2.8, 3], [11.2, 14.4, 13], "rust"), ...[1.9, 13.1].map((z) => box([4, 3.6, z], [12, 13.6, z + 1], "linen")), ...[2.6, 12.8].map((z) => box([3.1, 3.1, z], [12.9, 14.1, z + 0.6], "ink"))]);
  define("coin_box", [box([1, 0, 3], [15, 10, 13], "dark"), box([0.4, 9, 2.4], [15.6, 11, 4], "oak"), box([0.4, 9, 12], [15.6, 11, 13.6], "oak"), box([0.4, 9, 4], [2, 11, 12], "oak"), box([14, 9, 4], [15.6, 11, 12], "oak"), ...[3, 5.4, 7.8, 10.2, 12.4].map((x) => box([x, 9.6, 4], [x + 1, 10.8, 12], "oak")), box([0.6, 0, 2.6], [15.4, 1.4, 13.4], "oak"), box([6.6, 4, 12.9], [9.4, 6.8, 13.3], "gold"), box([4, 9.7, 6], [5.2, 10.2, 7.2], "gold"), box([9, 9.7, 8.4], [10, 10.2, 9.4], "gold")]);
  define("daruma", [box([4, 0, 4], [12, 8, 12], "red"), box([3.2, 1, 4.6], [12.8, 6.6, 11.4], "red"), box([4.8, 8, 4.8], [11.2, 9.6, 11.2], "red"), box([4.8, 3.6, 11.8], [11.2, 7.4, 12.5], "linen"), box([5.4, 5.2, 12.3], [6.8, 6.6, 12.8], "ink"), box([9.2, 5.2, 12.3], [10.6, 6.6, 12.8], "white"), box([5, 6.9, 12.4], [7.2, 7.5, 12.9], "ink"), box([8.8, 6.9, 12.4], [11, 7.5, 12.9], "ink"), box([6.4, 4, 12.4], [9.6, 4.5, 12.8], "ink"), box([6.8, 1.2, 11.8], [9.2, 2.8, 12.4], "gold")]);
  // Two blocks long, from its mouth at the string to the tail.
  for (const [name, skin, scale] of [["red", "red", "rose"], ["indigo", "indigo", "water"], ["black", "ink", "stone"]]) define(`string_koi_${name}`, [box([7.7, 13, 12], [8.3, 16, 12.6], "ink"), box([5, 4, 11], [11, 13, 12.6], "white"), box([4.6, 3.6, 2], [11.4, 13.4, 11], skin), box([5.2, 4.2, -8], [10.8, 12.4, 2], skin), box([6.2, 5, -14], [9.8, 11, -8], skin), box([7.2, 2.4, -20], [8.8, 13, -14], skin), ...[[8, 2], [4, 1], [0, 0], [-4, 1], [-8, 0]].map(([z, o]) => box([4.5 + o * 0.1, 5 + o * 0.4, z], [11.5 - o * 0.1, 12 - o * 0.4, z + 1.2], scale)), box([4.4, 9.4, 9], [11.6, 11.6, 10.8], "white"), box([4.3, 10, 9.4], [11.7, 11.2, 10.4], "ink"), box([2, 6, 5], [14, 6.8, 8], scale)]);
  // ---- Its yard: the gate of a shrine in pieces, because a trunk of wood is too thick for it; white foxes; a rope with paper in it ----
  const pillar = [box([3.2, 0, 5], [12.8, 16, 11], "rust"), box([5, 0, 3.2], [11, 16, 12.8], "rust"), box([4, 0, 4], [12, 16, 12], "rust")];
  const tie = (a, b) => box([a, 4, 5.8], [b, 10, 10.2], "rust");
  define("torii_post", pillar);
  define("torii_foot", [...pillar, box([2.4, 0, 2.4], [13.6, 1.4, 13.6], "iron"), box([2.8, 1.4, 4.6], [13.2, 7, 11.4], "iron"), box([4.6, 1.4, 2.8], [11.4, 7, 13.2], "iron"), box([3.6, 1.4, 3.6], [12.4, 7, 12.4], "iron")]);
  define("torii_tie", [tie(0, 16)]); define("torii_tie_post", [...pillar, tie(0, 16), ...[1.4, 12.6].map((x) => box([x, 9.6, 6.6], [x + 2, 11.4, 9.4], "iron"))]);
  define("torii_tie_left", [tie(6, 16)]); define("torii_tie_right", [tie(0, 10)]);
  define("torii_strut", [box([6, -6, 6.4], [10, 16, 9.6], "rust")]);
  const lintel = (a, b) => [box([a, 0, 4], [b, 5.6, 12], "rust"), box([a, 5.6, 2.6], [b, 8.6, 13.4], "iron"), box([a, 8.6, 4], [b, 10, 12], "iron")];
  define("torii_top", lintel(0, 16));
  define("torii_top_left", lintel(-4, 16.6).map((e) => turned(e, "z", -9, [16, 4, 8]))); define("torii_top_right", lintel(-0.6, 20).map((e) => turned(e, "z", 9, [0, 4, 8])));
  // It hangs on the front of the beam in the block above its own, so that nobody runs into it.
  define("string_rope", [box([0, 18.4, 10.3], [16, 20.8, 12.7], "hay"), ...[1, 5, 9, 13].map((x) => turned(box([x + 0.6, 17.9, 10], [x + 1.8, 21.3, 13], "straw"), "z", -22.5, [x + 1.2, 19.6, 11.5])), ...[[6, 15.4, 2.6, 3.4], [7.2, 12.8, 2.6, 3], [6, 10.6, 2.6, 2.6]].map(([x, y, w, h], i) => box([x, y, 11.2 + i * 0.1], [x + w, y + h, 11.5 + i * 0.1], "white"))]);
  define("fox_statue", [
    box([2.6, 0, 1.6], [13.4, 2, 14.4], "iron"), box([5, 2, 4], [11, 8, 11], "linen"), box([5.4, 6, 6.4], [10.6, 12, 12], "linen"), box([5.2, 2, 10.6], [7.4, 8, 13.2], "linen"), box([8.6, 2, 10.6], [10.8, 8, 13.2], "linen"), box([4.2, 2, 5], [5.4, 5.6, 10.4], "linen"), box([10.6, 2, 5], [11.8, 5.6, 10.4], "linen"),
    box([4.8, 12, 7.4], [11.2, 17, 13], "linen"), box([6.4, 12.2, 13], [9.6, 14.4, 16], "linen"), box([7.4, 13.8, 15.8], [8.6, 14.6, 16.3], "ink"), box([4.8, 17, 8.6], [6.8, 20.4, 10], "linen"), box([9.2, 17, 8.6], [11.2, 20.4, 10], "linen"), flat("south", [5.4, 17, 8.6], [6.4, 19.4, 10.04], "red"), flat("south", [9.6, 17, 8.6], [10.6, 19.4, 10.04], "red"),
    flat("south", [5.2, 15, 8], [6.8, 15.6, 13.04], "ink"), flat("south", [9.2, 15, 8], [10.8, 15.6, 13.04], "ink"), box([4.6, 10, 7], [11.4, 12.2, 12.8], "red"), box([6, 6.6, 12], [10, 10.4, 12.9], "red"), box([7.4, 9.2, 12.6], [8.6, 10.4, 13.6], "gold"),
    turned(box([6.2, 2, 1.4], [9.8, 14, 4.8], "linen"), "x", -10, [8, 2, 4]), turned(box([6.6, 14, 1.6], [9.4, 17, 4.4], "linen"), "x", -10, [8, 2, 4])
  ]);
  define("stage_edge", [box([0, 0, 0], [16, 14, 14.4], "black"), box([0, 14, 0], [16, 16, 16], "birch"), box([0, 0, 14.4], [16, 1.6, 15.6], "dark"), box([0, 12.4, 14.4], [16, 14, 15.6], "dark"), box([1, 1.6, 14.4], [15, 12.4, 14.8], "paper"), ...[0, 3.7, 7.4, 11.1, 14.8].map((x) => box([x, 1.6, 14.4], [x + 1.2, 12.4, 15.4], "dark")), box([0, 6.6, 14.4], [16, 7.4, 15.2], "dark")]);
  define("boards_carpet", [box([0, 0, 0], [16, 1, 16], "boards")]);

  // By the door: shoes on a shelf, umbrellas in a pot.
  const geta = (x, y, strap) => [0, 2.4].flatMap((d) => [box([x + d, y + 1, 5], [x + d + 2, y + 1.7, 11], "oak"), box([x + d, y, 6], [x + d + 2, y + 1, 7], "oak"), box([x + d, y, 9], [x + d + 2, y + 1, 10], "oak"), box([x + d + 0.5, y + 1.7, 6.4], [x + d + 1.5, y + 2.4, 8.6], strap)]);
  define("shoe_shelf", [box([0, 0, 1], [16, 16, 2], "dark"), box([0, 0, 2], [1, 16, 13], "dark"), box([15, 0, 2], [16, 16, 13], "dark"), ...[0, 5, 10, 15].map((y) => box([1, y, 2], [15, y + 1, 13], "spruce")), ...geta(2, 1, "red"), ...geta(9, 1, "indigo"), ...geta(5.6, 6, "ink"), ...geta(1.8, 11, "plum"), ...geta(9.4, 11, "red")]);
  define("cup_umbrellas", [box([4, 0, 4], [12, 8, 12], "navy"), box([4.8, 7.6, 4.8], [11.2, 8.1, 11.2], "ink"), ...[[6, 7, "red", 22.5], [8.6, 8, "indigo", -22.5], [7.4, 5.6, "ochre", 0]].flatMap(([x, z, colour, a]) => [turned(box([x, 4, z], [x + 2, 17, z + 2], colour), "z", a, [8, 4, 8]), turned(box([x + 0.6, 17, z + 0.6], [x + 1.4, 21, z + 1.4], "oak"), "z", a, [8, 4, 8])])]);
}

// Mats two to one: pairs of them lie across each other, with everything that is already there left as it is.
export function tatami(map, [x0, y, z0], [x1, , z1], from = [x0, z0]) {
  map.fill([x0, y, z0], [x1, y, z1], (x, _, z) => {
    if (map.name(x, y, z)) return undefined;
    const a = Math.floor((x - from[0]) / 2), b = Math.floor((z - from[1]) / 2);
    return `tatami_carpet[facing=${(a + b) % 2 ? "east" : "south"}]`;
  });
}
// A wall of paper between two points along one axis, two blocks high or more, its face towards open.
export function paper(map, [x0, y0, z0], [x1, y1, z1], open, kind = "shoji_wall") {
  map.fill([x0, y0, z0], [x1, y1, z1], (x, y, z) => (map.name(x, y, z) ? undefined : `${kind}${y === y0 && kind !== "ranma" ? "_foot" : ""}[facing=${open}]`));
}
