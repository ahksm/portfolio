// Starts the game and ties its parts together. What happens in the world lives in
// src/features/: each file there exports a function that gets the `game` object below.
import * as THREE from "three";
import { PointerLockControls } from "../node_modules/three/examples/jsm/controls/PointerLockControls.js";
import { festiveNow } from "./age.js";
import { AudioEngine } from "./audio.js";
import { buildBanners } from "./banners.js";
import { createModelBaker } from "./blockmodels.js";
import { createBlocks } from "./blocks.js";
import { early } from "./early.js";
import { createEffects } from "./effects.js";
import { features } from "./features/index.js";
import { createGui } from "./gui.js";
import { drawSkin } from "./features/view.js";
import { createHand } from "./hand.js";
import { createItems } from "./items.js";
import { createInteraction } from "./interact.js";
import { pick, t } from "./lang.js";
import { createLoadingScreen } from "./loading.js";
import { EYE_HEIGHT, createPlayer } from "./player.js";
import { SPAWN } from "./places.js";
import { portfolio } from "./portfolio.js";
import { createPostFx } from "./postfx.js";
import { progress } from "./progress.js";
import { createReader } from "./reader.js";
import { onChange, setSetting, settings } from "./settings.js";
import { blockMaterial, createSky, cutoutDepthMaterial, light } from "./sky.js";
import { lastChoice } from "./simple-view.js";
import { createRotate } from "./rotate.js";
import { stay } from "./stay.js";
import { createTouch, onTap } from "./touch.js";
import { who } from "./who.js";
import { createWorld, image, sortFarToNear } from "./world.js";

const canvas = document.querySelector("#world");
const crosshair = document.querySelector("#crosshair");
const TEXTURES = "./assets/minecraft/textures";
// A finger is the main pointer: not for laptops that have a touch screen as well. Some phones and the browsers inside apps
// do not say "coarse"; a touch screen with no hover, or with no pointer lock to look around with, is a phone all the same.
const IS_TOUCH = window.matchMedia("(pointer: coarse)").matches || (navigator.maxTouchPoints > 0 && (!window.matchMedia("(hover: hover)").matches || !("requestPointerLock" in Element.prototype)));
document.body.classList.toggle("touch", IS_TOUCH);

// The sections of the portfolio that can be opened and read.
const SECTIONS = [
  { id: "about", title: { en: "About Me", ru: "Обо мне" } },
  { id: "projects", title: { en: "Projects", ru: "Проекты" } },
  { id: "experience", title: { en: "Experience", ru: "Опыт работы" } },
  { id: "skills", title: { en: "Skills", ru: "Навыки" } },
  { id: "contact", title: { en: "Contact", ru: "Контакты" } },
  { id: "github", title: { en: "Commits", ru: "Коммиты" } }
];

// The New Year decorations stay up from December to the Old New Year in the middle of January.
const params = new URLSearchParams(window.location.search);
const festive = params.has("festive") ? params.get("festive") !== "0" : festiveNow();

// ---- Menus. They come before the renderer, so that they work even where the world cannot. ----
const loading = createLoadingScreen();
// Never let the loading screen hang forever (finish() may be called twice).
window.setTimeout(() => loading.finish(), 15000);
const audio = new AudioEngine();
const audioReady = audio.load();
let ready = false; // the world is there; before that only the menus work
let menuOpen = true; // a menu or the title screen is open
let playerView = null; // where the player looks, kept while the title screen has the camera
const keys = new Set(); // codes of the keys held down
const gui = createGui({ portfolio, sections: SECTIONS.map(({ id }) => id), play, showProject, screenChanged, fullScreen: () => fullScreen(), sound: (name) => audio.ui(name), onLink: (href) => emit("link", href) });
for (const failure of ["error", "unhandledrejection"]) {
  window.addEventListener(failure, () => { if (!window.__voxel) { gui.worldFailed(); loading.finish(); } });
}

// ---- Picture ----
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 700);
camera.rotation.order = "YXZ";
// What the picture is drawn from: the eyes, or a camera behind or in front of the player (src/features/view.js, F5).
let sight = camera;
// The size the picture is drawn for. A phone's keyboard that makes the window lower while one types leaves it as it was:
// the world behind the chat does not jump, only the chat follows the keys (src/chat.js).
const view = { width: window.innerWidth, height: window.innerHeight };
function measureView() {
  const { innerWidth: width, innerHeight: height } = window;
  if (IS_TOUCH && document.body.classList.contains("chatting") && width === view.width && height < view.height) return false;
  Object.assign(view, { width, height });
  return true;
}
// A tall phone screen would see a narrow slit, so the view opens up vertically there.
let widened = 0; // degrees on top of it, for the rush of a fall
function fitCamera() {
  camera.aspect = view.width / view.height;
  camera.fov = Math.max(72, Math.min(96, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(27)) / camera.aspect)))) + widened;
  camera.updateProjectionMatrix();
}
fitCamera();
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
renderer.setSize(view.width, view.height);
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // the blocks stand still: redraw shadows only when the sun or a block moves
renderer.info.autoReset = false;
const postFx = createPostFx(renderer);
const controls = new PointerLockControls(camera, renderer.domElement);
scene.add(camera);
// For ordinary meshes; blocks have their own shader (sky.js).
const hemiLight = new THREE.HemisphereLight(0xffffff, 0xffffff, Math.PI);
const sun = new THREE.DirectionalLight(0xffffff, Math.PI);
scene.add(hemiLight, sun, sun.target);

const QUALITY = {
  fancy: { shadow: 4096, samples: 4, rays: true, pixels: 3.8e6 },
  fast: { shadow: 2048, samples: 0, rays: true, pixels: 1.5e6 }
};
let quality = "fancy", pixelScale = 1;
const frames = { time: 0, count: 0, warm: false, before: 0 };

