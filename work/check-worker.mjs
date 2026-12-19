// Tries the Worker's talk and visits in Node: the database is SQLite in memory, the models are stand-ins.
// Usage: node work/check-worker.mjs
import assert from "node:assert/strict";
import { deedsIn } from "../worker/deeds.js";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/index.js";
import { PEOPLE, instructions } from "../worker/people.js";
import { conversation, reply, tidy } from "../worker/talk.js";
import { describe, parse } from "../worker/visits.js";
import { requests } from "../worker/builds.js";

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
  async "old rows go"() {
    const env = { DB: database() }, { db } = env.DB, add = db.prepare("INSERT INTO visits (id, started) VALUES (?, ?)");
    add.run("old", Date.now() - 91 * 864e5); add.run("new", Date.now() - 864e5);
    const waits = []; worker.scheduled({}, env, { waitUntil: (p) => waits.push(p) }); await Promise.all(waits);
    assert.deepEqual(db.prepare("SELECT id FROM visits").all().map(({ id }) => id), ["new"]);
  },
  async "the builder plans, keeps tickets and refuses what may not be built"() {
    const tea = JSON.stringify({ style: "japanese", ground: "moss", parts: [{ type: "house", w: 9, d: 7, roof: "irimoya", room: "tea" }, { type: "pond", at: "se" }, { type: "tree", kind: "sakura" }] });
    const env = { AI: models({ qwen: says(`\`\`\`json\n${tea}\n\`\`\``), gemma: says("{}") }), DB: database() }, visit = "e".repeat(20);
    const asked = await call(env, post("/api/plan", { prompts: ["японский чайный домик"], visit, lang: "ru" }));
    const made = await asked.json();
    assert.equal(asked.status, 200); assert.equal(made.model, "qwen"); assert.equal(made.plan.style, "japanese"); assert.match(made.ticket, /^[a-f0-9]{24}$/); assert.equal(made.adult, false);
    // An addition: the earlier plan goes with it, the model sees both.
    env.AI.calls.length = 0;
    const more = await (await call(env, post("/api/plan", { prompts: ["японский чайный домик", "добавь башню"], base: made.plan, visit }))).json();
    assert.equal(more.plan.style, "japanese"); assert.deepEqual(env.AI.calls, ["qwen"]);
    // Bad JSON from the first model: the next one answers; nobody answers: the words decide.
    const gemma = { AI: models({ qwen: says("I would build a castle."), gemma: says('{style:"castle",parts:[{type:"castle"},{type:"garden"},') }), DB: database() };
    const fixed = await (await call(gemma, post("/api/plan", { prompts: ["castle"] }))).json();
    assert.equal(fixed.model, "gemma"); assert.equal(fixed.plan.parts[0].type, "castle");
    const none = await (await call({ AI: models({ qwen: fails(), gemma: fails() }), DB: database() }, post("/api/plan", { prompts: ["замок на скале"] }))).json();
    assert.equal(none.model, "words"); assert.equal(none.plan.style, "castle"); assert.equal(none.plan.ground, "rock");
    const own = await (await call({ ...env, OWN_MODEL: async () => tea.slice(0, 90) }, post("/api/plan", { prompts: ["tea house"] }))).json();
    assert.equal(own.model, "own"); assert.equal(own.plan.parts[0].type, "house"); // cut off in the middle and still read
    // Kept: in the gallery, once, with its plan; a ticket not from here is not.
    const kept = await (await call(env, post("/api/builds", { ticket: made.ticket }))).json();
    assert.deepEqual(kept, { id: 1 });
    assert.deepEqual(await (await call(env, post("/api/builds", { ticket: made.ticket }))).json(), { id: 1 }, "saved twice is one build");
    assert.equal((await call(env, post("/api/builds", { ticket: "0".repeat(24) }))).status, 404);
    assert.equal((await call(env, post("/api/builds", { ticket: made.ticket, plan: {} }, { Origin: "https://evil.example" }))).status, 403);
    const list = await (await call(env, new Request("https://akasymov.com/api/builds?page=0"))).json();
    assert.deepEqual(list.builds.map(({ id, prompts, nick, likes }) => [id, prompts, nick, likes]), [[1, ["японский чайный домик"], null, 0]]); assert.equal(list.more, false);
    const one = await (await call(env, new Request("https://akasymov.com/api/builds/1"))).json();
    assert.equal(one.plan.parts[0].room, "tea"); assert.equal(one.adult, false);
    assert.equal((await call(env, new Request("https://akasymov.com/api/builds/1x"))).status, 404);
    assert.equal((await call(env, new Request("https://akasymov.com/api/builds/9"))).status, 404);
    // Likes: one from each visit.
    for (const [who, likes] of [[visit, 1], [visit, 1], ["f".repeat(20), 2]]) assert.equal((await (await call(env, post("/api/builds/1/like", { visit: who }))).json()).likes, likes);
    assert.equal((await call(env, post("/api/builds/1/like", {}))).status, 400);
    // 18+ goes to a list of its own; the illegal is not built; a model's doubt makes a build 18+, not refused.
    const adult = await (await call(env, post("/api/plan", { prompts: ["стриптиз клуб с шестом"], visit }))).json();
    assert.equal(adult.adult, true);
    await call(env, post("/api/builds", { ticket: adult.ticket }));
    assert.equal((await (await call(env, new Request("https://akasymov.com/api/builds?sort=top"))).json()).builds.length, 1);
    assert.deepEqual((await (await call(env, new Request("https://akasymov.com/api/builds?adult=1"))).json()).builds.map(({ id }) => id), [2]);
    assert.equal((await call(env, post("/api/plan", { prompts: ["свастика из блоков"] }))).status, 403);
    const doubt = { AI: models({ qwen: says(JSON.stringify({ style: "dark", parts: [{ type: "tower" }], refuse: true })), gemma: fails() }), DB: database() };
    assert.equal((await (await call(doubt, post("/api/plan", { prompts: ["мрачная башня"] }))).json()).adult, true);
    assert.equal((await call(doubt, post("/api/plan", { prompts: ["бордель"] }))).status, 403);
    // Limits: per minute from an address, per day from a visit; nonsense is not a request.
    assert.equal((await call({ ...env, BUILD_LIMIT: { limit: async () => ({ success: false }) } }, post("/api/plan", { prompts: ["дом"] }))).status, 429);
    for (let i = 0; i < 15; i += 1) env.DB.db.prepare("INSERT INTO plans (id, visit, at, prompts, plan, adult, model) VALUES (?, ?, ?, '[]', '{}', 0, 'own')").run(`x${i}`, visit, Date.now());
    const enough = await call(env, post("/api/plan", { prompts: ["дом"], visit }));
    assert.deepEqual([enough.status, (await enough.json()).error], [429, "today"]);
    assert.equal((await call(env, post("/api/plan", { prompts: "дом" }))).status, 400);
    assert.deepEqual(requests(["  a\n b ", 5, "", ..."cdefg"]), ["a b", "c", "d", "e", "f", "g"]); assert.equal(requests([" "]), null);
    assert.equal((await call({ AI: env.AI }, new Request("https://akasymov.com/api/builds"))).status, 503);
  }
};
assert.equal(parse({ id: "x".repeat(20), from: "evil <a>" }).came, "");
let bad = 0;
for (const [name, run] of Object.entries(tests)) { try { await run(); console.log("ok  ", name); } catch (error) { bad += 1; console.log("FAIL", name, "\n", error.message); } }
console.log(describe({ ...parse({ id: "x".repeat(20), played: true, seconds: 372, day: 1, lang: "ru", projects: ["smari"], sections: ["projects", "contact"], links: ["https://github.com/ahksm/genesis"], from: "linkedin.com" }), country: "UZ", city: "Tashkent", network: "Uzbektelecom", device: "Android", browser: "Chrome" }, [{ who: "allay", question: "где проекты?", answer: "Вон те дома, /tp projects" }]));
process.exit(bad ? 1 : 0);
