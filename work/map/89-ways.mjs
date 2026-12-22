// The ways between the places, laid after everything that stands beside them: each its own ground and its own lights,
// room to pass (three blocks where many people walk, two on the side paths), what stood in them moved aside. The streets
// (the main one north and south of the pavilion, the west one, the east one), the ring round the pavilion and the round about
// the New Year tree are laid as streets: paving in a pattern, kerbs, banks of shovelled snow, lights at a steady step. Each
// keeps one family of stone (cut stone on the main street, tuff on the west one, boards on the east one, slate tiles round the
// pavilion, mud bricks in the yard of the mine gate), laid in patches that run with the way (worn()), never block by block.
// work/check-props.mjs and work/check-ways.mjs measure the room; the stalls and lanterns of the square are in 84-square.mjs,
// the lantern path to the hot spring in 87-garden.mjs. The ground of the cinema and of its booth is 89-cinema.mjs's.
import { DROPPER, HOUSES, MINE, OWNER, STANDS } from "../../src/places.js";
import { bench, chance } from "../map-lib.mjs";
import { lampPost, stand } from "./01-street.mjs";

const SIDES = ["down", "up", "north", "south", "west", "east"];
const box = (from, to, texture) => ({ from, to, faces: Object.fromEntries(SIDES.map((side) => [side, { texture: `#${texture}` }])) });
const turned = (element, angle) => ({ ...element, rotation: { origin: [8, 0, 8], axis: "y", angle } });

// What a way may be laid over: earth, snow and loose stone, never the floor or the wall of a house.
const GROUND = /^(grass_block|dirt|coarse_dirt|podzol|rooted_dirt|snow_block|moss_block|gravel|clay|mud|packed_mud|stone|andesite|polished_andesite|cobblestone|mossy_cobblestone|tuff|smooth_stone|diorite|polished_diorite|granite|cyan_terracotta|cracked_stone_bricks)$/;
const SOFT = /^(short_grass|tall_grass|fern|dandelion|poppy|azure_bluet|oxeye_daisy|.*_tulip|cornflower|allium|snow)$/;

// Patches instead of salt and pepper: neighbours mostly get the same stone (as in 87-garden.mjs).
const patches = (weights, salt) => {
  const list = Object.entries(weights), sum = list.reduce((s, [, w]) => s + w, 0);
  return (x, y, z) => {
    let r = (chance(x >> 1, y >> 1, z >> 1, salt) * 0.62 + chance(x, y, z, salt + 1) * 0.38) * sum;
    for (const [state, w] of list) { r -= w; if (r < 0) return state; }
    return list[0][0];
  };
};
// Clusters along the way instead of salt and pepper: list is [[state, share], ...] from the smoothest stone to the roughest.
// A noise stretched along the way lays them in blobs and strips that follow it, leaning to the rough end towards the edges
// (worn smooth in the middle where the feet go, cracked and mossy at the sides), and the shares are cut exactly: one stone
// leads, one follows, one is the accent. cells: [x, z, d, along, across] as band() gives them; r: where the edge is.
function worn(cells, list, { salt, r, long = 3.6, wide = 1.3, edge = 0.5, grain = 0.12 }) {
  const scored = cells.map(([x, z, , along, across]) => [`${x},${z}`, noise(along / long + salt * 3.7, across / wide - salt * 1.3, 1) * (1 - grain) + chance(x, 21, z, salt) * grain + edge * Math.min(1, Math.abs(across) / r)]);
  scored.sort((a, b) => a[1] - b[1]);
  const sum = list.reduce((s, [, w]) => s + w, 0), out = new Map();
  let i = 0, share = 0;
  for (const [state, w] of list) { share += w / sum; for (; i < Math.round(share * scored.length); i += 1) out.set(scored[i][0], state); }
  return out;
}
// Every column within r of a line through [x, z] points: [x, z, distance to the line, how far along it, which side (+ left)].
function band(points, r) {
  const cells = new Map();
  let from = 0;
  for (let i = 0; i + 1 < points.length; i += 1) {
    const [[x0, z0], [x1, z1]] = [points[i], points[i + 1]], dx = x1 - x0, dz = z1 - z0, long = Math.hypot(dx, dz) || 1;
    for (let x = Math.floor(Math.min(x0, x1) - r); x <= Math.max(x0, x1) + r; x += 1) for (let z = Math.floor(Math.min(z0, z1) - r); z <= Math.max(z0, z1) + r; z += 1) {
      const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (long * long))), d = Math.hypot(x - x0 - t * dx, z - z0 - t * dz);
      const side = Math.sign((x - x0) * dz - (z - z0) * dx) || 1;
      if (d <= r && !(cells.get(`${x},${z}`)?.[2] <= d)) cells.set(`${x},${z}`, [x, z, d, from + t * long, side * d]);
    }
    from += long;
  }
  return [...cells.values()];
}
// Ground at y with room over it to walk; what grows on it goes.
const open = (map, x, y, z) => GROUND.test(map.name(x, y, z) ?? "") && [1, 2].every((h) => !map.name(x, y + h, z) || SOFT.test(map.name(x, y + h, z)));
// The ground of a column near y, or null where a house or a thing stands.
const ground = (map, x, z, y) => [y, y - 1, y + 1].find((h) => open(map, x, h, z)) ?? null;
const lay = (map, x, y, z, state) => { map.set(x, y, z, state); if (SOFT.test(map.name(x, y + 1, z) ?? "")) map.set(x, y + 1, z, null); if (map.name(x, y + 2, z) === "tall_grass" && !map.name(x, y + 1, z)) map.set(x, y + 2, z, null); };
// Swept: no snow on it. Over y 52 the world keeps only what says so bare (src/world.js), so the stone says warm=true there.
const pave = (map, x, y, z, state) => { lay(map, x, y, z, y < 53 ? state : /\]$/.test(state) ? state.replace(/\]$/, ",warm=true]") : `${state}[warm=true]`); map.sweep(x, z); };
const PETALS = ["north", "east", "south", "west"];
// A stone lantern of the garden's kind (87-garden.mjs): a post of wall and the head with the light.
const toro = (map, x, y, z) => { map.set(x, y, z, "andesite_wall"); map.set(x, y + 1, z, "toro_head"); };
// The tall one of shrine approaches: a carved foot, a post and the head, as high as a man, so that the line of them shows the
// street from its far end.
const ishidoro = (map, x, y, z) => { stand(map, x, y, z, "chiseled_stone_bricks"); map.set(x, y + 1, z, "andesite_wall"); map.set(x, y + 2, z, "toro_head"); };
// Things beside a way go only where nothing stands yet; a mistake in a list of places stops the build.
const free = (map, x, y, z, high = 2) => { for (let h = 0; h < high; h += 1) if (map.name(x, y + h, z) && !SOFT.test(map.name(x, y + h, z))) return false; return true; };
const room = (map, x, z, y, what, high = 2) => {
  const h = ground(map, x, z, y);
  if (h === null || !free(map, x, h + 1, z, high)) throw new Error(`no room for ${what} at ${x}, ${z}: ${h === null ? "no ground" : `${map.name(x, h + 1, z)}, ${map.name(x, h + 2, z)}`}`);
  return h + 1;
};

