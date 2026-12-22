// Creatures and things with the game's own shapes, skins and movements.
//
// Every creature is a handful of boxes on bones. All boxes of all creatures are instances of
// one cube, drawn in a single call with a single picture (assets/minecraft/textures/entity/
// atlas.png, put together by work/bundle-entities.mjs), so a room full of cats costs the
// graphics card about as much as one tree. What the bones do is in poses.js.
import * as THREE from "three";
import { early } from "./early.js";
import { KINDS } from "./poses.js";
import { DOME_GLSL, SKY_GLSL, light } from "./sky.js";
import { image } from "./world.js";

const PX = 1 / 16;
const FAR = 60; // blocks; nobody is drawn or moved beyond
const STRIDE = 28; // numbers per box: place 12, picture 4, size 4, light 4, colour 4
const CUBES = 2400, SHADOWS = 512;

const VERTEX = /* glsl */`
attribute vec4 aRow0, aRow1, aRow2, aUv, aSize, aShine, aTint;
centroid varying vec2 vUv;
varying vec3 vWorld, vNormal;
flat varying vec4 vLight, vTint;
uniform vec2 uAtlas;
#include <common>
#include <shadowmap_pars_vertex>
void main() {
  // The six sides of the cube find their places in the unfolded picture of a box.
  vec3 s = aSize.xyz;
  float jx = 1.0 - position.x, side = normal.x;
  if (aSize.w > 0.5) { jx = 1.0 - jx; side = -side; } // a mirrored box
  vec2 t;
  if (aUv.z > 0.5) t = vec2(clamp(position.x * s.x, 0.03, s.x - 0.03), clamp((1.0 - position.y) * s.y, 0.03, s.y - 0.03)); // a piece of a flat picture
  else if (normal.y > 0.5) t = vec2(s.z + jx * s.x, s.z * (1.0 - position.z));
  else if (normal.y < -0.5) t = vec2(s.z + s.x + jx * s.x, s.z * (1.0 - position.z));
  else if (side > 0.5) t = vec2(s.z * (1.0 - position.z), s.z + (1.0 - position.y) * s.y);
  else if (side < -0.5) t = vec2(s.z + s.x + position.z * s.z, s.z + (1.0 - position.y) * s.y);
  else if (normal.z < 0.0) t = vec2(s.z + jx * s.x, s.z + (1.0 - position.y) * s.y);
  else t = vec2(2.0 * s.z + s.x + (1.0 - jx) * s.x, s.z + (1.0 - position.y) * s.y);
  vUv = (aUv.xy + t) / uAtlas;
  vLight = aShine; vTint = vec4(aTint.rgb, aTint.a * aUv.w);
  vec4 p = vec4(position, 1.0);
  vec4 worldPosition = vec4(dot(aRow0, p), dot(aRow1, p), dot(aRow2, p), 1.0);
  vNormal = normalize(vec3(dot(aRow0.xyz, normal), dot(aRow1.xyz, normal), dot(aRow2.xyz, normal)));
  vWorld = worldPosition.xyz;
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
  vec3 transformedNormal = normalize(mat3(viewMatrix) * vNormal);
  #include <shadowmap_vertex>
}`;

// The light of the blocks (sky.js) for something that moves: one light level for the whole creature.
const FRAGMENT = /* glsl */`
uniform sampler2D uMap;
centroid varying vec2 vUv;
varying vec3 vWorld, vNormal;
flat varying vec4 vLight, vTint;
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
${SKY_GLSL}
${DOME_GLSL}
void main() {
  vec4 tex = texture2D(uMap, vUv);
  if (tex.a < 0.1) discard;
  vec3 albedo = tex.rgb * vTint.rgb, n = normalize(vNormal), toPoint = vWorld - cameraPosition;
  float sky = vLight.x, lamp = vLight.y;
  bool tropic = underDome(vWorld, vec3(0.0));
  float direct = tropic ? 0.0 : max(dot(n, uSunDir), 0.0) * getShadowMask() * smoothstep(0.15, 0.5, sky);
  vec3 ambient = (mix(uGroundLight, uSkyLight, n.y * 0.5 + 0.5) + uFlash) * pow(sky, 1.7);
  ambient *= 0.82 + 0.18 * abs(n.z) + 0.1 * max(n.y, 0.0);
  vec3 lamps = uLampColor * (pow(lamp, 3.2) + 0.1 * lamp) * (0.86 + 0.14 * n.y);
  if (tropic) ambient = domeLight(vWorld, n, sky, 1.0);
  vec3 c = albedo * (uSunColor * direct + ambient + lamps + vec3(0.02, 0.022, 0.028) + 0.75 * uVision);
  c = mix(c, albedo * mix(1.5, 1.05, uNight), vLight.z); // glows by itself
  c = mix(c, vec3(0.7, 0.05, 0.03) * (0.3 + dot(c, vec3(0.4))), vLight.w); // hurt
  #ifdef BLEND
  gl_FragColor = vec4(applyFog(c, toPoint), tex.a * vTint.a);
  #else
  gl_FragColor = vec4(applyFog(c, toPoint), 1.0);
  #endif
  #include <colorspace_fragment>
}`;

