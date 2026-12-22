// Builds the map the site loads: the imported island (assets/imported/world.base.json) plus
// everything in work/map/*.mjs, in the order of their names.
//
// Usage: node work/build-map.mjs            (needs assets/minecraft, see npm run fetch-assets)
// Writes assets/imported/world.json and assets/imported/models.json.
//
// Coordinates are those of the game code: from the middle of the island, y = height of the block.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { BLOCKS, FURNITURE_NAMES, WALLED } from "../src/creative.js";
import { CLOTH } from "../src/world.js";
import { creature } from "./creatures.mjs";

const MC = "assets/minecraft";
const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const base = read("assets/imported/world.base.json");
const deeps = [];
const banners = read("assets/imported/banners.json").map(({ x, y, z, ...rest }) => ({ ...rest, at: [x - base.center[0], y - base.center[1], z - base.center[2]] }));
const [cx, cy, cz] = base.center;
const strip = (ref) => ref.replace(/^minecraft:/, "");

const palette = base.palette.map((entry) => ({ ...entry }));
const known = new Map(); // "name[props]" -> palette index
const models = read("assets/imported/models.json");
const made = read(`${MC}/models/made.json`); // work/bundle-made.mjs: what the game draws as creatures
Object.assign(models, made);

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
  for (const { faces } of models[key].elements ?? []) for (const face of Object.values(faces ?? {})) if (typeof face.texture === "string" && !/[#/]/.test(face.texture)) face.texture = `#${face.texture}`; // "all" is "#all" (heavy_core)
  if (models[key].parent) addModel(models[key].parent);
}

const matches = (when, props) => {
  if (when.OR) return when.OR.some((w) => matches(w, props));
  if (when.AND) return when.AND.every((w) => matches(w, props));
  return Object.entries(when).every(([key, value]) => String(value).split("|").includes(String(props[key] ?? "false")));
};

// What a property is when a map file does not say: the same as a freshly placed block.
const DEFAULTS = {
  shape: "straight", half: "bottom", facing: "north", open: "false", powered: "false", hinge: "left", type: "bottom", axis: "y",
  hanging: "false", candles: "1", part: "foot", face: "floor", attachment: "floor", in_wall: "false", up: "true", has_book: "false",
  signal_fire: "false", vertical_direction: "up", thickness: "tip", level: "0", age: "0", lit: "false", extended: "false", enabled: "true", triggered: "false", crafting: "false",
  sculk_sensor_phase: "inactive"
};
const ownDefaults = (name) => (/campfire$|^redstone_torch$|^redstone_wall_torch$/.test(name) ? { ...DEFAULTS, lit: "true" } : /rail$/.test(name) ? { ...DEFAULTS, shape: "north_south" } : /_door$/.test(name) ? { ...DEFAULTS, half: "lower" } : /^(fire|vine|glow_lichen|sculk_vein|resin_clump|chorus_plant)$/.test(name) ? { ...DEFAULTS, up: "false" } : MODES[name] ? { ...DEFAULTS, mode: MODES[name] } : DEFAULTS); // up: a wall has its post
const MODES = { structure_block: "load", test_block: "start" }; // as they are when they are put down
// `up` above is the post of a wall. What creeps over the faces of other blocks has only the faces its state names: with that
// default every vine and lichen also had a flat leaf hanging in the air above it.
const CREEPERS = /^(vine|glow_lichen|sculk_vein|resin_clump)$/;

// Things the game has no block model for (signs, strings of lights, wreaths): models written by the map files.
// define("wreath", { textures, elements }) makes "wreath" a block; its model faces south and is turned with [facing=...].
const own = new Map();
export function define(name, model) { models[`custom/${name}`] = model; own.set(name, `custom/${name}`); }
const TURN = { south: 0, west: 90, north: 180, east: 270 };

export function paletteIndex(state) {
  if (known.has(state)) return known.get(state);
  const [name, given] = parse(state);
  const add = (props, parts) => {
    palette.push({ name, props: Object.keys(props).length ? props : null, parts });
    known.set(state, palette.length - 1);
    return palette.length - 1;
  };
  if (own.has(name)) return add(given, [{ model: own.get(name), x: 0, y: TURN[given.facing ?? "south"] }]);
  const one = /^(ender_|trapped_)?chest$|^purple_shulker_box$/.test(name) ? null : creature(name, given); // those are drawn by src/world.js
  if (one?.parts) { for (const { model } of one.parts) addModel(model); return add(given, one.parts); }
  if (one && one.state !== state) return add(given, palette[paletteIndex(one.state)].parts);
  if (/^bubble_column_(up|down)$/.test(name)) return add({}, [{ model: "block/water", x: 0, y: 0 }]);
  const file = `${MC}/blockstates/${name}.json`;
  if (!existsSync(file)) throw new Error(`no such block: ${name}`);
  const { variants, multipart } = read(file), defaults = { ...ownDefaults(name), ...(CREEPERS.test(name) && { up: "false" }) };
  let picked = [], props = given;
  if (multipart) picked = multipart.filter((part) => !part.when || matches(part.when, { ...defaults, ...given })).map((part) => part.apply);
  else {
    let best = -1;
    for (const [key, apply] of Object.entries(variants)) {
      const pairs = key.split(",").filter(Boolean).map((pair) => pair.split("="));
      if (!pairs.every(([k, v]) => given[k] === undefined || given[k] === v)) continue;
      const score = pairs.filter(([k, v]) => defaults[k] === v).length;
      if (score > best) { best = score; picked = [apply]; props = { ...given, ...Object.fromEntries(pairs) }; }
    }
    if (!picked.length) throw new Error(`no variant for ${state}`);
  }
  return add(props, picked.map((apply) => (Array.isArray(apply) ? apply[0] : apply)).map(({ model, x = 0, y = 0 }) => { addModel(model); return { model: strip(model), x, y }; }));
}

// The same for building by hand, where every block looks as the game draws it: chests and beds from the game's own pictures, and
// what has pictures larger than a block's cut from them (cut/), which the island keeps as it is.
function byHand(state) {
  const [name, given] = parse(state), one = creature(name, given), props = Object.keys(given).length ? given : null;
  // A mushroom's block has its skin on every side when it is put down; the island has it with the flesh outside.
  const whole = /^((brown|red)_mushroom_block|mushroom_stem)$/.test(name) ? `${name}[${["down", "east", "north", "south", "up", "west"].map((side) => `${side}=true`)}]` : null;
  for (const { model } of one?.parts ?? []) addModel(model);
  const entry = one?.parts ? { name, props, parts: one.parts } : one || whole ? { name, props, parts: palette[paletteIndex(whole ?? one.state)].parts } : { ...palette[paletteIndex(state)] };
  if (name === "bell") entry.parts = [...entry.parts, { model: "made/bell", x: 0, y: entry.parts[0].y }];
  return { ...entry, parts: entry.parts.map((part) => { const cut = `cut/${strip(part.model).slice(6)}`; return /^block\//.test(strip(part.model)) && models[cut] ? { ...part, model: cut } : part; }) };
}

const key = (x, y, z) => `${x},${y},${z}`;
const cells = new Map(base.blocks.map(([x, y, z, p]) => [key(x - cx, y - cy, z - cz), p]));
const festive = new Map();
const dynamic = new Map();
const needed = new Map(); // state -> palette index
const later = new Map(); // state -> { name, props, parts }: the blocks for building by hand, which the page asks for when wanted
const swept = new Set(); // columns where the ground is kept free of snow
const snowed = new Set(); // columns whose roof is white all over, wherever the snow would lie in patches
const touched = { base: new Set(), festive: new Set() }; // cells the map files have set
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
    if (decorating) { festive.set(k, p); touched.festive.add(k); return; }
    touched.base.add(k);
    if (p < 0) cells.delete(k); else { cells.set(k, p); festive.delete(k); } // what is built later pushes decorations out
  },
  // Every block of a box, both corners included. state may be a function of (x, y, z); undefined leaves the block.
  fill([x0, y0, z0], [x1, y1, z1], state) {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x += 1) for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y += 1) for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z += 1) {
      const value = typeof state === "function" ? state(x, y, z) : state;
      if (value !== undefined) map.set(x, y, z, value);
    }
  },
  // A New Year decoration, there only in December and January: one block, or everything that a function sets.
  festive(build, ...rest) { decorating = true; try { if (typeof build === "function") build(); else map.set(build, ...rest); } finally { decorating = false; } },
  // A block that changes in the game: game.setBlock(id, state). states: { closed: "oak_door[...]", open: ... }, null is air.
  dynamic(id, at, states, initial = Object.keys(states)[0]) {
    if (dynamic.has(id)) throw new Error(`two changing blocks are called ${id}`);
    cells.delete(key(...at));
    dynamic.set(id, { id, at, states: Object.fromEntries(Object.entries(states).map(([name, state]) => [name, state === null ? -1 : paletteIndex(state)])), initial });
  },
  define,
  model: (name) => models[`custom/${name}`], // a model defined before, to make another one out of it
  // A cloth of the game with patterns, [code, dye] as in src/banners.js, on a wall or across a corner (turn: degrees as the yaw of the game,
  // 315 looks south-east). off: how far behind the middle of its place it hangs, size: 1 is the banner of the game.
  banner(at, turn, base, patterns = [], { off, size } = {}) { banners.push({ at, turn, base, patterns: patterns.map(([p, c]) => ({ p, c })), wall: true, ...(off === undefined ? {} : { off }), ...(size ? { size } : {}) }); },
  // A room of its own under the ground that is not part of the mine: the world draws it with what lies below.
  deep(x, y, z) { deeps.push([x, y, z]); },
  // Takes down the cloths for which take(banner) is true and returns them.
  unhang(take) { const down = banners.filter(take); for (const one of down) banners.splice(banners.indexOf(one), 1); return down; },
  // Blocks that only the code of the site uses (src/features/): the world knows them although they stand nowhere.
  need(...states) { for (const state of states) needed.set(state, paletteIndex(state)); },
  // States the page prepares only when somebody builds by hand (src/features/creative.js): assets/imported/hand.json.
  later(...states) { for (const state of states) later.set(state, byHand(state)); },
  // A door of two halves that opens and closes; it fills the opening and its hinge is on the left or right side.
  // It stands open at first, so that a house is never locked. facing: where someone looks who walks in. Returns what places.DOORS wants.
  door(id, [x, y, z], kind, facing, hinge = "left", initial = "open") {
    const half = (name) => Object.fromEntries(["false", "true"].map((open) => [open === "true" ? "open" : "closed", `${kind}[facing=${facing},half=${name},hinge=${hinge},open=${open}]`]));
    map.dynamic(id, [x, y, z], half("lower"), initial);
    map.dynamic(`${id}.top`, [x, y + 1, z], half("upper"), initial);
  },
  // Rails along a list of neighbouring [x, y, z]; every block's shape follows from the ones before and after it.
  rails(path, kind = () => "rail") {
    path.forEach(([x, y, z], i) => {
      const before = path[i - 1], after = path[i + 1], sides = [before, after].filter(Boolean).map(([a, b, c]) => {
        if (Math.abs(a - x) + Math.abs(c - z) !== 1 || Math.abs(b - y) > 1) throw new Error(`the rails break at ${x}, ${y}, ${z}`);
        return { side: a > x ? "east" : a < x ? "west" : c > z ? "south" : "north", up: b > y };
      });
      const straight = sides.length < 2 || /^(east,west|west,east|north,south|south,north)$/.test(sides.map((s) => s.side).join());
      const high = sides.find((s) => s.up);
      if (!straight && high) throw new Error(`a curve cannot climb at ${x}, ${y}, ${z}`);
      const ns = sides.find((s) => /th$/.test(s.side))?.side, ew = sides.find((s) => /st$/.test(s.side))?.side;
      const shape = high ? `ascending_${high.side}` : straight ? (ns ? "north_south" : "east_west") : `${ns}_${ew}`;
      const name = straight ? kind(i) : "rail";
      map.set(x, y, z, `${name}[shape=${shape}${name === "rail" ? "" : ",powered=true"}]`);
    });
  },
  // Somebody has swept here: no snow on the ground of this column (roofs over it keep theirs).
  sweep(x, z) { swept.add(`${x},${z}`); },
  isSwept: (x, z) => swept.has(`${x},${z}`),
  // A small roof that should look snowed in: the snow lies on all of it (src/world.js), not only where its pattern says.
  snow(x, z) { snowed.add(`${x},${z}`); },
  each(fn) { for (const [k, p] of cells) fn(...k.split(",").map(Number), palette[p]); },
  // Moves blocks, decorations and changing blocks: where(x, y, z, name) gives the new place, null removes, undefined leaves.
  move(where) {
    for (const [layer, marks] of [[cells, touched.base], [festive, touched.festive]]) {
      const landed = [];
      for (const [k, p] of [...layer]) {
        const to = where(...k.split(",").map(Number), p < 0 ? null : palette[p].name);
        if (to === undefined) continue;
        layer.delete(k);
        const marked = marks.delete(k);
        if (to) landed.push([key(...to), p, marked]);
      }
      for (const [k, p, marked] of landed) { layer.set(k, p); if (marked) marks.add(k); }
    }
    for (const d of dynamic.values()) d.at = where(...d.at, "") ?? d.at;
    for (const b of banners) b.at = where(...b.at, "wall_banner") ?? b.at; // ours as well, whatever hangs there
  }
};