// ---- What the game has no block for. Models face south (towards +z); [facing=...] turns them. ----
// A stepping stone lies on the snow: every one brings its own patch of snow, as deep as the snow the world lays round it, and
// stands out of it. A whole block of stone sank below the snow and looked like a hole. They are carpets: one walks over them
// as over the snow.
// How deep the snow lies on open ground there, 2 or 4 pixels: src/world.js decides it with this noise (copied, it is not
// exported); with the same depth no edge shows round a stone.
function noise(x, z, scale) {
  const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const fx = x / scale, fz = z / scale, ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz;
  const a = hash(ix, iz) * (1 - u) + hash(ix + 1, iz) * u, b = hash(ix, iz + 1) * (1 - u) + hash(ix + 1, iz + 1) * u;
  return a * (1 - v) + b * v;
}
const deep = (x, z) => (noise(x, z, 5) > 0.55 ? "_deep" : "");
const STONES = {
  a: ["polished_andesite", (y) => [box([2.4, 0, 3.2], [13.6, y + 2.4, 12.8], "stone"), box([3.6, 0, 2], [12.4, y + 2.2, 14], "stone")]],
  b: ["andesite", (y) => [turned(box([1.2, 0, 4.6], [14.8, y + 2.2, 11.4], "stone"), 22.5), turned(box([2.6, 0, 3.4], [13.4, y + 2, 12.6], "stone"), 22.5)]],
  c: ["smooth_stone", (y) => [box([1.4, 0, 1.6], [9.6, y + 2.4, 9.4], "stone"), box([2.2, 0, 1], [8.8, y + 2.2, 10], "stone"), box([9.4, 0, 9.6], [14.6, y + 1.8, 14.4], "stone")]],
  d: ["polished_andesite", (y) => [box([1.6, 0, 2.4], [14.4, y + 2.4, 13.6], "stone"), box([2.8, 0, 1.4], [13.2, y + 2.2, 14.6], "stone")]]
};
// A few petals fallen from a cherry: on the snow (three ways of lying), and on a stone.
const PETAL = (x, z, y, texture) => box([x, y, z], [x + 1.4, y + 0.3, z + 1.2], texture);
const FALLEN = {
  a: [[2, 3, "pink"], [6.4, 1.6, "pale"], [11, 6.4, "pink"], [4.6, 12, "pink"]],
  b: [[12.4, 2.6, "pink"], [3.6, 7, "pink"], [8.6, 9.4, "pale"], [13, 13.2, "pink"], [6.2, 14, "pink"]],
  c: [[7.4, 4, "pink"], [2.6, 11.4, "pale"], [10.6, 12, "pink"]]
};
function models(map) {
  const colours = { snow: "block/snow", pink: "block/pink_concrete_powder", pale: "block/white_wool" };
  for (const [suffix, y] of [["", 2], ["_deep", 4]]) {
    const snow = box([0, 0, 0], [16, y, 16], "snow");
    for (const [kind, [stone, parts]] of Object.entries(STONES)) map.define(`ny_tobi_${kind}${suffix}_carpet`, { textures: { ...colours, stone: `block/${stone}` }, elements: [snow, ...parts(y), ...(kind === "d" ? FALLEN.a.map(([x, z, t]) => PETAL(x + 1, z + 1, y + 2.4, t)) : [])] });
    for (const [kind, petals] of Object.entries(FALLEN)) map.define(`ny_petals_${kind}${suffix}_carpet`, { textures: colours, elements: [snow, ...petals.map(([x, z, t]) => PETAL(x, z, y, t))] });
  }
  // A little shrine by the road for the god of the place, on a stone: a house of boards with a tiled roof full of snow, dark
  // inside with a round mirror, a rope of straw and paper over the opening.
  const step = (y, z0, z1, x0 = 1, x1 = 15) => [box([x0, y, z0], [x1, y + 1.2, z1], "tile"), box([x0 + 0.2, y + 1.2, z0 + 0.2], [x1 - 0.2, y + 1.7, z1 - 0.2], "snow")];
  map.define("ny_hokora", { textures: { boards: "block/spruce_planks", dark: "block/dark_oak_planks", tile: "block/deepslate_tiles", snow: "block/snow", straw: "block/hay_block_side", white: "block/white_wool", inside: "block/black_concrete", gold: "block/gold_block" }, elements: [
    box([2.5, 0, 3], [13.5, 1.2, 14], "dark"), box([3.5, 1.2, 4], [12.5, 9.6, 12.6], "boards"), box([5, 1.2, 12.6], [11, 8.2, 12.8], "inside"), box([7, 3, 12.7], [9, 5, 12.9], "gold"),
    box([3, 1.2, 12.4], [4.2, 9.6, 13.6], "dark"), box([11.8, 1.2, 12.4], [13, 9.6, 13.6], "dark"), box([2.6, 8.8, 12.4], [13.4, 9.8, 13.8], "dark"),
    box([4, 7.6, 13.6], [12, 8.3, 14.2], "straw"), box([5.6, 5.8, 13.9], [6.4, 7.6, 14.1], "white"), box([9.6, 5.8, 13.9], [10.4, 7.6, 14.1], "white"),
    ...step(9.6, 1, 15.8), ...step(10.8, 3, 13.8, 1.4, 14.6), ...step(12, 5, 11.8, 1.8, 14.2), box([1.6, 13.2, 6.8], [14.4, 14.4, 10], "dark"), box([2, 14.4, 7.2], [14, 14.9, 9.6], "snow")
  ] });
}

const fallen = (x, z, salt) => `ny_petals_${"abc"[Math.floor(chance(x, 12, z, salt) * 3)]}${deep(x, z)}_carpet[facing=${PETALS[Math.floor(chance(x, 13, z, salt) * 4)]}]`;

// Stepping stones: one in every block along the line, now a little to the left, now to the right, each a stone of its own
// with snow round it. keep(x, z) says where they may lie; petal: how many of the blocks beside them get fallen petals.
function stepping(map, points, y, { keep = () => true, petal = 0, salt = 0 }) {
  const kinds = Object.keys(STONES).filter((k) => k !== "d"), turns = ["north", "east", "south", "west"], laid = new Set();
  let total = 0;
  const legs = points.slice(1).map((b, i) => { const a = points[i], long = Math.hypot(b[0] - a[0], b[1] - a[1]); total += long; return [a, b, long]; });
  for (let t = 0, k = 0; t <= total + 0.01; t += 0.8, k += 1) {
    let left = t, leg = legs[0];
    for (const l of legs) { leg = l; if (left <= l[2]) break; left -= l[2]; }
    const [[x0, z0], [x1, z1], long] = leg, f = Math.min(1, left / long), dx = (x1 - x0) / long, dz = (z1 - z0) / long;
    const side = (k % 2 ? 0.34 : -0.34) + (chance(k, 7, 0, salt) - 0.5) * 0.2;
    const x = Math.round(x0 + (x1 - x0) * f - dz * side), z = Math.round(z0 + (z1 - z0) * f + dx * side);
    if (laid.has(`${x},${z}`) || !keep(x, z)) continue;
    const h = ground(map, x, z, y);
    if (h === null || map.name(x, h + 1, z)) continue;
    laid.add(`${x},${z}`);
    const kind = petal && chance(x, 8, z, salt) < petal * 0.5 ? "d" : kinds[Math.floor(chance(x, 6, z, salt) * kinds.length)];
    stand(map, x, h + 1, z, `ny_tobi_${kind}${deep(x, z)}_carpet[facing=${turns[Math.floor(chance(x, 9, z, salt) * 4)]}]`);
  }
  if (petal) for (const [x, z, d] of band(points, 2.2)) {
    if (d < 0.8 || laid.has(`${x},${z}`) || !keep(x, z) || chance(x, 5, z, salt + 1) > petal) continue;
    const h = ground(map, x, z, y);
    if (h !== null && !map.name(x, h + 1, z) && /grass_block|snow_block/.test(map.name(x, h, z))) stand(map, x, h + 1, z, fallen(x, z, salt));
  }
  return laid.size;
}

