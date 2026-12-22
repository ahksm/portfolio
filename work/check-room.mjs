// Tries the island's room (worker/room.js) in Node with stand-in sockets and a clock of its own: coming and going, one
// message a tick, the limits, a flood, the chat's words, the shared rounds with TNT Run, the switches and what it all costs;
// and how the page draws somebody out of the few positions it gets (src/track.js).
// Usage: node work/check-room.mjs (work/check-worker.mjs runs it as well)
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { DELAY, EVERY, Track, stamp } from "../src/track.js";
import { pages as owner, roomNote } from "../worker/room-admin.js";
import { ANYWHERE, WHOLE } from "../worker/nick.js";
import { EMOTES, ROOM, ROUNDS, Room, cost, nickHeader, places, room, screen } from "../worker/room.js";
import { word } from "../worker/words.js";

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
    getWebSocketAutoResponseTimestamp: (one) => pinged.get(one) ?? null, storage: { get: async () => undefined, put: async () => {}, setAlarm: async (at) => { alarms.push(at); time.cancel(alarm); alarm = time.later(() => island.alarm(), at - time.now()); } }
  };
  const alarms = [];
  let alarm = 0;
  const island = new Room(ctx, {}, time);
  const enter = (nick = null, more = {}) => { const one = socket(); island.join(one, { nick, ...more }); return one; };
  const say = (one, ...data) => island.webSocketMessage(one, JSON.stringify(data));
  return { time, island, enter, say, pinged, sockets, ctx, alarms };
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
  for (let i = 0; i < 5; i += 1) say(a, "p", 16 * i, 800, 0, 10, 0, 0, i);
  say(b, "p", 0, 800, 32, 20, 0, 1, 9);
  assert.equal(c.sent.length, 0, "nothing before the tick");
  tick(time);
  const got = read(c).messages;
  assert.equal(got.length, 1, "one message to each socket a tick");
  assert.deepEqual(got[0], [["p", 1, 64, 800, 0, 10, 0, 0, 4], ["p", 2, 0, 800, 32, 20, 0, 1, 9]], "only the newest position of each");
  assert.deepEqual(read(a).events, [["p", 2, 0, 800, 32, 20, 0, 1, 9]], "nobody gets their own position back");
  tick(time);
  assert.equal(c.sent.length, 0, "nothing new, nothing sent");
  assert.equal(time.pending, 1, "and no timer left but the alarm, which does not keep the room awake");
  // A stranger's position is checked.
  say(a, "p", 99999, 0, 0, 0, 0, 0, 0); say(a, "p", 1.5, 0, 0, 0, 0, 0, 0); say(a, "p", "1", 0, 0, 0, 0, 0, 0);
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
  for (let i = 0; i < 20; i += 1) say(a, "p", i, 800, 0, 0, 0, 0, 0);
  assert.equal(island.people.get(a).tokens.p.left < 1, true, "eight positions at once, the rest are dropped");
  tick(time);
  assert.deepEqual(read(b).events, [["p", 1, 7, 800, 0, 0, 0, 0, 0]]);
  read(a);
  for (const text of ["раз", "два", "три", "четыре", "пять", "шесть", "семь"]) say(a, "c", text);
  tick(time);
  assert.deepEqual(kinds(read(b).events, "c").map((e) => e[2]), ["раз", "два", "три", "четыре", "пять"], "five lines at once, then one in 2 s");
  assert.deepEqual(read(a).events, [["!", "slow"]], "whoever wrote the lost lines is told, once");
  time.advance(6000);
  say(a, "c", "да"); say(a, "c", "да");
  time.advance(3000);
  say(a, "c", "да");
  tick(time);
  assert.deepEqual(kinds(read(b).events, "c").map((e) => e[2]), ["да"], "the same line again at once goes only once");
  time.advance(3000);
  say(a, "c", "да");
  tick(time);
  assert.deepEqual(kinds(read(b).events, "c").map((e) => e[2]), ["да"], "but the same answer to the next question is an answer");
  say(a, "e", "wave"); say(a, "e", "dance");
  tick(time);
  assert.deepEqual(read(b).events, [["e", 1, "wave"]]); assert.deepEqual(EMOTES, ["wave"]);
  // A snowball: it flies on every page, and a hit counts only from somebody who has just thrown.
  say(a, "h", 2);
  say(a, "s", 0, 800, 0, 64, 0, 0); say(a, "h", 2); say(a, "h", 1);
  tick(time);
  assert.deepEqual(read(b).events, [["s", 1, 0, 800, 0, 64, 0, 0], ["h", 1, 2]]);
  assert.equal(island.people.get(a).strikes > 0, true, "nobody hits themselves");
  // The busiest honest page: running over TNT, turning and throwing without a pause for ten seconds.
  for (let i = 0; i < 100; i += 1) { time.advance(100); say(a, "p", i, 800, 0, i, 0, 0, i); if (i % 2) say(a, "s", 0, 800, 0, 64, 0, 0); if (i % 3 === 0) say(a, "T", 1, 2, 3); }
  assert.equal(a.closed, null);
  read(b);
  // A flood: more than 120 messages in five seconds closes the socket.
  for (let i = 0; i < 121; i += 1) island.webSocketMessage(a, JSON.stringify(["i", "snowball"]));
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
  // Two minutes without a word, not even a ping answered by the runtime: closed when somebody else comes, or by the alarm.
  const f = enter("F");
  time.advance(ROOM.idle - 1000);
  pinged.set(f, new Date(time.now()));
  time.advance(2000);
  enter("G");
  assert.deepEqual(b.closed, [4002, "idle"]); assert.deepEqual(e.closed, [4002, "idle"]);
  assert.equal(f.closed, null, "a page whose pings come stays");
  {
    const other = setup(), one = other.enter("A");
    assert.equal(other.alarms.length, 0, "alone: no alarm, nothing to pay");
    const two = other.enter("B");
    for (let i = 1; i <= 6; i += 1) { other.time.advance(30000); other.pinged.set(one, new Date(other.time.now())); }
    assert.deepEqual(two.closed, [4002, "idle"], "a phone that has died goes without anybody moving");
    assert.equal(one.closed, null);
    const count = other.alarms.length;
    other.time.advance(600000);
    assert.equal(other.alarms.length, count, "alone again: the alarm is not set any more");
  }
  // Asleep and woken: a new object finds everybody in the sockets.
  {
    const other = setup(), one = other.enter("A"), two = other.enter("Кот");
    tick(other.time); read(one); read(two);
    const woken = new Room(other.ctx, {}, other.time);
    woken.webSocketMessage(two, JSON.stringify(["c", "я тут"]));
    tick(other.time);
    assert.deepEqual(read(one).events, [["c", 2, "я тут"]]);
    const three = socket(); woken.join(three, { nick: "C" });
    assert.deepEqual(read(three).messages[0][2].map(([id, nick]) => [id, nick]), [[1, "A"], [2, "Кот"]]);
  }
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
  // Look-alike letters, digits, letters apart, prefixes, Latin letters.
  assert.deepEqual(screen("xуй вам, хyй, e6ать!"), { text: "*** вам, ***, *****!" });
  assert.deepEqual(screen("ты х у й"), { text: "ты ***" }); assert.deepEqual(screen("и в а н пришёл"), { text: "и в а н пришёл" });
  for (const one of "похуй нихуя хуеcос хууууй ёбаный долбоёб отъебись спиздил п1здец cyka blyat pizdec nahuy zaebal f.u.c.k bullshit qo'toq қўтоқ jalab иди-нахуй".split(" ")) assert.equal(word(one), "adult", one);
  for (const one of "нигер нигеры жид жиды хач хачи чурка хохлы пидoр п1дор п.и.д.о.р пидр pidoras nigger n1gga kike 1488".split(" ")) assert.equal(word(one), "refused", one);
  // Every word of the lists for nicknames counts in the chat too, but for those that are fine to say.
  const fine = "убью kkk член suki debil дебил naked nude nudes horny sexual анал".split(" ");
  for (const rated of ["refused", "adult"]) for (const one of [...ANYWHERE[rated], ...WHOLE[rated]].map((root) => root.replace("*", ""))) if (!fine.includes(one)) assert.notEqual(word(one), "ok", `${one} is on the list of ${rated} nicknames`);
  // Ordinary words that hold such a root, begin like one, or did so once.
  for (const one of "учёба плохую тихую сухую страхуй психуй спорный упорный опорный требовать требовательный колебаться хлебать ребята небо себе хлеб употреблять оскорбление победа гребля хулиган художник хутор хуже худи хачу хачапури Херсон херес жидкий жидкость хохлома хохолок печурка Нигерия Екатеринбург Ебург мандарин команда мудрый бляшка сучок сукно секстан страна сразу ссылка рассказ нацелился убью дебил who're they're shiitake ashita Scunthorpe snigger assassin cockpit peacock Dickens analysis hello qalaysan o'zbekcha yo'q 8-800 28 :) xD".split(" ")) assert.equal(word(one), "ok", one);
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
  const stand = (one, x, y, z) => say(one, "p", x * 16, y * 16, z * 16, 0, 0, 0, 0); // where they are: the room asks before a block falls
  say(a, "T", 20, 29, 1); // not yet: the round has not begun
  time.advance(ROOM.lobby);
  const started = kinds(read(b).events, "R")[0];
  assert.equal(started[1], "tntrun"); assert.deepEqual(started[2], [1, 2, 3]);
  assert.equal(island.rounds.get("tntrun").fallen.size, 0);
  // The blocks under the runners: the first word wins, the others in the round hear of it, nobody else.
  stand(a, 20, 29.5, 1); stand(b, 22, 29.5, 1); stand(c, 22, 29.5, 3); stand(watcher, 23, 29.5, 1);
  say(a, "T", 20, 29, 1, 21, 29, 1);
  say(b, "T", 21, 29, 1, 22, 29, 1);
  say(watcher, "T", 23, 29, 1);
  tick(time);
  assert.deepEqual(kinds(read(c).events, "T"), [["T", 1, 20, 29, 1, 21, 29, 1], ["T", 2, 22, 29, 1]]);
  assert.deepEqual(kinds(read(a).events, "T"), [["T", 2, 22, 29, 1]]);
  assert.deepEqual(kinds(read(watcher).events, "T"), [["T", 1, 20, 29, 1, 21, 29, 1], ["T", 2, 22, 29, 1]], "whoever watches sees the same floors");
  // A block far from the runner, above them, or that is no floor at all does not fall.
  say(a, "T", 27, 29, 7, 20, 34, 1, 20, 28, 1, 13, 29, 1, 20, 24, 2);
  tick(time);
  assert.deepEqual(kinds(read(c).events, "T"), [["T", 1, 20, 24, 2]], "only the one on the floor below, where they may be falling");
  const late = enter("Late");
  assert.deepEqual(read(late).messages[0][3], [["tntrun", "run", 1, 0, [1, 2, 3], [20, 29, 1, 21, 29, 1, 22, 29, 1, 20, 24, 2]]], "and so does whoever comes in the middle");
  assert.equal(island.rounds.get("tntrun").fallen.size, 4);
  say(b, "T", 1, 2); // a broken list
  assert.equal(island.people.get(b).strikes, 1);
  // Two fall into the water; the last one standing has won and is told so. The clock is the page's while it agrees with the
  // room's (three seconds of countdown, then ticks of 50 ms).
  const steps = (who, seconds) => { for (let i = 0; i < seconds; i += 1) { time.advance(1000); for (const one of who) { stand(one, 16 + (i % 10), 29.5, -4); say(one, "T", 16 + (i % 10), 29, -4); } } };
  steps([a, b, c], 9);
  time.advance(1000);
  say(b, "out", "tntrun", 141);
  steps([a, c], 5);
  say(a, "out", "tntrun", 9000);
  tick(time);
  const [[, , , won]] = kinds(read(c).events, "!");
  const [, game, rows] = kinds(read(watcher).events, "W")[0];
  assert.equal(game, "tntrun");
  assert.deepEqual(rows.map(([place, id, nick, , how]) => [place, id, nick, how]), [[1, 3, "C", "won"], [2, 1, "A", "out"], [3, 2, "B", "out"]]);
  assert.equal(rows[2][5], 141, "the page's clock agrees with the room's");
  assert.ok(Math.abs(rows[1][5] - 250) < 10, `a made-up time is not taken: ${rows[1][5]}`);
  assert.equal(rows[0][5], won, "the winner is told the same time as the board shows"); assert.ok(won >= rows[1][5] && won - rows[1][5] < 10, "and has stood until the last one fell");
  assert.equal(island.rounds.size, 0);
  // Somebody whose page stands still in a menu does not win by waiting.
  read(a); read(b);
  say(a, "open", "tntrun"); say(b, "join", "tntrun"); say(c, "join", "tntrun"); say(a, "go", "tntrun");
  steps([a, b], 18);
  assert.deepEqual(kinds(read(a).events, "o").map(([, game, id, how]) => [game, id, how]), [["tntrun", 3, "out"]]);
  steps([a], 9);
  assert.equal(kinds(read(a).events, "W")[0][2][0][1], 1);
  // Nor does a script that stays on the platform and names blocks under the others.
  say(a, "open", "tntrun"); say(b, "join", "tntrun"); say(a, "go", "tntrun"); tick(time); read(a); read(b);
  time.advance(3000); stand(b, 13, 30.5, 2.5); stand(a, 20, 29.5, 1);
  for (let i = 0; i < 15; i += 1) { time.advance(1000); stand(a, 16 + (i % 9), 29.5, 1); say(a, "T", 16 + (i % 9), 29, 1); say(b, "T", 18 + (i % 9), 29, 1, 15, 29, 2); }
  tick(time);
  const cheated = read(a).events;
  assert.equal(kinds(cheated, "T").length, 0, "nothing falls under the one who plays"); assert.deepEqual(kinds(cheated, "W")[0][2].map(([, id, , , how]) => [id, how]), [[1, "won"], [2, "out"]]);
  read(b); time.advance(5000);
  say(a, "open", "tntrun"); say(b, "join", "tntrun"); say(a, "go", "tntrun");
  time.advance(8000); stand(a, 20, 29.5, 1); say(a, "T", 20, 29, 1); say(a, "out", "tntrun", 95);
  tick(time);
  assert.deepEqual(kinds(read(a).events, "W")[0][2].map(([place, id, , , how]) => [place, id, how]), [[1, 1, "out"], [2, 2, "out"]], "nor does whoever has not taken a step");
  // The one who opened the lobby goes: the next one has it.
  say(a, "open", "parkour"); say(b, "join", "parkour"); say(a, "leave", "parkour");
  tick(time);
  assert.deepEqual(kinds(read(b).events, "L").at(-1).slice(0, 5).toSpliced(3, 1), ["L", "parkour", 2, [2]]);
  say(b, "leave", "parkour");
  tick(time);
  assert.deepEqual(kinds(read(b).events, "X"), [["X", "parkour", "gone"]]);
  time.advance(6000); read(a); read(c);
  // Alone in the lobby: it is called off and the one who opened it plays as before.
  say(a, "open", "parkour");
  time.advance(ROOM.lobby);
  assert.deepEqual(kinds(read(a).events, "X"), [["X", "parkour", "alone"]]);
  // A race: the faster one first, whoever gave up last; a runner who leaves the island leaves the round.
  say(a, "open", "dropper"); say(b, "join", "dropper"); say(c, "join", "dropper");
  say(a, "go", "dropper");
  tick(time);
  assert.equal(kinds(read(c).events, "R").length, 1, "the one who opened it may start at once");
  time.advance(38000 - ROOM.tick);
  say(a, "done", "dropper", 700, 700);
  time.advance(10000);
  say(b, "done", "dropper", 900, 880);
  island.webSocketClose(c, 1001);
  tick(time);
  assert.deepEqual(kinds(read(a).events, "W")[0][2].map(([place, id, , , how, ticks]) => [place, id, how, how === "left" ? "-" : ticks]), [[1, 1, "done", 700], [2, 2, "done", 900], [3, 3, "left", "-"]]);
  // The range: the most points win; a round that goes on too long ends by the clock.
  say(a, "open", "range"); say(b, "join", "range");
  time.advance(ROOM.lobby);
  say(b, "done", "range", 600, 210);
  tick(time);
  assert.deepEqual(kinds(read(a).events, "o").map(([, game, id, how, , result]) => [game, id, how, result]), [["range", 2, "done", 210]], "the others hear of the points");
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
  say(a, "p", 1, 800, 1, 0, 0, 0, 0);
  say(a, "c", "всё ещё слышно?");
  tick(time);
  assert.deepEqual(read(b).events, [["!", "tired"], ["c", 1, "всё ещё слышно?"]]);
  assert.equal(enter("C").sent.map((t) => JSON.parse(t))[0][4].tired, true, "a newcomer is told at once");
  tick(time); read(b);
  for (let i = 0; i < 24 * 60; i += 1) { time.advance(60000); for (const one of [a, b]) pinged.set(one, new Date(time.now())); } // the runtime answers their pings all along
  read(b);
  say(a, "p", 2, 800, 1, 0, 0, 0, 0);
  tick(time);
  assert.deepEqual(read(b).events.filter((e) => e[0] === "p"), [["p", 1, 2, 800, 1, 0, 0, 0, 0]], "a new UTC day, a new share");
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
  assert.deepEqual(JSON.parse(decodeURIComponent(asked.at(-1)[1]["x-room-nick"])), [null, null], "a page cannot name itself: without a player it is a guest");
  new Headers({ "X-Room-Nick": nickHeader(["Сабина"]) }); // names in Cyrillic go through a header
  assert.equal(asked.at(-1)[1]["x-room-who"], undefined);
  assert.equal(asked.at(-1)[1]["cf-connecting-ip"], undefined, "the address does not go to the room");
  asked.length = 0;
  assert.equal(await (await room(upgrade(), env(), ctx(["island"]))).text(), "island-2", "a full room sends on to the next");
  assert.deepEqual(asked.map(([name]) => name), ["island", "island-2"]);
  // The owner's switch on /admin/room: off at once for everybody, and on again.
  const db = new DatabaseSync(":memory:"), statement = (sql, values = []) => ({ bind: (...v) => statement(sql, v), first: async () => db.prepare(sql).get(...values) ?? null, run: async () => db.prepare(sql).run(...values) });
  const DB = { prepare: (sql) => statement(sql), batch: async (all) => { for (const one of all) await one.run(); } }, { island } = setup(), calls = [];
  const real = { exports: { Room: { getByName: (name) => ({ fetch: (url) => { calls.push([name, new URL(url).pathname]); return island.fetch(new Request(url)); } }) } }, waitUntil() {} };
  const a = socket(), signed = { url: new URL("https://akasymov.com/admin/room?s=1"), params: {}, until: 2e9 }, press = (to) => { const data = new FormData(); data.set("to", to); return owner.room.act({ DB }, signed, data, real); };
  island.join(a, { nick: "A" });
  assert.match((await owner.room.show({ DB }, signed, real)).body, /Включён.*Сейчас на острове: 1 человек\./s);
  assert.match((await press("off")).body, /Мультиплеер выключен/);
  assert.deepEqual(a.closed, [4003, "off"]);
  assert.equal(await roomNote({ DB }), "выключен");
  assert.equal((await room(upgrade(), env({ DB }), ctx())).status, 503, "off: nobody gets in");
  await press("on");
  assert.equal((await room(upgrade(), env({ DB }), ctx())).status, 200);
  assert.match((await owner.room.show({ DB, ROOM: "off" }, signed, real)).body, /переменной ROOM/);
  console.log("kill switch and the upgrade: ok");
}

