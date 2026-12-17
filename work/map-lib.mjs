// Helpers for the files in work/map/.
const STEP = { north: [0, 0, -1], south: [0, 0, 1], west: [-1, 0, 0], east: [1, 0, 0] };
export const OPPOSITE = { north: "south", south: "north", west: "east", east: "west" };
const LEFT = { north: "west", west: "south", south: "east", east: "north" };
export const YAW = { south: 0, west: 90, north: 180, east: 270 };
export { STEP };

// The same "random" number, 0..1, for a place every time the map is built.
export function chance(x, y = 0, z = 0, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647 + salt * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// blend({ stone: 5, andesite: 2 }) -> a state for a place, mixed by weight.
export function blend(weights, salt = 0) {
  const list = Object.entries(weights), sum = list.reduce((s, [, w]) => s + w, 0);
  return (x, y, z) => {
    let r = chance(x, y, z, salt) * sum;
    for (const [state, w] of list) { r -= w; if (r < 0) return state === "null" ? null : state; }
    return list[0][0];
  };
}

/**
 * A corner of the world seen by someone who looks into it: u runs to their right, h upwards, v away from them.
 * at: the near left block on the floor level; open: the side they stand on ("north", "east", ...).
 * In block states facing=F (towards them), B (away), L, R and axis=U, V are turned into real directions.
 */
export function frame(map, [x, y, z], open) {
  const B = OPPOSITE[open], L = LEFT[B], R = OPPOSITE[L];
  const names = { F: open, B, L, R, U: /north|south/.test(R) ? "z" : "x", V: /north|south/.test(B) ? "z" : "x" };
  const at = (u, h, v) => [x + STEP[R][0] * u + STEP[B][0] * v, y + h, z + STEP[R][2] * u + STEP[B][2] * v];
  const turn = (state) => state && state.replace(/(facing|axis)=([FBLRUV])(?=[,\]])/g, (_, key, side) => `${key}=${names[side]}`);
  const f = {
    at, names,
    set(u, h, v, state) { map.set(...at(u, h, v), turn(state)); },
    name: (u, h, v) => map.name(...at(u, h, v)),
    fill([u0, h0, v0], [u1, h1, v1], state) {
      for (let u = Math.min(u0, u1); u <= Math.max(u0, u1); u += 1) for (let h = Math.min(h0, h1); h <= Math.max(h0, h1); h += 1) for (let v = Math.min(v0, v1); v <= Math.max(v0, v1); v += 1) {
        const value = typeof state === "function" ? state(u, h, v) : state;
        if (value !== undefined) f.set(u, h, v, value);
      }
    },
    // rows[v] is a string along u; legend maps its letters to states, a space leaves the block alone, "." is air.
    plan(h, rows, legend, v0 = 0) {
      rows.forEach((row, v) => [...row].forEach((c, u) => { if (c === " ") return; if (c !== "." && !(c in legend)) throw new Error(`no "${c}" in the legend`); f.set(u, h, v + v0, c === "." ? null : legend[c]); }));
    },
    // The same for something upright at depth v: rows from top to bottom.
    front(v, top, rows, legend, u0 = 0) {
      rows.forEach((row, i) => [...row].forEach((c, u) => { if (c === " ") return; if (c !== "." && !(c in legend)) throw new Error(`no "${c}" in the legend`); f.set(u + u0, top - i, v, c === "." ? null : legend[c]); }));
    },
    door(id, u, h, v, kind, hinge) { map.door(id, at(u, h, v), kind, B, hinge); }
  };
  return f;
}

// A round patch of blocks: fn(x, z, distance from the middle 0..1) for every column inside.
export function disc([cx, cz], r, fn) {
  for (let x = Math.floor(cx - r); x <= cx + r; x += 1) for (let z = Math.floor(cz - r); z <= cz + r; z += 1) {
    const d = Math.hypot(x - cx, z - cz) / r;
    if (d <= 1) fn(x, z, d);
  }
}

// A string across the open: from a point in the air both ways until something solid stops it.
// lights: "bulbs" (coloured, festive) or "lanterns" (a chain with a lantern every few blocks).
export function string(map, [x, y, z], axis, { lights = "bulbs", sag = 2, every = 3, longest = 34 } = {}) {
  const [dx, dz] = axis === "x" ? [1, 0] : [0, 1], free = (k) => !map.name(x + dx * k, y, z + dz * k);
  if (!free(0)) return 0;
  let a = 0, b = 0;
  while (free(a - 1) && b - a < longest) a -= 1;
  while (free(b + 1) && b - a < longest) b += 1;
  const n = b - a;
  if (n < 2 || n >= longest) return 0;
  for (let k = a; k <= b; k += 1) {
    const t = ((k - a) / n) * 2 - 1, low = sag * (1 - t * t), down = Math.floor(low), px = x + dx * k, pz = z + dz * k;
    if (lights === "bulbs") { if (!map.name(px, y - down, pz)) map.festive(px, y - down, pz, `bulbs_${Math.min(3, Math.floor((low - down) * 4))}${(k - a) % 3}[facing=${axis === "x" ? "south" : "east"}]`); } else {
      if (map.name(px, y - down, pz)) continue;
      map.set(px, y - down, pz, `iron_chain[axis=${axis}]`);
      if ((k - a) % every === Math.floor(every / 2) && !map.name(px, y - down - 1, pz)) map.set(px, y - down - 1, pz, "lantern[hanging=true]");
    }
  }
  return n;
}

