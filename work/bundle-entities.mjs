// Build step: everything src/entities.js and src/particles.js draw, in two small files.
//   textures/entity/atlas.png   the skins of the creatures and the particles, side by side
//   models/entities.json        where each one lies in the picture, the shapes and the animations
// Needs what work/fetch-minecraft-assets.py has put into assets/minecraft/.
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const ROOT = "assets/minecraft";
const JAR = `${ROOT}/textures`, PACK = `${ROOT}/entities/textures/entity`;
const WIDTH = 512;
const SPARE = 160; // empty rows at the bottom, for what the game paints itself (entities.js, paint)

const picture = async (file) => {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { w: info.width, h: info.height, data };
};
const at = (p, x, y) => (y * p.w + x) * 4;
// Lays pictures over each other as the game draws the clothes of a villager.
function over(base, ...layers) {
  const out = { ...base, data: Buffer.from(base.data) };
  for (const { data } of layers) for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 25) data.copy(out.data, i, i, i + 4);
  return out;
}
function erase(p, [x0, y0, w, h]) {
  const out = { ...p, data: Buffer.from(p.data) };
  for (let y = y0; y < y0 + h; y += 1) for (let x = x0; x < x0 + w; x += 1) out.data.fill(0, at(p, x, y), at(p, x, y) + 4);
  return out;
}
// Eyes shut: the fur above them, a little darker. The game has such skins for foxes only.
function shut(p, eyes, shade = 0.62) {
  const out = { ...p, data: Buffer.from(p.data) };
  for (const [x, y, from = y - 1] of eyes) for (let c = 0; c < 3; c += 1) out.data[at(p, x, y) + c] = Math.round(p.data[at(p, x, from) + c] * shade);
  return out;
}

const skins = {};
const CATS = { // name in the game: [skin in the jar, skin of the young one in the sample pack]
  tabby: ["tabby", "tabby"], black: ["black", "tuxedo"], red: ["red", "redtabby"], siamese: ["siamese", "siamese"],
  british_shorthair: ["british_shorthair", "britishshorthair"], calico: ["calico", "calico"], persian: ["persian", "persian"],
  ragdoll: ["ragdoll", "ragdoll"], white: ["white", "white"], jellie: ["jellie", "jellie"], all_black: ["all_black", "allblackcat"]
};
for (const [name, [adult, young]] of Object.entries(CATS)) {
  const cat = await picture(`${JAR}/entity/cat/${adult}.png`), kitten = await picture(`${PACK}/cat/${young}_baby.png`);
  skins[`cat/${name}`] = cat;
  skins[`cat/${name}_asleep`] = shut(cat, [[5, 6], [6, 6], [8, 6], [9, 6]]);
  skins[`cat/${name}_baby`] = kitten;
  skins[`cat/${name}_baby_asleep`] = shut(kitten, [[5, 5], [7, 5]]);
}
skins["cat/collar"] = await picture(`${JAR}/entity/cat/cat_collar.png`);

// Villagers: skin, clothes of the snowy lands, clothes of the profession. A hat of the profession replaces the other one.
const villager = await picture(`${JAR}/entity/villager/villager.png`), snowy = await picture(`${JAR}/entity/villager/type/snow.png`);
for (const job of ["none", "shepherd", "butcher", "librarian", "cartographer", "armorer", "farmer", "toolsmith", "fletcher", "cleric", "fisherman", "nitwit"]) {
  let layers = [snowy];
  if (job !== "none") {
    let meta = {};
    try { meta = JSON.parse(readFileSync(`${JAR}/entity/villager/profession/${job}.png.mcmeta`, "utf8")).villager; } catch { /* most have none */ }
    const ownHat = meta.hat === "full";
    layers = [ownHat ? erase(erase(snowy, [32, 0, 32, 18]), [30, 47, 34, 17]) : snowy, await picture(`${JAR}/entity/villager/profession/${job}.png`)];
  }
  skins[`villager/${job}`] = over(villager, ...layers);
}
skins["villager/none_asleep"] = shut(skins["villager/none"], [[9, 14, 12], [10, 14, 12], [13, 14, 12], [14, 14, 12]]);