// ---- The world ----
const read = (name) => early(`./assets/imported/${name}.json`).then((r) => { if (!r.ok) throw new Error(`no ${name}: ${r.status}`); return r.json(); });
loading.setTotal(4);
const [data, models] = await Promise.all(["world", "models"].map((name) => read(name).finally(() => loading.tick())));
const baker = createModelBaker(THREE);
baker.ingest(models);
const [world, sky] = await Promise.all([
  createWorld({ data, baker, texturesBase: TEXTURES, festive }),
  createSky({ scene, sun, hemiLight, texturesBase: TEXTURES, image })
]);
await audioReady;
loading.tick();
if (world.texture.image.depth > renderer.getContext().getParameter(WebGL2RenderingContext.MAX_ARRAY_TEXTURE_LAYERS)) throw new Error("this graphics card cannot hold the blocks");

const depth = cutoutDepthMaterial(world.texture, world.uMore);
const materials = Object.fromEntries(["solid", "cutout", "blend"].map((kind) => [kind, blockMaterial({ map: world.texture, more: world.uMore, kind })]));
const glass = []; // see-through meshes, sorted again as the player moves
const halves = { above: [], below: [] }; // meshes of the surface and of the mine under it
// Near things first: what they hide costs nothing then. The vertices of the blocks are in world coordinates, so three.js
// itself would not know which mesh is nearer.
const farAway = (item) => item.object.far ?? item.z;
renderer.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || a.material.id - b.material.id || farAway(a) - farAway(b) || a.id - b.id);
function measureBlocks() {
  for (const half of [halves.above, halves.below]) for (const mesh of half) if (mesh.visible && mesh.middle) mesh.far = mesh.geometry.boundingBox.distanceToPoint(sight.position) + mesh.middle.distanceTo(sight.position) / 2;
}
function blockMesh({ kind, geometry, centers, under }) {
  const mesh = new THREE.Mesh(geometry, materials[kind]);
  mesh.matrixAutoUpdate = false; // it never moves
  geometry.computeBoundingBox();
  mesh.middle = geometry.boundingBox.getCenter(new THREE.Vector3());
  mesh.receiveShadow = true;
  mesh.castShadow = kind !== "blend";
  if (kind === "cutout") mesh.customDepthMaterial = depth;
  if (kind === "blend") mesh.renderOrder = 1;
  if (kind === "blend") glass.push({ mesh, centers, eye: new THREE.Vector3(1e9, 0, 0) });
  halves[under ? "below" : "above"].push(mesh);
  return mesh;
}
world.group.add(...world.parts.map(blockMesh));
// Deep in the mine the surface is not drawn. Openings into dark cavities of the hills get black lids
// for that time; through the ones under the open sky the sky itself is seen.
const dark = world.mouths.filter(([, , , daylight]) => daylight < 12);
const lids = new THREE.InstancedMesh(new THREE.BoxGeometry(0.99, 0.99, 0.99), new THREE.MeshBasicMaterial({ color: 0x05060a }), dark.length);
dark.forEach(([x, y, z], i) => lids.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, y - 0.2, z)));
world.group.add(lids);
// The mine cannot be seen at the start: it is sent to the graphics card after the first picture, a few meshes per frame.
const later = halves.below.slice();
for (const mesh of later) mesh.visible = false;
const frustum = new THREE.Frustum(), seen = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 1.8);
function mouthInSight() {
  sight.updateMatrixWorld();
  frustum.setFromProjectionMatrix(seen.multiplyMatrices(sight.projectionMatrix, sight.matrixWorldInverse));
  return world.mouths.some(([a, b, c]) => { ball.center.set(a, b, c); return frustum.intersectsSphere(ball); });
}
function showHalves() {
  if (later.length && renderer.info.render.frame > 2) { later.splice(0, 4); halves.open = undefined; renderer.shadowMap.needsUpdate = true; }
  const { x, y, z } = sight.position;
  const near = world.mouths.some(([a, b, c]) => Math.hypot(a - x, b - y, c - z) < 18), deep = world.under(x, y, z) && !near;
  if (halves.deep !== deep) {
    halves.deep = deep;
    for (const mesh of halves.above) mesh.visible = !deep;
    lids.visible = deep;
    renderer.shadowMap.needsUpdate = true;
  }
  // And up here the mine is drawn only where one can look into it. Shadows are always drawn of everything.
  const open = y < 50 || renderer.shadowMap.needsUpdate || mouthInSight();
  if (halves.open === open) return;
  halves.open = open;
  for (const mesh of halves.below) mesh.visible = open && !later.includes(mesh);
}
world.group.add(...await buildBanners({ banners: data.banners, world, textures: TEXTURES }));
world.group.add(await createEffects({ effects: world.effects, texturesBase: TEXTURES, image }));
// Blocks that change: one group per state, only the current one is shown.
for (const block of world.dynamic.values()) {
  for (const [name, state] of Object.entries(block.states)) {
    state.group = new THREE.Group();
    state.group.add(...state.parts.map(blockMesh));
    state.group.visible = name === block.state;
    world.group.add(state.group);
  }
}
// Puts other blocks into the world: [{ at: [x, y, z], to: a state of world.change }].
const patches = new Map();
function changeBlocks(list) {
  for (const { key, parts } of world.change(list)) {
    for (const mesh of patches.get(key) ?? []) {
      mesh.removeFromParent(); mesh.geometry.dispose();
      for (const group of [halves.above, halves.below]) { const i = group.indexOf(mesh); if (i >= 0) group.splice(i, 1); }
      const i = glass.findIndex((pane) => pane.mesh === mesh); if (i >= 0) glass.splice(i, 1);
    }
    const meshes = parts.map(blockMesh);
    patches.set(key, meshes);
    if (meshes.length) world.group.add(...meshes);
  }
  halves.deep = halves.open = undefined; // decide again what is drawn
  renderer.shadowMap.needsUpdate = true;
}
scene.add(world.group);
sky.setHeights(world.heights);
sky.onShadowsNeeded(aimSun);

