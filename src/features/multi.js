// Others on the island: everybody who plays at the same time, through the room of worker/room.js (GET /api/room, a
// WebSocket). They walk, sit, ride and wave in the body of the F5 view (src/features/view.js), each in a haori of their own
// colour, with their nickname over the head; their chat lines float over them for a few seconds, their snowballs fly here
// too. Alone on the island the page sends nothing but a ping now and then; with others it sends where it is only while it
// moves (the costs are worked out in worker/room.js). How many there are, the list, waving and /tp to somebody are
// src/features/company.js, the shared rounds of the mini-games src/features/rounds.js.
//
//   game.multi: { on, me, others (id -> { nick, mask, body, ... }), count, met (how many others this visit has met), tired,
//                 nameOf(id), say(text) -> true if others hear it, send(data), listen(kind, fn),
//                 near(blocks) -> how many others stand that near, nearest() -> blocks to the nearest one, talking -> somebody
//                 else has written in the chat a moment ago, at([x, y, z]) -> the id of the one in that place or 0, fade:
//                 blocks within which they are see-through (a race: src/features/rounds.js) }
//   listen("change", fn): somebody has come or gone; "off": the line is gone; the rest are the room's own messages.
import * as THREE from "three";
import { span } from "../chat.js";
import { pick } from "../lang.js";
import { linesTag, nameTag } from "../panels.js";
import { DELAY, Track, stamp, wrap } from "../track.js";
import { who } from "../who.js";
import { dress } from "./view.js";

const TEXT = {
  guest: { en: "Guest %n", ru: "Гость %n" },
  adult: { en: "Player 18+ #%s", ru: "Игрок 18+ #%s" },
  hidden: { en: "Player #%s", ru: "Игрок #%s" },
  waves: { en: "* %s waves", ru: "* %s машет рукой" },
  came: { en: "%s is on the island", ru: "%s теперь на острове" },
  went: { en: "%s has left the island", ru: "%s больше не на острове" },
  refused: { en: "The others did not get that line: such words are not let through here.", ru: "Эта строка не дошла до других: такие слова здесь не пропускаются." },
  slow: { en: "The others did not get that line: too many at once. Wait a couple of seconds.", ru: "Эта строка не дошла до других: слишком много подряд. Подождите пару секунд." },
  tired: { en: "The island has had very many visitors today: until tomorrow the others stand still. The chat works.", ru: "Сегодня на острове было очень много гостей: до завтра остальные стоят на месте. Чат работает." }
};
const NEAR = 48; // blocks: with nobody that near, a position a second is enough
const BODY = 48, TAG = 64; // blocks: a body is drawn this far, its name a little further
const HANDS = 18, FEW = 12; // blocks: what they hold is drawn this far, an item is many small boxes; half as far with more others than that
const HEAD = 2.1; // blocks over the feet for the name
const SAYS = 6000; // ms a chat line stays over the head
const TALK = 40000; // ms after somebody's line in which plain words are meant for people, not for the allay
const QUIET = 120000; // ms in a hidden tab before the page leaves the room
const CROWD = 10; // with more others than this nobody is told who comes and goes
const BACK = 8000; // ms: whoever is back so soon had not left
const SIT = 1, SNEAK = 2, GLIDE = 4, FLY = 8, SWING = 16, HIDDEN = 32, CART = 64;
const SEAT = 0.41; // blocks from the feet of somebody in a minecart up to its floor (src/features/minecart.js)
const CLEAR = 1.3, GHOST = [1, 1, 1, 0.35], SOLID = [1, 1, 1]; // in a race, blocks: nearer than this others are not drawn at all; how they look when near
const TAU = Math.PI * 2;
const clamp = (v, limit) => Math.max(-limit, Math.min(limit, v));
const between = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v)));

