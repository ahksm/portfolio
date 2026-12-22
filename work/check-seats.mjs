// Lists every seat of the built map by the rules of src/seats.js, by place, and the ones that are not right: a seat whose
// sitter would have a block in the body, or no free place beside it to stand up to.
//
// Usage: node work/check-seats.mjs [--all]       (after node work/build-map.mjs)
// --all prints every seat with its height and the way it faces; without it, the count per place and per kind.
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { createModelBaker } from "../src/blockmodels.js";
import { REGIONS } from "../src/places.js";
import { SEATS, seatAt } from "../src/seats.js";
import { PASSABLE, bumpOf, modelBoxes } from "../src/world.js";

const read = (name) => JSON.parse(readFileSync(new URL(`../assets/imported/${name}.json`, import.meta.url)));
const data = read("world"), baker = createModelBaker(THREE), key = (x, y, z) => `${x},${y},${z}`, cells = new Map();
baker.ingest(read("models"));
const types = [];
for (const { name, props, parts } of data.palette) {
  const tall = /_fence$|_wall$|_fence_gate$/.test(name), fluid = /^(water|lava|bubble)/.test(name), boxes = [];
  for (const { model, x, y } of fluid ? [] : parts) boxes.push(...modelBoxes(await baker.model(model), x, y, tall));
  types.push({ name, props: props ?? {}, boxes: bumpOf(name) ?? boxes, cube: !bumpOf(name) && !/glass_pane$/.test(name) && boxes.some((b) => b.every((v) => Math.abs(v) === 0.5)), solid: !fluid && !PASSABLE.test(name) && !/_tulip$|fern$|^cornflower$/.test(name) });
}
const [cx, cy, cz] = data.center;
for (const list of [data.blocks, data.festive]) for (const [x, y, z, p] of list) if (p < 0) cells.delete(key(x - cx, y - cy, z - cz)); else cells.set(key(x - cx, y - cy, z - cz), types[p]);
const world = {
  nameAt: (x, y, z) => cells.get(key(x, y, z))?.name, propsAt: (x, y, z) => cells.get(key(x, y, z))?.props ?? {},
  solidAt: (x, y, z) => Boolean(cells.get(key(x, y, z))?.solid),
  boxesAt: (x, y, z) => { const type = cells.get(key(x, y, z)); return type && !type.cube ? type.boxes : undefined; },
  outlineAt: (x, y, z) => { const type = cells.get(key(x, y, z)); return type && type.boxes.length ? type.boxes : null; }
};

const FULL = [[-0.5, -0.5, -0.5, 0.5, 0.5, 0.5]];
const hits = (x0, y0, z0, x1, y1, z1, skip) => {
  for (let x = Math.round(x0); x <= Math.round(x1); x += 1) for (let y = Math.round(y0) - 1; y <= Math.round(y1); y += 1) for (let z = Math.round(z0); z <= Math.round(z1); z += 1) {
    if (skip === key(x, y, z) || !world.solidAt(x, y, z)) continue;
    for (const [a, b, c, d, e, f] of world.boxesAt(x, y, z) ?? FULL) if (x0 < x + d && x1 > x + a && y0 < y + e && y1 > y + b && z0 < z + f && z1 > z + c) return key(x, y, z);
  }
  return null;
};
// A free place to stand next to the seat, as src/features/sit.js looks for one.
function standUp([x, y, z]) {
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) for (const dy of [0, 1, -1]) {
    const fx = x + dx, fy = y + dy, fz = z + dz;
    if (!world.solidAt(fx, fy - 1, fz)) continue;
    const top = fy - 1 + Math.max(...(world.boxesAt(fx, fy - 1, fz) ?? FULL).map((b) => b[4]));
    if (top - y > 1.1 || !hits(fx - 0.3, top + 0.01, fz - 0.3, fx + 0.3, top + 1.8, fz + 0.3)) return true;
  }
  return false;
}

const all = process.argv.includes("--all"), byPlace = new Map(), byName = new Map(), bad = [];
for (const [id, type] of cells) {
  if (!SEATS.some(({ name }) => name.test(type.name))) continue;
  const [x, y, z] = id.split(",").map(Number), seat = seatAt(world, x, y, z);
  if (!seat) continue;
  const place = REGIONS.find(({ from, to }) => x >= from[0] && x <= to[0] && y >= from[1] && y <= to[1] && z >= from[2] && z <= to[2])?.id ?? "outside";
  byPlace.set(place, (byPlace.get(place) ?? 0) + 1);
  byName.set(type.name, (byName.get(type.name) ?? 0) + 1);
  const [fx, fy, fz] = seat.feet, hip = seat.top;
  // The body of one who sits: from the hips up, and the legs forward at the height of the hips.
  const inside = hits(fx - 0.2, hip + 0.05, fz - 0.2, fx + 0.2, hip + 1.15, fz + 0.2, id);
  if (inside) bad.push(`${id} ${type.name}: a block in the body at ${inside} (${world.nameAt(...inside.split(",").map(Number))})`);
  else if (!standUp([x, y, z])) bad.push(`${id} ${type.name}: nowhere to stand up`);
  if (all) console.log(`${place.padEnd(12)} ${id.padEnd(13)} ${type.name.padEnd(28)} feet ${fy.toFixed(2)} ${seat.yaw === null ? "as one looks" : `yaw ${Math.round((seat.yaw * 180) / Math.PI)}`}${seat.look ? " at the screen" : ""}`);
}
const list = (map) => [...map].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(", ");
console.log(`${[...byPlace.values()].reduce((a, b) => a + b, 0)} seats.\nBy place: ${list(byPlace)}\nBy kind: ${list(byName)}`);
console.log(bad.length ? `${bad.length} not right:\n${bad.join("\n")}` : "0 seats that are not right");
