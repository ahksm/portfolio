// The built map and the player of src/player.js without a browser, for the checks of the mini-games.
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { createModelBaker } from "../src/blockmodels.js";
import { createPlayer } from "../src/player.js";
import { PASSABLE, bumpOf, modelBoxes } from "../src/world.js";

/** { cells: "x,y,z" -> { name, boxes, cube, solid }, types by state, player, camera, keys, touch } */
export async function createBody(on = {}) {
  const read = (name) => JSON.parse(readFileSync(new URL(`../assets/imported/${name}.json`, import.meta.url)));
  const data = read("world"), baker = createModelBaker(THREE), key = (x, y, z) => `${x},${y},${z}`, cells = new Map();
  baker.ingest(read("models"));
  const types = [];
  for (const { name, parts } of data.palette) {
    const tall = /_fence$|_wall$|_fence_gate$/.test(name), fluid = /^(water|lava|bubble)/.test(name), boxes = [];
    for (const { model, x, y } of fluid ? [] : parts) boxes.push(...modelBoxes(await baker.model(model), x, y, tall));
    types.push({ name, boxes: bumpOf(name) ?? boxes, cube: !bumpOf(name) && !/glass_pane$/.test(name) && boxes.some((b) => b.every((v) => Math.abs(v) === 0.5)), solid: !fluid && name !== "snow" && !PASSABLE.test(name) && !/_tulip$|fern$|^cornflower$/.test(name) });
  }
  const [cx, cy, cz] = data.center;
  for (const list of [data.blocks, data.festive]) for (const [x, y, z, p] of list) if (p < 0) cells.delete(key(x - cx, y - cy, z - cz)); else cells.set(key(x - cx, y - cy, z - cz), types[p]);
  const world = {
    nameAt: (x, y, z) => cells.get(key(x, y, z))?.name, solidAt: (x, y, z) => Boolean(cells.get(key(x, y, z))?.solid),
    boxesAt: (x, y, z) => { const type = cells.get(key(x, y, z)); return type && !type.cube ? type.boxes : undefined; }
  };
  const named = (state) => types[data.needs[state]];
  const camera = new THREE.PerspectiveCamera(), keys = new Set(), touch = { x: 0, y: 0 };
  return { cells, key, world, named, camera, keys, touch, player: createPlayer({ camera, keys, touch, world, on: { active: () => true, ...on } }) };
}