for (const file of readdirSync("work/map").filter((name) => name.endsWith(".mjs")).sort()) {
  const before = cells.size;
  await (await import(new URL(`./map/${file}`, import.meta.url))).default(map);
  console.log(`${file}: ${cells.size - before >= 0 ? "+" : ""}${cells.size - before} blocks, ${festive.size} decorations, ${dynamic.size} changing`);
}

// ---- Fences, walls, bars, panes and stairs join their neighbours by themselves, as in the game ----
const SIDES = { north: [0, 0, -1], south: [0, 0, 1], west: [-1, 0, 0], east: [1, 0, 0] };
const OPPOSITE = { north: "south", south: "north", west: "east", east: "west" };
const LEFT = { north: "west", west: "south", south: "east", east: "north" };
const full = new Map(); // palette index -> is it a whole cube
function isFull(p) {
  if (full.has(p)) return full.get(p);
  const { name, parts } = palette[p];
  let cube = false;
  for (const { model } of parts) for (let m = model; m; m = models[m]?.parent && strip(models[m].parent)) if (models[m]?.elements) {
    cube ||= models[m].elements.some(({ from, to }) => from.every((v) => v <= 0) && to.every((v) => v >= 16)); break;
  }
  cube &&= !/_leaves$|^barrier$|shulker_box$|^(carved_)?pumpkin$|^melon$/.test(name);
  full.set(p, cube);
  return cube;
}
function join(layer) {
  const at = (x, y, z) => { const k = key(x, y, z), d = dynamicAt.get(k); if (d !== undefined) return d; return layer === festive && festive.has(k) ? festive.get(k) : cells.get(k) ?? -1; };
  const kinds = {
    fence: (n, wood) => /_fence$/.test(n) && /nether/.test(n) === wood,
    bars: (n) => /_bars$|glass_pane$/.test(n)
  };
  const todo = new Set();
  for (const k of layer === festive ? touched.festive : touched.base) {
    const [x, y, z] = k.split(",").map(Number);
    todo.add(k);
    for (const [dx, dy, dz] of [...Object.values(SIDES), [0, -1, 0]]) todo.add(key(x + dx, y + dy, z + dz));
  }
  for (const k of todo) {
    if (!layer.has(k) || layer.get(k) < 0) continue;
    const p = layer.get(k), { name, props } = palette[p], [x, y, z] = k.split(",").map(Number);
    const next = {};
    const side = (s) => { const q = at(x + SIDES[s][0], y, z + SIDES[s][2]); return q < 0 ? null : { p: q, ...palette[q] }; };
    const solidSide = (n, s) => isFull(n.p) || (/_stairs$/.test(n.name) && n.props.facing === OPPOSITE[s] && /straight|inner/.test(n.props.shape)) || (/_slab$/.test(n.name) && n.props.type === "double");
    if (/_fence$/.test(name)) {
      for (const s of Object.keys(SIDES)) { const n = side(s); next[s] = String(Boolean(n && (kinds.fence(n.name, /nether/.test(name)) || (/_fence_gate$/.test(n.name) && [LEFT[s], OPPOSITE[LEFT[s]]].includes(n.props?.facing)) || solidSide(n, s)))); }
    } else if (/_bars$/.test(name)) {
      for (const s of Object.keys(SIDES)) { const n = side(s); next[s] = String(Boolean(n && (kinds.bars(n.name) || /_wall$/.test(n.name) || solidSide(n, s)))); }
    } else if (/_wall$/.test(name)) {
      const above = at(x, y + 1, z), over = above >= 0 ? palette[above] : null;
      for (const s of Object.keys(SIDES)) {
        const n = side(s), joined = n && (/_wall$/.test(n.name) || kinds.bars(n.name) || (/_fence_gate$/.test(n.name) && [LEFT[s], OPPOSITE[LEFT[s]]].includes(n.props?.facing)) || solidSide(n, s));
        next[s] = !joined ? "none" : over && (isFull(above) || (/_wall$/.test(over.name) && /_wall$/.test(n.name))) ? "tall" : "low";
      }
      const line = (a, b) => next[a] !== "none" && next[b] !== "none" && next[LEFT[a]] === "none" && next[LEFT[b]] === "none";
      next.up = String(!((line("north", "south") || line("east", "west")) && (!over || !/_wall$|torch|lantern|_fence$|head|skull|candle|chain|banner/.test(over.name))));
    } else if (/_stairs$/.test(name)) {
      const { facing, half } = props, look = (s) => { const n = side(s); return n && /_stairs$/.test(n.name) && n.props.half === half ? n.props.facing : null; };
      const free = (s) => look(s) !== facing, across = (s) => s && s !== facing && s !== OPPOSITE[facing];
      const front = look(facing), back = look(OPPOSITE[facing]);
      next.shape = across(front) && free(OPPOSITE[front]) ? (front === LEFT[facing] ? "outer_left" : "outer_right") : across(back) && free(back) ? (back === LEFT[facing] ? "inner_left" : "inner_right") : "straight";
    } else continue;
    const merged = { ...props, ...next };
    if (Object.entries(merged).every(([a, v]) => props?.[a] === v)) continue;
    layer.set(k, paletteIndex(`${name}[${Object.entries(merged).map((pair) => pair.join("=")).join()}]`));
  }
}
const dynamicAt = new Map([...dynamic.values()].map((d) => [key(...d.at), d.states[d.initial]]));
join(cells);
join(festive);

