// Who lives in the glass cases round the pavilion (STANDS in src/places.js, the scenery is in work/map/89-stands.mjs): people
// a hand high who do, over and over, what the project is for. Everybody follows a small script; a click on somebody says what
// they are at, a click on the case itself opens the project. Nothing moves while nobody is near.
import { pick } from "../lang.js";
import { between } from "../mobs.js";
import { portfolio } from "../portfolio.js";
import { STANDS } from "../places.js";
import { ABOUT } from "./signs.js";

const { PI, abs, atan2, floor, hypot, max, min, random, round, sin } = Math;
const RANGE = 22; // blocks
const PACE = 8; // pixels a second
const say = (en, ru) => ({ en, ru });
const some = (list) => list[floor(random() * list.length)];

// ---------- Pictures over the heads: seven by six pixels, a letter is a colour ----------
const INK = { k: "#2a2430", r: "#d8403a", g: "#4c9a4a", b: "#3f86d8", y: "#e8b23a", o: "#ef8a2c", p: "#8a56c8", n: "#7a5230", w: "#c9c6bc", c: "#48b8c0", m: "#e88aa8" };
const ICONS = {
  date: ["krrrrrk", "kkkkkkk", "kw.w.wk", "k.wgw.k", "kw.w.wk", "kkkkkkk"], cut: ["k.....k", ".k...k.", "..k.k..", "...k...", ".rr.rr.", ".rr.rr."], coin: ["..yyy..", ".yyoyy.", ".yoyyy.", ".yyoyy.", ".yyyoy.", "..yyy.."],
  cup: ["..w.w..", ".w.w...", ".nnnnk.", ".nnnn.k", ".nnnnk.", ".nnnn.."], empty: [".kkkkk.", ".k...k.", ".k...k.", ".k...k.", ".krrrk.", ".kkkkk."], box: [".nnnnn.", "nynnnyn", "nnnynnn", "nnnynnn", "nnnnnnn", ".nnnnn."],
  text: [".bbbbb.", "bbbbbbb", "bwbwbwb", "bbbbbbb", ".bbbbb.", "..b...."], heart: [".rr.rr.", "rrrrrrr", "rrrrrrr", ".rrrrr.", "..rrr..", "...r..."], laugh: [".yyyyy.", "ykyyyky", "yyyyyyy", "ykkkkky", "yykkkyy", ".yyyyy."],
  voice: ["...b...", ".b.b.b.", "bb.b.bb", "bb.b.bb", ".b.b.b.", "...b..."], idea: ["..yyy..", ".yyyyy.", ".yyyyy.", "..yyy..", "..kkk..", "...k..."], art: ["ooooooo", "ob..y.o", "obb...o", "obbgg.o", "obgggbo", "ooooooo"],
  link: [".......", ".kk.kk.", "k..k..k", "k..k..k", ".kk.kk.", "......."], film: ["kwkwkwk", "kbbbbbk", "kbbwbbk", "kbbwwbk", "kbbbbbk", "kwkwkwk"], song: ["...kkk.", "...k.k.", "...k.k.", ".kkk.k.", ".kkkkk.", "..k.kk."],
  call: [".bbb...", "bbbbb.b", "bbbbbbb", "bbbbbbb", "bbbbb.b", ".bbb..."], sleep: ["bbb....", "..b....", ".b..bbb", "bbb...b", "....bb.", "....bbb"], ok: [".......", "......g", ".....g.", "g...g..", ".g.g...", "..g...."],
  cake: ["...r...", ".mmmmm.", ".wwwww.", ".nnnnn.", ".wwwww.", "kkkkkkk"], pass: ["ppppppp", "p.....p", "p.g.g.p", "p.....p", "ppppppp", "......."], estimate: [".kkkkk.", ".kbbbk.", ".k...k.", ".kbb.k.", ".k...k.", ".kgggk."],
  dark: ["..www..", ".wwwww.", ".wwwww.", "..www..", "..kkk..", "...k..."]
};
// Skin, hair, long hair, shirt, trousers.
const LOOKS = [["#e0b08c", "#3a2a20", false, "#b8483c", "#39445a"], ["#c98f6a", "#1f1b22", true, "#3c8a86", "#2e2a34"], ["#e8bf9c", "#a8622e", true, "#d8a23a", "#4a5a78"], ["#a8714c", "#201a1a", false, "#e6e0d2", "#5a4632"], ["#d9a67e", "#5a3a24", false, "#4a6fb4", "#2f3440"], ["#efcaa8", "#d8b25a", true, "#8a56a8", "#39445a"], ["#c4875e", "#2a2430", false, "#4c8a4a", "#3a3430"]];
const BOXES = { carton: ["#b98a52", "#8a6238"], van: ["#f0ede4", "#c4c0b4"], cab: ["#3c8a86", "#2c6a68"], wheel: ["#26242a", "#4a4850"], paper: ["#fbfaf4", "#d4d0c4"], green: ["#5cc25a", "#3f9040"], disc: ["#2a2430", "#d8403a"], reel: ["#3f86d8", "#26242a"], gold: ["#e8b23a", "#b07f1c"], toolbox: ["#d8403a", "#7a2420"], lampon: ["#ffe9a0", "#c48a2a"], lampoff: ["#8a8790", "#55525c"] };
const ART = [["#1c2a52", "#e8b23a", "#3f6a9a", "#0f1830"], ["#f0a25a", "#d8403a", "#7a3a5a", "#2a1a30"], ["#8fd0e8", "#fbfaf4", "#4c9a4a", "#2c6a3a"], ["#2a1a40", "#e85aa0", "#5a3a9a", "#14101f"], ["#f4e2b8", "#c8783a", "#8a5230", "#4a2c1c"]];

