// The body of the figure as one mesh: every pixel of akasymov's skin (src/skin.js) is a tile of its own, and the pixels of
// the second layer stand out of it. Every corner knows which bone it follows, so that one draw call shows him in any pose
// (src/stage/figure.js moves the bones). Units are pixels of the skin: he is 32 high, his feet at y = 0, facing +z.
// Elbows, knees and waist are cut like the corner of a picture frame, so a bent limb stays a block and never gapes.
import * as THREE from "three";

export const BONES = ["chest", "waist", "hips", "head",
  "armR", "elbowR", "handR", "armL", "elbowL", "handL", "legR", "kneeR", "footR", "legL", "kneeL", "footL",
  "hat", "tip", "stringR", "stringL"];
const B = Object.fromEntries(BONES.map((name, i) => [name, i]));
const SOFT = 2; // pixels on each side of a joint that take part in the bend

// The boxes of a player, their place on the skin and on its outer layer.
const PARTS = {
  head: { size: [8, 8, 8], at: [-4, 24, -4], uv: [0, 0], over: [32, 0], upper: B.head },
  body: { size: [8, 12, 4], at: [-4, 12, -2], uv: [16, 16], over: [16, 32], upper: B.chest, joint: B.waist, lower: B.hips, fold: 15 },
  armR: { size: [4, 12, 4], at: [-8, 12, -2], uv: [40, 16], upper: B.armR, joint: B.elbowR, lower: B.handR, fold: 18 },
  armL: { size: [4, 12, 4], at: [4, 12, -2], uv: [32, 48], upper: B.armL, joint: B.elbowL, lower: B.handL, fold: 18 },
  legR: { size: [4, 12, 4], at: [-4, 0, -2], uv: [0, 16], upper: B.legR, joint: B.kneeR, lower: B.footR, fold: 6 },
  legL: { size: [4, 12, 4], at: [0, 0, -2], uv: [16, 48], upper: B.legL, joint: B.kneeL, lower: B.footL, fold: 6 }
};

// The six faces of a box: where the first pixel of the picture is, which way its columns and rows go.
const FACES = {
  front: { o: [0, 1, 1], u: [1, 0, 0], v: [0, -1, 0], n: [0, 0, 1], cols: 0, rows: 1, uv: ([, , d]) => [d, d] },
  back: { o: [1, 1, 0], u: [-1, 0, 0], v: [0, -1, 0], n: [0, 0, -1], cols: 0, rows: 1, uv: ([w, , d]) => [d * 2 + w, d] },
  left: { o: [1, 1, 1], u: [0, 0, -1], v: [0, -1, 0], n: [1, 0, 0], cols: 2, rows: 1, uv: ([w, , d]) => [d + w, d] },
  right: { o: [0, 1, 0], u: [0, 0, 1], v: [0, -1, 0], n: [-1, 0, 0], cols: 2, rows: 1, uv: ([, , d]) => [0, d] },
  top: { o: [0, 1, 0], u: [1, 0, 0], v: [0, 0, 1], n: [0, 1, 0], cols: 0, rows: 2, uv: ([, , d]) => [d, 0] },
  bottom: { o: [0, 0, 1], u: [1, 0, 0], v: [0, 0, -1], n: [0, -1, 0], cols: 0, rows: 2, uv: ([w, , d]) => [d + w, 0] }
};
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