// A garden path: a bed of gravel, flush stepping stones in it now left, now right, a broken edge of old stones.
function garden(map, points, y, { keep = () => true, salt = 0 }) {
  const bed = patches({ gravel: 6, coarse_dirt: 1 }, salt), rim = patches({ mossy_cobblestone: 2, cobblestone: 2, andesite: 1 }, salt + 1);
  const STEPS = ["smooth_stone", "polished_andesite", "smooth_stone", "polished_diorite"];
  let laid = 0;
  for (const [x, z, d, along, across] of band(points, 1.6)) {
    if (!keep(x, z)) continue;
    const h = ground(map, x, z, y);
    if (h === null) continue;
    if (/^ny_(tobi|stones|petals)/.test(map.name(x, h + 1, z) ?? "")) map.set(x, h + 1, z, null);
    if (d <= 0.95) {
      // One stone in every block along the way, on alternate sides of the middle.
      const step = Math.round(along) % 2 ? across > 0.05 : across < -0.05;
      pave(map, x, h, z, step ? STEPS[Math.floor(chance(x, 4, z, salt) * STEPS.length)] : bed(x, h, z)); laid += 1;
    } else if (chance(x, 5, z, salt) < 0.8) pave(map, x, h, z, rim(x, h, z));
  }
  return laid;
}

// A lamp hidden in the snow (glowstone under a white carpet) showed as a white tile in the middle of the stones; the lanterns
// beside the way give the light now.
const unlamp = (map, x, y, z) => { for (const h of [y, y - 1]) if (map.name(x, h, z) === "glowstone" && map.name(x, h + 1, z) === "white_carpet") { map.set(x, h + 1, z, null); map.set(x, h, z, "snow_block"); } };

// A puddle frozen beside an earth way, a block of ice where the ground dips. Ice is slippery (src/player.js): only beside the
// line people walk (work/check-props.mjs --json lists the ways), never in the mouth of a gate. Puddles found along the rim of
// a way fell into the mouth of the mine gate, onto the way to the stairs of Genesis and into the round about the tree.
function puddle(map, x, z, y = 49) {
  const h = ground(map, x, z, y);
  if (h === null || !/^(dirt_path|coarse_dirt|packed_mud|podzol|rooted_dirt|mud|dirt|grass_block|snow_block)$/.test(map.name(x, h, z))) throw new Error(`no ground for a frozen puddle at ${x}, ${z}: ${h === null ? "none" : map.name(x, h, z)}`);
  lay(map, x, h, z, "packed_ice"); map.sweep(x, z);
}

// A trodden path: swept in the middle, frayed into the snow at its edges, where moss and stones show through.
// stuff(x, y, z) is the ground of a place; r is half the width; keep(x, z) says where it may be laid.
// plan: [[state, share], ...] from the smoothest to the roughest, laid in clusters along the trail (worn()) instead of stuff.
function trail(map, points, y, r, { stuff, edge = stuff, plan = null, keep = () => true, salt = 0 }) {
  const cells = band(points, r + 0.7).filter(([x, z]) => keep(x, z));
  const laid = plan && worn(cells, plan, { salt, r: r + 0.7, edge: 0.6 });
  for (const [x, z, d] of cells) {
    unlamp(map, x, y, z);
    const h = ground(map, x, z, y);
    if (h === null) continue;
    const fray = chance(x, 9, z, salt), at = laid ? () => laid.get(`${x},${z}`) : null;
    if (d <= r - 0.3) pave(map, x, h, z, at ? at() : stuff(x, h, z));
    else if (fray < (r + 0.7 - d) / 1.2) pave(map, x, h, z, at ? at() : (d > r ? edge : stuff)(x, h, z));
  }
  return cells;
}

// Lanterns along a way, one every `every` blocks, now on the left, now on the right: on top of the low garden walls (two blocks
// high, so not a step of the way) that line the streets, where they light the way and take nothing of it.
const WALL = /lantern|chochin|toro|fence|_wall$|glass|pane|leaves|slab|stairs|door|carpet|banner|sign|^(ny|wa|cup|light|string|bulb|roof|kanban|stand)_/;
function lanterns(map, points, y, every, salt) {
  const legs = points.slice(1).map((b, i) => [points[i], b, Math.hypot(b[0] - points[i][0], b[1] - points[i][1])]), total = legs.reduce((s, l) => s + l[2], 0), hung = [];
  const stone = (x, h, z) => { const n = map.name(x, h, z); return Boolean(n) && !WALL.test(n) && !SOFT.test(n); };
  for (let t = every / 2, k = 0; t < total; t += every, k += 1) {
    let left = t, leg = legs[0];
    for (const l of legs) { leg = l; if (left <= l[2]) break; left -= l[2]; }
    const [[x0, z0], [x1, z1], long] = leg, px = x0 + ((x1 - x0) * left) / long, pz = z0 + ((z1 - z0) * left) / long;
    const [nx, nz] = [-(z1 - z0) / long, (x1 - x0) / long], first = (k + Math.floor(chance(k, 1, 0, salt) * 2)) % 2 ? 1 : -1;
    for (const side of [first, -first]) {
      const [sx, sz] = Math.abs(nx) >= Math.abs(nz) ? [Math.sign(nx * side), 0] : [0, Math.sign(nz * side)];
      let [x, z] = [Math.round(px), Math.round(pz)], done = false;
      for (let d = 0; d < 5; d += 1, x += sx, z += sz) {
        const there = map.name(x, y + 1, z);
        if (!there || SOFT.test(there) || /carpet/.test(there)) continue;
        // The first thing beside the way: a wall one or two blocks high with room on top, or nothing for us.
        let top = y + 1;
        while (top < y + 3 && stone(x, top + 1, z)) top += 1;
        if (top > y + 1 && stone(x, top, z) && !map.name(x, top + 1, z) && !hung.some(([a, b]) => Math.hypot(a - x, b - z) < 3)) { map.set(x, top + 1, z, "lantern"); hung.push([x, z]); done = true; }
        break;
      }
      if (done) break;
    }
  }
  return hung;
}

export default function ways(map) {
  models(map);
  cinema(map);
  alley(map);
  east(map);
  range(map);
  genesis(map);
  wood(map);
  parkour(map);
  rest(map);
  ring(map);
  streets(map);
  tree(map);
  bridges(map);
}

