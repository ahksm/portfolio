// What miners leave standing about: small models made of the game's own textures, as the furniture of the houses is
// (01-furniture-wa.mjs). A model faces south, its back is at z = 0; [facing=...] turns it. cup_... can be walked through,
// mine_lamp, mine_helmets and mine_stove give light (src/world.js). 89-miners.mjs puts them where people pass.
const SIDES = ["down", "up", "north", "south", "west", "east"];
const box = (from, to, texture, sides = SIDES) => ({ from, to, faces: Object.fromEntries(sides.map((side) => [side, { texture: `#${texture}` }])) });
const tilt = (element, axis, angle, origin = [8, 8, 8]) => ({ ...element, rotation: { origin, axis, angle } });
const T = {
  plank: "spruce_planks", oak: "stripped_oak_log", beam: "stripped_spruce_log", dark: "dark_oak_planks", darklog: "stripped_dark_oak_log", steel: "iron_block", iron: "anvil", soot: "polished_deepslate", black: "black_concrete",
  burlap: "mushroom_block_inside", coal: "coal_block", rawiron: "raw_iron_block", gold: "raw_gold_block", copper: "raw_copper_block", diamond: "diamond_block", paper: "sandstone_top", ink: "brown_concrete", red: "red_concrete", yellow: "yellow_terracotta",
  orange: "orange_terracotta", lit: "shroomlight", fire: "magma", brownwool: "brown_wool", white: "white_wool", green: "green_terracotta", rope: "hay_block_side", tnt: "tnt_side", tnttop: "tnt_top", brick: "bricks", clay: "terracotta", glass: "brown_terracotta", water: "blue_ice", stone: "cobblestone", bronze: "cut_copper", tub: "cyan_terracotta"
};
// A heap of lumps on a floor of its own: [texture of every lump], lying inside x, z 3..13 from height y on.
const heap = (y, what) => [[3, 0, 4, 4], [8.4, 0, 3, 4.4], [4.4, 0, 8.6, 4], [9, 0, 8.4, 3.8], [6, 2.4, 5.6, 4.6], [3.2, 1.6, 6.6, 2.6], [10.4, 2, 6.2, 2.6]].map(([x, h, z, s], i) => tilt(box([x, y + h, z], [x + s, y + h + s * 0.8, z + s], what[i % what.length]), "y", [22.5, -22.5, 0, 45, 22.5, 0, -22.5][i], [x + s / 2, y, z + s / 2]));
const crate = (h) => [ // boards with gaps between four posts
  box([1.4, 0, 1.4], [14.6, 1, 14.6], "dark"), ...[[1, 1], [13, 1], [1, 13], [13, 13]].map(([x, z]) => box([x, 0, z], [x + 2, h + 0.6, z + 2], "beam")),
  ...[1.2, 1.2 + (h - 0.4) / 3, 1.2 + ((h - 0.4) * 2) / 3].flatMap((y) => [box([3, y, 1.4], [13, y + h / 3 - 1, 2.3], "plank"), box([3, y, 13.7], [13, y + h / 3 - 1, 14.6], "plank"), box([1.4, y, 3], [2.3, y + h / 3 - 1, 13], "plank"), box([13.7, y, 3], [14.6, y + h / 3 - 1, 13], "plank")])
];
const pick = (x, z, lean) => [box([x, 1, z], [x + 1.2, 14, z + 1.2], "oak"), box([x - 4, 12.4, z - 0.1], [x + 5.2, 14, z + 1.3], "steel"), box([x - 5.4, 11.2, z], [x - 3.6, 13, z + 1.2], "steel"), box([x + 4.8, 11.2, z], [x + 6.6, 13, z + 1.2], "steel")].map((e) => tilt(e, "z", lean, [x, 1, z]));
const shovel = (x, z, lean) => [box([x, 4, z], [x + 1.1, 15, z + 1.1], "oak"), box([x - 1.2, 14.6, z], [x + 2.3, 15.6, z + 1.1], "oak"), box([x - 1.5, 0, z + 0.2], [x + 2.6, 5, z + 0.9], "steel")].map((e) => tilt(e, "z", lean, [x, 1, z]));
const mug = (x, y, z, c = "clay") => [box([x, y, z], [x + 2, y + 2.4, z + 2], c), box([x + 2, y + 0.6, z + 0.6], [x + 2.8, y + 1.8, z + 1.4], c)];