function paintAll(entities) {
  const dim = (hex, k) => `#${[1, 3, 5].map((i) => round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("")}`;
  LOOKS.forEach(([skin, hair, long, shirt, trousers], n) => entities.paint(`tiny ${n}`, 40, 20, (c) => { // laid out like the people of Genesis
    const fill = (colour, ...box) => { c.fillStyle = colour; c.fillRect(...box); };
    fill(skin, 0, 5, 20, 5); fill(skin, 5, 0, 10, 5); fill(dim(skin, 0.8), 10, 0, 5, 5); fill("#1c1512", 6, 7, 1, 1); fill("#1c1512", 8, 7, 1, 1); fill(dim(skin, 0.7), 7, 9, 1, 1);
    fill(hair, 25, 0, 5, 5); fill(hair, 20, 5, 20, 1); fill(hair, 35, 5, 5, long ? 5 : 3); fill(dim(hair, 0.85), 20, 6, 5, long ? 4 : 1); fill(dim(hair, 0.85), 30, 6, 5, long ? 4 : 1);
    fill(shirt, 0, 10, 16, 9); fill(dim(shirt, 0.8), 0, 17, 16, 1); fill(trousers, 0, 18, 16, 1); fill(shirt, 16, 10, 8, 5); fill(skin, 16, 15, 8, 2); fill(trousers, 24, 10, 8, 6); fill("#2a2430", 24, 16, 8, 1);
  }));
  for (const [name, rows] of Object.entries(ICONS)) entities.paint(`tiny thought ${name}`, 20, 11, (c) => {
    for (const x of [1, 11]) {
      c.fillStyle = "#33303a"; c.fillRect(x + 1, 1, 7, 9); c.fillRect(x, 2, 9, 6); c.fillStyle = "#fbfaf4"; c.fillRect(x + 1, 2, 7, 6); c.fillRect(x + 4, 8, 1, 1); c.clearRect(x + 1, 9, 2, 1); c.clearRect(x + 6, 9, 2, 1);
      rows.forEach((row, j) => [...row].forEach((k, i) => { if (INK[k]) { c.fillStyle = INK[k]; c.fillRect(x + 1 + i, 2 + j, 1, 1); } }));
    }
    c.fillStyle = "#33303a"; c.fillRect(0, 2, 1, 6); c.fillRect(10, 2, 1, 6); c.fillRect(2, 0, 16, 1);
  });
  for (const [name, [light, dark]] of Object.entries(BOXES)) entities.paint(`tiny ${name}`, 16, 8, (c) => { c.fillStyle = light; c.fillRect(0, 0, 16, 8); c.fillStyle = dark; c.fillRect(0, 4, 16, 1); c.fillRect(3, 0, 1, 8); c.fillRect(11, 0, 1, 8); });
  ART.forEach(([sky, sun, land, deep], n) => entities.paint(`tiny art ${n}`, 18, 10, (c) => { // a frame with a landscape
    c.fillStyle = "#e8b23a"; c.fillRect(0, 0, 18, 10); for (const x of [2, 11]) { c.fillStyle = sky; c.fillRect(x, 2, 6, 6); c.fillStyle = sun; c.fillRect(x + (n % 3) + 1, 3, 2, 2); c.fillStyle = land; c.fillRect(x, 6, 6, 1); c.fillRect(x + 1 + (n % 2) * 2, 5, 2, 1); c.fillStyle = deep; c.fillRect(x, 7, 6, 1); }
  }));
  // What runs on the wall of Anilay: a hill, a moon, somebody who walks past it.
  for (let n = 0; n < 6; n += 1) entities.paint(`tiny film ${n}`, 46, 18, (c) => { c.fillStyle = ["#2a1a4a", "#3a1f5a", "#4a2a5f", "#5f2f5a", "#4a2a5f", "#3a1f5a"][n]; c.fillRect(0, 0, 46, 18); c.fillStyle = "#ffd98a"; c.fillRect(15, 3, 4, 4); c.fillStyle = "#14101f"; c.fillRect(0, 12, 46, 6); c.fillRect(6, 10, 8, 2); c.fillRect(8, 8, 4, 2); c.fillStyle = "#e85aa0"; c.fillRect(3 + n * 3, 9, 2, 3); c.fillRect(3 + n * 3, 8, 1, 1); });
  // A cake as one carries it: pink on top with a cherry, cream and a brown layer round the side.
  entities.paint("tiny cake", 16, 8, (c) => { const fill = (colour, ...box) => { c.fillStyle = colour; c.fillRect(...box); }; fill("#f6eedc", 0, 0, 16, 8); fill("#e88aa8", 4, 0, 4, 4); fill("#d8403a", 5, 1, 2, 2); fill("#e88aa8", 0, 4, 16, 1); fill("#8a5230", 0, 6, 16, 1); });
  // The tutor on the screen of the lesson: she talks, then points at the board beside her, where a line more is written.
  for (let n = 0; n < 3; n += 1) entities.paint(`tiny lesson ${n}`, 50, 17, (c) => {
    const fill = (colour, ...box) => { c.fillStyle = colour; c.fillRect(...box); };
    for (const x of [1, 26]) {
      fill("#d6e8f0", x, 1, 24, 16); fill("#3c8a86", x + 3, 12, 9, 5); fill("#e8bf9c", x + 6, 11, 3, 1); fill("#e8bf9c", x + 4, 5, 7, 6); fill("#3a2a20", x + 4, 3, 7, 2); fill("#3a2a20", x + 3, 4, 1, 7); fill("#3a2a20", x + 11, 4, 1, 7);
      fill("#1c1512", x + 6, 7, 1, 1); fill("#1c1512", x + 9, 7, 1, 1); fill("#a84a3a", x + 7, 9, 2, n === 1 ? 2 : 1);
      fill("#7a5230", x + 14, 2, 9, 10); fill("#2f5a3a", x + 15, 3, 7, 8); fill("#fbfaf4", x + 16, 4, 4, 1); fill("#fbfaf4", x + 16, 6, 5, 1); if (n === 2) { fill("#fbfaf4", x + 16, 8, 3, 1); fill("#3c8a86", x + 11, 10, 3, 2); fill("#e8bf9c", x + 13, 9, 2, 1); }
    }
  });
}