// ---- Where the four bridges of the pavilion come down: a lantern on each end post of the rails ----
// The floor and the rails of the pavilion hide the streets below it; from the top of a bridge its two lanterns show where the
// street begins. A stone lantern head was tried first: on the west and east bridges it hid the clock from the doors of Sorevis
// and Ayalito (work/check-views.mjs). The small lantern of the game hides less, but the north post of the west bridge stands
// right before the eyes of whoever comes out of Sorevis and looks up at the clock: that post keeps its pot.
function bridges(map) {
  const ENDS = [[-1, -8], [3, -8], [-1, 16], [3, 16], [13, 2], [13, 6], [-11, 6]];
  for (const [x, z] of ENDS) {
    if (map.name(x, 52, z) !== "potted_azalea_bush" || map.name(x, 51, z) !== "red_terracotta") throw new Error(`the end post of a bridge has changed at ${x}, ${z}: ${map.name(x, 52, z)} on ${map.name(x, 51, z)}`);
    map.set(x, 52, z, "lantern");
  }
}

// ---- West from the way to the club, the cinema: stepping stones in the snow, low stone lanterns at the turns ----
// Where people go: off the way to the club past the front of the fisherman's stall and his post box (84-square.mjs keeps three
// blocks there) to the booth, or straight off the street between the two stalls, where the arrow at the tree points: a kerb and a
// stone lantern closed that gap as long as a glass case stood in it; then from the booth between the back of
// the sweet wine stall and the bank, under the cherry, to the cinema. The yard of the booth (x -12..-8, z -28..-23) and what
// is north of z -33 are the cinema's own (89-cinema.mjs): the stones stop at their edges.
function cinema(map) {
  const theirs = (x, z) => (x >= -12 && x <= -8 && z >= -28 && z <= -23) || z < -32;
  // From the street to the booth: a bed of gravel two blocks wide, raked and swept, with pale stepping stones laid flush in it
  // and a broken line of old stones along its edges. Stones lying on the snow were not seen from three blocks away.
  const square = garden(map, [[-2.2, -14.2], [-3.4, -17.6], [-5.6, -20.6], [-6.6, -23.4], [-7.4, -25.6]], 49, { keep: (x, z) => !theirs(x, z) && x <= -2, salt: 402 });
  const mouth = garden(map, [[-1.6, -22.4], [-5.4, -22.8]], 49, { keep: (x, z) => !theirs(x, z) && x <= -2, salt: 406 });
  const bank = stepping(map, [[-9.4, -29.2], [-10.8, -30.8], [-11.6, -32.6]], 49, { keep: (x, z) => !theirs(x, z), petal: 0.45, salt: 404 });
  if (square < 9 || mouth < 6 || bank < 3) throw new Error(`the stones to the cinema did not find their ground: ${square}, ${mouth} and ${bank}`);
  // A low lantern on the bank across from the stall's back, on a post; the one where the stones leave the square for the booth
  // is gone (the square has the lights of its stalls).
  toro(map, -14, room(map, -14, -30, 49, "a lantern"), -30);
  // Petals blown from the cherry over the bank, along its foot.
  for (let z = -32; z <= -28; z += 1) for (const x of [-14, -13]) {
    if (chance(x, 11, z, 405) > 0.55 || map.name(x, 50, z) || !/grass_block|snow_block/.test(map.name(x, 49, z) ?? "")) continue;
    stand(map, x, 50, z, fallen(x, z, 405));
  }
}

// ---- From the street to the gate of the snowball range: a trodden earth path under the crown of the New Year tree ----
// Earth and path blocks, swept, frayed into the snow where moss shows; a bench in the bay facing the tree.
// Trodden path blocks down its middle (they lie a little lower than the earth round them and keep no snow), packed earth and
// mud beside them, needles of the tree and old stones where it frays into the snow; a puddle frozen at its edge.
function alley(map) {
  const keep = (x, z) => x >= 4 && z <= -27 && z >= -36;
  trail(map, [[4.5, -27.2], [7.6, -29.2], [8, -33], [8.3, -35.4], [9, -36.4]], 49, 1.3, { plan: [["dirt_path", 42], ["coarse_dirt", 24], ["packed_mud", 14], ["podzol", 12], ["mossy_cobblestone", 8]], keep, salt: 433 });
  bench(map, [10, room(map, 10, -32, 49, "the bench"), -32], [11, -32], "north");
}

// The middle line of the street on the west: from the plaza to Montix, then past Sorevis to Kartext and the parkour
// (laid in streets()).
const WEST = [[-2.6, -10.7], [-7, -10.4], [-10.8, -10.3], [-11, -5.5], [-12.4, -2], [-14, 1.5], [-14.2, 8], [-13.8, 14.6]];

// ---- The street on the east: from the bridge past IronLab to the ice, its turn to the stairs of Genesis, and south to the wood ----
// Warm brown under the snow: packed mud and mud bricks, gravel where the carts went, moss at the edges. South of the yard of the
// mine gate streets() lays it again as a road of boards; the yard and the turn to Genesis keep this ground.
// The snowman and his two snow houses (10-plaza.mjs) keep a ring of snow: the street goes by on their west, the turn to the
// stairs on their south, so that they stand beside both and not as an island between them.
// Mud bricks laid where the carts and the feet go, packed mud round them, rough earth and roots where it frays into the snow,
// in patches that follow the way (a mix block by block was mush); from the street a wider way of the same ground turns to the
// gate of the mine (MINE.entrance: where one stands before it).
function east(map) {
  const plan = [["mud_bricks", 30], ["packed_mud", 42], ["coarse_dirt", 16], ["rooted_dirt", 12]];
  const snowman = (x, z) => x >= 17 && x <= 18 && z >= -4 && z <= -2;
  if (map.name(18, 50, -3) !== "ny_snowman") throw new Error("the snowman is not where the street goes round him");
  const keep = (x, z) => x >= 13 && x <= 21 && z >= -13 && z <= 3 && !snowman(x, z);
  trail(map, EAST, 49, 1.2, { plan, keep, salt: 453 });
  trail(map, [[15.2, -3.2], [18.4, -3.9], [20.8, -6.8]], 49, 1.1, { plan, keep, salt: 454 });
  const [gx, , gz] = MINE.entrance.feet;
  trail(map, [[14.6, -8], [16.8, -11.6], [gx + 0.4, gz]], 49, 1.6, { plan, keep: (x, z) => x >= 13 && x <= 20 && z >= -17 && z <= -8 && !snowman(x, z), salt: 457 });
  puddle(map, 13, -8);
  // South of the bridge it goes on to the gate of the wood, past Ayalito and the free house.
  trail(map, [[15, 5.6], [15.2, 9], [15.8, 12.4]], 49, 1.3, { plan, keep: (x, z) => x >= 13 && x <= 17 && z >= 5 && z <= 12, salt: 455 });
  lanterns(map, [...EAST].reverse().concat([[15.2, 9], [15.8, 12.4]]), 49, 11, 456); // half as many: the lamp posts of the street light it too
}
const EAST = [[15, 3.4], [14.6, -2], [14.4, -7], [14.8, -12.6]];