// Fits the sun's shadow camera around the whole world and redraws the shadows.
function aimSun() {
  const { lo, hi } = world.bounds;
  const middle = new THREE.Vector3(...lo).add(new THREE.Vector3(...hi)).multiplyScalar(0.5);
  sun.target.position.copy(middle);
  sun.position.copy(middle).addScaledVector(light.uSunDir.value, 120);
  const cam = sun.shadow.camera;
  cam.position.copy(sun.position);
  cam.lookAt(middle);
  cam.updateMatrixWorld();
  const box = new THREE.Box3();
  for (let i = 0; i < 8; i += 1) {
    box.expandByPoint(new THREE.Vector3(i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]).applyMatrix4(cam.matrixWorldInverse));
  }
  Object.assign(cam, { left: box.min.x, right: box.max.x, bottom: box.min.y, top: box.max.y, near: -box.max.z, far: -box.min.z });
  cam.updateProjectionMatrix();
  renderer.shadowMap.needsUpdate = true;
}

// ---- The player ----
const touch = createTouch(document.querySelector("#touch-ui"), {
  look(dx, dy) {
    player.yaw -= dx * 0.005;
    player.pitch = Math.max(-1.5, Math.min(1.5, player.pitch - dy * 0.005));
  },
  tap: tapWorld,
  jump: () => player.tapJump(),
  pause: () => gui.open("pause"),
  chat: () => game.openChat?.(""),
  view: () => game.view?.cycle(), // src/features/view.js
  map: () => gui.open("map") // src/features/overview.js
}, { chat: t("chat.title"), pause: t("menu.game"), view: pick({ en: "Camera view", ru: "Вид камеры" }), map: pick({ en: "Island map", ru: "Карта острова" }) });
const player = createPlayer({
  camera, keys, touch, world,
  on: {
    active: () => playing(),
    tick: () => runAll(game.ticks),
    jumped() { progress.stats.jumps += 1; if (progress.stats.jumps >= 50) gui.award("jumps"); },
    fell() {
      respawn();
      progress.stats.falls += 1;
      gui.chat(t("chat.void", t("chat.player")));
      gui.award("void");
    },
    flying(on) { touch.setFlying(on); },
    landed: (height, block) => emit("landed", height, block),
    splash: (speed) => emit("splash", speed),
    gliding: (on) => emit("gliding", on),
    dismounted: (vehicle) => emit("dismounted", vehicle)
  }
});
// The border of the world for whoever flies: a little way round the island and over it, and not below it, where there is
// nothing but the dark side of the rock. Inside the mine one flies freely.
{
  const { lo, hi } = world.bounds, ROUND = 14, OVER = 18, BELOW = 42;
  let told = -Infinity;
  const ground = (x, y, z) => { for (let h = Math.round(y); h > y - 6; h -= 1) if (world.solidAt(Math.round(x), h, Math.round(z))) return true; return false; };
  player.border = (pos, vel) => {
    const [x, y, z] = [pos.x + vel.x, pos.y + vel.y, pos.z + vel.z], before = [vel.x, vel.y, vel.z].join();
    if (x < lo[0] - ROUND) vel.x = Math.max(vel.x, 0.2); else if (x > hi[0] + ROUND) vel.x = Math.min(vel.x, -0.2);
    if (z < lo[2] - ROUND) vel.z = Math.max(vel.z, 0.2); else if (z > hi[2] + ROUND) vel.z = Math.min(vel.z, -0.2);
    if (y > hi[1] + OVER) vel.y = Math.min(vel.y, -0.1);
    if (y < BELOW && !world.under(pos.x, pos.y, pos.z) && !world.under(x, y, z) && !ground(x, y, z)) vel.y = Math.max(vel.y, y < BELOW - 1 ? 0.5 : 0);
    if (before === [vel.x, vel.y, vel.z].join() || performance.now() - told < 6000) return;
    told = performance.now();
    gui.actionBar(t("chat.border"));
  };
}
const playing = () => (controls.isLocked || player.touchActive || gui.box.open) && !menuOpen; // the world does not wait for whoever types
function respawn() { player.place(...SPAWN.feet); }
// Yaw as in the game: 0 = south, 90 = west, 180 = north.
function face(yaw, pitch = 0) {
  player.yaw = THREE.MathUtils.degToRad(180 - yaw);
  player.pitch = THREE.MathUtils.degToRad(-pitch);
  camera.rotation.set(player.pitch, player.yaw, 0, "YXZ");
}
respawn();
face(SPAWN.yaw);

// ---- Panels, things that can be used, and the features ----
const reader = createReader({
  camera, renderer, sections: SECTIONS, touch: IS_TOUCH, sees: world.sees, opaqueAt: world.opaqueAt,
  hooks: {
    // As with every screen of the game, reading frees the cursor and closing takes it back.
    onToggle(id) { if (id) releasePointer(); else if (!player.touchActive && !gui.screen) capturePointer(); },
    onPages: (count) => touch.setReading(count), // 0 = closed
    onPage(id, project) { emit("read", id, project); gui.pageRead(id, project); },
    openLink: gui.openLink,
    click: (volume, pitch) => audio.ui(pitch > 1 ? "page" : "click"), // turning a page is higher than a press
    sight: () => sight
  }
});
scene.add(reader.root);
const interact = createInteraction({ camera, world, touch: IS_TOUCH, sight: () => sight });
scene.add(interact.outline);

