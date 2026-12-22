// The pictures of the flagstones (flagstones.mjs), drawn here and not taken from anywhere: stones as a mason lays them, of every size
// and shape, over a field of 8 by 8 blocks that goes on without a seam. A picture for one block
// shows five small stones at best, and from the eyes of a walker that is a flicker; a stone one can stand on is not.
import { deflateSync } from "node:zlib";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

export const FIELD = 8; // blocks
const PX = 16, N = FIELD * PX, wrap = (v, n = N) => ((v % n) + n) % n, near = (v) => wrap(v + N / 2) - N / 2;
const random = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// Soft noise that goes on over the edge of the field: about 0, seldom over 2. size in pixels, wide: how much longer than high.
export function haze(size, seed, wide = 1, n = N) {
  const next = random(seed); let a = Float32Array.from({ length: n * n }, () => next() - 0.5);
  const blur = (dx, dz, s) => {
    const r = Math.ceil(s * 2.5), w = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * s * s))), out = new Float32Array(n * n);
    for (let z = 0; z < n; z += 1) for (let x = 0; x < n; x += 1) { let v = 0; for (let i = -r; i <= r; i += 1) v += w[i + r] * a[wrap(z + dz * i, n) * n + wrap(x + dx * i, n)]; out[z * n + x] = v; }
    a = out;
  };
  blur(1, 0, size * wide); blur(0, 1, size);
  const mean = a.reduce((p, q) => p + q, 0) / a.length, dev = Math.sqrt(a.reduce((p, q) => p + (q - mean) ** 2, 0) / a.length);
  return a.map((v) => (v - mean) / dev);
}

// The stones: { own, gap } for every pixel: whose it is, and how far it is from the joint.
// Three sizes: a few great ones, middle ones, and small ones that fill what is left between them.
function laid(count, seed, [great, middle, few] = [44, 12, 0.42]) {
  const next = random(seed), at = Array.from({ length: count }, () => [next() * N, next() * N]), big = at.map(() => { const r = next(); return r < few ? 0 : r < few + (1 - few) * 0.62 ? middle : great; }), own = new Uint16Array(N * N);
  const share = () => { for (let z = 0; z < N; z += 1) for (let x = 0; x < N; x += 1) { let best = Infinity; for (let i = 0; i < count; i += 1) { const d = near(x + 0.5 - at[i][0]) ** 2 + near(z + 0.5 - at[i][1]) ** 2 - big[i]; if (d < best) { best = d; own[z * N + x] = i; } } } };
  share();
  for (let pass = 0; pass < 3; pass += 1) { // each to the middle of what it has: no splinters
    const sum = at.map(() => [0, 0, 0]);
    for (let z = 0; z < N; z += 1) for (let x = 0; x < N; x += 1) { const i = own[z * N + x], s = sum[i]; s[0] += near(x + 0.5 - at[i][0]); s[1] += near(z + 0.5 - at[i][1]); s[2] += 1; }
    sum.forEach(([a, b, n], i) => { if (n) at[i] = [wrap(at[i][0] + a / n), wrap(at[i][1] + b / n)]; });
    share();
  }
  const gap = new Float32Array(N * N);
  for (let z = 0; z < N; z += 1) for (let x = 0; x < N; x += 1) {
    const i = own[z * N + x], d = (k) => near(x + 0.5 - at[k][0]) ** 2 + near(z + 0.5 - at[k][1]) ** 2 - big[k], mine = d(i); let least = 99;
    for (let k = 0; k < count; k += 1) { if (k === i) continue; const far = Math.hypot(near(at[k][0] - at[i][0]), near(at[k][1] - at[i][1])); if (far < 62) least = Math.min(least, (d(k) - mine) / (2 * far)); }
    gap[z * N + x] = least;
  }
  return { own, gap, count };
}

const STONE = [[122, 124, 127], [118, 119, 119], [128, 126, 122]], EARTH = [80, 81, 85];
export const SNOW = [238, 243, 248];
/**
 * The field as colours: N x N x 3. joint: how wide the joints are (half of it, in pixels); white: how much of them is full of snow, 0..1.
 */
