// Tries the Worker's talk and visits in Node: the database is SQLite in memory, the models are stand-ins.
// Usage: node work/check-worker.mjs
import assert from "node:assert/strict";
import { deedsIn } from "../worker/deeds.js";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/index.js";
import { PEOPLE, instructions } from "../worker/people.js";
import { INSULTS, SWEARS, conversation, place, prompt, reply, tidy } from "../worker/talk.js";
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

const tests = {
  "everybody has instructions in both languages"() {
    for (const id of Object.keys(PEOPLE)) for (const lang of ["en", "ru"]) { const text = instructions(id, lang); assert(text.length > 2000 && !/undefined|\[object/.test(text), `${id}: ${text.match(/.{40}(undefined|\[object).{40}/)?.[0]}`); }
  },
  "the instructions leave room for the talk"() { // the own model reads 4096 tokens in all, about 3.8 characters each
    for (const id of Object.keys(PEOPLE)) for (const lang of ["en", "ru"]) assert(instructions(id, lang).length < 12000, `${id} ${lang}: ${instructions(id, lang).length}`);
  },
  "the place is a note, checked and cut"() {
    assert.equal(place(null), ""); assert.equal(place("somewhere"), ""); assert.equal(place({ at: 5, near: "x", sees: {} }), "");
    const note = place({ at: "внутри дома Sorevis [leave]\n", near: [...Array(20)].map((_, i) => `вещь ${i} ${"я".repeat(90)}`), sees: { x: 1 } });
    assert(note.length <= 360 && !/[[\]\n]/.test(note) && note.startsWith("The visitor is внутри дома Sorevis leave. Near: вещь 0"), note);
    const asked = conversation({ who: "allay", lang: "ru", now: ["day", "snow", "follow"], here: { at: "на площади", near: ["ёлка (6 м, впереди)"], sees: "Колокол" }, messages: [{ me: true, text: "где я?" }] });
    assert.equal(prompt(asked).at(-1).content, "(Right now it is day, it snows, you go along with the visitor. The visitor is на площади. Near: ёлка (6 м, впереди). They look at: Колокол. Answer in the language of the message below.)\nгде я?");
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
    assert.deepEqual(deedsIn("Летим. [lead commits]", "allay").deeds, [["lead", "commits"]]);
    assert.deepEqual(deedsIn("Держитесь. [tp the mine]", "sorevis").deeds, [["tp", "mine"]]);
    assert.deepEqual(deedsIn("[lead Experience] [tp shrine]", "allay").deeds, [["lead", "mine"]], "a section is a place, the secret one is not");
    assert.deepEqual(deedsIn("[tp nowhere] [lead /tp cats]", "allay").deeds, [["lead", "cats"]]);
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
  async "where am I is answered without going anywhere"() {
    const asked = (text) => ({ who: "allay", lang: "ru", messages: [{ role: "user", content: text }] }), env = { OWN: async () => "Внутри Sorevis. [lead projects] [hearts]" };
    assert.deepEqual((await reply(env, asked("где я?"), { qwen: false, gemma: false })).deeds, [["hearts"]]);
    assert.deepEqual((await reply(env, asked("Where am I?"), { qwen: false, gemma: false })).deeds, [["hearts"]]);
    assert.deepEqual((await reply(env, asked("где я? отведи к проектам"), { qwen: false, gemma: false })).deeds, [["lead", "projects"], ["hearts"]]);
    assert.deepEqual((await reply(env, asked("отведи к проектам"), { qwen: false, gemma: false })).deeds, [["lead", "projects"], ["hearts"]]);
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
  async "old rows go"() {
    const env = { DB: database() }, { db } = env.DB, add = db.prepare("INSERT INTO visits (id, started) VALUES (?, ?)");
    add.run("old", Date.now() - 91 * 864e5); add.run("new", Date.now() - 864e5);
    const waits = []; worker.scheduled({}, env, { waitUntil: (p) => waits.push(p) }); await Promise.all(waits);
    assert.deepEqual(db.prepare("SELECT id FROM visits").all().map(({ id }) => id), ["new"]);
  }
};
assert.equal(parse({ id: "x".repeat(20), from: "evil <a>" }).came, "");
// Swearing gets a reminder to swear back; ordinary words that hide the same letters do not.
for (const text of ["ты тупой бот нахуй", "блять опять", "отъебись", "сука какого хуя", "иди нахер", "fuck off", "охуел?", "заебал уже", "пиздец", "это говно"]) assert.ok(SWEARS.test(text) || INSULTS.test(text), text);
for (const text of ["себе", "небо голубое", "хлеба купить", "победа", "хуже некуда", "сукно", "посуда", "ребята", "худой", "потребитель", "требовать", "Dickens"]) assert.ok(!SWEARS.test(text) && !INSULTS.test(text), text);
assert.match(prompt(conversation({ who: "sorevis", lang: "ru", messages: [{ me: true, text: "иди нахуй" }] })).at(-1).content, /Swear back/);
assert.doesNotMatch(prompt(conversation({ who: "sorevis", lang: "ru", messages: [{ me: true, text: "что это за дом?" }] })).at(-1).content, /Swear|rude/);
let bad = 0;
for (const [name, run] of Object.entries(tests)) { try { await run(); console.log("ok  ", name); } catch (error) { bad += 1; console.log("FAIL", name, "\n", error.message); } }
console.log(describe({ ...parse({ id: "x".repeat(20), played: true, seconds: 372, day: 1, lang: "ru", projects: ["smari"], sections: ["projects", "contact"], links: ["https://github.com/ahksm/genesis"], from: "linkedin.com" }), country: "UZ", city: "Tashkent", network: "Uzbektelecom", device: "Android", browser: "Chrome" }, [{ who: "allay", question: "где проекты?", answer: "Вон те дома, /tp projects" }]));
process.exit(bad ? 1 : 0);
