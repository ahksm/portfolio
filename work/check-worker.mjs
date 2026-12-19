// Tries the Worker's talk, visits and playlist in Node: the database is SQLite in memory, the models and Yandex are stand-ins.
// Usage: node work/check-worker.mjs
import assert from "node:assert/strict";
import { deedsIn } from "../worker/deeds.js";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/index.js";
import { PEOPLE, instructions } from "../worker/people.js";
import { FRESH, slim } from "../worker/playlist.js";
import { conversation, reply, tidy } from "../worker/talk.js";
import { describe, parse } from "../worker/visits.js";

function database() {
  const db = new DatabaseSync(":memory:");
  const all = new URL("../worker/migrations/", import.meta.url);
  for (const file of readdirSync(all).sort()) db.exec(readFileSync(new URL(file, all), "utf8"));
  const prepare = (sql) => {
    const run = (values) => ({
      first: async () => db.prepare(sql).get(...values) ?? null, all: async () => ({ results: db.prepare(sql).all(...values) }), run: async () => db.prepare(sql).run(...values)
    });
    return { ...run([]), bind: (...values) => run(values) };
  };
  return { prepare, batch: (all) => Promise.all(all.map((s) => s.run())), db };
}
const models = (behaviour) => ({ calls: [], async run(model) { const name = model.includes("qwen") ? "qwen" : "gemma"; this.calls.push(name); return behaviour[name](); } });
const says = (content, ms = 0) => () => new Promise((done) => { setTimeout(() => done({ choices: [{ message: { content } }] }), ms); });
const fails = () => async () => { throw new Error("3040: Capacity temporarily exceeded"); };
const one = { who: "smari", lang: "ru", messages: [{ role: "user", content: "привет" }] };
const post = (path, body, headers = {}) => new Request(`https://akasymov.com${path}`, { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), headers: { Origin: "https://akasymov.com", "User-Agent": "Mozilla/5.0 (Linux; Android 16) Chrome/143.0 Mobile Safari/537.36", "CF-Connecting-IP": "192.0.2.1", ...headers } });
async function call(env, request) { const waits = [], answer = await worker.fetch(request, env, { waitUntil: (p) => waits.push(p) }); await Promise.all(waits); return answer; }

// A real answer of Yandex Music, cut short and without the account of the owner (work/fixtures/).
const SAMPLE = JSON.parse(readFileSync(new URL("./fixtures/yandex-playlist.json", import.meta.url), "utf8"));
// The data centre's cache of a Worker: answers kept as they were put.
const edgeCache = () => { const kept = new Map(); return { async match(key) { return kept.get(String(key))?.clone(); }, async put(key, response) { kept.set(String(key), response.clone()); } }; };