export function stands(game) {
  const { world, entities, interact, gui, audio } = game, cases = {};
  for (const stand of STANDS) {
    const { project, at: [x, y, z], face: [fx, fz] } = stand, [rx, rz] = [fz, -fx], data = portfolio.projects.find((p) => p.slug === project);
    if (!world.nameAt(x, y + 1, z)?.startsWith("stand_")) continue;
    for (let i = -1; i <= 1; i += 1) for (let k = 0; k < 2; k += 1) interact.addBlock(x + rx * i + fx * k, y, z + rz * i + fz * k, { label: () => data.title, use: () => game.open("projects", project) });
    game.signs?.write({ at: [x + fx * 1.52, y, z + fz * 1.52], width: 2.7, height: 0.86, yaw: fz > 0 ? 0 : fx < 0 ? 90 : fz < 0 ? 180 : 270, pad: 0.1, lines: () => [{ text: data.title, size: 1.5, color: "#ffe27a" }, { text: pick(ABOUT[project]), color: "#ffffff" }] });
    // From the pixels of the scene to the world, and which way somebody looks there.
    cases[project] = { title: data.title, place: (u, w, h = 2) => [x + (rx * (u - 24) + fx * (w - 8)) / 16, y + 0.5 + h / 16, z + (rz * (u - 24) + fz * (w - 8)) / 16] };
  }
  if (!entities) return;
  paintAll(entities);

  // Somebody or something in a case. A script is a generator: what it yields is done before it goes on.
  //   ["go", u, w]  ["wait", seconds, pose]  ["look", u, w]  functions are called at once
  class Doll {
    constructor(scene, u, w, { look = 0, size = 0.45, text = null, script = null, kind = "folk", h = 2, ...rest } = {}) {
      Object.assign(this, { scene, u, w, h, text, script, left: 0, want: {}, bubble: null, shows: 0, things: {}, target: null });
      this.body = entities.add(kind, { feet: scene.place(u, w, h), yaw: 0, range: RANGE, size, ...(kind === "folk" ? { skin: `tiny ${look}` } : {}), shadow: kind === "folk" ? 0.2 : 0, ...rest });
      this.body.yaw = this.turn = this.facing(u, w + 1); this.body.seed = random() * 20; this.life = script?.(this);
      this.body.think = (delta) => this.step(min(delta, 0.1));
      if (kind === "folk") interact.addTarget({ object: this.body.object, size: [0.36, 0.46, 0.36], offset: [0, 0.23, 0], reach: 7, label: () => scene.title, use: () => { gui.actionBar(pick(this.text ?? scene.text)); this.notice = 1.6; audio.play("entity.villager.ambient", { at: this.body.pos, volume: 0.3, pitch: between(1.7, 2) }); } });
    }
    facing(u, w) { const [a, , c] = this.scene.place(this.u, this.w), [b, , d] = this.scene.place(u, w); return atan2(a - b, c - d); }
    put() { this.body.pos.set(...this.scene.place(this.u, this.w, this.h)); }
    think(icon, seconds = 2.6) {
      this.bubble?.remove(); this.bubble = null;
      if (icon) { this.bubble = this.body.hold("", { box: { skin: `tiny thought ${icon}`, size: [8, 9, 0.8], uv: [0, 0], faces: [9, 10, 1] }, at: [0, 0, 0], glow: 0.75 }); this.shows = seconds; }
    }
    carry(name, skin = name, size = [4, 3.4, 4], faces = [4, 4, 4]) { for (const t of Object.values(this.things)) t.hidden = true; this.full = Boolean(name); if (name) { this.things[skin] ??= this.body.hold("body", { box: { skin: `tiny ${skin}`, size, uv: [0, 0], faces }, at: [0, -2.4, -4.6] }); this.things[skin].hidden = false; } }
    do(delta) { // true: the step is done, on to the next one
      const [what, a, b] = this.now;
      if (what === "go") {
        const way = hypot(a - this.u, b - this.w), go = PACE * (this.run ?? 1) * delta;
        if (way > 0.05) this.turn = this.facing(a, b);
        this.u += ((a - this.u) / (way || 1)) * min(way, go); this.w += ((b - this.w) / (way || 1)) * min(way, go);
        return way <= go;
      }
      if (what === "look") { this.turn = this.facing(a, b); return true; }
      this.left -= delta; return this.left <= 0;
    }
    step(delta) {
      const { body } = this, before = [this.u, this.w];
      this.notice = (this.notice ?? 0) - delta;
      if (this.life && this.notice <= 0) for (let n = 0; n < 6; n += 1) {
        if (!this.now) { const next = this.life.next(); if (next.done) { this.life = this.script(this); break; } if (typeof next.value === "function") { next.value(); continue; } this.now = next.value; if (this.now[0] === "wait") this.left = this.now[1]; this.want = this.now[0] === "wait" && this.now[2] ? { [this.now[2]]: 1 } : {}; }
        if (!this.do(delta)) break;
        this.now = null;
      }
      this.put();
      const moved = hypot(this.u - before[0], this.w - before[1]) > 1e-4, { x, z } = game.camera.position, seen = this.notice > 0;
      const to = seen ? atan2(body.pos.x - x, body.pos.z - z) : this.turn; let off = to - body.yaw; off -= round(off / (2 * PI)) * 2 * PI; body.yaw += off * min(1, delta * 9);
      const ticks = delta * 20; body.walk.speed += ((moved ? 0.5 : 0) - body.walk.speed) * (1 - 0.6 ** ticks); body.walk.at += body.walk.speed * ticks * 1.6;
      const want = { ...this.want, ...(this.full ? { carry: 1 } : {}) };
      for (const key in want) body.is[key] ??= 0;
      for (const key in body.is) body.is[key] += max(-delta * 5, min(delta * 5, (want[key] ?? 0) - body.is[key]));
      if (this.bubble) { this.shows -= delta; this.bubble.at[1] = 1.5 + (body.is.sit ?? 0) * 4 + (body.is.lie ?? 0) * 8; this.bubble.turn[1] = body.yaw - atan2(body.pos.x - x, body.pos.z - z); if (this.shows < 0) this.think(null); }
    }
  }
  // A thing: boxes [skin, size, at] in pixels, h up.
  const thing = (scene, u, w, boxes, h = 2, script = null) => { const doll = new Doll(scene, u, w, { kind: "prop", size: 1, h, script }); doll.parts = boxes.map(([skin, size, at = [0, 0, 0], faces = [4, 4, 4]]) => doll.body.hold("", { box: { skin: `tiny ${skin}`, size, uv: [0, 0], faces }, at: [at[0], 24 - at[1] - size[1] / 2, at[2]] })) /* a model hangs down from 24 pixels above the ground */; doll.show = (on) => { for (const p of doll.parts) p.hidden = !on; }; return doll; };
  const SCENES = { sorevis, ayalito, anilay, montix, ironlab, smari, kartext };
  for (const [project, scene] of Object.entries(SCENES)) if (cases[project]) scene(cases[project], Doll, thing);
  game.stands = cases; // for tests
}

