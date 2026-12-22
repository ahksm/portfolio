// The plot of the AI builder (src/features/builder.js): a square of stone over the void off the north-east rim, level with
// it, on a body of rock that narrows downwards; a strip of ground that joins it to the rim, the lectern where one asks for
// a build and the frame of the gallery board. The blocks of the builds come and go in the page only (game.changeBlocks);
// every state they may use is asked for here, so that the world knows it.
import { blend, chance } from "../map-lib.mjs";
import { BUILDS } from "../../src/places.js";
import { existsSync, readFileSync } from "node:fs";
import { creature } from "../creatures.mjs";
import { states } from "../../src/builder.js";
import { BLOCKS, FURNITURE_NAMES, HEADS, STEMS, WALLED } from "../../src/creative.js";

const ROCK = blend({ stone: 5, andesite: 2, tuff: 2, cobblestone: 1 }, 93);

export default function builds(map) {
  const [x0, y, z0] = BUILDS.corner, [w, , d] = BUILDS.size, x1 = x0 + w - 1, z1 = z0 + d - 1;
  // The apron between the rim and the south-west corner of the plot.
  const apron = { x0: 24, x1: 36, z0: z1, z1: -36 };
  const land = new Map(); // "x,z" -> steps to the edge
  const add = (x, z) => land.set(`${x},${z}`, 0);
  for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) add(x, z);
  for (let x = apron.x0; x <= apron.x1; x += 1) for (let z = apron.z0; z <= apron.z1; z += 1) if (!map.name(x, y, z) || !map.name(x, y - 1, z)) add(x, z); // the way to the plot (89-ways.mjs) lies there already and needs rock under it
  const { at: [bx, by, bz], width, height } = BUILDS.board, wx = Math.round(bx + 0.51), za = Math.round(bz - width / 2 + 0.5), zb = za + width - 1, ya = Math.round(by - height / 2 + 0.5);
  if (za - 1 <= z1) throw new Error("the board stands on the plot"); // its posts could not be built over, nor cleared
  for (const z of [za - 1, zb + 1]) if (!map.name(wx, y, z)) add(wx, z);
  // How far every column is from the open air: deeper rock in the middle.
  let ring = [...land.keys()].filter((k) => { const [x, z] = k.split(",").map(Number); return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !land.has(`${x + a},${z + b}`) && !map.name(x + a, y, z + b)); });
  for (let step = 1; ring.length && step < 20; step += 1) {
    const next = [];
    for (const k of ring) { if (land.get(k)) continue; land.set(k, step); const [x, z] = k.split(",").map(Number); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (land.get(`${x + a},${z + b}`) === 0) next.push(`${x + a},${z + b}`); }
    ring = next;
  }
  for (const [k, steps] of land) {
    const [x, z] = k.split(",").map(Number);
    const deep = Math.min(19, 2 + (steps || 1) * 1.6 + chance(x >> 1, 7, z >> 1, 94) * 3 + chance(x, 8, z, 95) * 1.2);
    for (let yy = y - 1; yy > y - deep; yy -= 1) if (!map.name(x, yy, z)) map.set(x, yy, z, ROCK(x, yy, z));
  }
  // Ledges of grass and rock along the sides, so that the edge is not one flat wall.
  for (const [k, steps] of land) {
    if (steps !== 1) continue;
    const [x, z] = k.split(",").map(Number);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + a, nz = z + b;
      if (land.has(`${nx},${nz}`) || map.name(nx, y, nz) || chance(nx, 3, nz, 96) < 0.55) continue;
      const top = y - 2 - Math.floor(chance(nx, 4, nz, 97) * 4);
      for (let yy = top; yy > top - 3 - chance(nx, 5, nz, 98) * 3; yy -= 1) if (!map.name(nx, yy, nz)) map.set(nx, yy, nz, yy === top ? "grass_block" : ROCK(nx, yy, nz));
    }
  }

  // The floor: a paved square with a border, so that it reads as a place to build on.
  const paving = blend({ smooth_stone: 6, polished_andesite: 1 }, 99);
  for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) {
    const edge = x === x0 || x === x1 || z === z0 || z === z1, grid = (x - x0) % 7 === 0 || (z - z0) % 7 === 0;
    map.set(x, y, z, (x === x0 || x === x1) && (z === z0 || z === z1) ? "chiseled_stone_bricks" : edge ? "stone_bricks" : grid ? "polished_andesite" : paving(x, y, z));
    map.sweep(x, z); // the snow of the season would be a layer in the way of every block put by hand
    for (let yy = y + 1; yy <= y + BUILDS.size[1]; yy += 1) if (map.name(x, yy, z)) map.set(x, yy, z, null);
  }
  for (let x = apron.x0; x <= apron.x1; x += 1) for (let z = apron.z0; z <= apron.z1; z += 1) if (!map.name(x, y, z) || /grass_block|stone|andesite|tuff|dirt/.test(map.name(x, y, z))) {
    if (x >= x0 && z === z1) continue; // the plot's own border
    if (!map.name(x, y, z)) map.set(x, y, z, chance(x, y, z, 100) < 0.7 ? "grass_block" : "coarse_dirt");
  }
  for (let x = apron.x0; x <= apron.x1; x += 1) for (let z = apron.z0; z <= apron.z1; z += 1) for (let yy = y + 1; yy <= y + 3; yy += 1) if (/leaves|short_grass|fern/.test(map.name(x, yy, z) ?? "") && !(x >= 26 && x <= 30 && z >= -36)) map.set(x, yy, z, null);

  // The lectern on a step of stone, a lantern on a post beside it.
  const [lx, ly, lz] = BUILDS.lectern;
  map.set(lx, ly - 1, lz, "polished_andesite");
  map.set(lx, ly, lz, "lectern[facing=north,has_book=true]");
  map.set(lx - 1, ly, lz, "stone_brick_wall"); map.set(lx - 1, ly + 1, lz, "dark_oak_fence"); map.set(lx - 1, ly + 2, lz, "lantern");
  // The frame of the board: dark wood with posts at its ends.
  for (let z = za; z <= zb; z += 1) for (let yy = ya; yy < ya + height; yy += 1) map.set(wx, yy, z, "dark_oak_planks");
  for (const z of [za - 1, zb + 1]) { for (let yy = ya - 1; yy <= ya + height; yy += 1) map.set(wx, yy, z, "dark_oak_log"); map.set(wx, ya + height + 1, z, "lantern"); }
  for (let z = za; z <= zb; z += 1) { map.set(wx, ya + height, z, "dark_oak_slab[type=bottom]"); map.set(wx, ya - 1, z, "stone_bricks"); }

  // Every block a build may use, and every block of the catalogue in the ways a hand puts it.
  const all = states();
  map.need(...all);
  const hand = [...BLOCKS.map(({ name }) => name), ...Object.values(WALLED), ...Object.values(HEADS), ...Object.values(STEMS)].flatMap(ways);
  map.later(...hand);
  console.log(`  the builder's plot, ${all.length} states for its builds, ${hand.length} for building by hand`);
}

