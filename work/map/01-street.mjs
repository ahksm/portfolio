// What stands and hangs in the streets on the evening before New Year and has no block in the game: pine and bamboo at the
// doors, rice cakes, the mortar, barrels of sake, lanterns of stone and of paper, the roofs of stalls and gates.
// All textures are the game's. A model faces south (towards +z). Snow falls past what is called ny_..., ny_lit_lamp shines
// (src/world.js); the roofs are called roof_... and keep the snow off.
const SIDES = ["down", "up", "north", "south", "west", "east"];
const box = (from, to, texture) => ({ from, to, faces: Object.fromEntries(SIDES.map((side) => [side, { texture: `#${texture}` }])) });
const flat = (side, from, to, texture, uv) => ({ from, to, faces: { [side]: { texture: `#${texture}`, ...(uv && { uv }) } } });
const turned = (element, axis, angle, origin) => ({ ...element, rotation: { origin, axis, angle } });
// A round body: two boxes across each other, r is the half of its width.
const round = (y0, y1, r, texture, [x, z] = [8, 8]) => [box([x - r, y0, z - r * 0.72], [x + r, y1, z + r * 0.72], texture), box([x - r * 0.72, y0, z - r], [x + r * 0.72, y1, z + r], texture), box([x - r * 0.88, y0, z - r * 0.88], [x + r * 0.88, y1 - 0.02, z + r * 0.88], texture)];

const T = {
  dark: "dark_oak_planks", black: "stripped_dark_oak_log", wood: "stripped_spruce_log", boards: "spruce_planks", pale: "stripped_birch_log", bark: "spruce_log", paper: "bone_block_side", white: "white_wool", linen: "quartz_block_bottom", snow: "snow", ink: "black_wool", iron: "polished_blackstone",
  red: "red_wool", lacquer: "red_concrete", rust: "red_terracotta", amber: "orange_terracotta", mikan: "orange_concrete", indigo: "blue_wool", leaf: "moss_block", pine: "green_wool", hay: "hay_block_side", straw: "stripped_bamboo_block", green: "bamboo_block", cut: "stripped_bamboo_block_top",
  stone: "andesite", smooth: "polished_andesite", light: "ochre_froglight_side", tile: "deepslate_tiles", water: "blue_ice", steel: "iron_block", sky: "light_blue_wool", deep: "blue_concrete", pink: "pink_wool",
  disc: "music_disc_cat", disc2: "music_disc_blocks", picture: "painting", cod: "cod", clock: "clock_00", rod: "fishing_rod_cast"
};
const ITEM = /^(disc2?|picture|cod|clock|rod)$/;

// A little lantern of paper on a string: its middle is at x, its cord ends at y.
const lampion = (x, y, z, kind) => [
  box([x - 2.4, y - 9, z - 2.4], [x + 2.4, y - 2, z + 2.4], kind === "red" ? "red" : "paper"), box([x - 3.1, y - 8, z - 1.7], [x + 3.1, y - 3, z + 1.7], kind === "red" ? "red" : "paper"), box([x - 1.7, y - 8, z - 3.1], [x + 1.7, y - 3, z + 3.1], kind === "red" ? "red" : "paper"),
  box([x - 2.6, y - 5.9, z - 2.6], [x + 2.6, y - 5.1, z + 2.6], kind === "red" ? "paper" : "red"), box([x - 1.5, y - 9.8, z - 1.5], [x + 1.5, y - 9, z + 1.5], "ink"), box([x - 1.5, y - 2, z - 1.5], [x + 1.5, y - 1.2, z + 1.5], "ink"), box([x - 0.3, y - 1.2, z - 0.3], [x + 0.3, y, z + 0.3], "ink")
];

