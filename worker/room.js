// The island's room: everybody who is on the island at the same time, as one Durable Object with a WebSocket for each of
// them (GET /api/room). It hands on where everybody is, what they say, their waves and snowballs, and runs the shared
// rounds of the mini-games. It keeps nothing: positions, nicknames and rounds live in memory and in the sockets'
// attachments, and go with the last socket. The same class runs in server.js for `npm start`, without Cloudflare.
//
// ---- What it costs on the free plan ----
// Durable Objects on Workers Free: 100,000 requests a day for all objects together (the WebSocket upgrade is one, 20
// incoming WebSocket messages are one, an alarm is one; what the room sends is free), and 13,000 GB-s of duration a day
// (an object is billed 128 MB for every second it is awake: about 28.9 hours of one awake object a day).
// So the room is made to sleep and to be told little:
// - a visitor alone on the island sends nothing but the upgrade and a "ping" every 45 s, which the runtime answers by
//   itself (setWebSocketAutoResponse) without waking the room; counted as messages anyway: 1 + 80 / 20 = 5 requests an
//   hour, and about 10 s awake (1.25 GB-s);
// - with others there the page sends its position only while it moves, at most 4 times a second (once a second while
//   nobody stands within 48 blocks), and once when it stops: about 7,500 messages, 407 requests per visitor-hour at
//   half the time on the move, 776 at the most;
// - the room answers every socket once a tick (150 ms) with everything since the last tick, and only while something
//   has come: a room with company is awake all the time, 450 GB-s an hour for all of them together.
// The free day then holds about 245 visitor-hours in company, and more room-hours than a day has (cost() below works
// it out; work/check-room.mjs checks it). Should a day go past DAILY messages anyway, positions stop until the next UTC
// day and the chat goes on. While there are two or more, an alarm looks once a minute for pages that have gone without
// a word (60 requests an hour for all of them together).
// Two switches turn the whole thing off: the owner's, on /admin/room (worker/room-admin.js, the D1 table "settings"), at once
// and without a new version; and ROOM=off in the Worker's variables.
import { TNTRUN } from "../src/places.js";
import { never } from "../src/plan.js";
import { player, shown } from "./players.js";
import { pull, word as rate } from "./words.js";

export const ROOM = {
  size: 40, // people in one room; then the next room
  rooms: ["island", "island-2", "island-3"],
  tick: 150, // ms between two answers of the room
  rate: 4, // positions a second from a visitor on the move (src/features/multi.js)
  slow: 1, // ... while nobody else stands near
  heartbeat: 45000, // ms between the page's pings
  idle: 120000, // a socket silent for so long is closed
  look: 60000, // ms between two looks of the alarm for such sockets, while there are two or more people
  lobby: 20000, // ms the invitation to a shared round stands
  line: 160, // characters of a chat line; the rest is cut
  daily: 1200000, // incoming messages a UTC day: 60,000 requests, 60 % of the free share; the owner's model needs the rest. Each room counts its own
  memory: 0.125, // GB an awake object is billed for
  wake: 10 // seconds an object stays awake after the last thing it has done
};
// How long a round may last after its start, in ms (the range takes 33 s, on a slow phone twice that); more: a higher result is better (as in worker/players.js).
export const ROUNDS = { tntrun: { most: 240000 }, parkour: { most: 600000 }, dropper: { most: 360000 }, range: { most: 80000, more: true } };
export const EMOTES = ["wave"];
const COUNTDOWN = 60; // ticks of the countdown on the pages before a round's clock runs (src/features/rounds.js, tntrun.js, range.js)
const SLACK = 40; // ticks a page's clock may differ from the room's, both by the wall: the way there and back, and a slow phone; more, and the room's counts
const SETTLE = 6000; // ms more at the start: a slow phone builds the floors and counts down late
const FROZEN = 7000; // ms: in TNT Run a floor carries nobody that long, so whoever steps on nothing new has a page that stands still
// The floors of TNT Run, and how far from where a runner was last known to be a block may give way under them, in blocks:
// a quarter of a second at a run or a leap, and a fall to the next floor.
const [HALL] = TNTRUN.floors, FLOORS = new Set(TNTRUN.floors.map(({ from }) => from[1])), STEP = 5, DROP = 8;
const onFloors = (x, y, z) => FLOORS.has(y) && x >= HALL.from[0] && x <= HALL.to[0] && z >= HALL.from[2] && z <= HALL.to[2];