// A mistake in one feature must not stop the others or the picture; it is told once.
const failed = new Set();
function runAll(fns, ...args) {
  for (const fn of fns) {
    try { fn(...args); } catch (error) { if (!failed.has(fn)) { failed.add(fn); console.error(error); } }
  }
}
const listeners = new Map();
function emit(name, ...args) { for (const fn of listeners.get(name) ?? []) fn(...args); }

const game = {
  scene, camera, renderer, world, sky, sun, materials, audio, gui, touch, player, reader, interact, keys, festive, portfolio,
  isTouch: IS_TOUCH, sections: SECTIONS, textures: TEXTURES, models: createItems({ renderer, world, materials, texturesBase: TEXTURES }),
  ticks: new Set(), frames: new Set(),
  onTick(fn) { game.ticks.add(fn); return () => game.ticks.delete(fn); }, // 20 times a second while the visitor plays
  onFrame(fn) { game.frames.add(fn); return () => game.frames.delete(fn); }, // fn(seconds since the last frame, seconds since the start)
  // what features tell each other: snowball(at) where one has landed, bang(at) something loud, travelled(warp)
  // landed(height, block), splash(speed), gliding(on), dismounted(vehicle), read(section, project), entered(), left() to the title screen
  on(name, fn) { if (!listeners.has(name)) listeners.set(name, new Set()); listeners.get(name).add(fn); },
  // touched(target): a creature, a thing or a block has been used; entered(), used(item), slot(item), gamemode(mode), key(code, event): a key nothing else has taken
  // died(cause), respawned(): src/features/health.js
  emit, playing, respawn, face, showCard: () => showCard(true), selectSlot: (index) => selectSlot(index),
  get slot() { return selected; }, // the slot in the hand
  get sight() { return sight; }, // the camera of the picture; `camera` stays the eyes
  // Puts a thing into the first free slot; false if there is none.
  addToHotbar(item) {
    const bar = ownThings?.items ?? HOTBAR, slot = bar.findIndex((other, i) => !other && i < 8);
    if (slot < 0) return false;
    bar[slot] = item;
    gui.buildHotbar(HOTBAR, pressSlot);
    gui.selectSlot(selected);
    return true;
  },
  // A mini-game brings its own nine slots, as on any server; null gives the visitor's things back.
  lendHotbar(items, slot = 0) {
    if (!items && !ownThings) return;
    ownThings ??= { items: HOTBAR.slice(), selected };
    const next = items ?? ownThings.items;
    for (let i = 0; i < HOTBAR.length; i += 1) HOTBAR[i] = next[i];
    selected = items ? slot : ownThings.selected;
    if (!items) ownThings = null;
    gui.hideCard();
    gui.buildHotbar(HOTBAR, pressSlot);
    gui.selectSlot(selected);
    emit("slot", HOTBAR[selected]);
  },
  // /kill, lava, fire: the screen everybody knows, then the spawn, or { feet, yaw } (src/features/health.js: the last safe place).
  die(cause = "death.kill", back = null) { dead = back ?? true; gui.cause = cause; audio.play("hurt"); gui.chat(t(cause, t("chat.player"))); gui.open("death"); emit("died", cause); },
  open: (section, project) => { if (reader.open !== section || project) reader.toggle(section, project); },
  close: () => reader.close(),
  warp(feet, yaw, pitch = 0) {
    player.place(...feet);
    for (let up = 0.5; player.stuck() && up < 4; up += 0.5) player.place(feet[0], feet[1] + up, feet[2]); // never inside a block
    if (yaw !== undefined) face(yaw, pitch);
  },
  // Puts a changing block (data.dynamic) into one of its states.
  setBlock(id, name) {
    const before = world.dynamic.get(id)?.state, block = world.setState(id, name);
    if (!block || before === name) return;
    block.states[before].group.visible = false;
    block.states[name].group.visible = true;
    renderer.shadowMap.needsUpdate = true;
  },
  changeBlocks,
  blocks: createBlocks({ world, materials, group: world.group }),
  // A mesh of a feature that hangs in the world; on the surface it is hidden together with it.
  hang(mesh, y = mesh.position.y) { if (y > 47) { halves.above.push(mesh); halves.deep = undefined; } world.group.add(mesh); return mesh; },
  // Degrees on top of the usual view, or off it: through a telescope the hand is as steady as without.
  widen(degrees) { widened = degrees; fitCamera(); controls.pointerSpeed = degrees < 0 ? camera.fov / (camera.fov - degrees) : 1; },
  now: () => Date.now(), // the clock of the world; checks set it to New Year's Eve
  capturePointer, releasePointer
};
for (const feature of features) await feature(game);
const place = stay(game); // where the visitor was before a reload
gui.contactTrip(() => game.travel?.to("tower")); // the contact room, from the menu

onChange("shaders", (mode) => { pixelScale = 1; frames.before = 0; setQuality(QUALITY[mode] ? mode : IS_TOUCH ? "fast" : "fancy"); });
onChange("snow", (kind) => { sky.snow.visible = kind !== "off"; sky.snow.material.uniforms.uAmount.value = kind === "heavy" ? 1 : 0; });
let started = false;
onChange("time", (time) => { sky.setNight(time === "night", !started); started = true; });
loading.tick();

// ---------- Entering and leaving the world ----------

playerView = camera.quaternion.clone();

