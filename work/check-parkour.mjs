// Tries every jump of the parkour (src/course.js) on the built map with the physics of src/player.js, no browser needed.
//
// Usage: node work/check-parkour.mjs [plan.json]
// A jump is tried walking and sprinting, with the key let go at different moments of the flight, and pressed on every tick
// of the run-up, each time aimed straight, 5 degrees to the left and to the right. It counts if the player still stands on
// the next block a second later. The window is how many ticks in a row (50 ms each) are good for the jump: below 3 is unfair.
import { readFileSync, writeFileSync } from "node:fs";
import * as THREE from "three";
import { createModelBaker } from "../src/blockmodels.js";
import { START, STOPS } from "../src/course.js";
import { createPlayer } from "../src/player.js";
import { PASSABLE, modelBoxes } from "../src/world.js";

const WINDOW = 3;

// ---- The world, only what the body meets ----
const read = (name) => JSON.parse(readFileSync(new URL(`../assets/imported/${name}.json`, import.meta.url)));
const data = read("world"), baker = createModelBaker(THREE), key = (x, y, z) => `${x},${y},${z}`, cells = new Map();
baker.ingest(read("models"));
const types = [];
for (const { name, parts } of data.palette) {
  const tall = /_fence$|_wall$|_fence_gate$/.test(name), fluid = /^(water|lava|bubble)/.test(name), boxes = [];
  for (const { model, x, y } of fluid ? [] : parts) boxes.push(...modelBoxes(await baker.model(model), x, y, tall));
  types.push({ name, boxes, cube: !/glass_pane$/.test(name) && boxes.some((b) => b.every((v) => Math.abs(v) === 0.5)), solid: !fluid && !PASSABLE.test(name) && !/_tulip$|fern$|^cornflower$/.test(name) });
}
const [cx, cy, cz] = data.center;
for (const list of [data.blocks, data.festive]) for (const [x, y, z, p] of list) if (p < 0) cells.delete(key(x - cx, y - cy, z - cz)); else cells.set(key(x - cx, y - cy, z - cz), types[p]);
const world = {
  nameAt: (x, y, z) => cells.get(key(x, y, z))?.name, solidAt: (x, y, z) => Boolean(cells.get(key(x, y, z))?.solid),
  boxesAt: (x, y, z) => { const type = cells.get(key(x, y, z)); return type && !type.cube ? type.boxes : undefined; }
};
const topOf = ([x, y, z]) => { const type = cells.get(key(x, y, z)); return y + (type.cube ? 0.5 : Math.max(...type.boxes.map((b) => b[4]))); };
const halfOf = ([x, y, z]) => { const type = cells.get(key(x, y, z)); return type.cube ? 0.5 : Math.max(...type.boxes.map((b) => Math.min(b[3], b[5]))); };

// ---- The player ----
const camera = new THREE.PerspectiveCamera(), keys = new Set(), touch = { x: 0, y: 0 };
const player = createPlayer({ camera, keys, touch, world, on: { active: () => true } });
const { pos, vel } = player;
const look = (dx, dz, off = 0) => { camera.rotation.set(0, Math.atan2(-dx, -dz) + off, 0, "YXZ"); camera.updateMatrixWorld(); };
const hold = (code, on) => { if (on) keys.add(code); else keys.delete(code); };
const standsOn = (stop) => player.onGround && stop.cells.some(([x, y, z]) => Math.abs(pos.x - x) < 0.82 && Math.abs(pos.z - z) < 0.82 && Math.abs(pos.y - topOf([x, y, z])) < 0.02);
const isSlime = (stop) => stop.block === "slime_block";

// The cells between which one jumps, the one that is nearer to where one comes from.
function pair(from, to) {
  let best = null;
  for (const a of from.cells) for (const b of to.cells) { const d = Math.hypot(a[0] - b[0], a[2] - b[2]); if (!best || d < best.d - 1e-6) best = { d, a, b }; }
  return best;
}
// Where the run-up starts: as far back as the blocks reach, three at most.
function runUp(from, a, dx, dz) {
  const half = halfOf(a);
  let back = Math.min(0.45, half + 0.15);
  for (const want of [1.3, 2.3, 3.2]) if (from.cells.some(([x, , z]) => Math.abs(a[0] - dx * want - x) < 0.5 && Math.abs(a[2] - dz * want - z) < 0.5)) back = want; else break;
  return [a[0] - dx * back, topOf(a) + 0.02, a[2] - dz * back];
}