// Leave out palette entries and models that are not used any more.
const used = new Map(), compact = [];
const use = (p) => { if (p < 0) return -1; if (!used.has(p)) { used.set(p, compact.length); compact.push(palette[p]); } return used.get(p); };
const rows = (cellMap) => [...cellMap].map(([k, p]) => { const [x, y, z] = k.split(",").map(Number); return [x + cx, y + cy, z + cz, use(p)]; });
// Light without a lamp ("light" in work/map) is no block for the world.
const glow = [];
for (const [k, p] of [...cells]) if (palette[p].name === "light") { const [x, y, z] = k.split(",").map(Number); glow.push([x + cx, y + cy, z + cz, Number(palette[p].props?.level ?? 13)]); cells.delete(k); }
const blocks = rows(cells), decorations = rows(festive);
const changing = [...dynamic.values()].map((d) => ({ ...d, states: Object.fromEntries(Object.entries(d.states).map(([name, p]) => [name, use(p)])) }));
const needs = Object.fromEntries([...needed].map(([state, p]) => [state, use(p)]));
// Every door, trapdoor and gate that a hand can move, and what it turns into.
const toggles = [];
for (const entry of [...compact]) {
  if (!entry.props?.open || !/_(door|trapdoor|fence_gate)$/.test(entry.name) || /^iron/.test(entry.name)) continue;
  const props = { ...entry.props, open: entry.props.open === "true" ? "false" : "true" };
  const twin = compact.findIndex((e) => e.name === entry.name && e.props && Object.keys({ ...props, ...e.props }).every((k) => e.props[k] === props[k]));
  toggles.push([compact.indexOf(entry), twin >= 0 ? twin : use(paletteIndex(`${entry.name}[${Object.entries(props).map((pair) => pair.join("=")).join()}]`))]);
}
const all = [...blocks, ...decorations, ...changing.map(({ at: [x, y, z] }) => [x + cx, y + cy, z + cz])];
const bounds = { lo: [0, 1, 2].map((i) => all.reduce((m, b) => Math.min(m, b[i]), Infinity)), hi: [0, 1, 2].map((i) => all.reduce((m, b) => Math.max(m, b[i]), -Infinity)) };
const keep = {}, want = (name) => { const k = strip(name); if (!models[k] && existsSync(`${MC}/models/${k}.json`)) addModel(k); if (keep[k] || !models[k]) return; keep[k] = models[k]; if (models[k].parent) want(models[k].parent); };
for (const { parts } of compact) for (const { model } of parts) want(model);
for (const name of ["block/snow_height2", "block/snow_height4", "block/grass_block_snow", "block/ice"]) { addModel(name); want(name); } // src/world.js