// "Singleplayer" on the title screen and "Back to Game" in the menus.
function play() {
  if (!ready) return;
  const fromTitle = gui.atTitle;
  if (fromTitle && game.askName?.(play)) { audio.unlock(); return; }
  gui.close();
  audio.unlock();
  if (fromTitle) {
    camera.quaternion.copy(playerView);
    playerView = null;
    enterWorld();
  }
  if (IS_TOUCH) fullScreenOnce();
  if (!IS_TOUCH && !reader.open) capturePointer();
}
// From the title screen, or straight from the reload into the place where the visitor was.
function enterWorld() {
  camera.position.set(player.pos.x, player.pos.y + EYE_HEIGHT, player.pos.z);
  audio.startMusic("game");
  if (IS_TOUCH) enterTouchMode();
  reader.preload();
  emit("entered");
}
// After a reload: the place, and the game menu as after Esc; "Back to Game" goes on. Only for whoever has a name,
// so that a new browser still meets the question about it first, and not for whoever left for the simple view: they
// meet the title screen's question again, the simple view first.
function resume() {
  if (!place.saved || !who.name || !gui.atTitle || lastChoice() === "simple") return false;
  gui.close();
  playerView = null;
  place.put(place.saved);
  enterWorld();
  gui.open("pause");
  return true;
}

// gui.js calls this whenever a menu or the title screen opens, and with null when the game goes on.
let dead = false;
function screenChanged(name) {
  menuOpen = name !== null;
  if (!ready) return;
  if (!name && dead) {
    const back = dead;
    dead = false;
    if (back.feet) game.warp(back.feet, back.yaw); else { respawn(); face(SPAWN.yaw); }
    emit("respawned");
  }
  if (name === "title" && !playerView) { // not when a menu goes back to the title screen
    playerView = camera.quaternion.clone();
    reader.close();
    audio.startMusic("title");
    emit("left");
  }
  if (menuOpen) releasePointer();
}

function releaseKeys() {
  keys.clear();
  player.sprintLatch = false;
}

// After Esc the browser refuses the pointer for more than a second, and a lock that
// starts while Esc is still down is undone at once.
let lockAfter = 0, lockTimer = 0;
function capturePointer() {
  clearTimeout(lockTimer);
  lockTimer = setTimeout(() => {
    if (!gui.screen && !reader.open && !controls.isLocked) canvas.requestPointerLock?.()?.catch?.(() => {});
  }, lockAfter - performance.now());
}
let released = false; // the pointer was given back by us, not by the visitor's Esc
function releasePointer() {
  releaseKeys();
  if (!document.pointerLockElement) return;
  released = true;
  document.exitPointerLock();
}
document.addEventListener("pointerlockerror", () => { if (!gui.screen) gui.actionBar(t("bar.resume"), true); });
controls.addEventListener("lock", () => { if (gui.screen) releasePointer(); else gui.actionBar(""); });
controls.addEventListener("unlock", () => {
  releaseKeys();
  if (released) { released = false; return; }
  lockAfter = performance.now() + 1350;
  if (reader.open && document.hasFocus()) { // Esc closes the panel first, as it does with any screen of the game
    reader.close();
    gui.actionBar(t("bar.resume"), true);
  } else {
    gui.open("pause");
  }
});
window.addEventListener("blur", releaseKeys);
// The chat frees the cursor like any screen, but the world goes on.
gui.box.changed = (open, again) => {
  if (open) { releasePointer(); if (IS_TOUCH) touch.stop(); } else if (again && !IS_TOUCH) capturePointer();
  // A window that got smaller while one typed, and not because of the keys: once they are gone, the picture fits it.
  if (!open && IS_TOUCH) setTimeout(() => { if (!gui.box.open && (window.innerWidth !== view.width || window.innerHeight !== view.height)) window.dispatchEvent(new Event("resize")); }, 1000);
};
document.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });

// ---------- Hotbar ----------

// { icon, label(), use(), hold } and, for what needs explaining, card() -> { text, hint } and action() -> the word on
// the phone's button. As in the game: 1-9, the wheel or a tap on a slot takes a thing into the hand at once and shows
// its name, the right button uses it; a phone has a button over the hotbar for that. The first time a thing is taken
// its card says what it is for. Things with `hold` stay in the hand and work with either mouse button or a tap on the
// world: use(at) gets the place on the screen that was tapped; first(target) says what they are meant for rather than
// for a click: a snowball goes into a face. `instant` ones work on the press itself: the "..." of phones and what
// mini-games lend. Nine slots as in the game: the sections on the left, the toys and the compass with all the other
// places on the right, and what is free between them is for things the visitor gets.
const HOTBAR = Array(9).fill(undefined);
game.warpItems.forEach((item, i) => { HOTBAR[i] = item; });
[...(game.items ?? []), game.compass].forEach((item, i, all) => { HOTBAR[9 - all.length + i] = item; });
let selected = 0;
let ownThings = null; // the visitor's hotbar while a mini-game has lent another one
gui.buildHotbar(HOTBAR, pressSlot);
gui.selectSlot(0);
game.hotbar = HOTBAR;
game.held = () => HOTBAR[selected];

const explained = new Set(); // things whose card has been shown on this page
function selectSlot(index) {
  selected = index;
  gui.selectSlot(index);
  showCard();
  emit("slot", HOTBAR[index]);
}
// full: the whole card even for a thing that has been explained, as after a teleport.
function showCard(full = false) {
  const item = HOTBAR[selected], card = item?.card?.();
  if (card && (full || !explained.has(item))) { explained.add(item); gui.card(item.label(), card.text, card.hint, 4500); } else { gui.hideCard(); gui.showItemName(item?.label() ?? ""); }
}
// A tap on a slot takes the thing into the hand; on a phone a second tap on the slot already in the hand uses it.
function pressSlot(index, tapped = IS_TOUCH) {
  if (gui.screen) return;
  const item = HOTBAR[index];
  if (item?.instant || (tapped && index === selected && item && !item.hold && item.action)) useSlot(index); else selectSlot(index);
}
function useSlot(index, at) {
  if (gui.screen || !HOTBAR[index]) return;
  HOTBAR[index].use(at);
  hand.swing();
  emit("used", HOTBAR[index]);
}

