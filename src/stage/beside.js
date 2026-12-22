// What makes room for words: how far he goes to either side at every height of the window, for words that stand beside him,
// and how much of a thing lies behind words, so that it sinks into the background there and they can be read.
import * as THREE from "three";

const ROWS = 56; // his outline is asked for in so many rows of the window
const clamp = (v, low = 0, high = 1) => Math.max(low, Math.min(high, v));

export function makeBeside({ figure, view }) {
  const rows = new Array(ROWS), free = [new Float32Array(ROWS), new Float32Array(ROWS)];
  let sides = null; // from the middle of the window, for every row: [left, right], in pixels, smoothed
  return {
    get known() { return sides !== null; },
    reset() { sides = null; },
    follow(dt) {
      const { height, tall, far } = view, scale = height / tall, near = 0.3;
      figure.outline(rows, { far, tall });
      for (let i = 0; i < ROWS; i += 1) for (const side of [0, 1]) {
        // What is close above and below counts too, or a line would touch his elbow with its corner.
        let most = near;
        for (let k = Math.max(0, i - 2); k <= Math.min(ROWS - 1, i + 2); k += 1) if (rows[k]) most = Math.max(most, side ? rows[k][1] : -rows[k][0]);
        free[side][i] = most * scale;
      }
      const soft = sides ? 1 - Math.exp(-dt * 7) : 1; sides ??= [new Float32Array(ROWS), new Float32Array(ROWS)];
      for (const side of [0, 1]) for (let i = 0; i < ROWS; i += 1) {
        let sum = 0, weight = 0;
        for (let k = -4; k <= 4; k += 1) { const at = clamp(i + k, 0, ROWS - 1), w = 5 - Math.abs(k); sum += free[side][at] * w; weight += w; }
        sides[side][i] += (sum / weight - sides[side][i]) * soft;
      }
    },
    // How far he goes at the height y: side 0 to the left, 1 to the right.
    at(y, side) { const at = clamp(y / view.height * ROWS - 0.5, 0, ROWS - 1), i = Math.floor(at), k = at - i; return sides[side][i] * (1 - k) + sides[side][Math.min(ROWS - 1, i + 1)] * k; }
  };
}

const spot = new THREE.Vector3();
export function makeHush({ view, camera }) {
  let boxes = [];
  return {
    // The words that are to stay readable. They come and go with a little slide, so their place is that in the layout.
    over(nodes) {
      boxes = nodes.filter((node) => node?.offsetWidth).map((node) => { const { left, top, right, bottom } = node.getBoundingClientRect(); return { left, top, right, bottom }; });
    },
    // 0 beside the words .. 1 behind or before them. wide, high: half the size of the thing, in units of the stage; flat: a
    // card, which is narrow when it is seen from its side.
    of({ position, quaternion: { y: a, z: b } }, wide, { high = wide, flat = false } = {}) {
      if (!boxes.length) return 0;
      spot.copy(position).project(camera);
      const { width, height, far, tall } = view, unit = height / tall * far / Math.max(1, far - position.z), half = (flat ? wide * Math.abs(1 - 2 * (a * a + b * b)) + 0.04 : wide) * unit, x = (spot.x + 1) / 2 * width, y = (1 - spot.y) / 2 * height;
      let most = 0;
      for (const box of boxes) {
        const off = Math.max(box.left - x - half, x - half - box.right, box.top - y - high * unit, y - high * unit - box.bottom);
        most = Math.max(most, clamp(1 - off / 20));
      }
      return most;
    }
  };
}