// The blocks for building by hand, apart: thousands of kinds that few use. The page loads their pictures at the start
// (world.json: later) and this list of kinds when somebody comes to build (src/world.js extend()). Written short: the models
// once, and for every state the parts it is made of, [model, x, y, ...], and its properties where the name does not say
// them all; own: the models that are not in models.json; icons: the flat ones.
const isGlassy = (name) => /^glass$|_stained_glass$|glass_pane$/.test(name); // as src/world.js draws glass
function texturesOf(name) {
  const chain = [];
  for (let k = strip(name); k && models[k] && chain.length < 12; k = models[k].parent ? strip(models[k].parent) : null) chain.push(models[k]);
  const textures = Object.assign({}, ...chain.slice().reverse().map((m) => m.textures ?? {}));
  const resolve = (ref, n = 0) => { const path = typeof ref === "object" && ref ? ref.sprite : ref; return typeof path === "string" && path.startsWith("#") && n < 12 ? resolve(textures[path.slice(1)], n + 1) : path; };
  const elements = chain.find((m) => m.elements)?.elements ?? [];
  return elements.flatMap((e) => Object.values(e.faces ?? {}).map((face) => resolve(face.texture))).filter((path) => typeof path === "string" && !path.startsWith("#")).map(strip);
}
const hand = { models: [], states: {}, props: {}, anew: [], own: {}, displays: [], looks: {}, names: {}, textures: [], glass: [] }, handModels = new Map(), handTextures = new Set(), handGlass = new Set(), blank = new Set();
function handModel(model) {
  if (handModels.has(model)) return handModels.get(model);
  handModels.set(model, hand.models.push(model) - 1);
  if (made[model]) hand.own[model] = made[model];
  else for (let k = strip(model); k && models[k] && !keep[k] && !hand.own[k]; k = models[k].parent ? strip(models[k].parent) : null) hand.own[k] = models[k];
  for (const path of texturesOf(model)) if (existsSync(`${MC}/textures/${path}.png`)) handTextures.add(path); // the lucky block's is drawn by the page
  return handModels.get(model);
}
for (const [state, { name, props, parts }] of later) { // all of them, also those the map uses: the file depends on the catalogue only
  hand.states[state] = parts.flatMap(({ model, x, y }) => [handModel(model), x, y]);
  if (JSON.stringify(props ?? {}) !== JSON.stringify(parse(state)[1])) hand.props[state] = props;
  // The world knows this state from the start, but it looks otherwise there: a bed of the island's houses, a cut picture.
  if (needed.has(state) && JSON.stringify(palette[needed.get(state)].parts.map(({ model }) => strip(model))) !== JSON.stringify(parts.map(({ model }) => strip(model)))) hand.anew.push(state);
  if (isGlassy(name)) { const path = `block/${name.replace(/_pane$/, "")}`; handTextures.add(path); handGlass.add(path); }
  if (!parts.some(({ model }) => texturesOf(model).length) && !isGlassy(name) && !/^(water|lava)$/.test(name)) blank.add(name);
}