// The thing in the hand.
const hand = createHand({ camera, items: game.models, drawSkin, lightAt: world.lightAt, light });
game.inHand = (item) => { const icon = typeof item?.icon === "function" ? item.icon() : item?.icon; return icon ? { icon } : item?.block ? { block: item.block, state: item.state?.() } : null; };
game.on("slot", (item) => hand.take(game.inHand(item)));
game.on("swing", (used) => hand.swing(used));
hand.take(game.inHand(HOTBAR[selected]));

// ---------- Mouse ----------

const screenPoint = (x, y) => new THREE.Vector2((x / window.innerWidth) * 2 - 1, 1 - (y / window.innerHeight) * 2);
let lockedClick = false; // the mouse button went down while the pointer was locked
let freeCursor = null; // where the cursor is while the pointer is not locked
canvas.addEventListener("pointermove", (event) => {
  freeCursor = event.pointerType === "mouse" ? screenPoint(event.clientX, event.clientY) : null;
});
canvas.addEventListener("mousedown", (event) => {
  lockedClick = controls.isLocked || player.touchActive;
  if (!lockedClick || menuOpen) return;
  // What is under the crosshair comes first, for either button; then the right one uses the held item.
  if (useAt(undefined, event.button)) return;
  if (!player.touchActive && game.creative?.press(event.button)) return; // building by hand on the plot: every button has its job
  if (HOTBAR[selected]?.hold || event.button === 2) useSlot(selected);
});
canvas.addEventListener("click", (event) => {
  if (gui.screen || player.touchActive || lockedClick || useAt(screenPoint(event.clientX, event.clientY), 0)) return;
  if (reader.open) reader.close(); // a click beside the panel
  else capturePointer();
});

// Uses what is at a place on the screen, the crosshair by default. Returns whether there was something. button: of the
// mouse, none for a finger; a target with a button of its own (a seat: the right one) lets the other one pass.
function useAt(at, button) {
  if (reader.use(at)) return true;
  if (reader.open) return false;
  const found = interact.hit(at);
  if (!found.target || (found.target.button !== undefined && button !== undefined && button !== found.target.button)) return false;
  if (HOTBAR[selected]?.hold && HOTBAR[selected].first?.(found.target)) { useSlot(selected, at); return true; }
  gui.hideCard(); // of the slot; what has been used may show one of its own
  found.target.use(found);
  hand.swing();
  emit("touched", found.target);
  return true;
}

// The wheel turns the pages of an open panel, otherwise it moves along the hotbar.
let wheelSum = 0; // trackpads send many small steps
window.addEventListener("wheel", (event) => {
  if (gui.screen || gui.box.open) return;
  // In the music room the wheel scrolls the player's list of tracks (src/radio.js) instead of the hotbar.
  if (controls.isLocked && game.wheel?.(event.deltaY * (event.deltaMode ? 40 : 1))) { wheelSum = 0; return; }
  wheelSum += event.deltaY * (event.deltaMode ? 40 : 1);
  if (Math.abs(wheelSum) < 50) return;
  const step = Math.sign(wheelSum);
  wheelSum = 0;
  if (reader.open) reader.turn(step);
  else if (controls.isLocked) selectSlot((selected + step + HOTBAR.length) % HOTBAR.length);
}, { passive: true });

// ---------- Keys ----------

const MENU_KEYS = { KeyL: "advancements", KeyH: "controls", KeyE: "compass", KeyM: "map" };
let lastForwardTap = 0;
window.addEventListener("keydown", (event) => {
  const { code } = event;
  if (gui.box.open) { // everything else is typed into the chat
    if (code === "Escape") { event.preventDefault(); lockAfter = Math.max(lockAfter, performance.now() + 300); gui.box.escape(); } else if (event.target === document.body) gui.box.refocus();
    return;
  }
  if (gui.screen) {
    // Esc goes back one screen, and so does the key that has opened it.
    const typing = event.target?.tagName === "INPUT";
    if (!event.repeat && gui.screen !== "title" && (code === "Escape" || MENU_KEYS[code] === gui.screen || (code === "KeyE" && gui.screen === "blocks" && !typing))) {
      event.preventDefault();
      lockAfter = Math.max(lockAfter, performance.now() + 300);
      gui.back();
    }
    return;
  }
  syncModifiers(event);
  // Whoever sprints with Ctrl presses the other keys of the game with it held; none of that is meant for the browser.
  const sprinting = controls.isLocked && event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey && !/^(Key[CRV]|Minus|Equal|Digit0)$/.test(code);
  const command = !sprinting && (event.ctrlKey || event.metaKey || event.altKey);
  if (code === "F11" && document.documentElement.requestFullscreen) { event.preventDefault(); if (!event.repeat) fullScreen(); return; }
  if (controls.isLocked && !command && !/^F\d/.test(code)) event.preventDefault();
  if (sprinting && /^Control/.test(code) && !event.repeat && !ctrlTold && !document.fullscreenElement) { ctrlTold = true; gui.actionBar(t("bar.ctrl")); }
  if (event.metaKey) return; // with Cmd held, a Mac never reports the key going up
  keys.add(code);
  if (event.repeat) return;

  if (code === "Escape") {
    lockAfter = Math.max(lockAfter, performance.now() + 300);
    if (reader.open) reader.close(); else gui.open("pause");
  } else if (code === "KeyE" && reader.open) {
    reader.close();
  } else if (reader.open && (code === "ArrowRight" || code === "ArrowLeft")) {
    reader.turn(code === "ArrowRight" ? 1 : -1);
  } else if (code === "KeyW") {
    const now = performance.now();
    if (now - lastForwardTap < 280) player.sprintLatch = true;
    lastForwardTap = now;
  } else if (code === "Space") {
    if (playing()) { player.wantJump = true; player.tapJump(); }
  } else if (command) {
    // not a shortcut of ours
  } else if (/^Digit[1-9]$/.test(code)) {
    const index = Number(code.at(-1)) - 1;
    if (index < HOTBAR.length) pressSlot(index, false);
  } else if (MENU_KEYS[code]) {
    if (!(code === "KeyE" && game.creative?.inventory())) gui.open(MENU_KEYS[code]); // on the plot E opens the blocks
  } else if (code === "KeyN") {
    toggleSound();
  } else {
    emit("key", code, event);
  }
});
window.addEventListener("keyup", (event) => {
  keys.delete(event.code);
  syncModifiers(event);
  if (event.key === "Meta") releaseKeys();
  if (event.code === "KeyW") player.sprintLatch = false; // release ends the sprint, as in the game
});
// ---------- Ctrl+W ----------
// W with Ctrl is how one sprints in the game, and how one closes a tab. Outside full screen the browser keeps that
// shortcut for itself: all a page can do is to ask first. In full screen Chrome and Edge leave the keys to the game,
// Esc as well: it opens the menu, and only a long press leaves full screen.
let ctrlTold = false;
// A reload is not asked about: the place is kept (src/stay.js).
let reloading = false;
window.addEventListener("keydown", (event) => {
  if (event.code !== "F5" && !((event.ctrlKey || event.metaKey) && event.code === "KeyR")) return;
  if (game.view?.takes(event)) return; // F5 while one plays changes the view (src/features/view.js)
  reloading = true;
  setTimeout(() => { reloading = false; }, 1000); // a reload that did not happen does not turn off the Ctrl+W question
}, true);
window.addEventListener("beforeunload", (event) => { if (controls.isLocked && !reloading) { event.preventDefault(); event.returnValue = true; } });
async function fullScreen(on = !document.fullscreenElement) {
  try {
    if (!on) { await document.exitFullscreen(); return; }
    await document.documentElement.requestFullscreen({ navigationUI: "hide" });
    await navigator.keyboard?.lock?.(["KeyW", "KeyT", "KeyN", "Tab", "Escape"]);
  } catch { /* the browser does not want to */ }
}
document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement) navigator.keyboard?.unlock?.(); gui.fullScreenChanged(); });