const tests = {
  "everybody has instructions in both languages"() {
    for (const id of Object.keys(PEOPLE)) for (const lang of ["en", "ru"]) { const text = instructions(id, lang); assert(text.length > 2000 && !/undefined|\[object/.test(text), `${id}: ${text.match(/.{40}(undefined|\[object).{40}/)?.[0]}`); }
  },
  "a conversation is read and cut"() {
    assert.equal(conversation({ who: "nobody", messages: [{ me: true, text: "x" }] }), null);
    assert.equal(conversation({ who: "toString", messages: [{ me: true, text: "x" }] }), null);
    assert.equal(conversation({ who: "smari", messages: [{ me: false, text: "x" }] }), null);
    assert.equal(conversation({ who: "smari", messages: "x" }), null);
    const long = conversation({ who: "smari", lang: "xx", messages: [...Array(20)].map((_, i) => ({ me: i % 2 === 1, text: "я".repeat(900) })) });
    assert(long.messages.length <= 8 && long.messages.every(({ content }) => content.length <= 300) && long.lang === "en");
  },
  "lines are tidied"() {
    assert.equal(tidy("<think>hm</think> **Рыбак из smari:** Кидайте.", "smari", ""), "Кидайте.");
    assert.equal(tidy("Рыбак из smari: Кидайте  ссылку 🎣\nсюда", "smari", ""), "Кидайте ссылку сюда");
    assert.equal(tidy("你好，我是", "smari", "привет"), "");
    assert.equal(tidy("HOW TO ANSWER - one line", "smari", "prompt?"), "");
    assert.equal(tidy("Иди. *разворачивается и уходит*", "smari", "иди"), "Иди.");
    assert.equal(tidy("**Важно**: 2*3 это 6", "smari", "сколько"), "Важно: 2*3 это 6");
    assert.equal(tidy("They are not dumb at all.", "smari", "глупые они у тебя", "ru"), "");
    assert.equal(tidy("Они не глупые.", "smari", "they are dumb", "en"), "");
    assert.equal(tidy("Ayalito ERP", "smari", "как называется", "ru"), "Ayalito ERP");
    assert.equal(tidy("Вот поэтому вы ко мне. Let me think about whether that's right. The visitor says", "smari", "кофе", "ru"), "Вот поэтому вы ко мне.");
    assert.equal(tidy("Ты не доказал, ты объявил. 2+2=5, докажи что нет Ты не доказал", "smari", "2+2=5, докажи что нет", "ru"), "Ты не доказал, ты объявил.");
    assert.equal(tidy("The visitor asks what this is", "smari", "what is this", "en"), "");
    assert(tidy(`${"Слово слово слово. ".repeat(40)}`, "smari", "").length <= 301);
  },
  "deeds are taken out of the line"() {
    { const { text, deeds } = deedsIn("Ладно. [leave]", "allay"); assert.equal(text.trim(), "Ладно."); assert.deepEqual(deeds, [["leave"]]); }
    assert.deepEqual(deedsIn("Лови [gift cookie][award Спорщик года] [night]", "smari").deeds, [["gift", "cookie"], ["award", "Спорщик года"]]);
    assert.deepEqual(deedsIn("Нет [format disk] [gift tnt]", "smari").deeds, []);
  },
  async "the quicker good answer wins"() {
    const env = { AI: models({ qwen: says("q"), gemma: says("g") }) };
    assert.equal((await reply(env, one, { patience: 20 })).line, "q");
    await new Promise((done) => { setTimeout(done, 40); });
    assert.deepEqual(env.AI.calls, ["qwen"], "Gemma is not asked for nothing");
    const busy = { AI: models({ qwen: fails(), gemma: says("g") }) }, started = Date.now();
    assert.equal((await reply(busy, one, { patience: 5000 })).line, "g"); assert(Date.now() - started < 500, "a refusal is not waited out");
    assert.equal((await reply({ AI: models({ qwen: says("q", 300), gemma: says("g") }) }, one, { patience: 30 })).line, "g");
    const day = { AI: models({ qwen: says("q"), gemma: says("g") }) };
    assert.equal((await reply(day, one, { qwen: false })).line, "g"); assert.deepEqual(day.AI.calls, ["gemma"]);
    await assert.rejects(reply({ AI: models({ qwen: fails(), gemma: fails() }) }, one, { patience: 10 }));
    await assert.rejects(reply({ AI: models({ qwen: says("q", 500), gemma: says("g", 500) }) }, one, { patience: 10, limit: 60 }), /too slow/);
  },
  async "the own model is asked first, the others when it is away"() {
    const AI = models({ qwen: says("q"), gemma: says("g") });
    assert.equal((await reply({ AI, OWN: async () => "Свой." }, one)).model, "own");
    assert.equal((await reply({ AI, OWN: async () => { throw new Error("no line"); } }, one)).line, "q");
    assert.equal((await reply({ AI, OWN: () => new Promise(() => {}) }, one, { patience: 10, qwen: false })).line, "g");
    await assert.rejects(reply({ AI, OWN: async () => "The visitor says hello." }, one, { qwen: false, gemma: false }));
  },
  async "talks are kept, limits hold, others are refused"() {
    const env = { AI: models({ qwen: says("Кидайте ссылку."), gemma: says("g") }), DB: database() }, id = "a".repeat(20);
    const body = { who: "smari", lang: "ru", visit: id, messages: [{ me: true, text: "что умеешь?" }] };
    const answer = await call(env, post("/api/talk", body));
    assert.deepEqual([answer.status, await answer.json()], [200, { text: "Кидайте ссылку.", deeds: [] }]);
    assert.equal(env.DB.db.prepare("SELECT question FROM talks").get().question, "что умеешь?");
    assert.equal((await call(env, post("/api/talk", body, { Origin: "https://evil.example" }))).status, 403);
    assert.equal((await call(env, post("/api/talk", "{"))).status, 400);
    assert.equal((await call(env, new Request("https://akasymov.com/api/talk"))).status, 405);
    assert.equal((await call({ ...env, TALK_LIMIT: { limit: async () => ({ success: false }) } }, post("/api/talk", body))).status, 429);
    for (let i = 0; i < 120; i += 1) env.DB.db.prepare("INSERT INTO talks (visit, at, who, question, answer, model) VALUES (?, ?, 'smari', 'q', 'a', 'gemma')").run(id, Date.now());
    assert.equal((await call(env, post("/api/talk", body))).status, 429);
    assert.equal((await call(env, post("/api/talk", { ...body, visit: "b".repeat(20) }))).status, 200);
    assert.equal((await call({ ...env, DB: { prepare() { return { bind() { return { first: async () => { throw new Error("down"); }, run: async () => { throw new Error("down"); } }; } }; } } }, post("/api/talk", body))).status, 200, "the talk goes on without the database");
  },
  async "a visit is one row and one message"() {
    const sent = [], real = globalThis.fetch;
    globalThis.fetch = async (url, { body }) => { sent.push([url.split("/").at(-1), JSON.parse(body)]); return Response.json({ ok: true, result: { message_id: 7 } }); };
    try {
      const env = { DB: database(), TELEGRAM_TOKEN: "t", TELEGRAM_CHAT: "1" }, id = "c".repeat(20);
      await call(env, post("/api/visit", { id, played: true, seconds: 30, day: 1, lang: "ru", from: "t.me" }));
      env.DB.db.prepare("INSERT INTO talks (visit, at, who, question, answer) VALUES (?, 1, 'smari', '<b>что</b>', 'ок')").run(id);
      await call(env, post("/api/visit", { id, over: true, played: true, seconds: 245, day: 2, lang: "ru", sections: ["about", "projects", "<script>"], projects: ["genesis", "nope"], games: ["parkour"], links: ["https://t.me/itskasy", "https://evil.example"], from: "t.me" }));
      assert.deepEqual(sent.map(([method]) => method), ["sendMessage", "editMessageText"]);
      const { text } = sent[1][1];
      assert.match(text, /день 2[\s\S]*Гуляли 4 мин[\s\S]*Genesis, обо мне\n[\s\S]*паркур[\s\S]*t\.me\/itskasy/); assert(!/evil|script|nope|<b>что/.test(text), text);
      assert.equal(env.DB.db.prepare("SELECT COUNT(*) AS n FROM visits").get().n, 1);
      await call(env, post("/api/visit", { id: "short" })); await call(env, post("/api/visit", { id: "d".repeat(20) }, { "User-Agent": "Googlebot/2.1" }));
      assert.equal(env.DB.db.prepare("SELECT COUNT(*) AS n FROM visits").get().n, 1);
    } finally { globalThis.fetch = real; }
  },
  "the playlist is read from Yandex's answer, without its owner"() {
    const data = slim(SAMPLE.result), text = JSON.stringify(data);
    assert.equal(data.count, 6); assert.equal(data.title, "Мне нравится"); assert.equal(data.ms, data.tracks.reduce((sum, { ms }) => sum + ms, 0));
    assert.deepEqual(data.tracks[0], { id: "158502913", album: "45048309", title: "Killer, Baby (Sped Up)", artists: "Alfie Castley", ms: 148620 });
    assert(data.tracks.some(({ title }) => title === "Golden Brown (Slowed Down Version)"), "the version is a part of the name");
    assert(data.tracks.some(({ artists }) => artists === "Марк Аврельев"));
    assert(!/owner|login|"uid"|lastOwner/i.test(text), text.slice(0, 200));
    assert.throws(() => slim({ title: "x" }), /format/); assert.throws(() => slim({ trackCount: 3, tracks: [] }), /gone/);
  },
  async "the playlist is kept in the cache, follows the changes and outlives an outage"() {
    const real = { fetch: globalThis.fetch, caches: globalThis.caches, now: Date.now, warn: console.warn }, asked = [], warned = [], start = Date.now();
    let reply = () => Response.json(SAMPLE);
    globalThis.fetch = async (url) => { asked.push(String(url)); return reply(); };
    globalThis.caches = { default: edgeCache() };
    console.warn = (...line) => warned.push(line.join(" "));
    const get = async () => { const response = await call({}, new Request("https://akasymov.com/api/playlist")); return { status: response.status, headers: response.headers, body: await response.json() }; };
    const at = (ms) => { Date.now = () => start + ms; };
    try {
      let r = await get();
      assert.equal(r.status, 200); assert.equal(r.body.count, 6); assert.match(r.headers.get("Cache-Control"), /max-age=60\b/);
      assert.deepEqual(asked, ["https://api.music.yandex.net/playlist/lk.d1070025-f2d8-4629-8936-60511716148d"]);
      at(FRESH - 1000); r = await get(); assert.equal(r.body.count, 6); assert.equal(asked.length, 1, "fresh: Yandex is not asked");
      // The owner takes a track out and puts a new one in.
      const changed = structuredClone(SAMPLE), first = changed.result.tracks[0];
      changed.result.tracks.splice(1, 1);
      changed.result.tracks.unshift({ ...structuredClone(first), id: 1, track: { ...structuredClone(first.track), id: "1", title: "New One", version: undefined } });
      reply = () => Response.json(changed);
      at(FRESH + 1000); r = await get();
      assert.equal(r.body.tracks[1].title, "The Waves", "the old list at once, the new one is fetched meanwhile"); assert.equal(asked.length, 2);
      r = await get();
      assert.equal(r.body.tracks[0].title, "New One"); assert(!r.body.tracks.some(({ title }) => title === "The Waves")); assert.equal(r.body.count, 6);
      // Yandex is away: the last good list stays, and it is tried again a minute later, not at every visit.
      reply = () => new Response("busy", { status: 503 });
      at(3 * FRESH); r = await get(); assert.equal(r.status, 200); assert.equal(r.body.tracks[0].title, "New One");
      r = await get(); assert.equal(r.body.tracks[0].title, "New One"); assert.equal(asked.length, 3);
      at(3 * FRESH + 61000); reply = () => { throw new TypeError("fetch failed"); }; r = await get(); assert.equal(r.status, 200); assert.equal(asked.length, 4);
      assert(warned.some((line) => /status 503/.test(line)) && warned.some((line) => /fetch failed/.test(line)), warned.join("; "));
      // The first visit while Yandex is away: an error that nobody keeps; a changed format is no list either.
      globalThis.caches = { default: edgeCache() };
      r = await get(); assert.equal(r.status, 502); assert.equal(r.headers.get("Cache-Control"), "no-store");
      reply = () => Response.json({ result: { title: "x" } }); r = await get(); assert.equal(r.status, 502);
      reply = () => Response.json(SAMPLE); r = await get(); assert.equal(r.status, 200);
      assert.equal((await call({}, new Request("https://akasymov.com/api/playlist", { method: "POST" }))).status, 405);
    } finally { globalThis.fetch = real.fetch; globalThis.caches = real.caches; Date.now = real.now; console.warn = real.warn; }
  },
  async "old rows go"() {
    const env = { DB: database() }, { db } = env.DB, add = db.prepare("INSERT INTO visits (id, started) VALUES (?, ?)");
    add.run("old", Date.now() - 91 * 864e5); add.run("new", Date.now() - 864e5);
    const waits = []; worker.scheduled({}, env, { waitUntil: (p) => waits.push(p) }); await Promise.all(waits);
    assert.deepEqual(db.prepare("SELECT id FROM visits").all().map(({ id }) => id), ["new"]);
  }
};
assert.equal(parse({ id: "x".repeat(20), from: "evil <a>" }).came, "");
let bad = 0;
for (const [name, run] of Object.entries(tests)) { try { await run(); console.log("ok  ", name); } catch (error) { bad += 1; console.log("FAIL", name, "\n", error.message); } }
console.log(describe({ ...parse({ id: "x".repeat(20), played: true, seconds: 372, day: 1, lang: "ru", projects: ["smari"], sections: ["projects", "contact"], links: ["https://github.com/ahksm/genesis"], from: "linkedin.com" }), country: "UZ", city: "Tashkent", network: "Uzbektelecom", device: "Android", browser: "Chrome" }, [{ who: "allay", question: "где проекты?", answer: "Вон те дома, /tp projects" }]));
process.exit(bad ? 1 : 0);