for (const coat of ["wolf", "wolf_snowy", "wolf_ashen", "wolf_black"]) skins[`wolf/${coat}`] = await picture(`${JAR}/entity/wolf/${coat}.png`);
skins["wolf/collar"] = await picture(`${JAR}/entity/wolf/wolf_collar.png`);
skins["wolf/wolf_baby"] = await picture(`${PACK}/wolf/wolf_baby.png`);
for (const colour of ["blue", "green", "red_blue", "yellow_blue", "grey"]) skins[`parrot/${colour}`] = await picture(`${JAR}/entity/parrot/parrot_${colour}.png`);
skins["fox/red"] = await picture(`${PACK}/fox/fox.png`);
skins["fox/snow"] = await picture(`${PACK}/fox/arctic_fox.png`);
skins["fox/snow_baby"] = await picture(`${PACK}/fox/fox_snow_baby.png`);
skins["fox/snow_baby_asleep"] = await picture(`${PACK}/fox/fox_snow_sleep_baby.png`);
for (const coat of ["brown", "white", "black", "gold", "salt", "toast", "white_splotched"]) {
  for (const age of ["", "_baby"]) skins[`rabbit/${coat}${age}`] = await picture(`${PACK}/rabbit/rabbit_${coat}${age}.png`);
}
skins["polar_bear/polar_bear"] = await picture(`${JAR}/entity/bear/polarbear.png`);
skins["polar_bear/polar_bear_baby"] = await picture(`${PACK}/polar_bear/polar_bear_baby.png`);
skins["snow_golem/snow_golem"] = await picture(`${JAR}/entity/snow_golem.png`);
skins["allay/allay"] = await picture(`${JAR}/entity/allay/allay.png`);
skins["creeper/creeper"] = await picture(`${JAR}/entity/creeper/creeper.png`);

// Two layers in one picture, the second one below the first: wool over a sheep, a saddle on a pig.
const stack = (top, bottom) => {
  const out = { w: 64, h: 64, data: Buffer.alloc(64 * 64 * 4) };
  [top, bottom].forEach((p, i) => { for (let y = 0; y < 32; y += 1) p.data.copy(out.data, at(out, 0, y + i * 32), at(p, 0, y), at(p, 0, y) + 256); });
  return out;
};
skins.sheep = stack(await picture(`${JAR}/entity/sheep/sheep.png`), await picture(`${JAR}/entity/sheep/sheep_wool.png`));
skins.pig = stack(await picture(`${JAR}/entity/pig/temperate_pig.png`), await picture(`${JAR}/entity/equipment/pig_saddle/saddle.png`));
skins.chicken = await picture(`${JAR}/entity/chicken/temperate_chicken.png`);
skins.steve = await picture(`${ROOT}/programmer_art/textures/entity/player/wide/steve.png`); // the old one: src/features/herobrine.js paints his eyes
for (const coat of ["lucy", "cyan", "blue"]) skins[`axolotl/${coat}`] = await picture(`${PACK}/axolotl/axolotl_${coat}.png`);
skins["bat/bat"] = await picture(`${PACK}/bat_v2.png`);

const series = (name, n) => Array.from({ length: n }, (_, i) => `${name}_${i}`);
const PARTICLES = ["angry", "bubble", "copper_fire_flame", "critical_hit", "damage", "drip_fall", "drip_hang", "drip_land", "enchanted_hit", "firefly", "flame", "flash",
  "glint", "glow", "heart", "lava", "nautilus", "note", "soul_fire_flame",
  ...series("big_smoke", 12), ...series("bubble_pop", 5), ...series("cherry", 12), ...series("effect", 8), ...series("explosion", 16), ...series("generic", 8), ...series("glitter", 8),
  ...series("goldheart", 3), ...series("spark", 8), ...series("spell", 8), ...series("splash", 4), ...series("sweep", 8),
  ..."abcdefghijklmnopqrstuvwxyz".split("").map((letter) => `sga_${letter}`)];
for (const name of PARTICLES) skins[`particle/${name}`] = await picture(`${JAR}/particle/${name}.png`);

// ---- The picture: rows of things of about the same height ----
const places = {};
let x = 0, y = 0, row = 0;
for (const [name, p] of Object.entries(skins).sort(([, a], [, b]) => b.h - a.h || b.w - a.w)) {
  if (x + p.w > WIDTH) { x = 0; y += row; row = 0; }
  places[name] = [x, y, p.w, p.h];
  x += p.w;
  row = Math.max(row, p.h);
}
const used = y + row, HEIGHT = Math.ceil((used + SPARE) / 64) * 64;
const sheet = Buffer.alloc(WIDTH * HEIGHT * 4);
for (const [name, p] of Object.entries(skins)) {
  const [px, py] = places[name];
  for (let line = 0; line < p.h; line += 1) p.data.copy(sheet, ((py + line) * WIDTH + px) * 4, line * p.w * 4, (line + 1) * p.w * 4);
}
await sharp(sheet, { raw: { width: WIDTH, height: HEIGHT, channels: 4 } }).png({ compressionLevel: 9 }).toFile(`${JAR}/entity/atlas.png`);

