// Convert a pre-1.13 world save -> compact JSON the browser renders.
// Usage: node work/import-world.mjs "<worldDir>" [outDir]
import { writeFileSync, mkdirSync, readFileSync, existsSync } from "node:fs";
import { iterChunks } from "./mca.mjs";
import { legacyToModern } from "./legacy-blocks.mjs";

const BS = "assets/minecraft/blockstates";
const MODELS = "assets/minecraft/models";
const strip = (s) => s.replace(/^minecraft:/, "");

// Resolve a modern block (name+props) -> [{model, x, y}] via its blockstate JSON.
const stateCache = new Map();
function loadState(name) {
  if (stateCache.has(name)) return stateCache.get(name);
  let json = null;
  const f = `${BS}/${name}.json`;
  if (existsSync(f)) { try { json = JSON.parse(readFileSync(f, "utf8")); } catch { /* */ } }
  stateCache.set(name, json);
  return json;
}
function resolveState(name, props = {}) {
  const st = loadState(name);
  if (!st) return [{ model: `block/${name}`, x: 0, y: 0 }];
  if (st.variants) {
    // pick the variant key whose every k=v is satisfied by props
    let chosen = null;
    for (const key of Object.keys(st.variants)) {
      const ok = key === "" || key.split(",").every((kv) => {
        const [k, v] = kv.split("="); return String(props[k]) === v;
      });
      if (ok) { chosen = st.variants[key]; break; }
    }
    if (!chosen) chosen = st.variants[Object.keys(st.variants)[0]];
    const v = Array.isArray(chosen) ? chosen[0] : chosen;
    return [{ model: strip(v.model), x: v.x || 0, y: v.y || 0 }];
  }
  if (st.multipart) {
    // Apply every part whose `when` condition matches the block's props (post +
    // connecting sides), so fences/walls/bars connect to their neighbours.
    const parts = [];
    for (const m of st.multipart) {
      if (!matchWhen(m.when, props)) continue;
      const a = Array.isArray(m.apply) ? m.apply[0] : m.apply;
      parts.push({ model: strip(a.model), x: a.x || 0, y: a.y || 0 });
    }
    return parts.length ? parts : [{ model: `block/${name}`, x: 0, y: 0 }];
  }
  return [{ model: `block/${name}`, x: 0, y: 0 }];
}

// Evaluate a blockstate multipart `when` clause against a block's properties.
function matchWhen(when, props) {
  if (!when) return true;
  if (when.OR) return when.OR.some((c) => matchWhen(c, props));
  if (when.AND) return when.AND.every((c) => matchWhen(c, props));
  return Object.entries(when).every(([k, v]) => String(v).split("|").includes(String(props[k])));
}

// Gather a model + its full parent chain into `bundle`.
function gatherModel(modelName, bundle) {
  let cur = strip(modelName);
  const guard = new Set();
  while (cur && !guard.has(cur)) {
    guard.add(cur);
    if (bundle[cur] !== undefined) { const j = bundle[cur]; cur = j && j.parent ? strip(j.parent) : null; continue; }
    const f = `${MODELS}/${cur}.json`;
    if (!existsSync(f)) { bundle[cur] = {}; break; }
    const j = JSON.parse(readFileSync(f, "utf8"));
    bundle[cur] = j;
    cur = j.parent ? strip(j.parent) : null;
  }
}

const worldDir = process.argv[2] || "C:/Users/user/Downloads/world-e901/world";
const outDir = process.argv[3] || "assets/imported";
const nib = (arr, i) => (i & 1) ? ((arr[i >> 1] >> 4) & 0xf) : (arr[i >> 1] & 0xf);

// Blocks that DON'T fully occlude a neighbour face (so we must keep neighbours).
const NONFULL = /(_slab|_stairs|_fence|_wall|_pane|_gate|_door|_trapdoor|_carpet|torch|banner|_bars|ladder|flower|short_grass|tall_grass|_grass$|fern|sapling|tulip|orchid|daisy|allium|dandelion|poppy|_button|lever|pressure|sign|chain|lantern|_rod|_pot|chest|anvil|hopper|snow$|vine|rail|web|_bed$|skull|head|cake|cauldron|comparator|repeater|farmland|path|water|lava)/;
const TRANSPARENT = /(glass|leaves|ice|slime|honey|barrier)/;
const isOccluder = (name) => !!name && !NONFULL.test(name) && !TRANSPARENT.test(name);

