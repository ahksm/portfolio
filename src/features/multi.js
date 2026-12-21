// Others on the island: everybody who plays at the same time, through the room of worker/room.js (GET /api/room, a
// WebSocket). They walk, sit and wave in the body of the F5 view (src/features/view.js) with their nickname over the
// head, their chat lines float over them for a few seconds, their snowballs fly here too. "На острове: N" at the top
// says how many; Tab, or that number on a phone, lists who is where. Alone on the island the page sends nothing but a
// ping now and then; with others it sends where it is only while it moves (the costs are worked out in worker/room.js).
// The shared rounds of the mini-games are src/features/rounds.js.
//
//   game.multi: { on, me, others, count, nameOf(id), say(text) -> true if others hear it, send(data), listen(kind, fn),
//                 near(blocks) -> how many others stand that near, met (how many others this visit has met), tired }
import * as THREE from "three";
import { span } from "../chat.js";
import { arg } from "../command-parser.js";
import { pick } from "../lang.js";
import { linesTag, nameTag } from "../panels.js";
import { WARPS } from "../places.js";
import { who } from "../who.js";

const TEXT = {
  here: { en: "On the island: %n", ru: "На острове: %n" },
  list: { en: "Who is here", ru: "Кто на острове" },
  you: { en: "you", ru: "вы" },
  guest: { en: "Guest %n", ru: "Гость %n" },
  guestWord: { en: "Guest_%n", ru: "Гость_%n" }, // for /tp, one word
  adult: { en: "Player 18+ #%s", ru: "Игрок 18+ #%s" },
  hidden: { en: "Player #%s", ru: "Игрок #%s" },
  far: { en: "%n m", ru: "%n м" },
  away: { en: "somewhere on the way", ru: "где-то в пути" },
  wave: { en: "Wave", ru: "Помахать" },
  waves: { en: "* %s waves", ru: "* %s машет рукой" },
  close: { en: "Close", ru: "Закрыть" },
  came: { en: "%s is on the island", ru: "%s на острове" },
  went: { en: "%s has left", ru: "%s уходит с острова" },
  first: {
    en: "Other visitors are on the island now. They see you, and everybody reads what you write in the chat. The list is under Tab.",
    ru: "Сейчас на острове есть другие посетители. Они вас видят, а всё, что вы пишете в чат, читают все. Список — по Tab."
  },
  firstTouch: {
    en: "Other visitors are on the island now. They see you, and everybody reads what you write in the chat. The list is behind the number at the top.",
    ru: "Сейчас на острове есть другие посетители. Они вас видят, а всё, что вы пишете в чат, читают все. Список — под числом вверху."
  },
  refused: { en: "The others did not get that line: such words are not let through here.", ru: "Эта строка не дошла до других: такие слова здесь не пропускаются." },
  tired: { en: "The island has had many visitors today: the others will stand still until tomorrow. The chat still works.", ru: "Сегодня на острове было очень много гостей: до завтра остальные будут стоять на месте. Чат работает." },
  tp: { en: "Teleported to %s", ru: "Телепорт к игроку %s" },
  nowhere: { en: "%s can't be reached right now", ru: "К игроку %s сейчас не попасть" },
  tpHelp: { en: "teleport to a place, coordinates or another visitor", ru: "телепорт к месту, по координатам или к другому посетителю" }
};
const DELAY = 260; // ms the others are drawn behind what is known of them: two of their messages are always at hand
const NEAR = 48; // blocks: with nobody that near, a position a second is enough
const BODY = 48, TAG = 64; // blocks: a body is drawn this far, its name a little further
const HEAD = 2.1; // blocks over the feet for the name
const SAYS = 5000; // ms a chat line stays over the head
const QUIET = 120000; // ms in a hidden tab before the page leaves the room
const SIT = 1, SNEAK = 2, GLIDE = 4, FLY = 8, SWING = 16, HIDDEN = 32;
const TAU = Math.PI * 2;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, limit) => Math.max(-limit, Math.min(limit, v));
const fill = (text, values) => Object.entries(values).reduce((line, [key, value]) => line.replace(key, value), pick(text));