/** What the room costs: hours of one visitor, the share of them on the move, and whether others are there. */
export function cost({ hours = 1, moving = 0.5, company = true } = {}) {
  const seconds = hours * 3600, pings = seconds / (ROOM.heartbeat / 1000);
  const moves = company ? seconds * moving * ROOM.rate : 0;
  const stops = company ? seconds * moving / 10 : 0; // a stop after about every ten seconds of walking
  const chat = company ? hours * 60 : 0; // a line a minute, waves and snowballs together
  const messages = Math.round(pings + moves + stops + chat);
  const alarms = company ? seconds / (ROOM.look / 1000) / 2 : 0; // the room's look for dead sockets, shared by at least two
  const requests = Math.round(hours + messages / 20 + alarms); // one upgrade an hour: reloads and phones that sleep
  const awake = company ? seconds : hours * ROOM.wake; // the room's seconds for this visitor; in company shared by all
  return { messages, requests, gbs: Math.round(awake * ROOM.memory * 100) / 100 };
}

// ---------- Chat lines ----------

const LINK = /(https?:\/\/|www\.|\b[\w-]+\.(com|ru|uz|net|org|io|me|xyz|top|su|info|site|online|shop|tk|ly|gg|link)\b)/i;
const HIDDEN = /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\u3164\ufe00-\ufe0f\ufeff\uffa0]/g;
const EDGES = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu;
/**
 * A chat line as others may see it: every word by the lists of the nicknames (worker/words.js), and no links. -> { text }
 * with bad words as stars, { refused: true } for a slur or what src/plan.js never lets through, or null for nothing to say.
 */
export function screen(text) {
  const line = [...String(text ?? "").normalize("NFKC").replace(HIDDEN, "").replace(/(\p{M}{2})\p{M}+/gu, "$1").replace(/\s+/g, " ").trim()].slice(0, ROOM.line).join("");
  if (!line) return null;
  if (never(line)) return { refused: true };
  let refused = false;
  const words = pull(line).split(" ").map((word) => {
    const bare = word.replace(EDGES, "");
    if (LINK.test(word)) return "***";
    if (!bare) return word;
    const rated = rate(word);
    if (rated === "refused") refused = true;
    return rated === "adult" ? word.replace(bare, "*".repeat(Math.min([...bare].length, 8))) : word;
  });
  return refused ? { refused: true } : { text: words.join(" ") };
}

// ---------- What a message may be ----------

const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
// A position: x, y, z in sixteenths of a block, yaw 0..255, pitch -64..64, flags (src/features/multi.js), and the time of
// the page that sends it, in steps of 50 ms, 0..255 (src/track.js).
const STATE = [[-4800, 4800], [-1600, 3200], [-4800, 4800], [0, 255], [-64, 64], [0, 255], [0, 255]];
const THROW = [[-4800, 4800], [-1600, 3200], [-4800, 4800], [-64, 64], [-64, 64], [-64, 64]];
const fits = (values, ranges) => values.length === ranges.length && values.every((v, i) => int(v, ...ranges[i]));
const ITEM = /^([a-z0-9_]{1,40}\/)?[a-z0-9_]{1,40}$/;
// Messages a second that each kind may take, and how many may come at once.
const LIMITS = { p: [6, 8], c: [0.5, 5], e: [0.5, 2], i: [2, 4], s: [6, 8], h: [6, 8], T: [8, 12], round: [1, 5] };
// What an honest page may send at the very most in 5 s is about 80 (running, throwing and hitting without a pause): more than
// 120, or 12 broken ones, and the socket goes.
const FLOOD = { window: 5000, most: 120, strikes: 12 };
const ROUND = new Set(["open", "join", "go", "leave", "done", "out"]);