// ---- How a block looks in a slot and in the hand: what the game itself says of its item ----
// { name: [index in displays, picture or model, tint] }: a flat picture ("item/oak_door", "block/torch", two with a "+"), or the index of a model,
// or [[model, x, y, dx, dy, dz], ...] for one made of several. Not in the list: what is no item (furniture, a potted flower),
// which src/items.js shows as it stands. displays: { gui, first, third }, each [rotation, translation, scale], and flat: lit from the front.
const GRASS = 0x7cbd6b; // the game's grass in a slot
const PLANTS = { carrots: "carrot", potatoes: "potato", beetroots: "beetroot", wheat: "wheat", cocoa: "cocoa_beans", melon_stem: "melon_seeds", pumpkin_stem: "pumpkin_seeds", sweet_berry_bush: "sweet_berries", cave_vines: "glow_berries", torchflower_crop: "torchflower_seeds", bamboo_sapling: "bamboo", redstone_wire: "redstone", tripwire: "string", water: "water_bucket", lava: "lava_bucket", powder_snow: "powder_snow_bucket", fire: "fire_charge", soul_fire: "fire_charge" };
const FLAMES = { fire: "block/fire_0", soul_fire: "block/soul_fire_0" }; // no items in the game: as they burn
const itemOf = (name) => PLANTS[name] ?? (name === "armor_stand_bare" ? "armor_stand" : null) ?? (/^bed_(\w+)_foot$/.exec(name) ? `${/^bed_(\w+)_foot$/.exec(name)[1]}_bed` : name);
const chainOf = (name) => { const chain = []; for (let k = strip(name); k && chain.length < 12;) { const file = `${MC}/models/${k}.json`; const model = existsSync(file) ? read(file) : models[k]; if (!model) break; chain.push(model); k = model.parent ? strip(model.parent) : null; } return chain; };
const displays = new Map();
function displayOf(name) {
  const chain = chainOf(name), pick = (key) => { const one = chain.find((m) => m.display?.[key])?.display[key]; return one ? [one.rotation ?? [0, 0, 0], one.translation ?? [0, 0, 0], one.scale ?? [1, 1, 1]] : [[0, 0, 0], [0, 0, 0], [1, 1, 1]]; };
  const one = { gui: pick("gui"), first: pick("firstperson_righthand"), third: pick("thirdperson_righthand"), flat: chain.find((m) => m.gui_light)?.gui_light === "front" }, said = JSON.stringify(one);
  if (!displays.has(said)) displays.set(said, hand.displays.push(one) - 1);
  return displays.get(said);
}
function lookOf(name) {
  const file = `${MC}/items/${itemOf(name)}.json`;
  if (!existsSync(file)) return null;
  let item = read(file).model;
  while (item && !/model$|special$|composite$/.test(item.type)) item = item.fallback ?? item.on_false ?? item.entries?.[0]?.model; // not used, not broken, as it lies in the inventory
  if (!item) return null;
  if (/special$/.test(item.type)) { // the block itself, as work/bundle-made.mjs makes it
    const { parts } = creature(name, { type: "single" }) ?? {};
    // The statue's display turns it upside down, for a model that hangs head down; ours stands, half a block lower.
    const statue = /statue$/.test(name), one = displayOf(item.base);
    if (statue) for (const key of ["gui", "first", "third"]) hand.displays[one][key][0][2] = 0;
    const cloth = /^(\w+)_banner$/.exec(name)?.[1];
    if (cloth) return [one, handModel(parts[0].model), CLOTH[cloth]];
    return parts ? [one, statue ? [[handModel(parts[0].model), 0, 0, 0, -8, 0]] : handModel(parts[0].model)] : null;
  }
  const all = item.models ?? [item], first = strip(all[0].model), tint = all[0].tints?.[0], colour = tint ? (/grass$/.test(tint.type) ? GRASS : tint.value & 0xffffff) : undefined;
  const chain = chainOf(first), elements = chain.some((m) => m.elements), said = colour === undefined || colour === 0xffffff ? [] : [colour];
  if (!elements) { // item/generated: a picture
    const textures = Object.assign({}, ...chain.slice().reverse().map((m) => m.textures ?? {}));
    const layers = [textures.layer0, textures.layer1].filter(Boolean).map((one) => strip(one.sprite ?? one)); // the second lies over the first (the heart of an open eyeblossom)
    return layers.length ? [displayOf(first), FLAMES[name] ?? layers.join("+"), ...said] : null;
  }
  const parts = all.map(({ model, transformation: { translation: [x, y, z] = [0, 0, 0], left_rotation: turn = [0, 0, 0, 1] } = {} }) => {
    const cut = `cut/${strip(model).slice(6)}`, back = Math.abs(turn[1]) > 0.9; // turned about the corner of the block, half way round (the bed of straw)
    addModel(model);
    return [handModel(models[cut] ? cut : strip(model)), 0, back ? 180 : 0, ...(back ? [x - 1, y, z - 1] : [x, y, z]).map((v) => v * 16)];
  });
  return [displayOf(first), parts.length > 1 ? parts : parts[0][0], ...said];
}
for (const { name } of BLOCKS) {
  if (FURNITURE_NAMES.has(name) && !creature(name, { type: "single" }) && name !== "armor_stand_bare") continue;
  const look = lookOf(name);
  if (look) hand.looks[name] = look;
}
hand.looks.futon_foot = [hand.looks.bed_red_foot[0], [[handModel("custom/futon_head"), 0, 0, 0, 0, 0], [handModel("custom/futon_foot"), 0, 0, 0, 0, 16]]]; // shown as a bed is, whole
hand.block = displayOf("block/block"); // for what is no item
hand.textures = [...handTextures].sort(); hand.glass = [...handGlass].sort();