// A street lamp: a stone foot, a post, lanterns on both arms.
export function lamp(map, x, y, z, axis = "x", tall = 3) {
  map.set(x, y, z, "polished_blackstone_brick_wall");
  map.fill([x, y + 1, z], [x, y + tall, z], "dark_oak_fence");
  map.set(x, y + tall + 1, z, "dark_oak_slab");
  for (const s of [-1, 1]) {
    const [a, b] = axis === "x" ? [x + s, z] : [x, z + s];
    if (map.name(a, y + tall, b)) continue;
    map.set(a, y + tall, b, "dark_oak_fence"); map.set(a, y + tall - 1, b, "lantern[hanging=true]"); map.set(a, y + tall + 1, b, "dark_oak_slab");
  }
}

// A bench from a to b (along one axis), its back towards `back`.
export function bench(map, [x0, y, z0], [x1, z1], back, wood = "spruce") {
  for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x += 1) for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z += 1) map.set(x, y, z, `${wood}_stairs[facing=${back}]`);
}

// A market stall 5 wide and 3 deep seen from its counter. goods(f) fills the shelves: counter at v=0, h=2.
export function stall(map, at, open, [stripe, other = "white_wool"], goods) {
  const f = frame(map, at, open);
  f.fill([0, 1, 0], [4, 5, 2], null);
  f.fill([0, 0, 0], [4, 0, 2], "spruce_planks");
  f.fill([0, 1, 0], [4, 1, 0], "spruce_planks"); f.fill([0, 1, 1], [0, 1, 2], "barrel[facing=up]"); f.set(4, 1, 1, "barrel[facing=up]");
  f.fill([0, 1, 2], [4, 3, 2], (u, h) => (h === 1 ? "spruce_planks" : u === 0 || u === 4 ? "spruce_planks" : "stripped_spruce_log[axis=U]"));
  for (const u of [0, 4]) { f.fill([u, 2, 0], [u, 3, 0], "spruce_fence"); f.fill([u, 2, 2], [u, 3, 2], "stripped_spruce_log"); }
  f.set(4, 1, 1, null); f.set(4, 1, 2, "stripped_spruce_log");
  // The awning: stripes, higher at the back.
  for (let u = 0; u <= 4; u += 1) { const wool = u % 2 ? other : stripe; f.fill([u, 4, 0], [u, 4, 1], wool); f.set(u, 5, 2, wool); f.set(u, 5, 1, wool); f.set(u, 4, -1, wool); f.set(u, 4, 1, null); f.set(u, 4, 2, "spruce_planks"); f.set(u, 4, 0, wool); }
  f.set(2, 4, 1, "lantern[hanging=true]");
  goods(f);
  return f;
}

const SIDE = { 0: [0, 1], 90: [-1, 0], 180: [0, -1], 270: [1, 0] };
// The blank board that the game writes the name on, with a rim and lamps that shine on it.
export function board(map, { at: [x, y, z], width, height, yaw }, face, rim) {
  const [dx, dz] = SIDE[yaw], bx = Math.round(x - dx * 0.51), bz = Math.round(z - dz * 0.51), along = dx ? [0, 1] : [1, 0];
  const y0 = Math.round(y - (height - 1) / 2), half = (width - 1) / 2;
  for (let u = -half - (rim ? 1 : 0); u <= half + (rim ? 1 : 0); u += 1) for (let h = 0; h < height; h += 1) map.set(bx + along[0] * u, y0 + h, bz + along[1] * u, Math.abs(u) > half ? rim : face);
  // Lanterns on brackets above the board, in front of it.
  for (const u of [-half - 1, half + 1]) { // beside the letters, not before them
    const a = bx + along[0] * u + dx, b = bz + along[1] * u + dz;
    if (!map.name(a, y0 + height, b) && !map.name(a, y0 + height - 1, b)) { map.set(a, y0 + height, b, "spruce_slab"); map.set(a, y0 + height - 1, b, "lantern[hanging=true]"); }
  }
  return { bx, y0, bz, along, half };
}
// Every block in a box whose name fits becomes another one.
export const swap = (map, a, b, what, state) => map.fill(a, b, (x, y, z) => { const n = map.name(x, y, z); return n && what.test(n) ? (typeof state === "function" ? state(x, y, z) : state) : undefined; });

export const lampPair = (map, a, b, axis) => { for (const p of [a, b]) if (!map.name(...p) && !map.name(p[0], p[1] + 1, p[2])) lamp(map, ...p, axis); };

// A lamp on a chain from the ceiling, two and a half blocks over the floor.
export function hang(map, [x, , z], floor, what) {
  let y = floor + 4;
  while (y < floor + 12 && !map.name(x, y, z)) y += 1;
  if (y >= floor + 12) return;
  for (let h = y - 1; h > floor + 4; h -= 1) map.set(x, h, z, "iron_chain");
  map.set(x, floor + 4, z, what);
}