// ---------- One street, four kinds of service: a cake to order, a lesson online, a group class, a call to the home ----------
function sorevis(scene, Doll, thing) {
  scene.text = say("A call to the home, a lesson online, a group class, a cake to order. All of it in Sorevis.", "Выезд на дом, урок онлайн, групповое занятие, торт на заказ. Всё это в Sorevis.");
  const CAKE = ["cake", "cake", [3, 2.2, 3]], TOOLS = ["toolbox", "toolbox", [3.2, 2.2, 1.8]];

  // The bakery: whoever comes for an order waits at the counter; the baker takes the cake from the shelf and hands it over.
  let waiting = null;
  new Doll(scene, 6.4, 6, { look: 3, *script(me) {
    if (!waiting) { me.text = say("Baking cakes to order", "Печёт торты на заказ"); yield ["go", 3.6, 6.4]; yield ["look", 3.6, 0]; yield ["wait", 2.4, "pick"]; yield ["go", 6.4, 6]; yield ["look", 6.4, 20]; yield ["wait", 1.6]; return; }
    const who = waiting; me.text = say("Handing over an order", "Отдаёт заказ"); yield ["go", 8.8, 5]; yield ["look", 8.8, 0]; yield ["wait", 0.8, "pick"]; yield () => me.carry(...CAKE);
    yield ["go", 6.2, 7.4]; yield ["look", 6.2, 20]; yield ["wait", 0.8]; yield () => { me.carry(null); who.carry(...CAKE); who.got = true; }; yield ["wait", 1.8]; yield () => me.think("heart"); yield ["wait", 1];
  } });
  new Doll(scene, 16, 23, { look: 1, *script(me) {
    me.text = say("Orders a cake for the evening", "Заказывает торт к вечеру"); yield ["look", 6, 0]; yield ["wait", between(3, 7)]; yield () => me.think("date"); yield ["wait", between(4, 8)];
    me.text = say("Picking up the order", "Забирает заказ"); yield ["go", 9, 20]; yield ["go", 6.2, 13.6]; yield ["look", 6.2, 0]; yield () => { me.got = false; waiting = me; me.think("cake"); };
    while (!me.got) yield ["wait", 0.5];
    waiting = null; me.text = say("Paying", "Платит"); yield () => me.think("coin"); yield ["wait", 1.8];
    me.text = say("Carrying the cake home", "Несёт торт домой"); yield ["go", 9, 20]; yield ["go", 16, 23]; yield ["look", 22, 40]; yield ["wait", 2]; yield () => { me.carry(null); me.think("heart"); }; yield ["wait", between(2, 5)];
  } });

  // The lesson: the tutor is on the screen, the pupil in front of it.
  const lesson = thing(scene, 16.6, 2.2, [0, 1, 2].map((n) => [`lesson ${n}`, [5.4, 3.6, 0.2], [0, 0, 0], [24, 16, 1]]), 7.9); let talk = 0;
  for (const p of lesson.parts) p.glow = 0.8;
  lesson.body.yaw = lesson.turn = lesson.facing(16.6, 30);
  lesson.step = function step(delta) { talk += delta; this.put(); const n = [0, 1, 0, 1, 0, 2, 2, 0][floor(talk * 2.5) % 8]; this.parts.forEach((p, i) => { p.hidden = i !== n; }); };
  new Doll(scene, 19.2, 8.6, { look: 2, h: 3.4, *script(me) {
    yield ["look", 16.6, 0]; me.text = say("In an online lesson", "На онлайн-уроке"); yield ["wait", between(3, 6), "sit"];
    yield () => me.think(some(["idea", "text", "ok"])); yield ["wait", 2.6, "sit"];
    if (random() < 0.3) { me.text = say("Booking the next lesson", "Записывается на следующий урок"); yield () => me.think("date"); yield ["wait", 2.6, "sit"]; }
  } });

  // The class: the teacher shows a move, the group does it after her. Some of them come with a subscription.
  let move = null, moves = 0;
  new Doll(scene, 28.8, 4.2, { look: 6, h: 4.9, text: say("Leads a group class", "Ведёт групповое занятие"), *script(me) {
    yield ["look", 28.8, 30]; yield ["wait", 1.6];
    for (const pose of ["afraid", "bend", "afraid", "point"]) { move = pose; moves += 1; yield ["wait", 1.8, pose]; }
    move = null; yield ["wait", 2];
  } });
  [[24.6, 10.6, 0], [28.8, 11.4, 5], [33, 10.6, 1]].forEach(([u, w, look], i) => new Doll(scene, u, w, { look, *script(me) {
    yield ["look", 28.8, 0];
    if (move && me.seen !== moves) { me.seen = moves; me.text = say("In a group class", "На групповом занятии"); const pose = move; yield ["wait", 0.2 + i * 0.15]; yield ["wait", 1.45, pose]; return; }
    if (!move && random() < 0.01) { me.text = say("Comes with a subscription", "Ходит по абонементу"); yield () => me.think("pass"); yield ["wait", 2]; }
    yield ["wait", 0.1];
  } }));

  // The call: the lamp over the door goes out, the owner calls, the electrician comes with his box, says what it will cost,
  // mends it and is paid. Then he sits down on his bench again.
  const lamp = thing(scene, 42, 11.6, [["lampoff", [1.8, 1.8, 1.8]], ["lampon", [1.8, 1.8, 1.8]]], 9.2), box = thing(scene, 2.1, 25.2, [["toolbox", [3.2, 2.2, 1.8]]], 4.1);
  let lit = true, called = false;
  const light = (on) => { lit = on; lamp.parts[0].hidden = on; lamp.parts[1].hidden = !on; };
  lamp.parts[1].glow = 0.9; light(true);
  const owner = new Doll(scene, 44, 14.6, { look: 2, *script(me) {
    me.text = say("At home", "Дома"); yield ["go", between(37.6, 46), between(13.4, 16.4)]; yield ["look", between(30, 46), 32]; yield ["wait", between(3, 7)];
    if (!lit || (me.calls && random() < 0.6)) return; // soon after somebody comes near, then now and then
    me.calls = (me.calls ?? 0) + 1;
    yield () => light(false); me.text = say("The lamp over the door is out", "Над дверью перегорела лампа"); yield ["go", 44.6, 13.6]; yield ["look", 42, 11]; yield () => me.think("dark"); yield ["wait", 2.2];
    me.text = say("Calls an electrician", "Вызывает электрика"); yield () => { me.think("date"); called = true; }; yield ["wait", 2.4];
    me.text = say("Waiting for the electrician", "Ждёт электрика"); while (!lit) yield ["wait", 0.5];
  } });
  new Doll(scene, 2.1, 21.6, { look: 4, h: 3.4, *script(me) {
    if (!called) { me.text = say("Waiting for orders", "Ждёт заказов"); yield ["look", 12, 21.6]; yield ["wait", 1, "sit"]; return; }
    called = false; me.text = say("A call to a home", "Вызов на дом"); yield () => me.think("date"); yield ["wait", 1.8, "sit"];
    yield () => { me.h = 2; box.show(false); me.carry(...TOOLS); }; me.text = say("Going there with his tools", "Идёт с инструментами"); yield ["go", 5, 21.6]; yield ["go", 37, 21]; yield ["go", 41, 15.2]; yield ["look", 44.6, 13.6];
    me.text = say("Showing the estimate", "Показывает смету"); yield () => me.think("estimate"); yield ["wait", 2.4]; yield () => owner.think("ok"); yield ["wait", 1.2];
    me.text = say("Mending the lamp", "Чинит лампу"); yield () => me.carry(null); yield ["look", 42, 10]; yield ["wait", 2.8, "afraid"]; yield () => { light(true); me.think("ok"); }; yield ["wait", 1.2];
    me.text = say("Being paid", "Получает оплату"); yield ["look", 44.6, 13.6]; yield () => owner.think("coin"); yield ["wait", 2]; yield () => owner.think("heart");
    me.text = say("Going back", "Возвращается"); yield () => me.carry(...TOOLS); yield ["go", 37, 21]; yield ["go", 5, 21.6]; yield ["go", 2.1, 21.6]; yield () => { me.carry(null); box.show(true); me.h = 3.4; };
  } });
}

