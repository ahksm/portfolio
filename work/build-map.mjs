// Builds the map the site loads: the imported island (assets/imported/world.base.json) plus
// everything in work/map/*.mjs, in the order of their names.
//
// Usage: node work/build-map.mjs            (needs assets/minecraft, see npm run fetch-assets)
// Writes assets/imported/world.json and assets/imported/models.json.
//
// Coordinates are those of the game code: from the middle of the island, y = height of the block.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";

const MC = "assets/minecraft";
const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const base = read("assets/imported/world.base.json");
const [cx, cy, cz] = base.center;
const strip = (ref) => ref.replace(/^minecraft:/, "");

const palette = base.palette.map((entry) => ({ ...entry }));
const known = new Map(); // "name[props]" -> palette index
const models = read("assets/imported/models.json");

// "oak_stairs[facing=east,half=top]" -> ["oak_stairs", { facing: "east", half: "top" }]
export function parse(state) {
  const [, name, list] = /^([a-z0-9_]+)(?:\[(.*)\])?$/.exec(state) ?? (() => { throw new Error(`bad block: ${state}`); })();
  return [name, Object.fromEntries((list ?? "").split(",").filter(Boolean).map((pair) => pair.split("=")))];
}

function addModel(name) {
  const key = strip(name);
  if (models[key]?.elements || models[key]?.parent || models[key]?.textures) return;
  const file = `${MC}/models/${key}.json`;
  if (!existsSync(file)) { models[key] = {}; return; }
  models[key] = read(file);
  if (models[key].parent) addModel(models[key].parent);
}

const matches = (when, props) => {
  if (when.OR) return when.OR.some((w) => matches(w, props));
  if (when.AND) return when.AND.every((w) => matches(w, props));
  return Object.entries(when).every(([key, value]) => String(value).split("|").includes(String(props[key] ?? "false")));
};

// Blocks the game draws as entities or not at all have no blockstate model of their own.
export function paletteIndex(state) {
  if (known.has(state)) return known.get(state);
  const [name, props] = parse(state);
  const file = `${MC}/blockstates/${name}.json`;
  if (!existsSync(file)) throw new Error(`no such block: ${name}`);
  const { variants, multipart } = read(file);
  let picked = [];
  if (multipart) picked = multipart.filter((part) => !part.when || matches(part.when, props)).map((part) => part.apply);
  else {
    // Properties that were left out take the first variant that fits.
    const found = Object.entries(variants).find(([key]) => key.split(",").filter(Boolean).every((pair) => { const [k, v] = pair.split("="); return props[k] === undefined || props[k] === v; }));
    if (!found) throw new Error(`no variant for ${state}`);
    picked = [found[1]];
  }
  const parts = picked.map((apply) => (Array.isArray(apply) ? apply[0] : apply)).map(({ model, x = 0, y = 0 }) => { addModel(model); return { model: strip(model), x, y }; });
  palette.push({ name, props: Object.keys(props).length ? props : null, parts });
  known.set(state, palette.length - 1);
  return palette.length - 1;
}

const key = (x, y, z) => `${x},${y},${z}`;
const cells = new Map(base.blocks.map(([x, y, z, p]) => [key(x - cx, y - cy, z - cz), p]));
const festive = new Map();
const dynamic = new Map();
let decorating = false;

// What the files in work/map/ get. A block is a string such as "spruce_log[axis=x]", null is air.
export const map = {
  // The palette entry at a place ({ name, props }) or null; decorations are included while decorating.
  get(x, y, z) {
    const k = key(x, y, z), p = decorating && festive.has(k) ? festive.get(k) : cells.get(k) ?? -1;
    return p < 0 ? null : palette[p];
  },
  name(x, y, z) { return map.get(x, y, z)?.name ?? null; },
  set(x, y, z, state) {
    if (![x, y, z].every(Number.isInteger)) throw new Error(`not whole: ${x}, ${y}, ${z}`);
    const p = state === null ? -1 : paletteIndex(state), k = key(x, y, z);
    if (decorating) festive.set(k, p);
    else if (p < 0) cells.delete(k);
    else cells.set(k, p);
  },
  // Every block of a box, both corners included. state may be a function of (x, y, z); undefined leaves the block.
  fill([x0, y0, z0], [x1, y1, z1], state) {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x += 1) for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y += 1) for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z += 1) {
      const value = typeof state === "function" ? state(x, y, z) : state;
      if (value !== undefined) map.set(x, y, z, value);
    }
  },
  // What is set inside is a New Year decoration: it is there only in December and January.
  festive(build) { decorating = true; try { build(); } finally { decorating = false; } },
  // A block that changes in the game: game.setBlock(id, state). states: { closed: "oak_door[...]", open: ... }, null is air.
  dynamic(id, at, states, initial = Object.keys(states)[0]) {
    if (dynamic.has(id)) throw new Error(`two changing blocks are called ${id}`);
    cells.delete(key(...at));
    dynamic.set(id, { id, at, states: Object.fromEntries(Object.entries(states).map(([name, state]) => [name, state === null ? -1 : paletteIndex(state)])), initial });
  },
  each(fn) { for (const [k, p] of cells) fn(...k.split(",").map(Number), palette[p]); }
};

for (const file of readdirSync("work/map").filter((name) => name.endsWith(".mjs")).sort()) {
  const before = cells.size;
  await (await import(new URL(`./map/${file}`, import.meta.url))).default(map);
  console.log(`${file}: ${cells.size - before >= 0 ? "+" : ""}${cells.size - before} blocks, ${festive.size} decorations, ${dynamic.size} changing`);
}

// Leave out palette entries and models that are not used any more.
const used = new Map(), compact = [];
const use = (p) => { if (p < 0) return -1; if (!used.has(p)) { used.set(p, compact.length); compact.push(palette[p]); } return used.get(p); };
const rows = (cellMap) => [...cellMap].map(([k, p]) => { const [x, y, z] = k.split(",").map(Number); return [x + cx, y + cy, z + cz, use(p)]; });
const blocks = rows(cells), decorations = rows(festive);
const changing = [...dynamic.values()].map((d) => ({ ...d, states: Object.fromEntries(Object.entries(d.states).map(([name, p]) => [name, use(p)])) }));
const all = [...blocks, ...decorations, ...changing.map(({ at: [x, y, z] }) => [x + cx, y + cy, z + cz])];
const bounds = { lo: [0, 1, 2].map((i) => all.reduce((m, b) => Math.min(m, b[i]), Infinity)), hi: [0, 1, 2].map((i) => all.reduce((m, b) => Math.max(m, b[i]), -Infinity)) };
const keep = {}, want = (name) => { const k = strip(name); if (keep[k] || !models[k]) return; keep[k] = models[k]; if (models[k].parent) want(models[k].parent); };
for (const { parts } of compact) for (const { model } of parts) want(model);
for (const name of ["block/snow_height2", "block/snow_height4", "block/grass_block_snow", "block/ice"]) { addModel(name); want(name); } // src/world.js

writeFileSync("assets/imported/world.json", JSON.stringify({ bounds, center: base.center, palette: compact, blocks, festive: decorations, dynamic: changing }));
writeFileSync("assets/imported/models.json", JSON.stringify(keep));
console.log(`${blocks.length} blocks, ${compact.length} kinds, ${Object.keys(keep).length} models, from ${bounds.lo.map((v, i) => v - base.center[i])} to ${bounds.hi.map((v, i) => v - base.center[i])}`);