let define;
export default function street(map) {
  define = (name, elements) => {
    const used = new Set(elements.flatMap((e) => Object.values(e.faces).map((f) => f.texture.slice(1))));
    for (const key of used) if (!T[key]) throw new Error(`no texture "${key}" for ${name}`);
    map.define(name, { textures: Object.fromEntries([...used].map((key) => [key, `${ITEM.test(key) ? "item" : "block"}/${T[key]}`])), elements });
  };

  // ---- At the doors ----
  // Kadomatsu: three bamboos cut aslant, pine around them, in a low barrel with a rope of straw.
  const bamboo = (x, z, h) => [box([x - 1.7, 5, z - 1.7], [x + 1.7, h, z + 1.7], "green"), ...[0.35, 0.68].map((t) => box([x - 1.9, 6 + (h - 6) * t, z - 1.9], [x + 1.9, 6.6 + (h - 6) * t, z + 1.9], "leaf")), turned(box([x - 1.65, h - 2.2, z - 1.4], [x + 1.65, h + 1.2, z + 1.4], "cut"), "x", 40, [x, h, z])];
  const twig = (x, z, h, lean, axis) => turned(box([x - 1.1, 5, z - 1.1], [x + 1.1, h, z + 1.1], "pine"), axis, lean, [x, 5, z]);
  define("ny_kadomatsu", [
    ...round(0, 6.4, 5.6, "hay"), ...[1, 4.4].flatMap((y) => round(y, y + 0.9, 5.9, "straw")), ...round(6.2, 7.4, 4.8, "leaf"),
    ...bamboo(8, 6.6, 27), ...bamboo(5.3, 9.2, 21.5), ...bamboo(10.8, 9.4, 17.5),
    twig(3.6, 6, 14, 22, "z"), twig(12.6, 6.4, 13, -24, "z"), twig(4.6, 11.6, 12.6, 24, "x"), twig(10.4, 12, 11.6, 26, "x"), twig(8, 4, 13, -22, "x"), twig(8, 12.4, 11, 20, "x"),
    box([6.6, 8, 12.4], [8, 9.4, 13.8], "lacquer"), box([9.4, 9.4, 11.8], [10.6, 10.6, 13], "lacquer"), box([4, 9.2, 11.6], [5.2, 10.4, 12.8], "lacquer"),
    box([7.1, 1.6, 13.6], [8.9, 5.4, 14.2], "white"), box([8.3, 0.2, 13.7], [10, 3, 14.1], "white")
  ]);
  // Two rice cakes and a mandarin on a stand of wood with white paper.
  const kagami = (y) => [box([3.6, y, 3.6], [12.4, y + 3.6, 12.4], "pale"), flat("south", [6.6, y + 1, 12], [9.4, y + 2.8, 12.45], "dark"), box([2, y + 3.6, 2], [14, y + 4.6, 14], "pale"), box([2.8, y + 4.6, 2.8], [13.2, y + 4.8, 13.2], "white"), box([7, y + 2.4, 13], [9, y + 4.8, 14.1], "white"),
    ...round(y + 4.8, y + 7.8, 5, "linen"), ...round(y + 5.4, y + 7.2, 5.4, "linen"), ...round(y + 7.8, y + 10.2, 3.6, "linen"), ...round(y + 10.2, y + 12.6, 1.7, "mikan"), box([7.7, y + 12.6, 7.7], [8.3, y + 13.6, 8.3], "bark"), box([8.2, y + 12.8, 7.4], [10.2, y + 13.2, 8.6], "leaf")];
  define("ny_kagami", kagami(0));

  // ---- The mortar ----
  const usu = [...round(0, 4.6, 6.6, "bark"), ...round(4.6, 8, 5.6, "bark"), ...round(8, 13, 7, "bark"), ...round(13, 13.6, 6.6, "wood"), ...round(13.6, 14, 5.2, "linen")];
  define("ny_usu", [...usu, turned(box([7.2, 13.4, 6.8], [8.8, 15, 24], "pale"), "x", 18, [8, 14, 8]), turned(box([5.8, 12, 5], [10.2, 20.6, 9.4], "wood"), "x", 18, [8, 14, 8])]); // a mallet lies in it
  define("ny_kine", [turned(box([7.2, 0, 7.2], [8.8, 22, 8.8], "pale"), "x", 14, [8, 0, 8]), turned(box([5.8, 18, 2.6], [10.2, 22.6, 12.6], "wood"), "x", 14, [8, 0, 8])]); // the other one leans behind
  // Three steaming frames of bamboo over a kettle.
  define("ny_steamer", [box([1, 0, 1], [15, 5, 15], "iron"), box([4, 1, 14.6], [12, 4, 15.1], "mikan"), ...[5, 9, 13].flatMap((y) => [box([2, y, 2], [14, y + 3.4, 14], "pale"), box([1.6, y + 3, 1.6], [14.4, y + 4, 14.4], "wood")]), box([3, 17, 3], [13, 17.6, 13], "straw")]);

  // ---- Barrels of sake, wrapped in white straw ----
  const keg = (mark) => [...round(0, 15.4, 7.6, "paper"), ...[0.6, 13.6].flatMap((y) => round(y, y + 1.2, 7.9, "hay")), ...round(15.4, 15.9, 6.6, "pale"), box([7.5, 1, 15.3], [8.5, 14, 16], "hay"), ...mark];
  const front = (x, y, w, h, colour) => box([x, y, 15.2], [x + w, y + h, 16.1], colour);
  define("ny_keg_red", keg([front(5, 4.6, 6, 6, "lacquer"), front(4, 5.8, 8, 3.6, "lacquer"), front(6.6, 6.4, 2.8, 2.4, "paper")]));
  define("ny_keg_indigo", keg([front(4, 3.6, 8, 2, "indigo"), front(5, 6.6, 6, 1.6, "indigo"), front(6, 9.2, 4, 1.6, "indigo"), front(7.1, 11.4, 1.8, 1.4, "lacquer")]));
  define("ny_keg_pine", keg([front(4, 4.4, 8, 2, "pine"), front(5.2, 6.4, 5.6, 2, "pine"), front(6.4, 8.4, 3.2, 2, "pine"), front(7.4, 3, 1.2, 1.6, "bark")]));

  // ---- Light ----
  // The low lantern of gardens, its wide hat full of snow.
  define("ny_yukimi", [
    ...[[2, 2], [11, 2], [2, 11], [11, 11]].map(([x, z]) => box([x, 0, z], [x + 3, 5, z + 3], "stone")), box([2.6, 4.6, 2.6], [13.4, 6.6, 13.4], "smooth"), box([4.4, 6.6, 4.4], [11.6, 11.4, 11.6], "stone"), box([5.4, 7.4, 4.1], [10.6, 10.8, 11.9], "light"), box([4.1, 7.4, 5.4], [11.9, 10.8, 10.6], "light"),
    box([7.5, 7.2, 3.9], [8.5, 11, 12.1], "stone"), box([3.9, 7.2, 7.5], [12.1, 11, 8.5], "stone"), box([-1, 11.4, -1], [17, 13, 17], "stone"), box([1, 13, 1], [15, 14.6, 15], "stone"), box([-0.4, 13, -0.4], [16.4, 14, 16.4], "snow"), box([1.6, 14.6, 1.6], [14.4, 15.8, 14.4], "snow"), box([6.2, 15, 6.2], [9.8, 17.2, 9.8], "stone"), box([7, 17.2, 7], [9, 18.6, 9], "stone")
  ]);
  // A lamp of paper on a post of wood: two blocks high together with the fence below it.
  define("ny_lit_lamp", [
    box([6, 0, 6], [10, 2, 10], "dark"), box([3.6, 2, 3.6], [12.4, 3.2, 12.4], "black"), box([4.6, 3.2, 4.6], [11.4, 12, 11.4], "paper"), ...[[3.8, 3.8], [11, 3.8], [3.8, 11], [11, 11]].map(([x, z]) => box([x, 3.2, z], [x + 1.2, 12, z + 1.2], "black")), box([4.2, 7.2, 4.2], [11.8, 7.9, 11.8], "black"),
    box([2, 12, 2], [14, 13.4, 14], "dark"), box([2.6, 13.4, 2.6], [13.4, 14.4, 13.4], "snow"), box([5, 14.4, 5], [11, 15.4, 11], "dark")
  ]);
  // A small house of snow with a candle in it, as children build them.
  define("ny_kamakura", [
    box([1.5, 0, 1.5], [14.5, 7, 4], "snow"), box([1.5, 0, 4], [4.4, 7, 14], "snow"), box([11.6, 0, 4], [14.5, 7, 14], "snow"), box([2, 7, 2], [14, 10.4, 13.4], "snow"), box([4, 10.4, 4], [12, 12.4, 11.6], "snow"),
    box([7, 0, 7], [9, 3.4, 9], "light"), box([7.7, 3.4, 7.7], [8.3, 4.8, 8.3], "mikan")
  ]);

  // ---- To rest at ----
  // A bench with a red cloth, as long as one likes: left, mid, right.
  for (const [name, l, r] of [["left", 1, 0], ["mid", 0, 0], ["right", 0, 1]]) define(`ny_bench_${name}`, [
    box([0, 5.4, 1], [16, 6.6, 15], "dark"), box([l ? 1 : 0, 6.6, 0.6], [r ? 15 : 16, 7.4, 15.4], "red"), box([l ? 1 : 0, 3.6, 14.9], [r ? 15 : 16, 7, 15.5], "red"), box([l ? 1 : 0, 3.6, 0.5], [r ? 15 : 16, 7, 1.1], "red"),
    ...(l ? [box([1.6, 0, 2], [3.6, 5.4, 4], "dark"), box([1.6, 0, 12], [3.6, 5.4, 14], "dark")] : []), ...(r ? [box([12.4, 0, 2], [14.4, 5.4, 4], "dark"), box([12.4, 0, 12], [14.4, 5.4, 14], "dark")] : [])
  ]);
  // The big paper umbrella that stands beside it.
  const ring = (y0, y1, r, texture) => [box([8 - r, y0, 8 - r * 0.42], [8 + r, y1, 8 + r * 0.42], texture), box([8 - r * 0.42, y0, 8 - r], [8 + r * 0.42, y1, 8 + r], texture), box([8 - r * 0.74, y0, 8 - r * 0.74], [8 + r * 0.74, y1 - 0.02, 8 + r * 0.74], texture)];
  define("ny_umbrella", [
    ...round(0, 2.4, 4, "stone"), box([7.2, 2, 7.2], [8.8, 46, 8.8], "lacquer"), ...ring(37, 39, 25, "red"), ...ring(39, 40.8, 20, "red"), ...ring(40.8, 42.4, 14.5, "red"), ...ring(42.4, 44, 8.5, "red"), ...round(44, 46.6, 2.6, "ink"),
    ...ring(38.9, 39.5, 23, "white"), ...ring(42.2, 42.9, 13, "snow"), ...round(34, 35.4, 2, "dark"),
    ...[0, 45, 90, 135].flatMap((a) => [turned(box([8, 36.2, 7.7], [32, 36.9, 8.3], "pale"), "y", a, [8, 36, 8]), turned(box([-16, 36.2, 7.7], [8, 36.9, 8.3], "pale"), "y", a, [8, 36, 8])])
  ]);

  // ---- On the ground ----
  // Stepping stones in the snow.
  define("ny_stones_carpet", [box([0, 0, 0], [16, 2, 16], "snow"), box([2, 0, 3], [14, 2.8, 13], "smooth"), box([3.4, 0, 1.6], [12.4, 2.7, 14.4], "smooth")]);
  // A low fence of bamboo canes tied with black cord; its ends are posts.
  const cane = (x) => [box([x - 0.8, 0, 7.4], [x + 0.8, 11, 9], "green")];
  const rails = (x0, x1) => [3.2, 8].flatMap((y) => [box([x0, y, 6.4], [x1, y + 1.4, 7.6], "straw")]);
  define("ny_fence", [...rails(0, 16), ...[2.6, 7.9, 13.3].flatMap((x) => [...cane(x), ...[3.5].map((y) => box([x - 0.9, y, 6.3], [x + 0.9, y + 0.9, 9.1], "bark"))])]);
  define("ny_fence_end", [...round(0, 12.6, 2, "bark"), ...rails(8, 16), ...cane(13.3)]);
  define("ny_fence_post", [...round(0, 12.6, 2, "bark"), box([6.4, 12.6, 6.4], [9.6, 13.4, 9.6], "snow")]);
  // The snowman of two balls, with a pail on his head.
  define("ny_snowman", [
    ...round(0, 9, 7, "snow"), ...round(1.4, 7.4, 7.6, "snow"), ...round(9, 17, 5.2, "snow"), ...round(10.2, 15.8, 5.8, "snow"), box([5.4, 13.2, 13.2], [6.8, 14.6, 14], "ink"), box([9.2, 13.2, 13.2], [10.6, 14.6, 14], "ink"), box([7.4, 11.6, 13.4], [8.6, 12.6, 16.2], "mikan"), box([6.4, 10.4, 13.2], [9.6, 11, 13.9], "ink"),
    ...round(8.6, 10, 5.9, "red"), box([9.6, 3.6, 12.6], [11.8, 9.6, 15.6], "red"), turned(box([13, 6, 7.5], [21, 7, 8.5], "bark"), "z", 28, [13, 6, 8]), turned(box([-5, 6, 7.5], [3, 7, 8.5], "bark"), "z", -28, [3, 6, 8]), ...round(17, 22, 3.6, "wood"), ...round(17.6, 18.4, 3.8, "iron"), ...round(20.6, 21.4, 3.8, "iron")
  ]);

  // ---- Roofs of stalls and gates: one slice for every block of their length, the ridge runs from left to right ----
  // A curve like the roofs of the island, snow below the ridge. half: from the ridge to the eaves, up: how high.
  const roof = (half, up, ends) => {
    const n = Math.round(half / 4), out = [], x0 = ends === "left" ? -4 : 0, x1 = ends === "right" ? 20 : 16;
    for (let i = 0; i < n; i += 1) {
      const y = up * (1 - (i + 0.5) / n) ** 1.7, next = up * (1 - (i + 1.5 > n ? n : i + 1.5) / n) ** 1.7, from = Math.min(next, y) - 1.8;
      for (const s of [-1, 1]) {
        const a = 8 + s * i * 4, b = 8 + s * (i + 1) * 4, z0 = Math.min(a, b), z1 = Math.max(a, b);
        out.push(box([x0, from, z0], [x1, y + 1.4, z1], "tile"));
        if (i > 0 && i < n - 1) out.push(box([x0 + (ends === "left" ? 1 : 0), y + 1.2, z0 - (s < 0 ? 0 : 0.2)], [x1 - (ends === "right" ? 1 : 0), y + 2.6, z1 + (s < 0 ? 0.2 : 0)], "snow"));
      }
    }
    const top = up * (1 - 0.5 / n) ** 1.7;
    out.push(box([x0 - (ends === "left" ? 1 : 0), top + 1, 6], [x1 + (ends === "right" ? 1 : 0), top + 4, 10], "dark"), box([x0, -1.6, 8 - half - 0.4], [x1, 0, 8 - half + 1.4], "dark"), box([x0, -1.6, 8 + half - 1.4], [x1, 0, 8 + half + 0.4], "dark"));
    if (ends === "left" || ends === "right") { const x = ends === "left" ? x0 - 1.6 : x1 - 1; out.push(box([x, top, 5], [x + 2.6, top + 6, 11], "dark"), box([x, top - 3, 7], [x + 2.6, top, 9], "rust")); }
    return out;
  };
  define("roof_post", [box([5, 0, 5], [11, 16, 11], "black")]); define("roof_post_foot", [box([5, 3, 5], [11, 16, 11], "black"), box([4, 0, 4], [12, 3, 12], "smooth")]); // what carries them
  for (const ends of ["left", "mid", "right"]) { define(`roof_stall_${ends}`, roof(32, 17, ends)); define(`roof_gate_${ends}`, roof(16, 9, ends)); }

  // ---- The stalls ----
  // Short cloths under the eaves, and a board for a name: one row and a half, the game writes on it.
  for (const [name, cloth] of [["indigo", "indigo"], ["red", "red"], ["green", "pine"], ["ochre", "amber"], ["white", "linen"]]) define(`cloth_banner_short_${name}`, [box([0, 14.6, 7.4], [16, 15.6, 8.6], "dark"), ...[[0.3, 4.7], [5.6, 4.8], [10.9, 4.8]].map(([x, w], i) => box([x, 3 + (i % 2) * 0.4, 7.7 + (i % 2) * 0.2], [x + w, 15.2, 8.1 + (i % 2) * 0.2], cloth)), ...[[0.3, 4.7], [5.6, 4.8], [10.9, 4.8]].map(([x, w], i) => box([x, 3.8 + (i % 2) * 0.4, 7.65 + (i % 2) * 0.2], [x + w, 4.8 + (i % 2) * 0.4, 8.15 + (i % 2) * 0.2], "white"))]);
  for (const [name, l, r] of [["left", 1, 0], ["mid", 0, 0], ["right", 0, 1]]) define(`ny_board_${name}`, [box([0, 0, 0], [16, 22, 4], "black"), box([0, 0, 0], [16, 1.2, 5.4], "dark"), box([0, 20.8, 0], [16, 22, 5.4], "dark"), ...(l ? [box([0, 0, 0], [1.4, 22, 5.4], "dark")] : []), ...(r ? [box([14.6, 0, 0], [16, 22, 5.4], "dark")] : [])]);
  // The fisherman's.
  define("ny_tub", [
    ...[[[-2, 0, -2], [18, 12, 0.4]], [[-2, 0, 15.6], [18, 12, 18]], [[-2, 0, 0.4], [0.4, 12, 15.6]], [[15.6, 0, 0.4], [18, 12, 15.6]]].map(([a, b]) => box(a, b, "boards")), ...[2, 8.6].map((y) => box([-2.5, y, -2.5], [18.5, y + 1.3, 18.5], "dark")).map((e) => ({ ...e, faces: Object.fromEntries(Object.entries(e.faces).filter(([side]) => !/up|down/.test(side))) })),
    flat("up", [0.4, 8, 0.4], [15.6, 10, 15.6], "water"),
    turned(box([15.4, 6, 13], [16.6, 46, 14.2], "straw"), "z", 24, [16, 10, 13.6]), turned(box([15.1, 10, 12.7], [16.9, 18, 14.5], "dark"), "z", 24, [16, 10, 13.6]), box([1, 10, 13.4], [1.3, 42.6, 13.7], "white"), box([0.4, 9.6, 12.8], [1.9, 11.4, 14.3], "lacquer")
  ]);
  // What has been caught so far, on cords under the roof.
  const caught = (x, y, what, long = 4) => [box([x - 0.2, y + 8, 7.9], [x + 0.2, y + 8 + long, 8.1], "ink"), ...["south", "north"].map((side) => flat(side, [x - 4, y, 7.9], [x + 4, y + 8, 8.1], what, [0, 0, 16, 16]))];
  // Photos in a frame: what is in them is a few flat patches, the same from both sides. Each: x, y, width, height, colour.
  const PHOTOS = { sea: [[0, 0, 7, 6, "sky"], [0, 0, 7, 2.2, "deep"], [4.4, 3.6, 1.6, 1.6, "mikan"], [0.8, 1.8, 2.2, 0.5, "dark"], [1.6, 2.3, 0.9, 1.5, "white"]], hill: [[0, 0, 7, 6, "pink"], [1, 0, 5, 2, "indigo"], [2, 2, 3, 1.2, "indigo"], [2.7, 3.2, 1.6, 0.8, "white"], [0, 0, 7, 0.9, "leaf"]] };
  const framed = (x, y, photo) => [box([x - 4, y, 7.4], [x + 4, y + 7, 8.6], "dark"), ...PHOTOS[photo].flatMap(([a, b, w, h, colour], i) => { const k = 0.06 + i * 0.03; return [flat("south", [x - 3.5 + a, y + 0.5 + b, 7.4], [x - 3.5 + a + w, y + 0.5 + b + h, 8.6 + k], colour), flat("north", [x + 3.5 - a - w, y + 0.5 + b, 7.4 - k], [x + 3.5 - a, y + 0.5 + b + h, 8.6], colour)]; }), box([x - 0.2, y + 7, 7.9], [x + 0.2, 16, 8.1], "ink")];
  define("ny_catch_left", [...framed(4, 6, "sea"), ...caught(12, 4, "disc")]);
  define("ny_catch_mid", [...caught(4, 5, "cod", 3), ...caught(12, 4, "clock")]);
  define("ny_catch_right", [...caught(4, 4, "disc2"), ...framed(12, 6, "hill")]);
  // A red post box: what goes in at the slot falls into the hopper below it.
  define("ny_postbox", [...round(0, 11, 5, "lacquer"), ...round(0, 1.4, 5.4, "ink"), ...round(11, 12.4, 5.8, "lacquer"), ...round(12.4, 14, 4, "lacquer"), box([4.8, 7.6, 12.2], [11.2, 8.8, 13.3], "ink"), box([5.6, 3, 12.4], [10.4, 6.2, 13.2], "paper")]);
}

