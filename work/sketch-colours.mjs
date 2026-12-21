// Writes src/sketch-colours.js: the average colour of every block for building by hand that no rule of src/sketch.js names,
// from the pictures of the game, for the owner's small pictures of builds. Run it after new names in src/creative.js:
//   node work/build-map.mjs && node work/sketch-colours.mjs
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { ALLOWED } from "../src/creative.js";
import { rule } from "../src/sketch.js";

const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const hand = read("assets/imported/hand.json"), models = { ...read("assets/imported/models.json"), ...hand.own };
const strip = (name) => name.replace(/^minecraft:/, "");
const OWN = { trapped_chest: "#8a6432", purple_shulker_box: "#8a5d8f", vine: "#4b7a2b", tall_grass: "#6a9a3c", bush: "#6a9a3c", potted_fern: "#5a8a3c", melon_stem: "#7aa030", pumpkin_stem: "#7aa030", redstone_wire: null };
const averages = new Map();
async function average(path) {
  if (!averages.has(path)) {
    const file = `assets/minecraft/textures/${path}.png`;
    if (!existsSync(file)) { averages.set(path, null); return null; }
    const { data } = await sharp(file).toColourspace("srgb").ensureAlpha().raw({ depth: "uchar" }).toBuffer({ resolveWithObject: true });
    const sum = [0, 0, 0]; let n = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 128) { for (let k = 0; k < 3; k += 1) sum[k] += data[i + k]; n += 1; }
    averages.set(path, n ? { rgb: sum.map((v) => v / n), cover: n / (data.length / 4) } : null);
  }
  return averages.get(path);
}
const out = {};
for (const name of [...ALLOWED].sort()) {
  if (rule(name) !== undefined) continue;
  if (OWN[name] !== undefined) { out[name] = OWN[name]; continue; }
  const state = Object.keys(hand.states).find((one) => one.replace(/\[.*$/, "") === name), parts = hand.states[state] ?? [];
  const sum = [0, 0, 0]; let weight = 0, volume = 0;
  for (let i = 0; i < parts.length; i += 3) {
    const chain = [];
    for (let k = strip(hand.models[parts[i]]); k && models[k] && chain.length < 12; k = models[k].parent ? strip(models[k].parent) : null) chain.push(models[k]);
    const textures = Object.assign({}, ...chain.slice().reverse().map((m) => m.textures ?? {}));
    const find = (ref, n = 0) => { const path = typeof ref === "object" && ref ? ref.sprite : ref; return typeof path === "string" && path.startsWith("#") && n < 12 ? find(textures[path.slice(1)], n + 1) : path; };
    for (const { from, to, faces } of chain.find((m) => m.elements)?.elements ?? []) {
      const [w, h, d] = [0, 1, 2].map((k) => Math.abs(to[k] - from[k]));
      volume += w * h * d;
      for (const [side, face] of Object.entries(faces ?? {})) {
        const path = find(face.texture), colour = typeof path === "string" && !path.startsWith("#") ? await average(strip(path)) : null;
        if (!colour) continue;
        const area = (/up|down/.test(side) ? w * d : /north|south/.test(side) ? w * h : d * h) * colour.cover;
        colour.rgb.forEach((v, k) => { sum[k] += v * area; });
        weight += area;
      }
    }
  }
  // Too thin to read in a picture this small (a flower, a cup, a lever): not drawn at all.
  out[name] = !weight || volume < 330 ? null : `#${sum.map((v) => Math.round(v / weight).toString(16).padStart(2, "0")).join("")}`;
}
const lines = Object.entries(out).map(([name, colour]) => `${name}${colour ?? ""}`), rows = [];
for (let i = 0; i < lines.length; i += 6) rows.push(`  "${lines.slice(i, i + 6).join(" ")}${i + 6 < lines.length ? " " : ""}"`);
writeFileSync("src/sketch-colours.js", `// Made by work/sketch-colours.mjs: "name#rrggbb", or only the name of what is too small to draw.\nexport const AVERAGE = new Map((\n${rows.join(" +\n")}\n).split(" ").map((one) => { const [name, hex] = one.split("#"); return [name, hex ? \`#\${hex}\` : null]; }));\n`);
console.log(`${lines.length} colours, ${Object.values(out).filter((c) => !c).length} too small to draw`);