// Where a WebSocketRequestResponsePair does not exist (Node), the local room answers the pings itself.
const pair = (request, response) => (typeof WebSocketRequestResponsePair === "function" ? new WebSocketRequestResponsePair(request, response) : { request, response });
// The nickname on its way from the Worker to the room, in a header: percent-encoded, as names may be in Cyrillic.
export const nickHeader = (name) => encodeURIComponent(JSON.stringify(name));
function nickOf(header) {
  try {
    const [name, mask] = JSON.parse(decodeURIComponent(header ?? "null")) ?? [];
    return [typeof name === "string" && name.length <= 32 ? name : null, mask && typeof mask.tag === "string" ? { tag: mask.tag.slice(0, 8), ...(mask.adult && { adult: true }) } : null];
  } catch { return [null, null]; }
}

/**
 * The room. ctx: the Durable Object's state (acceptWebSocket, getWebSockets, setWebSocketAutoResponse,
 * getWebSocketAutoResponseTimestamp, storage with setAlarm); clock: { now(), later(fn, ms), cancel(timer) } for the checks.
 */
export class Room {
  constructor(ctx, env = {}, clock = {}) {
    this.ctx = ctx;
    this.env = env;
    this.now = clock.now ?? (() => Date.now());
    this.later = clock.later ?? ((fn, ms) => setTimeout(fn, ms));
    this.cancel = clock.cancel ?? ((timer) => clearTimeout(timer));
    this.people = new Map(); // socket -> { id, nick, mask, who, since, last, state, item, ... }
    // Woken from hibernation: who is there comes back from the sockets, what they did since has gone with the memory.
    for (const socket of ctx.getWebSockets?.() ?? []) {
      const kept = socket.deserializeAttachment?.();
      if (kept) this.people.set(socket, this.person(kept));
    }
    this.last = Math.max(0, ...[...this.people.values()].map(({ id }) => id));
    this.queue = []; // events of this tick: { data, skip (an id that does not get it), only (a set of ids that do) }
    this.states = new Map(); // id -> the newest position of this tick
    this.timer = null;
    this.flushed = 0;
    this.swept = 0;
    this.watched = false; // an alarm is set
    this.rounds = new Map(); // game -> round
    this.day = { date: "", messages: 0, saved: 0 };
    ctx.storage?.get?.("day").then((day) => { if (day?.date && day.date === this.today() && day.messages > this.day.messages) this.day = { ...day, saved: day.messages }; }).catch(() => {});
    ctx.setWebSocketAutoResponse?.(pair("ping", "pong"));
  }

  person({ id, nick = null, mask = null, who = null, since }) {
    const now = this.now();
    return { id, nick, mask, who, since: since ?? now, last: now, state: null, item: null, tokens: {}, window: { from: now, n: 0 }, strikes: 0, said: null };
  }
  today() { return new Date(this.now()).toISOString().slice(0, 10); }
  get tired() { return this.day.messages > ROOM.daily; }
  // Every request and message counts towards the day; the count is written down now and then, not on every message.
  count(n = 1) {
    const date = this.today();
    if (date !== this.day.date) this.day = { date, messages: 0, saved: 0 };
    const was = this.tired;
    this.day.messages += n;
    if (this.day.messages - this.day.saved >= 1000) { this.day.saved = this.day.messages; this.ctx.storage?.put?.("day", { date, messages: this.day.messages })?.catch?.(() => {}); }
    if (!was && this.tired) this.event(["!", "tired"]);
  }

  // ---------- Coming and going ----------