// ---- To the snowball range: the boardwalk on the rim behind the club ----
function range(map) {
  // The steps up from the square were two blocks wide beside a pit; now three.
  const step = (x, y, z, from) => { const s = map.get(from[0], y, from[2]); map.set(x, y, z, `${s.name}${s.props ? `[${Object.entries(s.props).map(([k, v]) => `${k}=${v}`).join(",")}]` : ""}`); };
  map.set(8, 51, -39, null); step(8, 50, -39, [9, 50, -39]);
  step(8, 50, -40, [9, 50, -40]);
  map.set(8, 50, -41, "spruce_planks"); step(8, 51, -41, [9, 51, -41]);
  for (const [x, y, z] of [[8, 52, -39], [8, 52, -40], [8, 53, -40], [8, 52, -41], [8, 53, -41]]) if (map.name(x, y, z)) throw new Error(`no room on the steps at ${x}, ${y}, ${z}: ${map.name(x, y, z)}`);
  // Where that third lane begins, under the gate, stood a pillar of two stones over a hole, and beside it a stone at the height
  // of a head over a gap: the floor goes on under the pillar, and the bank beside it is whole.
  if (map.name(8, 50, -38) !== "cracked_stone_bricks") throw new Error("the foot of the steps has changed"); // the hole under it may be filled already (88-holes)
  map.set(8, 49, -38, "polished_andesite"); map.set(8, 50, -38, null); map.set(8, 51, -38, null); map.set(7, 50, -38, "stone_bricks");
  // Planks along the rail, a beam at their edge, old stones against the club's wall; swept, so that the boards show.
  // The old stones lie in runs along the wall, cobbles, then mossy ones where the wall keeps the wet, then a worn one.
  const stones = (x, y, z) => { const n = noise(z / 2.4 + 41.1, x, 1); return n < 0.45 ? "cobblestone" : n < 0.72 ? "mossy_cobblestone" : "andesite"; };
  for (let z = -51; z <= -42; z += 1) for (let x = 7; x <= 10; x += 1) {
    const y = 51;
    if (!open(map, x, y, z) && !/planks$/.test(map.name(x, y, z) ?? "")) continue;
    map.set(x, y, z, x >= 9 ? "spruce_planks" : x === 8 ? "stripped_spruce_log[axis=z]" : stones(x, y, z));
    map.sweep(x, z);
  }
  // A seat against the club's wall halfway along, out of the three blocks of boards.
  if ([-45, -44].some((z) => map.name(7, 52, z))) throw new Error("no room for the seat on the boardwalk");
  bench(map, [7, 52, -45], [7, -44], "west");
  // A lamp on every third post of the rail, as far as it goes.
  for (let z = -47; z <= -41; z += 3) if (/fence$/.test(map.name(11, 52, z) ?? "") && !map.name(11, 53, z)) map.set(11, 53, z, "lantern");
}

// ---- Up to Genesis: a stair of stone between rock and a wall, with stone lanterns on its low side ----
function genesis(map) {
  // The top of the ground in a column, under branches and what grows.
  const floor = (x, z, y = 60) => { while (y > 45 && (!map.name(x, y, z) || /_leaves$|^pink_wool$|_stained_glass$|_petals$/.test(map.name(x, y, z)) || SOFT.test(map.name(x, y, z)))) y -= 1; return y; };
  // Stone lanterns on the ledge beside the steps, between the one that stood there (x 31) and the foot of the stair.
  for (const x of [26, 28]) {
    const y = floor(x, -5, 56);
    if (map.name(x, y + 1, -5) || map.name(x, y + 2, -5)) throw new Error(`no room for a lantern at ${x}, ${y + 1}, -5`);
    toro(map, x, y + 1, -5);
  }
  // A drinks machine in the corner at the foot of the stair, beside the barrel, facing the way.
  if (map.name(21, 50, -12) || map.name(21, 51, -12)) throw new Error("no room for the drinks machine at the foot of the stair");
  map.set(21, 50, -12, "wa_vending_cream_low[facing=south]"); map.set(21, 51, -12, "wa_vending_cream_top[facing=south]");
}

// ---- To the portal, the hot spring and the music: the path through the wood between the free house and the hut ----
// It was two blocks wide with a gap beside it; the gap is filled and the path is three. It was earth and needles like the
// ground of the wood round it, and nobody saw a path; now it is laid with rounds sawn from logs, set in a bed of needles
// now two to a row, now one in the middle, leaves blown into the gaps.
function wood(map) {
  const earth = patches({ coarse_dirt: 4, podzol: 3, rooted_dirt: 1, gravel: 2, packed_mud: 1 }, 421), mulch = patches({ podzol: 3, coarse_dirt: 2, rooted_dirt: 1 }, 423);
  const ROUNDS = ["spruce_log", "spruce_log", "oak_log", "birch_log", "dark_oak_log"];
  for (let z = 16; z <= 22; z += 1) {
    for (const y of [49, 50]) if (!map.name(16, y, z) || /^ladder/.test(map.name(16, y, z))) map.set(16, y, z, "dirt");
    if (z === 16) { map.set(16, 51, z, map.name(17, 51, 16) === "spruce_stairs" ? "spruce_stairs[facing=south]" : earth(16, 51, z)); continue; }
    if (!map.name(16, 51, z) || GROUND.test(map.name(16, 51, z))) lay(map, 16, 51, z, `${earth(16, 51, z)}[warm=true]`);
  }
  let rounds = 0;
  for (let z = 17; z <= 24; z += 1) for (let x = 16; x <= 18; x += 1) {
    if (!GROUND.test(map.name(x, 51, z) ?? "") || map.name(x, 52, z) && !/leaf_litter/.test(map.name(x, 52, z))) continue;
    const round = z % 2 ? x === 17 : x !== 17;
    map.set(x, 52, z, null);
    map.set(x, 51, z, round ? `${ROUNDS[Math.floor(chance(x, 8, z, 424) * ROUNDS.length)]}[axis=y]` : mulch(x, 51, z)); map.sweep(x, z);
    rounds += round;
  }
  if (rounds < 9) throw new Error(`the log rounds of the wood path found ${rounds} places`);
  for (let z = 14; z <= 24; z += 1) for (const x of [16, 18]) {
    const y = z < 16 ? 50 : 51;
    if (map.name(x, y + 1, z) || !GROUND.test(map.name(x, y, z) ?? "") || chance(x, 5, z, 422) > 0.35) continue;
    map.set(x, y + 1, z, `leaf_litter[segment_amount=${1 + Math.floor(chance(x, 6, z, 422) * 3)},facing=${PETALS[Math.floor(chance(x, 7, z, 422) * 4)]}]`);
  }
  for (const [x, y, z] of [[16, 52, 17], [16, 53, 17], [16, 52, 20], [16, 53, 20], [16, 52, 21]]) if (map.name(x, y, z) && !/leaf_litter/.test(map.name(x, y, z))) throw new Error(`the path is not free at ${x}, ${y}, ${z}: ${map.name(x, y, z)}`);
}

// ---- The steps up to the parkour: a lantern on the low wall beside them, below it stands the flag (88-guides.mjs) ----
// The bush over the north edge of the steps stays: without it the way finder sends walkers along that edge, into the roof post at head height.
function parkour(map) {
  for (const [x, y, z] of [[-20, 54, 18]]) {
    if (map.name(x, y, z) || !map.name(x, y - 1, z)) throw new Error(`no wall for a lantern at ${x}, ${y}, ${z}`);
    map.set(x, y, z, "lantern");
  }
}