export function multi(game) {
  const { player, entities, reader, gui } = game;
  if (!entities || !window.WebSocket) return;
  const others = new Map(); // id -> { id, nick, mask, body, tag, states, ... }
  const listeners = new Map();
  let socket = null, me = 0, opened = false, inWorld = false, retry = 0, retryTimer = 0, quietTimer = 0, heartbeat = 0;
  let config = { rate: 4, slow: 1, heartbeat: 45000, tired: false };
  const met = new Set(); // whom this visit has met: for the note about the visit (src/features/visits.js)

  // ---------- Names ----------
  function nameOf(id, lang) {
    const one = others.get(id), pickIn = (text) => (lang ? text[lang] : pick(text));
    if (!one) return "";
    if (one.mask) return pickIn(one.mask.adult ? TEXT.adult : TEXT.hidden).replace("%s", one.mask.tag);
    return one.nick ?? pickIn(TEXT.guest).replace("%n", id);
  }
  // The word that /tp takes for somebody.
  const wordOf = (one) => (one.nick && !one.mask ? one.nick : pick(TEXT.guestWord).replace("%n", one.id));

  // ---------- The line to the room ----------
  function connect() {
    if (socket || !inWorld || document.hidden) return;
    clearTimeout(retryTimer);
    const url = `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/room`;
    try { socket = new WebSocket(url); } catch { socket = null; again(); return; }
    const mine = socket;
    opened = false;
    mine.onmessage = ({ data }) => { if (socket === mine) heard(data); };
    mine.onclose = ({ code }) => { if (socket !== mine) return; socket = null; clearInterval(heartbeat); forget(); again(code); };
    mine.onerror = () => {};
  }
  function leave() {
    clearTimeout(retryTimer);
    if (!socket) return;
    const old = socket;
    socket = null;
    clearInterval(heartbeat);
    try { old.close(1000, "bye"); } catch { /* gone */ }
    forget();
  }
  // Again after a while, longer every time the room did not answer; a page it sent away for flooding waits ten minutes.
  function again(code) {
    if (!inWorld || document.hidden) return;
    retry = code === 1008 ? 7 : Math.min(retry + 1, 7);
    if (code === 4000) return; // the same visitor has come in another tab
    retryTimer = setTimeout(connect, [2, 5, 15, 30, 60, 180, 300, 600][retry] * 1000);
  }
  const send = (data) => { if (socket?.readyState === 1 && opened) socket.send(typeof data === "string" ? data : JSON.stringify(data)); };
  function heard(text) {
    if (text === "pong") return;
    let data;
    try { data = JSON.parse(text); } catch { return; }
    if (!Array.isArray(data)) return;
    if (data[0] === "hi") { welcome(data); return; }
    for (const event of data) if (Array.isArray(event)) handle(event);
  }
  function welcome([, id, roster, rounds, settings]) {
    forget();
    opened = true;
    retry = 0;
    me = id;
    config = { ...config, ...settings };
    clearInterval(heartbeat);
    heartbeat = setInterval(() => send("ping"), config.heartbeat);
    for (const [them, nick, mask, state, item] of roster) { const one = meet(them, nick, mask); if (state) one.push(state); hold(one, item); }
    dirty = true;
    emit("hi", rounds);
    counted();
  }
  function handle(event) {
    const [kind, id] = event;
    if (kind === "p") others.get(id)?.push(event.slice(2));
    else if (kind === "j") { meet(id, event[2], event[3]); dirty = true; counted(); }
    else if (kind === "l") { const one = others.get(id); if (one) { part(one); counted(); } }
    else if (kind === "c") said(id, event[2]);
    else if (kind === "e") waved(id);
    else if (kind === "i") { const one = others.get(id); if (one) hold(one, event[2]); }
    else if (kind === "s") thrown(id, event.slice(2));
    else if (kind === "!") notice(event[1], event.slice(2));
    emit(kind, event);
  }
  const emit = (kind, event) => { for (const fn of listeners.get(kind) ?? []) { try { fn(event); } catch (error) { console.error(error); } } };

  // ---------- The others ----------
  function meet(id, nick, mask) {
    let one = others.get(id);
    if (one) { Object.assign(one, { nick, mask }); one.tag.redraw(); return one; }
    const body = entities.add("visitor", { feet: player.pos.toArray(), range: BODY });
    body.visible = false;
    one = {
      id, nick, mask, body, states: [], seen: false, yaw: 0, look: 0, strike: -1, wave: 0, hurt: 0, held: null, item: null, bubble: null, bubbleTimer: 0,
      push(state) {
        const [x, y, z, yaw, pitch, flags] = state, now = performance.now(), last = this.states.at(-1);
        this.states.push({ at: Math.max(now, (last?.at ?? 0) + 1), x: x / 16, y: y / 16, z: z / 16, yaw: (yaw / 256) * TAU, pitch: (pitch / 64) * (Math.PI / 2), flags });
        if (this.states.length > 6) this.states.shift();
        if (flags & SWING) this.strike = 0;
      }
    };
    body.nick = ""; // snowballs.js says who has thrown
    others.set(id, one); // before the tag, which is drawn at once with the name
    one.tag = reader.addTag(body.object, HEAD, (lang) => nameTag(nameOf(id, lang)), { range: TAG });
    met.add(nick ?? mask?.tag ?? `guest ${id}`);
    if (opened) gui.chat(span(fill(TEXT.came, { "%s": nameOf(id) }), "yellow"));
    return one;
  }
  function part(one, quiet = false) {
    if (!quiet) gui.chat(span(fill(TEXT.went, { "%s": nameOf(one.id) }), "yellow"));
    one.tag.remove(); one.bubble?.remove(); clearTimeout(one.bubbleTimer);
    one.body.remove();
    others.delete(one.id);
  }
  function forget() { for (const one of [...others.values()]) part(one, true); counted(); }
  // What is in their hand, in their body's right hand, as view.js holds it.
  function hold(one, item) {
    if (item === one.item) return;
    one.item = item;
    one.held?.remove(); one.held = null;
    if (!item) return;
    const held = one.body.hold("rightArm", { item: item.includes("/") ? item : `item/${item}`, at: [1, 9.6, -3.6], turn: [0.1, -Math.PI / 2, 1.95], size: 0.62 });
    one.held = held;
    held.ready?.catch(() => { held.remove(); if (one.held === held) one.held = null; });
  }
  // A chat line: in the chat, and over the head for a few seconds.
  function said(id, text) {
    const one = others.get(id);
    if (!one || typeof text !== "string") return;
    gui.chat(`<${nameOf(id)}> `, text);
    one.bubble?.remove(); clearTimeout(one.bubbleTimer);
    const lines = wrapLines(text);
    one.bubble = reader.addTag(one.body.object, HEAD + 0.3 + lines.length * 0.26, () => linesTag(lines), { range: 24 });
    one.bubbleTimer = setTimeout(() => { one.bubble?.remove(); one.bubble = null; }, SAYS);
  }
  function wrapLines(text, width = 28, most = 3) {
    const lines = [];
    for (const word of text.split(" ")) {
      const last = lines.at(-1);
      if (last !== undefined && (last + " " + word).length <= width) lines[lines.length - 1] = `${last} ${word}`;
      else lines.push(word.length > width ? `${word.slice(0, width - 1)}…` : word);
    }
    return lines.length > most ? [...lines.slice(0, most - 1), `${lines[most - 1].slice(0, width - 1)}…`] : lines;
  }
  function waved(id) {
    const one = others.get(id);
    if (!one) return;
    one.wave = 2.5;
    gui.chat(span(fill(TEXT.waves, { "%s": nameOf(id) }), "gray italic"));
  }
  function notice(what) {
    if (what === "refused") gui.chat(span(pick(TEXT.refused), "gray"));
    else if (what === "tired") { config.tired = true; gui.chat(span(pick(TEXT.tired), "gray")); }
  }

  // ---------- Snowballs: theirs fly here, ours splash on them ----------
  const from = new THREE.Vector3(), way = new THREE.Vector3();
  function thrown(id, [x, y, z, dx, dy, dz]) {
    const one = others.get(id);
    if (!one || !game.snowballs) return;
    one.strike = 0;
    game.snowballs.throw(from.set(x / 16, y / 16, z / 16), way.set(dx, dy, dz).normalize(), { by: one.body });
  }
  game.on("thrown", (at, direction) => {
    if (!others.size) return;
    const q = (v, k, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v * k)));
    send(["s", q(at.x, 16, -4800, 4800), q(at.y, 16, -1600, 3200), q(at.z, 16, -4800, 4800), q(direction.x, 64, -64, 64), q(direction.y, 64, -64, 64), q(direction.z, 64, -64, 64)]);
  });
  game.snowballs?.catchers.add((_, to, ball) => {
    for (const one of others.values()) {
      const { body } = one;
      if (!body.visible || body === ball.by) continue;
      const { x, y, z } = body.pos;
      if (Math.abs(to.x - x) < 0.5 && Math.abs(to.z - z) < 0.5 && to.y > y - 0.1 && to.y < y + 1.9) { one.hurt = 1; return to.clone(); }
    }
    return null;
  });

  // ---------- Drawing them ----------
  const AWAY = new THREE.Vector3();
  game.onFrame((delta) => {
    const now = performance.now() - DELAY;
    for (const one of others.values()) {
      const { body, states } = one;
      if (!states.length) continue;
      // The two states around the moment drawn; past the newest it waits there.
      let i = states.length - 1;
      while (i > 0 && states[i - 1].at > now) i -= 1;
      const b = states[i], a = states[Math.max(0, i - 1)];
      const k = b === a || b.at <= a.at ? 1 : Math.max(0, Math.min(1, (now - a.at) / (b.at - a.at)));
      const jump = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) > 6; // a teleport: no gliding through the island
      const f = jump ? (k < 1 ? 0 : 1) : k;
      AWAY.set(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f);
      const moved = Math.hypot(AWAY.x - body.pos.x, AWAY.z - body.pos.z), first = !one.seen;
      body.pos.copy(AWAY);
      one.seen = true;
      const flags = b.flags;
      body.visible = !(flags & HIDDEN);
      const head = a.yaw + wrap(b.yaw - a.yaw) * f;
      // The body turns where they walk and lags behind the head when they stand, as the F5 body does.
      if (first) one.yaw = head;
      else if (flags & SIT) { if (Math.abs(wrap(head - one.yaw)) > 1.2) one.yaw = head - Math.sign(wrap(head - one.yaw)) * 1.2; }
      else if (moved > 0.01 && moved < 2 && !(flags & GLIDE)) {
        let to = Math.atan2(-(b.x - a.x), -(b.z - a.z));
        if (Math.abs(wrap(to - head)) > 1.65) to += Math.PI;
        one.yaw += wrap(to - one.yaw) * Math.min(1, delta * 10);
        if (Math.abs(wrap(head - one.yaw)) > 1.3) one.yaw = head - Math.sign(wrap(head - one.yaw)) * 1.3;
      } else if (flags & GLIDE) one.yaw = head;
      else if (Math.abs(wrap(head - one.yaw)) > 0.87) one.yaw += wrap(head - one.yaw) - Math.sign(wrap(head - one.yaw)) * 0.87;
      body.yaw = one.yaw;
      const pitch = a.pitch + (b.pitch - a.pitch) * f;
      body.look.yaw = clamp(-wrap(head - one.yaw), 1.3);
      body.look.pitch = flags & GLIDE ? 0 : clamp(-pitch, 1.4);
      const step = flags & (SIT | FLY | GLIDE) ? 0 : Math.min(1, (moved / Math.max(delta, 1e-3)) / 4.3);
      body.walk.speed += (step - body.walk.speed) * Math.min(1, delta * 12);
      body.walk.at += body.walk.speed * delta * 20;
      body.is.sit = flags & SIT ? 1 : 0;
      body.is.sneak = Math.max(0, Math.min(1, (body.is.sneak ?? 0) + (flags & SNEAK ? 1 : -1) * delta * 14));
      body.is.glide = (body.is.glide ?? 0) + ((flags & GLIDE ? 1 : 0) - (body.is.glide ?? 0)) * Math.min(1, delta * 6);
      body.tilt = Math.PI / 2 - pitch;
      body.is.hold = one.held ? 1 : 0;
      if (one.strike >= 0) { one.strike += delta / 0.3; if (one.strike >= 1) one.strike = -1; }
      body.is.swing = Math.max(0, one.strike);
      one.wave = Math.max(0, one.wave - delta);
      body.is.wave = Math.min(1, one.wave * 2);
      one.hurt = Math.max(0, one.hurt - delta * 2.2);
      body.hurt = one.hurt;
      body.nick = nameOf(one.id);
    }
  });

  // ---------- Where this visitor is, while others are there ----------
  let sent = null, sentAt = 0, dirty = false, swung = false, itemSent;
  const quantise = () => {
    const { pos } = player, yaw = ((player.yaw % TAU) + TAU) % TAU;
    let flags = (player.vehicle ? SIT : 0) | (player.sneaking ? SNEAK : 0) | (player.gliding ? GLIDE : 0) | (player.flying ? FLY : 0) | (swung ? SWING : 0);
    if (player.noclip || game.powers?.mode === "spectator") flags |= HIDDEN;
    return [Math.round(pos.x * 16), Math.round(pos.y * 16), Math.round(pos.z * 16), Math.round((yaw / TAU) * 256) % 256, Math.round(clamp(player.pitch, Math.PI / 2) / (Math.PI / 2) * 64), flags]
      .map((v, i) => Math.max([-4800, -1600, -4800, 0, -64, 0][i], Math.min([4800, 3200, 4800, 255, 64, 255][i], v)));
  };
  const nearest = () => { let best = Infinity; for (const { body } of others.values()) best = Math.min(best, body.pos.distanceTo(player.pos)); return best; };
  for (const name of ["swing", "used", "touched"]) game.on(name, () => { if (others.size) swung = true; });
  game.onTick(() => {
    if (!opened || !others.size) return;
    const item = (() => { const held = game.held?.(); const icon = typeof held?.icon === "function" ? held.icon() : held?.icon; return typeof icon === "string" && /^([a-z0-9_]+\/)?[a-z0-9_]+$/.test(icon) ? icon : null; })();
    if (item !== itemSent || dirty) { itemSent = item; send(["i", item]); }
    if (config.tired) return;
    const now = performance.now(), state = quantise(), every = 1000 / (nearest() < NEAR ? config.rate : config.slow);
    if ((dirty || !sent || state.some((v, i) => v !== sent[i])) && now - sentAt >= every - 5) {
      send(["p", ...state]);
      sent = state; sentAt = now; dirty = false; swung = false;
    }
  });

  // ---------- In and out ----------
  game.on("entered", () => { inWorld = true; connect(); });
  game.on("left", () => { inWorld = false; leave(); });
  document.addEventListener("visibilitychange", () => {
    clearTimeout(quietTimer);
    if (document.hidden) quietTimer = setTimeout(leave, QUIET);
    else connect();
  });
  window.addEventListener("pagehide", leave);

  // ---------- "На острове: N" and the list ----------
  const hud = document.querySelector("#hud");
  const counter = document.createElement("button");
  counter.type = "button";
  counter.className = "others-count";
  counter.hidden = true;
  const count = document.createElement("span"), key = document.createElement("kbd");
  key.textContent = "Tab";
  counter.append(count, key);
  hud.append(counter);
  const list = document.createElement("div");
  list.className = "others-list";
  list.hidden = true;
  document.body.append(list);
  const opener = Object.assign(document.createElement("button"), { type: "button", className: "touch-button small touch-who" });
  opener.hidden = true;
  const number = document.createElement("b");
  opener.append(number);
  document.querySelector(".touch-top")?.prepend(opener);
  let told = false;
  function counted() {
    const n = others.size;
    counter.hidden = opener.hidden = !n;
    document.body.classList.toggle("others-here", n > 0);
    count.textContent = fill(TEXT.here, { "%n": n + 1 });
    number.textContent = String(n + 1);
    opener.ariaLabel = pick(TEXT.list);
    if (!n) showList(false); else if (!list.hidden) drawList();
    if (n && !told && opened) { told = true; gui.chat(span(pick(game.isTouch ? TEXT.firstTouch : TEXT.first), "gray")); }
  }
  const places = WARPS.filter((w) => !w.secret);
  function placeOf({ x, y, z }) {
    let best = null, far = 36;
    for (const warp of places) { const d = Math.hypot(warp.feet[0] - x, (warp.feet[1] - y) * 1.5, warp.feet[2] - z); if (d < far) { far = d; best = warp; } }
    return best ? pick(best.name) : pick(TEXT.away);
  }
  const el = (tag, className, text) => { const node = document.createElement(tag); node.className = className; if (text !== undefined) node.textContent = text; return node; };
  function drawList() {
    const rows = [[`${who.name || pick(TEXT.guest).replace("%n", me)} (${pick(TEXT.you)})`, placeOf(player.pos), ""]];
    for (const one of [...others.values()].sort((a, b) => a.body.pos.distanceTo(player.pos) - b.body.pos.distanceTo(player.pos))) {
      rows.push([nameOf(one.id), one.seen ? placeOf(one.body.pos) : "…", one.seen ? fill(TEXT.far, { "%n": Math.round(one.body.pos.distanceTo(player.pos)) }) : ""]);
    }
    const table = el("div", "others-rows");
    for (const [name, where, far] of rows) { const row = el("p", ""); row.append(el("span", "who", name), el("span", "where", where), el("span", "far", far)); table.append(row); }
    const buttons = el("div", "others-buttons");
    const waveButton = el("button", "button", pick(TEXT.wave));
    waveButton.type = "button";
    waveButton.onclick = () => wave();
    buttons.append(waveButton);
    if (game.isTouch) { const close = el("button", "button", pick(TEXT.close)); close.type = "button"; close.onclick = () => showList(false); buttons.append(close); }
    list.replaceChildren(el("h2", "", `${pick(TEXT.list)}: ${others.size + 1}`), table, buttons);
  }
  let listTimer = 0;
  function showList(on) {
    list.hidden = !on;
    clearInterval(listTimer);
    if (on) { drawList(); listTimer = setInterval(drawList, 1000); }
  }
  counter.onclick = opener.onclick = () => showList(list.hidden && others.size > 0);
  game.on("key", (code) => { if (code === "Tab" && others.size) showList(true); else if (code === "KeyG" && others.size) wave(); });
  window.addEventListener("keyup", (event) => { if (event.code === "Tab" && !game.isTouch) showList(false); });
  game.on("left", () => showList(false));
  function wave() {
    if (!others.size) return;
    send(["e", "wave"]);
    const body = game.view?.body;
    if (body) { body.is.wave = 1; setTimeout(() => { body.is.wave = 0; }, 2500); }
  }

  // ---------- /tp to somebody ----------
  const tp = game.commands?.find("tp");
  if (tp) {
    tp.help = TEXT.tpHelp;
    tp.forms.push({ args: [arg.choice("player", () => [...others.values()].map(wordOf))], run: ({ player: word }) => {
      const one = [...others.values()].find((other) => wordOf(other) === word);
      const state = one?.states.at(-1);
      if (!state || state.flags & HIDDEN || !game.travel) { gui.chat(span(fill(TEXT.nowhere, { "%s": word }), "red")); return; }
      game.travel.to({ feet: [state.x + 0.8, state.y, state.z], yaw: 180 - (state.yaw * 180) / Math.PI }, () => gui.chat(fill(TEXT.tp, { "%s": nameOf(one.id) })));
    } });
  }

  game.multi = {
    get on() { return opened; }, get me() { return me; }, others, get count() { return others.size; }, get tired() { return config.tired; },
    get met() { return met.size; }, nameOf,
    say(text) { if (!opened || !others.size) return false; send(["c", [...text].slice(0, 100).join("")]); return true; },
    send, listen(kind, fn) { if (!listeners.has(kind)) listeners.set(kind, new Set()); listeners.get(kind).add(fn); },
    near(blocks) { let n = 0; for (const { body, seen } of others.values()) if (seen && body.visible && body.pos.distanceTo(player.pos) < blocks) n += 1; return n; },
    wave
  };
}
