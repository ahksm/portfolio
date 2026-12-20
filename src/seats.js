// What can be sat on, and how one sits there (src/features/sit.js does the sitting).
//
// Furniture counts by the name of its model (work/map/01-*.mjs and the models a map file defines): the table below. A new
// kind of seat is one more line here, or a name with seat, chair, armchair, sofa, couch, bench, pew, zabuton or stool in
// it; every cushion_ is one, so the seats of the cinema (cushion_cinema) count whatever the room becomes. Stairs are a seat
// only where they stand as a bench: the low side free for the legs, nothing one could step onto behind them, and not one
// step of a flight; in the cinema every flat stair is a seat. A map file can say it outright with [seat=true] or
// [seat=false] on a stair or a slab.
import { CINEMA } from "./places.js";

// face: "model" looks where the model looks ([facing], south without one); "stairs" away from the high back of a stair;
// "across" to one of the two long sides of a bench, where a fire or a table is; "any" to a table, a fire or a koto beside
// it, else [facing] if the map gives one, else the way one already looked. ahead: how far the hips are from the middle
// of the block towards the front, so that the back of a stair does not go through the body.
export const SEATS = [
  { name: /^cushion_/, face: "any" }, // zabuton at low tables, in the theatre, the pavilion, the cat café and the cinema; _low, _mat
  { name: /^(wa_|mine_)?stool(_mat|_low)?$/, face: "any" },
  { name: /^ny_bench_(left|mid|right)$/, face: "across" },
  { name: /^(cloth_wa_chair|barber_chair)$/, face: "model" },
  // Whatever the next rooms call their seats; mine_bench is a workbench with tools on it.
  { name: /^(?!mine_bench)(\w+_)?(seat|seats|chair|armchair|sofa|couch|bench|pew|zabuton|stool)(_\w+)?$/, face: "model" },
  { name: /_stairs$/, face: "stairs", ahead: 0.2, stair: true },
  { name: /_slab$/, face: "any", marked: true } // only with [seat=true]
];

// What one sits facing when the seat itself has no front: low tables, a bar, a desk, a fire, a koto, an easel, a screen.
const FOCUS = /^(wa_table|chabudai_|kotatsu_|wa_koto|wa_bar|mine_table|easel|(soul_)?campfire|screen_|wa_taiko|taiko)/;
const DIRS = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] };
const SIDES = Object.values(DIRS);
const FULL = [[-0.5, -0.5, -0.5, 0.5, 0.5, 0.5]];
export const HIPS = 0.7; // from the feet to the hips of the body: 12 pixels of the legs at 15/16 (poses.js)
export const EYES = 0.92; // from the hips up to the eyes: 1.62 - HIPS

const inside = ([[x0, y0, z0], [x1, y1, z1]], x, y, z) => x >= Math.min(x0, x1) && x <= Math.max(x0, x1) && y >= Math.min(y0, y1) && y <= Math.max(y0, y1) && z >= Math.min(z0, z1) && z <= Math.max(z0, z1);
export const inCinema = (x, y, z) => Boolean(CINEMA?.box && inside(CINEMA.box, x, y, z));
const yawOf = (dx, dz) => Math.atan2(-dx, -dz); // the turn of the camera that looks that way
const topOf = (boxes) => Math.max(...boxes.map((b) => b[4]));
const isFocus = (world, x, y, z) => {
  const name = world.nameAt(x, y, z) ?? "";
  return FOCUS.test(name) || (/_slab$/.test(name) && world.propsAt(x, y, z).type === "top"); // a slab up high is a desk
};
const flat = (props) => (props.half ?? "bottom") === "bottom" && (props.shape ?? "straight") === "straight";

// A place a foot would go on: solid, not higher than a block (no fence), with room for a body above it.
function step(world, x, y, z) {
  if (!world.solidAt(x, y, z)) return false;
  const top = topOf(world.boxesAt(x, y, z) ?? FULL);
  return top > -0.05 && top <= 0.55 && !world.solidAt(x, y + 1, z) && !world.solidAt(x, y + 2, z);
}
// Whether a stair is meant to be sat on: it stands on something, the legs have room before it, and it is no step of a
// flight or a slope: the next step is not behind it and up, nor a landing level with it, nor is the step before it lower down in front.
function bench(world, x, y, z, props) {
  const [bx, bz] = DIRS[props.facing ?? "north"], fx = x - bx, fz = z - bz;
  if (!world.solidAt(x, y - 1, z)) return false;
  if (world.solidAt(fx, y, fz) && !world.boxesAt(fx, y, fz)) return false; // the legs into a wall
  if (!world.solidAt(fx, y, fz) && !world.solidAt(fx, y - 1, fz)) return false; // nothing under the feet: the eaves of a roof
  if (step(world, x + bx, y + 1, z + bz) || step(world, x + bx, y, z + bz)) return false;
  // Rows of the same stair one above the other are a flight or a roof, whatever is over them.
  const same = (cx, cy, cz) => /_stairs$/.test(world.nameAt(cx, cy, cz) ?? "") && (world.propsAt(cx, cy, cz).facing ?? "north") === (props.facing ?? "north");
  return !same(fx, y - 1, fz) && !same(x + bx, y + 1, z + bz);
}

