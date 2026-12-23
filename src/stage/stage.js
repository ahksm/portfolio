// The stage: one fixed picture that fills the window, him in the middle, a world round him for every section. This file ties
// the parts together; src/stage/boot.js decides whether it runs and shows the loader until it can.
//
// A SECTION is one file in src/stage/sections/, loaded when it is wanted (SECTIONS below). It exports:
//   id, palette, zero      its colours by day and without weight (src/stage/palettes.js)
//   look, zeroLook         what he is made of there (LOOK in src/stage/figure.js)
//   mist                   where the mist at the upper edge begins, if its own words stand there: 0 the middle .. 1 the edge
//   rocks                  how far (radians) he rocks to each side without weight, where words stand beside him; without it he turns right over
//   raised                 without weight his arms stay up, over words that stand still at his sides
//   words({ data, say })   { strip: { label, words: [..] }, listLabel, list: [names of the rows at the right] }
//   build(stage)           makes its things once, async; gives back:
//     group                a THREE.Object3D with everything it shows; the stage puts it into the world and takes it out again
//     nodes                words of its own at the edges, elements of class st-own
//     slots                how many places a full turn has: after one, the next section is named
//     feel                 how the wheel, a finger and the time wind it (FEEL in src/stage/input.js)
//     him                  { hint(), tap(), quiet }: what he says under the pointer and does when he is hit; quiet: a finger sees it anyway
//     size()               the window has another size, or may have since it was here last
//     ready                a promise: enough is loaded to be seen
//     enter(), leave()     its things come and go; after leave() it has LEAVE seconds of frames until its group is taken out
//     current              the row that is in front now
//     told(row)            what is read out when somebody turned to that row; without it its name
//     frame(dt)            once a frame: its own life
//     pose(zero, palette, time)   puts its things in place for a world: called twice a frame while the little window is open
//     glows()              [{ at, colour, power }]: things whose colour falls on him
//     targets(), hint(thing), tap(thing)   what the pointer can hit (mesh.userData.thing), what it says ({ text, pixel }), a click
//     go(row), openCurrent(row)   a row of the list was pressed: bring it to the front; pressed again: open it
//     place(slug)          the row of an address, or -1
//     dispose()
// What it gets, `stage`: camera, input.turn as turn, view, palette (the colours of this moment), data
// and say (the page's own words), figure, phone (a small window), finger (nothing to hover with), calm, first, hover, open(slug),
// strip, list (the words at the left that change, the rows at the right), ratio (pixels of the screen for one of the window), family (the face of the page), zero (0 or 1: which world), arrived(): something loaded has to be drawn, shatter(tint): he bursts and comes back,
// chip(pointer, tint, count): splinters fly from where he was hit.
import * as THREE from "three";
import { makeAddress } from "./address.js";
import { makeBackdrop } from "./backdrop.js";
import { makeBurst, makeShatter } from "./burst.js";
import { makeFigure } from "./figure.js";
import { makeInput } from "./input.js";
import { makePost } from "./post.js";
import { makeSheet } from "./sheet.js";
import { makeSnow } from "./snow.js";
import { blank, blendInto, read, SNOW } from "./palettes.js";
import { el, makeWords } from "./words.js";

const SECTIONS = {
  projects: () => import("./sections/projects.js"),
  skills: () => import("./sections/skills.js"),
  experience: () => import("./sections/experience.js"),
  about: () => import("./sections/about.js"),
  contact: () => import("./sections/contact.js")
};
const LEAVE = 0.5; // seconds a section gets to take its things away
const SLOPE = 0.6; // height of the picture at one unit from the eye: a lens of 33 degrees

// What fits into this window: on a computer he takes seven tenths of the height, on a phone he must fit its width and leave
// room for the words above and below him.
function viewOf(width, height) {
  const wide = width / height, narrow = wide <= 1.1, tall = Math.max(narrow ? 7.9 : 5.6, 3.35 / (0.86 * wide));
  return { width, height, wide, narrow, tall, far: tall / SLOPE, radius: narrow ? 2.15 : 3.05, rise: narrow ? 1.09 : 0.88, step: 98 * Math.PI / 180, front: narrow ? -1.6 : -1.15, cardScale: narrow ? 1.02 : 1, house: narrow ? 0.95 : 0.92 };
}

