// The small buildings, ores and items that turn round him on the stage. work/build-stage-models.mjs cuts them out of the
// island and packs them into assets/stage/; here they are read. Nothing is loaded before it is asked for.
//
//   const houses = await loadBuildings(["sorevis", "genesis"]); // { sorevis: Mesh, genesis: Mesh }; no names: all of them
//   const ores = await loadOres();                              // [Mesh × 8], in the order of portfolio.skills
//   const items = await loadItems(["ender_pearl"]);             // { ender_pearl: Mesh }; no names: all of them
//   const twin = another(ores[0]);                              // one more of the same with its own look (shares the geometry)
//
// Names: buildings are called by the slug of their project (src/portfolio.js), every project has one. ORES and ITEMS below
// say what there is and what it stands for, in both languages. An unknown name throws.
//
// Every one is ONE THREE.Mesh = one draw call, its middle at the origin, front to +z, up +y.
//   Buildings and ores are exactly 1 unit high (a building is up to 1.6 wide and deep: userData.size and userData.radius
//   say how much room it takes while it turns). Items keep the frame of the game: 16 pixels are 1 unit, 1 pixel is thick.
//   mesh.userData = { id, kind: "building" | "ore" | "item", size: [w, h, d], radius, triangles, name: { en, ru } }; a building's name is its
//   slug. Ores and items also have skill, the place in portfolio.skills they stand for (null: contacts), items also
//   stands: { en, ru }, a few words why
//   position is a plain float attribute, so THREE.Raycaster works on it (cheaper: test a sphere of userData.radius).
//
// The light is baked in: no lamps are needed, none have an effect. Every mesh has its own material (one program for all; a
// texture for each house, one for the ores, one for the items), and these uniforms are the whole of its look; change them
// at any time:
//   const u = mesh.material.uniforms;
//   u.uLight.value   THREE.Color, white: multiplies the daylight. Colour of the section, or (0.8, 0.85, 1) for a cold shade
//   u.uNight.value   0..1, how far daylight is gone. Lit windows, lanterns and the gems of ores keep their own light and
//                    get warmer: 0 on snow, about 0.55 on deepslate, 0.75 in the End
//   u.uPale.value    THREE.Color, the background; u.uFar.value 0..1: how far the thing sinks into it (behind him about 0.5)
//   u.uGone.value    0..1: it falls apart into its pixels from the top, 1 is not there at all (set visible = false then)
// They are opaque and write depth. For a hover effect scale the mesh. Colours go through three's own output conversion, so
// they are right in a render target as well as on the canvas.
//
// Files: STAGE_FILES is the one address in here; the build puts the hash into it like into every other /assets/... address
// (address() in work/build-site.mjs; whoever bundles this file for the simple page has to do the same).
import * as THREE from "three";

export const STAGE_FILES = "/assets/stage";

const files = new Map(); // address -> promise: every file is asked for once
const once = (name, make) => { if (!files.has(name)) files.set(name, make().catch((error) => { files.delete(name); throw error; })); return files.get(name); };

async function ask(name) {
  for (const wait of [0, 700, 2500]) { // phones lose their connection
    if (wait) await new Promise((done) => { setTimeout(done, wait); });
    const answer = await fetch(`${STAGE_FILES}/${name}`).catch(() => null);
    if (answer?.ok) return answer;
    if (answer?.status === 404) break;
  }
  throw new Error(`stage: no ${name}`);
}

// ---------- The pictures: tiles of 16 x 16 ----------