/**
 * A cord with small paper lanterns in one clean curve from a to b, along x or along z; both ends belong to it.
 * a, b: where it is tied, the height in blocks (57.25 is a quarter above the middle of block 57). sag: how far the middle hangs down.
 */
export function garland(map, a, b, { sag = 1.5, every = 3, colours = ["red", "white"] } = {}) {
  const axis = a[0] === b[0] ? "z" : "x", k = axis === "x" ? 0 : 2;
  if (a[2 - k] !== b[2 - k]) throw new Error(`a garland runs along x or z: ${a} ${b}`);
  if (a[k] > b[k]) [a, b] = [b, a];
  const n = b[k] - a[k] + 1, height = (t) => a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t);
  let lamps = 0;
  for (let i = 0; i < n; i += 1) {
    const h0 = height(i / n), h1 = height((i + 1) / n), y = Math.round((h0 + h1) / 2);
    const px = (h) => Math.round((h - y + 0.5) * 16), p0 = px(h0), p1 = px(h1), lit = (i + Math.floor(every / 2) + 1) % every === 0 && i > 0 && i < n - 1;
    const colour = colours[Math.floor(i / every) % colours.length], name = `string_${lit ? `lamps_${colour}` : "cord"}_${axis}_${p0}_${p1}`.replaceAll("-", "m");
    const at = [...a]; at[k] = a[k] + i; at[1] = y;
    const there = map.name(...at);
    if (there && !/^(icicle|string|bulbs?_)/.test(there)) { if (i > 0 && i < n - 1) throw new Error(`a garland runs through ${there} at ${at}`); continue; }
    // The cord is a thin box that is turned; along z the model is the same with x and z changed.
    const angle = (Math.atan2(p1 - p0, 16) * 180) / Math.PI, mid = (p0 + p1) / 2, half = Math.hypot(16, p1 - p0) / 2 + 0.1;
    const cord = turned(axis === "x" ? box([8 - half, mid - 0.45, 7.55], [8 + half, mid + 0.45, 8.45], "ink") : box([7.55, mid - 0.45, 8 - half], [8.45, mid + 0.45, 8 + half], "ink"), axis === "x" ? "z" : "x", axis === "x" ? angle : -angle, [8, mid, 8]);
    define(name, [cord, ...(lit ? lampion(8, mid, 8, colour) : [])]);
    map.set(...at, name);
    lamps += lit;
  }
  return lamps;
}

