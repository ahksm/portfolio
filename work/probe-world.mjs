import { readRegionBlocks } from "./mca.mjs";

const SAVES = "C:/Users/user/AppData/Roaming/.minecraft/saves";
const world = process.argv[2] || "New World (1)";
const R = Number(process.argv[3] || 80); // half-size of probe box around origin

const t0 = Date.now();
const { palette, props, blocks } = readRegionBlocks(`${SAVES}/${world}`,
  { minX: -R, minY: -64, minZ: -R, maxX: R, maxY: 250, maxZ: R });

// extent of the build
let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
const counts = new Map();
for (const [x, y, z, idx] of blocks) {
  lo = [Math.min(lo[0], x), Math.min(lo[1], y), Math.min(lo[2], z)];
  hi = [Math.max(hi[0], x), Math.max(hi[1], y), Math.max(hi[2], z)];
  const n = palette[idx];
  counts.set(n, (counts.get(n) || 0) + 1);
}
const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25);
console.log(JSON.stringify({
  world, ms: Date.now() - t0, totalBlocks: blocks.length,
  uniqueStates: palette.length,
  extent: { lo, hi },
  topBlocks: top
}, null, 2));