export function multi(game) {
  const { player, entities, reader, gui } = game;
  if (!entities || !window.WebSocket) return;
  const others = new Map(); // id -> { id, nick, mask, body, tag, track, ... }
  const listeners = new Map();
  let socket = null, me = 0, opened = false, inWorld = false, retry = 0, retryTimer = 0, quietTimer = 0, heartbeat = 0, named = "";
  let config = { rate: 4, slow: 1, heartbeat: 45000, tired: false };
  const met = new Set(); // whom this visit has met: for the note about the visit (src/features/visits.js)

  // ---------- Names ----------
  const label = ({ id, nick, mask }, lang) => {
    const say = (text) => (lang ? text[lang] : pick(text));
    return mask ? say(mask.adult ? TEXT.adult : TEXT.hidden).replace("%s", mask.tag) : nick ?? say(TEXT.guest).replace("%n", id);
  };
  const nameOf = (id, lang) => (others.has(id) ? label(others.get(id), lang) : "");

  // ---------- The line to the room ----------
  function connect() {
    if (socket || !inWorld || document.hidden) return;
    clearTimeout(retryTimer);
    named = who.name;
    const url = `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/room`;
    try { socket = new WebSocket(url); } catch { socket = null; again(); return; }
    const mine = socket;
    opened = false;
    mine.onmessage = ({ data }) => { if (socket === mine) heard(data); };
    mine.onclose = ({ code }) => { if (socket === mine) { hangUp(); again(code); } };
    mine.onerror = () => {};
  }
  function hangUp() {
    socket = null; opened = false;
    clearInterval(heartbeat);
    for (const one of [...others.values()]) part(one);
    emit("off"); emit("change");
  }
  function leave() {
    clearTimeout(retryTimer);
    if (!socket) return;
    const old = socket;
    hangUp();
    try { old.close(1000, "bye"); } catch { /* gone */ }
  }
  // Again after a while, longer every time the room did not answer; a page it sent away for flooding waits ten minutes, and so
  // does one that the owner's switch has cut off (4003).
  function again(code) {
    if (!inWorld || document.hidden || code === 4000) return; // 4000: the same visitor has come in another tab
    retry = code === 1008 || code === 4003 ? 7 : Math.min(retry + 1, 7);
    retryTimer = setTimeout(connect, [2, 5, 15, 30, 60, 180, 300, 600][retry] * 1000 * (0.8 + Math.random() * 0.4)); // not everybody at once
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
    for (const one of [...others.values()]) part(one);
    opened = true; retry = 0; me = id;
    config = { ...config, ...settings };
    clearInterval(heartbeat);
    heartbeat = setInterval(() => send("ping"), config.heartbeat);
    if (game.view?.body) game.view.body.skin = dress(entities, id); // F5 shows the visitor as the others see them
    for (const [them, nick, mask, state, item] of roster) { const one = meet(them, nick, mask); if (state) moved(one, state); hold(one, item); }
    dirty = true; sent = null; itemSent = undefined;
    emit("hi", rounds); emit("change");
  }
  function handle(event) {
    const [kind, id] = event, one = others.get(id);
    if (kind === "p") { if (one) moved(one, event.slice(2)); }
    else if (kind === "j") { came(meet(id, event[2], event[3])); dirty = true; itemSent = undefined; emit("change"); }
    else if (kind === "l") { if (one) { part(one); went(one); emit("change"); } }
    else if (kind === "c") said(id, event[2]);
    else if (kind === "e") { if (one) { one.wave = 2.5; tell(TEXT.waves, nameOf(id), "gray italic"); } }
    else if (kind === "i") { if (one) hold(one, event[2]); }
    else if (kind === "s") thrown(one, event.slice(2));
    else if (kind === "h") struck(one, event[2]);
    else if (kind === "!") { if (id === "refused") tell(TEXT.refused); else if (id === "slow") tell(TEXT.slow); else if (id === "tired") { config.tired = true; tell(TEXT.tired); } }
    emit(kind, event);
  }
  const emit = (kind, event) => { for (const fn of listeners.get(kind) ?? []) { try { fn(event); } catch (error) { console.error(error); } } };
  const tell = (text, name = "", className = "gray") => gui.chat(span(pick(text).replace("%s", name), className));

  // Who comes and goes is told in the chat, but not to a crowd, and not of somebody whose phone has only blinked.
  const leaving = new Map(); // name -> the timer of its "has left"
  function came(one) {
    const name = label(one, "en"), timer = leaving.get(name);
    if (timer) { clearTimeout(timer); leaving.delete(name); } else if (others.size <= CROWD) tell(TEXT.came, nameOf(one.id), "yellow");
  }
  function went(one) {
    const name = label(one, "en"), shown = label(one);
    clearTimeout(leaving.get(name));
    leaving.set(name, setTimeout(() => { leaving.delete(name); if (others.size <= CROWD) tell(TEXT.went, shown, "yellow"); }, BACK));
  }

  // ---------- The others ----------
  function meet(id, nick, mask) {
    const known = others.get(id);
    if (known) { Object.assign(known, { nick, mask }); known.tag.redraw(); return known; }
    const body = entities.add("visitor", { skin: dress(entities, id), feet: player.pos.toArray(), range: BODY });
    body.visible = false;
    body.far = true; // src/features/snowballs.js: whether their throw has hit is said by their own page
    const one = { id, nick, mask, body, track: new Track(), spot: {}, seen: false, yaw: 0, strike: -1, wave: 0, hurt: 0, held: null, item: null, bubble: null, bubbleTimer: 0, cart: null };
    others.set(id, one); // before the tag, which is drawn at once with the name
    one.tag = reader.addTag(body.object, HEAD, (lang) => nameTag(nameOf(id, lang)), { range: TAG });
    met.add(nick ?? mask?.tag ?? `guest ${id}`);
    return one;
  }
  function part(one) {
    one.tag.remove(); one.bubble?.remove(); clearTimeout(one.bubbleTimer);
    one.cart?.remove(); one.body.remove();
    others.delete(one.id);
  }
  function moved(one, state) {
    one.track.push(state, performance.now());
    if (state[5] & SWING) one.strike = 0;
  }
  // What is in their hand, in their body's right hand, as view.js holds it.
  function hold(one, item) {
    if (item === one.item) return;
    one.item = item;
    one.held?.remove(); one.held = null;
    if (!item) return;
    const held = one.body.hold("rightArm", { item: item.includes("/") ? item : `item/${item}`, at: [1, 9.6, -3.6], turn: [0.1, -Math.PI / 2, 1.95], size: 0.62 });
    one.held = held;
    held.ready?.catch(() => { held.remove(); if (one.held === held) one.held = null; }); // a picture that is not there
  }

  // A chat line: in the chat, and over the head for a few seconds.
  let spoken = -Infinity;
  function said(id, text) {
    const one = others.get(id);
    if (!one || typeof text !== "string") return;
    spoken = performance.now();
    gui.chat(`<${nameOf(id)}> `, text);
    one.bubble?.remove(); clearTimeout(one.bubbleTimer);
    const lines = fold(text);
    one.bubble = reader.addTag(one.body.object, HEAD + 0.2 + lines.length * 0.16, () => linesTag(lines), { range: 24 });
    one.bubbleTimer = setTimeout(() => { one.bubble?.remove(); one.bubble = null; }, SAYS + text.length * 25);
  }
  function fold(text, width = 30, most = 4) {
    const lines = [];
    for (const word of text.split(" ")) {
      const last = lines.at(-1);
      if (last !== undefined && last.length + 1 + word.length <= width) lines[lines.length - 1] = `${last} ${word}`;
      else lines.push(word.length > width ? `${word.slice(0, width - 1)}…` : word);
    }
    return lines.length > most ? [...lines.slice(0, most - 1), `${lines[most - 1].slice(0, width - 1)}…`] : lines;
  }

  // ---------- Snowballs: theirs fly here, ours splash on them ----------
  const from = new THREE.Vector3(), way = new THREE.Vector3();
  function thrown(one, [x, y, z, dx, dy, dz]) {
    if (!one || !game.snowballs) return;
    one.strike = 0;
    game.snowballs.throw(from.set(x / 16, y / 16, z / 16), way.set(dx, dy, dz).normalize(), { by: one.body });
  }
  // Somebody's snowball has hit this visitor or another one, as the page of whoever has thrown it saw it.
  function struck(by, id) {
    if (id === me) { game.snowballs?.got(by ? label(by) : "?"); return; }
    const one = others.get(id);
    if (one) one.hurt = 1;
  }
  game.on("thrown", (at, direction) => {
    if (!others.size) return;
    send(["s", between(at.x * 16, -4800, 4800), between(at.y * 16, -1600, 3200), between(at.z * 16, -4800, 4800), ...[direction.x, direction.y, direction.z].map((v) => between(v * 64, -64, 64))]);
  });
  game.snowballs?.catchers.add((_, to, ball) => {
    for (const { id, body } of others.values()) {
      if (!body.visible || body === ball.by) continue;
      const { x, y, z } = body.pos;
      if (Math.abs(to.x - x) > 0.5 || Math.abs(to.z - z) > 0.5 || to.y < y - 0.1 || to.y > y + 1.9) continue;
      if (!ball.by) { others.get(id).hurt = 1; send(["h", id]); gui.award("snowball"); }
      return to.clone();
    }
    return null;
  });

  // ---------- Drawing them ----------
  let fade = 0;
  game.onFrame((delta) => {
    if (!others.size) return;
    const now = performance.now(), first = !game.view || game.view.mode === "first";
    for (const one of others.values()) {
      const { body } = one, spot = one.track.at(now, one.spot);
      if (!spot) continue;
      const { flags, yaw: head } = spot;
      body.pos.set(spot.x, spot.y, spot.z);
      // Not drawn around the eyes of whoever stands in the same place.
      const inside = first && Math.hypot(spot.x - player.pos.x, spot.z - player.pos.z) < 0.55 && Math.abs(spot.y - player.pos.y) < 1.7;
      // In a race whoever runs right before the eyes would hide the next step: see-through when near, gone when very near.
      const away = fade && first ? body.pos.distanceTo(player.pos) : Infinity;
      body.visible = !(flags & HIDDEN) && !inside && away > CLEAR;
      body.sheer = away < fade;
      body.tint = body.sheer ? GHOST : SOLID;
      // The body turns where they walk and lags behind the head when they stand, as the F5 body does.
      const off = wrap(head - one.yaw);
      if (!one.seen) one.yaw = head;
      else if (flags & SIT) { if (Math.abs(off) > 1.2) one.yaw = head - Math.sign(off) * 1.2; }
      else if (flags & GLIDE) one.yaw = head;
      else if (spot.way !== null) {
        const to = Math.abs(wrap(spot.way - head)) > 1.65 ? spot.way + Math.PI : spot.way; // walking backwards
        one.yaw += wrap(to - one.yaw) * Math.min(1, delta * 10);
        const twist = wrap(head - one.yaw);
        if (Math.abs(twist) > 1.3) one.yaw = head - Math.sign(twist) * 1.3;
      } else if (Math.abs(off) > 0.87) one.yaw += off - Math.sign(off) * 0.87;
      one.seen = true;
      body.yaw = one.yaw;
      body.look.yaw = clamp(-wrap(head - one.yaw), 1.3);
      body.look.pitch = flags & GLIDE ? 0 : clamp(-spot.pitch, 1.4);
      const step = flags & (SIT | FLY | GLIDE) ? 0 : Math.min(1, spot.speed / 4.3);
      body.walk.speed += (step - body.walk.speed) * Math.min(1, delta * 12);
      body.walk.at += body.walk.speed * delta * 20;
      body.is.sit = flags & SIT ? 1 : 0;
      body.is.sneak = clamp01((body.is.sneak ?? 0) + (flags & SNEAK ? 1 : -1) * delta * 14);
      body.is.glide = (body.is.glide ?? 0) + ((flags & GLIDE ? 1 : 0) - (body.is.glide ?? 0)) * Math.min(1, delta * 6);
      body.tilt = Math.PI / 2 - spot.pitch;
      body.is.hold = one.held ? 1 : 0;
      if (one.held) one.held.hidden = body.sheer || body.distance > (others.size > FEW ? HANDS / 2 : HANDS);
      if (one.strike >= 0 && (one.strike += delta / 0.3) >= 1) one.strike = -1;
      body.is.swing = Math.max(0, one.strike);
      one.wave = Math.max(0, one.wave - delta);
      body.is.wave = Math.min(1, one.wave * 2);
      one.hurt = Math.max(0, one.hurt - delta * 2.2);
      body.hurt = one.hurt;
      ride(one, flags & CART);
    }
  });
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  // The minecart they ride in.
  function ride(one, on) {
    if (!on) { if (one.cart) { one.cart.remove(); one.cart = null; } return; }
    one.cart ??= entities.add("minecart", { range: BODY });
    one.cart.visible = one.body.visible;
    one.cart.pos.set(one.spot.x, one.spot.y + SEAT, one.spot.z);
    if (one.spot.way !== null) one.cart.yaw += wrap(one.spot.way - one.cart.yaw) * 0.3;
  }

  // ---------- Where this visitor is, while others are there ----------
  let sent = null, sentAt = 0, dirty = false, swung = false, itemSent;
  function state(now) {
    const { pos } = player, yaw = ((player.yaw % TAU) + TAU) % TAU, riding = game.ride?.on;
    const flags = (player.vehicle || riding ? SIT : 0) | (player.sneaking ? SNEAK : 0) | (player.gliding ? GLIDE : 0) | (player.flying ? FLY : 0) | (swung ? SWING : 0)
      | (player.noclip || player.vehicle?.hide ? HIDDEN : 0) | (riding ? CART : 0);
    return [between(pos.x * 16, -4800, 4800), between(pos.y * 16, -1600, 3200), between(pos.z * 16, -4800, 4800), Math.round((yaw / TAU) * 256) % 256, between((clamp(player.pitch, Math.PI / 2) / (Math.PI / 2)) * 64, -64, 64), flags, stamp(now)];
  }
  function held() {
    const thing = game.held?.(), icon = typeof thing?.icon === "function" ? thing.icon() : thing?.icon;
    return typeof icon === "string" && /^([a-z0-9_]+\/)?[a-z0-9_]+$/.test(icon) ? icon : null;
  }
  function nearest() {
    let best = Infinity;
    for (const { body, seen } of others.values()) if (seen) best = Math.min(best, body.pos.distanceTo(player.pos));
    return best;
  }
  for (const name of ["swing", "used", "touched"]) game.on(name, () => { if (others.size) swung = true; });
  let looked = 0;
  game.onTick(() => {
    if (!opened) return;
    // A name taken, changed or renamed by the owner meanwhile: in again with it.
    if ((looked = (looked + 1) % 40) === 0 && who.name !== named && !game.games?.running) { leave(); connect(); return; }
    if (!others.size) return;
    const item = held(), now = performance.now();
    if (item !== itemSent) { itemSent = item; send(["i", item]); }
    if (config.tired && !dirty) return;
    const next = state(now), every = 1000 / (nearest() < NEAR ? config.rate : config.slow);
    // A twitch of the mouse (a degree or two) is not worth a message.
    const changed = !sent || next.some((v, i) => i < 6 && (i === 3 || i === 4 ? Math.abs(v - sent[i]) > 2 : v !== sent[i]));
    if ((dirty || changed) && now - sentAt >= every - 5) {
      send(["p", ...next]);
      sent = next; sentAt = now; dirty = false; swung = false;
    }
  });

  // ---------- In and out ----------
  game.on("entered", () => { inWorld = true; connect(); });
  game.on("left", () => { inWorld = false; leave(); });
  document.addEventListener("visibilitychange", () => {
    clearTimeout(quietTimer);
    if (document.hidden) quietTimer = setTimeout(leave, QUIET); else connect();
  });
  window.addEventListener("pagehide", leave);
  window.addEventListener("pageshow", (event) => { if (event.persisted) connect(); }); // back through the browser's own memory

  game.multi = {
    others, nameOf, name: label, send, nearest,
    get on() { return opened; }, get me() { return me; }, get count() { return others.size; }, get tired() { return config.tired; }, get met() { return met.size; },
    get talking() { return performance.now() - spoken < TALK; },
    /** What this visitor is called by the others. */
    get called() { return who.name || pick(TEXT.guest).replace("%n", me); },
    say(text) { if (!opened || !others.size) return false; send(["c", [...text].slice(0, 160).join("")]); return true; },
    listen(kind, fn) { if (!listeners.has(kind)) listeners.set(kind, new Set()); listeners.get(kind).add(fn); },
    get fade() { return fade; }, set fade(blocks) { fade = blocks; },
    // Where they were last known to be, not where they are drawn, a little behind that.
    at([x, y, z]) { return [...others.values()].find(({ track: { last } }) => last && !(last.flags & HIDDEN) && Math.hypot(last.x - x, last.z - z) < 0.55 && Math.abs(last.y - y) < 1)?.id ?? 0; },
    near(blocks) { let n = 0; for (const { body, seen } of others.values()) if (seen && body.pos.distanceTo(player.pos) < blocks) n += 1; return n; },
    delay: DELAY
  };
}
