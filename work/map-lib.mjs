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