// ---------- Shapes ----------

// The game's files measure in sixteenths of a block with y up and x to the creature's left;
// its code turns y downwards. Here x points to the creature's right, as it faces -z.
const turn = new THREE.Matrix4(), shift = new THREE.Matrix4(), euler = new THREE.Euler(0, 0, 0, "ZYX");
const rotation = (out, [rx, ry, rz]) => out.makeRotationFromEuler(euler.set(-rx, -ry, rz, "ZYX"));

// Bones of a model -> parts in the order they have to be worked out, with their boxes.
function buildRig(bones, { loose = [], keep = [], parts: changes = {} }) {
  const index = new Map(bones.map((bone, i) => [bone.name, i]));
  const parts = bones.map((bone) => {
    const change = changes[bone.name] ?? {};
    const pivot = change.pivot ?? bone.pivot;
    const parent = bone.parent && (!loose.includes(bone.parent) || keep.includes(bone.name)) ? index.get(bone.parent) : -1;
    const above = parent < 0 ? [0, 24, 0] : changes[bone.parent]?.pivot ?? bones[parent].pivot;
    const rest = new Float32Array(7); // x, y, z as in the game's code, turns around x, y and z, size
    rest.set(change.at ?? [pivot[0] - above[0], above[1] - pivot[1], pivot[2] - above[2]]);
    rest.set(change.turn ?? (bone.rotation ?? [0, 0, 0]).map(THREE.MathUtils.degToRad), 3);
    rest[6] = 1;
    const cubes = (bone.cubes ?? []).map(({ origin, size, uv, inflate = 0, mirror, pivot: own, rotation: r, dyed }) => {
      const grown = size.map((v) => Math.max(v + inflate * 2, 0.002));
      const local = new THREE.Matrix4().makeTranslation(-(origin[0] + size[0] / 2) - grown[0] / 2 + pivot[0], origin[1] - inflate - pivot[1], origin[2] - inflate - pivot[2]);
      local.scale(new THREE.Vector3(...grown));
      if (r) {
        const o = [pivot[0] - own[0], own[1] - pivot[1], own[2] - pivot[2]];
        local.premultiply(shift.makeTranslation(-o[0], -o[1], -o[2])).premultiply(rotation(turn, r.map(THREE.MathUtils.degToRad))).premultiply(shift.makeTranslation(...o));
      }
      return { local, uv, size: size.map(Math.floor), mirror: mirror ? 1 : 0, dyed };
    });
    return { name: bone.name, parent, rest, cubes };
  });
  // Parents first.
  const order = [];
  const visit = (i) => { if (order.includes(i)) return; if (parts[i].parent >= 0) visit(parts[i].parent); order.push(i); };
  parts.forEach((_, i) => visit(i));
  return { parts, order, index };
}

// What poses.js writes to: the place and turn of one part, in the units of the game's code.
class Joint {
  constructor() { this.v = new Float32Array(7); this.hidden = false; }
  get x() { return this.v[0]; } set x(n) { this.v[0] = n; }
  get y() { return this.v[1]; } set y(n) { this.v[1] = n; }
  get z() { return this.v[2]; } set z(n) { this.v[2] = n; }
  get rx() { return this.v[3]; } set rx(n) { this.v[3] = n; }
  get ry() { return this.v[4]; } set ry(n) { this.v[4] = n; }
  get rz() { return this.v[5]; } set rz(n) { this.v[5] = n; }
  get size() { return this.v[6]; } set size(n) { this.v[6] = n; }
  at(x, y, z) { this.v[0] = x; this.v[1] = y; this.v[2] = z; return this; }
  turn(rx, ry = 0, rz = 0) { this.v[3] = rx; this.v[4] = ry; this.v[5] = rz; return this; }
}