/**
 * The seat at a block, or null: { feet: [x, y, z] of the one who sits, top: the height of the seat, yaw: the turn of the
 * view (null: as one looks), pitch, look: [x, y, z] to look at or null, front: [dx, dz] or null, kind, name }.
 * near: the yaw one looks now, to choose between two tables.
 */
export function seatAt(world, x, y, z, near = 0) {
  const name = world.nameAt(x, y, z);
  if (!name) return null;
  const kind = SEATS.find((one) => one.name.test(name));
  if (!kind) return null;
  const props = world.propsAt(x, y, z), cinema = inCinema(x, y, z);
  if (props.seat === "false" || (kind.marked && props.seat !== "true")) return null;
  if (kind.stair && !(flat(props) && (props.seat === "true" || cinema || bench(world, x, y, z, props)))) return null;
  if (/_slab$/.test(name) && (props.type ?? "bottom") !== "bottom") return null;

  // Which way: the front of the model, away from the back of a stair, or to what stands beside it.
  const own = DIRS[props.facing] ?? null;
  let front = kind.face === "model" ? own ?? DIRS.south : kind.face === "stairs" ? (own ? [-own[0], -own[1]] : null) : null;
  let look = null;
  if (cinema && CINEMA.screen) { // everybody in a cinema looks at the screen
    look = [...CINEMA.screen.at];
    if (!front) front = Math.abs(look[0] - x) > Math.abs(look[2] - z) ? [Math.sign(look[0] - x), 0] : [0, Math.sign(look[2] - z)];
  }
  if (!front) {
    const f = own ?? DIRS.south, ways = kind.face === "across" ? [f, [-f[0], -f[1]]] : SIDES;
    let best = null;
    for (let d = 1; d <= (kind.face === "across" ? 3 : 2) && !best; d += 1) {
      for (const [dx, dz] of ways) {
        const there = [x + dx * d, y, z + dz * d];
        // A table beside it, or a fire one block further off; a bench looks across to either.
        if (!(d === 1 || kind.face === "across" ? isFocus(world, ...there) : /^(soul_)?campfire/.test(world.nameAt(...there) ?? ""))) continue;
        const off = Math.abs(Math.atan2(Math.sin(yawOf(dx, dz) - near), Math.cos(yawOf(dx, dz) - near)));
        if (!best || off < best.off) best = { dx, dz, off };
      }
    }
    front = best ? [best.dx, best.dz] : kind.face === "across" ? f : own;
  }

  // How high: the top of the model where the hips go, from its boxes.
  const ahead = (front && kind.ahead) || 0, hx = front ? front[0] * ahead : 0, hz = front ? front[1] * ahead : 0;
  const boxes = world.outlineAt(x, y, z);
  if (!boxes?.length) return null;
  let top = -Infinity, highest = -Infinity;
  for (const [x0, , z0, x1, y1, z1] of boxes) {
    highest = Math.max(highest, y1);
    if (hx >= x0 - 0.01 && hx <= x1 + 0.01 && hz >= z0 - 0.01 && hz <= z1 + 0.01) top = Math.max(top, y1);
  }
  if (top === -Infinity) top = highest;
  top += y;

  // Room for the body and the head over the hips: nothing solid there, whatever the seat's own back and arms are.
  const W = 0.2;
  for (let cy = y + 1; cy <= Math.round(top + 1.2); cy += 1) {
    if (!world.solidAt(x, cy, z)) continue;
    const clash = (world.boxesAt(x, cy, z) ?? FULL).some(([x0, y0, z0, x1, y1, z1]) => cy + y0 < top + 1.15 && cy + y1 > top + 0.05 && x0 < hx + W && x1 > hx - W && z0 < hz + W && z1 > hz - W);
    if (clash) return null;
  }
  const feet = [x + hx, top - HIPS, z + hz];
  const yaw = look ? yawOf(look[0] - feet[0], look[2] - feet[2]) : front ? yawOf(front[0], front[1]) : null;
  const pitch = look ? Math.atan2(look[1] - (top + EYES), Math.hypot(look[0] - feet[0], look[2] - feet[2])) : 0;
  return { feet, top, yaw, pitch, look, front, kind: kind.face, name };
}
