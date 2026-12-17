// Last of all: what must be seen from where one stands is cleared of branches, bulbs and balls.
import { BIRTHDAY, COUNTDOWN, SPAWN, WARPS } from "../../src/places.js";

const EYE = 1.62, SOFT = /_leaves$|^bulb|^ball_|^vine$|^icicle/;

export default function views(map) {
  const eyes = [SPAWN.feet, WARPS.find(({ id }) => id === "owner").feet].map(([x, y, z]) => [x, y + EYE, z]);
  let cut = 0;
  for (const board of [COUNTDOWN, BIRTHDAY]) for (const eye of eyes) cut += clear(map, eye, board);
  console.log(`  ${cut} leaves and lights out of the way of the countdowns`);
}

function clear(map, eye, { at: [cx, cy, cz], width, height }) {
  let cut = 0;
  const rim = cz + 0.6; // the lights on the frame stay
  for (let i = 0; i <= width * 4; i += 1) for (let j = 0; j <= height * 4; j += 1) {
    const to = [cx - width / 2 + i / 4, cy - height / 2 + j / 4, rim], n = Math.ceil(Math.hypot(...to.map((v, k) => v - eye[k])) * 8);
    for (let k = 0; k < n; k += 1) {
      const p = eye.map((v, a) => Math.round(v + ((to[a] - v) * k) / n));
      if (SOFT.test(map.name(...p) ?? "")) { map.set(...p, null); cut += 1; }
      // A decoration may stand in the place of a real block or on its own.
      map.festive(() => { if (SOFT.test(map.name(...p) ?? "")) { map.set(...p, null); cut += 1; } });
    }
  }
  return cut;
}