const PX = 16;
async function readTiles(name) {
  const picture = await createImageBitmap(await (await ask(`${name}.webp`)).blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
  const canvas = document.createElement("canvas");
  canvas.width = picture.width; canvas.height = picture.height;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  pen.drawImage(picture, 0, 0);
  const { data } = pen.getImageData(0, 0, canvas.width, canvas.height), wide = canvas.width / PX, count = wide * (canvas.height / PX), row = canvas.width * 4;
  const out = new Uint8Array(count * PX * PX * 4);
  for (let i = 0; i < count; i += 1) {
    const from = Math.floor(i / wide) * PX * row + (i % wide) * PX * 4, to = i * PX * PX * 4;
    let r = 0, g = 0, b = 0, n = 0;
    for (let y = 0; y < PX; y += 1) out.set(data.subarray(from + y * row, from + y * row + PX * 4), to + y * PX * 4);
    for (let k = to; k < to + PX * PX * 4; k += 4) if (out[k + 3] > 127) { r += out[k]; g += out[k + 1]; b += out[k + 2]; n += 1; out[k + 3] = 255; }
    // What is cut out gets the colour of the rest, so that the small sizes of the picture have no dark rims.
    if (n && n < PX * PX) for (let k = to; k < to + PX * PX * 4; k += 4) if (out[k + 3] < 128) { out[k] = r / n; out[k + 1] = g / n; out[k + 2] = b / n; out[k + 3] = 0; }
  }
  return out;
}

// One layer of an array texture for every tile that these shapes use. A graphics card may refuse more than 256 layers, all
// the houses together have more: so every house has a texture of its own.
function texture(all, geometries) {
  const places = new Map();
  for (const { attributes: { aTile } } of geometries) for (let v = 0; v < aTile.count; v += 1) {
    const tile = aTile.getZ(v);
    if (!places.has(tile)) places.set(tile, places.size);
    aTile.setZ(v, places.get(tile));
  }
  const some = new Uint8Array(places.size * PX * PX * 4);
  for (const [from, to] of places) some.set(all.subarray(from * PX * PX * 4, (from + 1) * PX * PX * 4), to * PX * PX * 4);
  const map = new THREE.DataArrayTexture(some, PX, PX, places.size);
  map.format = THREE.RGBAFormat;
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping; // a wall is one face however many blocks it has
  map.magFilter = THREE.LinearFilter; // the shader keeps the pixels crisp and their edges smooth
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

const VERTEX = /* glsl */`
attribute vec4 aTile; // u and v in 1/256 of a tile, the layer, its share of light
attribute vec4 aLook; // colour (its square root), how much light it gives itself
attribute float aLamp; // light of the lamps around it
uniform float uTall;
varying vec3 vTile;
varying vec4 vLook;
varying vec2 vLight;
varying float vHigh;
void main() {
  vTile = vec3(aTile.xy / 256.0, aTile.z);
  vLook = vec4(aLook.rgb * aLook.rgb, aLook.a);
  vLight = vec2(aTile.w / 255.0, aLamp);
  vHigh = position.y / uTall + 0.5;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const FRAGMENT = /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uMap;
uniform vec3 uLight, uPale;
uniform float uNight, uFar, uGone;
varying vec3 vTile;
varying vec4 vLook;
varying vec2 vLight;
varying float vHigh;
void main() {
  // Between two pixels of the picture the colours blend over one pixel of the screen, far away the smaller pictures take over.
  vec2 p = vTile.xy * 16.0, seam = floor(p + 0.5), near = seam + clamp((p - seam) / max(fwidth(p), 1e-4), -0.5, 0.5);
  float layer = floor(vTile.z + 0.5);
  vec4 t = textureGrad(uMap, vec3(near / 16.0, layer), dFdx(vTile.xy), dFdy(vTile.xy));
  if (t.a < 0.5) discard;
  if (uGone > 0.0) {
    vec2 at = floor(p) + layer * 7.0;
    float dust = fract(sin(dot(at, vec2(12.9898, 78.233))) * 43758.5453);
    if ((1.0 - vHigh) * 0.7 + dust * 0.3 < uGone * 1.001) discard;
  }
  vec3 own = t.rgb * vLook.rgb;
  float lamp = vLight.y * vLight.y;
  vec3 day = own * vLight.x * uLight;
  vec3 night = own * (vLight.x * uLight * vec3(0.075, 0.095, 0.17) + lamp * vec3(1.15, 0.66, 0.3))
    + vLight.x * vLight.x * uLight * vec3(0.008, 0.009, 0.018); // or the dark roofs would be lost in a dark sky
  vec3 lit = own * mix(vec3(1.06), vec3(1.7, 1.28, 0.86), uNight);
  vec3 c = mix(mix(day, night, uNight), lit, vLook.a);
  gl_FragColor = vec4(mix(c, uPale, uFar), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const paint = (map, tall) => new THREE.ShaderMaterial({
  name: "stage-model", vertexShader: VERTEX, fragmentShader: FRAGMENT,
  uniforms: {
    uMap: { value: map }, uTall: { value: tall }, uLight: { value: new THREE.Color(1, 1, 1) }, uNight: { value: 0 },
    uPale: { value: new THREE.Color(1, 1, 1) }, uFar: { value: 0 }, uGone: { value: 0 }
  }
});

// ---------- The shapes ----------

// A file is packed with gzip: the length of its head, the head { models: [...] }, then for every model its columns, each
// the differences from one face to the next. A face is a corner, two edges, its picture and its light at four corners.
const SHORTS = 16, BYTES = 13;
async function readShapes(name) {
  const stream = (await ask(`${name}.bin`)).body.pipeThrough(new DecompressionStream("gzip"));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer()), long = new DataView(bytes.buffer).getUint32(0, true);
  const { models } = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + long)));
  let from = 4 + long;
  const column = (n) => { let sum = 0; const out = new Uint8Array(n); for (let i = 0; i < n; i += 1) { sum = (sum + bytes[from + i]) & 255; out[i] = sum; } from += n; return out; };
  return models.map((head) => {
    const n = head.faces, shorts = [], small = [];
    for (let k = 0; k < SHORTS; k += 1) { const low = column(n), high = column(n), s = new Int16Array(n); for (let i = 0; i < n; i += 1) s[i] = low[i] | (high[i] << 8); shorts.push(s); }
    for (let k = 0; k < BYTES; k += 1) small.push(column(n));
    return { head, geometry: shape(head, n, shorts, small) };
  });
}

function shape({ middle, unit }, n, s, b) {
  const position = new Float32Array(n * 12), tile = new Int16Array(n * 16), look = new Uint8Array(n * 16), lamp = new Uint8Array(n * 4), index = new (n * 4 > 65535 ? Uint32Array : Uint16Array)(n * 6);
  for (let i = 0; i < n; i += 1) {
    for (let c = 0; c < 4; c += 1) { // the corners: 0, one edge on, both, the other edge
      const v = i * 4 + c, one = c === 1 || c === 2 ? 1 : 0, two = c > 1 ? 1 : 0;
      for (let k = 0; k < 3; k += 1) position[v * 3 + k] = (s[k][i] + s[3 + k][i] * one + s[6 + k][i] * two - middle[k]) * unit;
      for (let k = 0; k < 2; k += 1) tile[v * 4 + k] = s[9 + k][i] + s[11 + k][i] * one + s[13 + k][i] * two;
      tile[v * 4 + 2] = s[15][i]; tile[v * 4 + 3] = b[4 + c][i];
      for (let k = 0; k < 4; k += 1) look[v * 4 + k] = b[k][i];
      lamp[v] = b[8 + c][i];
    }
    const v = i * 4, other = b[12][i]; // the diagonal that does not break the soft light
    index.set(other ? [v + 1, v + 2, v + 3, v + 1, v + 3, v] : [v, v + 1, v + 2, v, v + 2, v + 3], i * 6);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setAttribute("aTile", new THREE.BufferAttribute(tile, 4));
  geometry.setAttribute("aLook", new THREE.BufferAttribute(look, 4, true));
  geometry.setAttribute("aLamp", new THREE.BufferAttribute(lamp, 1, true));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

function build(kind, { head, geometry }, map, name) {
  const size = head.size, mesh = new THREE.Mesh(geometry, paint(map, size[1]));
  mesh.name = head.id;
  mesh.userData = { id: head.id, kind, size, radius: Math.hypot(...size) / 2, triangles: head.faces * 2, name };
  return mesh;
}

// ---------- What there is ----------

// The houses of the projects on the island; ironlab's and invitebloom's are built for the stage: one lies in a
// cellar there, the other has none.
export const BUILDINGS = ["sorevis", "ayalito", "genesis", "anilay", "montix", "ironlab", "smari", "invitebloom", "kartext"];
// The eight ores of the forge under the island, in the order of portfolio.skills: the same block stands for the same skills there.
export const ORES = [
  { block: "diamond_ore", name: { en: "Diamond ore", ru: "Алмазная руда" } }, // languages
  { block: "lapis_ore", name: { en: "Lapis lazuli ore", ru: "Лазуритовая руда" } }, // frontend
  { block: "iron_ore", name: { en: "Iron ore", ru: "Железная руда" } }, // backend
  { block: "gold_ore", name: { en: "Gold ore", ru: "Золотая руда" } }, // data
  { block: "emerald_ore", name: { en: "Emerald ore", ru: "Изумрудная руда" } }, // AI
  { block: "redstone_ore", name: { en: "Redstone ore", ru: "Красная руда" } }, // realtime
  { block: "coal_ore", name: { en: "Coal ore", ru: "Угольная руда" } }, // infra
  { block: "copper_ore", name: { en: "Copper ore", ru: "Медная руда" } } // integrations
];
// What an item stands for. skill: its place in portfolio.skills, null: it belongs to the contacts. The names are those of the game.
const thing = (skill, en, ru, why, warum) => ({ skill, name: { en, ru }, stands: { en: why, ru: warum } });
export const ITEMS = {
  writable_book: thing(0, "Book and Quill", "Книга с пером", "languages: code is written text", "языки: код — это тоже текст"),
  enchanted_book: thing(0, "Enchanted Book", "Зачарованная книга", "words that make something work", "слова, которые заставляют вещи работать"),
  painting: thing(1, "Painting", "Картина", "the frontend: what one sees", "фронтенд: то, что видно"),
  brush: thing(1, "Brush", "Кисть", "layout and styles", "вёрстка и стили"),
  comparator: thing(2, "Redstone Comparator", "Компаратор", "the backend: logic behind the wall", "бэкенд: логика за стеной"),
  redstone: thing(2, "Redstone Dust", "Красная пыль", "signals between services", "сигналы между сервисами"),
  chest_minecart: thing(3, "Minecart with Chest", "Вагонетка с сундуком", "the database: a store that is on the move", "база данных: склад, который всё время в пути"),
  bundle: thing(3, "Bundle", "Мешок", "Redis: small things at hand", "Redis: мелочи всегда под рукой"),
  ender_eye: thing(4, "Eye of Ender", "Око Эндера", "AI: it sees and finds the way", "ИИ: видит и находит дорогу"),
  goat_horn: thing(4, "Goat Horn", "Козий рог", "voice: speech in and out", "голос: распознавание и озвучка"),
  clock_00: thing(5, "Clock", "Часы", "realtime: everything at the same moment", "реалтайм: всё в тот же момент"),
  bell: thing(5, "Bell", "Колокол", "an event that everybody hears at once", "событие, которое слышат сразу все"),
  hopper: thing(6, "Hopper", "Воронка", "CI/CD: code goes through by itself", "CI/CD: код проходит дальше сам"),
  firework_rocket: thing(6, "Firework Rocket", "Фейерверк", "a release", "релиз"),
  lead: thing(7, "Lead", "Поводок", "integrations: it ties two things together", "интеграции: связывает одно с другим"),
  emerald: thing(7, "Emerald", "Изумруд", "payments: villagers take nothing else", "платежи: жители другого не берут"),
  trial_key: thing(7, "Trial Key", "Ключ испытаний", "OAuth: signing in", "OAuth: вход по ключу"),
  ender_pearl: thing(null, "Ender Pearl", "Жемчуг Эндера", "throw it and you are there", "бросили — и вы уже на месте"),
  paper: thing(null, "Paper", "Бумага", "a letter", "письмо"),
  feather: thing(null, "Feather", "Перо", "to write it with", "чем это письмо написать"),
  amethyst_shard: thing(null, "Amethyst Shard", "Осколок аметиста", "it rings when it is touched", "звенит, если его задеть")
};

const pickOf = (all, names) => { for (const name of names) if (!all.includes(name)) throw new Error(`stage: there is no ${name}`); return names; };

export async function loadBuildings(names = BUILDINGS) {
  pickOf(BUILDINGS, names);
  const made = await Promise.all(names.map(async (name) => {
    const { one, map } = await once(name, async () => {
      const [all, [one]] = await Promise.all([once("buildings.webp", () => readTiles("buildings")), readShapes(name)]);
      return { one, map: texture(all, [one.geometry]) };
    });
    return [name, build("building", one, map, { en: name, ru: name })];
  }));
  return Object.fromEntries(made);
}
const things = (name) => once(name, async () => {
  const [all, shapes] = await Promise.all([once("things.webp", () => readTiles("things")), readShapes(name)]);
  return { shapes, map: texture(all, shapes.map((one) => one.geometry)) };
});
export async function loadOres() {
  const { shapes, map } = await things("ores");
  return shapes.map((one, i) => { const mesh = build("ore", one, map, ORES[i].name); mesh.userData.skill = i; return mesh; });
}
export async function loadItems(names = Object.keys(ITEMS)) {
  pickOf(Object.keys(ITEMS), names);
  const { shapes, map } = await things("items");
  return Object.fromEntries(names.map((name) => {
    const { name: called, skill, stands } = ITEMS[name], mesh = build("item", shapes.find(({ head }) => head.id === name), map, called);
    Object.assign(mesh.userData, { skill, stands });
    return [name, mesh];
  }));
}
// One more of the same: the geometry and the picture are shared, the look is its own.
export function another(mesh) {
  const { uMap, uTall, ...look } = mesh.material.uniforms, twin = new THREE.Mesh(mesh.geometry, paint(uMap.value, uTall.value));
  for (const [name, { value }] of Object.entries(look)) if (value.isColor) twin.material.uniforms[name].value.copy(value); else twin.material.uniforms[name].value = value;
  twin.name = mesh.name; twin.userData = { ...mesh.userData };
  return twin;
}