export function flags({ count = 128, seed = 3, joint = 0.9, white = 0, sizes } = {}) {
  const { own, gap } = laid(count, seed, sizes), next = random(seed + 9), tone = Array.from({ length: count }, () => (next() + next() + next() - 1.5) * 9), hue = Array.from({ length: count }, () => { const r = next(); return r < 0.6 ? 0 : r < 0.86 ? 1 : 2; });
  const wobble = haze(2.2, seed + 1), grain = haze(0.6, seed + 2, 2.2), stain = haze(3, seed + 4, 1.6), dirt = haze(1, seed + 5), drift = haze(5, seed + 6), fine = haze(1.2, seed + 7);
  const open = gap.map((g, k) => (g + Math.max(-1, Math.min(0.5, wobble[k])) * 0.35 < joint ? 1 : 0)), at = (x, z) => open[wrap(z) * N + wrap(x)], out = new Uint8Array(N * N * 3);
  const level = white <= 0 ? 99 : white >= 1 ? -99 : (0.5 - white) * 3;
  for (let z = 0; z < N; z += 1) for (let x = 0; x < N; x += 1) {
    const k = z * N + x; let c;
    if (open[k]) c = drift[k] + fine[k] * 0.35 > level ? SNOW.map((v) => v + fine[k] * 2) : EARTH.map((v) => v + dirt[k] * 5);
    else {
      const edge = at(x, z - 1) || at(x - 1, z) ? 10 : at(x, z + 1) || at(x + 1, z) ? -11 : 0;
      c = STONE[hue[own[k]]].map((v) => v + tone[own[k]] + grain[k] * 2.6 + stain[k] * 3 + edge);
    }
    c.forEach((v, i) => { out[k * 3 + i] = Math.max(0, Math.min(255, Math.round(v / 3) * 3)); });
  }
  return out;
}
// One block of the field, as RGBA.
export const cut = (field, i, j) => { const out = new Uint8Array(PX * PX * 4); for (let z = 0; z < PX; z += 1) for (let x = 0; x < PX; x += 1) { const k = ((j * PX + z) * N + i * PX + x) * 3; out.set([field[k], field[k + 1], field[k + 2], 255], (z * PX + x) * 4); } return out; };

// ---- Snow over the edge ----
// So much snow lies at the four corners of a block (north-west, north-east, south-west, south-east; 0..1); where there is more than
// a half of it the block is white. Neighbours share their corners, so the edge runs on from block to block, ragged by a noise that
// is the same on every border. kind: the middle of the block has it another way.
const same = haze(1.5, 501, 1, PX), other = [haze(1.7, 502, 1, PX), haze(1.7, 503, 1, PX)], fleck = haze(1, 504, 1, PX);
export function cover([nw, ne, sw, se], kind = 0) {
  const deep = (x, z) => {
    const u = (x + 0.5) / PX, v = (z + 0.5) / PX, k = wrap(z, PX) * PX + wrap(x, PX), inside = Math.max(0, Math.sin(Math.PI * u) * Math.sin(Math.PI * v));
    return (nw * (1 - u) + ne * u) * (1 - v) + (sw * (1 - u) + se * u) * v + same[k] * 0.075 * (1 - inside) + other[kind][k] * 0.12 * inside;
  };
  const out = new Uint8Array(PX * PX * 4); let any = false;
  for (let z = 0; z < PX; z += 1) for (let x = 0; x < PX; x += 1) {
    if (deep(x, z) <= 0.5) continue;
    any = true;
    const rim = deep(x, z + 1) <= 0.5 || deep(x + 1, z) <= 0.5 ? [196, 209, 226] : deep(x, z - 1) <= 0.5 || deep(x - 1, z) <= 0.5 ? [250, 252, 254] : SNOW.map((c) => c + fleck[z * PX + x] * 1.6);
    out.set([...rim.map((c) => Math.max(0, Math.min(255, Math.round(c)))), 255], (z * PX + x) * 4);
  }
  return any ? out : null;
}

// ---- A slab one steps on, for the stairs ----
export function tread(seed, plain = false) {
  const grain = haze(0.7, seed, 2.4, PX), stain = haze(3, seed + 1, 1, PX), out = new Uint8Array(PX * PX * 4);
  for (let z = 0; z < PX; z += 1) for (let x = 0; x < PX; x += 1) { const k = z * PX + x, e = plain ? -8 : x === 15 ? -34 : x === 0 ? 7 : z % 8 === 0 ? 9 : z % 8 === 7 ? -9 : 0; out.set([124, 126, 128].map((v) => Math.round((v + grain[k] * 2.6 + stain[k] * 3 + e) / 3) * 3).concat(255), k * 4); }
  return out;
}

// ---- Written as a picture ----
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const v of b) c = CRC[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8); out.writeUInt32BE(data.length); body.copy(out, 4); out.writeUInt32BE(crc(body), body.length + 4); return out; };
export function png(rgba, w = PX, h = PX) {
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 6, 0, 0, 0], 8);
  const rows = Buffer.concat(Array.from({ length: h }, (_, z) => Buffer.concat([Buffer.from([0]), Buffer.from(rgba.subarray(z * w * 4, (z + 1) * w * 4))])));
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(rows, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}
// assets/minecraft is where the page and the build look for the pictures of blocks; it is not in git, so they are written anew.
const FOLDER = "assets/minecraft/textures/block";
export function picture(name, rgba) {
  const file = `${FOLDER}/${name}.png`, data = png(rgba); mkdirSync(FOLDER, { recursive: true });
  if (!existsSync(file) || !readFileSync(file).equals(data)) writeFileSync(file, data);
  return `block/${name}`;
}
