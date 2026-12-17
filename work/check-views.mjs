// What stands between the places where one arrives and what one must see from there: the boards of the houses and the clock.
// Usage: node work/check-views.mjs [assets/imported/world.json]
// For every view the share of it that is open, and what is in the way: "+" is ours, "=" is the original island.
import { readFileSync } from "node:fs";
import { COUNTDOWN, HOUSES, SPAWN, WARPS } from "../src/places.js";

const load = (file) => {
  const { center: [cx, cy, cz], palette, blocks, festive = [], dynamic = [] } = JSON.parse(readFileSync(file, "utf8")), cells = new Map();
  for (const [x, y, z, p] of [...blocks, ...festive]) cells.set(`${x - cx},${y - cy},${z - cz}`, p < 0 ? null : palette[p].name);
  for (const { at, states, initial } of dynamic) cells.set(at.join(), states[initial] < 0 ? null : palette[states[initial]].name);
  return cells;
};
const now = load(process.argv[2] ?? "assets/imported/world.json"), base = load("assets/imported/world.base.json");
const CLEAR = /_carpet$|^light$|^icicle|^string|banner|^bulb|_pane$|glass$|^short_grass$|rail$|torch$|^ny_board|^kanban|_sign$|^wreath/, EYE = 1.62;
// Half the width and the height of what does not fill its place.
const SLIM = [[/^flower_pot$|^potted/, 0.19, 0.38], [/_fence$/, 0.13, 1], [/^ny_lit_lamp$|lantern$/, 0.3, 0.8], [/^roof_post/, 0.19, 1], [/_wall$/, 0.25, 1]];
const SIDE = { 0: [1, 0], 180: [1, 0], 90: [0, 1], 270: [0, 1], 315: [Math.SQRT1_2, -Math.SQRT1_2], 45: [Math.SQRT1_2, Math.SQRT1_2] };

const signs = Object.fromEntries(HOUSES.map((h) => [h.project, h.sign]));
const clock = { at: COUNTDOWN.at, width: COUNTDOWN.width, height: COUNTDOWN.height, yaw: 0 };
const VIEWS = [
  ...["sorevis", "ayalito"].map((name) => ["spawn", SPAWN.feet, name, signs[name]]), ["spawn", SPAWN.feet, "clock", clock],
  ...WARPS.filter((w) => ["owner", "projects"].includes(w.id)).flatMap((w) => (w.id === "owner" ? [[w.id, w.feet, "anilay", signs.anilay], [w.id, w.feet, "smari", signs.smari]] : [[w.id, w.feet, "sorevis", signs.sorevis]])),
  ...HOUSES.map((h) => [`door of ${h.project}`, h.door.feet, h.project, h.sign]),
  ...["sorevis", "ayalito", "ironlab", "kartext"].map((name) => [`door of ${name}`, HOUSES.find((h) => h.project === name).door.feet, "clock", clock])
];
for (const [from, [x, y, z], what, { at, width, height, yaw }] of VIEWS) {
  const eye = [x, y + EYE, z], [dx, dz] = SIDE[yaw] ?? [1, 0], inWay = new Map();
  let open = 0, all = 0;
  for (let i = 0; i <= 12; i += 1) for (let j = 0; j <= 6; j += 1) {
    const u = (i / 12 - 0.5) * width * 0.96, v = (j / 6 - 0.5) * height * 0.9, to = [at[0] + dx * u, at[1] + v, at[2] + dz * u];
    const d = Math.hypot(...to.map((t, k) => t - eye[k])), n = Math.ceil(d * 10);
    let hit = null;
    for (let k = 1; k < n - 4 && !hit; k += 1) {
      const point = eye.map((e, a) => e + ((to[a] - e) * k) / n), cell = point.map(Math.round), p = cell.join(), name = now.get(p), slim = name && SLIM.find(([names]) => names.test(name));
      if (slim && (Math.abs(point[0] - cell[0]) > slim[1] || Math.abs(point[2] - cell[2]) > slim[1] || point[1] - cell[1] + 0.5 > slim[2])) continue;
      if (name && !CLEAR.test(name)) hit = `${base.get(p) === name ? "=" : "+"}${name} ${p}`;
    }
    all += 1;
    if (hit) inWay.set(hit, (inWay.get(hit) ?? 0) + 1); else open += 1;
  }
  console.log(`${from.padEnd(16)} -> ${what.padEnd(8)} ${String(Math.round((open / all) * 100)).padStart(3)} %  ${[...inWay].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, c]) => `${k} (${c})`).join(", ")}`);
}