// Its names in the game's own words, where src/creative.js makes them otherwise.
const said = { en: read(`${MC}/lang/en_us.json`), ru: read(`${MC}/lang/ru_ru.json`) }, NOT_ITS = new Set(["wheat", "cocoa", "redstone_wire", "melon_stem", "pumpkin_stem", "tripwire"]);
for (const { name, en, ru } of BLOCKS) {
  if (NOT_ITS.has(name) || (FURNITURE_NAMES.has(name) && !creature(name, { type: "single" }))) continue;
  const painting = /^(\w+)_painting$/.exec(name);
  if (painting) { hand.names[name] = [en, ru].map((text, i) => text.replace(/^(\S+) .*, /, `$1 ${["“%”", "«%»"][i].replace("%", said[["en", "ru"][i]][`painting.minecraft.${painting[1]}.title`])}, `)); continue; }
  const [a, b] = ["en", "ru"].map((language) => (FLAMES[name] || name === "torchflower_crop" ? said[language][`block.minecraft.${name}`] : null) ?? said[language][`block.minecraft.${itemOf(name)}`] ?? said[language][`item.minecraft.${itemOf(name)}`]);
  if ((a && a !== en) || (b && b !== ru)) hand.names[name] = [a && a !== en ? a : "", b && b !== ru ? b : ""];
}
if (blank.size) console.log(`  nothing to see of: ${[...blank].join(" ")}`);