// First pass: decode every block, collect solidity + banner block metadata.
const grid = new Map();        // "x,y,z" -> { name, props, occ }
const bannerBlocks = new Map(); // "x,y,z" -> { wall, meta }
const banners = [];             // joined with tile entities below
const tileBanners = [];         // {x,y,z, base, patterns}
const unknown = new Map();
let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
let raw = 0;

for (const nbt of iterChunks(worldDir)) {
  const L = nbt.Level || nbt;
  const cx = L.xPos, cz = L.zPos;
  for (const sec of (L.Sections || [])) {
    const B = sec.Blocks; if (!B) continue;
    const Add = sec.Add, Data = sec.Data, secY = sec.Y;
    for (let i = 0; i < 4096; i++) {
      let id = B[i] & 0xff;
      if (Add) id |= nib(Add, i) << 8;
      if (id === 0) continue;
      const meta = Data ? nib(Data, i) : 0;
      const m = legacyToModern(id, meta);
      if (m.unknown) unknown.set(m.unknown, (unknown.get(m.unknown) || 0) + 1);
      if (m.skip) continue;
      const ly = (i >> 8) & 15, lz = (i >> 4) & 15, lx = i & 15;
      const x = cx * 16 + lx, y = secY * 16 + ly, z = cz * 16 + lz;
      raw++;
      lo = [Math.min(lo[0], x), Math.min(lo[1], y), Math.min(lo[2], z)];
      hi = [Math.max(hi[0], x), Math.max(hi[1], y), Math.max(hi[2], z)];
      if (m.banner) { bannerBlocks.set(`${x},${y},${z}`, { wall: !!m.wall, props: m.props }); continue; }
      grid.set(`${x},${y},${z}`, { name: m.name, props: m.props || null, occ: isOccluder(m.name) });
    }
  }
  for (const te of (L.TileEntities || [])) {
    if (String(te.id).toLowerCase().includes("banner")) {
      tileBanners.push({ x: te.x, y: te.y, z: te.z, base: te.Base, patterns: (te.Patterns || []).map((p) => ({ p: p.Pattern, c: p.Color })) });
    }
  }
}

// Fill the central well with alternating purple-glass discs (glass, air, glass...
// from the bottom up). The shaft is the contiguous air column at its centre.
fillWell(-72, -10);
function fillWell(wx, wz) {
  // Air disc (4-connected, bounded) at a given height.
  const disc = (y) => {
    if (grid.has(`${wx},${y},${wz}`)) return null;
    const seen = new Set([`${wx},${wz}`]);
    const queue = [[wx, wz]];
    const cells = [];
    while (queue.length) {
      const [x, z] = queue.shift();
      if (grid.has(`${x},${y},${z}`)) continue;
      cells.push([x, z]);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, nz = z + dz;
        if (Math.abs(nx - wx) > 9 || Math.abs(nz - wz) > 9) continue;
        const k = `${nx},${nz}`;
        if (seen.has(k)) continue;
        seen.add(k);
        queue.push([nx, nz]);
      }
    }
    return cells;
  };
  // Shaft = contiguous y-run (around y=35) where the disc area stays near its max,
  // so it stops at the true shaft top and doesn't leak into the building interior.
  const areas = [];
  for (let y = 10; y <= 70; y += 1) { const c = disc(y); areas[y] = c ? c.length : 0; }
  const ref = areas[35];
  if (!ref) return;
  // shaft layers have ~constant area; stop where it vanishes (floor) or balloons (room)
  const ok = (a) => a >= ref * 0.5 && a <= ref * 2;
  let y0 = 35, y1 = 35;
  while (y0 > 10 && ok(areas[y0 - 1])) y0 -= 1;
  while (y1 < 70 && ok(areas[y1 + 1])) y1 += 1;
  y0 += 1; // uplift the whole glass stack by one block
  let filled = 0;
  for (let y = y0; y <= y1; y += 1) {
    if ((y - y0) % 2 !== 0) continue; // glass on even layers, air between
    const cells = disc(y);
    if (!cells) continue;
    for (const [x, z] of cells) {
      grid.set(`${x},${y},${z}`, { name: "purple_stained_glass", props: null, occ: false });
      filled += 1;
    }
  }
  console.error(`[well] filled ${filled} purple-glass blocks, y ${y0}..${y1}`);
}