// Bands of roof over a stall or a gate: n blocks from `at` along the axis; `what` is stall or gate.
export function ridge(map, [x, y, z], axis, n, what) {
  for (let i = 0; i < n; i += 1) map.set(x + (axis === "x" ? i : 0), y, z - (axis === "z" ? i : 0), `roof_${what}_${i ? (i === n - 1 ? "right" : "mid") : "left"}[facing=${axis === "x" ? "south" : "east"}]`);
}
// A thing in the snow: no green spot of grass shows below it.
export const stand = (map, x, y, z, what) => { map.set(x, y, z, what); if (map.name(x, y - 1, z) === "grass_block") map.set(x, y - 1, z, "snow_block"); };
// A lantern of stone, or a small house of snow with a candle: a warm light, but not as bright as a lamp.
export const glimmer = (map, x, y, z, what, level = 11) => { stand(map, x, y, z, what); if (!map.name(x, y + 1, z)) map.set(x, y + 1, z, `light[level=${level}]`); };
export const post = (map, x, y, z, high) => { map.set(x, y, z, "roof_post_foot"); if (high > 1) map.fill([x, y + 1, z], [x, y + high - 1, z], "roof_post"); };
/**
 * A gate in the one style of the island: two posts, a beam, a little roof, a short cloth in the colour of what is behind it.
 * at: the middle of the way, its lowest free block; axis: along which the gate stands; wide: from the middle to a post; over: how far the roof comes out.
 */
