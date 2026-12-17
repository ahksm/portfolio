// Things the game has no block model for: strings of lights, wreaths, icicles, presents, screens,
// beds and the bell (the game draws the last ones as entities). All of them use the game's textures.
// A model faces south (towards +z); [facing=...] turns it.
const SIDES = ["down", "up", "north", "south", "west", "east"];
const box = (from, to, texture, more = {}) => ({ from, to, faces: Object.fromEntries(SIDES.map((side) => [side, { texture, ...more }])) });

export const LIGHTS = { red: "red_concrete", gold: "yellow_concrete", green: "lime_concrete", blue: "light_blue_concrete", pink: "magenta_concrete", white: "white_concrete" };

export default function things(map) {
  for (const [name, texture] of Object.entries(LIGHTS)) {
    const textures = { bulb: `block/${texture}`, cap: "block/dark_oak_planks" };
    // One bulb on the side of a block (behind it).
    map.define(`bulb_${name}`, { textures, elements: [box([5.5, 5, 0], [10.5, 10, 5], "#bulb"), box([7, 10, 1], [9, 11.5, 3], "#cap")] });
  }
  // A wire with bulbs from one side of the block to the other; the number is how far it sags.
  const colours = Object.values(LIGHTS);
  for (let sag = 0; sag < 4; sag += 1) for (let first = 0; first < 3; first += 1) {
    const y = 13 - sag * 3.5;
    map.define(`bulbs_${sag}${first}`, {
      textures: { wire: "block/black_concrete", a: `block/${colours[first * 2]}`, b: `block/${colours[first * 2 + 1]}` },
      elements: [box([0, y, 7.6], [16, y + 0.8, 8.4], "#wire"), box([2.5, y - 4, 6.5], [5.5, y, 9.5], "#a"), box([10.5, y - 4, 6.5], [13.5, y, 9.5], "#b")]
    });
  }
  for (const [name, texture] of [["red", "red_concrete"], ["gold", "gold_block"], ["blue", "blue_concrete"], ["white", "quartz_block_side"]]) {
    map.define(`ball_${name}`, { textures: { ball: `block/${texture}`, cap: "block/iron_block" }, elements: [box([5, 6, 4.5], [11, 13, 11.5], "#ball"), box([4.5, 6, 5], [11.5, 13, 11], "#ball"), box([5, 5.5, 5], [11, 13.5, 11], "#ball"), box([7, 13.5, 7], [9, 16, 9], "#cap")] });
  }
  // The star on the tree: bigger than a block on purpose.
  map.define("bulb_star", { textures: { gold: "block/ochre_froglight_side" }, elements: [box([5, -3, 5], [11, 25, 11], "#gold"), box([-6, 8, 5.5], [22, 14, 10.5], "#gold"), box([5.5, 8, -6], [10.5, 14, 22], "#gold"), box([2, 5, 2], [14, 17, 14], "#gold"), box([7, 25, 7], [9, 30, 9], "#gold"), box([-10, 10, 7], [26, 12, 9], "#gold"), box([7, 10, -10], [9, 12, 26], "#gold")] });
  map.define("wreath", {
    textures: { green: "block/spruce_leaves", bow: "block/red_wool", berry: "block/gold_block" },
    elements: [
      box([3, 11, 0], [13, 14, 2], "#green", { tintindex: 0 }), box([3, 2, 0], [13, 5, 2], "#green", { tintindex: 0 }),
      box([2, 3, 0], [5, 13, 2.02], "#green", { tintindex: 0 }), box([11, 3, 0], [14, 13, 2.02], "#green", { tintindex: 0 }),
      box([6, 1.5, 0.5], [10, 4.5, 3], "#bow"), box([4, 11.5, 1.5], [5.5, 13, 2.6], "#berry"), box([10.5, 11.5, 1.5], [12, 13, 2.6], "#berry"), box([2.5, 6, 1.5], [4, 7.5, 2.6], "#bow"), box([12, 7, 1.5], [13.5, 8.5, 2.6], "#bow")
    ]
  });
  for (const [name, parts] of Object.entries({ long: [[5, 10, 5, 11], [6, 4, 6, 10], [7, -1, 7, 9]], short: [[3, 12, 6, 7], [4, 9, 6.5, 6.5], [9, 11, 9, 13], [10, 7, 10, 12]] })) {
    map.define(`icicle_${name}`, { textures: { ice: "block/packed_ice" }, elements: parts.map(([x, y, z, w], i) => box([x, y, z], [name === "long" ? w : x + 4 - i % 2 * 2, 16, name === "long" ? 16 - z : z + 4 - i % 2 * 2], "#ice")) });
  }
  for (const [name, paper, ribbon, size] of [["red", "red_wool", "yellow_wool", 6], ["green", "green_wool", "red_wool", 5], ["blue", "light_blue_wool", "white_wool", 5.5], ["gold", "yellow_wool", "red_wool", 4], ["white", "white_wool", "lime_wool", 5]]) {
    const a = 8 - size, b = 8 + size, h = size * 1.7;
    map.define(`gift_${name}`, {
      textures: { paper: `block/${paper}`, ribbon: `block/${ribbon}` },
      elements: [box([a, 0, a], [b, h, b], "#paper"), box([7, 0, a - 0.2], [9, h + 0.2, b + 0.2], "#ribbon"), box([a - 0.2, 0, 7], [b + 0.2, h + 0.2, 9], "#ribbon"), box([5, h, 7.2], [7.5, h + 2.5, 8.8], "#ribbon"), box([8.5, h, 7.2], [11, h + 2.5, 8.8], "#ribbon")]
    });
  }
  // A monitor on a desk: code, a web page, a table of numbers.
  const screen = (name, page, marks) => map.define(`screen_${name}`, {
    textures: { case: "block/black_concrete", page: `block/${page}`, ...Object.fromEntries(Object.entries({ a: "lime_concrete", b: "light_blue_concrete", c: "orange_concrete", d: "magenta_concrete", e: "gray_concrete", f: "white_concrete", g: "red_concrete", h: "green_concrete" }).map(([k, v]) => [k, `block/${v}`])) },
    elements: [box([1, 4, 7], [15, 15, 9], "#case"), box([2, 5, 9], [14, 14, 9.2], "#page"), box([7, 1, 7.5], [9, 4, 8.5], "#case"), box([5, 0, 6], [11, 1, 10], "#case"),
      ...marks.map(([x, y, w, h, t]) => box([x, y, 9.2], [x + w, y + h, 9.35], `#${t}`))]
  });
  screen("code", "gray_concrete_powder", [[3, 12, 4, 1, "d"], [4, 10.5, 3, 1, "b"], [7.5, 10.5, 4, 1, "c"], [4, 9, 6, 1, "a"], [5, 7.5, 5, 1, "f"], [3, 6, 2, 1, "d"]]);
  screen("site", "white_concrete", [[2, 12.5, 12, 1.5, "b"], [3, 8, 5, 3.5, "c"], [9, 10, 4, 1, "e"], [9, 8, 4, 1, "e"], [3, 6, 10, 1, "e"]]);
  screen("table", "white_concrete", [[2, 12.5, 12, 1.5, "h"], [3, 10.5, 10, 0.6, "e"], [3, 9, 10, 0.6, "e"], [3, 7.5, 10, 0.6, "e"], [3, 6, 10, 0.6, "e"], [6, 5.5, 0.6, 7, "e"], [10, 5.5, 0.6, 7, "e"]]);
  map.define("cup", { textures: { cup: "block/white_concrete", coffee: "block/brown_concrete", sleeve: "block/stripped_jungle_log" }, elements: [box([6, 0, 6], [10, 5, 10], "#cup"), box([5.9, 1.5, 5.9], [10.1, 3.5, 10.1], "#sleeve"), box([6.5, 5, 6.5], [9.5, 5.1, 9.5], "#coffee")] });
  for (const colour of ["red", "white", "pink", "green", "blue"]) {
    const textures = { wool: `block/${colour}_wool`, pillow: "block/white_wool", wood: "block/oak_planks" };
    map.define(`bed_${colour}_foot`, { textures, elements: [box([0, 3, 0], [16, 9, 16], "#wool"), box([0, 0, 13], [3, 3, 16], "#wood"), box([13, 0, 13], [16, 3, 16], "#wood")] });
    map.define(`bed_${colour}_head`, { textures, elements: [box([0, 3, 0], [16, 9, 16], "#wool"), box([1, 9, 1], [15, 10, 8], "#pillow"), box([0, 0, 0], [3, 3, 3], "#wood"), box([13, 0, 0], [16, 3, 3], "#wood")] });
  }
  // For the cats: cushions, posts to scratch, a bowl, fish on a plate.
  for (const [name, wool] of [["red", "red_wool"], ["blue", "light_blue_wool"], ["green", "lime_wool"], ["gold", "yellow_wool"]]) map.define(`cushion_${name}`, { textures: { wool: `block/${wool}`, rim: "block/white_wool" }, elements: [box([1, 0, 1], [15, 3, 15], "#wool"), box([1, 3, 1], [15, 5, 3], "#rim"), box([1, 3, 13], [15, 5, 15], "#rim"), box([1, 3, 3], [3, 5, 13], "#rim"), box([13, 3, 3], [15, 5, 13], "#rim")] });
  map.define("scratcher", { textures: { rope: "block/hay_block_side" }, elements: [box([4, 0, 4], [12, 16, 12], "#rope")] });
  const cod = (x, z, y = 1) => [box([x, y, z], [x + 6, y + 1.5, z + 2.5], "#fish"), box([x + 6, y, z + 0.5], [x + 8, y + 1.4, z + 2], "#tail")];
  map.define("bowl", { textures: { bowl: "block/light_blue_terracotta", fish: "block/cyan_wool", tail: "block/light_gray_wool" }, elements: [box([3, 0, 3], [13, 1, 13], "#bowl"), box([3, 1, 3], [13, 4, 4], "#bowl"), box([3, 1, 12], [13, 4, 13], "#bowl"), box([3, 1, 4], [4, 4, 12], "#bowl"), box([12, 1, 4], [13, 4, 12], "#bowl"), ...cod(4, 5), ...cod(4, 8.5, 1.5)] });
  map.define("fish", { textures: { plate: "block/white_concrete", fish: "block/orange_terracotta", tail: "block/pink_terracotta" }, elements: [box([2, 0, 3], [14, 1, 13], "#plate"), ...cod(3.5, 4), ...cod(4.5, 7), ...cod(3, 10)] });
  map.define("globe", { textures: { wood: "block/dark_oak_planks", sea: "block/blue_concrete", land: "block/green_concrete", brass: "block/gold_block" }, elements: [box([5, 0, 5], [11, 1, 11], "#wood"), box([7, 1, 7], [9, 4, 9], "#brass"), box([3, 4, 3], [13, 14, 13], "#sea"), box([2.8, 9, 5], [8, 13, 13.2], "#land"), box([8, 5, 2.8], [13.2, 8.5, 9], "#land"), box([7.5, 14, 7.5], [8.5, 16, 8.5], "#brass")] });
  // Signs without words: an arrow down, crossed out; two pickaxes.
  map.define("warning", { textures: { board: "block/white_concrete", rim: "block/red_concrete", mark: "block/black_concrete" }, elements: [box([1, 1, 7], [15, 15, 9], "#rim"), box([2.5, 2.5, 6.9], [13.5, 13.5, 9.1], "#board"), box([7, 6, 6.8], [9, 12.5, 9.2], "#mark"), box([4.5, 6, 6.8], [11.5, 7.5, 9.2], "#mark"), box([5.5, 4.8, 6.8], [10.5, 6, 9.2], "#mark"), box([7, 3.6, 6.8], [9, 4.8, 9.2], "#mark")] });
  map.define("pickaxes", { textures: { wood: "block/spruce_planks", iron: "block/iron_block", handle: "block/stripped_oak_log" }, elements: [box([-8, -2, 0], [24, 18, 1.5], "#wood"), box([7, 0, 1.5], [9, 13, 2.5], "#handle"), box([3, 12, 1.5], [13, 14.5, 2.8], "#iron"), box([0.5, 9.5, 1.5], [3.5, 12.9, 2.7], "#iron"), box([12.5, 9.5, 1.5], [15.5, 12.9, 2.7], "#iron"), box([-1, 7, 1.5], [1, 9.9, 2.6], "#iron"), box([15, 7, 1.5], [17, 9.9, 2.6], "#iron")] });
  // An armour stand with its wings folded, as tall as a visitor.
  map.define("armor_stand", { textures: { wood: "block/stripped_oak_log", base: "block/smooth_stone", wing: "block/light_gray_concrete_powder", rim: "block/purpur_block" }, elements: [box([2, 0, 2], [14, 1, 14], "#base"), box([5, 1, 7], [7, 12, 9], "#wood"), box([9, 1, 7], [11, 12, 9], "#wood"), box([4, 12, 7], [12, 14, 9], "#wood"), box([5, 14, 7.5], [6.5, 21, 8.5], "#wood"), box([9.5, 14, 7.5], [11, 21, 8.5], "#wood"), box([2, 21, 6.5], [14, 24, 9.5], "#wood"), box([7, 24, 7], [9, 30, 9], "#wood"), box([2, 4, 4.5], [7.5, 22.8, 6], "#wing"), box([8.5, 4, 4.5], [14, 22.8, 6], "#wing"), box([7, 20, 4.3], [9, 23, 6.2], "#rim"), box([1.5, 10, 4.3], [2.6, 23, 6.2], "#rim"), box([13.4, 10, 4.3], [14.5, 23, 6.2], "#rim")] });
  const bell = (side, uv, top, bottom) => ({ up: { uv: top, texture: "#top" }, down: { uv: bottom, texture: "#under" }, north: { uv, texture: side }, south: { uv, texture: side }, west: { uv, texture: side }, east: { uv, texture: side } });
  map.define("bell", {
    textures: { side: "block/bell_side", top: "block/bell_top", under: "block/bell_bottom", wood: "block/dark_oak_planks", post: "block/stone" },
    elements: [
      { from: [5, 6, 5], to: [11, 13, 11], faces: bell("#side", [1, 0, 7, 7], [1, 1, 7, 7], [1, 1, 7, 7]) }, { from: [4, 4, 4], to: [12, 6, 12], faces: bell("#side", [0, 7, 8, 9], [0, 0, 8, 8], [0, 0, 8, 8]) },
      box([2, 13, 7], [14, 15, 9], "#wood"), box([14, 0, 6], [16, 16, 10], "#post"), box([0, 0, 6], [2, 16, 10], "#post")
    ]
  });
}