// ---- Shapes ----
const MODELS = { // ours: [file, geometry]
  cat: ["cat", "geometry.cat"], kitten: ["baby_cat", "geometry.cat.baby"], fox: ["fox", "geometry.fox"], fox_baby: ["baby_fox", "geometry.fox.baby"],
  wolf: ["wolf", "geometry.wolf"], wolf_baby: ["baby_wolf"], rabbit: ["rabbit.v2", "geometry.rabbit.v2"], rabbit_baby: ["baby_rabbit", "geometry.rabbit.baby"],
  parrot: ["parrot", "geometry.parrot"], polar_bear: ["polar_bear", "geometry.polarbear"], polar_bear_baby: ["baby_polar_bear"],
  snow_golem: ["snow_golem", "geometry.snowgolem.v1.8"], allay: ["allay", "geometry.allay"], villager: ["villager_v2", "geometry.villager_v2"],
  player: ["humanoid.custom", "geometry.humanoid.custom"], creeper: ["creeper", "geometry.creeper.v1.8"],
  axolotl: ["axolotl", "geometry.axolotl"], bat: ["bat_v2", "geometry.bat_v2"], sheep: ["sheep", "geometry.sheep.sheared.v1.8"], pig: ["pig", "geometry.pig.v1.8"],
  chicken: ["chicken", "geometry.chicken.v1.12"]
};
const models = {};
for (const [ours, [file, wanted]] of Object.entries(MODELS)) {
  const json = JSON.parse(readFileSync(`${ROOT}/entities/models/entity/${file}.geo.json`, "utf8"));
  const all = json["minecraft:geometry"];
  const geometry = !all ? json[wanted] : wanted ? all.find((g) => g.description.identifier === wanted) : all[0]; // the old format has the names as keys
  if (!geometry) throw new Error(`no ${wanted} in ${file}`);
  models[ours] = geometry.bones.map(({ name, parent, pivot = [0, 0, 0], rotation, mirror, bind_pose_rotation: laid, cubes = [] }) => ({
    name, parent, pivot, rotation,
    cubes: cubes.length ? cubes.map((c) => {
      if (!Array.isArray(c.uv)) throw new Error(`${ours}/${name}: a cube with separate faces`);
      return { origin: c.origin, size: c.size, uv: c.uv, inflate: c.inflate, mirror: (c.mirror ?? mirror) || undefined, pivot: c.pivot ?? (laid ? pivot : c.rotation && c.origin.map((v, i) => v + c.size[i] / 2)), rotation: c.rotation ?? laid };
    }) : undefined
  }));
}
// The second layer: the same boxes, a little bigger, with the lower half of the picture. Wool is dyed on its own.
const grown = (cube, inflate, changes) => ({ ...cube, uv: [cube.uv[0], cube.uv[1] + 32], inflate, ...changes });
for (const bone of models.pig) bone.cubes.push(...bone.cubes.map((c) => grown(c, 0.5)));
for (const bone of models.sheep) {
  const [c] = bone.cubes, [x, y, z] = c.origin;
  if (bone.name === "head") bone.cubes.push(grown(c, 0.6, { origin: [x, y, z + 2], size: [6, 6, 6], dyed: true }));
  else if (bone.name === "body") bone.cubes.push(grown(c, 1.75, { dyed: true }));
  else bone.cubes.push(grown(c, 0.5, { origin: [x, y + 6, z], size: [4, 6, 4], dyed: true }));
}

// ---- Animations with keyframes; the rest is short enough to be code (src/poses.js) ----
// name: { length, bones: { bone: { rotation | position: [[time, x, y, z], ...] } } }
const animations = {};
const hop = JSON.parse(readFileSync(`${ROOT}/entities/animations/rabbit.v2.animation.json`, "utf8")).animations;
for (const [ours, name] of [["rabbit", "animation.rabbit.move.v2"], ["rabbit_baby", "animation.rabbit.move.baby"], ["rabbit_idle", "animation.rabbit.idle_head_tilt"]]) {
  const { animation_length: length, bones } = hop[name];
  const frames = (track) => Object.entries(track).map(([time, key]) => [Number(time), ...(Array.isArray(key) ? key : key.post ?? key.pre)]).sort((a, b) => a[0] - b[0]);
  const moves = (list) => list.some(([, ...v]) => v.some((n, i) => Math.abs(n - list[0][i + 1]) > 0.02));
  animations[ours] = { length: length ?? 4, bones: {} };
  for (const [bone, tracks] of Object.entries(bones)) {
    const kept = Object.entries(tracks).filter(([kind, track]) => (kind === "rotation" || kind === "position") && typeof track === "object").map(([kind, track]) => [kind, frames(track)]).filter(([, list]) => moves(list));
    if (kept.length) animations[ours].bones[bone] = Object.fromEntries(kept);
  }
}

writeFileSync(`${ROOT}/models/entities.json`, JSON.stringify({ size: [WIDTH, HEIGHT], used, places, models, animations }));
console.log(`entities: ${Object.keys(skins).length} pictures in ${WIDTH}x${HEIGHT} (${used} rows used), ${Object.keys(models).length} models`);