export function gate(map, [x, y, z], axis, wide, cloth, over = 1) {
  const at = (k, h) => (axis === "x" ? [x + k, y + h, z] : [x, y + h, z + k]);
  for (const s of [-1, 1]) post(map, ...at(s * wide, 0), 3);
  map.fill(at(-wide, 3), at(wide, 3), `stripped_dark_oak_log[axis=${axis}]`);
  for (let k = -wide + 1; k < wide; k += 1) { map.fill(at(k, 0), at(k, 1), null); map.set(...at(k, 2), `cloth_banner_short_${cloth}[facing=${axis === "x" ? "south" : "east"}]`); }
  ridge(map, at(axis === "x" ? -wide - over : wide + over, 4), axis, (wide + over) * 2 + 1, "gate");
}
// A lamp post, two blocks high.
export const lampPost = (map, x, y, z) => { stand(map, x, y, z, "dark_oak_fence"); map.set(x, y + 1, z, "ny_lit_lamp"); };
// Pine and bamboo on both sides of a door; they go when the holidays are over.
export function kadomatsu(map, spots) {
  for (const [x, y, z, facing] of spots) {
    if (map.name(x, y, z) || !map.name(x, y - 1, z)) console.log(`  no place for the pine and bamboo at ${x}, ${y}, ${z}: ${map.name(x, y, z)} on ${map.name(x, y - 1, z)}`);
    else { if (map.name(x, y - 1, z) === "grass_block") map.set(x, y - 1, z, "snow_block"); map.festive(x, y, z, `ny_kadomatsu[facing=${facing}]`); }
  }
}
