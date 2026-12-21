// Falls through every level of the dropper (src/dropper-levels.js) with the physics of the player, no browser needed.
//
// Usage: node work/check-dropper.mjs
// A hand steers with four keys towards the middle of the next hole. It sees the hole late and aims badly, worse from
// hand to hand; a level is fair if a hand with a quarter of a second of reaction still gets through almost every time.
import { LEVELS } from "../src/dropper-levels.js";
import { DROPPER } from "../src/places.js";
import { createBody } from "./physics-world.mjs";

const { cells, key, named, world, player, camera, keys } = await createBody();
const { pos, vel } = player, [[X0, Y0, Z0], [X1, , Z1]] = DROPPER.shaft;
let seed = 7;
const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;

function hang(rings) {
  const put = [];
  for (const { y, art } of rings) {
    const queue = [[(X0 + X1) / 2, (Z0 + Z1) / 2]], seen = new Set();
    while (queue.length) {
      const [x, z] = queue.pop(), id = key(x, y, z);
      if (seen.has(id) || x < X0 || x > X1 || z < Z0 || z > Z1 || world.solidAt(x, y, z)) continue;
      seen.add(id);
      if (art[z - Z0][x - X0] !== ".") put.push(id);
      queue.push([x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]);
    }
  }
  for (const id of put) cells.set(id, named("green_wool"));
  return () => put.forEach((id) => cells.delete(id));
}
const middle = ({ art }) => {
  let n = 0, sx = 0, sz = 0;
  art.forEach((row, j) => [...row].forEach((c, i) => { if (c === ".") { n += 1; sx += i + X0; sz += j + Z0; } }));
  return [sx / n, sz / n];
};

// late: ticks until the hand reacts to the next hole, sloppy: blocks its aim is off. Returns ticks of the fall, or null.
function fall({ rings, fall: fastest, air }, late, sloppy) {
  player.air = air;
  player.place(DROPPER.start[0] + random() * 0.6, DROPPER.start[1], DROPPER.start[2]);
  camera.rotation.set(0, 0, 0, "YXZ"); camera.updateMatrixWorld(); // to the north
  let seen = 0, aim = null, next = -1;
  for (let tick = 0; tick < 400; tick += 1) {
    keys.clear();
    const ring = rings.findIndex(({ y }) => pos.y > y - 0.5);
    if (ring !== next) { next = ring; seen = tick + late; }
    if (tick === seen) aim = (ring >= 0 ? middle(rings[ring]) : [DROPPER.water[0], DROPPER.water[2]]).map((v) => v + random() * sloppy);
    if (pos.y > 45.2) keys.add("KeyW"); else if (aim) {
      const dx = aim[0] - pos.x - vel.x * 5, dz = aim[1] - pos.z - vel.z * 5;
      if (dx > 0.25) keys.add("KeyD"); if (dx < -0.25) keys.add("KeyA"); if (dz > 0.25) keys.add("KeyS"); if (dz < -0.25) keys.add("KeyW");
    }
    player.tick();
    if (pos.y < 44.9) vel.y = Math.max(vel.y, -fastest);
    if (player.inWater && pos.y < Y0 + 1) return tick;
    if (player.onGround && pos.y < 44 && pos.y > Y0) return null;
  }
  return null;
}
let bad = 0;
for (const level of LEVELS) {
  const clear = hang(level.rings), row = [];
  for (const [late, sloppy] of [[2, 0.2], [5, 0.5], [8, 0.8], [11, 1.1]]) {
    let through = 0, ticks = 0;
    for (let i = 0; i < 100; i += 1) { const time = fall(level, late, sloppy); if (time !== null) { through += 1; ticks += time; } }
    row.push(`${late * 50} ms: ${through} %`);
    if (late === 5 && through < 95) bad += 1;
    if (late === 2) row.unshift(`${(ticks / Math.max(1, through) / 20).toFixed(1)} s`);
  }
  clear();
  console.log(level.name.en.padEnd(14), row.join(", "));
}
process.exitCode = bad ? 1 : 0;
