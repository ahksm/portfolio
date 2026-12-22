// Things as the game shows them in a slot, in the hand and in somebody else's hand: a block is its model, turned as the
// model itself says (its display), a door, a torch or a snowball is its picture made one pixel thick. What every block of
// the plot looks like comes with their list (assets/imported/hand.json: looks and displays, written by work/build-map.mjs
// from the game's own files); the few things of the hotbar outside the plot are known here.
import * as THREE from "three";
import { packedTiles } from "./world.js";

const PX = 16;
// Displays: [rotation, translation, scale] in the slot (gui), in one's own hand (first) and in another's (third); flat: the slot
// lights it from the front. These are the game's item/generated, item/handheld, item/handheld_rod, its bow and its spyglass.
const NONE = [[0, 0, 0], [0, 0, 0], [1, 1, 1]], IN_HAND = [[0, -90, 25], [1.13, 3.2, 1.13], [0.68, 0.68, 0.68]];
const PICTURE = { gui: NONE, first: IN_HAND, third: [[0, 0, 0], [0, 3, 1], [0.55, 0.55, 0.55]], flat: true };
const TOOL = { ...PICTURE, third: [[0, -90, 55], [0, 4, 0.5], [0.85, 0.85, 0.85]] };
const ROD = { ...PICTURE, first: [[0, 90, 25], [0, 1.6, 0.8], [0.68, 0.68, 0.68]], third: [[0, 90, 55], [0, 4, 2.5], [0.85, 0.85, 0.85]] };
const BOW = { ...PICTURE, third: [[-80, 260, -40], [-1, -2, 2.5], [0.9, 0.9, 0.9]] };
const SPYGLASS = { gui: NONE, first: NONE, third: [[0, 0, 0], [0, -2, 0], [1, 1, 1]], flat: true };
// What has no item in the game (the furniture of the map, a potted flower) is shown as a chest is, whose front looks south too.
const STANDING = { gui: [[30, 45, 0], [0, 0, 0], [0.625, 0.625, 0.625]], first: [[0, 315, 0], [0, 0, 0], [0.4, 0.4, 0.4]], third: [[75, 315, 0], [0, 2.5, 0], [0.375, 0.375, 0.375]] };
// What is low is lifted into sight, as the game does with a carpet: up to where the top of a carpet is in its hand, 4.2 pixels up.
function standing(top) {
  const lift = Math.max(0, 1.4 - top * PX * 0.4), { gui, first, third } = STANDING;
  return lift ? { gui, first: [first[0], [0, lift, 0], first[2]], third: [third[0], [0, 2.5, Math.min(2, lift / 2.1)], third[2]] } : STANDING;
}
const displayOf = (picture) => (/_(sword|pickaxe|axe|shovel|hoe)$|\/(stick|bone|blaze_rod|breeze_rod|bamboo)$/.test(picture) ? TOOL : /rod$|on_a_stick$/.test(picture) ? ROD : /\/bow$/.test(picture) ? BOW : PICTURE);

/** A display as a matrix, for a thing whose middle is at the origin. unit: how long a block is. */
export function displayMatrix([[rx, ry, rz], [x, y, z], scale], unit = 1, out = new THREE.Matrix4()) {
  const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(...[rx, ry, rz].map(THREE.MathUtils.degToRad), "XYZ"));
  return out.compose(new THREE.Vector3(x, y, z).multiplyScalar(unit / PX), turn, new THREE.Vector3(...scale));
}

/**
 * How a thing sits in the right hand of a figure (hold() in src/entities.js, part "rightArm"), in sixteenths of a block; an
 * allay carries it in front of its body (part "body"). thing: of items.of().
 */
export function gripMatrix(thing, allay = false) {
  const m = new THREE.Matrix4().makeRotationZ(Math.PI), step = new THREE.Matrix4(); // the models of the game stand on their heads
  if (allay) m.multiply(step.makeTranslation(0, 1, 3)).multiply(step.makeRotationX(-1.0471976)).multiply(step.makeScale(0.7, 0.7, 0.7)).multiply(step.makeTranslation(1, 0, 0));
  m.multiply(step.makeRotationX(-Math.PI / 2)).multiply(step.makeRotationY(Math.PI)).multiply(step.makeTranslation(1, 2, -10));
  return m.multiply(displayMatrix(thing.display.third, PX, step));
}