// Compute connection props for fences / walls / bars from their neighbours so
// the multipart blockstate adds the correct connecting-arm models.
const CONNECTS = /(_fence$|_wall$|iron_bars$)/;
const connectTarget = (b) => Boolean(b) && (b.occ || /(_fence$|_wall$|iron_bars$|_fence_gate$|_glass_pane$|^glass_pane$)/.test(b.name));
for (const [key, b] of grid) {
  if (!CONNECTS.test(b.name)) continue;
  const [x, y, z] = key.split(",").map(Number);
  const n = connectTarget(grid.get(`${x},${y},${z - 1}`));
  const s = connectTarget(grid.get(`${x},${y},${z + 1}`));
  const e = connectTarget(grid.get(`${x + 1},${y},${z}`));
  const w = connectTarget(grid.get(`${x - 1},${y},${z}`));
  if (/_wall$/.test(b.name)) {
    b.props = { up: "true", north: n ? "low" : "none", south: s ? "low" : "none", east: e ? "low" : "none", west: w ? "low" : "none" };
  } else {
    b.props = { north: String(n), south: String(s), east: String(e), west: String(w), waterlogged: "false" };
  }
}

// Face-cull: drop a solid block only if all 6 neighbours are full occluders.
const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const palette = [];
const palIndex = new Map();
const blocks = [];
for (const [key, b] of grid) {
  const [x, y, z] = key.split(",").map(Number);
  if (b.occ) {
    let enclosed = true;
    for (const [dx, dy, dz] of DIRS) {
      const n = grid.get(`${x + dx},${y + dy},${z + dz}`);
      if (!n || !n.occ) { enclosed = false; break; }
    }
    if (enclosed) continue;
  }
  const pk = b.name + (b.props ? JSON.stringify(b.props) : "");
  let pi = palIndex.get(pk);
  if (pi === undefined) { pi = palette.length; palIndex.set(pk, pi); palette.push({ name: b.name, props: b.props }); }
  blocks.push([x, y, z, pi]);
}

// Join banners: tile entity (base+patterns) + block meta (rotation/facing).
for (const t of tileBanners) {
  const blk = bannerBlocks.get(`${t.x},${t.y},${t.z}`);
  banners.push({
    x: t.x, y: t.y, z: t.z,
    wall: blk ? blk.wall : false,
    facing: blk && blk.props ? blk.props.facing : undefined,
    rotation: blk && blk.props ? blk.props.rotation : undefined,
    base: t.base, patterns: t.patterns
  });
}

// Resolve each palette entry to its render parts + collect all needed models.
const modelBundle = {};
const EMISSIVE = /(glowstone|sea_lantern|lantern|torch|lava|magma|shroomlight|beacon|fire|glow)/;
for (const entry of palette) {
  entry.parts = resolveState(entry.name, entry.props || {});
  entry.emissive = EMISSIVE.test(entry.name) || undefined;
  entry.cutout = /(glass|leaves|fence|pane|torch|door|trapdoor|grass|fern|flower|tulip|sapling|rail|ladder|_bars|wall$|gate|pot)/.test(entry.name) || undefined;
  entry.transparent = /(stained_glass|^glass$|_glass$|ice)/.test(entry.name) || undefined;
  for (const p of entry.parts) gatherModel(p.model, modelBundle);
}

const center = [Math.round((lo[0] + hi[0]) / 2), lo[1], Math.round((lo[2] + hi[2]) / 2)];
const out = { bounds: { lo, hi }, center, palette, blocks };
mkdirSync(outDir, { recursive: true });
writeFileSync(`${outDir}/world.json`, JSON.stringify(out));
writeFileSync(`${outDir}/banners.json`, JSON.stringify(banners));
writeFileSync(`${outDir}/models.json`, JSON.stringify(modelBundle));

console.log(JSON.stringify({
  rawSolids: raw, visibleBlocks: blocks.length, paletteSize: palette.length,
  banners: banners.length, bounds: { lo, hi }, center,
  unknownIdMeta: [...unknown.entries()],
  modelsInBundle: Object.keys(modelBundle).length,
  worldJsonKB: Math.round(JSON.stringify(out).length / 1024),
  modelsJsonKB: Math.round(JSON.stringify(modelBundle).length / 1024)
}, null, 2));
