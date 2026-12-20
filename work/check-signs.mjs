// Signs, boards and plaques that hang in the air: every one needs something solid to hang on in the built world.
//   node work/check-signs.mjs [--all]
// Blocks of the map (signs, shop boards, plaques, curtains, scrolls, the cloths of map.banner()): a sign on a post stands on a
// block, a board or a scroll on a wall has a block behind it, a curtain or a lantern board hangs from a block above (or from a
// wall). The boards that src/features/ draws (the names of the houses, the stations, the tables, the frames...): every part of
// their face has a block behind it, or they are written on a sign that is held itself. Ends with "0 floating".
import { readFileSync, readdirSync } from "node:fs";
import { CINEMA, COUNTDOWN, FORGE, GUIDES, HOUSES, MEMORIES, MINE, PAVILION, PICTURES, RECORDS, STANDS, TABLES, TOWER, BUILDS } from "../src/places.js";

const world = JSON.parse(readFileSync(new URL("../assets/imported/world.json", import.meta.url))), [cx, cy, cz] = world.center.map(Number);
const cells = new Map(world.blocks.map(([x, y, z, i]) => [`${x - cx},${y - cy},${z - cz}`, world.palette[i]]));
for (const [x, y, z, i] of world.festive) { const k = `${x - cx},${y - cy},${z - cz}`; if (i >= 0) cells.set(k, world.palette[i]); else cells.delete(k); }
for (const { at, states, initial } of world.dynamic) { const i = states[initial]; if (i >= 0) cells.set(at.join(), world.palette[i]); }
const all = process.argv.includes("--all");
const at = (x, y, z) => cells.get(`${x},${y},${z}`)?.name;

// What a sign cannot hang on: air, water, plants, snow, carpets, small lights, and other signs.
const SIGN = /sign|kanban|^board_poster|^wa_board|^ny_board|banner|^ema_|noren|^wa_post_/;
const LOOSE = /^(light|water|lava|bubble_column.*|snow|short_grass|tall_grass|fern|large_fern|.*carpet|.*torch|.*lantern|.*candle.*|chain|vine|.*_button|lever|.*rail|fire|soul_fire|cobweb|dandelion|poppy|.*tulip|azure_bluet|oxeye_daisy|cornflower|allium|blue_orchid|lily_of_the_valley|sweet_berry_bush|.*_sapling|dead_bush|.*mushroom|pink_petals|leaf_litter|glow_lichen|redstone_wire|tripwire|string.*|bulb.*|icicle.*|chochin.*)$/;
const holds = (name) => Boolean(name) && !LOOSE.test(name) && !(SIGN.test(name) && !/_carpet$/.test(name));
const FACING = { south: [0, 1], north: [0, -1], east: [1, 0], west: [-1, 0] };
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

// Which map files put a block of that name: the files that write it in quotes.
const FILES = readdirSync(new URL("map/", import.meta.url)).filter((f) => f.endsWith(".mjs")).map((f) => [f, readFileSync(new URL(`map/${f}`, import.meta.url), "utf8")]);
const placedBy = (name) => {
  const stem = name.replace(/_(\d+|left|right|mid|top|low)(?=_|$)/g, "").replace(/_+$/, "");
  const found = FILES.filter(([, text]) => text.includes(`"${name}`) || text.includes(`${stem}_`) || text.includes(`"${stem}`)).map(([f]) => f);
  return found.length ? found.join(", ") : "work/map/?";
};

const bad = [], seen = { blocks: 0, cloths: 0, boards: 0 };
const report = (what, where, why, by) => bad.push(`${what} at ${where.map((v) => +v.toFixed(2)).join(", ")}: ${why} (${by})`);