// ---------- How things are lit: two lamps, as in the game, over the colour of the picture ----------
const LAMPS = [new THREE.Vector3(0.2, 1, -0.7).normalize(), new THREE.Vector3(-0.2, 1, 0.7).normalize()];
const turned = (y, x) => new THREE.Matrix4().makeRotationY(y).multiply(new THREE.Matrix4().makeRotationX(x));
const SLOT = turned(1.0821041, 3.2375858).multiply(turned(-0.3926991, 2.3561945)), FRONT = new THREE.Matrix4().makeScale(1, -1, 1).multiply(turned(-0.3926991, 2.3561945));
const lampsIn = (matrix) => LAMPS.map((lamp) => lamp.clone().transformDirection(matrix));

const VERTEX = /* glsl */`
  #ifdef BLOCKS
  attribute vec4 aTex, aTint;
  flat varying float vLayer;
  uniform float uTime;
  #endif
  varying vec2 vUv; varying vec3 vTint; varying float vLit;
  uniform vec3 uLamps[2], uTint;
  void main() {
    vUv = uv; vTint = uTint;
    #ifdef BLOCKS
    float frames = mod(aTex.y, 256.0), ticks = max(1.0, floor(aTex.y / 256.0)); // as in src/sky.js
    vLayer = aTex.x + floor(mod(floor(uTime * 20.0 / ticks) + 0.5, frames));
    vTint *= aTint.rgb;
    #endif
    vec3 n = normalize(mat3(modelViewMatrix) * normal);
    vLit = min(1.0, (max(0.0, dot(n, uLamps[0])) + max(0.0, dot(n, uLamps[1]))) * 0.6 + 0.4);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const FRAGMENT = /* glsl */`
  precision highp sampler2DArray;
  #ifdef BLOCKS
  uniform sampler2DArray uMap, uMore;
  flat varying float vLayer;
  #else
  uniform sampler2D uMap;
  #endif
  uniform vec3 uGlow; // the light of the place
  varying vec2 vUv; varying vec3 vTint; varying float vLit;
  void main() {
    #ifdef BLOCKS
    vec4 tex = vLayer < 4095.5 ? textureLod(uMap, vec3(vUv, vLayer), 0.0) : textureLod(uMore, vec3(vUv, vLayer - 4096.0), 0.0);
    #else
    vec4 tex = texture2D(uMap, vUv);
    #endif
    if (tex.a < 0.1) discard;
    // The game multiplies the colours as the screen shows them, so that is where the lamps come in.
    vec3 c = tex.rgb * vTint * uGlow;
    c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0031308)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
    gl_FragColor = vec4(min(c, 1.0) * vLit, tex.a);
  }`;

// A flat picture with edges: front, back, and a side wherever a pixel that is seen borders on an empty one. In blocks, around its middle.
function thicken(canvas) {
  const N = canvas.width, alpha = canvas.getContext("2d").getImageData(0, 0, N, N).data, half = 0.5 / PX;
  const solid = (x, y) => x >= 0 && y >= 0 && x < N && y < N && alpha[(y * N + x) * 4 + 3] > 24;
  const position = [], uv = [], normal = [], index = [];
  // Corners in pixels of the picture (x right, y down) and z in blocks; every face of an edge samples its pixel at (u, v).
  function quad(corners, n, u, v) {
    const first = position.length / 3;
    for (const [x, y, z, cu, cv] of corners) { position.push(x / N - 0.5, 0.5 - y / N, z); uv.push(cu ?? u, cv ?? v); normal.push(...n); }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  quad([[0, N, half, 0, 0], [N, N, half, 1, 0], [N, 0, half, 1, 1], [0, 0, half, 0, 1]], [0, 0, 1]);
  quad([[N, N, -half, 1, 0], [0, N, -half, 0, 0], [0, 0, -half, 0, 1], [N, 0, -half, 1, 1]], [0, 0, -1]);
  for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) {
    if (!solid(x, y)) continue;
    const u = (x + 0.5) / N, v = 1 - (y + 0.5) / N;
    if (!solid(x, y - 1)) quad([[x, y, half], [x + 1, y, half], [x + 1, y, -half], [x, y, -half]], [0, 1, 0], u, v);
    if (!solid(x, y + 1)) quad([[x, y + 1, -half], [x + 1, y + 1, -half], [x + 1, y + 1, half], [x, y + 1, half]], [0, -1, 0], u, v);
    if (!solid(x - 1, y)) quad([[x, y + 1, -half], [x, y + 1, half], [x, y, half], [x, y, -half]], [-1, 0, 0], u, v);
    if (!solid(x + 1, y)) quad([[x + 1, y + 1, half], [x + 1, y + 1, -half], [x + 1, y, -half], [x + 1, y, half]], [1, 0, 0], u, v);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setIndex(index);
  return geometry;
}
// The game's spyglass is a picture in a slot and two boxes in the hand (item/spyglass_in_hand): [from, to, pixels of its sides, of its ends].
function spyglass() {
  const position = [], uv = [], normal = [], index = [];
  const quad = (corners, n, [u0, v0, u1, v1]) => {
    const first = position.length / 3;
    corners.forEach((p, i) => { position.push(...p.map((c) => c / PX - 0.5)); uv.push([u0, u0, u1, u1][i] / PX, 1 - [v0, v1, v1, v0][i] / PX); normal.push(...n); });
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };
  for (const [[x0, y0, z0], [x1, y1, z1], side, top, bottom] of [[[7, 8.5, 7], [9, 13.5, 9], [0, 2, 2, 7], [0, 0, 2, 2], null], [[6.9, 2.4, 6.9], [9.1, 8.6, 9.1], [0, 7, 2, 13], [0, 5, 2, 7], [0, 13, 2, 15]]]) {
    quad([[x0, y1, z1], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1]], [0, 0, 1], side); quad([[x1, y1, z0], [x1, y0, z0], [x0, y0, z0], [x0, y1, z0]], [0, 0, -1], side);
    quad([[x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]], [-1, 0, 0], side); quad([[x1, y1, z1], [x1, y0, z1], [x1, y0, z0], [x1, y1, z0]], [1, 0, 0], side);
    quad([[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], [0, 1, 0], top); if (bottom) quad([[x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1]], [0, -1, 0], bottom);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3)); geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setIndex(index);
  return geometry;
}

const CELL = 96, ROW = 8, ROWS = 3; // the pictures for the slots: their size, and how many are drawn at once
/**
 * renderer, world, materials (of the blocks), texturesBase: as elsewhere. Returns {
 *   know(hand): what assets/imported/hand.json says of the blocks,
 *   of(what): a Promise of the thing { display, flat, glow, parts }, or of null: what is { icon: "snowball" or "block/torch" } or { block: name, state },
 *   lend(body, part, what): puts it into the hand of a figure (an allay holds things before its "body"), mesh(thing, lit): it as a Group, lit(): lamps and light of its own for a scene, flatOf(name): its picture if it is flat,
 *   icon(name, state, then): then(url) once its picture for a slot is there; url at once if it has been drawn already }.
 */
export function createItems({ renderer, world, materials, texturesBase }) {
  let looks = {}, models = [], displays = [], flats = null;
  const things = new Map(), icons = new Map();
  const lit = () => ({ uLamps: { value: lampsIn(new THREE.Matrix4()) }, uGlow: { value: new THREE.Color(1, 1, 1) }, uTime: { value: 0 } });
  const sideOf = (kind) => ({ transparent: kind === "blend", depthWrite: kind !== "blend", toneMapped: false, vertexShader: VERTEX, fragmentShader: FRAGMENT });

  // The picture of a flat thing as a canvas, its first frame, in the colour the game gives it (grass, leaves, lily pads).
  // "one+two": the second lies over the first.
  async function pictureOf(path, tint) {
    if (path.includes("+")) {
      const [first, ...rest] = await Promise.all(path.split("+").map((one) => pictureOf(one, tint)));
      for (const canvas of rest) first.getContext("2d").drawImage(canvas, 0, 0);
      return first;
    }
    flats ??= packedTiles(texturesBase, "flat").catch((error) => { flats = null; throw error; });
    const tiles = Object.keys(looks).length ? (await flats)(path) : null, canvas = document.createElement("canvas");
    if (tiles) { canvas.width = canvas.height = PX; canvas.getContext("2d", { willReadFrequently: true }).putImageData(new ImageData(new Uint8ClampedArray(tiles[0]), PX, PX), 0, 0); } else {
      const image = await new THREE.ImageLoader().loadAsync(`${texturesBase}/${path}.png`);
      canvas.width = canvas.height = image.width;
      canvas.getContext("2d", { willReadFrequently: true }).drawImage(image, 0, 0, image.width, image.width, 0, 0, image.width, image.width);
    }
    if (tint !== undefined) {
      const context = canvas.getContext("2d"), pixels = context.getImageData(0, 0, canvas.width, canvas.width), { data } = pixels;
      for (let i = 0; i < data.length; i += 4) for (let k = 0; k < 3; k += 1) data[i + k] *= ((tint >> (16 - k * 8)) & 255) / 255;
      context.putImageData(pixels, 0, 0);
    }
    return canvas;
  }
  const textureOf = (canvas) => Object.assign(new THREE.CanvasTexture(canvas), { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter, generateMipmaps: false, colorSpace: THREE.SRGBColorSpace });

  async function make({ icon, block, state }) {
    if (icon) {
      const path = icon.includes("/") ? icon : `item/${icon}`;
      if (path === "item/spyglass") return { display: SPYGLASS, parts: [{ geometry: spyglass(), texture: textureOf(await pictureOf("item/spyglass_model")) }] };
      const canvas = await pictureOf(path);
      return { display: displayOf(path), flat: path, parts: [{ geometry: thicken(canvas), texture: textureOf(canvas) }] };
    }
    const look = looks[block], glow = state ? world.emits(state) / 15 : 0;
    if (typeof look?.[1] === "string") {
      const canvas = await pictureOf(look[1], look[2]);
      return { display: displays[look[0]], flat: look[1], canvas, glow, tint: look[2] === undefined ? undefined : new THREE.Color(look[2]).toArray(), parts: [{ geometry: thicken(canvas), texture: textureOf(canvas) }] };
    }
    if (look) {
      const parts = typeof look[1] === "number" ? [[look[1]]] : look[1];
      return { display: displays[look[0]], glow, parts: world.assemble(parts.map(([model, ...rest]) => [models[model], ...rest]), look[2] === undefined ? undefined : new THREE.Color(look[2]).toArray()) };
    }
    if (!state || !world.knows(state)) return null;
    // As it stands in the world, no larger than a block, and with its middle in the middle.
    const parts = world.shape(state), box = new THREE.Box3();
    for (const { geometry } of parts) {
      geometry.computeBoundingBox(); box.union(geometry.boundingBox);
      const { normal } = geometry.attributes; // a plant is two crossed planes, which no lamp shines on: lit like the top of a block
      for (let i = 0; i < normal.count; i += 1) if (Math.abs(normal.getX(i)) > 0.1 && Math.abs(normal.getZ(i)) > 0.1) normal.setXYZ(i, 0, 1, 0);
    }
    const size = box.getSize(new THREE.Vector3()), middle = box.getCenter(new THREE.Vector3()), most = Math.max(size.x, size.y, size.z);
    const fit = most > 1.01 ? 1 / most : most < 0.5 ? Math.min(2, 0.6 / most) : 1, out = Math.max(...[box.min, box.max].flatMap((v) => v.toArray().map(Math.abs))) > 0.51;
    const moved = fit !== 1 || out ? middle.multiplyScalar(-1) : new THREE.Vector3();
    return { display: /_painting$/.test(block) ? PICTURE : standing((box.max.y + moved.y) * fit), glow, fit: new THREE.Matrix4().makeScale(fit, fit, fit).multiply(new THREE.Matrix4().makeTranslation(moved)), parts };
  }
  function of(what) {
    const key = what.icon ?? `${what.block}|${what.state ?? ""}`;
    if (!things.has(key)) things.set(key, make(what).catch(() => { things.delete(key); return null; }));
    return things.get(key);
  }

  const shared = new Map(); // light -> { kind: material } for the blocks, whose pictures are all in the world's arrays
  function mesh(thing, light) {
    const group = new THREE.Group();
    if (!shared.has(light)) shared.set(light, {});
    const own = shared.get(light);
    for (const { kind = "cutout", geometry, texture } of thing.parts) {
      const material = texture
        ? new THREE.ShaderMaterial({ ...sideOf(kind), uniforms: { ...light, uTint: { value: new THREE.Color(1, 1, 1) }, uMap: { value: texture } } })
        : own[kind] ??= new THREE.ShaderMaterial({ ...sideOf(kind), defines: { BLOCKS: "" }, uniforms: { ...light, uTint: { value: new THREE.Color(1, 1, 1) }, uMap: { value: world.texture }, uMore: world.uMore } });
      const one = new THREE.Mesh(geometry, material);
      one.frustumCulled = false; one.renderOrder = kind === "blend" ? 1 : 0;
      group.add(one);
    }
    if (thing.fit) { const inner = new THREE.Group(); inner.add(...group.children); inner.applyMatrix4(thing.fit); group.add(inner); }
    return group;
  }

  /**
   * Puts a thing into the hand of a figure of src/entities.js, as the game does it: flat ones like all that figures hold, pixel
   * by pixel, blocks as a small block of the world, lit by the place they are in. Returns what hold() returns.
   */
  function carry(body, part, thing, options = {}) {
    const matrix = gripMatrix(thing, part === "body");
    if (thing.flat) { const held = body.hold(part, { item: thing.flat, canvas: thing.parts[0].texture.image, matrix, tint: thing.tint, ...options }); held.ready.catch(() => held.remove()); return held; }
    const object = new THREE.Group();
    for (const { kind = "cutout", geometry, texture } of thing.parts) {
      if (texture) { object.add(new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ map: texture, alphaTest: 0.1, side: THREE.DoubleSide }))); continue; }
      const own = new THREE.BufferGeometry().copy(geometry), here = new THREE.InstancedBufferAttribute(new Float32Array([1, 1]), 2), one = new THREE.InstancedMesh(own, materials[kind], 1);
      own.setAttribute("aHere", here); one.setMatrixAt(0, new THREE.Matrix4()); one.receiveShadow = true;
      one.onBeforeRender = () => { if (here.array[0] === body.light[0] && here.array[1] === body.light[1]) return; here.array.set(body.light); here.needsUpdate = true; };
      object.add(one);
    }
    object.traverse((one) => { one.frustumCulled = false; });
    if (thing.fit) { const inner = new THREE.Group(); inner.add(...object.children); inner.applyMatrix4(thing.fit); object.add(inner); }
    return body.hold(part, { object, matrix, ...options });
  }
  /** The same for what: see of(), which may still have to be loaded. Returns { remove() } at once. */
  function lend(body, part, what, options) {
    let held = null, gone = false;
    of(what).then((thing) => { if (thing && !gone) held = carry(body, part, thing, options); });
    return { remove() { gone = true; held?.remove(); } };
  }

  // ---------- Pictures for the slots, a few in every frame ----------
  const queue = new Map(); // name -> [the state it is shown in, where it has no look of its own; when it was asked for]
  let drawing = 0, target = null, round = 0;
  const scene = new THREE.Scene(), eye = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, -8, 8), slot = lit(), room = new THREE.Group();
  room.matrixAutoUpdate = false; scene.add(room);
  const asked = new Map(); // name -> the callbacks of whoever waits for it
  function icon(name, state, then) {
    if (icons.has(name)) return icons.get(name);
    if (asked.has(name)) { asked.get(name).push(then); return null; }
    asked.set(name, [then]); queue.set(name, [state, round]);
    drawing ||= requestAnimationFrame(draw);
    return null;
  }
  const give = (name, url) => { icons.set(name, url); const list = asked.get(name); asked.delete(name); list?.forEach((then) => then(url)); };
  async function draw() {
    // What was asked for last comes first: it is what is looked at now. As many as fit into a frame, and one row at least.
    const list = [...queue].sort(([, [, a]], [, [, b]]) => b - a), until = performance.now() + 14;
    round += 1;
    while (list.length) {
      const ready = [];
      for (const [name, [state]] of list.splice(0, ROW * ROWS)) {
        queue.delete(name);
        const thing = await of({ block: name, state });
        if (!thing) give(name, null); else if (thing.canvas) give(name, flatIcon(thing)); else ready.push([name, thing]);
      }
      if (ready.length) shoot(ready);
      if (ready.length || performance.now() > until) break; // one sheet for the card in a frame
    }
    drawing = queue.size ? requestAnimationFrame(draw) : 0;
  }
  // A flat picture is its own icon, moved by whole pixels where the game moves it (the buds of amethyst sit higher).
  function flatIcon({ canvas, display: { gui: [, [x, y]] } }) {
    if (!x && !y) return canvas.toDataURL();
    const moved = Object.assign(document.createElement("canvas"), { width: canvas.width, height: canvas.height }), step = canvas.width / PX;
    moved.getContext("2d").drawImage(canvas, x * step, -y * step);
    return moved.toDataURL();
  }
  function shoot(list) {
    target ??= new THREE.WebGLRenderTarget(CELL * ROW, CELL * ROWS, { samples: 4, generateMipmaps: false });
    const before = { target: renderer.getRenderTarget(), clear: renderer.autoClear, colour: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), info: renderer.info.autoReset };
    renderer.setClearColor(0x000000, 0); renderer.autoClear = false;
    target.scissorTest = false; target.viewport.set(0, 0, CELL * ROW, CELL * ROWS);
    renderer.setRenderTarget(target); renderer.clear();
    target.scissorTest = true;
    list.forEach(([, thing], i) => {
      const x = (i % ROW) * CELL, y = Math.floor(i / ROW) * CELL;
      target.viewport.set(x, y, CELL, CELL); target.scissor.set(x, y, CELL, CELL); renderer.setRenderTarget(target);
      slot.uLamps.value = lampsIn(thing.display.flat ? FRONT : SLOT);
      displayMatrix(thing.display.gui, 1, room.matrix); room.matrixWorldNeedsUpdate = true;
      room.clear(); room.add(mesh(thing, slot));
      renderer.render(scene, eye);
    });
    // The card hands the pixels over when it is done with them: waiting for it would hold up the frame.
    const data = new Uint8Array(CELL * ROW * CELL * ROWS * 4), gl = renderer.getContext();
    renderer.readRenderTargetPixelsAsync(target, 0, 0, CELL * ROW, CELL * ROWS, data).then(() => cut(list, data), () => { for (const [name] of list) asked.delete(name); });
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); // three leaves its buffer bound meanwhile, and nobody else could read
    renderer.setRenderTarget(before.target); renderer.autoClear = before.clear; renderer.setClearColor(before.colour, before.alpha);
  }
  function cut(list, data) { // the sheet into the pictures of its things
    list.forEach(([name], i) => {
      const canvas = Object.assign(document.createElement("canvas"), { width: CELL, height: CELL }), context = canvas.getContext("2d", { willReadFrequently: true }), pixels = context.createImageData(CELL, CELL);
      for (let y = 0; y < CELL; y += 1) for (let x = 0; x < CELL; x += 1) {
        const from = (((Math.floor(i / ROW) + 1) * CELL - 1 - y) * CELL * ROW + (i % ROW) * CELL + x) * 4, to = (y * CELL + x) * 4, a = data[from + 3]; // the card counts rows from below
        if (!a) continue;
        for (let k = 0; k < 3; k += 1) pixels.data[to + k] = Math.min(255, (data[from + k] * 255) / a); // an edge is mixed with nothing: only its share of colour is there
        pixels.data[to + 3] = a;
      }
      context.putImageData(pixels, 0, 0);
      give(name, canvas.toDataURL()); // toBlob() waits until the page has nothing to do, which a game never has
    });
  }

  return {
    know(hand) { ({ looks, models, displays } = hand); things.clear(); icons.clear(); },
    of, mesh, lend, lit, icon, lampsIn, flatOf: (name) => (typeof looks[name]?.[1] === "string" ? looks[name][1] : null)
  };
}