// ---------- A cup is drunk, a machine runs low, somebody drives there ----------
function ayalito(scene, Doll, thing) {
  scene.text = say("A machine ran out, so the warehouse packs a box and the courier drives there.", "В автомате кончилось — на складе собирают коробку, курьер везёт.");
  const U = [22, 31, 40], stock = [3, 2, 3], lights = U.map((u) => thing(scene, u, 4, [-1.6, 0, 1.6].map((a) => ["green", [1.2, 1.2, 1.2], [a, 0, 0]]), 11.7)), show = () => lights.forEach((l, n) => l.parts.forEach((p, i) => { p.hidden = i >= stock[n]; }));
  show();
  const van = thing(scene, 8, 24, [["van", [9, 5, 5], [1.4, 1, 0]], ["cab", [3.6, 3.6, 4.8], [-4.8, 1, 0]], ...[-4, 4].flatMap((a) => [-2.3, 2.3].map((c) => ["wheel", [1.8, 1.8, 0.9], [a, 0, c]]))]);
  van.body.yaw = van.turn = van.facing(8, 40); van.step = function step(delta) { if (this.target !== null) this.u += max(-11 * delta, min(11 * delta, this.target - this.u)); this.put(); }; // it only rolls along its road
  van.target = 8;
  new Doll(scene, 8, 10, { look: 4, text: say("Courier", "Курьер"), *script(me) {
    const n = stock.indexOf(Math.min(...stock));
    if (stock[n] > 1) { me.text = say("Counting the stock", "Считает остатки"); yield ["go", between(4, 12), 8]; yield ["look", 8, 0]; yield ["wait", 2, "pick"]; return; }
    me.text = say("A machine is almost empty: packing a box", "Автомат почти пустой: собирает коробку"); yield () => me.think("empty"); yield ["go", 8, 7]; yield ["look", 8, 0]; yield ["wait", 2.4, "pick"]; yield () => { me.carry("carton"); me.think("box"); };
    me.text = say("Taking it to the machine", "Везёт к автомату"); yield ["go", 8, 18]; yield ["wait", 0.6]; yield () => { van.target = U[n]; }; me.run = 1.25; yield ["go", U[n], 18]; me.run = 1; yield ["go", U[n], 10.4]; yield ["look", U[n], 0];
    me.text = say("Refilling the machine", "Пополняет автомат"); yield () => me.carry(null); yield ["wait", 2.6, "pick"]; yield () => { stock[n] = 3; show(); me.think("ok"); }; yield ["wait", 1]; me.text = say("Driving back", "Едет обратно"); yield ["go", U[n], 18]; yield () => { van.target = 8; }; yield ["go", 8, 18]; yield ["go", 8, 10];
  } });
  [1, 6, 2].forEach((look, i) => new Doll(scene, 26 + i * 8, 15, { look, *script(me) {
    me.text = say("Wants a coffee", "Хочет кофе"); yield ["go", between(20, 45), between(13, 17)]; yield ["wait", between(1, 5)]; yield () => me.think("cup");
    const n = floor(random() * 3); yield ["go", U[n] + i * 1.4 - 1.4, 10.6]; yield ["look", U[n], 0]; yield ["wait", 1.6, "point"];
    if (!stock[n]) { me.text = say("Empty! Waiting for the courier", "Пусто! Ждёт курьера"); yield () => me.think("empty"); yield ["wait", 3]; return; }
    yield () => { stock[n] -= 1; show(); me.carry("cup", "paper", [1.8, 2.2, 1.8]); }; me.text = say("Drinking coffee", "Пьёт кофе"); yield ["go", between(20, 45), between(13, 17)]; yield ["look", between(10, 40), 40]; yield ["wait", between(4, 8)]; yield () => { me.carry(null); me.think("heart"); };
  } }));
}