// The states of a block a hand may put (src/features/creative.js): turned four ways (signs, banners and heads sixteen), top or
// bottom, along any axis, the two halves of a door, open and shut with its hinge on either side, the corners of stairs, on a
// floor, a wall or a ceiling (buttons, levers, bells), rails with their curves and slopes; fences, panes, walls and dust joined
// to any of their four sides; vines, lichen and chorus plants on any of their sides together; one to four candles, petals or
// eggs. The rest as it looks best standing by itself (BEST): grown, lit, full of books. What stands in a build that was saved
// has to stay in this list.
const TURNED = ["north", "east", "south", "west"];
const together = (sides) => [...Array(1 << sides.length).keys()].slice(1).map((bits) => sides.filter((_, i) => (bits >> i) & 1)).sort((a, b) => a.length - b.length).map((some) => some.map((side) => `${side}=true`).join());
const SIDES = [...Array(16).keys()].map((bits) => TURNED.map((side, i) => [side, (bits >> i) & 1]));
const BETWEEN = [...Array(16).keys()].filter((n) => n % 4).map((n) => `rotation=${n}`); // of the sixteen, those with no facing
const GROWN = { wheat: 7, carrots: 7, potatoes: 7, melon_stem: 7, pumpkin_stem: 7, beetroots: 3, nether_wart: 3, sweet_berry_bush: 3, cocoa: 2, torchflower_crop: 1 };
const BEST = (name) => ({
  ...(GROWN[name] ? { age: GROWN[name] } : {}), ...(/candle(_cake)?$|^redstone_lamp$|copper_bulb$/.test(name) ? { lit: true } : {}),
  ...({
    leaf_litter: { segment_amount: 4 }, pink_petals: { flower_amount: 4 }, wildflowers: { flower_amount: 4 }, big_dripleaf: { tilt: "none" }, respawn_anchor: { charges: 4 }, water_cauldron: { level: 3 }, powder_snow_cauldron: { level: 3 },
    pale_moss_carpet: { bottom: true }, turtle_egg: { eggs: 3 }, chiseled_bookshelf: Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => [`slot_${i}_occupied`, true])), redstone_wire: Object.fromEntries(TURNED.map((side) => [side, "side"])), end_portal_frame: { eye: true },
    cave_vines: { berries: true }, cave_vines_plant: { berries: true }
  })[name]
});
const UP_TO_FOUR = ["flower_amount", "segment_amount", "eggs"]; // put on themselves as well, but it is several that look best
const MORE = { candles: ["2", "3", "4"], pickles: ["2", "3", "4"], layers: ["2", "3", "4", "5", "6", "7", "8"], leaves: ["small", "large"], tip: ["true"] }; // put on itself, as in the game
const SHORT = /^(purple_shulker_box|ender_chest|trapped_chest|pointed_dripstone|(glow_)?item_frame|crafter|jigsaw|chorus_plant)$/; // so they are called in builds saved before they could be turned
function ways(name) {
  const turned = TURNED.map((facing) => `facing=${facing}`), all = (list) => [...(SHORT.test(name) ? [name] : []), ...list.map((props) => (props.length ? `${name}[${props}]` : name))];
  if (!FURNITURE_NAMES.has(name) || creature(name, { type: "single" })) {
    if (/_wall_(sign|hanging_sign|banner|head|skull)$/.test(name)) return all(turned);
    if (/_hanging_sign$/.test(name)) return all([...turned, ...Array.from({ length: 16 }, (_, n) => `attached=true,rotation=${n}`)]); // attached: both chains meet under something narrow
    if (/_(sign|banner|head|skull)$/.test(name) && creature(name)) return all([...turned, ...BETWEEN]);
    if (/chest$/.test(name) && creature(name, { type: "single" })) return all([...(name === "chest" ? turned.map((one) => `${one},type=single`) : turned), ...(name === "ender_chest" ? [] : turned.flatMap((one) => [`${one},type=left`, `${one},type=right`]))]);
    if (/shulker_box$/.test(name)) return all([...turned, ...["down", ...TURNED].map((side) => `lid=${side}`)]);
    if (/golem_statue$/.test(name)) return all([...turned, ...["sitting", "running", "star"].flatMap((pose) => turned.map((one) => `${one},pose=${pose}`))]);
  }
  if (FURNITURE_NAMES.has(name) || !existsSync(`assets/minecraft/blockstates/${name}.json`)) return all(turned);
  if (/^(glow_)?item_frame$/.test(name)) return all([...TURNED, "up", "down"].map((facing) => `facing=${facing}`));
  if (/^(vine|glow_lichen|sculk_vein|resin_clump|chorus_plant)$/.test(name)) return all(together([...TURNED, "up", ...(name === "vine" ? [] : ["down"])]));
  if (name === "fire") return [name, ...all([...TURNED, "up"].map((side) => `${side}=true`))]; // on a floor, a wall or a ceiling
  const { variants, multipart } = JSON.parse(readFileSync(`assets/minecraft/blockstates/${name}.json`, "utf8"));
  const values = {};
  const note = (key, value) => { for (const one of String(value).split("|")) (values[key] ??= new Set()).add(one); };
  if (variants) for (const key of Object.keys(variants)) for (const pair of key.split(",").filter(Boolean)) note(...pair.split("="));
  else for (const part of multipart) for (const when of [part.when?.OR ?? part.when?.AND ?? part.when ?? {}].flat()) for (const [key, value] of Object.entries(when)) note(key, value);
  if (/(fence|_pane|_bars|_wall|^tripwire)$/.test(name) && values.north) {
    const on = values.north.has("low") ? "low" : "true", off = values.north.has("none") ? "none" : "false";
    const joined = (yes) => SIDES.map((sides) => sides.map(([side, one]) => `${side}=${one ? yes : off}`));
    if (!values.up) return all(joined(on).map((sides) => sides.join(",")));
    // A wall: its sides reach the top under another block, and a straight run of it has no post.
    return all(["low", "tall"].flatMap((yes) => [...joined(yes).map((sides) => [...sides, "up=true"].join(",")), ...[5, 10].map((bits) => [...joined(yes)[bits], "up=false"].join(","))]));
  }
  if (name === "redstone_wire") return all(SIDES.map((sides) => sides.map(([side, one]) => `${side}=${one ? "side" : "none"}`).join(",")));
  if (values.orientation) return all([...values.orientation].map((way) => `orientation=${way}`)); // a crafter, a jigsaw: up and down as well
  const opens = /_door$|_trapdoor$|_fence_gate$/.test(name), best = BEST(name);
  const KEPT = {
    facing: null, half: null, axis: null, hanging: null, face: null, type: ["bottom", "top", "double"], shape: /_stairs$|rail$/.test(name) ? null : ["north_south", "east_west"], open: opens ? null : [], hinge: opens ? null : [], powered: name === "lever" ? null : [],
    vertical_direction: null, thickness: ["tip", "tip_merge", "frustum", "middle", "base"], attachment: ["ceiling", "single_wall"], ...MORE
  };
  let list = [Object.entries(best).map(([key, value]) => `${key}=${value}`)];
  for (const [key, keep] of Object.entries(KEPT)) {
    if (!values[key] || best[key] !== undefined) continue;
    const pick = [...values[key]].filter((value) => !keep || keep.includes(value));
    // Without the property it is what it always was here: one candle, a bell on the floor.
    if (MORE[key] || key === "attachment") list = [...list, ...list.flatMap((props) => pick.map((value) => [...props, `${key}=${value}`]))];
    else if (pick.length > 1) list = list.flatMap((props) => pick.map((value) => [...props, `${key}=${value}`]));
  }
  for (const key of UP_TO_FOUR) if (best[key]) list = [...list, ...[1, 2, 3, 4].filter((n) => n !== best[key]).flatMap((n) => list.map((props) => props.map((one) => (one.startsWith(`${key}=`) ? `${key}=${n}` : one))))];
  return all(list);
}