export function makeShape(pixels, festive) {
  const seen = (x, y) => pixels[(y * 64 + x) * 4 + 3] > 127;
  const position = [], normal = [], bone = [], fold = [], tile = [], edge = [], kind = [], index = [], points = [];
  // One tile. corners: its four places; box: how far each corner is from the middle of its box and half the size of that box.
  function quad(part, corners, n, [sx, sy], box, half, what = 0) {
    const first = position.length / 3, middle = corners.reduce((sum, c) => sum + c[1] / 4, 0);
    const st = [[0, 0], [0, 1], [1, 1], [1, 0]];
    corners.forEach(([x, y, z], i) => {
      let seg = part.upper, joint = part.upper, at = y, w = 0, line = 0;
      if (part.joint !== undefined) {
        const off = y - part.fold;
        seg = off >= 0 ? part.upper : part.lower; joint = part.joint; line = part.fold;
        if (Math.abs(off) < SOFT) { w = 1 - Math.abs(off) / SOFT; at = part.fold + (off >= 0 ? SOFT : -SOFT); }
      }
      position.push(x, at, z);
      normal.push(...n);
      const turned = part.joint === undefined || middle >= part.fold ? part.upper : part.lower;
      bone.push(seg, joint, turned); fold.push(line, w);
      tile.push(sx, sy, st[i][0], st[i][1]);
      edge.push(box[i][0], box[i][1], half[0], half[1]);
      kind.push(what);
    });
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  // The skin itself and, with grow, a layer that stands out of it. pick(face, column, row) gives the pixel to show there or null.
  function layer(name, { grow = 0, faces = Object.keys(FACES), pick, what = () => 0 }) {
    const part = PARTS[name], { size, at } = part;
    const low = at.map((v) => v - grow), big = size.map((v) => v + grow * 2);
    for (const face of faces) {
      const { o, u, v, n, cols, rows, uv } = FACES[face], C = size[cols], R = size[rows];
      const [du, dv] = uv(size), su = big[cols] / C, sv = big[rows] / R;
      const start = low.map((value, k) => value + o[k] * big[k]);
      const take = (i, j) => (i < 0 || j < 0 || i >= C || j >= R ? undefined : pick ? pick(face, i, j, [du + i, dv + j]) : [part.uv[0] + du + i, part.uv[1] + dv + j]);
      for (let j = 0; j < R; j += 1) for (let i = 0; i < C; i += 1) {
        const from = take(i, j);
        if (!from) continue;
        const p = (a, b, deep = 0) => add(add(add(start, u, a * su), v, b * sv), n, -deep);
        const flat = [p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j)];
        if (grow) quad(part, flat, n, from, [[-0.5, -0.5], [-0.5, 0.5], [0.5, 0.5], [0.5, -0.5]], [0.5, 0.5], what(face, i, j));
        else quad(part, flat, n, from, [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].map(([a, b]) => [a - C / 2, b - R / 2]), [C / 2, R / 2], what(face, i, j));
        points.push({ part, at: p(i + 0.5, j + 0.5), pixel: from });
        if (!grow) continue;
        // Its sides, where the pixel beside it does not stand out. Round the edge of the box the other face goes on, if it
        // stands out there too; if not, the side gets a lip underneath, or one could look into it from behind.
        const deep = grow + 0.02, sides = [
          [i - 1, j, [p(i, j, deep), p(i, j + 1, deep), p(i, j + 1), p(i, j)], u, -1], [i + 1, j, [p(i + 1, j), p(i + 1, j + 1), p(i + 1, j + 1, deep), p(i + 1, j, deep)], u, 1],
          [i, j - 1, [p(i, j, deep), p(i, j), p(i + 1, j), p(i + 1, j, deep)], v, -1], [i, j + 1, [p(i, j + 1), p(i, j + 1, deep), p(i + 1, j + 1, deep), p(i + 1, j + 1)], v, 1]
        ];
        for (const [a, b, corners, way, sign] of sides) {
          const next = take(a, b);
          if (next) continue;
          const out = way.map((value) => value * sign), round = next === undefined;
          if (round && faces.some((other) => FACES[other].n.every((value, k) => value === out[k]) && across(other, i, j))) continue;
          quad(part, corners, out, from, [[0, 0], [0, 0], [0, 0], [0, 0]], [0.5, 0.5]);
          if (round) {
            const under = (sign < 0 ? [corners[0], corners[1]] : [corners[2], corners[3]]).filter(Boolean), pair = way === u ? under : sign < 0 ? [corners[0], corners[3]] : [corners[1], corners[2]];
            const [one, two] = pair, back = n.map((value) => -value), lip = [one, two, add(two, out, -grow), add(one, out, -grow)];
            const [e, g] = [add(two, one, -1), add(lip[3], one, -1)], facing = (e[1] * g[2] - e[2] * g[1]) * back[0] + (e[2] * g[0] - e[0] * g[2]) * back[1] + (e[0] * g[1] - e[1] * g[0]) * back[2];
            quad(part, facing > 0 ? lip : lip.reverse(), back, from, [[0, 0], [0, 0], [0, 0], [0, 0]], [0.5, 0.5]);
          }
        }
      }
      // Does the pixel of another face that touches this one across the edge stand out as well?
      function across(other, i, j) {
        const g = FACES[other], here = at.map((value, k) => value + o[k] * size[k] + u[k] * (i + 0.5) + v[k] * (j + 0.5));
        const from = here.map((value, k) => value - at[k] - g.o[k] * size[k]), dot = (a) => a[0] * from[0] + a[1] * from[1] + a[2] * from[2];
        const a = Math.floor(Math.min(size[g.cols] - 0.5, Math.max(0, dot(g.u)))), b = Math.floor(Math.min(size[g.rows] - 0.5, Math.max(0, dot(g.v)))), [x, y] = g.uv(size);
        return pick(other, a, b, [x + a, y + b]);
      }
    }
  }
  // A box that is not of the skin: the hat, its bobble, the band of the headphones, the strings of the hood.
  function block(where, size, centre, from, what = 0) {
    const part = { upper: where }, low = centre.map((v, k) => v - size[k] / 2);
    for (const face of Object.values(FACES)) {
      const { o, u, v, n, cols, rows } = face, C = Math.max(1, Math.round(size[cols])), R = Math.max(1, Math.round(size[rows]));
      const start = low.map((value, k) => value + o[k] * size[k]), su = size[cols] / C, sv = size[rows] / R;
      for (let j = 0; j < R; j += 1) for (let i = 0; i < C; i += 1) {
        const p = (a, b) => add(add(start, u, a * su), v, b * sv), pixel = from(i, j);
        quad(part, [p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j)], n, pixel, [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].map(([a, b]) => [a - C / 2, b - R / 2]), [C / 2, R / 2], what);
        points.push({ part, at: p(i + 0.5, j + 0.5), pixel });
      }
    }
  }

  // ---------- What is on him ----------
  const EYE = 1, SHINE = 2; // kinds of tiles: the eyes blink, headphones and trainers are smooth
  const own = (name) => (face, i, j, [x, y]) => [PARTS[name].uv[0] + x, PARTS[name].uv[1] + y];
  const outer = (name) => (face, i, j, [x, y]) => { const at = [PARTS[name].over[0] + x, PARTS[name].over[1] + y]; return seen(...at) ? at : null; };
  const only = (pick, test) => (face, i, j, at) => (test(face, i, j) ? pick(face, i, j, at) : null);
  const side = (face) => face !== "top" && face !== "bottom";

  layer("head", { what: (face, i, j) => (face === "front" && j === 4 && (i === 1 || i === 2 || i === 5 || i === 6) ? EYE : 0) });
  for (const name of ["body", "armR", "armL", "legR", "legL"]) layer(name, { what: (face, i, j) => (name.startsWith("leg") && (j > 9 && side(face)) ? SHINE : 0) });
  // Hair a little thicker than the head, so that the fringe throws a shadow on the forehead. Bare in summer up to the crown.
  const hair = (face, i, j) => { if (face === "bottom") return false; if (face === "top") return !festive; const at = own("head")(face, i, j, [FACES[face].uv([8, 8, 8])[0] + i, 8 + j]), k = (at[1] * 64 + at[0]) * 4; return pixels[k] < 70; };
  layer("head", { grow: 0.32, pick: only(own("head"), hair) });
  // The hat's rim is thick wool, the headphones stand well off the ears.
  if (festive) layer("head", { grow: 1, faces: ["front", "back", "left", "right"], pick: only(outer("head"), (face, i, j) => j === 1 || j === 2) });
  if (festive) layer("head", { grow: 0.55, pick: only(outer("head"), (face, i, j) => face === "top" || (side(face) && j === 0)) });
  layer("head", { grow: 1.25, faces: ["left", "right"], pick: only(outer("head"), (face, i, j) => j > 2), what: () => SHINE });
  // The hoodie: the hood lies on the shoulders, the creeper is sewn on, the pocket, the hem and the cuffs stand out.
  layer("body", { grow: 0.85, faces: ["back", "front"], pick: outer("body") });
  layer("body", { grow: 0.4, faces: ["front"], pick: only(own("body"), (face, i, j) => { const k = ((20 + j) * 64 + 20 + i) * 4; return pixels[k + 1] > pixels[k] * 1.4 && pixels[k + 1] > pixels[k + 2] * 1.3; }) });
  layer("body", { grow: 0.3, faces: ["front", "back", "left", "right", "bottom"], pick: only(own("body"), (face, i, j) => face === "bottom" || j > 10 || (face === "front" && j > 7 && i > 0 && i < 7)) });
  for (const name of ["armR", "armL"]) {
    layer(name, { grow: 0.34, pick: only(own(name), (face, i, j) => side(face) && (j === 8 || j === 9)) });
    layer(name, { grow: 0.16, pick: only(own(name), (face, i, j) => (side(face) ? j < 5 : face === "top")) });
  }
  // Turned-up jeans, and trainers with a sole and a toe.
  for (const name of ["legR", "legL"]) {
    layer(name, { grow: 0.26, pick: only(own(name), (face, i, j) => side(face) && (j === 8 || j === 9)) });
    layer(name, { grow: 0.42, pick: only(own(name), (face, i, j) => (side(face) ? j > 9 : face === "bottom")), what: () => SHINE });
    const x = PARTS[name].at[0] + 2, foot = B[name === "legR" ? "footR" : "footL"], u = PARTS[name].uv[0];
    block(foot, [4.5, 1.5, 1.6], [x, 0.4, 2.9], (i) => [u + 4 + (i % 4), PARTS[name].uv[1] + 15], SHINE);
  }
  if (festive) {
    const red = (i, j) => [40 + ((i * 3 + j) % 8), (i + j * 3) % 8], wool = (i, j) => [40 + ((i + j) % 8), 9 + (j % 2)];
    block(B.hat, [7.4, 1.9, 7.4], [0, 33.3, 0], red);
    block(B.hat, [5.9, 1.8, 5.9], [0.3, 35, -0.1], red);
    block(B.tip, [4.3, 1.9, 4.3], [0.7, 36.6, -0.2], red);
    block(B.tip, [3, 3, 3], [1.6, 38.6, -0.4], red);
    block(B.tip, [2.9, 2.9, 2.9], [2.7, 40.9, -0.6], wool);
  } else block(B.head, [10.4, 1, 2], [0, 32.9, 0], () => [35, 11], SHINE);
  for (const [name, x] of [["stringR", -2.5], ["stringL", 2.5]]) block(B[name], [0.6, 2.2, 0.6], [x, 20.1, 2.6], () => [21, 20]);

  const geometry = new THREE.BufferGeometry();
  const put = (name, list, size, Type = Float32Array) => geometry.setAttribute(name, new THREE.BufferAttribute(new Type(list), size));
  put("position", position, 3); put("normal", normal, 3, Int8Array); put("aBone", bone, 3, Uint8Array); put("aFold", fold, 2);
  put("aTile", tile, 4, Uint8Array); put("aEdge", edge, 4); put("aKind", kind, 1, Uint8Array);
  geometry.setIndex(position.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(index), 1) : new THREE.BufferAttribute(new Uint16Array(index), 1));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 16, 0), 40);
  return { geometry, points, bones: B };
}
