// The small buildings, ores and items for the stage of the simple mode (src/stage/models.js reads them).
//
// Usage: node work/build-map.mjs && node work/build-stage-models.mjs [name ...]   ("things" is the ores and items)
//        STAGE_OUT=<folder> writes somewhere else than assets/stage/, STAGE_ISLAND=<folder> reads another island than
//        assets/imported/ (git checkout -- assets/imported afterwards: the island there is built by the deploy)
// What an ore or an item stands for is written in the tables of src/stage/models.js, the page names them with it.
// Writes <project>.bin for every project, ores.bin, items.bin, and their pictures buildings.webp and things.webp.
// With names only those buildings are cut anew; the shared picture needs all of them, so this is only for looking.
//
// A house is cut out of the island as the game draws it: the blocks of its box go through src/world.js, the mesher of the
// game, which lays the snow, joins the glass and bakes the light into the corners as if nothing stood around it. Then:
//   1. a block with much relief (windows, shelves, fences) becomes a picture of itself on each side, see flattened();
//   2. what no eye outside can see is thrown away (every face is looked for from many sides, see visible());
//   3. faces that continue each other in picture and light become one;
//   4. the corners go into whole steps of 1/128 of a block, the pictures into one sheet, and gzip does the rest.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import sharp from "sharp";
import { FORGE, HOUSES } from "../src/places.js";
import { portfolio } from "../src/portfolio.js";

const OUT = process.env.STAGE_OUT ?? "assets/stage";
const IMPORTED = process.env.STAGE_ISLAND ?? "assets/imported"; // the island as work/build-map.mjs leaves it
const MC = "assets/minecraft", PX = 16;
const only = process.argv.slice(2);
const read = (file) => JSON.parse(readFileSync(file, "utf8"));

// ---------- As much of a browser as src/world.js needs: pictures and canvases of raw pixels ----------

