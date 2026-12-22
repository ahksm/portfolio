// What the game draws as creatures, as blocks for building by hand on the plot (src/creative.js, work/map/93-builds.mjs):
// shulker boxes, signs, banners, a decorated pot, a conduit; the beds are in 00-blocks.mjs. Made of the game's own block
// textures. A model faces south; what hangs on a wall has its back at z = 0.
import { COLOURS, WOODS } from "../../src/creative.js";

const SIDES = ["down", "up", "north", "south", "west", "east"];
const box = (from, to, texture, sides = SIDES) => ({ from, to, faces: Object.fromEntries(sides.map((side) => [side, { texture: `#${texture}` }])) });

export default function creatures(map) {
  // The lid sits over the lower half with a dark seam between; the picture of the box is its top.
  for (const name of ["shulker_box", ...COLOURS.map((c) => `${c}_shulker_box`)]) {
    if (name === "purple_shulker_box") continue; // the game's own picture, src/world.js
    map.define(name, { textures: { shell: `block/${name}`, seam: "block/black_concrete" }, elements: [
      { from: [0, 0, 0], to: [16, 7, 16], faces: Object.fromEntries(SIDES.map((side) => [side, { texture: "#shell", uv: /up|down/.test(side) ? [0, 0, 16, 16] : [0, 9, 16, 16] }])) },
      box([0.6, 7, 0.6], [15.4, 8, 15.4], "seam", ["north", "south", "west", "east"]),
      { from: [0, 8, 0], to: [16, 16, 16], faces: Object.fromEntries(SIDES.map((side) => [side, { texture: "#shell", uv: /up|down/.test(side) ? [0, 0, 16, 16] : [0, 0, 16, 8] }])) }
    ] });
  }
  // A board without words, on a post, on a wall, or on two chains.
  for (const wood of WOODS) {
    const log = wood === "bamboo" ? "bamboo_block" : /crimson|warped/.test(wood) ? `${wood}_stem` : `${wood}_log`, textures = { board: `block/${wood}_planks`, post: `block/${log}`, plain: `block/stripped_${log}`, chain: "block/iron_chain" };
    map.define(`${wood}_sign`, { textures, elements: [box([0, 8, 7.3], [16, 16, 8.7], "board"), box([7.3, 0, 7.3], [8.7, 8, 8.7], "post")] });
    map.define(`${wood}_wall_sign`, { textures, elements: [box([0, 4.5, 0], [16, 12.5, 1.4], "board")] });
    const chain = (x) => ({ from: [x, 10, 8], to: [x + 3, 16, 8], faces: Object.fromEntries(["north", "south"].map((side) => [side, { texture: "#chain", uv: [0, 0, 3, 6] }])) });
    map.define(`${wood}_hanging_sign`, { textures, elements: [box([1, 0, 7], [15, 10, 9], "plain"), chain(2), chain(11)] });
  }
  // A pole two blocks high with a cross bar and the cloth; on a wall only the bar and the cloth, which hangs below its block.
  for (const c of COLOURS) {
    const textures = { cloth: `block/${c}_wool`, pole: "block/stripped_oak_log" };
    map.define(`${c}_banner`, { textures, elements: [box([7.3, 0, 6.6], [8.7, 28, 8], "pole"), box([1, 28, 6.6], [15, 29.4, 8], "pole"), box([1.3, 1.4, 8], [14.7, 28.4, 8.7], "cloth")] });
    map.define(`${c}_wall_banner`, { textures, elements: [box([1, 13, 0], [15, 14.4, 1.4], "pole"), box([1.3, -12, 1.4], [14.7, 13.6, 2.1], "cloth")] });
  }
  map.define("decorated_pot", { textures: { clay: "block/terracotta", rim: "block/brown_terracotta" }, elements: [box([1, 0, 1], [15, 16, 15], "clay"), box([5, 16, 5], [11, 17, 11], "rim"), box([4, 17, 4], [12, 20, 12], "clay")] });
  map.define("conduit", { textures: { shell: "block/conduit" }, elements: [box([5, 5, 5], [11, 11, 11], "shell")] });
}
