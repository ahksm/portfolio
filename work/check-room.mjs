// Tries the island's room (worker/room.js) in Node with stand-in sockets and a clock of its own: coming and going, one
// message a tick, the limits, a flood, the chat's words, the shared round of TNT Run, the switch and what it all costs.
// Usage: node work/check-room.mjs (work/check-worker.mjs runs it as well)
import assert from "node:assert/strict";
import { EMOTES, ROOM, ROUNDS, Room, cost, places, room, screen } from "../worker/room.js";

// A clock that moves only when told: later() waits for advance().
function clock() {
  let time = Date.UTC(2026, 11, 20, 12), id = 0;
  const timers = new Map();
  return {
    now: () => time,
    later(fn, ms) { id += 1; timers.set(id, { at: time + Math.max(0, ms), fn }); return id; },
    cancel(timer) { timers.delete(timer); },
    advance(ms) {
      const end = time + ms;
      for (;;) {
        const next = [...timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
        if (!next) break;
        timers.delete(next[0]);
        time = Math.max(time, next[1].at);
        next[1].fn();
      }
      time = end;
    },
    get pending() { return timers.size; }
  };
}
// A socket as the room sees it: what it was sent, whether it was closed.
const socket = () => ({
  sent: [], closed: null, kept: null,
  send(text) { if (this.closed) throw new Error("closed"); this.sent.push(text); },
  close(code, reason) { this.closed ??= [code, reason]; },
  serializeAttachment(value) { this.kept = value; }, deserializeAttachment() { return this.kept; }
});
// What a socket has got since the last look: the messages, and the events inside them.
const read = (one) => { const all = one.sent.splice(0).map((text) => (text === "pong" ? text : JSON.parse(text))); return { messages: all, events: all.filter((m) => m !== "pong" && m[0] !== "hi").flat() }; };
function setup() {
  const time = clock(), sockets = new Set(), pinged = new Map();
  const ctx = {
    acceptWebSocket: (one) => sockets.add(one), getWebSockets: () => [...sockets], setWebSocketAutoResponse() {},
    getWebSocketAutoResponseTimestamp: (one) => pinged.get(one) ?? null, storage: { get: async () => undefined, put: async () => {} }
  };
  const island = new Room(ctx, {}, time);
  const enter = (nick = null, more = {}) => { const one = socket(); island.join(one, { nick, ...more }); return one; };
  const say = (one, ...data) => island.webSocketMessage(one, JSON.stringify(data));
  return { time, island, enter, say, pinged, sockets };
}
const tick = (time) => time.advance(ROOM.tick);
const kinds = (events, kind) => events.filter((e) => e[0] === kind);

// ---- Coming and going ----
{
  const { time, island, enter } = setup();
  const a = enter("Nurik_07");
  const [hi] = read(a).messages;
  assert.equal(hi[0], "hi"); assert.equal(hi[1], 1); assert.deepEqual(hi[2], [], "alone: nobody in the roster");
  assert.equal(hi[4].rate, ROOM.rate);
  const b = enter(null);
  const hiB = read(b).messages[0];
  assert.deepEqual(hiB[2].map(([id, nick]) => [id, nick]), [[1, "Nurik_07"]], "the second sees the first, by the name only");
  assert.equal(JSON.stringify(hiB).includes("192.0.2"), false);
  tick(time);
  assert.deepEqual(kinds(read(a).events, "j"), [["j", 2, null, null]], "a guest has no name: the page calls them Гость 2");
  assert.equal(read(b).events.some((e) => e[0] === "j" && e[1] === 2), false, "nobody is told of their own coming");
  island.webSocketClose(b, 1001);
  tick(time);
  assert.deepEqual(read(a).events, [["l", 2]]);
  assert.equal(island.people.size, 1);
  // The same player in a second tab: the first socket goes.
  const c = enter("Kate", { who: "abc" }), d = enter("Kate", { who: "abc" });
  assert.deepEqual(c.closed, [4000, "again"]); assert.equal(d.closed, null);
  assert.equal(island.people.size, 2);
  console.log("join and leave: ok");
}

// ---- One message a tick, with the newest position of everyone ----
{
  const { time, island, enter, say } = setup();
  const a = enter("A"), b = enter("B"), c = enter("C");
  tick(time);
  for (const s of [a, b, c]) read(s);
  for (let i = 0; i < 5; i += 1) say(a, "p", 16 * i, 800, 0, 10, 0, 0);
  say(b, "p", 0, 800, 32, 20, 0, 1);
  assert.equal(c.sent.length, 0, "nothing before the tick");
  tick(time);
  const got = read(c).messages;
  assert.equal(got.length, 1, "one message to each socket a tick");
  assert.deepEqual(got[0], [["p", 1, 64, 800, 0, 10, 0, 0], ["p", 2, 0, 800, 32, 20, 0, 1]], "only the newest position of each");
  assert.deepEqual(read(a).events, [["p", 2, 0, 800, 32, 20, 0, 1]], "nobody gets their own position back");
  tick(time);
  assert.equal(c.sent.length, 0, "nothing new, nothing sent");
  assert.equal(time.pending, 0, "and no timer left: the room may sleep");
  // A stranger's position is checked.
  say(a, "p", 99999, 0, 0, 0, 0, 0); say(a, "p", 1.5, 0, 0, 0, 0, 0); say(a, "p", "1", 0, 0, 0, 0, 0);
  tick(time);
  assert.equal(read(c).events.length, 0);
  assert.equal(island.people.get(a).strikes, 3);
  console.log("fan-out batching: ok");
}

// ---- Limits and floods ----
{
  const { time, island, enter, say, pinged } = setup();
  const a = enter("A"), b = enter("B");
  tick(time); read(a); read(b);
  for (let i = 0; i < 20; i += 1) say(a, "p", i, 800, 0, 0, 0, 0);
  assert.equal(island.people.get(a).tokens.p.left < 1, true, "eight positions at once, the rest are dropped");
  tick(time);
  assert.deepEqual(read(b).events, [["p", 1, 7, 800, 0, 0, 0, 0]]);
  for (const text of ["раз", "два", "три", "четыре"]) say(a, "c", text);
  tick(time);
  assert.deepEqual(kinds(read(b).events, "c").map((e) => e[2]), ["раз", "два", "три"], "three lines at once, then one in 2.5 s");
  time.advance(2600);
  say(a, "c", "пять"); say(a, "c", "пять");
  time.advance(2600);
  say(a, "c", "пять");
  tick(time);
  assert.deepEqual(kinds(read(b).events, "c").map((e) => e[2]), ["пять"], "the same line twice within 20 s goes once");
  say(a, "e", "wave"); say(a, "e", "dance");
  tick(time);
  assert.deepEqual(read(b).events, [["e", 1, "wave"]]); assert.deepEqual(EMOTES, ["wave"]);
  // A flood: more than 60 messages in five seconds closes the socket.
  for (let i = 0; i < 61; i += 1) island.webSocketMessage(a, JSON.stringify(["i", "snowball"]));
  assert.deepEqual(a.closed, [1008, "flood"]);
  assert.equal(island.people.has(a), false);
  tick(time);
  assert.equal(kinds(read(b).events, "l").length, 1);
  // Broken messages are strikes; twelve of them and it goes too.
  const c = enter("C");
  for (let i = 0; i < 12; i += 1) island.webSocketMessage(c, i % 2 ? "{nope" : JSON.stringify({ hello: 1 }));
  assert.deepEqual(c.closed, [1008, "broken"]);
  const d = enter("D");
  island.webSocketMessage(d, "x".repeat(700)); island.webSocketMessage(d, "x".repeat(700)); island.webSocketMessage(d, "x".repeat(700)); island.webSocketMessage(d, "x".repeat(700));
  assert.deepEqual(d.closed, [1008, "broken"], "messages over 600 characters weigh three strikes");
  // Pings, answered here only where nobody answers them by itself.
  const e = enter("E");
  read(e);
  island.webSocketMessage(e, "ping");
  assert.deepEqual(e.sent, ["pong"]);
  // Two minutes without a word, not even a ping answered by the runtime: closed when somebody else comes.
  const f = enter("F");
  time.advance(ROOM.idle - 1000);
  pinged.set(f, new Date(time.now()));
  time.advance(2000);
  enter("G");
  assert.deepEqual(b.closed, [4002, "idle"]); assert.deepEqual(e.closed, [4002, "idle"]);
  assert.equal(f.closed, null, "a page whose pings come stays");
  console.log("rate limits, flood and idle: ok");
}

// ---- The chat's words ----
{
  assert.deepEqual(screen("привет всем"), { text: "привет всем" });
  assert.deepEqual(screen("  ну   и  учёба,  употребление  "), { text: "ну и учёба, употребление" }, "ordinary words are not stars");
  assert.deepEqual(screen("иди нахуй, сука!"), { text: "иди *****, ****!" });
  assert.deepEqual(screen("fuck this"), { text: "**** this" });
  assert.deepEqual(screen("смотрите https://evil.example/x и vk.com"), { text: "смотрите *** и ***" });
  assert.deepEqual(screen("ты пидор"), { refused: true });
  assert.deepEqual(screen("heil hitler"), { refused: true });
  assert.equal(screen("   \u200b\u202e  "), null);
  assert.equal(screen("a".repeat(300)).text.length, ROOM.line);
  assert.equal(screen("<img src=x onerror=alert(1)>").text, "<img src=x onerror=alert(1)>", "kept as text: the page puts it in with textContent");
  const { time, island, enter, say } = setup();
  const a = enter("A"), b = enter("B");
  tick(time); read(a); read(b);
  say(a, "c", "ты пидор");
  say(a, "c", "иди нахуй");
  tick(time);
  assert.deepEqual(read(a).events, [["!", "refused"]], "the one who wrote it is told, nobody else");
  assert.deepEqual(read(b).events, [["c", 1, "иди *****"]]);
  console.log("chat filtered: ok");
}

// ---- A shared round of TNT Run ----
{
  const { time, island, enter, say } = setup();
  const a = enter("A"), b = enter("B"), c = enter("C"), watcher = enter("W");
  tick(time);
  for (const s of [a, b, c, watcher]) read(s);
  say(a, "open", "tntrun");
  tick(time);
  assert.deepEqual(read(watcher).events, [["L", "tntrun", 1, ROOM.lobby, [1]]], "everybody hears of the lobby");
  say(b, "join", "tntrun"); say(c, "join", "tntrun");
  tick(time);
  assert.deepEqual(read(watcher).events.at(-1).slice(0, 3), ["L", "tntrun", 1]);
  say(a, "T", 10, 30, 1); // not yet: the round has not begun
  time.advance(ROOM.lobby);
  const started = kinds(read(b).events, "R")[0];
  assert.equal(started[1], "tntrun"); assert.deepEqual(started[2], [1, 2, 3]);
  assert.equal(island.rounds.get("tntrun").fallen.size, 0);
  // The blocks under the runners: the first word wins, the others in the round hear of it, nobody else.
  say(a, "T", 10, 30, 1, 11, 30, 1);
  say(b, "T", 11, 30, 1, 12, 30, 1);
  say(watcher, "T", 13, 30, 1);
  tick(time);
  assert.deepEqual(kinds(read(c).events, "T"), [["T", 1, 10, 30, 1, 11, 30, 1], ["T", 2, 12, 30, 1]]);
  assert.deepEqual(kinds(read(a).events, "T"), [["T", 2, 12, 30, 1]]);
  assert.equal(kinds(read(watcher).events, "T").length, 0);
  assert.equal(island.rounds.get("tntrun").fallen.size, 3);
  say(b, "T", 1, 2); // a broken list
  assert.equal(island.people.get(b).strikes, 1);
  // Two fall into the water; the last one standing has won and is told so.
  time.advance(10000);
  say(b, "out", "tntrun", 210);
  time.advance(5000);
  say(a, "out", "tntrun", 300);
  tick(time);
  assert.deepEqual(kinds(read(c).events, "!"), [["!", "last", "tntrun"]]);
  const [, game, rows] = kinds(read(watcher).events, "W")[0];
  assert.equal(game, "tntrun");
  assert.deepEqual(rows.map(([place, id, nick, , how]) => [place, id, nick, how]), [[1, 3, "C", "won"], [2, 1, "A", "out"], [3, 2, "B", "out"]]);
  assert.equal(rows[0][5], 300, "the winner's time is that of the last one to fall, on the pages' clock");
  assert.equal(island.rounds.size, 0);
  // Alone in the lobby: it is called off and the one who opened it plays as before.
  say(a, "open", "parkour");
  time.advance(ROOM.lobby);
  assert.deepEqual(kinds(read(a).events, "X"), [["X", "parkour", "alone"]]);
  // A race: the faster one first, whoever gave up last; a runner who leaves the island leaves the round.
  say(a, "open", "dropper"); say(b, "join", "dropper"); say(c, "join", "dropper");
  say(a, "go", "dropper");
  tick(time);
  assert.equal(kinds(read(c).events, "R").length, 1, "the one who opened it may start at once");
  say(b, "done", "dropper", 900, 880); say(a, "done", "dropper", 700, 700);
  island.webSocketClose(c, 1001);
  tick(time);
  assert.deepEqual(kinds(read(a).events, "W")[0][2].map(([place, id, , , how, ticks]) => [place, id, how, how === "left" ? "-" : ticks]), [[1, 1, "done", 700], [2, 2, "done", 900], [3, 3, "left", "-"]]);
  // The range: the most points win; a round that goes on too long ends by the clock.
  say(a, "open", "range"); say(b, "join", "range");
  time.advance(ROOM.lobby);
  say(b, "done", "range", 600, 210);
  time.advance(ROUNDS.range.most);
  const range = kinds(read(a).events, "W")[0][2];
  assert.deepEqual(range.map(([place, id, , , how, , result]) => [place, id, how, result]), [[1, 2, "done", 210], [2, 1, "late", null]]);
  assert.deepEqual(places({ game: "parkour", players: new Map([[1, { how: "out", ticks: 50 }], [2, { how: "done", ticks: 900 }]]) }).map(([id]) => id), [2, 1]);
  console.log("shared rounds and TNT Run authority: ok");
}

// ---- A day over its share: positions stop, the chat goes on ----
{
  const { time, island, enter, say, pinged } = setup();
  const a = enter("A"), b = enter("B");
  tick(time); read(a); read(b);
  island.day.messages = ROOM.daily;
  say(a, "p", 1, 800, 1, 0, 0, 0);
  say(a, "c", "всё ещё слышно?");
  tick(time);
  assert.deepEqual(read(b).events, [["!", "tired"], ["c", 1, "всё ещё слышно?"]]);
  assert.equal(enter("C").sent.map((t) => JSON.parse(t))[0][4].tired, true, "a newcomer is told at once");
  tick(time); read(b);
  time.advance(24 * 3600 * 1000);
  pinged.set(b, new Date(time.now())); // the runtime has answered its pings all along
  say(a, "p", 2, 800, 1, 0, 0, 0);
  tick(time);
  assert.deepEqual(read(b).events.filter((e) => e[0] === "p"), [["p", 1, 2, 800, 1, 0, 0, 0]], "a new UTC day, a new share");
  console.log("daily share: ok");
}

// ---- GET /api/room in the Worker: the switch, the checks, the name ----
{
  const asked = [];
  const stub = (name, status = 200) => ({ fetch: async (request) => { asked.push([name, Object.fromEntries(request.headers)]); return new Response(name, { status }); } });
  const ctx = (full = []) => ({ exports: { Room: { getByName: (name) => stub(name, full.includes(name) ? 409 : 200) } }, waitUntil() {} });
  const upgrade = (headers = {}) => new Request("https://akasymov.com/api/room", { headers: { Upgrade: "websocket", Origin: "https://akasymov.com", "CF-Connecting-IP": "192.0.2.7", ...headers } });
  const env = (more = {}) => ({ ROOM_LIMIT: { limit: async () => ({ success: true }) }, ...more });
  assert.equal((await room(upgrade(), env({ ROOM: "off" }), ctx())).status, 503, "the switch");
  assert.equal((await room(upgrade({ Origin: "https://evil.example" }), env(), ctx())).status, 403);
  assert.equal((await room(new Request("https://akasymov.com/api/room"), env(), ctx())).status, 426);
  assert.equal((await room(upgrade(), env({ ROOM_LIMIT: { limit: async () => ({ success: false }) } }), ctx())).status, 429);
  assert.equal((await room(upgrade(), env(), {})).status, 503, "without the object, as on a plain file server");
  const answer = await room(upgrade({ "X-Room-Nick": JSON.stringify(["akasymov", null]), "X-Room-Who": "me" }), env(), ctx());
  assert.equal(await answer.text(), "island");
  assert.deepEqual(JSON.parse(asked.at(-1)[1]["x-room-nick"]), [null, null], "a page cannot name itself: without a player it is a guest");
  assert.equal(asked.at(-1)[1]["x-room-who"], undefined);
  assert.equal(asked.at(-1)[1]["cf-connecting-ip"], undefined, "the address does not go to the room");
  asked.length = 0;
  assert.equal(await (await room(upgrade(), env(), ctx(["island"]))).text(), "island-2", "a full room sends on to the next");
  assert.deepEqual(asked.map(([name]) => name), ["island", "island-2"]);
  console.log("kill switch and the upgrade: ok");
}

// ---- What it costs ----
{
  const alone = cost({ company: false }), together = cost({ moving: 0.5 }), most = cost({ moving: 1 });
  assert.equal(alone.requests, 5, "alone: the upgrade and pings");
  assert.ok(alone.gbs <= 1.25);
  assert.ok(together.requests <= 400, `in company: ${together.requests} requests a visitor-hour`);
  assert.ok(most.requests <= 750, `always on the move: ${most.requests}`);
  assert.equal(together.gbs, 450, "a room with company is awake: 0.125 GB for 3600 s");
  const hours = Math.floor(100000 / together.requests), awake = Math.floor(13000 / together.gbs);
  assert.ok(hours >= 250, `the free day holds ${hours} visitor-hours in company`);
  assert.ok(awake >= 24, `and ${awake} room-hours`);
  assert.ok(ROOM.daily / 20 <= 60000, "the room's own cap stays under 60 % of the free requests");
  console.log(`cost: alone ${alone.requests} requests and ${alone.gbs} GB-s an hour; in company ${together.requests} (at most ${most.requests}) requests, ${together.gbs} GB-s a room-hour; a free day holds ${hours} visitor-hours in company`);
}
console.log("room: all good");
