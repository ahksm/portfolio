// Last of all: what must be seen from where one stands is cleared of branches, bulbs and balls; a post in the way is an error.
import { COUNTDOWN, HOUSES, SPAWN } from "../../src/places.js";

const EYE = 1.62, SOFT = /_leaves$|^bulb|^ball_|^vine$|^icicle/;

export default function views(map) {
  // The crowns of the two trees beside the pavilion hid the clock from the whole south of the plaza: they are bushes now.
  const low = ([x, y, z]) => y >= 53 && y <= 57 && z >= -6 && z <= -2 && ((x >= -8 && x <= -3) || (x >= 5 && x <= 12));
  for (let x = -8; x <= 12; x += 1) for (let z = -6; z <= -2; z += 1) for (let y = 53; y <= 57; y += 1) {
    const cut = () => { if (low([x, y, z]) && (SOFT.test(map.name(x, y, z) ?? "") || /^snow$/.test(map.name(x, y, z) ?? ""))) map.set(x, y, z, null); };
    cut(); map.festive(cut);
  }
  // The clock from the spawn, also a step to the side and from the foot of the stairs, and from the doors around the plaza.
  const doors = HOUSES.filter((h) => ["sorevis", "ayalito", "ironlab", "kartext"].includes(h.project)).map((h) => h.door.feet);
  const eyes = [SPAWN.feet, [SPAWN.feet[0] - 1.5, SPAWN.feet[1], SPAWN.feet[2]], [SPAWN.feet[0] + 2.5, SPAWN.feet[1], SPAWN.feet[2]], [1, 51.5, -4], [-9, 51.5, 4], ...doors].map(([x, y, z]) => [x, y + EYE, z]);
  let cut = 0;
  for (const eye of eyes) cut += clear(map, eye, COUNTDOWN);
  console.log(`  ${cut} leaves and lights out of the way of the clock`);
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