  /** The Worker's requests: the upgrade (room() below has checked where it comes from and who it is), and the owner's page. */
  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (pathname === "/state") return Response.json({ people: this.people.size, rounds: this.rounds.size, messages: this.day.date === this.today() ? this.day.messages : 0 });
    if (pathname === "/close") { // the owner has turned it off: everybody goes, their pages do not come back by themselves
      for (const socket of [...this.people.keys()]) this.drop(socket, 4003, "off");
      return new Response(null, { status: 204 });
    }
    if (request.headers.get("Upgrade") !== "websocket") return new Response(null, { status: 426 });
    this.sweep(true);
    if (this.people.size >= ROOM.size) return Response.json({ full: true }, { status: 409 });
    const [nick, mask] = nickOf(request.headers.get("X-Room-Nick"));
    const { 0: theirs, 1: ours } = new WebSocketPair();
    this.join(ours, { nick, mask, who: request.headers.get("X-Room-Who") || null });
    return new Response(null, { status: 101, webSocket: theirs });
  }

  /** Takes a socket in. nick: the name others see (null: a guest, "Гость 12" by the number), mask: { tag, adult? }; who: the player, never shown. */
  join(socket, { nick = null, mask = null, who = null } = {}) {
    this.sweep(true);
    if (who) for (const [other, one] of this.people) if (one.who === who) this.drop(other, 4000, "again"); // the same visitor in another tab
    this.ctx.acceptWebSocket(socket);
    this.last = this.last >= 999 ? 1 : this.last + 1;
    while ([...this.people.values()].some(({ id }) => id === this.last)) this.last = this.last >= 999 ? 1 : this.last + 1;
    const one = this.person({ id: this.last, nick, mask, who });
    socket.serializeAttachment?.({ id: one.id, nick, mask, who, since: one.since });
    this.people.set(socket, one);
    this.count();
    const roster = [...this.people.values()].filter((other) => other !== one).map(({ id, nick: name, mask: hidden, state, item }) => [id, name, hidden, state, item]);
    // The rounds that are on; for TNT Run also the blocks that have fallen, for whoever comes to watch.
    const rounds = [...this.rounds.values()].map((round) => [...this.lobbyOf(round), ...(round.phase === "run" && round.fallen.size ? [[...round.fallen].flatMap((cell) => cell.split(",").map(Number))] : [])]);
    this.send(socket, ["hi", one.id, roster, rounds, { tick: ROOM.tick, rate: ROOM.rate, slow: ROOM.slow, heartbeat: ROOM.heartbeat, tired: this.tired }]);
    this.event(["j", one.id, nick, mask], { skip: one.id });
    this.watch();
    return one;
  }
  // Pages that go without a word (a dead battery, a tunnel) would stand there until somebody moves: an alarm looks for them.
  watch() {
    if (this.watched || this.people.size < 2 || !this.ctx.storage?.setAlarm) return;
    this.watched = true;
    Promise.resolve(this.ctx.storage.setAlarm(this.now() + ROOM.look)).catch(() => { this.watched = false; });
  }
  alarm() { this.watched = false; this.sweep(true); this.watch(); }

  webSocketMessage(socket, message) {
    const one = this.people.get(socket);
    if (!one) { try { socket.close(1011, "unknown"); } catch { /* gone */ } return; }
    const now = this.now();
    one.last = now;
    this.count();
    if (typeof message !== "string" || message.length > 600) { this.strike(socket, one, 3); return; }
    if (message === "ping") { this.send(socket, "pong", true); return; } // the runtime answers these itself; Node does not
    if (now - one.window.from > FLOOD.window) one.window = { from: now, n: 0 };
    if ((one.window.n += 1) > FLOOD.most) { this.drop(socket, 1008, "flood"); return; }
    let data = null;
    try { data = JSON.parse(message); } catch { /* broken */ }
    if (!Array.isArray(data) || typeof data[0] !== "string") { this.strike(socket, one); return; }
    const [kind, ...rest] = data;
    if (ROUND.has(kind)) { if (this.allow(one, "round", now)) this.round(socket, one, kind, rest); return; }
    if (!Object.hasOwn(LIMITS, kind)) { this.strike(socket, one); return; }
    if (!this.allow(one, kind, now)) { // too often: dropped; the page keeps to the rates itself, only whoever writes is told
      if (kind === "c" && now - (one.hushed ?? 0) > 2000) { one.hushed = now; this.event(["!", "slow"], { only: new Set([one.id]) }); }
      return;
    }
    if (kind === "p") {
      if (!fits(rest, STATE)) { this.strike(socket, one); return; }
      one.state = rest;
      if (!this.tired) { this.states.set(one.id, rest); this.soon(); }
    } else if (kind === "c") {
      const said = typeof rest[0] === "string" ? screen(rest[0]) : null;
      if (!said) { this.strike(socket, one); return; }
      if (said.refused) { this.event(["!", "refused"], { only: new Set([one.id]) }); return; }
      if (one.said?.text === said.text && now - one.said.at < 5000) return; // the same line again: a key held down, not "да" to the next question
      one.said = { text: said.text, at: now };
      this.event(["c", one.id, said.text], { skip: one.id });
    } else if (kind === "e") {
      if (!EMOTES.includes(rest[0])) { this.strike(socket, one); return; }
      this.event(["e", one.id, rest[0]], { skip: one.id });
    } else if (kind === "i") {
      const item = rest[0] === null || rest[0] === "" ? null : rest[0];
      if (item !== null && (typeof item !== "string" || !ITEM.test(item))) { this.strike(socket, one); return; }
      one.item = item;
      this.event(["i", one.id, item], { skip: one.id });
    } else if (kind === "s") {
      if (!fits(rest, THROW)) { this.strike(socket, one); return; }
      one.threw = now;
      this.event(["s", one.id, ...rest], { skip: one.id });
    } else if (kind === "h") { // my snowball has hit them: the one who throws decides, as they see it
      if (!int(rest[0], 1, 999) || rest[0] === one.id) { this.strike(socket, one); return; }
      if (now - (one.threw ?? 0) < 8000) this.event(["h", one.id, rest[0]], { skip: one.id });
    } else if (kind === "T") this.cells(socket, one, rest);
  }

  webSocketClose(socket, code) {
    this.remove(socket);
    try { socket.close(code === 1005 || code === 1006 ? 1000 : code, "bye"); } catch { /* already closed */ }
  }
  webSocketError(socket) { this.remove(socket); }

  // A socket that has said nothing, not even a ping, for two minutes is a page that has gone without a word.
  sweep(now = false) {
    const time = this.now();
    if (!now && time - this.swept < 10000) return;
    this.swept = time;
    for (const [socket, one] of this.people) {
      const pinged = this.ctx.getWebSocketAutoResponseTimestamp?.(socket)?.getTime?.() ?? 0;
      if (time - Math.max(one.last, pinged) > ROOM.idle) this.drop(socket, 4002, "idle");
    }
  }
  drop(socket, code, reason) {
    try { socket.close(code, reason); } catch { /* gone */ }
    this.remove(socket);
  }
  remove(socket) {
    const one = this.people.get(socket);
    if (!one) return;
    this.people.delete(socket);
    this.states.delete(one.id);
    this.event(["l", one.id]);
    for (const round of [...this.rounds.values()]) if (round.players.has(one.id)) this.quit(round, one.id, "left");
  }
  strike(socket, one, weight = 1) { if ((one.strikes += weight) >= FLOOD.strikes) this.drop(socket, 1008, "broken"); }
  allow(one, kind, now) {
    const [rate, burst] = LIMITS[kind], bucket = one.tokens[kind] ??= { left: burst, at: now };
    bucket.left = Math.min(burst, bucket.left + ((now - bucket.at) / 1000) * rate);
    bucket.at = now;
    if (bucket.left < 1) return false;
    bucket.left -= 1;
    return true;
  }

  // ---------- Once a tick: one message to every socket ----------

  event(data, { skip = null, only = null } = {}) { this.queue.push({ data, skip, only }); this.soon(); }
  soon() {
    if (this.timer) return;
    this.timer = this.later(() => this.flush(), Math.max(0, this.flushed + ROOM.tick - this.now()));
  }
  flush() {
    this.timer = null;
    this.flushed = this.now();
    this.sweep();
    const states = [...this.states].map(([id, state]) => ["p", id, ...state]), events = this.queue;
    this.states = new Map();
    this.queue = [];
    if (!states.length && !events.length) return;
    for (const [socket, one] of this.people) {
      const mine = [...states.filter((state) => state[1] !== one.id), ...events.filter(({ skip, only }) => skip !== one.id && (!only || only.has(one.id))).map(({ data }) => data)];
      if (mine.length) this.send(socket, mine);
    }
  }
  send(socket, data, raw = false) {
    try { socket.send(raw ? data : JSON.stringify(data)); } catch { this.remove(socket); }
  }

  // ---------- Shared rounds of the mini-games ----------
  // Whoever starts a mini-game with others near, or calls everybody, opens a lobby; whoever joins within ROOM.lobby ms
  // runs with them. Then the room says go, collects how each one did, and tells the places. In TNT Run it is also the
  // one that knows which blocks have been stepped on: every page drops what the room has told it of.

  lobbyOf({ game, phase, host, until, players }) { return [game, phase, host, Math.max(0, until - this.now()), [...players.keys()]]; }
  lobbyEvent(round) { const [game, , host, left, ids] = this.lobbyOf(round); return ["L", game, host, left, ids]; }
  round(socket, one, kind, [game, ticks, result]) {
    if (!Object.hasOwn(ROUNDS, game)) { this.strike(socket, one); return; }
    const round = this.rounds.get(game);
    if (kind === "open" || kind === "join") {
      if (!round && kind === "open") this.open(game, one);
      else if (round?.phase === "lobby" && !round.players.has(one.id)) { round.players.set(one.id, { how: "in", nick: one.nick, mask: one.mask }); this.event(this.lobbyEvent(round)); }
      else if (round?.phase === "run" && !round.players.has(one.id)) this.event(["!", "running", game], { only: new Set([one.id]) });
      return;
    }
    if (!round?.players.has(one.id)) return;
    if (kind === "go" && round.phase === "lobby" && round.host === one.id) this.close(round);
    else if (kind === "leave") this.quit(round, one.id, "left");
    else if ((kind === "done" || kind === "out") && round.phase === "run" && int(ticks, 0, 144000)) {
      this.quit(round, one.id, kind, ticks, int(result, -100000, 1000000) ? result : null);
    }
  }
  open(game, host) {
    const round = { game, phase: "lobby", host: host.id, until: this.now() + ROOM.lobby, players: new Map([[host.id, { how: "in", nick: host.nick, mask: host.mask }]]), seed: Math.floor(Math.random() * 1e9), fallen: new Set(), started: 0, timer: null };
    round.timer = this.later(() => this.close(round), ROOM.lobby);
    this.rounds.set(game, round);
    this.event(["L", game, host.id, ROOM.lobby, [host.id]]);
  }
  // The lobby is over: with two or more it begins, alone the one who opened it plays as before.
  close(round) {
    if (this.rounds.get(round.game) !== round || round.phase !== "lobby") return;
    this.cancel(round.timer);
    if (round.players.size < 2) { this.rounds.delete(round.game); this.event(["X", round.game, "alone"]); return; }
    Object.assign(round, { phase: "run", started: this.now() });
    round.timer = this.later(() => this.end(round), ROUNDS[round.game].most);
    if (round.game === "tntrun") { for (const one of round.players.values()) one.stepped = round.started + COUNTDOWN * 50 + SETTLE; this.thaw(round); }
    this.event(["R", round.game, [...round.players.keys()], round.seed]);
  }
  // Somebody whose page stands still (a menu, a hidden tab) does not fall and would win by waiting: they are out.
  thaw(round) {
    round.look = this.later(() => {
      if (this.rounds.get(round.game) !== round) return;
      for (const [id, one] of [...round.players]) if (one.how === "in" && this.now() - one.stepped > FROZEN) this.quit(round, id, "out");
      if (this.rounds.get(round.game) === round) this.thaw(round);
    }, 2000);
  }
  /** Ticks since the countdown by the room's clock, or the page's own if the two agree: that is what the runner has seen. */
  timed(round, ticks) {
    const real = Math.max(0, Math.round((this.now() - round.started) / 50) - COUNTDOWN);
    return ticks !== null && Math.abs(ticks - real) <= SLACK ? ticks : real;
  }
  quit(round, id, how, ticks = null, result = null) {
    const one = round.players.get(id);
    if (!one || (one.how !== "in" && how === "left")) return;
    if (round.phase === "lobby") {
      round.players.delete(id);
      if (!round.players.size) { this.cancel(round.timer); this.rounds.delete(round.game); this.event(["X", round.game, "gone"]); return; }
      if (id === round.host) [round.host] = round.players.keys(); // the next one may start it
      this.event(this.lobbyEvent(round));
      return;
    }
    if (one.how !== "in") return;
    Object.assign(one, { how, ticks: this.timed(round, ticks), result });
    this.event(["o", round.game, id, how, one.ticks, one.result ?? null], { only: new Set(round.players.keys()) });
    let left = [...round.players].filter(([, other]) => other.how === "in");
    // TNT Run: whoever has not stepped on a single block since the go is not the last one standing, but not playing.
    if (round.game === "tntrun" && left.length === 1 && !left[0][1].ran && this.now() - round.started > COUNTDOWN * 50 + 2000) {
      const [still, them] = left[0];
      Object.assign(them, { how: "out", ticks: 0 });
      this.event(["o", round.game, still, "out", 0, null], { only: new Set(round.players.keys()) });
      left = [];
    }
    // TNT Run: the last one standing has won, the room tells them so.
    if (round.game === "tntrun" && left.length <= 1) {
      // They have stood until now by the room's clock, and see the same time on their page and on the board.
      if (left.length === 1) {
        const [winner, them] = left[0], longest = Math.max(0, ...[...round.players.values()].filter((other) => other !== them).map((other) => other.ticks ?? 0));
        Object.assign(them, { how: "won", ticks: Math.max(longest, this.timed(round, null)) });
        this.event(["!", "last", round.game, them.ticks], { only: new Set([winner]) });
      }
      this.end(round);
    } else if (!left.length) this.end(round);
  }
  end(round) {
    if (this.rounds.get(round.game) !== round) return;
    this.cancel(round.timer); this.cancel(round.look);
    this.rounds.delete(round.game);
    for (const one of round.players.values()) if (one.how === "in") Object.assign(one, { how: "late", ticks: this.timed(round, null) });
    this.event(["W", round.game, places(round).map(([id, one], i) => [i + 1, id, one.nick, one.mask, one.how, one.ticks, one.result ?? null])]);
  }
  // Blocks of TNT Run under the feet of a runner: the first word wins, and everybody else hears of it, so that whoever
  // watches sees the same floor. Only blocks of the floors, and only near where the runner is: a page that names others
  // drops nothing under anybody, and is out like one that stands still.
  cells(socket, one, list) {
    const round = this.rounds.get("tntrun");
    if (round?.phase !== "run" || round.players.get(one.id)?.how !== "in") return;
    if (list.length === 0 || list.length > 24 || list.length % 3 || !list.every((v, i) => int(v, i % 3 === 1 ? -64 : -512, i % 3 === 1 ? 320 : 512))) { this.strike(socket, one); return; }
    const fresh = [];
    for (let i = 0; i < list.length; i += 3) {
      if (!this.under(one, list[i], list[i + 1], list[i + 2])) continue;
      Object.assign(round.players.get(one.id), { stepped: this.now(), ran: true });
      const key = `${list[i]},${list[i + 1]},${list[i + 2]}`;
      if (round.fallen.has(key) || round.fallen.size >= 4000) continue;
      round.fallen.add(key);
      fresh.push(list[i], list[i + 1], list[i + 2]);
    }
    if (fresh.length) this.event(["T", one.id, ...fresh], { skip: one.id });
  }
  // Whether somebody who was last known to be where they were can have stepped on this block. On a day over its share
  // (tired) the pages say no more where they are.
  under(one, x, y, z) {
    if (!onFloors(x, y, z)) return false;
    if (this.tired) return true;
    if (!one.state) return false;
    const [px, py, pz] = one.state.map((v) => v / 16);
    return px > HALL.from[0] - 1 && px < HALL.to[0] + 1 && pz > HALL.from[2] - 1 && pz < HALL.to[2] + 1
      && Math.abs(px - x) <= STEP && Math.abs(pz - z) <= STEP && y <= py + 1 && y >= py - DROP;
  }
}