// ---------- A film together, and a table where they talk ----------
function anilay(scene, Doll, thing) {
  scene.text = say("They watch anime, write in the chat and talk in a voice room.", "Смотрят аниме, пишут в чат и болтают в голосовой.");
  const film = thing(scene, 16, 2, Array.from({ length: 6 }, (_, n) => [`film ${n}`, [22, 8.4, 0.3], [0, 0, 0], [22, 17, 1]]), 5.1); let t = 0;
  for (const p of film.parts) p.glow = 0.8;
  film.step = function step(delta) { t += delta; this.put(); this.parts.forEach((p, n) => { p.hidden = n !== floor(t * 1.4) % 6; }); }; film.body.yaw = film.facing(16, 30);
  const crowd = [], react = (who) => { for (const other of crowd) if (other !== who && random() < 0.55) window.setTimeout(() => other.think(some(["heart", "laugh", "text"]), 1.6), between(400, 1500)); };
  [[8, 14, 0], [14, 14, 5], [11, 20, 6], [24, 20, 1]].forEach(([u, w, look]) => crowd.push(new Doll(scene, u, w, { look, h: 2.5, *script(me) {
    me.text = say("Watching", "Смотрит"); yield ["look", 16, 0]; yield ["wait", between(3, 9), "sit"];
    if (random() < 0.6) { me.text = say("Writing in the chat", "Пишет в чат"); yield () => { me.think(some(["text", "laugh", "heart"])); react(me); }; yield ["wait", 2.4, "sit"]; }
  } })));
  let turn = 0;
  [[33, 14.6, 2], [44.4, 14.6, 3], [38.6, 20.6, 4]].forEach(([u, w, look], i) => new Doll(scene, u, w, { look, h: 4.2, *script(me) {
    yield ["look", 38.6, 14.6]; me.text = say("In the voice room", "В голосовой");
    if (turn % 3 === i) { yield () => me.think("voice", 2.6); yield ["wait", 2.8, "sit"]; turn += 1; } else yield ["wait", 0.7, "sit"];
  } }));
}

