// Finds the closed-in places nobody is meant to see (cavities under the houses, attics without a way up) and the
// places one can jump down to but not walk away from. Writes what to fill to work/map/closed.json and where to hang
// ladders to work/map/ladders.json; 92-closed.mjs does it. Needs the real light and the real ways, so it runs in a browser:
//   PORT=4183 node server.js &  PLAYWRIGHT=/path/to/playwright-core node work/find-voids.mjs http://127.0.0.1:4183/
// After changes to the map: empty both lists ("[]"), build the map, run this, build the map again.
import { writeFileSync } from "node:fs";
const { chromium } = await import(process.env.PLAYWRIGHT ? `${process.env.PLAYWRIGHT}/index.mjs` : "playwright-core");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
await page.goto(process.argv[2]);
await page.waitForFunction(() => { const e = document.querySelector("#loading-screen"); return !e || e.hidden || e.classList.contains("hidden"); }, null, { timeout: 180000 });
await page.click("#play-button"); await page.waitForTimeout(800);
const { runs, ladders, left } = await page.evaluate(() => {
  const { world, game, player } = __voxel;
  const { lo, hi } = world.bounds, X0 = Math.floor(lo.x ?? lo[0]) - 3, Y0 = Math.floor(lo.y ?? lo[1]) - 3, Z0 = Math.floor(lo.z ?? lo[2]) - 3;
  const nx = Math.ceil(hi.x ?? hi[0]) + 3 - X0, ny = Math.ceil(hi.y ?? hi[1]) + 4 - Y0, nz = Math.ceil(hi.z ?? hi[2]) + 3 - Z0, N = nx * ny * nz, up = nx * nz;
  const id = (x, y, z) => ((y - Y0) * nz + z - Z0) * nx + x - X0, at = (i) => [i % nx + X0, Math.floor(i / up) + Y0, Math.floor(i / nx) % nz + Z0];
  const full = new Uint8Array(N), taken = new Uint8Array(N), sky = new Uint8Array(N);
  for (let z = Z0; z < Z0 + nz; z += 1) for (let x = X0; x < X0 + nx; x += 1) {
    let open = 1;
    for (let y = Y0 + ny - 1; y >= Y0; y -= 1) {
      const i = id(x, y, z), name = world.nameAt(x, y, z);
      if (name) taken[i] = 1;
      if (world.solidAt(x, y, z) && !/_door$|_gate$|trapdoor$/.test(name) && (world.boxesAt(x, y, z) ?? [[0, 0, 0, 1, 1, 1]]).some((b) => b[3] - b[0] > 0.6 && b[5] - b[2] > 0.6 && b[4] - b[1] > 0.3)) { full[i] = 1; open = 0; }
      sky[i] = open;
    }
  }
  const STEP = [1, -1, nx, -nx, up, -up];
  const inside = (i) => { const x = i % nx, y = Math.floor(i / up), z = Math.floor(i / nx) % nz; return x > 0 && y > 0 && z > 0 && x < nx - 1 && y < ny - 2 && z < nz - 1; };
  const fits = (i) => inside(i) && !full[i] && !full[i + up];
  const first = id(Math.round(player.pos.x), 95, Math.round(player.pos.z)), fly = new Uint8Array(N), queue = [first]; // whatever one who flies fits into
  fly[first] = 1;
  for (const i of queue) for (const s of STEP) if (!fly[i + s] && fits(i + s)) { fly[i + s] = 1; queue.push(i + s); }
  const way = game.companion.way, near = new Uint8Array(N);
  while (!way.grow(player.pos, 50));
  for (const n of way.nodes.values()) if (n) for (let a = -2; a <= 2; a += 1) for (let b = -2; b <= 2; b += 1) for (let h = -1; h <= 3; h += 1) { const i = id(n.x + a, n.y + h, n.z + b); if (Math.abs(a) + Math.abs(b) < 3) near[i] = 1; }
  // The vault over the spawn stays as it is: one sees the clock through it.
  for (let x = -6; x <= 7; x += 1) for (let y = 54; y <= 63; y += 1) for (let z = -4; z <= 11; z += 1) near[id(x, y, z)] = 1;
  const low = 45, dark = [], seen = new Uint8Array(N);
  for (const i of queue) { const [x, y, z] = at(i); if (y < low || sky[i] || near[i] || world.under(x, y, z)) continue; const l = world.lightAt(x, y, z); if (l[0] <= 0.35 && l[1] <= 0.35) { dark.push(i); seen[i] = 1; } }
  // From the dark on towards the opening, as long as there are walls around: three of the four sides within eight blocks and a ceiling.
  const walled = (i) => { let n = 0; for (const s of [1, -1, nx, -nx]) for (let k = 1; k <= 8; k += 1) { if (!inside(i + s * k)) break; if (full[i + s * k]) { n += 1; break; } } return n > 2; };
  for (const i of dark) for (const s of STEP) { const j = i + s; if (seen[j] || !fly[j] || sky[j] || near[j] || Math.floor(j / up) + Y0 < low || !walled(j)) continue; const [x, y, z] = at(j); if (world.under(x, y, z)) continue; seen[j] = 1; dark.push(j); }
  // The room for the head belongs to it; groups of less than six are cracks, not rooms.
  const group = new Uint8Array(N), keep = new Set();
  for (const i of dark) { if (group[i]) continue; const q = [i]; group[i] = 1; for (const k of q) for (const s of STEP) if (seen[k + s] && !group[k + s]) { group[k + s] = 1; q.push(k + s); } if (q.length > 5) for (const k of q) { keep.add(k); keep.add(k + up); } }
  const cells = [...keep].filter((i) => !taken[i] && !near[i]).sort((a, b) => a - b), out = [];
  for (const i of cells) { const last = out[out.length - 1]; const [x, y, z] = at(i); if (last && last[1] === x - 1 && last[2] === y && last[3] === z) last[1] = x; else out.push([x, x, y, z]); }
  // ---- Places without a way out ----
  const all = [...way.nodes.values()].filter(Boolean), safe = new Set(), filled = new Set(cells), ladders = [];
  const save = (from) => { const q = [from]; safe.add(from); for (const n of q) for (const [m] of n.in) if (!safe.has(m)) { safe.add(m); q.push(m); } return q.length; };
  save(all.reduce((a, n) => (Math.hypot(n.x - player.pos.x, n.feet - player.pos.y, n.z - player.pos.z) < Math.hypot(a.x - player.pos.x, a.feet - player.pos.y, a.z - player.pos.z) ? n : a)));
  const free = (x, y, z) => (!taken[id(x, y, z)] || /_leaves$/.test(world.nameAt(x, y, z))) && !filled.has(id(x, y, z)), soft = (x, y, z) => free(x, y, z) || /^(snow|short_grass|vine)$/.test(world.nameAt(x, y, z) ?? "");
  const wall = (x, y, z) => filled.has(id(x, y, z)) || (full[id(x, y, z)] && !/slab|stairs|fence|wall$|door|leaves|glass|lantern|bars/.test(world.nameAt(x, y, z)));
  const SIDE = { west: [1, 0], east: [-1, 0], north: [0, 1], south: [0, -1] }; // the way a ladder faces, and where its wall is
  for (;;) {
    let best = null;
    for (const n of all) {
      if (safe.has(n) || n.name) continue;
      for (const [facing, [a, b]] of Object.entries(SIDE)) for (let top = n.y + 2; top <= n.y + 8; top += 1) {
        const m = way.nodes.get(`${n.x + a},${top},${n.z + b}`);
        if (!m || !safe.has(m) || m.name) continue;
        let good = soft(n.x, n.y, n.z) && free(n.x, top, n.z) && free(n.x, top + 1, n.z);
        for (let y = n.y; y < top && good; y += 1) good = wall(n.x + a, y, n.z + b) && (y === n.y || free(n.x, y, n.z));
        if (!good) continue;
        const seen = new Set([n]), q = [n]; for (const k of q) for (const [m2] of k.in) if (!safe.has(m2) && !seen.has(m2)) { seen.add(m2); q.push(m2); }
        if (!best || q.length > best.saves || (q.length === best.saves && top - n.y < best.top - best.n.y)) best = { n, top, facing, saves: q.length };
      }
    }
    if (!best) break;
    ladders.push([best.n.x, best.n.y, best.top - 1, best.n.z, best.facing]);
    save(best.n);
  }
  return { runs: out, ladders, left: all.filter((n) => !safe.has(n)).map((n) => [n.x, n.y, n.z]) };
});
writeFileSync(new URL("map/closed.json", import.meta.url), `[\n${runs.map((r) => JSON.stringify(r)).join(",\n")}\n]\n`);
console.log(`${runs.reduce((n, [a, b]) => n + b - a + 1, 0)} cells in ${runs.length} rows`);
writeFileSync(new URL("map/ladders.json", import.meta.url), `[\n${ladders.map((r) => JSON.stringify(r)).join(",\n")}\n]\n`);
console.log(`${ladders.length} ladders; still no way out of ${left.length} places: ${left.slice(0, 40).map((c) => c.join(",")).join(" ")}`);
await browser.close();