// ---- How the page draws them: a walk of one block in 250 ms, sent at four a second, gathered by the room's ticks ----
{
  const track = new Track(), walk = (t) => Math.min(20, Math.max(0, (t - 1000) / 250)); // stands for a second, walks 20 blocks, stands
  let last = null, worst = 0, most = 0;
  const waiting = [];
  for (let t = 0; t < 9000; t += 1) {
    const x = Math.round(walk(t) * 16);
    if (t % 250 === 0 && x !== last) { last = x; waiting.push([Math.ceil(t / 150) * 150 + 40 + (t % 700) / 20, [x, 800, 0, 0, 0, 0, stamp(t + 777)]]); } // up to 150 ms in the room, 40 to 75 on the line
    while (waiting.length && waiting[0][0] <= t) track.push(waiting.shift()[1], t);
    if (t < 700) continue;
    const here = track.at(t).x, before = track.at(t - 16).x;
    worst = Math.max(worst, Math.abs(here - walk(t - DELAY))); most = Math.max(most, Math.abs(here - before));
  }
  assert.ok(worst < 0.9, `never far from where they were: ${worst.toFixed(2)} blocks`);
  assert.ok(most < 0.13, `no jerks: at most ${most.toFixed(3)} blocks in a frame of 16 ms, an even walk is 0.064`);
  assert.equal(track.at(9000).x, 20);
  assert.equal(track.at(9000).moving, false);
  // A first step after a long rest does not begin with a leap.
  const rest = new Track();
  rest.push([0, 800, 0, 0, 0, 0, 0], 0);
  rest.push([16, 800, 0, 0, 0, 0, stamp(20000)], 20000);
  assert.equal(rest.at(20000).x, 0); assert.ok(Math.abs(rest.at(20000 + DELAY - EVERY / 2).x - 0.5) < 0.01);
  // A teleport is one, not a flight across the island.
  rest.push([1600, 800, 0, 0, 0, 0, stamp(20250)], 20250);
  assert.ok(rest.at(20250 + DELAY - 10).x <= 1); assert.equal(rest.at(20250 + DELAY).x, 100);
  console.log(`drawn smoothly: at most ${worst.toFixed(2)} blocks off, ${most.toFixed(3)} a frame`);
}

// ---- What it costs ----
{
  const alone = cost({ company: false }), together = cost({ moving: 0.5 }), most = cost({ moving: 1 });
  assert.equal(alone.requests, 5, "alone: the upgrade and pings, no alarms");
  assert.ok(alone.gbs <= 1.25);
  assert.ok(together.requests <= 410, `in company: ${together.requests} requests a visitor-hour`);
  assert.ok(most.requests <= 780, `always on the move: ${most.requests}`);
  assert.equal(together.gbs, 450, "a room with company is awake: 0.125 GB for 3600 s");
  const hours = Math.floor(100000 / together.requests), awake = Math.floor(13000 / together.gbs);
  assert.ok(hours >= 240, `the free day holds ${hours} visitor-hours in company`);
  assert.ok(awake >= 24, `and ${awake} room-hours`);
  assert.ok(ROOM.daily / 20 <= 60000, "the room's own cap stays under 60 % of the free requests");
  console.log(`cost: alone ${alone.requests} requests and ${alone.gbs} GB-s an hour; in company ${together.requests} (at most ${most.requests}) requests, ${together.gbs} GB-s a room-hour; a free day holds ${hours} visitor-hours in company`);
}
console.log("room: all good");