export default function furniture(map) {
  const make = (name, elements) => { const used = new Set(elements.flatMap((e) => Object.values(e.faces).map((f) => f.texture.slice(1)))); map.define(name, { textures: Object.fromEntries([...used].map((k) => [k, `block/${T[k] ?? k}`])), elements }); };
  make("mine_crate_coal", [...crate(9), ...heap(7, ["coal", "coal", "soot"])]);
  make("mine_crate_iron", [...crate(9), ...heap(7, ["rawiron", "rawiron", "stone"])]);
  make("mine_crate_gold", [...crate(9), ...heap(7, ["gold", "stone", "gold"])]);
  make("mine_crate_copper", [...crate(9), ...heap(7, ["copper", "copper", "stone"])]);
  make("mine_crate_tnt", [...crate(8), ...[[3, 3], [6.6, 3], [10.2, 3], [3, 7], [6.6, 7], [10.2, 7], [3, 10.6], [6.6, 10.6]].map(([x, z]) => box([x, 1, z], [x + 2.8, 10.6, z + 2.8], "red")), ...[[3, 3], [10.2, 3], [6.6, 7], [3, 10.6]].map(([x, z]) => box([x + 1.1, 10.6, z + 1.1], [x + 1.7, 12.4, z + 1.7], "rope"))]);
  make("mine_boxes", [ // a closed box, a smaller one on it, askew
    ...crate(8), box([1.2, 8.6, 1.2], [14.8, 9.6, 14.8], "plank"), ...[box([4, 9.6, 3], [12.4, 15.6, 11], "dark"), box([3.6, 10.4, 2.6], [12.8, 11.4, 11.4], "oak"), box([3.6, 13.6, 2.6], [12.8, 14.6, 11.4], "oak")].map((e) => tilt(e, "y", 22.5, [8, 9, 7]))
  ]);
  make("mine_sacks", [
    ...[[1, 1.4, 6.4, 9.6, 6], [8.6, 1, 6.6, 8.4, 6.4]].flatMap(([x, z, w, h, d]) => [box([x, 0, z], [x + w, h, z + d], "burlap"), box([x + 0.8, h, z + 0.8], [x + w - 0.8, h + 1, z + d - 0.8], "burlap"), box([x + w / 2 - 1, h + 1, z + d / 2 - 1], [x + w / 2 + 1, h + 2.6, z + d / 2 + 1], "rope")]),
    box([4.6, 0, 8.4], [11.4, 6.6, 14.6], "burlap"), box([5.4, 6, 9.2], [10.6, 7.6, 13.8], "coal"), tilt(box([6.4, 7, 10], [9.2, 9, 12.6], "coal"), "y", 22.5, [8, 8, 11])
  ]);
  make("mine_tools", [...pick(4, 1.6, 22.5), ...shovel(11.6, 1.6, -22.5), box([0, 9, 0], [16, 10.4, 1.2], "beam"), ...[2.6, 7.6, 12.6].map((x) => box([x, 9.4, 1.2], [x + 0.8, 10.2, 3], "iron")), box([6.6, 0, 1.6], [9.8, 3, 4.6], "steel"), box([6.2, 2.6, 1.2], [10.2, 3.4, 5], "iron")]);
  make("mine_bench", [
    box([0, 11, 1], [16, 13, 14], "plank"), ...[[0.6, 1.6], [13.4, 1.6], [0.6, 11.4], [13.4, 11.4]].map(([x, z]) => box([x, 0, z], [x + 2, 11, z + 2], "beam")), box([1, 3, 2], [15, 4, 13], "dark"), box([2.4, 4, 3.6], [7, 7.4, 9], "dark"), box([2.2, 5, 3.4], [7.2, 5.8, 9.2], "iron"), box([9.4, 4, 4], [13, 6.6, 8], "rawiron"),
    box([10.6, 13, 9.4], [14, 16, 12], "iron"), box([11.4, 13.8, 12], [13.2, 15.6, 15], "steel"), box([9.6, 14.4, 14.6], [15, 15.1, 15.2], "steel"), box([1.6, 13, 8.4], [8.4, 13.8, 9.4], "oak"), box([6.6, 13, 7.4], [8.8, 14.6, 10.4], "iron"), tilt(box([2, 13, 3.4], [9, 13.3, 5.6], "steel"), "y", 22.5, [5, 13, 4]), box([12.4, 13, 2], [14.6, 15.4, 4.2], "bronze")
  ]);
  make("mine_helmets", [ // on a board on the wall, the lamp on every one of them is on
    box([0, 9, 0], [16, 11, 1], "beam"), ...[[1.2, "yellow"], [9.2, "orange"]].flatMap(([x, c]) => [box([x + 2.4, 9.6, 1], [x + 3.2, 10.4, 2.4], "iron"), box([x, 4.8, 1], [x + 5.6, 8.6, 6], c), box([x + 0.8, 8.6, 1.4], [x + 4.8, 9.6, 5.2], c), box([x - 0.6, 4.2, 1], [x + 6.2, 5, 7.2], c), box([x + 1.8, 6, 6], [x + 3.8, 8, 7.2], "iron"), box([x + 2.1, 6.3, 7.2], [x + 3.5, 7.7, 7.6], "lit")])
  ]);
  make("mine_lamp", [box([6.6, 8, 0], [9.4, 14, 0.8], "iron"), box([7.5, 12.6, 0.8], [8.5, 13.4, 7.4], "iron"), box([7.7, 10.8, 6], [8.3, 12.8, 6.6], "iron"), box([5.8, 10, 4.2], [10.2, 10.9, 8.6], "bronze"), box([6.4, 5.4, 4.8], [9.6, 10, 8], "lit"), ...[[5.9, 4.3], [9.5, 4.3], [5.9, 7.9], [9.5, 7.9]].map(([x, z]) => box([x, 5, z], [x + 0.6, 10, z + 0.6], "iron")), box([5.6, 4.2, 4], [10.4, 5.4, 8.8], "bronze")]);
  make("mine_stove", [
    ...[[2.6, 2.6], [11.8, 2.6], [2.6, 11.8], [11.8, 11.8]].map(([x, z]) => box([x, 0, z], [x + 1.6, 2.4, z + 1.6], "iron")), box([2, 2.2, 2], [14, 12, 14], "soot"), box([1.4, 12, 1.4], [14.6, 13.2, 14.6], "iron"), box([1.6, 2, 1.6], [14.4, 3, 14.4], "iron"),
    box([4.4, 4.4, 14], [11.6, 9.8, 14.5], "fire"), ...[5.8, 7.6, 9.4].map((x) => box([x, 4.2, 14.4], [x + 0.8, 10, 14.9], "iron")), box([4, 3.8, 14], [12, 4.6, 15], "iron"), box([4, 9.6, 14], [12, 10.4, 15], "iron"), box([6, 13.2, 2.4], [10, 20, 6.4], "iron"), box([9.4, 13.2, 8], [13.4, 16, 12], "bronze"), box([10.6, 16, 9.2], [12.2, 16.8, 10.8], "iron"), box([13.2, 14.4, 9.6], [14.8, 15.2, 10.4], "bronze")
  ]);
  make("mine_pipe", [box([6, 4, 2.4], [10, 16, 6.4], "iron"), box([5.6, 9, 2], [10.4, 10.2, 6.8], "soot")]);
  make("mine_table", [
    box([0.6, 10, 0.6], [15.4, 11.4, 15.4], "plank"), box([6.6, 0, 6.6], [9.4, 10, 9.4], "beam"), box([3, 0, 7], [13, 1.2, 9], "beam"), box([7, 0, 3], [9, 1.2, 13], "beam"), ...mug(3, 11.4, 10), ...mug(11, 11.4, 4, "green"), box([6.8, 11.4, 6.8], [9.2, 13.6, 9.2], "white"), box([7.6, 13.6, 7.6], [8.4, 14.8, 8.4], "lit"),
    ...[[2.6, 3, 22.5], [5.4, 2.4, 0], [10.6, 10.6, -22.5], [4.6, 13, 0]].map(([x, z, a]) => tilt(box([x, 11.4, z], [x + 1.8, 11.6, z + 2.4], "paper"), "y", a, [x + 1, 11, z + 1]))
  ]);
  make("mine_stool", [box([3.4, 7, 3.4], [12.6, 8.6, 12.6], "plank"), ...[[4, 4], [10.4, 4], [4, 10.4], [10.4, 10.4]].map(([x, z]) => box([x, 0, z], [x + 1.6, 7, z + 1.6], "beam")), box([4.6, 3, 4.6], [11.4, 3.8, 11.4], "dark")]);
  make("mine_shelf", [ // on the wall: oil, bottles, a book, tins
    ...[2, 9.4].flatMap((y) => [box([0.4, y, 0], [15.6, y + 1, 5.4], "plank"), box([2, y - 2, 0], [3, y, 4], "beam"), box([13, y - 2, 0], [14, y, 4], "beam")]),
    ...[[1.4, 3, 2.2, 4, "green"], [4.4, 3, 1.8, 3, "bronze"], [7, 3, 2.6, 4.6, "glass"], [11, 3, 3, 2.4, "red"], [1.6, 10.4, 3.4, 2.6, "clay"], [6, 10.4, 1.2, 4.4, "ink"], [7.4, 10.4, 1.2, 4, "red"], [8.8, 10.4, 1.2, 4.6, "green"], [11.6, 10.4, 2.4, 3.6, "bronze"]].map(([x, y, w, h, c]) => box([x, y, 1.2], [x + w, y + h, 1.2 + min(w, 3)], c))
  ]);
  make("cup_mine_map", [ // the plan of the tunnels
    box([-2, 1, 0], [18, 15, 0.8], "beam"), box([-1, 2, 0.8], [17, 14, 1], "paper"), ...[[1, 10, 8, 0.7], [8.3, 4, 0.7, 6.7], [8.3, 4, 6.6, 0.7], [3.4, 5.6, 0.7, 4.8], [14.2, 4, 0.7, 7], [11, 10.6, 4, 0.7], [1.6, 5.6, 2, 0.7]].map(([x, y, w, h]) => box([x, y, 1], [x + w, y + h, 1.15], "ink")),
    ...[[1, 10, "red"], [14, 10.4, "red"], [8, 3.8, "green"], [3, 5.2, "yellow"]].map(([x, y, c]) => box([x, y, 1], [x + 1.4, y + 1.4, 1.8], c))
  ]);
  make("mine_winch", [ // a drum over a shaft, a bucket on its rope
    ...[0.4, 13.6].flatMap((x) => [tilt(box([x, 0, 7], [x + 2, 19, 9], "beam"), "x", 22.5, [8, 17, 8]), tilt(box([x, 0, 7], [x + 2, 19, 9], "beam"), "x", -22.5, [8, 17, 8])]), box([-1.4, 14.6, 7.2], [17.4, 16.2, 8.8], "iron"), box([2.6, 13, 5.6], [13.4, 17.8, 10.4], "oak"), box([5, 12.6, 5.2], [11, 18.2, 10.8], "rope"),
    box([17, 11, 7.4], [18, 16, 8.6], "iron"), box([17, 11, 7.4], [21, 12.2, 8.6], "oak"), box([7.6, 8, 10.2], [8.4, 14, 11], "rope"), box([5.6, 2.6, 8], [10.4, 7.6, 12.8], "steel"), box([6.2, 7, 8.6], [9.8, 7.7, 12.2], "coal"), box([5.2, 6.8, 7.6], [10.8, 7.4, 13.2], "iron")
  ]);
  make("mine_barrow", [
    ...[3, 12].map((x) => tilt(box([x, 5, -3], [x + 1.2, 6.2, 18], "oak"), "x", -22.5, [8, 5.6, 14])), box([3.6, 6, 4], [12.4, 7, 14], "plank"), box([2.6, 7, 3], [3.8, 11, 15], "plank"), box([12.4, 7, 3], [13.6, 11, 15], "plank"), box([3.6, 7, 13.8], [12.6, 10.6, 15], "plank"), box([3.6, 7, 3], [12.6, 10.6, 4.2], "plank"),
    box([7.2, 0, 14.6], [8.8, 5.6, 20.2], "soot"), box([7, 2, 16.6], [9, 3.6, 18.2], "steel"), ...[3.2, 11.8].map((x) => box([x, 0, 4], [x + 1, 6, 5], "beam")), ...heap(7.2, ["copper", "stone", "rawiron"])
  ]);
  make("mine_plunger", [ // the box one presses, its wire, a bundle beside it
    box([4, 0, 3], [12, 7, 10], "red"), box([3.6, 6.6, 2.6], [12.4, 7.6, 10.4], "dark"), box([7.4, 7.6, 5.9], [8.6, 13, 7.1], "steel"), box([4.4, 13, 5.8], [11.6, 14.2, 7.2], "oak"), box([5.4, 2.4, 10], [10.6, 5, 10.3], "yellow"), box([6, 0, 10.4], [6.6, 0.5, 16], "black"), box([9.4, 0, 10.4], [10, 0.5, 13], "black"), box([9.4, 0, 13], [16, 0.5, 13.6], "black")
  ]);
  make("mine_buckets", [...[[2, 3, 6.4, "water"], [9, 7.4, 5.4, "coal"]].flatMap(([x, z, s, c]) => [box([x, 0, z], [x + s, s * 0.95, z + s], "steel"), box([x - 0.4, s * 0.95 - 1, z - 0.4], [x + s + 0.4, s * 0.95, z + s + 0.4], "iron"), box([x + 0.5, s * 0.95, z + 0.5], [x + s - 0.5, s * 0.95 + 0.15, z + s - 0.5], c), tilt(box([x - 0.2, s * 0.95, z + s / 2 - 0.3], [x + s + 0.2, s * 0.95 + 0.6, z + s / 2 + 0.3], "iron"), "x", 22.5, [x, s * 0.95, z + s / 2])])]);
  make("cup_mine_rope", [...[[2.4, 0, 9], [3, 1.4, 7.8], [2.6, 2.8, 8.6]].flatMap(([a, y, w]) => [box([a, y, a], [a + w, y + 1.4, a + 2], "rope"), box([a, y, a + w - 2], [a + w, y + 1.4, a + w], "rope"), box([a, y, a + 2], [a + 2, y + 1.4, a + w - 2], "rope"), box([a + w - 2, y, a + 2], [a + w, y + 1.4, a + w - 2], "rope")]), box([11, 0, 11], [12.4, 0.8, 15.6], "rope")]);
  make("mine_timber", [0, 1, 2].flatMap((row) => Array.from({ length: 4 - row }, (_, i) => box([1 + row * 1.8 + i * 3.6, row * 3.4, 0], [4.4 + row * 1.8 + i * 3.6, row * 3.4 + 3.4, 16], (i + row) % 2 ? "beam" : "darklog"))));
  const cot = (pillow) => [box([1, 4, 0], [15, 6, 16], "dark"), ...[1, 13].map((x) => box([x, 0, pillow ? 0.4 : 13.6], [x + 2, pillow ? 11 : 8, pillow ? 2.4 : 15.6], "beam")), box([1.6, 6, 0], [14.4, 8, 16], "white"), pillow ? box([3, 8, 2.6], [13, 10, 7], "white") : box([1.2, 6.6, 12.6], [14.8, 8.8, 15.2], "burlap"), box([1.2, 5.6, pillow ? 8 : 0], [14.8, 8.8, pillow ? 16 : 12.6], "brownwool"), ...(pillow ? [box([1, 8, 0.6], [15, 10.6, 1.8], "dark")] : [])];
  make("mine_cot_head", cot(true)); make("mine_cot_foot", cot(false));
  for (const [kind, what] of [["coal", ["coal", "soot"]], ["gold", ["gold", "stone"]], ["gems", ["stone", "diamond", "stone"]]]) make(`mine_tub_${kind}`, [
    box([1, 4, 0], [15, 5.4, 16], "iron"), box([1, 5, 0], [2.4, 13, 16], "tub"), box([13.6, 5, 0], [15, 13, 16], "tub"), box([2.4, 5, 0], [13.6, 13, 1.4], "tub"), box([2.4, 5, 14.6], [13.6, 13, 16], "tub"), ...[0, 15.6].map((z) => box([7, 5, z], [9, 13, z + 0.5], "iron")), box([0.6, 12, -0.4], [15.4, 13.2, 0.8], "iron"), box([0.6, 12, 15.2], [15.4, 13.2, 16.4], "iron"), box([0.6, 12, 0.8], [1.8, 13.2, 15.2], "iron"), box([14.2, 12, 0.8], [15.4, 13.2, 15.2], "iron"),
    ...[[0.8, 2], [13.8, 2], [0.8, 10.4], [13.8, 10.4]].flatMap(([x, z]) => [box([x, 0, z], [x + 1.4, 4, z + 3.6], "soot"), box([x - 0.2, 1.4, z + 1.2], [x + 1.6, 2.6, z + 2.4], "steel")]), box([2.4, 9, 1.4], [13.6, 10.4, 14.6], what[0]), ...heap(10.2, what)
  ]);
}
const { min } = Math;
