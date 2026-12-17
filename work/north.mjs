// The northern quarter (the anime club, the igloo, the snowball range) was moved away from the middle of the
// island to make room for the winter square. The files before 82-north.mjs still build it where it used to be:
// they get their places through `old` below and 82-north.mjs moves the result. src/places.js knows only the new places.
import * as places from "../src/places.js";

export const BY = 16; // blocks to the north
export const SEAM = -18; // the last row that moved, in old coordinates
export const FLOOR = 47; // what is lower stays: the rock and the mine
export const EAST = 20;
// The western border runs along the eaves between the club and the studio.
export const west = (z) => (z <= -26 ? -14 : z === -25 ? -13 : z === -24 ? -12 : z === -23 ? -11 : z === -22 ? -10 : -9);

export const inNorth = (x, y, z) => y >= FLOOR - 0.5 && z < SEAM + 1 && x > west(Math.round(z)) - 0.6 && x < EAST + 0.6;
// Empty ground that came in between, in new coordinates.
export const between = (x, y, z) => y >= FLOOR - 0.5 && z < SEAM + 1 && z >= SEAM - BY + 1 && x > west(Math.round(z)) - 0.6 && x < EAST + 0.6;

const point = (v) => Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === "number");
function back(v) {
  if (point(v)) return v[2] < SEAM - BY + 1 && inNorth(v[0], v[1], v[2] + BY) ? [v[0], v[1], v[2] + BY] : v;
  if (Array.isArray(v)) return v.map(back);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, back(x)]));
  return v;
}
// The places as they were before the move. Presents and lucky blocks on the new square are not there: 84-square.mjs.
const away = (p) => !between(...(Array.isArray(p) ? p : p.at));
export const old = { ...Object.fromEntries(Object.entries(places).map(([name, value]) => [name, back(value)])), PRESENTS: back(places.PRESENTS.filter(away)), LUCKY: back(places.LUCKY.filter(away)) };
