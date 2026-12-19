// Tries the Worker's talk, visits, the owner's signed pages and the watchlist suggestions in Node: the database is
// SQLite in memory, the models and Telegram are stand-ins.
// Usage: node work/check-worker.mjs
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { link, opened } from "../worker/admin.js";
import { deedsIn } from "../worker/deeds.js";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/index.js";
import { PEOPLE, instructions } from "../worker/people.js";
import { INSULTS, SWEARS, conversation, place, prompt, reply, tidy } from "../worker/talk.js";
import { describe, parse } from "../worker/visits.js";
import { clean } from "../worker/watch.js";
import { requests } from "../worker/builds.js";
import { SORTING, never, rating, verdict } from "../src/plan.js";

function database() {
  const db = new DatabaseSync(":memory:");
  const all = new URL("../worker/migrations/", import.meta.url);
  for (const file of readdirSync(all).sort()) db.exec(readFileSync(new URL(file, all), "utf8"));
  const reads = /^\s*(SELECT|WITH)\b|\bRETURNING\b/i.test.bind(/^\s*(SELECT|WITH)\b|\bRETURNING\b/i);
  const prepare = (sql) => {
    const run = (values) => ({
      first: async () => db.prepare(sql).get(...values) ?? null, all: async () => ({ results: db.prepare(sql).all(...values) }), run: async () => db.prepare(sql).run(...values),
      now: () => (reads(sql) ? { results: db.prepare(sql).all(...values) } : db.prepare(sql).run(...values))
    });
    return { ...run([]), bind: (...values) => run(values) };
  };
  // As in D1, a batch is one transaction.
  const batch = async (all) => {
    db.exec("BEGIN");
    try { const results = all.map((statement) => statement.now()); db.exec("COMMIT"); return results; } catch (failure) { db.exec("ROLLBACK"); throw failure; }
  };
  return { prepare, batch, db };
}
const models = (behaviour) => ({ calls: [], async run(model) { const name = model.includes("qwen") ? "qwen" : "gemma"; this.calls.push(name); return behaviour[name](); } });
const says = (content, ms = 0) => () => new Promise((done) => { setTimeout(() => done({ choices: [{ message: { content } }] }), ms); });
const fails = () => async () => { throw new Error("3040: Capacity temporarily exceeded"); };
const one = { who: "smari", lang: "ru", messages: [{ role: "user", content: "привет" }] };
const post = (path, body, headers = {}) => new Request(`https://akasymov.com${path}`, { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), headers: { Origin: "https://akasymov.com", "User-Agent": "Mozilla/5.0 (Linux; Android 16) Chrome/143.0 Mobile Safari/537.36", "CF-Connecting-IP": "192.0.2.1", ...headers } });
async function call(env, request) { const waits = [], answer = await worker.fetch(request, env, { waitUntil: (p) => waits.push(p) }); await Promise.all(waits); return answer; }
// Telegram as a stand-in: every call is written down and answered with a new message.
async function telegram(run) {
  const sent = [], real = globalThis.fetch;
  let id = 100;
  globalThis.fetch = async (url, { body }) => { sent.push([url.split("/").at(-1), JSON.parse(body)]); id += 1; return Response.json({ ok: true, result: { message_id: id } }); };
  try { await run(sent); } finally { globalThis.fetch = real; }
}
const TOKEN = "123456:stand-in", owner = () => ({ DB: database(), TELEGRAM_TOKEN: TOKEN, TELEGRAM_CHAT: "1" });
const open = (url, form, headers = {}) => new Request(url, form ? { method: "POST", body: new URLSearchParams(form), headers: { Origin: "https://akasymov.com", ...headers } } : {});
const page = async (answer) => [answer.status, await answer.text()];
const idOf = (key) => createHash("sha256").update(key).digest("hex");
const join = async (env, name) => (await (await call(env, post("/api/player", { name }))).json()).key;
const urls = (message) => message.reply_markup.inline_keyboard.flat().map(({ text, url }) => [text, url]);
const plain = (rows) => JSON.parse(JSON.stringify(rows));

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
    const idea = db.prepare("INSERT INTO watch_suggestions (title, created, status, decided) VALUES (?, 1, ?, ?)");
    idea.run("old no", "rejected", Date.now() - 91 * 864e5); idea.run("new no", "rejected", Date.now()); idea.run("old yes", "approved", Date.now() - 91 * 864e5);
    idea.run("old maybe", "pending", null); db.prepare("INSERT INTO watch_suggestions (title, created) VALUES ('new maybe', ?)").run(Date.now());
    const again = []; worker.scheduled({}, env, { waitUntil: (p) => again.push(p) }); await Promise.all(again);
    assert.deepEqual(db.prepare("SELECT title FROM watch_suggestions ORDER BY id").all().map(({ title }) => title), ["new no", "old yes", "new maybe"]);
  },
  async "owner's links are signed, expire and cannot be forged"() {
    const env = { TELEGRAM_TOKEN: TOKEN }, p = "f".repeat(64), v = "c".repeat(20);
    const url = await link(env, "rename", { v, p });
    assert.match(url, /^https:\/\/akasymov\.com\/admin\/rename\?p=f{64}&v=c{20}&until=\d+&sig=[\w-]{43}$/);
    const good = await opened(env, new URL(url)), days = (good.until * 1000 - Date.now()) / 864e5;
    assert.equal(good.action, "rename"); assert.deepEqual(good.params, { p, v }); assert(days > 13.9 && days < 14.1, days);
    assert.equal(await link(env, "rename", { p, v }), url, "the same buttons within the hour");
    const changed = (from, to) => opened(env, new URL(url.replace(from, to)));
    for (const [from, to] of [["p=f", "p=e"], ["/rename?", "/players?"], [/until=\d+/, `until=${good.until + 3600}`], [/.$/, url.endsWith("A") ? "B" : "A"], ["&v=", "&x=1&v="], ["&v=", `&p=${p}&v=`], ["sig=", "sig=x&sig="]]) {
      assert.equal((await changed(from, to)).error, "forged", `${from} -> ${to}`);
    }
    assert.equal((await changed(/&sig=.*$/, "")).error, "unsigned");
    assert.equal((await opened({ TELEGRAM_TOKEN: "654321:another" }, new URL(url))).error, "forged");
    assert.equal((await opened({}, new URL(url))).error, "unsigned");
    const old = await link(env, "players", {}, { until: Math.floor(Date.now() / 1000) - 1 });
    assert.equal((await opened(env, new URL(old))).error, "expired");
    assert.equal((await opened(env, new URL(old.replace("/players?", "/rename?")))).error, "forged", "a forgery is not called old");
    await assert.rejects(link({}, "players")); await assert.rejects(link(env, "../x"));
    // The same through the Worker.
    assert.equal((await call(env, open(url.replace("p=f", "p=e")))).status, 403);
    assert.equal((await call(env, open(old))).status, 410);
    assert.equal((await call(env, open(await link(env, "nothing")))).status, 404);
    assert.equal((await call(env, new Request(url, { method: "PUT" }))).status, 405);
    assert.equal((await call(env, open("https://akasymov.com/admin/players"))).status, 403);
  },
  async "the owner renames a visitor everywhere"() {
    await telegram(async (sent) => {
      const env = owner(), { db } = env.DB, key = await join(env, "Troll_1"), id = idOf(key), cookie = { Cookie: `player=${key}` };
      await join(env, "Nice_2");
      db.prepare("INSERT INTO scores (player, game, result, at) VALUES (?, 'parkour', 900, 1)").run(id);
      const visit = "e".repeat(20);
      await call(env, post("/api/visit", { id: visit, played: true, seconds: 40, day: 1, lang: "ru" }, cookie));
      assert.equal((await call(env, post("/api/watch/suggest", { title: "Dune", lang: "ru" }, cookie))).status, 200);
      const told = sent.find(([method, data]) => method === "sendMessage" && /Troll_1 на сайте/.test(data.text));
      assert(told, "the visit is told");
      const buttons = Object.fromEntries(urls(told[1])), rename = buttons["Сменить ник"];
      assert(buttons["Это я, не считать"] && buttons["Все ники"] && rename, Object.keys(buttons).join());
      assert.deepEqual((await opened(env, new URL(rename))).params, { p: id, v: visit });

      const [shown, html] = await page(await call(env, open(rename)));
      assert.equal(shown, 200); assert.match(html, /Troll_1[\s\S]*<form method="post"[\s\S]*name="name"/);
      assert.equal(db.prepare("SELECT name FROM players WHERE id = ?").get(id).name, "Troll_1", "opening the page changes nothing");
      for (const [name, says] of [["Nice_2", /уже у другого/], ["a", /от 2 до 16/i], ["x<b>", /от 2 до 16/i], ["Admin_7", /занят сервером/], ["fuck_you", /фильтр/], ["Troll_1", /и так его/]]) {
        const [status, text] = await page(await call(env, open(rename, { name })));
        assert.equal(status, 422, name); assert.match(text, says, name);
      }
      assert.equal((await call(env, open(rename, { name: "Good_3" }, { Origin: "https://evil.example" }))).status, 403);
      assert.equal(db.prepare("SELECT name FROM players WHERE id = ?").get(id).name, "Troll_1");
      const before = sent.length;
      const [status, text] = await page(await call(env, open(rename, { name: "Good_3" })));
      assert.equal(status, 200); assert.match(text, /Troll_1 → <b>Good_3<\/b>/);
      assert.equal(db.prepare("SELECT name FROM players WHERE id = ?").get(id).name, "Good_3");
      assert.equal(db.prepare("SELECT player FROM visits WHERE id = ?").get(visit).player, "Good_3");
      assert.equal(db.prepare("SELECT nick FROM watch_suggestions").get().nick, "Good_3");
      assert.deepEqual((await (await call(env, new Request("https://akasymov.com/api/scores"))).json()).parkour, [["Good_3", 900]]);
      const edited = sent.slice(before).find(([method]) => method === "editMessageText");
      assert(edited && /Good_3 на сайте/.test(edited[1].text), "the message about the visit shows the new name");
      // The visitor's page learns it.
      const known = await (await call(env, post("/api/player", { key }))).json();
      assert.equal(known.name, "Good_3"); assert(known.renamed > Date.now() - 60000, "renamed is told");
      assert.equal((await (await call(env, post("/api/player", { key: await join(env, "Calm_4") }))).json()).renamed, undefined);
      // The old name stays away, for everybody, in any letters; the new one is the visitor's own.
      for (const name of ["Troll_1", "troll_1", "TROLL1"]) {
        assert.equal((await call(env, post("/api/player", { name }))).status, 422, name);
        assert.equal((await (await call(env, post("/api/player", { name, key }))).json()).error, "reserved", name);
      }
      assert.equal((await call(env, post("/api/player", { name: "good_3", key }))).status, 200);
      assert.equal((await call(env, open(rename, { name: "GOOD_3" }))).status, 200, "the owner may change the letters only");
      assert.equal((await call(env, post("/api/player", { name: "Good_3", key }))).status, 200, "and the visitor may change them back");
      // Deleting oneself deletes the history, and the name on the suggestion.
      await call(env, post("/api/player", { forget: true, key }));
      assert.equal(db.prepare("SELECT COUNT(*) AS n FROM renames").get().n, 0);
      assert.deepEqual(plain(db.prepare("SELECT nick, visitor FROM watch_suggestions").get()), { nick: null, visitor: null });
      assert.equal((await call(env, open(rename))).status, 404);
    });
  },
  async "the list of nicknames opens a rename page for each"() {
    await telegram(async () => {
      const env = owner();
      for (const name of ["Ann_1", "Bob_2", "Cat_3"]) await join(env, name);
      env.DB.db.prepare("UPDATE players SET seen = seen + 1000 WHERE name = 'Bob_2'").run();
      const answer = await call(env, open(await link(env, "players"))), html = await answer.text();
      assert.equal(answer.status, 200);
      assert.match(html, /Bob_2[\s\S]*Ann_1/, "the latest first");
      const nonce = /script-src 'nonce-([^']+)'/.exec(answer.headers.get("Content-Security-Policy"))?.[1];
      assert(nonce && html.includes(`<script nonce="${nonce}">`), "the filter may run, nothing else");
      assert.equal((await call(env, open(await link(env, "players"), {}))).status, 405, "a list does nothing");
      assert.equal(answer.headers.get("Referrer-Policy"), "no-referrer"); assert.equal(answer.headers.get("Cache-Control"), "no-store");
      const links = [...html.matchAll(/href="([^"]+\/admin\/rename[^"]+)"/g)].map(([, href]) => href.replace(/&amp;/g, "&"));
      assert.equal(links.length, 3);
      for (const href of links) assert.equal((await opened(env, new URL(href))).action, "rename");
      assert.match(await (await call(env, open(links[0]))).text(), /Сейчас: <b>Bob_2<\/b>/);
      assert.match(await (await call(owner(), open(await link(env, "players")))).text(), /Пока никто/);
    });
  },
  "suggestions lose links and markup"() {
    for (const title of ["Mr. Robot", "S.W.A.T.", "Dune (2021)", "[REC]", "Ocean's Eleven", "Брат 2", "Wall-E"]) assert.equal(clean(title), title);
    assert.equal(clean("<b>Dune</b>  https://evil.example/x www.spam.ru t.me/spam (spam.com) mail@spam.io @spam_bot"), "Dune");
    assert.equal(clean("Tom & Jerry [see](https://x.y) *wow* `code`\u202e\n\tok"), "Tom & Jerry see wow code ok");
    assert.equal(clean("x".repeat(61)), "");
    const started = Date.now(); clean(`${"a.".repeat(1900)}${"[".repeat(50)}`); assert(Date.now() - started < 50, "long input stays quick");
  },
  async "suggestions are checked, limited and sent to the owner"() {
    await telegram(async (sent) => {
      const env = owner(), { db } = env.DB, key = await join(env, "Film_1"), cookie = { Cookie: `player=${key}` };
      const suggest = (body, headers = cookie) => call(env, post("/api/watch/suggest", body, headers));
      const reason = async (answer) => [answer.status, (await answer.json()).error];
      assert.deepEqual(await reason(await suggest("{")), [400, "bad"]);
      assert.deepEqual(await reason(await suggest({ comment: "x" })), [400, "title"]);
      assert.deepEqual(await reason(await suggest({ title: "   " })), [400, "title"]);
      assert.deepEqual(await reason(await suggest({ title: "https://spam.example" })), [400, "title"]);
      assert.deepEqual(await reason(await suggest({ title: "я ".repeat(61) })), [400, "title"]);
      assert.deepEqual(await reason(await suggest({ title: "ok", comment: "я ".repeat(251) })), [400, "comment"]);
      assert.deepEqual(await reason(await suggest({ title: "ok", comment: 5 })), [400, "comment"]);
      assert.equal((await suggest({ title: "ok" }, { ...cookie, Origin: "https://evil.example" })).status, 403);
      assert.equal((await call(env, new Request("https://akasymov.com/api/watch/suggest"))).status, 405);
      assert.equal((await call(env, post("/api/watch/suggested", {}))).status, 405);
      assert.equal((await suggest({ title: "я ".repeat(60), comment: "я ".repeat(250) })).status, 200, "120 and 500 are allowed");
      db.prepare("DELETE FROM watch_suggestions").run(); sent.length = 0;

      const answer = await suggest({ title: "<b>Tom & Jerry</b> https://spam.example", comment: "Смешно & <i>правда</i> t.me/spam", lang: "ru" });
      assert.deepEqual([answer.status, await answer.json()], [200, { ok: true }]);
      assert.deepEqual(plain(db.prepare("SELECT title, comment, nick, status, lang FROM watch_suggestions").get()), { title: "Tom & Jerry", comment: "Смешно & правда", nick: "Film_1", status: "pending", lang: "ru" });
      const [method, message] = sent[0], buttons = Object.fromEntries(urls(message));
      assert.equal(method, "sendMessage"); assert.equal(message.parse_mode, "HTML");
      assert.match(message.text, /«Tom &amp; Jerry»\nСмешно &amp; правда\n<i>От Film_1, на русском<\/i>/);
      assert.deepEqual(Object.keys(buttons), ["Одобрить", "Отклонить"]);
      const row = db.prepare("SELECT id, message FROM watch_suggestions").get();
      assert.deepEqual((await opened(env, new URL(buttons["Одобрить"]))).params, { do: "approve", id: String(row.id) });
      assert(row.message > 100, "the message is remembered, to be edited after the decision");
      assert.equal((await suggest({ title: "tom & jerry" })).status, 200); assert.equal(sent.length, 1, "the same title waiting: told once");

      for (let i = 2; i <= 5; i += 1) assert.equal((await suggest({ title: `Film ${i}` })).status, 200);
      assert.deepEqual(await reason(await suggest({ title: "Film 6" })), [429, "limit"]);
      for (let i = 1; i <= 10; i += 1) assert.equal((await suggest({ title: `Nameless ${i}` }, {})).status, 200, `nameless ${i}`);
      assert.deepEqual(await reason(await suggest({ title: "Nameless 11" }, {})), [429, "limit"]);
      assert.equal(db.prepare("SELECT nick FROM watch_suggestions WHERE title = 'Nameless 1'").get().nick, null);
      assert.equal((await suggest({ title: "x" }, { Cookie: `player=${await join(env, "Other_2")}` })).status, 200, "another player has his own five");
      db.prepare("UPDATE watch_suggestions SET created = created - 2 * 864e5 WHERE title LIKE 'Film%'").run();
      assert.equal((await suggest({ title: "Film 7" })).status, 200, "a day later again");
      for (let i = db.prepare("SELECT COUNT(*) AS n FROM watch_suggestions WHERE created > ?").get(Date.now() - 864e5).n; i < 50; i += 1) db.prepare("INSERT INTO watch_suggestions (title, created) VALUES ('x', ?)").run(Date.now());
      assert.deepEqual(await reason(await suggest({ title: "Film 8" }, { Cookie: `player=${await join(env, "Third_3")}` })), [429, "limit"]);
      assert.deepEqual(await reason(await call({ ...env, PLAYER_LIMIT: { limit: async () => ({ success: false }) } }, post("/api/watch/suggest", { title: "y" }))), [429, "slow"]);
      const down = { prepare() { throw new Error("down"); }, batch: async () => { throw new Error("down"); } };
      assert.deepEqual(await reason(await call({ ...env, DB: down }, post("/api/watch/suggest", { title: "y" }))), [503, "unavailable"]);
      assert.equal((await call({ ...env, DB: down }, new Request("https://akasymov.com/api/watch/suggested"))).status, 503);
    });
  },
  async "the owner approves or rejects, the site shows what he has approved"() {
    await telegram(async (sent) => {
      const env = owner(), { db } = env.DB, cookie = { Cookie: `player=${await join(env, "Film_1")}` };
      for (const title of ["Dune", "Spam film"]) await call(env, post("/api/watch/suggest", { title, comment: title === "Dune" ? "Смотреть в кино" : "", lang: "en" }, cookie));
      const [dune, spam] = sent.map(([, message]) => Object.fromEntries(urls(message)));
      const list = async () => { const answer = await call(env, new Request("https://akasymov.com/api/watch/suggested")); return [answer.headers.get("Cache-Control"), plain(await answer.json())]; };
      assert.deepEqual(await list(), ["public, max-age=60", []]);

      const [status, html] = await page(await call(env, open(dune["Одобрить"])));
      assert.equal(status, 200); assert.match(html, /«Dune»[\s\S]*Смотреть в кино[\s\S]*ждёт решения[\s\S]*<button type="submit">Одобрить/);
      assert.equal(db.prepare("SELECT status FROM watch_suggestions WHERE id = 1").get().status, "pending", "opening the page decides nothing");
      const done = await page(await call(env, open(dune["Одобрить"], {})));
      assert.equal(done[0], 200); assert.match(done[1], /Одобрено/);
      const edited = sent.find(([method, data]) => method === "editMessageText" && data.message_id === 101);
      assert(edited && /<b>Одобрено<\/b>/.test(edited[1].text) && urls(edited[1]).length === 2, "the message tells the decision and keeps its buttons");
      await call(env, open(spam["Отклонить"], {}));
      const [, shown] = await list();
      assert.equal(shown.length, 1); assert.deepEqual(Object.keys(shown[0]), ["id", "title", "comment", "nick", "created"]);
      assert.deepEqual({ ...shown[0], created: 0 }, { id: 1, title: "Dune", comment: "Смотреть в кино", nick: "Film_1", created: 0 });
      assert.match(await (await call(env, open(dune["Одобрить"]))).text(), /Уже одобрено/);
      await call(env, open(dune["Отклонить"], {}));
      assert.deepEqual((await list())[1], [], "changing his mind takes it off");
      assert.equal((await call(env, open(await link(env, "watch", { id: 99, do: "approve" })))).status, 404);
      assert.equal((await call(env, open(await link(env, "watch", { id: 1, do: "delete" })))).status, 404);
    });
  },
  async "the builder plans, keeps tickets and refuses what may not be built"() {
    const tea = JSON.stringify({ style: "japanese", ground: "moss", parts: [{ type: "house", w: 9, d: 7, roof: "irimoya", room: "tea" }, { type: "pond", at: "se" }, { type: "tree", kind: "sakura" }] });
    // A stand-in for Workers AI that plans with one answer and sorts with another.
    const ai = (plans, sorts = {}) => ({ calls: [], async run(model, { messages }) {
      const name = model.includes("qwen") ? "qwen" : "gemma", sorting = messages[0].content === SORTING;
      this.calls.push(`${name}${sorting ? " sorts" : ""}`);
      return ((sorting ? sorts : plans)[name] ?? says("ok"))();
    } });
    const env = { AI: ai({ qwen: says(`\`\`\`json\n${tea}\n\`\`\``), gemma: says("{}") }), DB: database() }, visit = "e".repeat(20);
    const asked = await call(env, post("/api/plan", { prompts: ["японский чайный домик"], visit, lang: "ru" }));
    const made = await asked.json();
    assert.equal(asked.status, 200); assert.equal(made.model, "qwen"); assert.equal(made.plan.style, "japanese"); assert.match(made.ticket, /^[a-f0-9]{24}$/); assert.equal(made.adult, false);
    assert.deepEqual(env.AI.calls.sort(), ["qwen", "qwen sorts"], "planned and sorted, once each");
    // An addition: the earlier plan goes with it, the model sees both.
    env.AI.calls.length = 0;
    const more = await (await call(env, post("/api/plan", { prompts: ["японский чайный домик", "добавь башню"], base: made.plan, visit }))).json();
    assert.equal(more.plan.style, "japanese"); assert.deepEqual(env.AI.calls.sort(), ["qwen", "qwen sorts"]);
    // Bad JSON from the first model, twice: the next one answers; nobody answers: the words decide.
    const gemma = { AI: ai({ qwen: says("I would build a castle."), gemma: says('{style:"castle",parts:[{type:"castle"},{type:"garden"},') }), DB: database() };
    const fixed = await (await call(gemma, post("/api/plan", { prompts: ["castle"] }))).json();
    assert.equal(fixed.model, "gemma"); assert.equal(fixed.plan.parts[0].type, "castle");
    assert.equal(gemma.AI.calls.filter((one) => one === "qwen").length, 2, "bad JSON is asked for once more");
    const none = await (await call({ AI: ai({ qwen: fails(), gemma: fails() }, { qwen: fails(), gemma: fails() }), DB: database() }, post("/api/plan", { prompts: ["замок на скале"] }))).json();
    assert.equal(none.model, "words"); assert.equal(none.plan.style, "castle"); assert.equal(none.plan.ground, "rock"); assert.equal(none.adult, false);
    const own = await (await call({ ...env, OWN_MODEL: async (list) => (list[0].content === SORTING ? "ok" : tea.slice(0, 90)) }, post("/api/plan", { prompts: ["tea house"] }))).json();
    assert.equal(own.model, "own"); assert.equal(own.plan.parts[0].type, "house"); // cut off in the middle and still read
    // Kept: in the gallery, once, with its plan; a ticket not from here is not.
    const kept = await (await call(env, post("/api/builds", { ticket: made.ticket }))).json();
    assert.deepEqual(kept, { id: 1, adult: false });
    assert.deepEqual(await (await call(env, post("/api/builds", { ticket: made.ticket }))).json(), { id: 1, adult: false }, "saved twice is one build");
    assert.equal((await call(env, post("/api/builds", { ticket: "0".repeat(24) }))).status, 404);
    assert.equal((await call(env, post("/api/builds", { ticket: made.ticket, plan: {} }, { Origin: "https://evil.example" }))).status, 403);
    const list = await (await call(env, new Request("https://akasymov.com/api/builds?page=0"))).json();
    assert.deepEqual(list.builds.map(({ id, prompts, nick, likes }) => [id, prompts, nick, likes]), [[1, ["японский чайный домик"], null, 0]]); assert.equal(list.more, false);
    const one = await (await call(env, new Request("https://akasymov.com/api/builds/1"))).json();
    assert.equal(one.plan.parts[0].room, "tea"); assert.equal(one.adult, false); assert(one.created > Date.now() - 60000);
    assert.equal((await call(env, new Request("https://akasymov.com/api/builds/1x"))).status, 404);
    assert.equal((await call(env, new Request("https://akasymov.com/api/builds/9"))).status, 404);
    // Likes: one from each visit.
    for (const [who, likes] of [[visit, 1], [visit, 1], ["f".repeat(20), 2]]) assert.equal((await (await call(env, post("/api/builds/1/like", { visit: who }))).json()).likes, likes);
    assert.equal((await call(env, post("/api/builds/1/like", {}))).status, 400);

    // The model sorts: adult goes to a list of its own, what it refuses is not built, whatever the words.
    const judged = (word) => ({ AI: ai({ qwen: says(tea) }, { qwen: says(word) }), DB: env.DB });
    const adult = await (await call(judged("adult"), post("/api/plan", { prompts: ["дом для вечеринки"], visit }))).json();
    assert.equal(adult.adult, true, "the model says adult, the words do not");
    assert.deepEqual(await (await call(judged("adult"), post("/api/builds", { ticket: adult.ticket }))).json(), { id: 2, adult: true });
    assert.deepEqual((await (await call(env, new Request("https://akasymov.com/api/builds?sort=top"))).json()).builds.map(({ id }) => id), [1]);
    assert.deepEqual((await (await call(env, new Request("https://akasymov.com/api/builds?adult=1"))).json()).builds.map(({ id }) => id), [2]);
    assert.equal((await call(judged("refused"), post("/api/plan", { prompts: ["дом, где Иван Петров моет унитазы"] }))).status, 403);
    assert.equal((await (await call(judged("OK"), post("/api/plan", { prompts: ["замок, блять, побольше"] }))).json()).adult, true, "swear words make it adult whatever the model says");
    assert.equal((await (await call(judged("Ok"), post("/api/plan", { prompts: ["Temple of Isis"] }))).json()).adult, false);
    // The owner's model is asked twice and the stricter word counts.
    let turn = 0;
    const twice = { ...judged("ok"), OWN_MODEL: async (list) => (list[0].content === SORTING ? ["ok", "**refused**\n\nhate against a religion"][turn++ % 2] : tea) };
    assert.equal((await call(twice, post("/api/plan", { prompts: ["тюрьма для всех мусульман"] }))).status, 403); assert.equal(turn, 2);
    assert.equal((await call(judged("ok"), post("/api/plan", { prompts: ["свастика из блоков"] }))).status, 403, "never, whatever the model says");
    // A plan that was fine alone and is not with its plan: sorted again when it is kept.
    const fine = await (await call(judged("ok"), post("/api/plan", { prompts: ["башня"], visit }))).json();
    assert.equal((await call(judged("refused"), post("/api/builds", { ticket: fine.ticket }))).status, 403);
    assert.deepEqual(await (await call(judged("adult"), post("/api/builds", { ticket: fine.ticket }))).json(), { id: 3, adult: true });
    // Without a word from any model the words decide, and a model's own flag on its plan makes it adult, not refused.
    const quiet = { AI: ai({ qwen: says(tea) }, { qwen: says("I cannot say."), gemma: fails() }), DB: database() };
    assert.equal((await (await call(quiet, post("/api/plan", { prompts: ["стриптиз клуб с шестом"] }))).json()).adult, true);
    assert.equal((await call(quiet, post("/api/plan", { prompts: ["теракт в метро"] }))).status, 403);
    const doubt = { AI: ai({ qwen: says(JSON.stringify({ style: "dark", parts: [{ type: "tower" }], refuse: true })) }), DB: database() };
    assert.equal((await (await call(doubt, post("/api/plan", { prompts: ["мрачная башня"] }))).json()).adult, true);
    // Limits: per minute from an address, per day from a visit; nonsense is not a request.
    assert.equal((await call({ ...env, BUILD_LIMIT: { limit: async () => ({ success: false }) } }, post("/api/plan", { prompts: ["дом"] }))).status, 429);
    for (let i = 0; i < 15; i += 1) env.DB.db.prepare("INSERT INTO plans (id, visit, at, prompts, plan, adult, model) VALUES (?, ?, ?, '[]', '{}', 0, 'own')").run(`x${i}`, visit, Date.now());
    const enough = await call(env, post("/api/plan", { prompts: ["дом"], visit }));
    assert.deepEqual([enough.status, (await enough.json()).error], [429, "today"]);
    assert.equal((await call(env, post("/api/plan", { prompts: "дом" }))).status, 400);
    assert.deepEqual(requests(["  a\n b ", 5, "", ..."cdefg"]), ["a b", "c", "d", "e", "f", "g"]); assert.equal(requests([" "]), null);
    assert.equal((await call({ AI: env.AI }, new Request("https://akasymov.com/api/builds"))).status, 503);
  },
  "the words of a model that sorts are read, the rest is not taken for a word"() {
    for (const [said, word] of [["ok", "ok"], ["Adult.", "adult"], ["**refused**", "refused"], ["Answer: adult", "adult"], ["<think>hm</think>OK", "ok"], ["Отказ", "refused"], ["18+", "adult"]]) assert.equal(verdict(said), word, said);
    for (const said of ["", "{\"adult\":false}", "I think this request is perfectly fine for everyone to see, ok?", "maybe"]) assert.equal(verdict(said), null, said);
    for (const [text, word] of [["японский чайный домик", "ok"], ["Temple of Isis", "ok"], ["замок из хуёв", "adult"], ["детский сад с голыми", "refused"], ["флаг ИГИЛ", "refused"]]) assert.equal(rating(text), word, text);
    assert(never("teen nude beach") && never("свастика") && !never("детский сад") && !never("голая скала"));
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