// ---- Blocks ----
// A board of several blocks or a row of curtains is one thing: it is held when one of its blocks is.
const own = (name) => {
  if (/^notice_sign|number/.test(name)) return (x, y, z) => holds(at(x, y - 1, z)); // a sign or a flag on its own post stands on a block
  if (/^guide_sign/.test(name)) return (x, y, z) => AROUND.some(([a, b]) => holds(at(x + a, y, z + b))) || holds(at(x, y - 1, z)) || holds(at(x, y + 1, z));
  return (x, y, z, facing) => holds(at(x, y + 1, z)) || (facing ? holds(at(x - facing[0], y, z - facing[1])) || holds(at(x, y - 1, z)) || (!/noren|banner/.test(name) && /roof|stairs|slab/.test(at(x - facing[0], y - 1, z - facing[1]) ?? "")) : AROUND.some(([a, b]) => holds(at(x + a, y, z + b)))) // a board may stand on the ridge of a roof
    || (/noren|banner/.test(name) && [-1, 1].some((d) => (facing ? holds(at(x + d * facing[1], y, z + d * facing[0])) : false))); // a rod from post to post
};
const signs = new Map([...cells].filter(([, { name }]) => SIGN.test(name) && !/_carpet$/.test(name)));
const done = new Set();
for (const [start] of signs) {
  if (done.has(start)) continue;
  const group = [], queue = [start];
  done.add(start);
  while (queue.length) {
    const k = queue.pop(), [x, y, z] = k.split(",").map(Number);
    group.push([x, y, z, signs.get(k)]);
    for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [1, 0, -1], [-1, 0, 1], [1, 0, 1], [-1, 0, -1]]) {
      const n = `${x + a},${y + b},${z + c}`;
      if (signs.has(n) && !done.has(n)) { done.add(n); queue.push(n); }
    }
  }
  seen.blocks += group.length;
  const held = group.some(([x, y, z, { name, props }]) => own(name)(x, y, z, FACING[props?.facing]));
  const [x, y, z, { name, props }] = group[0];
  if (!held) report(group.length > 1 ? `${group.length} blocks of ${name} and others` : name, [x, y, z], props?.facing ? `facing ${props.facing}, nothing behind, above or under it` : "nothing it hangs on or stands on", placedBy(name));
  else if (all) console.log(`  ok ${name} at ${x}, ${y}, ${z} (${group.length})`);
}
// The cloths of map.banner(): on a wall, across a corner or on a pole beside them, a little behind the middle of their place.
for (const { at: [x, y, z], turn, off = 0, size = 1 } of world.banners) {
  seen.cloths += 1;
  const r = (turn * Math.PI) / 180, back = [Math.sin(r), -Math.cos(r)], side = [-back[1], back[0]]; // turn as a yaw: 0 looks south, its wall is to the north
  const cell = (dx, dz) => holds(at(Math.round(x + dx), Math.round(y), Math.round(z + dz)));
  const wall = [0.5 + off, 0.75 + off, 1].some((d) => cell(back[0] * d, back[1] * d)) || (Math.abs(back[0]) > 0.3 && Math.abs(back[1]) > 0.3 && cell(Math.sign(back[0]), 0) && cell(0, Math.sign(back[1])));
  const pole = [-1, 1].some((d) => cell(side[0] * d * (size / 2 + 0.2), side[1] * d * (size / 2 + 0.2)));
  if (!wall && !pole && !cell(0, 0) && !holds(at(Math.round(x), Math.round(y) + 1, Math.round(z)))) report("a banner", [x, y, z], "nothing behind, above or beside it", "map.banner() in work/map/");
}