// ---------- Asked for, made, hung up ----------
function montix(scene, Doll, thing) {
  scene.text = say("You describe a picture, the machine makes it.", "Описываете картинку, машина её делает.");
  const art = (n) => [`art ${n}`, [4.6, 4.6, 0.4], [0, 0, 0], [8, 9, 1]], wall = [34, 40, 46].map((u) => { const frame = thing(scene, u, 1.9, ART.map((_, n) => art(n)), 5.3); frame.body.yaw = frame.turn = frame.facing(u, 30); frame.parts.forEach((p) => { p.hidden = true; }); return frame; });
  const spark = thing(scene, 24, 10.8, [["gold", [1, 1, 1], [-2, 0, 0]], ["gold", [1, 1, 1], [0, 2.4, 0]], ["gold", [1, 1, 1], [2, 1, 0]]], 5.6); let order = null, ready = null, hung = 0, busy = 0;
  spark.step = function step(delta) { this.put(); busy -= delta; this.parts.forEach((p, n) => { p.hidden = busy <= 0 || sin(busy * 9 + n * 2) < 0; }); if (order !== null && busy <= 0) { ready = order; order = null; } };
  new Doll(scene, 7.5, 14.4, { look: 1, h: 3.4, *script(me) {
    yield ["look", 7.5, 0]; me.text = say("Thinking what to ask for", "Думает, что попросить"); yield ["wait", between(2, 4), "sit"]; yield () => me.think("idea"); yield ["wait", 2.4, "sit"];
    while (order !== null || ready !== null) yield ["wait", 1, "sit"];
    me.text = say("Describing a picture", "Описывает картинку"); yield ["wait", 2, "pick"]; yield () => { order = floor(random() * ART.length); busy = 4; }; me.text = say("Waiting for the picture", "Ждёт картинку"); yield ["wait", 4, "sit"]; yield () => me.think("art");
  } });
  new Doll(scene, 31, 18, { look: 4, *script(me) {
    if (ready === null) { me.text = say("Looking at the pictures", "Смотрит картинки"); yield ["go", between(32, 44), between(10, 18)]; yield ["look", 40, 0]; yield ["wait", 2]; return; }
    const n = ready, u = [34, 40, 46][hung % 3], frame = wall[hung % 3]; me.text = say("Hanging up a new one", "Вешает новую"); yield ["go", 24, 14]; yield ["look", 24, 0]; yield ["wait", 0.8, "pick"]; yield () => { ready = null; hung += 1; me.carry("art", `art ${n}`, [4.6, 4.6, 0.4], [8, 9, 1]); };
    yield ["go", min(u, 44), 6]; yield ["look", u, 0]; yield ["wait", 1]; yield () => { me.carry(null); frame.parts.forEach((p, i) => { p.hidden = i !== n; }); me.think("heart"); }; yield ["wait", 1.4];
  } });
}