// ---- Places to stop on the way, in the bays beside it, never in its three blocks ----
function rest(map) {
  const put = (x, z, what, y = 49, high = 1) => stand(map, x, room(map, x, z, y, what, high), z, what);
  // On the west street one sits by the fire (87-hearth.mjs).
  // On the east street: a bench that looks at the ice, and at the foot of the stairs of Genesis a small shrine on a stone with a
  // snowy shrub beside it.
  put(12, -10, "ny_bench_left[facing=west]"); put(12, -9, "ny_bench_right[facing=west]");
  const y = room(map, 21, -10, 49, "the shrine", 2);
  map.set(21, y, -10, "chiseled_stone_bricks"); map.set(21, y + 1, -10, "ny_hokora[facing=west]");
  put(21, -11, "spruce_leaves[persistent=true]");
}

// ---- The streets: each laid as a street, not as stones dropped in the snow ----
// From the stairs of the pavilion the ways read as grey sheets level with the snow round them. Now each street has its own
// paving in a pattern, a kerb half a block high where it meets the snow, the snow shovelled off it into ragged banks beyond the
// kerb, and lights at a steady step, now on the left, now on the right. The kerb stops wherever something else meets the street:
// a door, a square, another path, a thing that stands there.
// points: its middle line; r: half its width; stuff(x, z, along, across): the stone of a place; kerb: [stone, slab] or null;
// gap(x, z): where it opens into a square, with nothing along its edge.
// Before a door, a glass case and the gatehouse of the dropper people stop and turn, and where a villager or the owner stands he stands on the ground:
// no kerb, no bank of snow and no lamp there.
const FRONTS = [...HOUSES.map((h) => h.door.feet), ...STANDS.map(({ at: [x, , z], face: [a, b] }) => [x + a * 2, 0, z + b * 2]), [5, 0, DROPPER.gate.front + 2]];
const PEOPLE = [...HOUSES.map((h) => h.villager.feet), OWNER.feet];
const front = (x, z) => FRONTS.some(([fx, , fz]) => Math.hypot(x - fx, z - fz) < 2.6) || PEOPLE.some(([px, , pz]) => Math.hypot(x - px, z - pz) < 1.8);
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
// A block or a New Year decoration (map.name sees the decorations only inside map.festive).
const taken = (map, x, y, z) => { let n = map.name(x, y, z); if (!n) map.festive(() => { n = map.name(x, y, z); }); return n; };
// What a street may be laid over besides the ground of the paths: the stones the old streets were laid with.
const LAID = /^(stone_bricks|mossy_stone_bricks|cracked_stone_bricks|mud_bricks|polished_tuff|tuff_bricks|polished_deepslate|cobbled_deepslate|cobbled_deepslate_slab|deepslate_tiles|cracked_deepslate_tiles|deepslate_bricks|smooth_stone)$/;
const streetGround = (map, x, z, y) => [y, y - 1, y + 1].find((h) => (GROUND.test(map.name(x, h, z) ?? "") || LAID.test(map.name(x, h, z) ?? "")) && [1, 2].every((k) => !map.name(x, h + k, z) || SOFT.test(map.name(x, h + k, z)))) ?? null;
function street(map, points, { y = 49, r, stuff, plan = null, kerb = null, light = null, every = 6, pairs = false, keep = () => true, gap = () => false, banked = () => true, salt }) {
  const paved = new Set(), cells = band(points, r + 1.2);
  // plan(cells) sees the whole street at once and gives back the stone of a place: for clusters that follow the street.
  if (plan) stuff = plan(cells.filter(([x, z, d]) => d <= r && keep(x, z)), { gap });
  const loose = (x, h, z) => /^ny_(tobi|stones|petals)|leaf_litter/.test(map.name(x, h + 1, z) ?? "");
  for (const [x, z] of cells) if (keep(x, z)) unlamp(map, x, y, z);
  for (const [x, z, d, along, across] of cells) {
    if (d > r || !keep(x, z)) continue;
    const h = streetGround(map, x, z, y);
    if (h === null) continue;
    if (loose(x, h, z)) map.set(x, h + 1, z, null);
    pave(map, x, h, z, stuff(x, z, along, across)); paved.add(`${x},${z}`);
  }
  let kerbs = 0;
  const want = new Set();
  if (kerb) for (const [x, z, d] of cells) {
    if (d <= r || paved.has(`${x},${z}`) || !keep(x, z) || gap(x, z) || ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => paved.has(`${x + a},${z + b}`))) continue;
    const h = streetGround(map, x, z, y);
    if (h !== y || front(x, z) || map.isSwept(x, z) || taken(map, x, h + 1, z) || taken(map, x, h + 2, z)) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => loose(x + a, h, z + b))) continue; // stepping stones come in here
    want.add(`${x},${z}`);
  }
  // A kerb is a line along the street: pieces of one or two blocks looked like stones somebody dropped.
  for (const key of want) {
    const run = [key];
    want.delete(key);
    for (let i = 0; i < run.length; i += 1) {
      const [x, z] = run[i].split(",").map(Number);
      for (const [a, b] of AROUND) if (want.delete(`${x + a},${z + b}`)) run.push(`${x + a},${z + b}`);
    }
    if (run.length < 3) continue;
    for (const k of run) { const [x, z] = k.split(",").map(Number); pave(map, x, y, z, kerb[0]); map.set(x, y + 1, z, kerb[1]); paved.add(k); kerbs += 1; }
  }
  const lit = light ? lights(map, points, y, r + 1.6, every, light, salt, pairs, gap) : 0;
  const heaped = banks(map, paved, y, { salt, keep: (x, z) => keep(x, z) && !gap(x, z) && banked(x, z) });
  return { paved, kerbs, heaped, lit };
}

