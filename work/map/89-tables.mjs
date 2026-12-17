// The wood behind the tables of the mini-games (TABLES in src/places.js): whole blocks in the wall they hang on.
import { TABLES } from "../../src/places.js";
const BACK = { 0: [0, -1], 90: [1, 0], 180: [0, 1], 270: [-1, 0] };

export default function tables(map) {
  for (const { at: [x, y, z], yaw, width, height } of Object.values(TABLES)) {
    const [dx, dz] = BACK[yaw], bx = Math.round(x + dx * 0.51), bz = Math.round(z + dz * 0.51);
    for (let u = -(width - 1) / 2; u <= (width - 1) / 2; u += 1) for (let h = 0; h < height; h += 1) map.set(bx + (dx ? 0 : u), Math.round(y - (height - 1) / 2) + h, bz + (dx ? u : 0), `stripped_dark_oak_log[axis=${dx ? "z" : "x"}]`);
  }
}