export async function makeStage({ root, data, say, lang, calm, phone, progress, onList, onPage, onFail }) {
  const canvas = el("canvas", { className: "st-canvas", attrs: { "aria-hidden": "true" } });
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
  renderer.info.autoReset = false;
  const scene = new THREE.Scene(), world = new THREE.Group(), camera = new THREE.PerspectiveCamera(33.4, 1, 0.5, 60); camera.layers.enable(1);
  scene.matrixAutoUpdate = false;
  const figure = makeFigure({ phone }), backdrop = makeBackdrop(), snow = makeSnow({ phone }), post = makePost({ phone });
  scene.add(backdrop.mesh, world, figure.mesh, snow.mesh);

  // ---------- What the parts share ----------
  const live = blank(), other = blank();
  const stage = {
    scene, world, camera, renderer, figure, data, say, lang, calm, phone, first: true, hover: null, view: viewOf(innerWidth, innerHeight), palette: live,
    get turn() { return input.turn; }, get input() { return input; }, get ratio() { return sharp; }, get family() { return getComputedStyle(root).fontFamily; },
    finger: matchMedia("(pointer: coarse)").matches, get strip() { return words.strip; }, get list() { return words.list; },
    open: (slug) => openProject(slug), shatter: (tint) => shatter(tint), chip: (at, tint, count) => splinters(at, tint, count), get zero() { return zeroAim; },
    arrived: () => { if (!sheet.open) wake(2.5); }
  };
  let section = null, made = null, leaving = [], zeroAim = 0, zero = 0, time = 0, over = false, peek = 0, peekAim = 0;
  let dead = false; // it was given up: nothing of it runs on behind the page
  const built = new Map(); // id -> { module, made }
  const bring = async (id) => { if (!built.has(id)) { const module = (await SECTIONS[id]()).default; built.set(id, { module, made: await module.build(stage) }); } return built.get(id); };

  root.append(canvas); root.tabIndex = -1; // the focus rests here when a sheet closes that a mouse has opened
  const input = makeInput(root, { busy: () => sheet.open !== null, onTap: tap, onMove: hover });
  const order = Object.keys(SECTIONS), following = (id) => order[(order.indexOf(id) + 1) % order.length];
  const words = makeWords(root, { say, lang, sections: order, face: figure.face, calm, on: { next: () => { words.links.get(following(section.id)).focus({ preventScroll: true }); go(following(section.id)); }, list: () => onList(section.id === "projects" ? null : section.id), section: (id) => { closeSheet(true); go(id); }, zero: weightless, peek: (yes) => { peekAim = yes ? 1 : 0; wake(); } } });
  const chip = el("p", { className: "st-chip", hidden: true, attrs: { "aria-hidden": "true" } }), pane = el("div", { className: "st-pane", attrs: { "aria-hidden": "true" } });
  root.append(chip, pane);
  const sheet = makeSheet(root, { say, data, photo, on: { close: () => closeSheet(), go: (slug) => { address.write(slug, { instead: true }); showProject(slug); } } });
  const address = makeAddress({ sections: Object.keys(SECTIONS), projects: data.projects.map(({ slug }) => slug), page: (id) => { if (!root.hidden) onPage(id); }, open: ({ section: id, project }) => { if (root.hidden) return; if (id !== section?.id) go(id, { write: false }); if (project) showProject(project); else hideSheet(); } });

  // ---------- The window ----------
  let ratio = 1, sharp = 1, level = 0, width = 0, height = 0; // sharp: the ratio before anything was given up for speed
  function size() {
    width = root.clientWidth || innerWidth; height = root.clientHeight || innerHeight;
    Object.assign(stage.view, viewOf(width, height));
    // Never more pixels than the picture gains from: about 3 million on a computer, 1.4 on a phone, fewer if it turns out slow (judge).
    ratio = Math.min(devicePixelRatio || 1, phone ? 1.75 : 2, Math.sqrt((phone ? 1.4e6 : 3e6) / (width * height)));
    sharp = Math.max(1, ratio);
    ratio = Math.max(ratio * [1, 0.85, 0.7][level], Math.min(ratio, 0.7));
    renderer.setPixelRatio(ratio); renderer.setSize(width, height, false);
    const [w, h] = [Math.round(width * ratio), Math.round(height * ratio)];
    post.size(w, h, Math.max(8, Math.round(height / 30)) * ratio);
    figure.uniforms.uCell.value = Math.max(2, Math.round(height / 190 * ratio)); backdrop.uniforms.uPixel.value = Math.max(1, ratio); backdrop.uniforms.uCell.value = post.uniforms.uCell.value;
    snow.uniforms.uPixels.value = h; snow.uniforms.uHigh.value = width / height; snow.uniforms.uTall.value = SLOPE;
    root.classList.toggle("thin", stage.view.narrow);
    camera.aspect = width / height; camera.fov = 2 * Math.atan(SLOPE / 2) * 180 / Math.PI; camera.updateProjectionMatrix();
    words.size(); made?.size?.(); post.uniforms.uWords.value.set(...words.edges()); wake();
  }

  // ---------- Colours ----------
  // A new world comes from the top behind a line of pixels; what has no line (light, cards, snow) is blended meanwhile.
  const CHANGE = 1.15, was = blank();
  let mixed = 1, dayRead = read(SNOW), nightRead = dayRead;
  function recolour(module) {
    turnColours();
    dayRead = read(module.palette); nightRead = read(module.zero);
    dress();
  }
  function turnColours() { blendInto(was, live, live, 0); mixed = calm ? 1 : 0; }
  const bars = [...document.querySelectorAll('meta[name="theme-color"]')].map((node) => [node, node.content]); // the browser's own bar on a phone
  // The page's own colours follow: the words turn into the opposite of what is behind them, or into the ink.
  let foot = null;
  function dress() {
    const now = zeroAim ? section.zero : section.palette; foot = () => { root.dataset.foot = now.blend; root.style.setProperty("--st-foot", now.ink); foot = null; };
    // The line of pixels is at the foot last: until then the words there stand in the old world and keep its colour.
    if (calm || !root.dataset.foot) foot();
    root.style.setProperty("--st-paper", now.paper); root.style.setProperty("--st-ink", now.ink); root.dataset.blend = now.blend; root.classList.toggle("zero", Boolean(zeroAim));
    for (const [node] of bars) node.content = now.paper;
  }
  const smooth = (k) => k * k * (3 - 2 * k);
  function colours(dt) {
    zero += Math.max(-dt / 1.1, Math.min(dt / 1.1, zeroAim - zero));
    const next = zeroAim ? nightRead : dayRead;
    mixed = Math.min(1, mixed + dt / CHANGE); blendInto(live, was, next, smooth(mixed));
    if (mixed > 0.92) foot?.();
  }
  function light(palette) {
    const u = figure.uniforms;
    u.uKey.value.copy(palette.key).multiplyScalar(palette.keyPower); u.uSky.value.copy(palette.sky); u.uGround.value.copy(palette.ground); u.uBack.value.copy(palette.back); u.uEdge.value.copy(palette.edge);
  }

  // ---------- From one section to the next ----------
  let going = 0, from = 0, named = false, telling = false; // where the wheel stood when it came; has the next one been named; is a row to be read out
  // What was brought to the front with the keys is read out once it is there; what only drifts past is not.
  function tellRow() {
    if (!telling || Math.abs(input.turn.aim - input.turn.at) > 0.12) return;
    telling = false; const i = made.current, name = made.told?.(i) ?? words.row(i)?.textContent; if (name) words.say(name);
  }
  async function go(id, { write = true, place = null, entrance = false } = {}) {
    if (section?.id === id && !entrance) { if (place !== null) input.jump(place); return; }
    const turn = ++going;
    if (write) address.write(id);
    if (section) root.dataset.words = "out"; // at the very first there is nothing to take away: all of them come together
    chip.hidden = true; stage.hover = null;
    const was = made, wasId = section?.id;
    was?.leave(); if (was) leaving = [...leaving.filter((one) => one.made !== was), { made: was, left: LEAVE }];
    // A section that cannot be fetched (the line is down, or the site was published anew meanwhile) is still in the page.
    const [next] = await Promise.all([bring(id).catch((error) => { console.warn(error); return null; }), was ? new Promise((done) => { setTimeout(done, LEAVE * 500); }) : null]);
    if (turn !== going) return;
    if (!next) { if (!section) throw new Error(`no section ${id}`); onPage(id, true); return; }
    if (!section) { section = next.module; recolour(section); blendInto(live, dayRead, nightRead, 0); mixed = 1; } else { recolour(next.module); section = next.module; dress(); }
    made = next.made; leaving = leaving.filter((one) => one.made !== made); if (made.group) world.add(made.group); root.dataset.section = id;
    input.feel(made.feel); input.jump(place ?? made.feel?.start ?? (made.feel?.snap || made.feel?.drift === 0 ? 0 : -0.16)); from = input.turn.aim; named = false; // it drifts to the front while one looks
    words.show(id, section.words(stage), (i) => { wake(); if (made.current === i) made.openCurrent(i); else { made.go(i); telling = true; } }, made.nodes);
    made.size?.();
    if (entrance) return;
    figure.change(zeroAim ? section.zeroLook : section.look, { seconds: calm ? 0 : 1.2 });
    made.enter(); figure.greet(2);
    setTimeout(() => { if (turn === going && !dead) { root.dataset.words = "in"; words.size(); } }, calm ? 0 : 420);
    words.say(say.sections[id]);
    wake(2.5);
  }
  function weightless() {
    zeroAim = zeroAim ? 0 : 1;
    words.weightless(Boolean(zeroAim)); turnColours(); dress();
    figure.change(zeroAim ? section.zeroLook : section.look, { seconds: calm ? 0 : 1.1 });
    wake(2.5);
  }

  // ---------- Projects ----------
  let pushed = false, keyed = false, byKeys = false; // byKeys: the last thing used was the keyboard; keyed: so was the sheet opened
  const onKey = () => { byKeys = true; }, onPointer = () => { byKeys = false; };
  addEventListener("keydown", onKey, true); addEventListener("pointerdown", onPointer, true);
  // Nothing has to move under an open sheet, once whatever was on its way has arrived.
  function sleepUnder() { if (!sheet.open || dead) return; if (post.uniforms.uOpen.value < 1 || burst || mixed < 1) setTimeout(sleepUnder, 200); else resting = true; }
  function showProject(slug) {
    const place = built.get("projects")?.made.place(slug) ?? -1;
    if (place >= 0) built.get("projects").made.go(place);
    sheet.show(slug); root.classList.add("sheet"); chip.hidden = true; setTimeout(sleepUnder, 900);
    for (const node of root.children) if (!node.matches(".st-sheet, .st-veil")) node.inert = true;
  }
  function openProject(slug) { pushed = true; keyed = byKeys; address.write(slug); showProject(slug); }
  // The focus goes back to the row of the project that was open last, for whoever goes by the keys; for a mouse or a finger to
  // the stage itself, where Enter and Tab go on from but no frame is drawn.
  function hideSheet() {
    if (!sheet.open) return;
    const row = keyed && (words.more.offsetParent ? words.more : words.row(data.projects.findIndex(({ slug }) => slug === sheet.open)));
    for (const node of root.children) node.inert = false;
    sheet.hide(); root.classList.remove("sheet"); pushed = keyed = false; (row || root).focus({ preventScroll: true }); wake(2);
  }
  function closeSheet(quiet) { if (!sheet.open) return; const back = pushed; hideSheet(); if (quiet) return; if (back) history.back(); else address.write("projects", { instead: true }); }

  // ---------- The pointer ----------
  const ray = new THREE.Raycaster(), spot = new THREE.Vector2();
  function find() {
    if (!made || input.pointer.px < 0) return null;
    spot.set(input.pointer.px / width * 2 - 1, 1 - input.pointer.py / height * 2);
    ray.setFromCamera(spot, camera);
    const hit = ray.intersectObjects([...made.targets().map(({ mesh }) => mesh)], false)[0], his = figure.hit(ray.ray);
    if (his !== null && !(hit?.distance < his)) return made.him ?? null; // what is behind him cannot be meant
    return hit?.object.userData.thing ?? null;
  }
  const inWords = (event) => event?.target?.closest?.("a, button, .st-sheet");
  function hover(event) {
    wake();
    if (!event || event.pointerType !== "mouse" || inWords(event)) { over = false; return; }
    over = true; putChip();
  }
  // Beside the pointer; at the right edge on its other side, and never out of the window.
  let chipWide = 0, naming = 0;
  // What is said about himself lies on him, not on the words at his sides.
  function putChip(over = 0) { // over: a finger covers what is under it
    const { px, py } = input.pointer, x = chip.classList.contains("his") ? Math.max(8, (width - chipWide) / 2) : px + 16 + chipWide < width - 8 ? px + 16 : Math.max(8, Math.min(px - 12, width - 8) - chipWide);
    chip.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(over ? Math.max(8, py - over - chip.offsetHeight) : Math.min(py + 14, height - 40))}px, 0)`;
  }
  // It goes by itself after a while if it is about him: he is in the middle, the pointer rests there most of the time.
  function tell(hint, over, his) {
    clearTimeout(naming); chip.hidden = !hint; if (!hint) return;
    chip.textContent = hint.text; chip.classList.toggle("pixel", Boolean(hint.pixel)); chip.classList.toggle("his", Boolean(his));
    if (his) naming = setTimeout(() => { chip.hidden = true; }, 2800);
    chipWide = chip.offsetWidth; putChip(over);
  }
  function look() {
    const thing = over && !sheet.open ? find() : null;
    if (thing === stage.hover) return;
    stage.hover = thing;
    canvas.style.cursor = thing ? "pointer" : "";
    tell(thing && (thing === made.him ? made.him.hint() : made.hint(thing)), 0, thing === made?.him);
  }
  function tap(event) {
    if (inWords(event)) return;
    const thing = find(), his = thing && thing === made?.him;
    // A finger has no hover: what it touched says for a moment what it is, unless the touch already did something to see.
    if (event.pointerType !== "mouse" && !(his && thing.quiet)) { tell(thing && (his ? thing.hint() : made.hint(thing)), 26, his); clearTimeout(naming); naming = setTimeout(() => { if (!over) chip.hidden = true; }, 2400); }
    if (his) thing.tap(input.pointer); else if (thing) made.tap(thing);
  }
  function keys(event) {
    if (event.altKey || event.ctrlKey || event.metaKey || root.hidden) return;
    if (sheet.open) { const n = { ArrowLeft: -1, ArrowRight: 1 }[event.key]; if (event.key === "Escape") closeSheet(); else if (n) { const all = data.projects, at = all.findIndex(({ slug }) => slug === sheet.open), to = all[(at + n + all.length) % all.length].slug; address.write(to, { instead: true }); showProject(to); } return; }
    const n = { ArrowDown: 1, ArrowRight: 1, PageDown: 3, ArrowUp: -1, ArrowLeft: -1, PageUp: -3 }[event.key];
    if (n) { event.preventDefault(); input.step(n); telling = true; wake(); }
    else if (event.key === "Enter" && (event.target === document.body || event.target === root) && made) made.openCurrent(made.current);
  }
  const onWheel = () => wake();
  addEventListener("keydown", keys); root.addEventListener("wheel", onWheel, { passive: true });

  // ---------- He bursts and comes back ----------
  let shards = [];
  const splinter = (places, tint, size) => { const one = makeShatter({ places, tint, size }); shards.push(one); scene.add(one.mesh); wake(); };
  function shatter(tint) {
    const look = zeroAim ? section.zeroLook : section.look, turn = going;
    splinter(figure.places(phone ? 420 : 760), tint);
    figure.change(null, { seconds: 0 }); wake();
    setTimeout(() => { if (turn === going && !dead) { figure.uniforms.uCrack.value = 0; figure.change(zeroAim ? section.zeroLook : look, { seconds: 1.1 }); wake(); } }, 900);
  }

  // A blow: a few splinters fly from where he was hit, or from his chest. at: input.pointer or null
  const struck = new THREE.Vector3();
  function splinters(at, tint, count) {
    const all = figure.places(900), x = at ? at.px / width * 2 - 1 : 0, y = at ? 1 - at.py / height * 2 : 0.05, near = [];
    for (let i = 0; i < 900; i += 1) { struck.fromArray(all.from, i * 3).project(camera); near.push([Math.hypot((struck.x - x) * width / height, struck.y - y), i]); }
    near.sort((a, b) => a[0] - b[0]);
    const from = new Float32Array(count * 3); for (let k = 0; k < count; k += 1) from.set(all.from.subarray(near[k * 2][1] * 3, near[k * 2][1] * 3 + 3), k * 3);
    splinter({ from }, tint, 0.09);
  }

  // ---------- A portrait of the house for the sheet ----------
  async function photo(slug) {
    const { BUILDINGS, another, loadBuildings } = await import("./models.js");
    if (!BUILDINGS.includes(slug)) return null;
    const mesh = another((await loadBuildings([slug]))[slug]), [w, h] = phone ? [720, 480] : [1200, 800];
    const room = new THREE.Scene(), eye = new THREE.PerspectiveCamera(24, w / h, 0.1, 50), far = mesh.userData.radius / Math.sin(12 * Math.PI / 180) * 0.98;
    room.background = new THREE.Color(section?.palette.breath ?? "#d3e5f4"); mesh.rotation.y = -0.55; room.add(mesh);
    eye.position.set(0, far * 0.34, far * 0.94); eye.lookAt(0, 0, 0);
    const target = new THREE.WebGLRenderTarget(w, h, { samples: 4 }); target.texture.colorSpace = THREE.SRGBColorSpace;
    renderer.setRenderTarget(target); renderer.render(room, eye);
    const pixels = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(target, 0, 0, w, h, pixels); renderer.setRenderTarget(null); target.dispose(); mesh.material.dispose();
    const out = el("canvas", { width: w, height: h }), pen = out.getContext("2d"), image = pen.createImageData(w, h);
    for (let y = 0; y < h; y += 1) image.data.set(pixels.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    pen.putImageData(image, 0, 0);
    return out;
  }

  // ---------- A frame ----------
  // Slow here? Then fewer pixels, but only if that helps: when something else holds the frames up the picture stays sharp.
  // Later it tries, a step at a time, whether they can come back.
  let trial = null, calmUntil = 0;
  function judge(middle, now) {
    const set = (next, more) => { trial = { from: level, ...more }; level = next; size(); };
    if (trial) {
      const { from, was: before } = trial, good = before ? middle < before * 0.86 : middle < 0.021; trial = null;
      if (good) { calmUntil = now + 20e3; return; }
      calmUntil = before ? now + 60e3 : Infinity; level = from; size();
    } else if (now < calmUntil) return;
    else if (middle > 0.027 && level < 2) set(level + 1, { was: middle }); // a step at a time: a sharp picture is worth some frames
    else if (middle < 0.021 && level) set(level - 1);
  }

  let lost = false, waiting = 0; // the graphics card has let the picture go; since when it is waited for
  let running = false, resting = false, held = 0, last = 0, skip = false, burst = null, opening = 1;
  const times = [];
  // seconds: something is on its way (a new world, a picture that has just come), so no rest before that much has been drawn;
  // counted in frames, not by the clock, or a slow machine would come to rest half way.
  const wake = (seconds = 1) => { resting = false; held = Math.max(held, seconds); if (!running && !dead && !lost && !document.hidden && !root.hidden) { running = true; last = performance.now(); requestAnimationFrame(loop); } };
  // Ice shows what is behind him: that is drawn first, small, without him and without the words before him.
  function behind(target) {
    const back = post.behind(Math.round(target.width / 2), Math.round(target.height / 2), target), { uBehind, uScreen } = figure.uniforms;
    figure.mesh.visible = false; for (const { mesh } of shards) mesh.visible = false; camera.layers.disable(1);
    renderer.setRenderTarget(back); renderer.render(scene, camera);
    figure.mesh.visible = true; for (const { mesh } of shards) mesh.visible = true; camera.layers.enable(1);
    uBehind.value = back.texture; uScreen.value.set(target.width, target.height);
  }
  function draw(palette, weight, target, changing = false) {
    if (changing) backdrop.frame(camera, zeroAim ? nightRead : dayRead, time, input.turn.at, was, 1.2 - smooth(mixed) * 2.4); else backdrop.frame(camera, palette, time, input.turn.at);
    light(palette);
    made?.pose(weight, palette, time); for (const one of leaving) if (one.made !== made) one.made.pose(weight, palette, time);
    const lit = (made?.glows() ?? []).filter(({ power }) => power > 0.02).sort((a, b) => b.power - a.power), { uGlow, uGlowColour } = figure.uniforms;
    for (let i = 0; i < 3; i += 1) { if (lit[i]) { uGlow.value[i].set(lit[i].at.x, lit[i].at.y, lit[i].at.z, lit[i].power * palette.glow * 2.2); uGlowColour.value[i].copy(lit[i].colour); } else uGlow.value[i].set(0, 0, 9, 0); }
    snow.uniforms.uFlake.value = palette.flake; snow.uniforms.uShare.value = palette.flakes;
    figure.castShadow(renderer);
    if (figure.clear()) behind(target);
    renderer.setRenderTarget(target); renderer.render(scene, camera);
  }
  function frame(dt) {
    if (!calm) time += dt;
    input.frame(dt, { drift: !(calm || stage.hover || sheet.open || !opening), calm });
    colours(dt);
    const { pointer, turn } = input;
    // The eye moves a little with the pointer, so that near and far come apart.
    const aimX = pointer.x * 0.34, aimY = pointer.y * 0.2;
    camera.position.x += (aimX - camera.position.x) * (1 - Math.exp(-dt * 3)); camera.position.y += (aimY - camera.position.y) * (1 - Math.exp(-dt * 3)); camera.position.z = stage.view.far; camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
    figure.frame(dt, { pointer, speed: turn.speed, turn: turn.at, zero: zeroAim, calm, rocks: section?.rocks, raised: section?.raised });
    snow.frame(dt, { palette: live, time, speed: turn.speed, zero, calm });
    made?.frame(dt);
    for (const one of leaving) { if (one.made !== made) one.made.frame(dt); one.left -= dt; if (one.left <= 0 && one.made !== made && one.made.group) world.remove(one.made.group); }
    leaving = leaving.filter(({ left }) => left > 0);
    look();
    if (made) words.mark(made.current);
    tellRow();
    post.mist(section?.mist, 1 - Math.exp(-dt * 4));
    if (burst) { burst.uniforms.uTime.value += dt; if (burst.uniforms.uTime.value > burst.seconds) { scene.remove(burst.mesh); burst.dispose(); burst = null; } }
    for (const one of shards) { one.uniforms.uTime.value += dt; one.over = one.uniforms.uTime.value > one.seconds; if (one.over) { scene.remove(one.mesh); one.dispose(); } }
    if (shards.length) shards = shards.filter(({ over }) => !over);
    if (made && !named && Math.abs(turn.aim - from) > made.slots - 0.4) { named = true; words.after(following(section.id)); }
    if (post.uniforms.uOpen.value < 1 && opening) post.uniforms.uOpen.value = Math.min(1, post.uniforms.uOpen.value + dt / 0.75);
    renderer.info.reset();
    draw(live, zero, post.picture, mixed < 1); renderer.setViewport(0, 0, width, height); const next = zeroAim ? nightRead : dayRead; post.uniforms.uTop.value = mixed < 0.12 ? was.paper : next.paper; post.uniforms.uFoot.value = mixed < 0.88 ? was.paper : next.paper; post.draw(renderer);
    // The other world in a little window over the switch.
    peek += (peekAim - peek) * (1 - Math.exp(-dt * 9));
    if (peek > 0.02 && !sheet.open && section) {
      const w = Math.min(248, width * 0.4), h = Math.round(w * 0.6), box = words.zero.getBoundingClientRect(), home = root.getBoundingClientRect(), x = Math.round(box.right - home.left - w), y = Math.round(box.top - home.top - h - 14 + (1 - peek) * 18);
      const small = post.small(Math.round(w * Math.min(2, ratio * 1.25)), Math.round(h * Math.min(2, ratio * 1.25))), flip = zeroAim ? 0 : 1;
      blendInto(other, dayRead, nightRead, flip);
      camera.aspect = w / h; camera.updateProjectionMatrix();
      const pixels = snow.uniforms.uPixels.value; snow.uniforms.uPixels.value = small.height;
      figure.asIf(flip, flip ? section.zeroLook : section.look, () => draw(other, flip, small));
      snow.uniforms.uPixels.value = pixels; camera.aspect = width / height; camera.updateProjectionMatrix();
      const grown = 0.9 + peek * 0.1; pane.style.cssText = `width:${w}px;height:${h}px;transform:translate3d(${x}px,${y}px,0) scale(${grown});opacity:${Math.min(1, peek * 1.4)}`;
      if (peek > 0.5) post.drawSmall(renderer, [x * ratio, (height - y - h) * ratio, w * ratio, h * ratio], 6 * ratio, ratio);
      renderer.setViewport(0, 0, width, height);
    } else if (pane.style.opacity !== "0") pane.style.opacity = "0";
  }
  function loop(now) {
    if (!running) return;
    if (document.hidden || root.hidden || resting) { running = false; return; }
    requestAnimationFrame(loop);
    // Nothing has been touched for a while: every second frame is enough for a slow sway.
    const still = input.idle > 6000 && !burst && !shards.length && !peekAim && Math.abs(input.turn.speed) < 0.12;
    skip = still && !skip; if (skip) return;
    if (calm && input.idle > 1500 && held <= 0 && !burst && !shards.length && mixed >= 1) resting = true; // nothing moves by itself for whoever asked for that
    const dt = (now - last) / 1000; last = now;
    if (dt > 0.0001) { const step = Math.min(dt, 0.05); held -= step; frame(step); }
    if (!still && !stage.first && dt < 0.5) { times.push(dt); if (times.length >= 60) { judge(times.sort((a, b) => a - b)[30], now); times.length = 0; } } else times.length = 0;
  }
  const hidden = () => { if (!document.hidden) wake(); };
  document.addEventListener("visibilitychange", hidden);
  const watch = new ResizeObserver(() => size()); watch.observe(root);
  // A phone takes the picture away while the browser is in the background, and mostly gives it back at once: then everything
  // goes on. If it does not, the page opens where one was.
  function without() {
    if (!lost || dead) return;
    if (document.hidden) { waiting = 0; setTimeout(without, 500); return; }
    waiting ||= performance.now();
    if (performance.now() - waiting < 1500) setTimeout(without, 250); else onFail("the picture was lost", sheet.open ?? section?.id);
  }
  canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); lost = true; running = false; waiting = 0; without(); });
  canvas.addEventListener("webglcontextrestored", () => { lost = false; size(); wake(2.5); });
  function dispose() {
    if (dead) return;
    dead = true; running = false; going += 1; clearTimeout(naming);
    removeEventListener("keydown", keys); removeEventListener("keydown", onKey, true); removeEventListener("pointerdown", onPointer, true);
    document.removeEventListener("visibilitychange", hidden); root.removeEventListener("wheel", onWheel); watch.disconnect();
    for (const [node, was] of bars) node.content = was;
    for (const { made: one } of built.values()) one.dispose();
    for (const part of [input, words, address, figure, backdrop, snow, post, burst, ...shards]) part?.dispose();
    renderer.dispose();
  }

  // ---------- The first look ----------
  const start = address.read();
  size();
  await go(start.section ?? "projects", { write: false, entrance: true });
  progress(0.75);
  await Promise.race([made.ready, new Promise((done) => { setTimeout(done, 4000); })]);
  progress(1);
  figure.frame(0.016, { pointer: input.pointer, speed: 0, turn: 0, zero: 0, calm });
  post.uniforms.uOpen.value = 1; frame(0.016); renderer.compile(scene, camera); // everything is drawn once under the loader, so nothing stutters after it

  return {
    stage, post,
    // field: the colour of the loader; block: { size: its edge in pixels of the window, turn } or null when there was no loader
    async open({ field, block }) {
      const id = section.id, look2 = section.look, turn = going;
      if (block && !calm) {
        post.uniforms.uField.value.set(field); post.uniforms.uOpen.value = 0; opening = 0;
        const edge = block.size / height * stage.view.tall;
        burst = makeBurst({ size: edge, side: phone ? 7 : 9, turn: new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...block.turn)), edge: 0.085 });
        burst.to(figure.places(burst.count)); scene.add(burst.mesh); opening = 1;
        setTimeout(() => figure.change(look2, { seconds: 1 }), 330); setTimeout(() => made.enter(), 620);
      } else { post.uniforms.uOpen.value = 1; figure.change(look2, { seconds: calm ? 0 : 0.8 }); made.enter(); }
      // The words come when the field of the loader is out of their way.
      const speak = () => { if (dead) return; if (post.uniforms.uOpen.value < 1) setTimeout(speak, 60); else if (turn === going || section.id === id) root.dataset.words = "in"; };
      setTimeout(speak, calm ? 0 : 350); figure.greet(3.5);
      setTimeout(() => { stage.first = false; }, 5000); // by then the houses are there too
      wake(2.5);
      // The sheet of an address waits for the field too, and does not come after somebody who has gone elsewhere already.
      const unfold = () => { if (dead) return; if (post.uniforms.uOpen.value < 1) setTimeout(unfold, 60); else if (address.read().project === start.project && !sheet.open) showProject(start.project); };
      if (start.project) setTimeout(unfold, calm ? 0 : 1000);
    },
    show(yes) { root.hidden = !yes; if (yes) { size(); dress(); wake(2.5); } else { hideSheet(); running = false; for (const [node, was] of bars) node.content = was; } },
    follow: () => { const to = address.read(); if (to.page) return false; if (to.section !== section.id) go(to.section, { write: false }); if (to.project) showProject(to.project); return true; },
    dispose,
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ratio, level, programs: renderer.info.programs.length, textures: renderer.info.memory.textures }),
    // For choosing colours by eye: other colours for this section, by day and without weight.
    paint: (day, night) => { if (day) dayRead = read(day); if (night) nightRead = read(night); wake(); },
    freeze: (yes) => { running = !yes; if (!yes) wake(); }, frame // for measuring: frames only when they are asked for
  };
}