// Snow shovelled off a way lies in ragged banks beside it: high at the edge, lower further out, in heaps with dips between.
// Not where another way meets it: on paved or swept ground, beside stepping stones, or where something stands.
function banks(map, paved, y, { salt, reach = 2, keep = () => true }) {
  const near = new Map();
  for (const key of paved) {
    const [px, pz] = key.split(",").map(Number);
    for (let a = -reach; a <= reach; a += 1) for (let b = -reach; b <= reach; b += 1) {
      const k = `${px + a},${pz + b}`, d = Math.max(Math.abs(a), Math.abs(b));
      if (!paved.has(k) && (near.get(k) ?? 9) > d) near.set(k, d);
    }
  }
  let heaped = 0;
  for (const [k, d] of near) {
    const [x, z] = k.split(",").map(Number);
    if (!keep(x, z)) continue;
    const h = streetGround(map, x, z, y);
    if (h === null || h < y || front(x, z) || map.isSwept(x, z) || taken(map, x, h + 1, z)) continue;
    if ([[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => /^ny_(tobi|stones|petals)|_carpet$/.test(map.name(x + a, h + 1, z + b) ?? ""))) continue;
    // A low lip right at the edge, two layers where the snow of open ground round it is one or two (src/world.js), in runs with
    // gaps between: swept snow, not a wall. Banks of three to six read as white boxes along every street, and a visitor saw a
    // fence of them between himself and the houses (20.12: "too much noise").
    const swell = noise(x + salt, z, 3.1) * 0.65 + noise(x * 2.3, z * 2.3 + salt, 1.3) * 0.35;
    if (d !== 1 || swell < 0.45 || chance(x, 4, z, salt) < 0.2) continue; // a dip, where somebody stepped through
    stand(map, x, h + 1, z, "snow[layers=2]"); heaped += 1;
  }
  return heaped;
}

// Lights beside a street, one every `every` blocks, now on the left, now on the right (or a pair, one on each side), `off` from
// its middle line, on open ground; where there is no room, a block further along or back.
function lights(map, points, y, off, every, put, salt, pairs = false, gap = () => false) {
  const legs = points.slice(1).map((b, i) => [points[i], b, Math.hypot(b[0] - points[i][0], b[1] - points[i][1])]), total = legs.reduce((s, l) => s + l[2], 0);
  const at = (t) => { let left = t, leg = legs[0]; for (const l of legs) { leg = l; if (left <= l[2]) break; left -= l[2]; } const [[x0, z0], [x1, z1], long] = leg, f = Math.min(1, left / long); return [x0 + (x1 - x0) * f, z0 + (z1 - z0) * f, -(z1 - z0) / long, (x1 - x0) / long]; };
  let lit = 0;
  for (let t = every / 2, k = 0; t < total; t += every, k += 1) {
    const first = (k + Math.floor(chance(salt, 1, 0) * 2)) % 2 ? 1 : -1;
    // Its own side first; if there is no room there, the other one.
    for (const sides of pairs ? [[1], [-1]] : [[first, -first]]) search: for (const side of sides) for (const shift of [0, 1, -1, 2, -2]) {
      const [px, pz, nx, nz] = at(Math.max(0, Math.min(total, t + shift))), x = Math.round(px + nx * off * side), z = Math.round(pz + nz * off * side);
      const h = streetGround(map, x, z, y);
      if (h === null || map.isSwept(x, z) || front(x, z) || gap(x, z) || !free(map, x, h + 1, z, 3) || taken(map, x, h + 1, z)) continue;
      put(map, x, h + 1, z); lit += 1; break search;
    }
  }
  return lit;
}

// The kinds of paving. along and across: blocks along the middle line of the street and across it (+ left).
const SIDE = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// The approach to a shrine gate: a walk of cut stone, worn pale and smooth along its middle where the feet go, cracked and
// mossy towards its sides, in patches that run with the street; a dark gutter half a block lower along each edge, covered
// with a flat stone before every door and glass case and where the street opens into a square. walk: half the width of the
// walk, beyond it the gutter. A cobbled field of five stones mixed block by block was tried before: from eye level it was
// grey mush.
// course: every so many blocks a row of long pale stones across the walk, in step with the lanterns, so that the street has a
// beat one reads from its far end.
const sando = (salt, walk = 1.4, course = 0) => (cells, { gap = () => false } = {}) => {
  const inner = cells.filter((c) => Math.abs(c[4]) <= walk), wide = Math.max(...inner.map((c) => Math.abs(c[4])), 1);
  const stone = worn(inner, [["polished_andesite", 16], ["stone_bricks", 54], ["cracked_stone_bricks", 18], ["mossy_stone_bricks", 12]], { salt, r: wide });
  return (x, z, along, across) => {
    const beat = course ? (((along - course / 2) % course) + course) % course : 9;
    if (course && Math.abs(across) <= walk && (beat < 0.5 || beat > course - 0.5)) return "smooth_stone";
    if (Math.abs(across) <= walk) return stone.get(`${x},${z}`);
    return front(x, z) || SIDE.some(([a, b]) => gap(x + a, z + b)) ? "polished_deepslate" : "cobbled_deepslate_slab";
  };
};
// The west street, one family of stone: tuff. Smooth polished tuff where the feet go, tuff bricks round it, raw tuff towards the
// edges and dark cobbles along them, in strips that run with the street; at its start a row of cut stone across, where it
// leaves the landing of the main street. Long pale slabs with dark joints were tried before: too smooth, a chequer board.
const tuffs = (salt) => (cells) => {
  const stone = worn(cells, [["polished_tuff", 20], ["tuff_bricks", 48], ["tuff", 19], ["cobbled_deepslate", 13]], { salt, r: 2.1, edge: 0.75 });
  return (x, z, along) => (along < 0.9 ? "smooth_stone" : stone.get(`${x},${z}`));
};
// Boards laid across, a log along each edge (axis: of the logs). The boards come in panels of `panel` rows with a dark beam
// across between two panels: the beat of the street from its far end, as the pale courses of the main street. In a panel
// mostly spruce and one accent, a pair of new pale boards where somebody mended it or one old dark board, never both; where
// it leaves the yard of the mine gate, a row of cut stone. Spruce rows with dark ones at random read as a plain floor.
const boards = (axis, salt, panel = 5, edge = 1.1) => () => (x, z, along, across) => {
  if (Math.abs(across) > edge) return `stripped_spruce_log[axis=${axis}]`;
  const row = Math.round(along), p = Math.floor(row / panel), k = row - p * panel;
  if (row <= 0) return "smooth_stone";
  if (k === 0) return `stripped_dark_oak_log[axis=${axis === "z" ? "x" : "z"}]`;
  const accent = chance(p, 2, 0, salt), at = 1 + Math.floor(chance(p, 3, 0, salt) * 3);
  if (accent < 0.5 && (k === at || k === at + 1)) return "stripped_spruce_wood";
  if (accent > 0.75 && k === at) return "dark_oak_planks";
  return "spruce_planks";
};

function streets(map) {
  // The main street, from the north stairs of the pavilion under the clock across the winter square to the gate of the club, is
  // the approach to a shrine gate: cobbles with a pale spine and dark gutters, a dark kerb, tall stone lanterns on both sides
  // where the stalls leave room for them.
  // On the east, where the round about the tree comes up to it, it opens into the square (tree() lays the stones between).
  const main = street(map, [[1, -9.6], [1, -33.4]], { r: 2.5, plan: sando(461, 1.4, 6.5), kerb: ["polished_deepslate", "polished_deepslate_slab"], light: ishidoro, every: 9.5, pairs: true, gap: OPEN, salt: 463 });
  // Under the clock and at the foot of the stairs the landing is wider: the walk goes on to its edges, without gutters.
  const patch = (cells, plan) => { const at = plan(cells); for (const [x, z, , along, across] of cells) { unlamp(map, x, 49, z); const h = streetGround(map, x, z, 49); if (h !== null) pave(map, x, h, z, at(x, z, along, across)); } };
  const cells = (xs, zs, along) => xs.flatMap((x) => zs.map((z) => [x, z, Math.abs(x - 1), along(z), x - 1]));
  const span = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  patch(cells([-3, -2, -1, 3, 4, 5], span(-13, -10), (z) => -z - 9.6), sando(461, Infinity));
  // South of the pavilion the same street goes on to the stairs of the cat café and the tower.
  patch(cells(span(-3, 6), span(18, 21), (z) => z - 17.6), sando(462, 3.6));
  // The west street, from the landing past Montix and Sorevis to Kartext and the parkour: long pale stones across it with dark
  // joints, as in an old town; a pale kerb, lamps on posts. At its east end, from the stall of Smari on, it opens north into
  // the square where the stones to the cinema leave it: people turn that corner, and its first lamp stood right in the turn -
  // the way from Montix to the cinema went round it, through the gap behind the stall.
  const opens = (x, z) => x >= -10 && z <= -13;
  // Two blocks wider than the three it was: it runs between the pavilion and the houses, and is what one walks first.
  const west = street(map, WEST, { r: 2.1, plan: tuffs(441),
    kerb: ["tuff_bricks", "tuff_brick_slab"], light: (m, x, h, z) => lampPost(m, x, h, z), every: 10, keep: (x, z) => x >= -17 && x <= -2 && z >= -12 && z <= 15, gap: opens, salt: 443 });
  // The east street, from the bridge past IronLab and Ayalito to the gate of the wood: a road of boards laid across, with a log
  // along each edge, the way people go to the wood; lamps on posts. North of z -8 is the yard of the mine gate, which keeps
  // its own ground.
  const snowman = (x, z) => x >= 17 && x <= 18 && z >= -4 && z <= -2;
  const east = street(map, [[14.6, -7], [14.8, 3.4], [15, 5.6], [15.2, 9], [15.8, 12.4]], { r: 2.1, plan: boards("z", 451, 5, 1.6),
    kerb: ["spruce_planks", "spruce_slab"], light: (m, x, h, z) => lampPost(m, x, h, z), every: 7, keep: (x, z) => x >= 10 && x <= 18 && z >= -7 && z <= 13 && !snowman(x, z), salt: 453 });
  for (const [name, s] of Object.entries({ main, west, east })) console.log(`  the ${name} street: ${s.paved.size} stones, ${s.kerbs} kerbs, ${s.heaped} banks of snow, ${s.lit} lights`);
}

// ---- The ring round the pavilion, where one comes down its stairs ----
// It was swept pale diorite, as white as the snow beside it, and nobody saw it was a way; then pale stones with a dark middle
// line, which read as a mix of greys. Now it is a ring of dark slate tiles, smoother along its middle, cracked and cobbled at
// its sides, in long patches that run round with it; the streets laid after it cross it at the stairs.
function ring(map) {
  const points = [];
  for (let i = 0; i <= 48; i += 1) points.push([1 + 12.5 * Math.cos((i / 48) * Math.PI * 2), 4 + 12.5 * Math.sin((i / 48) * Math.PI * 2)]);
  const tiles = (cells) => { const stone = worn(cells, [["polished_deepslate", 18], ["deepslate_tiles", 52], ["cracked_deepslate_tiles", 18], ["cobbled_deepslate", 12]], { salt: 481, r: 2.9, long: 4.2 }); return (x, z) => stone.get(`${x},${z}`); };
  // From the beds at the foot of the pavilion (88-spawn.mjs) outwards, six blocks wide where nothing stands in it: everybody
  // comes down the stairs onto it. Snow lies only along its outer edge.
  const { paved, heaped } = street(map, points, { r: 2.9, plan: tiles, banked: (x, z) => Math.hypot(x - 1, z - 4) > 13, salt: 483 });
  console.log(`  the ring round the pavilion: ${paved.size} stones, ${heaped} banks of snow`);
}

// Between the main street and the round about the tree: open, paved as the round.
const SQUARE = (x, z) => x >= 4 && x <= 6 && z >= -29 && z <= -23;
// All along the winter square the street has no kerb, no lantern and no bank of snow on that side: one open place, from the
// stalls to the ice, instead of a street behind a wall of black kerb blocks.
const OPEN = (x, z) => x >= 4 && z >= -32 && z <= -13;

// ---- The winter square: a paved round about the New Year tree ----
// Rings and the eight points of a compass in stone round the trunk, a dark ring as its border; benches at the edge look at it.
function tree(map) {
  const [cx, , cz] = [12, 50, -27], paved = new Set();
  // The field between the rings: plain andesite in patches that run round the tree, paler near the trunk where people stand to
  // look up at it, cobbles and moss towards the outer ring; the eight points of the compass in pale cut stone. Cobbles, andesite,
  // tuff and moss mixed block by block were mush, and the tuff showed yellow in the light of the tree.
  const polar = [];
  for (let x = cx - 7; x <= cx + 7; x += 1) for (let z = cz - 7; z <= cz + 7; z += 1) { const d = Math.hypot(x - cx, z - cz); if (d >= 2.6 && d <= 4.6) polar.push([x, z, d, Math.atan2(z - cz, x - cx) * d, d - 2.6]); }
  const field = worn(polar, [["polished_andesite", 15], ["andesite", 55], ["cobblestone", 18], ["mossy_cobblestone", 12]], { salt: 472, r: 2, long: 2.6, wide: 1.2, edge: 0.6 });
  // Its ground includes the earth of the path to the range, laid before it: ground() does not know path blocks, and the path's
  // trodden middle broke through both rings. The dark ring is the threshold where the path leaves the square.
  const EARTH = /^(grass_block|snow_block|dirt|coarse_dirt|dirt_path|packed_mud|podzol|rooted_dirt|gravel|stone|andesite|cobblestone|mossy_cobblestone|polished_andesite)$/;
  const loose = (n) => !n || SOFT.test(n) || /^ny_(tobi|stones|petals)|leaf_litter/.test(n);
  const floor = (x, z) => [49, 48, 50].find((k) => EARTH.test(map.name(x, k, z) ?? "") && loose(map.name(x, k + 1, z)) && loose(map.name(x, k + 2, z))) ?? null;
  for (let x = cx - 7; x <= cx + 7; x += 1) for (let z = cz - 7; z <= cz + 7; z += 1) {
    const d = Math.hypot(x - cx, z - cz);
    if (d > 6.2 || (x >= 14 && z >= -22)) continue; // the yard of the mine gate is not ours
    const h = floor(x, z);
    if (h === null) continue;
    if (/^ny_(tobi|stones|petals)|leaf_litter/.test(map.name(x, h + 1, z) ?? "")) map.set(x, h + 1, z, null);
    const angle = Math.atan2(z - cz, x - cx), point = Math.abs(Math.sin(angle * 4)) * d < 0.75 + (Math.abs(Math.sin(angle * 2)) * d < 0.75 ? 0.4 : 0);
    const state = d > 5.4 ? "polished_deepslate" : d > 4.6 ? "stone_bricks" : d < 2.6 ? "polished_deepslate" : point ? "smooth_stone" : field.get(`${x},${z}`) ?? "andesite";
    pave(map, x, h, z, state); paved.add(`${x},${z}`);
  }
  // The stones run on to the main street, so that the square opens into it.
  for (let x = 4; x <= 6; x += 1) for (let z = -29; z <= -23; z += 1) {
    if (paved.has(`${x},${z}`) || !SQUARE(x, z)) continue;
    const h = [49, 48, 50].find((k) => /^(grass_block|snow_block|dirt|coarse_dirt|dirt_path|packed_mud|gravel|andesite|cobblestone|polished_andesite)$/.test(map.name(x, k, z) ?? "") && [1, 2].every((u) => !map.name(x, k + u, z) || SOFT.test(map.name(x, k + u, z))));
    if (h === undefined) continue;
    pave(map, x, h, z, chance(x, 7, z, 473) < 0.75 ? "andesite" : "cobblestone"); paved.add(`${x},${z}`);
  }
  // A bench at its south-west edge, looking at the tree, out of the way from the street to the ice.
  if ([7, 8].some((x) => map.name(x, 50, -22) || map.name(x, 51, -22))) throw new Error("no room for the bench by the round of the tree");
  bench(map, [7, 50, -22], [8, -22], "south");
  console.log(`  the round about the tree: ${paved.size} stones`);
}