/** The places of a round: [id, { how, ticks, result }] from the first. */
export function places({ game, players }) {
  const more = ROUNDS[game].more, rows = [...players];
  const rank = { won: 0, done: 0, late: game === "tntrun" ? 0 : 1, out: game === "tntrun" ? 1 : 2, left: 3 };
  return rows.sort(([, a], [, b]) => rank[a.how] - rank[b.how]
    || (game === "tntrun" ? b.ticks - a.ticks : more ? (b.result ?? -1e9) - (a.result ?? -1e9) : (a.how === "done" ? a.ticks - b.ticks : 0)));
}

// ---------- GET /api/room, in the Worker ----------

export const object = (ctx, name) => ctx.exports?.Room?.getByName(name);

/** The owner's switch (worker/room-admin.js): on until he has turned it off. */
export const SETTINGS = ["CREATE TABLE IF NOT EXISTS settings (name TEXT PRIMARY KEY, value TEXT NOT NULL, at INTEGER NOT NULL)"];
export async function enabled(env) {
  if (env.ROOM === "off") return false;
  const row = await env.DB?.prepare("SELECT value FROM settings WHERE name = 'multiplayer'").first().catch(() => null); // no table: never touched
  return row?.value !== "off";
}

/** The upgrade from a page of this site: the name others may see, then the first room with room for one more. */
export async function room(request, env, ctx) {
  if (request.method !== "GET") return new Response(null, { status: 405, headers: { Allow: "GET" } });
  if (request.headers.get("Upgrade") !== "websocket") return new Response(null, { status: 426 });
  if (request.headers.get("Origin") !== new URL(request.url).origin) return new Response(null, { status: 403 });
  if (env.ROOM_LIMIT && !(await env.ROOM_LIMIT.limit({ key: request.headers.get("CF-Connecting-IP") ?? "nobody" })).success) return new Response(null, { status: 429 });
  if (!object(ctx, ROOM.rooms[0]) || !(await enabled(env))) return Response.json({ off: true }, { status: 503, headers: { "Cache-Control": "no-store" } });
  // The nickname as the tables show it to others (worker/players.js): never the key, the address or the visit.
  const me = await player(request, env, null).catch((failure) => { console.warn("room:", failure.message); return null; });
  const headers = new Headers({ Upgrade: "websocket", "X-Room-Nick": nickHeader(me ? shown(me) : [null, null]) });
  if (me) headers.set("X-Room-Who", me.id.slice(0, 16));
  for (const name of ROOM.rooms) {
    const answer = await object(ctx, name).fetch(new Request("https://room/join", { headers }));
    if (answer.status !== 409) return answer;
  }
  return Response.json({ full: true }, { status: 503, headers: { "Cache-Control": "no-store" } });
}