// ---------- Letters from two sides, one conversation ----------
function ironlab(scene, Doll, thing) {
  scene.text = say("Some write from the site, some from Telegram. For the agency it is one conversation.", "Кто-то пишет с сайта, кто-то из Telegram. У агентства это одна переписка.");
  const news = [0, 0], letters = [[6, 10], [42, 14]].map(([u, w], n) => { const p = thing(scene, u, w, [["paper", [2.4, 1.8, 0.4]]], 8); p.show(false); p.t = -1; p.step = function step(delta) { if (this.t >= 0) { this.t += delta / 1.8; const k = min(1, this.t), [a, c] = this.back ? [24, 3] : [u, w], [b, d] = this.back ? [u, w] : [24, 3]; this.u = a + (b - a) * k; this.w = c + (d - c) * k; this.h = 8 + sin(k * PI) * 4; if (this.t >= 1) { this.t = -1; this.show(false); this.then?.(); } } this.put(); this.body.yaw += delta * 2; }; p.send = (back, then) => { Object.assign(p, { t: 0, back, then }); p.show(true); }; return p; });
  [[5.5, 12, 0, 3.4, say("Writing from the site", "Пишет с сайта"), 0], [42, 9.8, 5, 3.3, say("Writing from Telegram", "Пишет из Telegram"), 1]].forEach(([u, w, look, h, text, n]) => new Doll(scene, u, w, { look, h, *script(me) {
    yield ["look", u, n ? 30 : 0]; me.text = say("Waiting for an answer", "Ждёт ответа"); yield ["wait", between(2, 6), "sit"];
    if (me.asked) return;
    me.text = text; yield () => { me.asked = true; me.think("text"); letters[n].send(false, () => { news[n] = 1; }); letters[n].me = me; }; yield ["wait", 3, "sit"];
  } }));
  [[17.5, 22, 3], [30.5, 22, 1]].forEach(([u, w, look], n) => new Doll(scene, u, w, { look, h: 3.4, *script(me) {
    yield ["look", u, 0]; me.text = say("Working", "Работает"); yield ["wait", between(1, 2.4), "sit"];
    const from = news.findIndex(Boolean);
    if (from < 0) { if (random() < 0.12) { me.text = say("On a call", "На созвоне"); yield () => me.think("call", 4); yield ["wait", 4, "sit"]; } return; }
    yield () => { news[from] = 0; me.think("text"); }; me.text = say("Answering", "Отвечает"); yield ["wait", 2.2, "sit"]; yield () => letters[from].send(true, () => { const who = letters[from].me; who.asked = false; who.think(some(["heart", "ok"])); }); yield ["wait", 1, "sit"];
  } }));
}

// ---------- A link goes into the water ----------
function smari(scene, Doll, thing) {
  scene.text = say("A link goes in, a film or a song comes out.", "Кидают ссылку — выныривает фильм или песня.");
  let next = 0, busy = false;
  const link = thing(scene, 24, 16, [["paper", [2.2, 1.6, 0.5]]], 6), GOT = [["film", thing(scene, 24, 16, [["reel", [4, 3, 1]]], 3)], ["song", thing(scene, 24, 16, [["disc", [3.2, 3.2, 0.6]]], 3)], ["art", thing(scene, 24, 16, [["art 2", [4.2, 4.2, 0.4], [0, 0, 0], [8, 9, 1]]], 3)]];
  for (const p of [link, ...GOT.map(([, q]) => q)]) { p.show(false); p.t = -1; p.step = function step(delta) { if (this.t >= 0) { this.t += delta / 1.3; const k = min(1, this.t); this.u = this.a[0] + (this.b[0] - this.a[0]) * k; this.w = this.a[1] + (this.b[1] - this.a[1]) * k; this.h = this.a[2] + (this.b[2] - this.a[2]) * k + sin(k * PI) * 5; if (this.t >= 1) { this.t = -1; this.show(false); this.then?.(); } } this.body.yaw += delta * 4; this.put(); }; p.fly = (a, b, then) => { Object.assign(p, { a, b, then, t: 0 }); p.show(true); }; }
  [[9, 18, 2], [38, 14, 0], [35, 24, 6]].forEach(([u, w, look], i) => new Doll(scene, u, w, { look, *script(me) {
    me.text = say("Looking for something to watch", "Ищет, что посмотреть"); yield ["go", u + between(-3, 3), w + between(-2, 2)]; yield ["look", 24, 16]; yield ["wait", between(2, 6) + i];
    if (busy) return;
    busy = true; const [icon, got] = GOT[next % 3]; next += 1; let done = false;
    me.text = say("Sending a link", "Кидает ссылку"); yield () => me.think("link"); yield ["wait", 1, "point"]; yield () => link.fly([me.u, me.w, 7], [24, 16, 3], () => got.fly([24, 16, 3], [me.u, me.w, 7], () => { done = true; })); while (!done) yield ["wait", 0.3];
    me.text = say("Got it", "Получает файл"); yield () => { me.think(icon); busy = false; }; yield ["wait", 0.8, "afraid"]; yield ["wait", 2.4];
  } }));
}

// ---------- On pause ----------
function kartext(scene, Doll) {
  scene.text = say("On pause. Everybody is having a rest.", "На паузе. Все отдыхают.");
  new Doll(scene, 34.4, 9.6, { look: 3, h: 4.4, text: say("Asleep. The project is on pause.", "Спит. Проект на паузе."), *script(me) { yield ["look", 34.4, 40]; yield () => me.think("sleep", 3); yield ["wait", 5, "lie"]; } });
  new Doll(scene, 24, 14, { look: 2, *script(me) {
    me.text = say("Wiping the dust off the camera", "Протирает пыль с камеры"); yield ["go", 13, 18]; yield ["look", 9, 18]; yield ["wait", 4, "pick"]; me.text = say("Looking at the dark screen", "Смотрит на тёмный экран"); yield ["go", 24.5, 12.6]; yield ["look", 24.5, 0]; yield ["wait", 3]; yield () => me.think("sleep"); yield ["wait", 2];
    me.text = say("Sitting on a box", "Сидит на коробке"); yield ["go", 25.6, 23]; yield ["look", 26, 40]; yield ["wait", 6, "sit"];
  } });
}