// N silences everything, and brings it back as loud as it was (M opens the map, src/features/overview.js). The sliders of the options show it.
let loud = null;
function toggleSound() {
  const on = settings.music > 0 || settings.sound > 0;
  if (on) loud = { music: settings.music, sound: settings.sound };
  for (const key of ["music", "sound"]) setSetting(key, on ? 0 : loud?.[key] ?? 0.5);
  gui.showItemName(t(on ? "item.sound.off" : "item.sound.on"));
}
if (audio.muted) { setSetting("music", 0); setSetting("sound", 0); audio.setMuted(false); } // from the time of the button with the note
// The browser can swallow the release of Ctrl or Shift, so trust the flags of every event.
function syncModifiers(event) {
  if (!event.ctrlKey) { keys.delete("ControlLeft"); keys.delete("ControlRight"); }
  if (!event.shiftKey) { keys.delete("ShiftLeft"); keys.delete("ShiftRight"); }
}

// ---------- Touch ----------

function enterTouchMode() {
  player.touchActive = true;
  const e = new THREE.Euler().setFromQuaternion(camera.quaternion, "YXZ");
  player.yaw = e.y; player.pitch = e.x;
  touch.show();
}
// Hides the browser's bars on Android; iPhones do not allow it. Only a tap may ask for it.
let fullAsked = false;
game.on("left", () => { fullAsked = false; }); // the next start from the title asks again, as before
function fullScreenOnce() {
  if (fullAsked) return;
  fullAsked = true;
  document.documentElement.requestFullscreen?.({ navigationUI: "hide" })?.catch(() => {});
}
// A finger is wider than a thing far away, so the rays around the touched point count as well.
function tapWorld(x, y) {
  if (reader.open) { if (!useAt(screenPoint(x, y))) reader.close(); return; }
  for (const [dx, dy] of [[0, 0], [16, 0], [-16, 0], [0, 16], [0, -16]]) if (useAt(screenPoint(x + dx, y + dy))) return;
  if (HOTBAR[selected]?.hold) useSlot(selected, screenPoint(x, y)); // a tap on nothing throws the snowball in the hand
}

// "Details" in the server list: the project's page in the world.
function showProject(index) {
  if (!ready) return;
  if (gui.atTitle || gui.screen) play();
  reader.close();
  game.open("projects", portfolio.projects[index].slug);
}

// ---------- Picture quality ----------

function setQuality(name) {
  quality = name;
  const { shadow } = QUALITY[name];
  light.uFine.value = name === "fancy" ? 1 : 0;
  sun.castShadow = renderer.shadowMap.enabled = true;
  if (sun.shadow.mapSize.x !== shadow) {
    sun.shadow.mapSize.set(shadow, shadow);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  }
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  renderer.shadowMap.needsUpdate = true;
  fitPixels();
}
function fitPixels() {
  const { width: w, height: h } = view;
  const limit = Math.sqrt(QUALITY[quality].pixels / (w * h));
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2, limit) * pixelScale);
  renderer.setSize(w, h);
  if (reader.open) reader.refit(); // the panel fits the pixels of the picture
}
window.addEventListener("resize", () => { if (measureView()) { fitCamera(); fitPixels(); } });