// ---- Boards drawn by the features: at is the middle of the face, yaw where it faces ----
const BOARDS = [
  ...HOUSES.map(({ project, sign }) => [`the name of ${project}`, sign, "HOUSES in src/places.js"]),
  ...MINE.stations.map((s) => [`station ${s.job ?? s.project}`, s.sign, "MINE.stations in src/places.js"]),
  ["the clock to the plaza", COUNTDOWN, "COUNTDOWN in src/places.js"], ["the clock to the square", { ...COUNTDOWN, at: COUNTDOWN.back, yaw: COUNTDOWN.yaw + 180 }, "COUNTDOWN in src/places.js"],
  ["the name of the forge", FORGE.sign, "FORGE in src/places.js"], ["the years of the forge", FORGE.stack, "FORGE in src/places.js"],
  ...Object.entries(TABLES).map(([id, t]) => [`the table of ${id}`, t, "TABLES in src/places.js"]),
  ...["name", "tracks", "sign"].map((id) => [`the music room's ${id}`, RECORDS[id], "RECORDS in src/places.js"]),
  ["the cinema's screen", CINEMA.screen, "CINEMA in src/places.js"], ["the cinema's name", CINEMA.sign, "CINEMA in src/places.js"], ["the cinema's tickets", CINEMA.tickets, "CINEMA in src/places.js"],
  ...CINEMA.posters.map((p, i) => [`poster ${i + 1}`, { ...p, width: 0.86, height: 1.2 }, "CINEMA.posters in src/places.js"]),
  ["the pavilion's name", PAVILION.board, "PAVILION in src/places.js"], ["the pavilion's count", PAVILION.count, "PAVILION in src/places.js"],
  ["the gallery of builds", BUILDS.board, "BUILDS in src/places.js"],
  ...[...PICTURES.newest, ...PICTURES.best].map((f, i) => [`picture frame ${i + 1}`, { ...f, height: f.width }, "PICTURES in src/places.js"]),
  ["the word over the contacts", { at: [4, TOWER.wall.y + 2.15, TOWER.wall.z + 0.38], width: 3, height: 0.42, yaw: 180 }, "src/features/study.js"],
  ...TOWER.wall.boards.map(({ id, x }) => [`the contact board ${id}`, { at: [x + 0.5, TOWER.wall.y - 0.12, TOWER.wall.z + 0.39], width: 1.72, height: 0.54, yaw: 180 }, "src/features/study.js"]),
  ["the outhouse's sign", { at: [MEMORIES.booth.door[0] - 0.5, MEMORIES.booth.door[1] + 2, MEMORIES.booth.door[2]], width: 0.94, height: 0.5, yaw: 90 }, "src/features/memories.js"],
  ...["cake", "tnt"].map((id) => { const [x, y, z, side] = MEMORIES[id].sign; return [`the sign of the ${id}`, { at: [x, y + 0.33, z], width: 1, height: 0.5, yaw: { south: 0, west: 90, north: 180, east: 270 }[side] }, "src/features/memories.js"]; }),
  ...STANDS.filter(({ at: [x, y, z] }) => /^stand_/.test(at(x, y + 1, z) ?? "")).map(({ project, at: [x, y, z], face: [fx, fz] }) => [`the label of the case of ${project}`, { at: [x + fx * 1.52, y, z + fz * 1.52], width: 2.7, height: 0.86, yaw: fz > 0 ? 0 : fx < 0 ? 90 : fz < 0 ? 180 : 270 }, "src/features/stands.js"])
];
for (const [what, { at: [x, y, z], width, height, yaw }, by] of BOARDS) {
  seen.boards += 1;
  const r = (yaw * Math.PI) / 180, out = [-Math.sin(r), Math.cos(r)], right = [out[1], -out[0]];
  // Written on a sign block, a board is as good as the sign; a frame across a corner may stand a little off its wall.
  const own = at(Math.round(x), Math.round(y), Math.round(z));
  if (own && SIGN.test(own)) continue;
  const missing = [];
  for (let u = -width / 2 + 0.25; u <= width / 2 - 0.25 + 1e-6; u += 0.5) for (let v = -height / 2 + 0.2; v <= height / 2 - 0.2 + 1e-6; v += 0.5) {
    const p = [x + right[0] * u, y + v, z + right[1] * u];
    const cell = (dx, dz) => holds(at(Math.round(p[0] + dx), Math.round(p[1]), Math.round(p[2] + dz)));
    const found = [0.51, 0.75, 1.01].some((d) => cell(-out[0] * d, -out[1] * d)) || (Math.abs(out[0]) > 0.3 && Math.abs(out[1]) > 0.3 && (cell(-Math.sign(out[0]) * 0.75, 0) || cell(0, -Math.sign(out[1]) * 0.75))); // across a corner
    if (!found) missing.push(p.map((n) => +n.toFixed(1)).join(" "));
  }
  if (missing.length) report(what, [x, y, z], `nothing behind ${missing.length} of its parts (${missing.slice(0, 3).join("; ")}${missing.length > 3 ? "; ..." : ""})`, by);
  else if (all) console.log(`  ok ${what}`);
}
// A signpost stands on its post, whose foot is GUIDES.at.
for (const { at: [x, y, z] } of GUIDES) {
  seen.boards += 1;
  if (![0, 1, 2].every((h) => at(x, y + h, z))) report("a signpost", [x, y, z], "its post is not whole", "GUIDES in src/places.js, work/map/88-guides.mjs");
}

for (const line of bad) console.log(`  ${line}`);
console.log(`${seen.blocks} sign blocks, ${seen.cloths} banners, ${seen.boards} boards of the features: ${bad.length} floating`);
process.exitCode = bad.length ? 1 : 0;