class Canvas {
  #w = 0; #h = 0; data = new Uint8ClampedArray(0);
  get width() { return this.#w; } set width(v) { this.#w = v; this.data = new Uint8ClampedArray(this.#w * this.#h * 4); }
  get height() { return this.#h; } set height(v) { this.#h = v; this.data = new Uint8ClampedArray(this.#w * this.#h * 4); }
  getContext() {
    const self = this, kept = [];
    let down = 0, way = 1; // a shift and a flip upside down is all that is asked for
    return {
      save() { kept.push([down, way]); }, restore() { [down, way] = kept.pop(); },
      translate(_, y) { down += y * way; }, scale(_, y) { way *= Math.sign(y); },
      drawImage(from, ...n) {
        const [sx, sy, sw, sh, dx, dy, dw, dh] = n.length === 8 ? n : [0, 0, from.width, from.height, n[0], n[1], from.width, from.height];
        for (let y = 0; y < dh; y += 1) for (let x = 0; x < dw; x += 1) {
          const tx = dx + x, ty = way > 0 ? down + dy + y : down - dy - y - 1;
          if (tx < 0 || ty < 0 || tx >= self.#w || ty >= self.#h) continue;
          const i = ((sy + Math.floor(((y + 0.5) * sh) / dh)) * from.width + sx + Math.floor(((x + 0.5) * sw) / dw)) * 4;
          if (from.data[i + 3]) self.data.set(from.data.subarray(i, i + 4), (ty * self.#w + tx) * 4);
        }
      },
      getImageData(x, y, w, h) {
        const out = new Uint8ClampedArray(w * h * 4);
        for (let r = 0; r < h; r += 1) out.set(self.data.subarray(((y + r) * self.#w + x) * 4, ((y + r) * self.#w + x + w) * 4), r * w * 4);
        return { data: out, width: w, height: h };
      }
    };
  }
}
const pictures = new Map();
async function picture(file) {
  if (!pictures.has(file)) pictures.set(file, sharp(file).toColourspace("srgb").ensureAlpha().raw({ depth: "uchar" }).toBuffer({ resolveWithObject: true }).then(({ data, info }) => ({ data: new Uint8ClampedArray(data), width: info.width, height: info.height })));
  return pictures.get(file);
}
globalThis.document = { createElement: () => new Canvas() };
globalThis.Image = class { set src(file) { picture(file).then((p) => { Object.assign(this, p); this.onload(); }, () => { this.onerror(); }); } };
const THREE = await import("three");
const { createWorld } = await import("../src/world.js");
const { createModelBaker } = await import("../src/blockmodels.js");

const island = read(`${IMPORTED}/world.json`);
const baker = createModelBaker(THREE);
baker.ingest(read(`${MC}/models/block-bundle.json`));
baker.ingest(read(`${IMPORTED}/models.json`));
const [cx, cy, cz] = island.center;

// ---------- Blocks by their names, as in work/map/ ----------

const palette = island.palette.map((entry) => ({ ...entry }));
const known = new Map();
// "oak_stairs[facing=east]" -> its place in the palette: one the island has, or the variant that the game's files name.
function blockOf(state) {
  if (known.has(state)) return known.get(state);
  const [, name, list] = /^([a-z0-9_]+)(?:\[(.*)\])?$/.exec(state), given = Object.fromEntries((list ?? "").split(",").filter(Boolean).map((pair) => pair.split("=")));
  const usual = { shape: "straight", half: /_door$/.test(name) ? "lower" : "bottom", type: "bottom", axis: "y", open: "false", powered: "false", waterlogged: "false", facing: "north", snowy: "false", lit: /campfire|torch/.test(name) ? "true" : "false", hanging: "false", up: "true", attached: "false", distance: "1", persistent: "true" };
  const fits = (props) => Object.entries(given).every(([k, v]) => String(props?.[k]) === v);
  let found = palette.findIndex((p) => p.name === name && fits(p.props) && Object.entries(p.props ?? {}).every(([k, v]) => k in given || usual[k] === undefined || usual[k] === v));
  if (found < 0 && !existsSync(`${MC}/blockstates/${name}.json`)) { // a block of the island's own, looking another way
    const like = palette.find((p) => p.name === name) ?? (() => { throw new Error(`no such block: ${state}`); })(), turn = { south: 0, west: 90, north: 180, east: 270 };
    found = palette.push({ name, props: given, parts: [{ ...like.parts[0], y: turn[given.facing] ?? 0 }] }) - 1;
  }
  if (found < 0) {
    const { variants, multipart } = read(`${MC}/blockstates/${name}.json`), all = { ...usual, ...given };
    const matches = (when) => (when.OR ? when.OR.some(matches) : when.AND ? when.AND.every(matches) : Object.entries(when).every(([k, v]) => String(v).split("|").includes(String(all[k] ?? "false"))));
    let picked;
    if (multipart) picked = multipart.filter((part) => !part.when || matches(part.when)).map((part) => part.apply);
    else {
      const [key, apply] = Object.entries(variants).find(([k]) => k.split(",").filter(Boolean).every((pair) => { const [a, b] = pair.split("="); return (all[a] ?? b) === b; })) ?? (() => { throw new Error(`no variant for ${state}`); })();
      Object.assign(given, Object.fromEntries(key.split(",").filter(Boolean).map((pair) => pair.split("="))));
      picked = [apply];
    }
    const parts = picked.map((one) => (Array.isArray(one) ? one[0] : one)).map(({ model, x = 0, y = 0 }) => ({ model: model.replace("minecraft:", ""), x, y }));
    found = palette.push({ name, props: Object.keys(given).length ? given : null, parts }) - 1;
    for (const { model } of parts) if (!models.has(model)) ownModel(model);
  }
  known.set(state, found);
  return found;
}
const models = new Set([...Object.keys(read(`${MC}/models/block-bundle.json`)), ...Object.keys(read(`${IMPORTED}/models.json`))]);
function ownModel(name) {
  if (models.has(name)) return;
  models.add(name);
  const model = read(`${MC}/models/${name}.json`);
  baker.ingest({ [name]: model });
  if (model.parent) ownModel(model.parent.replace("minecraft:", ""));
}

const spot = (x, y, z) => `${x},${y},${z}`;
const cells = new Map(island.blocks.map(([x, y, z, p]) => [spot(x - cx, y - cy, z - cz), p]));
for (const { at, states, initial } of island.dynamic) cells.set(spot(...at), states.closed ?? states[initial]); // doors are shut
for (const [k, p] of [...cells]) if (p < 0) cells.delete(k);

// ---------- From blocks to faces ----------

// A face: corners p0..p3 in blocks (p0, p1, p3 say it all), uv of the same in tiles, the tile, colour, light, lamp, glow.
const LIT = [246, 190, 104], BEHIND = { ice: [150, 186, 226], water: [74, 116, 190] };
async function mesh(blocks, pane = LIT) { // blocks: Map "x,y,z" -> place in the palette; pane: what is behind glass, null: one looks through
  const list = [...blocks].map(([k, p]) => [...k.split(",").map(Number), p]);
  const used = new Map(), kinds = [];
  for (const one of list) { if (!used.has(one[3])) { used.set(one[3], kinds.length); kinds.push(palette[one[3]]); } one[3] = used.get(one[3]); }
  const bounds = { lo: [0, 1, 2].map((k) => Math.min(...list.map((b) => b[k])) - 1), hi: [0, 1, 2].map((k) => Math.max(...list.map((b) => b[k])) + 1) };
  const columns = (set) => (set ?? []).map(([x, z]) => [x - cx, z - cz]).filter(([x, z]) => x >= bounds.lo[0] && x <= bounds.hi[0] && z >= bounds.lo[2] && z <= bounds.hi[2]);
  const data = { center: [0, 0, 0], bounds, palette: kinds, blocks: list, snowed: columns(island.snowed), swept: [] };
  const world = await createWorld({ data, baker, texturesBase: `${MC}/textures`, festive: false });
  const pixels = world.texture.image.data, faces = [], [lx, ly, lz] = world.bounds.lo, wide = world.bounds.hi[0] - lx + 1, deep = world.bounds.hi[2] - lz + 1;
  for (const { geometry, kind, cells: owner } of world.parts) {
    const { position, uv, aTex, aLight, aTint } = geometry.attributes;
    for (let v = 0; v < position.count; v += 4) {
      const layer = aTex.getX(v), four = [0, 1, 2, 3].map((k) => v + k), i = owner[v / 4];
      const name = world.nameAt(i % wide + lx, Math.floor(i / wide / deep) + ly, Math.floor(i / wide) % deep + lz) ?? "";
      const behind = kind !== "blend" ? null : /glass/.test(name) ? pane : BEHIND[/ice/.test(name) ? "ice" : "water"];
      faces.push({
        name, cell: i, at: [i % wide + lx, Math.floor(i / wide / deep) + ly, Math.floor(i / wide) % deep + lz],
        p: four.map((i) => [position.getX(i), position.getY(i), position.getZ(i)]), uv: four.map((i) => [uv.getX(i), uv.getY(i)]),
        tile: tileOf(pixels.subarray(layer * PX * PX * 4, (layer + 1) * PX * PX * 4), behind), tint: [aTint.getX(v), aTint.getY(v), aTint.getZ(v)], glow: behind === LIT ? 0.75 : aTex.getW(v) / 15,
        light: four.map((i) => lightOf(aLight.getX(i), aLight.getZ(i), aLight.getW(i))), lamp: four.map((i) => aLight.getY(i))
      });
    }
  }
  return faces;
}
// Daylight at a corner. sky: how open it is, ao: the shade in a corner, side: a face looks up, aside or down.
const lightOf = (sky, ao, side) => (0.42 + 0.58 * sky) * (0.36 + 0.64 * ao) * ({ 0.5: 0.5, 0.6: 0.68, 0.8: 0.86 }[Math.round(side * 10) / 10] ?? side);

// Every picture once, however many blocks have it. What one would see through (glass, ice, water) is painted on what is behind it.
const tiles = [], tileAt = new Map();
function tileOf(raw, behind = null) {
  const t = new Uint8Array(raw);
  for (let i = 0; i < t.length; i += 4) {
    const a = t[i + 3] / 255;
    if (behind) { for (let k = 0; k < 3; k += 1) t[i + k] = Math.round(t[i + k] * a + behind[k] * (1 - a)); t[i + 3] = 255; }
    else if (a < 0.5) t.fill(0, i, i + 4);
    else t[i + 3] = 255;
  }
  const key = Buffer.from(t).toString("latin1");
  if (!tileAt.has(key)) tileAt.set(key, tiles.push(t) - 1);
  return tileAt.get(key);
}
const PLAIN = tileOf(new Uint8Array(PX * PX * 4).fill(255)); // for what has only a colour: the letters of a name

// ---------- What can be seen from outside ----------

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unitOf = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const normalOf = (f) => unitOf(cross(sub(f.p[1], f.p[0]), sub(f.p[3], f.p[0])));

function extent(faces) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const { p } of faces) for (const q of p) for (let k = 0; k < 3; k += 1) { lo[k] = Math.min(lo[k], q[k]); hi[k] = Math.max(hi[k], q[k]); }
  return [lo, hi];
}

// Looks at all faces from VIEWS sides, as a drawing without perspective, and tells how many points of each were seen at most.
const VIEWS = 140, SHOWN = 520; // points across, a good deal more than it gets on the screen
function visible(faces, lowest = -0.45) {
  const seen = new Float64Array(faces.length), [lo, hi] = extent(faces);
  const mid = lo.map((v, k) => (v + hi[k]) / 2), radius = Math.hypot(...sub(hi, lo)) / 2, side = SHOWN, scale = (side - 4) / (radius * 2);
  const depth = new Float32Array(side * side), who = new Int32Array(side * side), normals = faces.map(normalOf);
  for (let n = 0; n < VIEWS; n += 1) {
    const y = 1 - (2 * (n + 0.5)) / VIEWS, turn = n * 2.399963, r = Math.sqrt(1 - y * y), eye = [Math.cos(turn) * r, y, Math.sin(turn) * r];
    if (y < lowest) continue;
    const right = unitOf(cross([0, 1, 0], eye)), up = cross(eye, right), count = new Uint32Array(faces.length);
    depth.fill(-Infinity); who.fill(-1);
    faces.forEach((f, id) => {
      if (dot(normals[id], eye) < 0.02) return;
      const at = (p) => { const d = sub(p, mid); return [dot(d, right) * scale + side / 2, dot(d, up) * scale + side / 2, dot(d, eye)]; };
      const a = at(f.p[0]), b = at(f.p[1]), c = at(f.p[3]), e = [b[0] - a[0], b[1] - a[1]], g = [c[0] - a[0], c[1] - a[1]], det = e[0] * g[1] - e[1] * g[0];
      if (Math.abs(det) < 1e-9) return;
      const xs = [a[0], b[0], c[0], b[0] + g[0]], ys = [a[1], b[1], c[1], b[1] + g[1]], tile = tiles[f.tile];
      const [u0, v0] = f.uv[0], du1 = f.uv[1][0] - u0, dv1 = f.uv[1][1] - v0, du3 = f.uv[3][0] - u0, dv3 = f.uv[3][1] - v0;
      for (let py = Math.max(0, Math.floor(Math.min(...ys))); py <= Math.min(side - 1, Math.max(...ys)); py += 1) for (let px = Math.max(0, Math.floor(Math.min(...xs))); px <= Math.min(side - 1, Math.max(...xs)); px += 1) {
        const x = px + 0.5 - a[0], z = py + 0.5 - a[1], s = (x * g[1] - z * g[0]) / det, t = (e[0] * z - e[1] * x) / det;
        if (s < 0 || t < 0 || s > 1 || t > 1) continue;
        const d = a[2] + s * (b[2] - a[2]) + t * (c[2] - a[2]), i = py * side + px;
        if (d <= depth[i]) continue;
        const u = u0 + s * du1 + t * du3, v = v0 + s * dv1 + t * dv3;
        if (!tile[((((Math.floor(v * PX) % PX) + PX) % PX) * PX + (((Math.floor(u * PX) % PX) + PX) % PX)) * 4 + 3]) continue;
        depth[i] = d; who[i] = id;
      }
    });
    for (const id of who) if (id >= 0) count[id] += 1;
    for (let i = 0; i < faces.length; i += 1) if (count[i] > seen[i]) seen[i] = count[i];
  }
  return seen;
}

// ---------- Faces that continue each other become one ----------

const NEARLY = 0.14; // so much of the light may differ from what the larger face shows there
const round = (v, k = 1e4) => Math.round(v * k) / k + 0;
function merged(faces) {
  const groups = new Map(), rest = [];
  for (const f of faces) {
    const n = normalOf(f), axis = n.findIndex((v) => Math.abs(v) > 0.9999);
    const e1 = sub(f.p[1], f.p[0]), e2 = sub(f.p[3], f.p[0]), straight = axis >= 0 && [e1, e2].every((e) => e.filter((v) => Math.abs(v) > 1e-5).length === 1);
    if (!straight) { rest.push(f); continue; }
    const S = (axis + 1) % 3, T = (axis + 2) % 3, lo = [0, 1, 2].map((k) => Math.min(...f.p.map((p) => p[k]))), hi = [0, 1, 2].map((k) => Math.max(...f.p.map((p) => p[k])));
    const at = (s, t) => f.p.findIndex((p) => Math.abs(p[S] - s) < 1e-5 && Math.abs(p[T] - t) < 1e-5), c = [at(lo[S], lo[T]), at(hi[S], lo[T]), at(lo[S], hi[T])];
    if (c.includes(-1)) { rest.push(f); continue; }
    // The picture as a map of the plane: u = a + b s + c t. Repeats after a whole tile are the same.
    const ws = hi[S] - lo[S], wt = hi[T] - lo[T], uv = [0, 1].map((k) => { const b = (f.uv[c[1]][k] - f.uv[c[0]][k]) / ws, d = (f.uv[c[2]][k] - f.uv[c[0]][k]) / wt, a = f.uv[c[0]][k] - b * lo[S] - d * lo[T]; return [a, b, d]; });
    const plain = f.tile === PLAIN, frac = (v) => { const w = round(v - Math.floor(v), 1e3); return w >= 0.999 ? 0 : w; };
    const key = [axis, Math.sign(n[axis]), round(f.p[0][axis]), f.tile, f.tint, round(f.glow), plain ? "" : uv.map(([a, b, d]) => [frac(a), round(b, 1e3), round(d, 1e3)])].join("|");
    if (!groups.has(key)) groups.set(key, { axis, S, T, sign: Math.sign(n[axis]), high: f.p[0][axis], uv, f, list: [] });
    groups.get(key).list.push({ r: [lo[S], lo[T], hi[S], hi[T]], pins: f.p.map((p, i) => [p[S], p[T], f.light[i], f.lamp[i]]) });
  }
  const out = rest;
  for (const { axis, S, T, sign, high, uv, f, list: first } of groups.values()) {
    // Along one way and then along the other; whichever leaves fewer faces.
    const ways = [[0, 1], [1, 0]].map((order) => { let list = first; for (let again = 0; again < 3; again += 1) { const before = list.length; for (const way of order) list = along(list, way); if (list.length === before) break; } return list; });
    for (const { r, pins } of ways[0].length <= ways[1].length ? ways[0] : ways[1]) {
      const ring = [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
      if (sign < 0) ring.reverse();
      const light = ring.map(([s, t]) => pins.find((q) => Math.abs(q[0] - s) < 1e-5 && Math.abs(q[1] - t) < 1e-5) ?? pins[0]);
      const base = uv.map(([a, b, d]) => Math.floor(Math.min(...ring.map(([s, t]) => a + b * s + d * t)) + 1e-6));
      out.push({ ...f, p: ring.map(([s, t]) => { const p = []; p[axis] = high; p[S] = s; p[T] = t; return p; }), uv: ring.map(([s, t]) => uv.map(([a, b, d], k) => a + b * s + d * t - base[k])), light: light.map((q) => q[2]), lamp: light.map((q) => q[3]) });
    }
  }
  return out;
}
// Neighbours in one direction (0: s, 1: t) that share a whole edge.
function along(list, way) {
  const lines = new Map(), a = way, b = 1 - way;
  for (const one of list) { const key = `${round(one.r[b])}|${round(one.r[b + 2])}`; if (!lines.has(key)) lines.set(key, []); lines.get(key).push(one); }
  const out = [];
  for (const line of lines.values()) {
    line.sort((p, q) => p.r[a] - q.r[a]);
    let now = line[0];
    for (const next of line.slice(1)) {
      const r = [...now.r]; r[a + 2] = next.r[a + 2];
      const pins = [...now.pins, ...next.pins];
      if (Math.abs(now.r[a + 2] - next.r[a]) < 1e-4 && r[a + 2] - r[a] < 60 && smooth(r, pins)) now = { r, pins }; else { out.push(now); now = next; }
    }
    out.push(now);
  }
  return out;
}
// Do four corners tell the light at all the corners that were there before?
function smooth(r, pins) {
  const corner = (s, t) => pins.find((q) => Math.abs(q[0] - s) < 1e-5 && Math.abs(q[1] - t) < 1e-5), c = [corner(r[0], r[1]), corner(r[2], r[1]), corner(r[0], r[3]), corner(r[2], r[3])];
  if (c.includes(undefined)) return false;
  return pins.every((q) => {
    const x = (q[0] - r[0]) / (r[2] - r[0]), y = (q[1] - r[1]) / (r[3] - r[1]);
    return [2, 3].every((k) => Math.abs((c[0][k] * (1 - x) + c[1][k] * x) * (1 - y) + (c[2][k] * (1 - x) + c[3][k] * x) * y - q[k]) <= NEARLY);
  });
}

// ---------- Small things as pictures ----------

// A paper window is made of forty little boards, a fence of five. In a house of 300 points of the screen nobody can tell them
// from a picture of them: whatever is seen of such a block from one side becomes one face with a picture of 16 x 16, cut out
// where there was nothing. Blocks whose parts lie at very different depths (stairs, statues) stay as they are.
const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], FINE = 4; // looks per pixel, each way
const SHAPED = /_stairs$|_leaves$|^snow$|^torii|_statue|^roof_|_slab$|^(cobblestone|stone_brick|andesite)_wall$|^sign$|^stand_|^tree/;
function flattened(faces) {
  const cellsOf = new Map(), out = [];
  for (const f of faces) { if (f.cell === undefined) { out.push(f); continue; } if (!cellsOf.has(f.cell)) cellsOf.set(f.cell, []); cellsOf.get(f.cell).push(f); }
  for (const list of cellsOf.values()) {
    const flat = list.length > 4 && !SHAPED.test(list[0].name) && list.every((f) => f.p.every((p) => p.every((v, k) => Math.abs(v - list[0].at[k]) < 0.6))) ? pictured(list) : null;
    out.push(...(flat && flat.length < list.length - 1 ? flat : list));
  }
  return out;
}
function pictured(list) {
  const { at } = list[0], out = [], N = PX * FINE;
  for (const n of SIDES) {
    const mine = list.filter((f) => { const m = normalOf(f); return SIDES.every((o) => dot(m, o) <= dot(m, n) + 1e-6); }); // the faces that look this way most of all
    const face = mine.length > 1 ? pictureFrom(n, list, at, N) : null;
    if (face) out.push(face); else out.push(...mine);
  }
  return out;
}
function pictureFrom(n, list, at, N) {
  const axis = n.findIndex(Boolean), S = axis === 1 ? 0 : (axis === 0 ? 2 : 0), T = axis === 1 ? 2 : 1, toward = list.filter((f) => dot(normalOf(f), n) > 0.05);
  const depth = new Float32Array(N * N).fill(-Infinity), who = new Int16Array(N * N).fill(-1), texel = new Int16Array(N * N);
  toward.forEach((f, id) => {
    const e = sub(f.p[1], f.p[0]), g = sub(f.p[3], f.p[0]), det = e[S] * g[T] - e[T] * g[S];
    if (Math.abs(det) < 1e-9) return;
    const s0 = Math.min(...f.p.map((p) => p[S])) - at[S] + 0.5, s1 = Math.max(...f.p.map((p) => p[S])) - at[S] + 0.5, t0 = Math.min(...f.p.map((p) => p[T])) - at[T] + 0.5, t1 = Math.max(...f.p.map((p) => p[T])) - at[T] + 0.5;
    for (let j = Math.max(0, Math.floor(t0 * N)); j < Math.min(N, t1 * N); j += 1) for (let i = Math.max(0, Math.floor(s0 * N)); i < Math.min(N, s1 * N); i += 1) {
      const x = (i + 0.5) / N - 0.5 + at[S] - f.p[0][S], y = (j + 0.5) / N - 0.5 + at[T] - f.p[0][T], a = (x * g[T] - y * g[S]) / det, b = (e[S] * y - e[T] * x) / det;
      if (a < 0 || b < 0 || a > 1 || b > 1) continue;
      const high = (f.p[0][axis] + a * e[axis] + b * g[axis]) * n[axis], k = j * N + i;
      if (high <= depth[k]) continue;
      const [u, v] = [0, 1].map((q) => f.uv[0][q] + a * (f.uv[1][q] - f.uv[0][q]) + b * (f.uv[3][q] - f.uv[0][q])), m = (((Math.floor(v * PX) % PX) + PX) % PX) * PX + (((Math.floor(u * PX) % PX) + PX) % PX);
      if (!tiles[f.tile][m * 4 + 3]) continue;
      depth[k] = high; who[k] = id; texel[k] = m;
    }
  });
  // The depth most of it lies at.
  const heights = new Map(); let all = 0;
  for (let k = 0; k < N * N; k += 1) if (who[k] >= 0) { const h = Math.round(depth[k] * 32); heights.set(h, (heights.get(h) ?? 0) + 1); all += 1; }
  if (!all) return null;
  const near = (h) => [...heights].reduce((sum, [d, c]) => sum + (Math.abs(d - h) <= 5 ? c : 0), 0), [best] = [...heights.keys()].sort((a, b) => near(b) - near(a) || b - a);
  if (near(best) < all * 0.72) return null;
  const glow = Math.max(...toward.map((f) => f.glow)), tile = new Uint8Array(PX * PX * 4), shade = SHADES(n);
  for (let y = 0; y < PX; y += 1) for (let x = 0; x < PX; x += 1) {
    let hit = 0; const sum = [0, 0, 0];
    for (let j = 0; j < FINE; j += 1) for (let i = 0; i < FINE; i += 1) {
      const k = (y * FINE + j) * N + x * FINE + i;
      if (who[k] < 0) continue;
      const f = toward[who[k]], t = tiles[f.tile]; hit += 1;
      for (let c = 0; c < 3; c += 1) sum[c] += (t[texel[k] * 4 + c] / 255) ** 2.2 * f.tint[c] * (glow && f.glow < glow ? 0.6 : 1);
    }
    if (hit * 2 >= FINE * FINE) tile.set([...sum.map((v) => Math.round((v / hit) ** (1 / 2.2) * 255)), 255], ((PX - 1 - y) * PX + x) * 4);
  }
  if (!tile.some((v, k) => k % 4 === 3 && v)) return null;
  // Its light: at every corner that of the nearest corner there was.
  const pins = toward.filter((f) => dot(normalOf(f), n) > 0.9).flatMap((f) => f.p.map((p, i) => [p[S], p[T], f.light[i], f.lamp[i]]));
  const ring = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([s, t]) => { const p = []; p[axis] = (best / 32) * n[axis]; p[S] = at[S] + s; p[T] = at[T] + t; return { p, uv: [s + 0.5, 0.5 - t] }; });
  const look = ring.map(({ p }) => pins.reduce((b, q) => { const d = (q[0] - p[S]) ** 2 + (q[1] - p[T]) ** 2; return d < b.d ? { d, q } : b; }, { d: Infinity, q: [0, 0, shade, 0] }).q);
  const face = { ...list[0], p: ring.map((r) => r.p), uv: ring.map((r) => r.uv), tile: tileOf(tile), tint: [1, 1, 1], glow, light: look.map((q) => q[2]), lamp: look.map((q) => q[3]) };
  if (dot(normalOf(face), n) < 0) for (const key of ["p", "uv", "light", "lamp"]) face[key] = [...face[key]].reverse();
  return face;
}
const SHADES = (n) => (n[1] > 0 ? 1 : n[1] < 0 ? 0.5 : n[0] ? 0.68 : 0.86);

// ---------- Packing ----------

const STEP = 128; // of a block; items and ores are small and take finer ones
// models: [{ id, faces, high }], high: how many blocks are one unit (the height of the thing itself if there is none).
function pack(models, layerOf) {
  const heads = [], body = [];
  for (const { id, faces, high, step = STEP } of models) {
    const [lo, hi] = extent(faces);
    const whole = (v, k) => Math.round((v - lo[k]) * step), sorted = faces.map((f) => {
      const p = f.p.map((q) => q.map(whole)), n = normalOf(f), straight = n.findIndex((v) => Math.abs(v) > 0.9999), w = f.uv.map((q) => q.map((v) => Math.round(v * 256)));
      // One step over its edges: between large and small faces side by side the background would glitter through.
      if (straight >= 0) { const m = [0, 1, 2].map((k) => (p[0][k] + p[2][k]) / 2); for (const q of p) for (let k = 0; k < 3; k += 1) if (k !== straight && !f.exact) q[k] += Math.sign(q[k] - m[k]); }
      const eighth = (v, most = 24) => Math.round(Math.round(Math.min(1, v) * most) / most * 255), light = f.light.map((v) => eighth(v, 40)), lamp = f.lamp.map((v) => eighth(v, 15));
      const other = Math.abs(light[0] - light[2]) > Math.abs(light[1] - light[3]) + 1 ? 1 : 0;
      return {
        order: [layerOf(f.tile), n.map((v) => round(v, 10)).join(), p[0][1] + 4096, p[0][0] + 4096, p[0][2] + 4096],
        shorts: [...p[0], ...sub(p[1], p[0]), ...sub(p[3], p[0]), ...w[0], w[1][0] - w[0][0], w[1][1] - w[0][1], w[3][0] - w[0][0], w[3][1] - w[0][1], layerOf(f.tile)],
        bytes: [...f.tint.map((v) => Math.round(Math.sqrt(v) * 255)), Math.round(f.glow * 255), ...light, ...lamp, other]
      };
    }).sort((a, b) => { for (let i = 0; i < 5; i += 1) if (a.order[i] !== b.order[i]) return a.order[i] < b.order[i] ? -1 : 1; return 0; });
    const size = sub(hi, lo), unit = 1 / (high ?? size[1]), n = sorted.length;
    const column = (get) => { const out = Buffer.alloc(n); let before = 0; for (let i = 0; i < n; i += 1) { const v = get(sorted[i]) & 255; out[i] = (v - before) & 255; before = v; } body.push(out); };
    for (let k = 0; k < 16; k += 1) { column((f) => f.shorts[k]); column((f) => f.shorts[k] >> 8); }
    for (let k = 0; k < 13; k += 1) column((f) => f.bytes[k]);
    heads.push({ id, faces: n, unit: unit / step, middle: size.map((v) => Math.round(v * step) / 2), size: size.map((v) => round(v * unit, 1e3)) });
  }
  const head = Buffer.from(JSON.stringify({ models: heads })), long = Buffer.alloc(4);
  long.writeUInt32LE(head.length);
  return { data: gzipSync(Buffer.concat([long, head, ...body]), { level: 9 }), heads };
}
// The pictures of a section in one sheet, 16 in a row.
async function sheet(file, list) {
  const wide = 16, high = Math.ceil(list.length / wide), raw = Buffer.alloc(wide * high * PX * PX * 4);
  list.forEach((id, i) => { for (let y = 0; y < PX; y += 1) Buffer.from(tiles[id].buffer).copy(raw, ((Math.floor(i / wide) * PX + y) * wide * PX + (i % wide) * PX) * 4, y * PX * 4, (y + 1) * PX * 4); });
  // 256 colours for all of them make a third of the file, and nobody sees the difference.
  const few = await sharp(raw, { raw: { width: wide * PX, height: high * PX, channels: 4 } }).png({ palette: true, colours: 256, quality: 100, effort: 10, dither: 0 }).toBuffer();
  const made = await sharp(few).webp({ lossless: true, effort: 6 }).toBuffer();
  writeFileSync(`${OUT}/${file}`, made);
  return made.length;
}

// ---------- Names on the houses, cloths ----------

const glyphs = await picture(`${MC}/textures/font/ascii.png`), CELL = glyphs.width / 16;
function letters(text) { // rows of pixels of the game's font
  const rows = Array.from({ length: 8 }, () => []);
  for (const char of text) {
    const code = char.charCodeAt(0), bit = (x, y) => glyphs.data[(((code >> 4) * CELL + y) * glyphs.width + (code & 15) * CELL + x) * 4 + 3] > 127;
    let wide = 0;
    for (let x = 0; x < 8; x += 1) for (let y = 0; y < 8; y += 1) if (bit(x, y)) wide = x + 1;
    if (char === " ") wide = 3;
    for (let y = 0; y < 8; y += 1) { for (let x = 0; x < wide; x += 1) rows[y].push(bit(x, y)); rows[y].push(false); }
  }
  return rows.map((row) => row.slice(0, -1));
}
const colour = (hex) => new THREE.Color(hex).toArray();
// Rectangles out of a picture of yes and no, the fewest rows first.
function patches(rows) {
  const left = rows.map((row) => [...row]), out = [];
  left.forEach((row, y) => row.forEach((on, x) => {
    if (!on || !left[y][x]) return;
    let w = 1, h = 1;
    while (left[y][x + w]) w += 1;
    while (left[y + h]?.slice(x, x + w).length === w && left[y + h].slice(x, x + w).every(Boolean)) h += 1;
    for (let j = y; j < y + h; j += 1) for (let i = x; i < x + w; i += 1) left[j][i] = false;
    out.push([x, y, w, h]);
  }));
  return out;
}
// The name on the board of a house, as the game writes it there (src/features/signs.js): letters that glow a little.
function written(text, { at: [x, y, z], width, height, yaw }, { ink = 0xfff3d6, rim = 0x2a1c12, off = 0.05, fill = 0.86 } = {}) {
  const rows = letters(text), high = rows.findLastIndex((row) => row.some(Boolean)) + 1, wide = rows[0].length, size = Math.min((height * fill) / high, (width * fill) / wide);
  const turn = (yaw * Math.PI) / 180, right = [Math.cos(turn), 0, Math.sin(turn)], out = [-Math.sin(turn), 0, Math.cos(turn)];
  const point = (a, b, d) => [x + right[0] * a + out[0] * d, y + b, z + right[2] * a + out[2] * d], faces = [];
  const layer = (list, tint, d, grow) => {
    for (const [a, b, w, h] of list) {
      const x0 = (a - wide / 2) * size - grow, x1 = (a + w - wide / 2) * size + grow, y1 = (high / 2 - b) * size + grow, y0 = (high / 2 - b - h) * size - grow;
      faces.push({ exact: true, name: "sign", p: [point(x0, y0, d), point(x1, y0, d), point(x1, y1, d), point(x0, y1, d)], uv: [[0, 1], [1, 1], [1, 0], [0, 0]], tile: PLAIN, tint: colour(tint), glow: tint === ink ? 1 : 0, light: [1, 1, 1, 1], lamp: [0, 0, 0, 0] });
    }
  };
  if (rim !== null) layer(patches(rows), rim, off, size * 0.5);
  layer(patches(rows), ink, off + 0.03, 0);
  return faces;
}
// A board of its own for a name: dark wood with a lighter rim.
const wood = async (name) => tileOf((await picture(`${MC}/textures/block/${name}.png`)).data);
const DARK = await wood("dark_oak_planks"), RIM = await wood("stripped_dark_oak_log"), SNOW = await wood("snow");
function board({ at: [x, y, z], width, height, yaw }) {
  const turn = (yaw * Math.PI) / 180, right = [Math.cos(turn), 0, Math.sin(turn)], out = [-Math.sin(turn), 0, Math.cos(turn)], faces = [];
  const box = (w, h, d, from, tile) => {
    const c = (i, j, k) => [0, 1, 2].map((a) => [x, y, z][a] + right[a] * (i * w) / 2 + (a === 1 ? (j * h) / 2 : 0) + out[a] * (from + k * d));
    const side = (ring, a, b, light) => faces.push({ name: "board", exact: true, p: ring.map((q) => c(...q)), uv: [[0, b], [a, b], [a, 0], [0, 0]], tile, tint: [1, 1, 1], glow: 0, light: [light, light, light, light], lamp: [0, 0, 0, 0] });
    side([[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], w, h, 0.9); side([[1, -1, 0], [-1, -1, 0], [-1, 1, 0], [1, 1, 0]], w, h, 0.8);
    side([[1, -1, 1], [1, -1, 0], [1, 1, 0], [1, 1, 1]], d, h, 0.7); side([[-1, -1, 0], [-1, -1, 1], [-1, 1, 1], [-1, 1, 0]], d, h, 0.7);
    side([[-1, 1, 1], [1, 1, 1], [1, 1, 0], [-1, 1, 0]], w, d, 1); side([[-1, -1, 0], [1, -1, 0], [1, -1, 1], [-1, -1, 1]], w, d, 0.5);
  };
  box(width + 0.3, height + 0.3, 0.1, -0.02, RIM); box(width, height, 0.22, -0.08, DARK);
  return faces;
}
// A drawing on a wall: rows of letters, a colour for each letter, a space is left out. glow: how much it shines at night.
function drawn(rows, colours, { at: [x, y, z], width, yaw = 0, off = 0, glow = 0 }) {
  const size = width / rows[0].length, turn = (yaw * Math.PI) / 180, right = [Math.cos(turn), Math.sin(turn)], out = [-Math.sin(turn), Math.cos(turn)], faces = [];
  const point = (a, b) => [x + right[0] * a + out[0] * off, y + b, z + right[1] * a + out[1] * off];
  for (const [letter, tint] of Object.entries(colours)) for (const [a, b, w, h] of patches(rows.map((row) => [...row].map((c) => c === letter)))) {
    const x0 = (a - rows[0].length / 2) * size, x1 = x0 + w * size, y1 = (rows.length / 2 - b) * size, y0 = y1 - h * size;
    faces.push({ exact: true, name: "drawn", p: [point(x0, y0), point(x1, y0), point(x1, y1), point(x0, y1)], uv: [[0, 1], [1, 1], [1, 0], [0, 0]], tile: PLAIN, tint: colour(tint), glow, light: [1, 1, 1, 1], lamp: [0, 0, 0, 0] });
  }
  return faces;
}
const DYE = ["#1d1d21", "#b02e26", "#5e7c16", "#835432", "#3c44aa", "#8932b8", "#169c9c", "#9d9d97", "#474f52", "#f38baa", "#80c71f", "#fed83d", "#3ab3da", "#c74ebd", "#f9801d", "#f9fffe"]; // as in src/banners.js
const PATTERN = { mc: "circle", gra: "gradient", gru: "gradient_up", bs: "stripe_bottom", ts: "stripe_top", bt: "triangle_bottom", tt: "triangle_top", bts: "triangles_bottom", tts: "triangles_top", flo: "flower", mr: "rhombus", bo: "border", cbo: "curly_border", hh: "half_horizontal", ms: "stripe_middle", cs: "stripe_center", ls: "stripe_left", rs: "stripe_right", ss: "small_stripes", sc: "straight_cross", cr: "cross", moj: "mojang", cre: "creeper", sku: "skull", hhb: "half_horizontal_bottom", vh: "half_vertical", vhr: "half_vertical_right", ld: "diagonal_left", rd: "diagonal_right", lud: "diagonal_up_left", rud: "diagonal_up_right", bri: "bricks", bl: "square_bottom_left", br: "square_bottom_right", tl: "square_top_left", tr: "square_top_right", dls: "stripe_downleft", drs: "stripe_downright" };
// A cloth of the game, 20 x 40 pixels, squeezed into two tiles.
async function cloth({ at: [x, y, z], turn, facing, base, patterns, off = -0.354, size = 1 }) {
  const sheetOf = async (name) => picture(`${MC}/textures/entity/${name}.png`), layers = [[await sheetOf("banner_base"), DYE[base]]];
  for (const { p, c } of patterns) layers.push([await sheetOf(`banner/${PATTERN[p]}`), DYE[c]]);
  const two = [0, 1].map((half) => {
    const t = new Uint8Array(PX * PX * 4);
    for (let j = 0; j < PX; j += 1) for (let i = 0; i < PX; i += 1) {
      const out = [0, 0, 0], k = (j * PX + i) * 4;
      for (const [sheetData, hex] of layers) {
        const scale = sheetData.width / 64, sx = Math.floor((1 + ((i + 0.5) / PX) * 20) * scale), sy = Math.floor((1 + ((half * PX + j + 0.5) / (2 * PX)) * 40) * scale), q = (sy * sheetData.width + sx) * 4, a = sheetData.data[q + 3] / 255;
        [1, 3, 5].forEach((from, c) => { out[c] = out[c] * (1 - a) + (sheetData.data[q + c] * parseInt(hex.slice(from, from + 2), 16) / 255) * a; });
      }
      t.set([...out.map(Math.round), 255], k);
    }
    return tileOf(t);
  });
  const angle = turn === undefined ? { south: 0, north: Math.PI, east: Math.PI / 2, west: -Math.PI / 2 }[facing] : (-turn * Math.PI) / 180, s = Math.sin(angle), k = Math.cos(angle), W = (5 / 12) * size, top = 0.354 * size, H = (5 / 6) * size;
  const point = (a, b) => [x + a * k + off * s, y + b, z - a * s + off * k];
  return two.flatMap((tile, i) => [0, 1].map((back) => {
    const y1 = top - H * i, y0 = y1 - H, ring = [[-W, y0, 0, 1], [W, y0, 1, 1], [W, y1, 1, 0], [-W, y1, 0, 0]];
    if (back) ring.reverse();
    return { name: "banner", p: ring.map(([a, b]) => point(a, b)), uv: ring.map(([, , u, v]) => [u, v]), tile, tint: [1, 1, 1], glow: 0, light: [0.9, 0.9, 0.9, 0.9], lamp: [0, 0, 0, 0] };
  }));
}
// Turns faces round the middle of the plan, degrees as the yaw of the game: 90 brings what looks west to the south.
function turned(faces, degrees) {
  if (!degrees) return faces;
  const a = (degrees * Math.PI) / 180, c = Math.round(Math.cos(a) * 1e9) / 1e9, s = Math.round(Math.sin(a) * 1e9) / 1e9;
  return faces.map((f) => ({ ...f, p: f.p.map(([x, y, z]) => [x * c + z * s, y, -x * s + z * c]) }));
}

// ---------- The buildings ----------

// How a house is cut out. All coordinates are those of the island; x, y and z of a list are [from, to], both included.
//   boxes, not     what is taken and what of it stays behind; drop: more that stays behind, by place and name
//   out            slabs that are taken out of the middle, the rest moves together: { x: [[a, b], ...], y, z }. A long house
//                  becomes a short one with both of its ends
//   twice          { z } or { x }: the half in front of this plane is built again behind it, turned about (a house that stands
//                  in a slope has no back)
//   set            blocks put there or taken away (null) before all this
//   ground         height of the plate under it, wide: how far the plate reaches past the walls; bare: no plate
//   own            a function that builds it, more: one that adds drawings; cloths: banners, [pattern, dye] as in src/banners.js
//   front          the yaw its front looks to; pane: what is behind glass, null: one looks through; clear: no snow on glass and
//                  its frame; sign: another place for the name than on the island, board: it brings its own board,
//                  both: the name is on the back as well
const INSIDE = /^(tansu|scroll_rack|brush_rack|cup_|chabudai|cushion|futon|manga|wa_stool|wa_bar|wa_tools|wa_plan|wa_shelf|mirror|barber|screen_|easel|kotatsu|tatami|boards_|scroll_|string_|shoe_shelf|vat_|towel_rail|ema_|leaf_litter|candle|water_cauldron|smoker|furnace|crafting_table|shoji_screen|decorated_pot|ranma|andon|stool)/; // what a visitor finds in the rooms
const STREET = /^(cherry_leaves|pink_wool|icicle|guide|stand|lucky|cake_layer|candy|gift|sack|deer|packed_ice|rug|cloth_banner_number|cloth_banner_flag|head_|short_grass|dandelion|poppy|oxeye|azure)/; // trees of the neighbours, signposts, the sleigh and other things that lie about

// Builders of what stands nowhere on the island. y = 50 is the first block over the plate, the front looks to the south.
function dojo(put, fill) {
  fill([-6, 50, -4], [6, 50, 4], "polished_andesite");
  fill([-1, 50, 5], [1, 50, 5], "stone_brick_stairs[facing=north]");
  fill([-5, 51, -3], [5, 53, 3], (x, y, z) => {
    const side = Math.abs(x) === 5, end = Math.abs(z) === 3;
    if (!side && !end) return null;
    if (side && (end || z === 0) || end && [2, 5].includes(Math.abs(x))) return "stripped_dark_oak_log";
    if (z === 3 && x === 0) return y === 53 ? "dark_oak_planks" : `spruce_door[facing=north,half=${y === 51 ? "lower" : "upper"},hinge=left,open=false]`;
    if (y === 51) return "spruce_planks";
    return `wa_window[facing=${side ? (x > 0 ? "east" : "west") : z > 0 ? "south" : "north"}]`;
  });
  fill([-5, 54, -3], [5, 54, 3], (x, y, z) => (Math.abs(x) === 5 || Math.abs(z) === 3 ? `stripped_dark_oak_log[axis=${Math.abs(z) === 3 ? "x" : "z"}]` : "dark_oak_planks"));
  for (let k = 0; k < 5; k += 1) for (let x = -7 + k; x <= 7 - k; x += 1) for (let z = -5 + k; z <= 5 - k; z += 1) {
    const side = Math.abs(x) === 7 - k, end = Math.abs(z) === 5 - k;
    if (!side && !end) continue;
    const facing = end ? (z > 0 ? "north" : "south") : x > 0 ? "west" : "east", shape = side && end ? ((x < 0) === (z > 0) ? "outer_right" : "outer_left") : "straight";
    put(x, 54 + k, z, `deepslate_tile_stairs[facing=${facing},half=bottom,shape=${shape}]`);
  }
  fill([-2, 59, 0], [2, 59, 0], "iron_block"); for (const x of [-3, 3]) { put(x, 59, 0, "iron_block"); put(x, 60, 0, "iron_block"); }
  for (const x of [-2, 2]) put(x, 53, 4, "wa_chochin_red");
  put(-4, 51, 4, "anvil[facing=east]"); put(4, 51, 4, "wa_barbell[facing=west]"); put(5, 51, 4, "wa_kettlebells[facing=south]"); put(-6, 51, 3, "iron_block"); put(-6, 51, 2, "wa_dumbbells[facing=west]");
}
function arch(put, fill) {
  for (const x of [-6, 6]) { fill([x, 50, 0], [x, 57, 0], "cherry_log"); for (const [a, b] of [[-1, 0], [1, 0], [0, 1], [0, -1]]) put(x + a, 50, b, "flowering_azalea_leaves"); }
  // The crown: a bow of blossom from post to post, thicker over the posts.
  for (let x = -8; x <= 8; x += 1) for (let y = 53; y <= 62; y += 1) for (let z = -2; z <= 2; z += 1) {
    const bow = Math.hypot(x / 6.4, (y - 55) / 5.2), thick = Math.hypot((bow - 1) * 5.4, z * 0.95), hash = Math.abs(Math.sin(x * 12.9 + y * 78.2 + z * 37.7) * 43758.5) % 1;
    if (y > 54 && thick < 1.55 + hash * 0.55) put(x, y, z, hash < 0.2 ? "pink_wool" : "cherry_leaves");
  }
  for (const [x, y] of [[-4, 57], [4, 57], [-2, 59], [2, 59]]) put(x, y, 0, "chochin_white");
  fill([-5, 50, 3], [-4, 50, 3], "smooth_quartz_slab[type=top]"); put(-4, 51, 3, "candle_cake[lit=true]"); put(-5, 51, 3, "white_candle[candles=3,lit=true]");
  // Balloons.
  for (const [x, y, z, c] of [[4, 53, 3, "red"], [5, 54, 4, "yellow"], [6, 53, 3, "light_blue"]]) { put(x, y, z, `${c}_concrete`); fill([x, 50, z], [x, y - 1, z], "iron_chain[axis=y]"); }
}
const LETTER = [ // the back of an envelope with its flap and a seal
  "wwwwwwwwwwwwwwwwwwwwwwwwwwwwww", "wgwwwwwwwwwwwwwwwwwwwwwwwwwwgw", "wwggwwwwwwwwwwwwwwwwwwwwwwggww", "wwwwggwwwwwwwwwwwwwwwwwwggwwww", "wwwwwwggwwwwwwwwwwwwwwggwwwwww", "wwwwwwwwggwwrrrwwrrrwggwwwwwww".padEnd(30, "w"),
  "wwwwwwwwwwgrrrrrrrrrrgwwwwwwww", "wwwwwwwwwwwrrrrrrrrrrwwwwwwwww", "wwwwwwwwwwwrrrrrrrrrrwwwwwwwww", "wwwwwwwwwwwwrrrrrrrrwwwwwwwwww", "wwwwwwwwwggwwrrrrrrwwggwwwwwww", "wwwwwwwggwwwwwrrrrwwwwwggwwwww",
  "wwwwwggwwwwwwwwrrwwwwwwwwggwww", "wwwggwwwwwwwwwwwwwwwwwwwwwwggw", "wggwwwwwwwwwwwwwwwwwwwwwwwwwwg", "wwwwwwwwwwwwwwwwwwwwwwwwwwwwww"
];
function letter() {
  const paper = { w: 0xfffaf0, g: 0xd9c9ae, r: 0xd8402f }, size = [8.4, 4.48];
  const slab = (w, h, y, z, thick, tint) => [0, 90, 180, 270].map((yaw) => { const wide = yaw % 180 ? thick : w, off = yaw % 180 ? w / 2 : thick / 2; return drawn(["w"], { w: tint }, { at: [0, y, z], width: wide, yaw, off }).map((f) => ({ ...f, p: f.p.map(([a, b, c]) => [a, y + (b > y ? h / 2 : -h / 2), c]), light: Array(4).fill(yaw % 180 ? 0.7 : 0.9), glow: 0.35 })); }).flat();
  const top = (w, y, z, thick, tint) => ({ exact: true, name: "drawn", p: [[-w / 2, y, z - thick / 2], [-w / 2, y, z + thick / 2], [w / 2, y, z + thick / 2], [w / 2, y, z - thick / 2]], uv: [[0, 0], [0, 1], [1, 1], [1, 0]], tile: PLAIN, tint: colour(tint), glow: 0.35, light: [1, 1, 1, 1], lamp: [0, 0, 0, 0] });
  return [
    ...slab(size[0], size[1], 52, 0.6, 0.7, 0xe9dcc4), top(size[0], 52 + size[1] / 2, 0.6, 0.7, 0xfffaf0),
    ...[0, 180].flatMap((yaw) => drawn(LETTER, paper, { at: [0, 52, 0.6], width: size[0], yaw, off: 0.37, glow: 0.35 })),
    ...slab(7.4, 4.6, 55.2, 0.15, 0.2, 0xffffff), top(7.4, 57.5, 0.15, 0.2, 0xffffff), // the card that comes out of it
    ...[0, 180].flatMap((yaw) => written("InviteBloom", { at: [0, 55.75, 0.15], width: 7.2, height: 1.6, yaw }, { ink: 0xc7362a, rim: null, off: 0.13 }))
  ];
}

const HOUSE = {
  sorevis: {
    boxes: [[[-38, 50, -17], [-17, 77, 16]]],
    drop: (x, y, z, name) => INSIDE.test(name) || y > 71 && !/sandstone/.test(name) || y > 73 && x > -26 || /^(bricks|ladder|stone_brick_stairs|spruce_wood)$/.test(name) && y > 60 || /^(gold_block|smooth_quartz_slab)$/.test(name),
    out: { x: [[-30, -28]], z: [[-8, -2], [10, 12]] }, ground: 49, front: 270
  },
  ayalito: { // three coffee machines from its hall stand before the door: they are what the project is about
    boxes: [[[17, 50, -2], [45, 80, 22]]], drop: (x, y, z, name) => INSIDE.test(name) || x < 20 && (z > 9 || z < 2) || x < 22 && y < 55 && (z > 10 || z < 2) || x > 34 && (z < 2 || z > 14) || /^(jungle_leaves|spruce_leaves|acacia_door|jungle_slab)$/.test(name),
    out: { x: [[36, 41]], z: [[14, 17]] }, ground: 49, front: 90,
    set: Object.fromEntries(["cream", "red", "green"].flatMap((c, i) => [["low", 50], ["top", 51]].map(([half, y]) => [`19,${y},${11 + i}`, `wa_vending_${c}_${half}[facing=west]`])))
  },
  anilay: { boxes: [[[-13, 50, -52], [7, 80, -33]]], ground: 49, front: 0 },
  montix: { // without the rock it leans on
    boxes: [[[-37, 50, -28], [-10, 80, -13]]], drop: (x, y, z, name) => INSIDE.test(name) || x < -29 || y < 58 && z < -17 && x < -46 - z, ground: 49, front: 315,
    cloths: island.banners.filter(({ at: [x, , z] }) => x > -26 && x < -21 && z < -19 && z > -24).slice(2).map((one, i) => ({ ...one, at: [-27.9 + i * 1.9, 53.5, -11.9], turn: 0, facing: "south", size: 1.7 })) // the pictures from its screens, on the wall that stood against the next house
  },
  ironlab: { // on the island a dojo in a cellar, which has no outside: its windows, door, lantern and weights in a hall of their own
    own: dojo, ground: 49, sign: { at: [0, 56.3, 4.75], width: 7, height: 1.9, yaw: 0 }, board: true, both: true,
    cloths: [-3.5, 3.5].map((x) => ({ at: [x, 53.2, 4.4], facing: "south", base: 1, patterns: [{ p: "lud", c: 0 }, { p: "cs", c: 15 }] }))
  },
  smari: { boxes: [[[-8, 50, -19], [-5, 57, -15]]], ground: 49, front: 270 },
  kartext: {
    boxes: [[[-15, 50, 16], [-7, 56, 19]]], twice: { z: 19 }, ground: 49, front: 180,
    drop: (x, y, z, name) => /^birch/.test(name) || /^(stone|andesite|polished|cobble|tuff|mossy)/.test(name),
    sign: { at: [-11, 56.9, 18.95], width: 6.4, height: 1.7, yaw: 180 }, board: true
  },
  invitebloom: { // has no house on the island: a letter as large as one under an arch in blossom
    own: arch, ground: 49, more: letter
  },
  genesis: { // the savanna under its dome, without the gallery around it and the storey between
    boxes: [[[45, 48, -23], [65, 76, -3]]], drop: (x, y, z, name) => Math.hypot(x - 55, z + 13) > 9.3 || y > 55 && Math.hypot(x - 55, z + 13) > 8.8 && y < 63,
    out: { y: [[52, 62]] }, pane: null, clear: true, ground: 47, front: 90, sign: { at: [45.9, 49.3, -13], width: 7.6, height: 2, yaw: 90 }, board: true
  }
};
const signOf = (id) => HOUSES.find((h) => h.project === id)?.sign;
const inBox = (x, y, z, [a, b]) => x >= a[0] && x <= b[0] && y >= a[1] && y <= b[1] && z >= a[2] && z <= b[2];
const AXES = ["x", "y", "z"];

// The largest heap of blocks that touch each other, corners included: what hung on something that stayed behind falls away.
function largest(blocks) {
  const left = new Set(blocks.keys());
  let best = [];
  for (const start of blocks.keys()) {
    if (!left.delete(start)) continue;
    const heap = [start];
    for (const k of heap) {
      const [x, y, z] = k.split(",").map(Number);
      for (let a = -1; a < 2; a += 1) for (let b = -1; b < 2; b += 1) for (let c = -1; c < 2; c += 1) { const n = spot(x + a, y + b, z + c); if (left.delete(n)) heap.push(n); }
    }
    if (heap.length > best.length) best = heap;
  }
  return new Map(best.map((k) => [k, blocks.get(k)]));
}
// The same block turned about: its model by half a turn, its neighbours change sides.
const ABOUT = { north: "south", south: "north", east: "west", west: "east" }, about = new Map();
function turnedAbout(p) {
  if (!about.has(p)) {
    const { name, props, parts } = palette[p], next = Object.fromEntries(Object.entries(props ?? {}).map(([k, v]) => [ABOUT[k] ?? k, k === "facing" ? ABOUT[v] ?? v : v]));
    about.set(p, palette.push({ name, props: props && next, parts: parts.map((part) => ({ ...part, y: ((part.y ?? 0) + 180) % 360 })) }) - 1);
  }
  return about.get(p);
}

async function house(id) {
  const plan = HOUSE[id], { boxes = [], not = [], drop, set = {}, out = {}, twice, ground, wide = 1, pane, clear } = plan;
  let blocks = new Map();
  if (plan.own) {
    const put = (x, y, z, state) => (state === null ? blocks.delete(spot(x, y, z)) : blocks.set(spot(x, y, z), blockOf(state)));
    plan.own(put, (a, b, state) => { for (let x = a[0]; x <= b[0]; x += 1) for (let y = a[1]; y <= b[1]; y += 1) for (let z = a[2]; z <= b[2]; z += 1) put(x, y, z, typeof state === "function" ? state(x, y, z) : state); });
  }
  if (boxes.length) for (const [k, p] of cells) {
    const [x, y, z] = k.split(",").map(Number);
    if (boxes.some((box) => inBox(x, y, z, box)) && !not.some((box) => inBox(x, y, z, box)) && !STREET.test(palette[p].name) && !drop?.(x, y, z, palette[p].name)) blocks.set(k, p);
  }
  for (const [k, state] of Object.entries(set)) if (state === null) blocks.delete(k); else blocks.set(k, blockOf(state));
  // Slabs out of the middle.
  const gone = (axis, v) => (out[axis] ?? []).some(([a, b]) => v >= a && v <= b), moved = (at) => at.map((v, i) => v - (out[AXES[i]] ?? []).reduce((sum, [a, b]) => sum + (v > b ? b - a + 1 : 0), 0));
  blocks = new Map([...blocks].map(([k, p]) => [k.split(",").map(Number), p]).filter(([at]) => !at.some((v, i) => gone(AXES[i], v))).map(([at, p]) => [spot(...moved(at)), p]));
  if (twice) {
    const axis = AXES.findIndex((a) => a in twice), mid = [0, 1, 2].map((k) => (Math.min(...[...blocks.keys()].map((q) => Number(q.split(",")[k]))) + Math.max(...[...blocks.keys()].map((q) => Number(q.split(",")[k])))) / 2);
    mid[axis] = twice[AXES[axis]];
    for (const [k, p] of [...blocks]) { const [x, y, z] = k.split(",").map(Number), there = spot(2 * mid[0] - x, y, 2 * mid[2] - z); if (!blocks.has(there)) blocks.set(there, turnedAbout(p)); }
  }
  if (!plan.own) blocks = largest(blocks);
  if (ground !== null) plate(blocks, ground, wide);
  let faces = await mesh(blocks, pane);
  if (ground !== null) for (const f of faces) if (f.name === "grass_block" && f.at[1] === ground && normalOf(f)[1] > 0.9) Object.assign(f, { tile: SNOW, tint: [1, 1, 1] }); // snow lies under the eaves too
  if (clear) { const glass = new Set([...blocks].filter(([, p]) => /glass|copper/.test(palette[p].name)).map(([k]) => k)); faces = faces.filter((f) => f.name !== "snow" || !glass.has(spot(f.at[0], f.at[1] - 1, f.at[2]))); }
  const sign = plan.sign ?? signOf(id);
  if (sign) {
    const text = plan.title ?? portfolio.projects.find((p) => p.slug === id).title.replace(/ ERP$/, ""), add = (one) => faces.push(...written(text, one, { off: plan.board ? 0.16 : 0.05 }), ...(plan.board ? board(one) : []));
    add({ ...sign, at: moved(sign.at) });
    if (twice || plan.both) { const [lo, hi] = [Math.min, Math.max].map((f) => [0, 2].map((k) => f(...[...blocks.keys()].map((q) => Number(q.split(",")[k]))))), at = moved(sign.at); add({ ...sign, at: [lo[0] + hi[0] - at[0], at[1], lo[1] + hi[1] - at[2]], yaw: sign.yaw + 180 }); }
  }
  for (const banner of island.banners) if (!plan.bannerless && boxes.some((box) => inBox(...banner.at.map(Math.round), box))) faces.push(...await cloth({ ...banner, at: moved(banner.at) }));
  for (const one of plan.cloths ?? []) faces.push(...await cloth(one));
  if (plan.more) faces.push(...plan.more());
  return faces;
}
// A thin plate of snowy ground, wider than the house by so many blocks; eight corners, whatever stands on it.
function plate(blocks, ground, wide) {
  const snowy = blockOf("grass_block[snowy=true]"), feet = [...blocks.keys()].map((k) => k.split(",").map(Number)).filter(([, y]) => y <= ground + 1), ways = [(x) => x, (x, z) => z, (x, z) => (x + z) * 0.72, (x, z) => (x - z) * 0.72];
  const lo = ways.map((way) => Math.min(...feet.map(([x, , z]) => way(x, z))) - wide), hi = ways.map((way) => Math.max(...feet.map(([x, , z]) => way(x, z))) + wide);
  for (let x = lo[0]; x <= hi[0]; x += 1) for (let z = lo[1]; z <= hi[1]; z += 1) if (ways.every((way, i) => way(x, z) >= lo[i] - 0.01 && way(x, z) <= hi[i] + 0.01)) blocks.set(spot(x, ground, z), snowy);
}
const LEAST = 18; // points: what never shows more than this from any side is not missed. Names, banners and thin chains stay.
function finish(id, faces, front = 0) {
  const flat = flattened(faces), seen = visible(flat), outside = flat.filter((f, i) => seen[i] > (f.exact || /chain/.test(f.name) ? 0 : LEAST)), joined = merged(outside);
  console.log(`${id}: ${faces.length} faces, ${outside.length} seen from outside, ${joined.length} after joining (${joined.length * 2} triangles)`);
  return { id, faces: turned(joined, front) };
}

// ---------- Ores and items: pixels with a depth ----------

const { ITEMS, ORES } = await import("../src/stage/models.js"); // what there is and what it stands for: the table is there, the page needs it too
const NONE = [0, 0, 0, 0];
// The pixels of a mask as boxes of a depth, in pixels: seen from the front, each side only where the mask ends.
// at(x, y, z) puts a corner to its place, y goes down like in the picture.
function boxes(mask, tile, { back, front, glow = () => 0, both = false, at }) {
  const on = (x, y) => Boolean(mask[y]?.[x]), faces = [], face = (ring, uv, light, g) => faces.push({ name: "pixels", p: ring.map((q) => at(...q)), uv: uv.map(([u, v]) => [u / PX, v / PX]), tile, tint: [1, 1, 1], glow: g, light: Array(4).fill(light), lamp: NONE });
  for (const [x, y, w, h] of patches(mask.map((row) => row.map(Boolean)))) {
    const g = glow(x, y);
    face([[x, y + h, front], [x + w, y + h, front], [x + w, y, front], [x, y, front]], [[x, y + h], [x + w, y + h], [x + w, y], [x, y]], 1, g);
    if (both) face([[x + w, y + h, back], [x, y + h, back], [x, y, back], [x + w, y, back]], [[x + w, y + h], [x, y + h], [x, y], [x + w, y]], 0.94, g);
  }
  for (const [dx, dy, light] of [[-1, 0, 0.74], [1, 0, 0.74], [0, -1, 0.97], [0, 1, 0.55]]) for (let line = 0; line < PX; line += 1) for (let from = 0; from < PX; from += 1) {
    const here = (i) => (dx ? on(line, i) && !on(line + dx, i) : on(i, line) && !on(i, line + dy));
    if (!here(from)) continue;
    let to = from + 1; while (to < PX && here(to)) to += 1;
    const mid = line + 0.5, edge = line + (dx + dy > 0 ? 1 : 0), g = glow(dx ? line : from, dx ? from : line);
    if (dx) { const [near, far] = dx > 0 ? [front, back] : [back, front]; face([[edge, to, near], [edge, to, far], [edge, from, far], [edge, from, near]], [[mid, to], [mid, to], [mid, from], [mid, from]], light, g); }
    else { const [low, up] = dy > 0 ? [back, front] : [front, back]; face([[from, edge, low], [to, edge, low], [to, edge, up], [from, edge, up]], [[from, mid], [to, mid], [to, mid], [from, mid]], light, g); }
    from = to;
  }
  return faces;
}
const pixelsOf = async (file) => { const { data } = await picture(`${MC}/textures/${file}.png`); return Array.from({ length: PX }, (_, y) => Array.from({ length: PX }, (_, x) => [...data.subarray((y * PX + x) * 4, (y * PX + x) * 4 + 4)])); };

// An item is its picture, one pixel thick. What is empty gets the colour next to it: nothing has to be cut out of the picture.
async function item(name) {
  const pixels = await pixelsOf(`item/${name}`), mask = pixels.map((row) => row.map((c) => c[3] > 127)), full = pixels.map((row) => row.map((c) => c));
  for (let y = 0; y < PX; y += 1) for (let x = 0; x < PX; x += 1) if (!mask[y][x]) {
    let best = Infinity;
    for (let b = 0; b < PX; b += 1) for (let a = 0; a < PX; a += 1) if (mask[b][a] && Math.hypot(a - x, b - y) < best) { best = Math.hypot(a - x, b - y); full[y][x] = pixels[b][a]; }
  }
  const tile = tileOf(full.flat().flatMap((c) => [c[0], c[1], c[2], 255]));
  return { id: name, high: 1, step: 1024, faces: boxes(mask, tile, { back: 0, front: 1, both: true, at: (x, y, z) => [x / PX, (PX - y) / PX, z / PX] }) };
}

// An ore is its block with the mineral standing out of the stone; it shines a little in the dark, coal does not.
const OUT_OF_STONE = 0.62;
async function ore(block, i) {
  if (palette[cells.get(spot(...FORGE.ores[i]))]?.name !== block) throw new Error(`the forge has another ore than ${block} at place ${i}`);
  const pixels = await pixelsOf(`block/${block}`), stone = new Set((await pixelsOf("block/stone")).flat().map((c) => c.slice(0, 3).join())), mineral = ([r, g, b]) => { const most = Math.max(r, g, b); return !stone.has([r, g, b].join()) && (most - Math.min(r, g, b) > most * 0.14 || most < 72 || most > 205); }, mask = pixels.map((row) => row.map(mineral)); // the paler greys around it are stone too
  const tile = tileOf(pixels.flat(2)), bright = (x, y) => (block === "coal_ore" ? 0 : 0.35 + 0.45 * (Math.max(...pixels[y][x].slice(0, 3)) / 255)), faces = [];
  const h = PX / 2, SIDE = [[(x, y, z) => [x - h, h - y, h + z], 0.86], [(x, y, z) => [h - x, h - y, -h - z], 0.8], [(x, y, z) => [h + z, h - y, h - x], 0.68], [(x, y, z) => [-h - z, h - y, x - h], 0.68], [(x, y, z) => [x - h, h + z, y - h], 1], [(x, y, z) => [x - h, -h - z, h - y], 0.5]];
  for (const [place, light] of SIDE) {
    const at = (x, y, z) => place(x, y, z).map((v) => v / PX);
    faces.push({ name: "stone", p: [at(0, PX, 0), at(PX, PX, 0), at(PX, 0, 0), at(0, 0, 0)], uv: [[0, 1], [1, 1], [1, 0], [0, 0]], tile, tint: [1, 1, 1], glow: 0, light: Array(4).fill(light * 0.93), lamp: NONE });
    for (const f of boxes(mask, tile, { back: 0, front: OUT_OF_STONE, glow: bright, at })) faces.push({ ...f, light: f.light.map((v) => Math.min(1, v * light * 1.08)) });
  }
  return { id: block, step: 1024, faces };
}

mkdirSync(OUT, { recursive: true });
if (!only.length || only.includes("things")) {
  const ores = [], items = [];
  for (const [i, { block }] of ORES.entries()) ores.push(await ore(block, i));
  for (const name of Object.keys(ITEMS)) items.push(await item(name));
  const list = [...new Set([...ores, ...items].flatMap(({ faces }) => faces.map((f) => f.tile)))], layerOf = (tile) => list.indexOf(tile);
  console.log(`things.webp: ${list.length} pictures, ${await sheet("things.webp", list)} bytes`);
  for (const [name, all] of Object.entries({ ores, items })) { const { data, heads } = pack(all, layerOf); writeFileSync(`${OUT}/${name}.bin`, data); console.log(`${name}.bin: ${data.length} bytes, triangles ${heads.map((h) => `${h.id} ${h.faces * 2}`).join(", ")}`); }
}
const built = [];
for (const id of Object.keys(HOUSE).filter((name) => !only.length || only.includes(name))) built.push(finish(id, await house(id), HOUSE[id].front));
if (built.length) {
  for (const { id, faces } of built) { const many = new Set(faces.map((f) => f.tile)).size; if (many > 256) throw new Error(`${id} has ${many} pictures, a phone may take only 256 at once`); }
  const list = [...new Set(built.flatMap(({ faces }) => faces.map((f) => f.tile)))].sort((a, b) => a - b), layers = new Map(list.map((id, i) => [id, i]));
  console.log(`buildings.webp: ${list.length} pictures, ${await sheet("buildings.webp", list)} bytes`);
  for (const one of built) { const { data, heads } = pack([one], (id) => layers.get(id)); writeFileSync(`${OUT}/${one.id}.bin`, data); console.log(`${one.id}.bin: ${data.length} bytes, ${heads[0].size.join(" x ")}`); }
}