// One try. plan: { sprint, letGo: ticks in the air after which W is released, back: and S pressed instead,
// press: the tick of the run-up with the jump }
function attempt(from, to, { sprint, letGo, back, press }, off, before) {
  keys.clear();
  const { a, b } = pair(from, to);
  let dx = b[0] - a[0], dz = b[2] - a[2];
  const n = Math.hypot(dx, dz) || 1; dx /= n; dz /= n;
  if (before) { if (!before()) return false; } else {
    const [x, y, z] = runUp(from, a, dx, dz);
    player.place(x + dz * off * 1.2, y, z - dx * off * 1.2);
    for (let i = 0; i < 4; i += 1) player.tick();
  }
  look(dx, dz, off);
  hold("KeyW", true); hold("ControlLeft", sprint);
  let air = -1;
  const low = Math.min(topOf(a), topOf(b)) - 3;
  for (let tick = 0; tick < 170; tick += 1) {
    if (to.ladder && player.climbing) look(to.cells[0][0] - pos.x, to.cells[0][2] - pos.z);
    hold("Space", !before && tick === press);
    if ((before || tick >= press) && ++air >= letGo && !to.ladder) { hold("KeyW", false); hold("KeyS", back && vel.x * dx + vel.z * dz > 0.02); }
    player.tick();
    if (pos.y < low) return false;
    if (isSlime(to) && pos.y - topOf(b) < 0.05 && Math.abs(pos.x - b[0]) < 0.7 && Math.abs(pos.z - b[2]) < 0.7) return true;
    if ((before || tick > press) && standsOn(to)) return stop(to);
  }
  return false;
}
// Brakes as one does, with the key for backwards, and stays.
function stop(to) {
  keys.clear();
  const fast = Math.hypot(vel.x, vel.z), dx = vel.x / (fast || 1), dz = vel.z / (fast || 1);
  for (let tick = 0; tick < 25; tick += 1) {
    if (tick < 14 && fast > 0.05) { look(dx, dz); hold("KeyS", vel.x * dx + vel.z * dz > 0.03); } else keys.clear();
    player.tick();
  }
  return standsOn(to);
}

const PLANS = [false, true].flatMap((sprint) => [99, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2].flatMap((letGo) => [false, true].map((back) => ({ sprint, letGo, back })))).filter(({ letGo, back }) => letGo < 99 || !back);
const results = [];
let last = null, bad = 0;
for (let i = 1; i < STOPS.length; i += 1) {
  const from = STOPS[i - 1], to = STOPS[i], { a, b } = pair(from, to);
  let best = { window: 0 };
  for (const plan of PLANS) {
    let before = null, presses = 24;
    if (isSlime(from)) { // it begins with the jump onto the slime
      const { plan: old, from: first } = last;
      before = () => { keys.clear(); return attempt(first, from, { ...old, press: old.press }, 0); };
      presses = 1;
    }
    let run = 0, start = 0;
    for (let press = 0; press < presses; press += 1) {
      const good = [0, -0.087, 0.087].every((off) => attempt(from, to, { ...plan, press }, off, before));
      if (good) { if (!run) start = press; run += 1; if (run > best.window) best = { window: run, plan: { ...plan, press: start + Math.floor((run - 1) / 2) } }; } else run = 0;
    }
  }
  if (isSlime(from) && best.window) best.window = 9; // nothing to press in time
  const step = `${i} ${to.checkpoint ? "checkpoint" : to.finish ? "finish" : to.block.replace(/\[.*/, "")}`;
  const gap = `${Math.max(0, Math.abs(b[0] - a[0]) - 1)}x${Math.max(0, Math.abs(b[2] - a[2]) - 1)} ${(topOf(b) - topOf(a)).toFixed(2)}`;
  if (best.window < WINDOW) bad += 1;
  console.log(`${best.window < WINDOW ? "!!" : "  "} ${step.padEnd(26)} from ${a.join(",")} to ${b.join(",")}`.padEnd(70), `gap ${gap.padEnd(10)} window ${best.window}`, best.plan ? `${best.plan.sprint ? "sprint" : "walk"}${best.plan.letGo < 99 ? `, ${best.plan.back ? "back" : "let go"} after ${best.plan.letGo}` : ""}, jump at tick ${best.plan.press}` : "");
  results.push({ ...best, to: i });
  last = { plan: best.plan ?? last?.plan, from };
}
console.log(bad ? `${bad} jumps are not fair` : `all ${results.length} jumps can be made, the narrowest window is ${Math.min(...results.map(({ window }) => window))} ticks, sprinting is needed for ${results.filter(({ plan }) => plan.sprint).length}`);
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify({ start: START, jumps: results }, null, 1));
process.exitCode = bad ? 1 : 0;