// A phone takes the graphics memory away from a page in the background. three.js sends everything again when it gives
// it back; the shadows are drawn on demand only. If nothing comes back, the page starts anew.
let blind = 0, blindTimer = 0;
canvas.addEventListener("webglcontextlost", () => {
  blind = 0;
  clearInterval(blindTimer);
  blindTimer = setInterval(() => { if (!document.hidden && (blind += 1) > 8) { clearInterval(blindTimer); window.location.reload(); } }, 1000);
});
canvas.addEventListener("webglcontextrestored", () => { clearInterval(blindTimer); renderer.shadowMap.needsUpdate = true; });

// "Auto" starts from the kind of device and steps down while frames are slow. If that was of no use, the sharp picture
// comes back: a phone that saves its battery shows 30 pictures a second, however little work they are.
function watchFrameRate(seconds) {
  if (settings.shaders !== "auto" || document.hidden || frames.before < 0 || seconds > 1) return;
  if (reader.open) { frames.time = frames.count = 0; return; } // the page would be set anew under the reader's finger
  frames.time += seconds; frames.count += 1;
  if (frames.time < 4) return;
  const fps = frames.count / frames.time;
  frames.time = frames.count = 0;
  if (fps > 38 || !frames.warm) { frames.warm = true; return; }
  frames.warm = false; // let the next setting settle before judging it
  frames.before ||= fps;
  if (pixelScale > 0.75) { pixelScale -= 0.25; fitPixels(); }
  else if (quality === "fancy") setQuality("fast");
  else if (pixelScale > 0.5) { pixelScale = 0.5; fitPixels(); }
  else {
    if (fps < frames.before * 1.15) { pixelScale = 1; setQuality(IS_TOUCH ? "fast" : "fancy"); }
    frames.before = -1; // that was the last word
  }
}

// ---------- Every frame ----------

// The title screen's panorama: a slow flight around the island, starting on its sunny side.
const CALM = window.matchMedia("(prefers-reduced-motion: reduce)"); // then it stands still
function titleCamera(now) {
  const time = CALM.matches ? 0 : now;
  const angle = 0.8 + time * 0.03, distance = camera.aspect < 1 ? 100 : 84;
  camera.position.set(Math.cos(angle) * distance, 78 + Math.sin(time * 0.1) * 3, Math.sin(angle) * distance);
  camera.lookAt(0, 60, 0);
}

let pointedAt = null;
function point() {
  // Where the visitor points: the crosshair, the free cursor, or nowhere while a menu is open.
  const at = gui.screen || player.touchActive ? null : controls.isLocked || gui.box.open ? undefined : freeCursor;
  const onPanel = reader.update(delta, at);
  const found = at === null || reader.open ? null : interact.hit(at);
  const target = found?.target ?? null;
  if (target !== pointedAt) { pointedAt = target; if (target?.label) gui.showItemName(target.label()); target?.point?.(); }
  interact.showOutline(at === undefined ? found?.block : null, target?.reach);
  crosshair.classList.toggle("interact", Boolean(onPanel || target) && at === undefined);
  canvas.style.cursor = (onPanel || target) && at ? "pointer" : "";
}

const clock = new THREE.Clock();
const rayColor = new THREE.Color();
let delta = 0;
const rotate = createRotate(IS_TOUCH);
function animate() {
  requestAnimationFrame(animate); // first of all, so that a mistake does not stop the world
  rotate.update(!gui.atTitle);
  const seconds = clock.getDelta();
  delta = Math.min(seconds, 0.05);
  const time = clock.elapsedTime;
  watchFrameRate(seconds); // before the picture: a canvas that changes its size is empty until something is drawn
  if (gui.atTitle) titleCamera(time); else player.update(delta);
  sight = (!gui.atTitle && !reader.open && game.view?.place(delta)) || camera;
  runAll(game.frames, delta, time);
  hand.update(delta, !gui.atTitle && !reader.open && !player.noclip && sight === camera && !game.view?.bare, player.onGround && game.playing() ? Math.hypot(player.vel.x, player.vel.z) * 20 : 0);
  game.blocks.update(delta);
  reader.root.visible = !gui.atTitle; // name tags are drawn over everything
  point();
  sky.update(delta, world.lightAt(camera.position.x, camera.position.y, camera.position.z)[0]);
  showHalves();
  measureBlocks();
  for (const pane of glass) if (pane.mesh.visible && pane.eye.distanceToSquared(sight.position) > 1) {
    pane.eye.copy(sight.position);
    sortFarToNear(pane.mesh.geometry, pane.centers, pane.eye);
  }
  renderer.info.reset();
  const { samples, rays } = QUALITY[quality];
  postFx(scene, sight, { samples, rays, sunDir: light.uSunDir.value, rayColor: rayColor.copy(light.uSunColor.value).multiplyScalar(0.3) });
  // Layer 1 (panels and name tags) goes on top, untouched by light, fog and tone curve.
  if (!gui.atTitle) {
    renderer.autoClear = false;
    renderer.clearDepth();
    sight.layers.set(1);
    renderer.render(scene, sight);
    sight.layers.set(0);
    hand.draw(renderer);
    renderer.autoClear = true;
  }
}

ready = true;
audio.music.festive = festive;
audio.startMusic("title"); // heard from the first click on
gui.worldReady();
audio.warm();
resume();
loading.finish();
// For inspection and automated checks.
window.__voxel = {
  game, scene, camera, controls, player, keys, gui, world, reader, interact, HOTBAR, useSlot,
  physicsTick: player.tick,
  setDay: (day = true) => setSetting("time", day ? "day" : "night"),
  stats: () => ({ quality, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ratio: renderer.getPixelRatio() }),
  importedInfo: () => ({ spawn: new THREE.Vector3(SPAWN.feet[0], SPAWN.feet[1] + EYE_HEIGHT, SPAWN.feet[2]) }),
  openHologram: (id) => reader.toggle(id), closeHologram: () => reader.close()
};
animate();