// The cloth on the walls, where there still is a wall.
const behind = { south: [0, -1], north: [0, 1], east: [-1, 0], west: [1, 0] };
const hanging = banners.filter(({ at: [x, y, z], facing: f, turn, wall }) => turn !== undefined || wall && !cells.has(key(x, y, z)) && cells.has(key(x + behind[f][0], y, z + behind[f][1])));

writeFileSync("assets/imported/world.json", JSON.stringify({ bounds, center: base.center, palette: compact, blocks, festive: decorations, dynamic: changing, needs, toggles, glow, deeps: deeps.map(([x, y, z]) => [x + cx, y + cy, z + cz]), swept: [...swept].map((k) => k.split(",").map(Number)).map(([x, z]) => [x + cx, z + cz]), snowed: [...snowed].map((k) => k.split(",").map(Number)).map(([x, z]) => [x + cx, z + cz]), banners: hanging}));
writeFileSync("assets/imported/models.json", JSON.stringify(keep));
writeFileSync("assets/imported/hand.json", JSON.stringify(hand));
console.log(`${later.size} kinds for building by hand, apart, with ${handTextures.size} pictures, ${Object.keys(hand.looks).length} of them items`);
console.log(`${hanging.length} of ${banners.length} banners`);
console.log(`${blocks.length} blocks, ${compact.length} kinds, ${Object.keys(keep).length} models, from ${bounds.lo.map((v, i) => v - base.center[i])} to ${bounds.hi.map((v, i) => v - base.center[i])}`);