export async function createEntities({ scene, camera, world, texturesBase }) {
  const [data, packed, shadowMap] = await Promise.all([
    early("./assets/minecraft/models/entities.json").then((r) => { if (!r.ok) throw new Error(`no creatures: ${r.status}`); return r.json(); }),
    image(`${texturesBase}/${"entity/atlas"}.png`),
    new THREE.TextureLoader().loadAsync(`${texturesBase}/${"misc/shadow"}.png`)
  ]);

  // ---- The picture. Skins made by code share its free rows at the bottom. ----
  const sheet = document.createElement("canvas");
  sheet.width = packed.width; sheet.height = packed.height + 320; // also for the clothes of other visitors and what they hold (src/features/multi.js)
  sheet.getContext("2d", { willReadFrequently: true }).drawImage(packed, 0, 0);
  const texture = new THREE.CanvasTexture(sheet);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.flipY = false;
  const { places } = data;
  const shelves = [];
  let free = data.used;
  function slot(w, h) {
    let shelf = shelves.find((s) => s.h === h && s.x + w <= sheet.width);
    if (!shelf) {
      if (free + h > sheet.height) throw new Error("entities: the picture is full");
      shelf = { x: 0, y: free, h };
      shelves.push(shelf);
      free += h;
    }
    shelf.x += w;
    return [shelf.x - w, shelf.y, w, h];
  }
  // Adds (or repaints) a skin: draw(context) sees a canvas of w x h with its own origin.
  function paint(name, w, h, draw) {
    const place = places[name] ??= slot(w, h);
    const context = sheet.getContext("2d");
    context.save();
    context.beginPath(); context.rect(...place); context.clip();
    context.clearRect(...place);
    context.translate(place[0], place[1]);
    context.imageSmoothingEnabled = false;
    draw(context, (other, x = 0, y = 0) => context.drawImage(sheet, ...places[other], x, y, places[other][2], places[other][3]));
    context.restore();
    texture.needsUpdate = true;
    return name;
  }
  // Puts a texture of the game into the picture, e.g. "item/snowball". Resolves to its place [x, y, w, h].
  const loaded = new Map();
  function picture(path, drawn = null) { // drawn: the picture, for whoever has it already
    if (!loaded.has(path)) {
      loaded.set(path, (drawn ? Promise.resolve(drawn) : image(`${texturesBase}/${path}.png`)).then((canvas) => {
        if (!places[path]) paint(path, canvas.width, Math.min(canvas.height, canvas.width), (context) => context.drawImage(canvas, 0, 0));
        return places[path];
      }));
    }
    return loaded.get(path);
  }

  const rigs = new Map();
  function rigOf(kind) {
    if (!rigs.has(kind)) rigs.set(kind, buildRig(KINDS[kind].bones ?? data.models[KINDS[kind].model ?? kind] ?? [], KINDS[kind].rig ?? {}));
    return rigs.get(kind);
  }

  // ---- Drawing ----
  const cube = new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0.5);
  function boxes(blend) {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = cube.index; geometry.setAttribute("position", cube.attributes.position); geometry.setAttribute("normal", cube.attributes.normal);
    const size = blend ? 400 : CUBES;
    const buffer = new THREE.InstancedInterleavedBuffer(new Float32Array(size * STRIDE), STRIDE);
    buffer.setUsage(THREE.DynamicDrawUsage);
    ["aRow0", "aRow1", "aRow2", "aUv", "aSize", "aShine", "aTint"].forEach((name, i) => geometry.setAttribute(name, new THREE.InterleavedBufferAttribute(buffer, 4, i * 4)));
    geometry.instanceCount = 0;
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      defines: blend ? { BLEND: "" } : {}, lights: true, transparent: blend, side: blend ? THREE.DoubleSide : THREE.FrontSide, // a wing is painted on one side only
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...light, uMap: { value: texture }, uAtlas: { value: new THREE.Vector2(sheet.width, sheet.height) } },
      vertexShader: VERTEX, fragmentShader: FRAGMENT
    }));
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    if (blend) mesh.renderOrder = 2;
    scene.add(mesh);
    return { mesh, geometry, buffer, size, count: 0 };
  }
  const solid = boxes(false), glassy = boxes(true);

  // The round shadow of the game, laid over the blocks below.
  shadowMap.magFilter = shadowMap.minFilter = THREE.LinearFilter;
  shadowMap.generateMipmaps = false;
  const spots = (() => {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 1, 1, 0, 1, 1, 0, 0], 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    const buffer = new THREE.InstancedInterleavedBuffer(new Float32Array(SHADOWS * 9), 9);
    buffer.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("aRect", new THREE.InterleavedBufferAttribute(buffer, 4, 0));
    geometry.setAttribute("aRound", new THREE.InterleavedBufferAttribute(buffer, 4, 4));
    geometry.setAttribute("aHeight", new THREE.InterleavedBufferAttribute(buffer, 1, 8));
    geometry.instanceCount = 0;
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      uniforms: { uMap: { value: shadowMap } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -24, // more than models are pulled forward (sky.js)
      vertexShader: `attribute vec4 aRect, aRound; attribute float aHeight; varying vec2 vUv; varying float vAlpha;
        void main() { vec2 p = mix(aRect.xy, aRect.zw, position.xz); vUv = (p - aRound.xy) / aRound.z * 0.5 + 0.5; vAlpha = aRound.w;
          gl_Position = projectionMatrix * viewMatrix * vec4(p.x, aHeight, p.y, 1.0); }`,
      fragmentShader: "uniform sampler2D uMap; varying vec2 vUv; varying float vAlpha; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, texture2D(uMap, vUv).a * vAlpha); }"
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    scene.add(mesh);
    return { mesh, geometry, buffer, count: 0 };
  })();

  // ---------- Creatures ----------

  const all = new Set();
  const white = [1, 1, 1];

  class Entity {
    constructor(kind, { skin, feet = [0, 0, 0], yaw = 0, size, shadow, glow, tint, range } = {}) {
      const type = KINDS[kind];
      this.kind = kind;
      this.type = type;
      this.rig = rigOf(kind);
      this.skin = skin ?? type.skin;
      this.object = new THREE.Object3D(); // where the feet are; name tags and targets hang on it
      this.object.position.set(...feet);
      this.yaw = facing(yaw); // of the body
      this.size = size ?? type.size ?? 1;
      this.shadow = shadow ?? type.shadow ?? 0.4;
      this.glow = glow ?? type.glow ?? 0;
      this.range = range ?? FAR; // blocks; someone inside a house need not be seen from afar
      this.hurt = 0;
      this.tint = tint ?? white;
      this.sheer = false; // drawn see-through for now, as much as the fourth number of tint says
      this.look = { yaw: 0, pitch: 0 }; // of the head, from the body, radians
      this.walk = { at: 0, speed: 0 }; // the game's limb swing: how far along, how wide (0..1)
      this.age = Math.random() * 1000; // ticks
      this.is = {}; // what it is doing: sit, sleep, ... 0..1, read by the pose
      this.joints = Object.fromEntries(this.rig.parts.map(({ name, rest }) => { const joint = new Joint(); joint.v.set(rest); return [name, joint]; }));
      this.all = this.joints.all = new Joint(); this.all.v[6] = 1; // moves the whole body
      this.list = this.rig.parts.map(({ name }) => this.joints[name]);
      this.matrices = this.rig.parts.map(() => new THREE.Matrix4());
      this.held = []; // things in the hands and on the head
      this.light = [1, 0];
      this.lit = false;
      this.seen = false; // drawn in the last frame
      this.near = true; // close enough to be alive
      this.distance = 0;
      scene.add(this.object);
      all.add(this);
    }
    get pos() { return this.object.position; }
    get visible() { return this.object.visible; }
    set visible(on) { this.object.visible = on; }
    /**
     * Fixes a flat picture (an item) or a box to a part.
     * part: a name from the model, "" for the whole body; at: [x, y, z] in the units of the game's code from the
     * pivot of the part; turn: radians; size: of the whole thing. Either item: "item/diamond", extruded as in the game,
     * or box: { skin, size: [w, h, d], uv }. Returns a function that takes it away again.
     */
    hold(part, { item, canvas, box, object, matrix: fixed, at = [0, 0, 0], turn: turned = [0, 0, 0], size = 1, glow, tint: own }) {
      const thing = { part: part ? this.rig.index.get(part) : -1, cubes: [], at: [...at], turn: [...turned], size, glow, hidden: false, fixed, object, tint: own };
      if (object) { object.matrixAutoUpdate = false; object.visible = false; scene.add(object); }
      if (box) {
        const [w, h, d] = box.size, local = new THREE.Matrix4().makeTranslation(-w / 2, -h / 2, -d / 2).scale(new THREE.Vector3(w, h, d));
        thing.cubes.push({ local, uv: box.uv ?? [0, 0], size: box.faces ?? box.size, mirror: 0, skin: box.skin });
      } else if (item) thing.ready = itemCubes(item, canvas).then((cubes) => { thing.cubes = cubes; });
      this.held.push(thing);
      thing.remove = () => { const i = this.held.indexOf(thing); if (i >= 0) this.held.splice(i, 1); object?.removeFromParent(); };
      return thing;
    }
    // Where a part is in the world, as it was drawn last.
    partAt(name, out = new THREE.Vector3(), [x, y, z] = [0, 0, 0]) {
      return out.set(-x, -y, z).applyMatrix4(this.matrices[this.rig.index.get(name)]);
    }
    remove() { all.delete(this); this.object.removeFromParent(); for (const one of [...this.held]) one.remove(); }
  }

  // An item as the game holds it: every pixel is a small block, joined to rectangles.
  const items = new Map();
  function itemCubes(path, canvas) {
    if (!items.has(path)) {
      items.set(path, picture(path, canvas).then(([px, py, w, h]) => {
        const pixels = sheet.getContext("2d").getImageData(px, py, w, h).data;
        const taken = new Uint8Array(w * h), cubes = [];
        const filled = (x, y) => x < w && y < h && !taken[y * w + x] && pixels[(y * w + x) * 4 + 3] > 25;
        for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
          if (!filled(x, y)) continue;
          let right = x + 1, bottom = y + 1;
          while (filled(right, y)) right += 1;
          for (let whole = true; whole;) { for (let i = x; i < right; i += 1) if (!filled(i, bottom)) whole = false; if (whole) bottom += 1; }
          for (let b = y; b < bottom; b += 1) taken.fill(1, b * w + x, b * w + right);
          const k = 16 / w;
          cubes.push({
            local: new THREE.Matrix4().makeTranslation((x - w / 2) * k, (h / 2 - bottom) * k, -0.5).scale(new THREE.Vector3((right - x) * k, (bottom - y) * k, 1)),
            uv: [px + x, py + y], size: [right - x, bottom - y, 1], mirror: 0, flat: true
          });
        }
        return cubes;
      }));
    }
    return items.get(path);
  }
  // The skin of a full block for hold({ box }): { top, side, front, bottom } are paths of textures.
  async function blockSkin(name, { top, side, front = side, bottom = top }) {
    if (places[name]) return name;
    const [t, s, f, b] = await Promise.all([top, side, front, bottom].map((path) => image(`${texturesBase}/${path}.png`)));
    return paint(name, 64, 32, (context) => {
      [[t, 16, 0], [b, 32, 0], [s, 0, 16], [f, 16, 16], [s, 32, 16], [s, 48, 16]].forEach(([canvas, x, y]) => context.drawImage(canvas, 0, 0, 16, 16, x, y, 16, 16));
    });
  }

  // ---------- Every frame ----------

  const frustum = new THREE.Frustum(), sphere = new THREE.Sphere(), matrix = new THREE.Matrix4(), root = new THREE.Matrix4(), local = new THREE.Matrix4();
  const place = new THREE.Matrix4();

  function writeCube(to, m, { uv, size, mirror, flat, dyed }, skin, entity, glow) {
    if (to.count >= to.size) return;
    const a = to.buffer.array, o = to.count * STRIDE, e = m.elements;
    for (let row = 0; row < 3; row += 1) for (let column = 0; column < 4; column += 1) a[o + row * 4 + column] = e[column * 4 + row];
    a[o + 12] = skin[0] + uv[0]; a[o + 13] = skin[1] + uv[1]; a[o + 14] = flat ? 1 : 0; a[o + 15] = 1;
    a[o + 16] = size[0]; a[o + 17] = size[1]; a[o + 18] = size[2]; a[o + 19] = mirror;
    a[o + 20] = entity.light[0]; a[o + 21] = entity.light[1]; a[o + 22] = glow; a[o + 23] = entity.hurt;
    const tint = (dyed && entity.dye) || entity.tint; // wool has a colour of its own
    a[o + 24] = tint[0]; a[o + 25] = tint[1]; a[o + 26] = tint[2]; a[o + 27] = tint[3] ?? 1; // a fourth number: how much shows through, for those drawn with blend
    to.count += 1;
  }
  const jointMatrix = (out, v) => {
    out.makeRotationFromEuler(euler.set(-v[3], -v[4], v[5], "ZYX"));
    if (v[6] !== 1) out.scale(scaleBy.setScalar(v[6]));
    return out.setPosition(-v[0], -v[1], v[2]);
  };
  const scaleBy = new THREE.Vector3(), NOWHERE = [0, 0];

  function draw(entity, time) {
    const { rig, joints, list, matrices, type, skin } = entity;
    rig.parts.forEach(({ rest }, i) => { list[i].v.set(rest); list[i].hidden = false; });
    entity.all.v.fill(0); entity.all.v[6] = 1;
    type.pose?.(joints, entity, time);
    // Feet on the ground, sixteenths of a block; the game's code has its origin 24 above the ground.
    root.copy(entity.object.matrixWorld).scale(scaleBy.setScalar(PX * entity.size));
    if (entity.all.v.some((v, i) => v !== (i === 6 ? 1 : 0))) root.multiply(jointMatrix(local, entity.all.v));
    const at = places[skin], to = type.blend || entity.sheer ? glassy : solid;
    for (const i of rig.order) {
      const part = rig.parts[i], joint = list[i];
      jointMatrix(local, joint.v);
      if (part.parent < 0) { local.elements[13] += 24; matrices[i].multiplyMatrices(root, local); } else matrices[i].multiplyMatrices(matrices[part.parent], local);
      if (part.parent >= 0 && list[part.parent].hidden) joint.hidden = true;
      if (joint.hidden) continue;
      for (const box of part.cubes) writeCube(to, place.multiplyMatrices(matrices[i], box.local), box, at, entity, entity.glow);
    }
    for (const thing of entity.held) {
      if (thing.object) thing.object.visible = !thing.hidden && !(thing.part >= 0 && list[thing.part].hidden);
      if (thing.hidden) continue;
      if (thing.fixed) { // where and how a thing is held in the game (gripMatrix() in src/items.js), in sixteenths of a block
        matrix.multiplyMatrices(thing.part < 0 ? root : matrices[thing.part], thing.fixed);
        if (thing.object) { thing.object.matrix.copy(matrix).scale(scaleBy.setScalar(16)); thing.object.matrixWorldNeedsUpdate = true; }
        const { tint } = entity;
        if (thing.tint) entity.tint = thing.tint; // grass and leaves are grey pictures
        for (const box of thing.cubes) writeCube(solid, place.multiplyMatrices(matrix, box.local), box, NOWHERE, entity, thing.glow ?? 0);
        entity.tint = tint;
        continue;
      }
      heldJoint.set(thing.at); heldJoint.set(thing.turn, 3); heldJoint[6] = thing.size;
      jointMatrix(local, heldJoint);
      if (thing.part < 0) local.elements[13] += 24;
      matrix.multiplyMatrices(thing.part < 0 ? root : matrices[thing.part], local);
      if (thing.part >= 0 && list[thing.part].hidden) continue;
      for (const box of thing.cubes) writeCube(solid, place.multiplyMatrices(matrix, box.local), box, box.skin ? places[box.skin] : NOWHERE, entity, thing.glow ?? 0);
    }
  }
  const heldJoint = new Float32Array(7);

  // The shadow falls on every block below, weaker with the height, as in the game.
  function castShadow(entity) {
    const { x, y, z } = entity.pos, r = entity.shadow * entity.size;
    const strength = 1 - entity.distance / 36;
    if (!r || strength <= 0) return;
    const bright = 0.25 + 0.75 * Math.max(entity.light[0], entity.light[1]);
    for (let cx = Math.round(x - r); cx <= Math.round(x + r); cx += 1) {
      for (let cz = Math.round(z - r); cz <= Math.round(z + r); cz += 1) {
        const x0 = Math.max(x - r, cx - 0.5), x1 = Math.min(x + r, cx + 0.5), z0 = Math.max(z - r, cz - 0.5), z1 = Math.min(z + r, cz + 0.5);
        if (x1 <= x0 || z1 <= z0) continue;
        const top = groundTop(cx, y + 0.3, cz, 2.2);
        if (top === null) continue;
        const alpha = Math.min(1, (1 - Math.max(0, y - top) * 0.5) * 0.62 * bright * Math.min(1, strength * 2));
        if (alpha <= 0.02 || spots.count >= SHADOWS) continue;
        spots.buffer.array.set([x0, z0, x1, z1, x, z, r, alpha, top + 0.006], spots.count * 9);
        spots.count += 1;
      }
    }
  }
  // Top of what lies below a height in one column: blocks, slabs, snow, carpets.
  function groundTop(cx, y, cz, down) {
    for (let cy = Math.round(y); cy >= y - down - 1; cy -= 1) {
      const found = world.outlineAt(cx, cy, cz);
      if (!found?.length) continue;
      let top = -Infinity;
      for (const b of found) if (cy + b[4] <= y + 0.01) top = Math.max(top, cy + b[4]);
      if (top > -Infinity) return y - top <= down ? top : null;
    }
    return null;
  }

  const flush = ({ geometry, buffer, count }, stride) => {
    geometry.instanceCount = count;
    if (!count) return;
    buffer.clearUpdateRanges();
    buffer.addUpdateRange(0, count * stride);
    buffer.needsUpdate = true;
  };

  // brains: called for every creature that is near, before it is drawn (mobs.js sets entity.think).
  // lens: the camera of the picture when it is not the eyes (F5); who is near still counts from the eyes.
  function update(delta, time, lens = camera) {
    lens.updateMatrixWorld();
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse));
    solid.count = glassy.count = spots.count = 0;
    for (const entity of all) {
      const { object } = entity;
      entity.distance = object.position.distanceTo(camera.position);
      entity.near = entity.distance < entity.range;
      entity.seen = false;
      for (const { object: own } of entity.held) if (own) own.visible = false;
      if (!entity.near) continue;
      entity.age += delta * 20;
      entity.think?.(delta, time);
      if (!object.visible) continue;
      const reach = (entity.type.reach ?? 1.2) * entity.size;
      sphere.center.copy(object.position); sphere.center.y += reach * 0.6; sphere.radius = reach;
      if (!frustum.intersectsSphere(sphere)) continue;
      entity.seen = true;
      object.rotation.y = entity.yaw;
      object.updateMatrixWorld(true);
      const [sky, lamp] = world.lightAt(object.position.x, object.position.y + (entity.type.eyes ?? 0.5) * entity.size + 0.1, object.position.z);
      const k = entity.lit ? Math.min(1, delta * 6) : 1; // no jumps between two blocks
      entity.lit = true;
      entity.light[0] += (sky - entity.light[0]) * k; entity.light[1] += (lamp - entity.light[1]) * k;
      draw(entity, time);
      castShadow(entity);
    }
    flush(solid, STRIDE); flush(glassy, STRIDE); flush(spots, 9);
  }

  return {
    /** kind: a key of KINDS in poses.js; options: { skin, feet: [x, y, z], yaw (degrees as in the game), size, shadow, glow, tint, range (blocks) }. */
    add: (kind, options) => new Entity(kind, options),
    all, update, paint, picture, blockSkin, itemCubes, places, texture, groundTop, animations: data.animations,
    stats: () => ({ creatures: [...all].filter((e) => e.seen).length, boxes: solid.count + glassy.count, shadows: spots.count })
  };
}

// Degrees as in the game (0 = south, 90 = west) -> the turn of a model that looks towards -z.
export const facing = (yaw) => THREE.MathUtils.degToRad(180 - yaw);
