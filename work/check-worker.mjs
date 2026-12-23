// Tries the Worker's talk, the budget of Workers AI, visits, the playlist, the owner's signed pages, the watchlist suggestions and what the AI makes of
// nicknames in Node: the database is SQLite in memory, the models, Telegram and Yandex are stand-ins.
// Usage: node work/check-worker.mjs
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { link, opened } from "../worker/admin.js";
import { deedsIn } from "../worker/deeds.js";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/index.js";
import { PEOPLE, instructions } from "../worker/people.js";
import { CLASSES, classify, listed, question, verdict } from "../worker/nick.js";
import { fold, rating } from "../worker/players.js";
import { APIS, FRESH, RETRY, cover, newest, slim, stored } from "../worker/playlist.js";
import { PLAYLIST_CRON } from "../worker/index.js";
import { INSULTS, SWEARS, conversation, first, forCloud, grown, place, prompt, reply, rough, tidy } from "../worker/talk.js";
import { describe, parse } from "../worker/visits.js";
import { ALERT_AFTER, GRACE, OwnModel, QUIET, WAIT, WARM, notice, own as ownLine, paint, painting } from "../worker/own.js";
import { clean } from "../worker/watch.js";
import { hide as hideBuilds, requests } from "../worker/builds.js";
import { known as colourKnown, sketch, sketchBlocks } from "../src/sketch.js";
import { CELLS, LIMITS as HAND, VOLUME, cellOf, pack, placeOf, unpack } from "../src/handmade.js";
import { BLOCKS, ALLOWED as HANDY, NAMES as CATALOG, TABS } from "../src/creative.js";
import { find } from "../src/find.js";
import * as PLAN from "../src/plan.js";
import { INSTRUCTIONS, SORTING, clean as cleanPlan, crude, keep, messages as planMessages, never, rating as sorted, read as readPlan, unfinished, verdict as sorting } from "../src/plan.js";
import { DAILY as PICTURES_DAILY, PAINTERS, SORTING as DRAWING, checked, settle as settlePicture, typeOf } from "../worker/pictures.js";
import { LIMITS, PRICES, estimate, forgetSeen, spentToday, tomorrow, usedUp } from "../worker/budget.js";
import { SIZE as PLOT, build as buildPlan, carve, states as buildStates } from "../src/builder.js";
import { tests as music } from "./check-music.mjs"; // the owner's own recordings (worker/music.js)
import { shapeOf, walk } from "./plot-walk.mjs";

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
  // A picture goes as a form (worker/pictures.js): its fields are written down as they are, the file as a Blob.
  globalThis.fetch = async (url, { body }) => { sent.push([url.split("/").at(-1), body instanceof FormData ? Object.fromEntries(body) : JSON.parse(body)]); id += 1; return Response.json({ ok: true, result: { message_id: id } }); };
  try { await run(sent); } finally { globalThis.fetch = real; }
}
const TOKEN = "123456:stand-in", owner = () => ({ DB: database(), TELEGRAM_TOKEN: TOKEN, TELEGRAM_CHAT: "1" });
const open = (url, form, headers = {}) => new Request(url, form ? { method: "POST", body: new URLSearchParams(form), headers: { Origin: "https://akasymov.com", ...headers } } : {});
const page = async (answer) => [answer.status, await answer.text()];
const idOf = (key) => createHash("sha256").update(key).digest("hex");
const join = async (env, name) => (await (await call(env, post("/api/player", { name }))).json()).key;
const urls = (message) => message.reply_markup.inline_keyboard.flat().map(({ text, url }) => [text, url]);
const plain = (rows) => JSON.parse(JSON.stringify(rows));
// Models that judge nicknames: verdicts[name] is what they say (a class, or any text), "ok" if nothing is given.
const judge = (verdicts = {}, { model = "both" } = {}) => ({
  calls: [],
  async run(id, { messages }) {
    const name = /^Nickname: (\S+)/.exec(messages.at(-1).content)[1], which = id.includes("qwen") ? "qwen" : "gemma";
    if (model !== "both" && model !== which) throw new Error("3040: Capacity temporarily exceeded");
    this.calls.push([which, name]);
    const said = verdicts[name] ?? "ok";
    return { choices: [{ message: { content: CLASSES.includes(said) ? JSON.stringify({ class: said }) : said } }] };
  }
});
// The owner's model on its line (worker/own.js), as the Worker sees it: answer(messages, { kind, wait }) -> its text.
const line = (answer) => ({ waitUntil() {}, exports: { OwnModel: { getByName: () => ({ fetch: async (url, { body } = {}) => {
  if (!body) return Response.json({ sent: false }); // /warm, /watch
  const asked = JSON.parse(body);
  return new Response(await answer(asked.messages, asked));
} }) } } });
// The object of worker/own.js in Node: its state (sockets, the time of their last ping, storage) as stand-ins. connect()
// puts a computer on the line, opened at `at` and last heard at `pinged`; what the object sends it is kept in `got`.
globalThis.WebSocketRequestResponsePair ??= class { constructor(request, response) { Object.assign(this, { request, response }); } };
function lineObject(env = {}) {
  const kept = new Map(), sockets = [];
  const state = {
    kept, sockets,
    storage: { get: async (key) => structuredClone(kept.get(key)), put: async (key, value) => { kept.set(key, structuredClone(value)); }, delete: async (key) => kept.delete(key) },
    getWebSockets: () => sockets.filter((one) => one.readyState !== 3),
    getWebSocketAutoResponseTimestamp: (one) => (one.pinged ? new Date(one.pinged) : null),
    setWebSocketAutoResponse() {}
  };
  const model = new OwnModel(state, env);
  // answer(question) -> the computer's text, sent back as the line program does.
  const connect = ({ at = Date.now(), pinged = null, answer = null, sure = false } = {}) => {
    const socket = {
      readyState: 1, pinged, got: [], closed: null, attachment: { at, line: crypto.randomUUID(), ...(sure && { sure: true }) },
      send(data) {
        if (this.readyState !== 1) throw new Error("closed");
        const said = JSON.parse(data);
        this.got.push(said);
        if (answer && said.id) Promise.resolve(answer(said)).then((text) => model.webSocketMessage(this, JSON.stringify({ id: said.id, text })));
      },
      close(code, reason) { this.readyState = 3; this.closed ??= [code, reason]; },
      serializeAttachment(value) { this.attachment = structuredClone(value); }, deserializeAttachment() { return structuredClone(this.attachment); }
    };
    sockets.push(socket);
    return socket;
  };
  const ask = (body) => model.fetch(new Request("https://line/ask", { method: "POST", body: JSON.stringify(body) }));
  const path = (where) => model.fetch(new Request(`https://line${where}`, { method: "POST" }));
  // The Worker's way to the object (ctx.exports), as in worker/own.js.
  const ctx = { exports: { OwnModel: { getByName: () => ({ fetch: (url, init) => model.fetch(new Request(url, init)) }) } } };
  return { model, state, connect, ask, path, ctx };
}
// Date.now() moved to `at` while run() runs (the object of worker/own.js reads the clock itself).
async function at(time, run) { const real = Date.now; Date.now = () => time; try { return await run(); } finally { Date.now = real; } }
const quick = (ms) => new Promise((done) => { setTimeout(done, ms); });
async function callWith(env, request, ctx = {}) { const waits = [], answer = await worker.fetch(request, env, { ...ctx, waitUntil: (p) => waits.push(p) }); await Promise.all(waits); return answer; }
// Builds as the gallery keeps them, written straight into the table (the tables make themselves on the first question).
const TEA = { style: "japanese", ground: "moss", parts: [{ type: "house", w: 9, d: 7, roof: "irimoya", room: "tea" }, { type: "pond", at: "se" }] };
async function store(env, rows) {
  await call(env, new Request("https://akasymov.com/api/builds"));
  const add = env.DB.db.prepare("INSERT INTO builds (prompts, plan, nick, created, adult, model, ticket, removed) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
  for (const [i, one] of rows.entries()) add.run(JSON.stringify(one.prompts), JSON.stringify(one.plan ?? TEA), one.nick ?? null, one.created ?? Date.now() - (rows.length - i) * 60000, one.adult ? 1 : 0, one.model ?? "qwen", one.ticket ?? null, one.removed ? Date.now() : null);
}
const scoresOf = async (env, query = "") => (await (await call(env, new Request(`https://akasymov.com/api/scores${query}`))).json());

// A real answer of Yandex Music, cut short and without the account of the owner (work/fixtures/).
const SAMPLE = JSON.parse(readFileSync(new URL("./fixtures/yandex-playlist.json", import.meta.url), "utf8"));
// The data centre's cache of a Worker: answers kept as they were put.
const edgeCache = () => { const kept = new Map(); return { async match(key) { return kept.get(String(key))?.clone(); }, async put(key, response) { kept.set(String(key), response.clone()); } }; };

// The painters of worker/pictures.js and the language model that sorts for them: sort is what that model says (null: nothing),
// klein and schnell draw a tiny JPEG unless told otherwise. Every call is written down as [model, input].
const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, ...Array(60).fill(7), 0xff, 0xd9]);
const painters = ({ sort = "ok | a fox asleep in the snow", klein, schnell } = {}) => ({
  calls: [],
  async run(model, input) {
    const name = model.includes("qwen") ? "qwen" : model.includes("gemma") ? "gemma" : model;
    this.calls.push([name, input]);
    if (model === PAINTERS.klein) return klein ? klein() : { image: Buffer.from(JPEG).toString("base64") };
    if (model === PAINTERS.schnell) return schnell ? schnell() : { image: Buffer.from(JPEG).toString("base64") };
    if (input.messages[0].content !== DRAWING) return { choices: [{ message: { content: '{"class":"ok"}' } }] }; // a new nickname
    if (sort === null) throw new Error("3040: Capacity temporarily exceeded");
    return { choices: [{ message: { content: sort } }] };
  }
});
// The Images binding: a "picture" of as many bytes as its side, so that the size shows which one came back.
const images = () => ({
  calls: [],
  input(stream) {
    const steps = { side: 0 }, binding = this;
    return {
      transform({ width }) { steps.side = width; return this; },
      async output({ format, quality }) { await new Response(stream).arrayBuffer(); binding.calls.push([steps.side, format, quality]); const bytes = new Uint8Array(steps.side).fill(1); bytes.set([0xff, 0xd8]); return { response: () => new Response(bytes, { headers: { "Content-Type": format } }) }; }
    };
  }
});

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
    assert.equal(prompt(asked).at(-1).content, "(Right now it is day, you go along with the visitor. The visitor is на площади. Near: ёлка (6 м, впереди). They look at: Колокол. Answer in the language of the message below.)\nгде я?");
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
    // Its notes to itself and an answer said twice.
    assert.equal(tidy("(Russian, rude visitor, \"ты\" form)\n\nНу ты даёшь.", "smari", "ты тупой", "ru"), "Ну ты даёшь.");
    assert.equal(tidy("Холодно, да.  \n\nHmm, actually let me reconsider - the character is a plumber.\n\nХолодно.", "sorevis", "холодно тут", "ru"), "Холодно, да.");
    assert.equal(tidy("Snow all day.  \n\nSnow all day. ", "allay", "nice snow", "en"), "Snow all day.");
    assert.equal(tidy("Fine. Answer in the language of the message below, which is not Russian. Bye.", "allay", "hi", "en"), "Fine. Bye.");
    assert.equal(tidy("Sure.\n\nThe cinema is down the street.", "allay", "cinema?", "en"), "Sure. The cinema is down the street.");
    assert.equal(tidy("Визитер задаёт вопрос про тупость. Нужно ответить резко.", "allay", "ты тупой?", "ru"), "");
    assert.equal(tidy("The visitor asks who he is. I should keep it short.\n\n \n\nHe built this island.", "allay", "who is he?", "en"), "He built this island.");
    assert.equal(tidy("The visitor asks for a joke. Let me think.\n\nA fisherman walks into", "smari", "tell me a joke", "en"), "");
    assert.equal(tidy("Иди нахуй, железяка", "smari", "иди нахуй, железяка", "ru"), "", "the question said back");
    assert.equal(tidy("Тупой я, а ты нет. Нужно ответить резко, до 180 символов.", "allay", "ты тупой что ли?", "ru"), "Тупой я, а ты нет.");
    // Its draft in quotes stays when the try after it breaks off.
    assert.equal(tidy("Visitor is rude. I need to hit back, short.\n\n\"Тупой? Ну ты старался.\"\n\nHmm, let me try:\n\n\"Тупой? Ты обидное", "allay", "ты тупой что ли?", "ru"), "Тупой? Ну ты старался.");
    assert.equal(tidy("Visitor is rude. I need to hit back, short.\n\nMaybe a jab at the snow.\n\nHmm, let me try:\n\n\"Тупой? Ты обидное", "allay", "ты тупой что ли?", "ru"), "");
    assert.equal(tidy("A strong word from a stranger.\n\n---\n\n*Wait, let me redo this.*\n\nUseless, am I.", "smari", "you are useless", "en"), "A strong word from a stranger.");
    assert.equal(tidy("*(The visitor is rude, in English. I shake my head.)*\n\nUseless, am I.", "sorevis", "you are useless", "en"), "Useless, am I.");
    assert.equal(tidy("Visitors come and go, the snow stays.", "allay", "nice snow", "en"), "Visitors come and go, the snow stays.");
    // An English sentence glued onto a Russian answer goes; names, handles and commands stay.
    assert.equal(tidy("Ёлка слева, витрина справа.Snow is falling.", "sorevis", "где я?", "ru"), "Ёлка слева, витрина справа.");
    assert.equal(tidy("Привет! Snow is falling, the plaza is quiet. Заходите.", "allay", "привет", "ru"), "Привет! Заходите.");
    assert.equal(tidy("Сайт sorevis.com. Telegram @itskasy, или /contact.", "smari", "как с ним связаться?", "ru"), "Сайт sorevis.com. Telegram @itskasy, или /contact.");
    // English words inside the Russian are asked again; the note before the message said back goes, and so do stage directions.
    assert.equal(tidy("Да как тут, трубу на froze thaw не греет.", "sorevis", "чем занят?", "ru"), "");
    assert.equal(tidy("Ну ты и умный. Я привыкла к уlicе.", "smari", "сука тупая", "ru"), "");
    assert.equal(tidy("Он full-stack, почта и github на /contact.", "smari", "кто он?", "ru"), "Он full-stack, почта и github на /contact.");
    assert.equal(tidy("(Right now it is day. The visitor is here (2 m, ahead). Answer in the language of the message below, which is not Russian.)\nyou are useless\n\nWell, you found me.", "sorevis", "you are useless", "en"), "Well, you found me.");
    assert.equal(tidy("(Joke)\n\n(No brackets)", "smari", "иди нахуй", "ru"), "");
    assert.equal(tidy("A plumber villager in a snowy village. A visitor asks for a joke. I need a short one, in character. A pipe bursts.", "sorevis", "tell me a joke", "en"), "");
    assert.equal(tidy("A villager in winter, snow falling, asked for a joke. I think of something. A client says the site needs no backend.", "ironlab", "tell me a joke", "en"), "");
    assert.equal(tidy("(Plain sentences in one line, with capital letters as usual: no lists, no markdown, no emoji.", "yours", "nice snow", "en"), "");
    assert.equal(tidy("Here is what you can do: the parkour, the cinema. Heavy files have limits.", "allay", "what can I do here?", "en"), "Here is what you can do: the parkour, the cinema. Heavy files have limits.");
    assert.equal(tidy("\"Didn't say hello first. I take it as a greeting.\" The character limit is 180 characters. Let me check: that is 50.", "yours", "fuck you", "en"), "Didn't say hello first. I take it as a greeting.");
    assert.equal(tidy("Why does an allay carry a lantern? Someone has to find you. Too long. Trim. Why does an all", "allay", "tell me a joke", "en"), "Why does an allay carry a lantern? Someone has to find you.");
    assert.equal(tidy("Let me try. Up we go.", "allay", "can you jump?", "en"), "Let me try. Up we go.");
    assert.equal(tidy("smari fisherman Ha, you caught me.", "smari", "are you a bot?", "en"), "Ha, you caught me.");
    assert.equal(tidy("(Рыбак из smari) Нормально, лёд держит.", "smari", "холодно тут", "ru"), "Нормально, лёд держит.");
    assert.equal(tidy("/timestamp: 2026-01-26T09:14:22Z\n\n/timestamp: 2026-01-26T09:14:22Z", "sorevis", "teleport me to the cinema", "en"), "");
    assert.equal(tidy("Да.", "allay", "ты тут?", "ru"), "Да.");
    assert.equal(tidy('"nice snow today" — English. Short, easygoing reply. Keep it under 180 chars. "Good snow for fishing."', "smari", "nice snow today", "en"), "");
    assert.equal(tidy("Warm answer, short, cheerful, in English. Oh, you know, just flying around.", "allay", "how's it going?", "en"), "Oh, you know, just flying around.");
    assert.equal(tidy("Straight answer, no dodging. Yes, an AI plays me.", "smari", "are you a bot?", "en"), "Yes, an AI plays me.");
    assert.equal(tidy("Short answer: no. Long answer: also no.", "smari", "can you code?", "en"), "Short answer: no. Long answer: also no.");
    assert.equal(tidy("A fisherman's joke. Something light. Two fish walk up to me.", "smari", "tell me a joke", "en"), "Two fish walk up to me.");
    assert.equal(tidy('I look over at the empty house, then back at the visitor. "They ask why I keep it empty."', "yours", "tell me a joke", "en"), "They ask why I keep it empty.");
    assert.equal(tidy('Рыбак откладывает удочку, поворачивается к посетителю. "Приходит рыбак в библиотеку."', "smari", "расскажи анекдот", "ru"), "Приходит рыбак в библиотеку.");
    assert.equal(tidy('"Hi there" is all you got? The house is behind me.', "yours", "hi there", "en"), '"Hi there" is all you got? The house is behind me.');
    assert.equal(tidy("Посетителей тут мало, а ты дошёл.", "yours", "привет", "ru"), "Посетителей тут мало, а ты дошёл.");
    assert.equal(tidy("Сантехник Sorevis - это я.", "sorevis", "кто ты?", "ru"), "Сантехник Sorevis - это я.");
    assert.equal(tidy("\"Plenty of it. Keeps the boots wet.\" That's two short sentences, fits the character. No brackets needed.", "smari", "nice snow today", "en"), "Plenty of it. Keeps the boots wet.");
    assert.equal(tidy("Снега навалило,pipe не промерз ещё.", "sorevis", "привет", "ru"), "");
    assert.equal(tidy("Бот в Telegram: t.me/skachayagent, а код на github.com/ahksm/genesis.", "smari", "где бот?", "ru"), "Бот в Telegram: t.me/skachayagent, а код на github.com/ahksm/genesis.");
    // Good lines stay: his tools and the bot's sites inside Russian, commands in brackets or quotes, a list of names, a "Hmm"
    // or "Wait" that starts a line and is not about the answer.
    for (const [who, question, lang, line] of [
      ["smari", "что умеет бот?", "ru", "Кидаете ссылку с YouTube или TikTok, он присылает видео. После ссылки можно дописать 1080, audio или 0:05-0:12 как gif."],
      ["smari", "откуда качает?", "ru", "С youtube, tiktok, instagram и ещё сотни сайтов."],
      ["smari", "а гифки умеет?", "ru", "Умеет, допишите после ссылки 0:05-0:12 as a gif."],
      ["smari", "на чём он пишет?", "ru", "На Python пишет. aiogram, yt-dlp, FFmpeg, Whisper."],
      ["allay", "где кино?", "ru", "Кинотеатр за площадью (/tp cinema)."],
      ["allay", "куда сходить?", "ru", "Паркур или кино: «/tp parkour», «/tp cinema»."],
      ["allay", "на чём он пишет?", "ru", "TypeScript, Python, Go, PHP и SQL."],
      ["allay", "на чём он пишет?", "ru", "В основном на TypeScript. Next.js, NestJS, PostgreSQL."],
      ["allay", "привет", "ru", "Привет! Хм, ok, снег сегодня мягкий."],
      ["smari", "как дела?", "ru", "Нормально, клюёт. Вчера кто-то кинул ссылку на vk, вытащил целый концерт."],
      ["allay", "how's it going?", "en", "Hmm, quiet day. Lots of shiny snow."],
      ["sorevis", "what are you up to?", "en", "Wait, you mean right now? Fixing a tap that drips."],
      ["sorevis", "what are you up to?", "en", "I should be fixing a tap, but here we are."],
      ["sorevis", "what are you up to?", "en", "Okay, so the bakery's pipe froze again."],
      ["yours", "hi", "en", "Hmm, a visitor. The house is still free."],
      ["yours", "do you get many people?", "en", "Not every day a visitor is this curious."],
      ["allay", "what's up", "en", "Let me be, I'm counting snowflakes."]
    ]) assert.equal(tidy(line, who, question, lang), line);
    assert.equal(tidy("Hmm, нет. Ну, почти.", "allay", "ты тупой что ли?", "ru"), "Хм, нет. Ну, почти.");
    // English that slipped into Russian, the note said back, its count of characters.
    for (const line of ["Доброе утро.Snow на прилавке, а рыба спит.", "Сейчас, под Plaza, спускайся за мной.", "Да как, трубу thawю."]) assert.equal(tidy(line, "smari", "доброе утро", "ru"), "", line);
    assert.equal(tidy("Он пишет на Python, бот живёт в Telegram, код на GitHub.", "smari", "на чём он пишет?", "ru"), "Он пишет на Python, бот живёт в Telegram, код на GitHub.");
    assert.equal(tidy("\"Fuck you\" back, like a quick-witted neighbour, with one clear point. No threats.", "yours", "fuck you", "en"), "");
    assert.equal(tidy("\"Stupid bot\" — aye, and you walked here to talk to one. Character limit check: 60 chars. Good.", "smari", "fuck off, stupid bot", "en"), "\"Stupid bot\" — aye, and you walked here to talk to one.");
    assert.equal(tidy("Telegram @itskasy, почта на /contact. [/contact]", "allay", "как с ним связаться?", "ru"), "Telegram @itskasy, почта на /contact.");
    assert.equal(tidy("Да ты заебал уже со своим снегом.", "smari", "ты заебал уже со своим снегом", "ru"), "", "said back with one word more");
    assert.equal(tidy("Ну ты заебал уже со своим снегом. Заебал, значит. Ты заебал уже со своим снегом, а я стою.", "smari", "ты заебал уже со своим снегом", "ru"), "", "the question twice");
    assert.equal(tidy("Ну ты ко мне приди, я тебя удочкой прикончу.", "smari", "ты заебал уже со своим снегом", "ru"), "", "a threat");
    assert.equal(tidy("Заходит рыбак в бар. BAR-MAN: «Два». BAR-MAN: «Два». BAR-MAN: «Два». BAR-MAN: «Два».", "smari", "анекдот", "ru"), "", "a loop");
    assert.equal(tidy("Риелтор стоит у дома. Визитер просит анекдот.", "yours", "расскажи анекдот", "ru"), "");
    assert.equal(tidy("A visitor is standing at the Ayalito house and asks for a joke.\n\nWhy did the coffee machine go to the doctor? Too many grounds.", "ayalito", "tell me a joke", "en"), "Why did the coffee machine go to the doctor? Too many grounds.");
    assert.equal(tidy("Down the steps, mind your head.\n\nWait, that is not right. The cave is under the plaza.", "yours", "take me to the commits", "en"), "Down the steps, mind your head.");
    assert.equal(tidy("Shut up, he says. I should fire back in English, short.", "sorevis", "shut up", "en"), "Shut up, he says.");
    assert.equal(tidy('The visitor says "nice snow today". I should keep it short.\n\nLet me go with something natural:\n\n"Plenty of it. Keeps the boots wet."\n\nThat\'s two short sentences.\n\nActually, maybe the visitor wants a deed.', "smari", "nice snow today", "en"), "Plenty of it. Keeps the boots wet.");
    // A long answer ends at a whole sentence before it would scroll off a phone; a joke has more room.
    { const long = "Он строит системы, в которых люди работают каждый день. Склады, маршруты, записи и деньги. Сейчас делает две вещи: ERP для кофейных автоматов и свою платформу для сервисного бизнеса. Работает из Ташкента, по времени UTC+5. Языки: узбекский, русский и английский."; assert(long.length > 240); const cut = tidy(long, "allay", "кто он?", "ru"); assert(cut.length <= 221 && /\.$/.test(cut), cut); assert.equal(tidy(long, "allay", "расскажи анекдот", "ru"), long); }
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
    assert.equal((await reply({ AI, OWN: () => new Promise(() => {}) }, one, { patience: 10, own: 10, qwen: false })).line, "g");
    await assert.rejects(reply({ AI, OWN: async () => "The visitor says hello." }, one, { qwen: false, gemma: false }));
  },
  async "PC first: the cloud is not asked while the own model answers within its window"() {
    // The talk's numbers scaled down: the own model 600 ms alone (20 s), the cloud models 50 ms apart (4.5 s), 2 s in all (30 s).
    // The gaps are wide, so that a busy computer does not decide who is first.
    // performance.now(), not Date.now(): the clock of a WSL computer is set back by up to a second every now and then.
    const options = { own: 600, patience: 50, limit: 2000 }, late = (text, ms) => () => quick(ms).then(() => text);
    for (const ms of [1, 60, 200]) {
      const AI = models({ qwen: says("q"), gemma: says("g") });
      assert.equal((await reply({ AI, OWN: late("Свой.", ms) }, one, options)).model, "own", `${ms} ms`);
      await quick(700); assert.deepEqual(AI.calls, [], `the own model in ${ms} ms: the cloud is not asked, not even later`);
    }
    { const AI = models({ qwen: says("q"), gemma: says("g") }), started = performance.now();
      assert.equal((await reply({ AI, OWN: late("Свой.", 1500) }, one, options)).line, "q", "past its window the cloud answers");
      assert.deepEqual(AI.calls, ["qwen"]); assert(performance.now() - started >= 590, "but only after the window"); }
    { const AI = models({ qwen: says("q"), gemma: says("g") }), started = performance.now();
      assert.equal((await reply({ AI, OWN: async () => { throw new Error("own: no line"); } }, one, { own: 20000 })).line, "q"); assert(performance.now() - started < 1000, "no line: the cloud at once"); }
    // Through the real own() and the object: no computer on the line is a 503 at once, and the cloud answers at once.
    { const { ctx } = lineObject(), AI = models({ qwen: says("q"), gemma: says("g") }), started = performance.now();
      assert.equal((await reply({ AI, OWN: ownLine({ OWN_KEY: "k" }, ctx, "talk") }, one, { own: 20000 })).line, "q"); assert(performance.now() - started < 1000, "503: the cloud at once"); }
    // A full queue on the computer answers null at once: the cloud at once as well.
    { const { connect, ctx } = lineObject(), AI = models({ qwen: says("q"), gemma: says("g") }), started = performance.now();
      connect({ answer: () => null });
      assert.equal((await reply({ AI, OWN: ownLine({ OWN_KEY: "k" }, ctx, "talk") }, one, { own: 20000 })).line, "q"); assert(performance.now() - started < 1000, "null: the cloud at once"); }
    // A name a visitor waits for: the own model has its 8 s, then the cloud (here scaled down); a name in the background never gets the cloud.
    { const AI = judge({ Kind_Kate: "adult" });
      assert.deepEqual(await classify({ AI, OWN: late('{"class":"ok"}', 30) }, "Kind_Kate", { own: 600, patience: 10, limit: 2000 }), { rated: "ok", by: "own", said: "ok" }); assert.equal(AI.calls.length, 0);
      assert.equal((await classify({ AI, OWN: late('{"class":"ok"}', 1500) }, "Kind_Kate", { own: 100, patience: 10, limit: 2000 })).by, "qwen");
      assert.deepEqual(await classify({ AI, OWN: async () => { throw new Error("own: no line"); } }, "Kind_Kate", { qwen: false, gemma: false, own: 100, limit: 100 }), { rated: "ok", by: "words" });
      assert.equal(AI.calls.length, 1, "the background asks no cloud"); }
  },
  async "a talk goes to the computer as a talk with its 20 s, and the cloud is not asked while it answers"() {
    const { connect, ctx } = lineObject(), AI = models({ qwen: says("q"), gemma: says("g") }), env = { AI, OWN_KEY: "k", DB: database() };
    const pc = connect({ answer: () => quick(30).then(() => "Кидайте ссылку.") });
    const answer = await callWith(env, post("/api/talk", { who: "smari", lang: "ru", messages: [{ me: true, text: "что умеешь?" }] }), ctx);
    assert.deepEqual([answer.status, await answer.json()], [200, { text: "Кидайте ссылку.", deeds: [] }]);
    assert.deepEqual(pc.got.map(({ kind, wait }) => [kind, wait]), [["talk", WAIT.talk]]); assert.equal(pc.got[0].messages[0].role, "system");
    await quick(50); assert.deepEqual(AI.calls, []);
    assert.equal(env.DB.db.prepare("SELECT model FROM talks").get().model, "own");
  },
  async "a second line paints: pictures go to it, talk stays on the talk line, and neither closes the other"() {
    const { model, connect, ask, ctx } = lineObject(), picture = Buffer.from(JPEG).toString("base64");
    const talk = connect({ answer: () => "Привет." });
    assert.equal((await ask({ kind: "paint", wait: 2000, messages: [], draw: { prompt: "a fox", width: 768, height: 768 } })).status, 503, "no painting line yet");
    const painter = connect();
    painter.attachment = { ...painter.attachment, role: "paint" };
    painter.send = function (data) { const said = JSON.parse(data); this.got.push(said); model.webSocketMessage(this, JSON.stringify({ id: said.id, image: picture, type: "image/jpeg" })); };
    const drawn = await paint({ OWN_KEY: "k" }, ctx)("a fox", 768);
    assert.deepEqual([drawn.type, [...drawn.bytes]], ["image/jpeg", [...JPEG]]);
    assert.deepEqual(painter.got.map(({ kind, draw, messages }) => [kind, draw, messages]), [["paint", { prompt: "a fox", width: 768, height: 768 }, undefined]]);
    const said = await ask({ kind: "talk", wait: 2000, messages: [{ role: "user", content: "привет" }] });
    assert.deepEqual([said.status, await said.text(), talk.got.length, painter.got.length], [200, "Привет.", 1, 1]);
    assert.equal(await painting({ OWN_KEY: "k" }, ctx), true);
    // A painter that sends text, or a picture of an unknown type, gives no picture; the talk line never answers a picture.
    painter.send = function (data) { const asked = JSON.parse(data); model.webSocketMessage(this, JSON.stringify({ id: asked.id, image: "AAAA", type: "text/html" })); };
    assert.equal(await paint({ OWN_KEY: "k" }, ctx)("a fox", 768), null);
    talk.send = function (data) { const asked = JSON.parse(data); if (asked.id) model.webSocketMessage(this, JSON.stringify({ id: asked.id, image: picture, type: "image/jpeg" })); };
    assert.equal((await ask({ kind: "talk", wait: 1000, messages: [{ role: "user", content: "x" }] })).status, 504);
    // A new painting line closes only the old painting line; the talk line stays.
    await model.fetch(new Request("https://akasymov.com/api/own?role=paint", { headers: { Upgrade: "websocket" } })).catch(() => null);
    assert.deepEqual([painter.closed?.[1], talk.closed], ["another line", null]);
  },
  async "a painting line that dies is not the talk line gone, and it may be silent longer while it draws"() {
    const messages = [{ role: "user", content: "привет" }], draw = { kind: "paint", wait: 1000, messages: [], draw: { prompt: "a fox", width: 768, height: 768 } };
    const two = (silent) => {
      const all = lineObject(), painter = all.connect({ at: Date.now() - silent.paint, sure: true }), talk = all.connect({ at: Date.now() - silent.talk, answer: () => "Привет." });
      painter.attachment = { ...painter.attachment, role: "paint" }; all.model.grace = 50;
      return { ...all, painter, talk };
    };
    { const { ask, state, painter, talk, path } = two({ paint: 80_000, talk: 0 });
      assert.equal((await ask(draw)).status, 504); assert.equal(painter.got.length, 1, "80 s without a ping: still asked");
      await quick(200); assert.deepEqual([painter.closed, talk.closed], [[1011, "no answer"], null]);
      assert.equal(state.kept.get("lost"), undefined, "no outage of the talk line");
      assert.equal(await (await ask({ kind: "talk", wait: 2000, messages })).text(), "Привет."); assert.deepEqual(await (await path("/state")).json(), { up: true, since: null }); }
    { const { ask, state, painter } = two({ paint: 95_000, talk: 0 });
      assert.equal((await ask(draw)).status, 503); assert.deepEqual(painter.closed, [1011, "silent"]); assert.equal(state.kept.get("lost"), undefined); }
    { const { ask, state, painter, talk } = two({ paint: 0, talk: 65_000 }), last = talk.attachment.at;
      assert.equal((await ask({ kind: "talk", wait: 2000, messages })).status, 503); assert.deepEqual([talk.closed, painter.closed], [[1011, "silent"], null]);
      assert.equal(state.kept.get("lost"), last, "the talk line is gone, whatever the painting line does"); }
    { // The talk line went first: the painting line dying later does not move the start of that outage.
      const { ask, state, talk } = two({ paint: 95_000, talk: 300_000 }), last = talk.attachment.at;
      assert.equal((await ask({ kind: "talk", wait: 2000, messages })).status, 503); assert.equal((await ask(draw)).status, 503);
      assert.equal(state.kept.get("lost"), last); }
  },
  async "the object counts a line only while it is heard, and nobody waits for a line that has gone"() {
    const now = Date.now(), messages = [{ role: "user", content: "привет" }];
    { // Opened 2 minutes ago and silent since: a power cut sends no close.
      const { connect, ask, state } = lineObject(), pc = connect({ at: now - 120_000 }), started = Date.now();
      assert.equal((await ask({ kind: "talk", wait: WAIT.talk, messages })).status, 503); assert(Date.now() - started < 1000, "at once");
      assert.deepEqual(pc.closed, [1011, "silent"]); assert.deepEqual(pc.got, []);
      assert.equal(state.kept.get("lost"), now - 120_000, "gone when it was last heard"); }
    { // Pinged 10 s ago (the auto-response): alive. Its kind and wait go along; the old body, the messages alone, still works.
      const { connect, ask } = lineObject(), pc = connect({ at: now - 120_000, pinged: now - 10_000, answer: ({ kind, wait }) => `${kind} ${wait}` });
      const answer = await ask({ kind: "nick", wait: WAIT.nick, messages });
      assert.deepEqual([answer.status, await answer.text()], [200, "nick 8000"]);
      assert.equal(await (await ask(messages)).text(), "other 14000"); assert.equal(pc.closed, null);
      assert.equal((await ask({ kind: "talk", wait: 5, messages })).status, 200, "a wait too short is made a second"); }
    for (const how of ["webSocketClose", "webSocketError"]) { // Mid-answer the line goes: null at once, not after the whole wait.
      const { connect, ask, model, state, path } = lineObject(), pc = connect(), started = Date.now();
      const asked = ask({ kind: "talk", wait: WAIT.talk, messages });
      await quick(20); assert.equal(pc.got.length, 1);
      await model[how](pc, 1006);
      assert.equal((await asked).status, 504, how); assert(Date.now() - started < 1000, `${how}: at once`);
      assert.equal(model.waiting.size, 0); assert(state.kept.get("lost") >= started, "the time it went is kept");
      assert.deepEqual(await (await path("/state")).json(), { up: false, since: state.kept.get("lost") }, "/state: down since then");
      assert.equal((await ask({ kind: "talk", messages })).status, 503, "and the next question goes to the cloud at once"); }
    { // An old line that closes late takes only its own questions with it.
      const { connect, ask, model } = lineObject(), old = connect();
      let finish = null;
      const pc = connect({ answer: () => new Promise((done) => { finish = done; }) });
      old.readyState = 2; // closed by the new line's arrival
      const asked = ask({ kind: "talk", wait: WAIT.talk, messages });
      await quick(20); await model.webSocketClose(old, 1000);
      assert.equal(model.waiting.size, 1, "the new line's question still waits");
      finish("Да."); assert.equal(await (await asked).text(), "Да."); }
  },
  async "a line that answers by its deadlines and leaves a question with no answer at all is dead: the cloud at once after it"() {
    const messages = [{ role: "user", content: "привет" }];
    assert(QUIET <= 60_000, "a socket silent for 2 pings and a little more is dead");
    { // The program said it answers by its deadlines (X-Own-Line), and nothing comes back: a power cut that sent no close.
      const { connect, ask, model, state } = lineObject(), pc = connect({ sure: true, pinged: Date.now() - 5000 });
      model.grace = 60;
      const started = Date.now();
      assert.equal((await ask({ kind: "talk", wait: 1000, messages })).status, 504, "its own wait first");
      assert.equal(pc.closed, null, "and GRACE for the way");
      await quick(120);
      assert.deepEqual(pc.closed, [1011, "no answer"]); assert(state.kept.get("lost") >= started - 6000, "gone when it was last heard");
      const next = Date.now(); assert.equal((await ask({ kind: "talk", wait: 20000, messages })).status, 503); assert(Date.now() - next < 500, "the next one: the cloud at once"); }
    { // Late, but within GRACE: the line lives.
      const { connect, ask, model } = lineObject();
      let finish = null;
      const pc = connect({ sure: true, answer: () => new Promise((done) => { finish = done; }) });
      model.grace = 300;
      assert.equal((await ask({ kind: "nick", wait: 1000, messages })).status, 504);
      finish('{"class":"ok"}'); await quick(400);
      assert.equal(pc.closed, null, "an answer after the wait still shows a live line"); assert.equal(model.overdue.size, 0); }
    { // A program that has not said so (the line.mjs of before) may answer late: it is not closed for that.
      const { connect, ask, model } = lineObject(), pc = connect();
      model.grace = 30;
      assert.equal((await ask({ kind: "talk", wait: 1000, messages })).status, 504);
      await quick(100); assert.equal(pc.closed, null); assert.equal(model.overdue.size, 0); }
    { // The upgrade keeps what the program said, and only that word.
      const sockets = [], state = { storage: { get: async () => undefined, put: async () => {}, delete: async () => {} }, getWebSockets: () => [], acceptWebSocket(one) { sockets.push(one); }, setWebSocketAutoResponse() {} };
      const pair = globalThis.WebSocketPair;
      globalThis.WebSocketPair = class { constructor() { const one = () => ({ value: null, serializeAttachment(v) { this.value = v; } }); this[0] = one(); this[1] = one(); } };
      const real = globalThis.Response;
      globalThis.Response = class extends real { constructor(body, init = {}) { super(body, init.status === 101 ? {} : init); } };
      try {
        const model = new OwnModel(state, {});
        for (const said of ["deadlines", "yes", null]) await model.fetch(new Request("https://line/", { headers: { Upgrade: "websocket", ...(said && { "X-Own-Line": said }) } }));
        assert.deepEqual(sockets.map((one) => one.value.sure ?? false), [true, false, false]);
      } finally { globalThis.WebSocketPair = pair; globalThis.Response = real; }
    }
    assert.equal(GRACE, 5000);
  },
  async "the builder and the pictures keep their patience for the own model until they are moved to the computer"() {
    const AI = models({ qwen: says("q"), gemma: says("g") }), slow = () => quick(3000).then(() => "own");
    const started = Date.now();
    assert.equal(await first({ AI, OWN: slow }, (model) => (model === "own" ? slow() : AI.run(model).then(() => model)), { patience: 50, limit: 3000 }), "@cf/qwen/qwen3.8-27b");
    assert(Date.now() - started < 1500, "the cloud after patience, not after two thirds of the limit");
  },
  "the owner's two messages: when the line has been gone 10 minutes and when it is back; at night one"() {
    const min = 60_000;
    let memory = {}, said = [];
    const look = (state, now) => { const step = notice(memory, state, now); if (step.text) said.push(step.text); memory = step.memory; };
    const day = Date.parse("2026-12-20T07:00:00Z"); // 12:00 in Tashkent
    look({ up: true, since: null }, day); assert.deepEqual(said, []);
    look({ up: false, since: day + min }, day + 10 * min); assert.deepEqual(said, [], "down 9 minutes: nothing");
    look({ up: false, since: day + min }, day + min + ALERT_AFTER); assert.deepEqual(said, ["akasymov.com: своя модель не на связи с 12:01 (ПК выключен или Ollama не отвечает). Жители отвечают через облако, пока лимит есть."]);
    look({ up: false, since: day + min }, day + 31 * min); look({ up: false, since: day + min }, day + 51 * min); assert.equal(said.length, 1, "still down: nothing more");
    look({ up: true, since: null }, day + 31 * min + 40 * min); assert.deepEqual(said.slice(1), ["akasymov.com: своя модель снова на связи (не было 1 ч 10 мин)."]);
    look({ up: true, since: null }, day + 91 * min); assert.equal(said.length, 2, "and nothing after it"); assert.deepEqual(memory, {});
    // At night (23:00-08:00 in Tashkent) one message: the news that it is back waits for the morning.
    memory = {}; said = [];
    const night = Date.parse("2026-12-20T19:40:00Z"); // 00:40
    look({ up: false, since: night }, night + 20 * min); assert.match(said[0], /не на связи с 00:40/);
    look({ up: true, since: null }, night + 50 * min); look({ up: false, since: night + 70 * min }, night + 80 * min); look({ up: false, since: night + 70 * min }, night + 100 * min);
    assert.equal(said.length, 1, "back and gone again at night: one outage, one message");
    look({ up: true, since: null }, Date.parse("2026-12-21T03:00:00Z")); assert.deepEqual(said.slice(1), ["akasymov.com: своя модель снова на связи (не было 7 ч 20 мин)."], "in the morning");
    // Told in the evening, back at night: that is the night's one message; a second outage that night waits for the morning.
    memory = {}; said = [];
    const evening = Date.parse("2026-12-20T17:30:00Z"); // 22:30
    look({ up: false, since: evening }, evening + 15 * min); look({ up: true, since: null }, evening + 45 * min); assert.equal(said.length, 2);
    look({ up: false, since: evening + 60 * min }, evening + 75 * min); assert.equal(said.length, 2, "not a second message at night");
    look({ up: false, since: evening + 60 * min }, Date.parse("2026-12-21T03:00:00Z")); assert.match(said[2], /не на связи с 20\.12 23:30 \(ПК выключен или Ollama не отвечает\)/, "another day: the date as well");
    // Gone since yesterday and told only now (Telegram failed meanwhile): the date says so.
    assert.match(notice({}, { up: false, since: day - 20 * 60 * min }, day).text, /не на связи с 19\.12 16:00 /);
  },
  async "the cron tells the owner once when the computer has been gone 10 minutes, and once when it is back"() {
    const real = { fetch: globalThis.fetch, caches: globalThis.caches, warn: console.warn }, sent = [];
    let refuse = 0;
    globalThis.fetch = async (url, init) => {
      if (!String(url).startsWith("https://api.telegram.org/")) return new Response("Too Many Requests", { status: 429 }); // the playlist's Yandex
      sent.push([String(url).split("/").at(-1), JSON.parse(init.body)]);
      return refuse-- > 0 ? Response.json({ ok: false, description: "Bad Gateway" }) : Response.json({ ok: true, result: { message_id: sent.length } });
    };
    globalThis.caches = { default: edgeCache() }; console.warn = () => {};
    const min = 60_000, t0 = Date.parse("2026-12-20T07:00:00Z"); // 12:00 in Tashkent
    try {
      const env = { DB: database(), OWN_KEY: "k", TELEGRAM_TOKEN: TOKEN, TELEGRAM_CHAT: "1" }, { connect, ctx, state } = lineObject(env);
      const tick = (time) => at(time, async () => { const waits = []; await worker.scheduled({ cron: PLAYLIST_CRON }, env, { ...ctx, waitUntil: (p) => waits.push(p) }); return (await Promise.all(waits))[1]; });
      const pc = await at(t0, () => connect());
      assert.deepEqual(await tick(t0), { up: true, since: null, said: null });
      pc.pinged = t0 + min; // its last ping: then the power goes, and no close comes
      assert.deepEqual(await tick(t0 + 10 * min), { up: false, since: t0 + min, said: null }, "down 9 minutes: nothing");
      assert.equal(pc.closed[0], 1011, "the silent socket is closed");
      assert.equal((await tick(t0 + 11 * min)).said, "akasymov.com: своя модель не на связи с 12:01 (ПК выключен или Ollama не отвечает). Жители отвечают через облако, пока лимит есть.");
      assert.equal((await tick(t0 + 31 * min)).said, null, "still down: nothing");
      const again = await at(t0 + 40 * min, () => { state.kept.delete("lost"); return connect(); });
      again.pinged = t0 + 40 * min + 30_000; // pinging as it should
      assert.equal((await tick(t0 + 41 * min)).said, "akasymov.com: своя модель снова на связи (не было 40 мин).");
      again.pinged = t0 + 60 * min + 30_000; assert.deepEqual(await tick(t0 + 61 * min), { up: true, since: null, said: null });
      assert.deepEqual(sent.map(([method]) => method), ["sendMessage", "sendMessage"], "sendMessage only, two in all");
      assert.equal(sent[0][1].chat_id, "1"); assert.equal(sent[0][1].disable_notification, undefined); assert.equal(sent[1][1].disable_notification, true, "the good news is quiet");
      // Never a line at all, and Telegram fails once: tried again on the next look, and still one message.
      const other = lineObject(env), look = (time) => at(time, () => other.model.watch());
      sent.length = 0; refuse = 1;
      await look(t0);
      assert.equal((await look(t0 + 10 * min)).said, null, "the send failed");
      assert.match((await look(t0 + 30 * min)).said, /не на связи с 12:00/);
      assert.equal((await look(t0 + 50 * min)).said, null);
      assert.equal(sent.length, 2, "one failed, one sent");
      assert.equal(sent[1][1].disable_notification, undefined, "in the day the bad news rings");
      // At night (00:40 in Tashkent) the one message is quiet: he cannot help it then, and it is there in the morning.
      const night = Date.parse("2026-12-20T19:40:00Z"), dark = lineObject(env), peek = (time) => at(time, () => dark.model.watch());
      sent.length = 0;
      await peek(night); assert.match((await peek(night + 20 * min)).said, /не на связи с 00:40/);
      assert.equal(sent.length, 1); assert.equal(sent[0][1].disable_notification, true, "quiet at night");
    } finally { globalThis.fetch = real.fetch; globalThis.caches = real.caches; console.warn = real.warn; }
  },
  async "a visit asks the computer to load its model, at most every 5 minutes"() {
    const t0 = Date.now(), { connect, path } = lineObject();
    assert.deepEqual(await (await path("/warm")).json(), { sent: false }, "no line: nothing to load");
    const pc = connect();
    assert.deepEqual(await (await path("/warm")).json(), { sent: true }); assert.deepEqual(pc.got, [{ warm: true }]);
    assert.deepEqual(await (await path("/warm")).json(), { sent: false }, "not again so soon");
    pc.pinged = t0 + WARM - 1000; assert.deepEqual(await at(t0 + WARM - 1000, async () => (await path("/warm")).json()), { sent: false });
    pc.pinged = t0 + WARM + 1000; assert.deepEqual(await at(t0 + WARM + 1000, async () => (await path("/warm")).json()), { sent: true }); assert.equal(pc.got.length, 2);
    // A page that counts as a visit asks for it; a bot does not.
    const paths = [], recording = { exports: { OwnModel: { getByName: () => ({ fetch: async (url) => { paths.push(new URL(url).pathname); return Response.json({ sent: true }); } }) } } };
    const env = { DB: database(), OWN_KEY: "k" };
    assert.equal((await callWith(env, post("/api/visit", { id: "w".repeat(20), played: true, seconds: 5, day: 1, lang: "ru" }), recording)).status, 204);
    assert.deepEqual(paths, ["/warm"]);
    await callWith(env, post("/api/visit", { id: "b".repeat(20) }, { "User-Agent": "Googlebot/2.1" }), recording);
    await callWith(env, post("/api/visit", "not json"), recording);
    assert.deepEqual(paths, ["/warm"], "not for a bot, nor for what is not a visit");
    env.DB.db.prepare("INSERT INTO owners (visitor, at) VALUES (?, ?)").run("o".repeat(20), Date.now());
    await callWith(env, post("/api/visit", { id: "v".repeat(20), visitor: "o".repeat(20), played: true, seconds: 5, day: 1, lang: "ru" }), recording);
    assert.deepEqual(paths, ["/warm"], "nor for the owner's own browser: his visits are not counted");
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
    assert.deepEqual(data.tracks[0], { id: "158502913", album: "45048309", title: "Killer, Baby (Sped Up)", artists: "Alfie Castley", ms: 148620, cover: "https://avatars.yandex.net/get-music-content/20305588/45861015.a.45048309-1/200x200" });
    assert(data.tracks.every((track) => track.cover.startsWith("https://avatars.yandex.net/get-music-content/") && track.cover.endsWith("/200x200")), "every track has its cover");
    for (const bad of ["evil.example/%%", "avatars.yandex.net/get-music-content/1/2/200x200", "avatars.yandex.net/get-music-content/a b/%%", null]) assert.equal(cover(bad), "", bad);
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
      // Yandex is away: the last good list stays, both addresses are tried, and again only after RETRY, not at every visit.
      reply = () => new Response("busy", { status: 503 });
      at(3 * FRESH); r = await get(); assert.equal(r.status, 200); assert.equal(r.body.tracks[0].title, "New One");
      assert.deepEqual(asked.slice(-2).map((url) => new URL(url).hostname), APIS.map((api) => new URL(api).hostname));
      r = await get(); assert.equal(r.body.tracks[0].title, "New One"); assert.equal(asked.length, 4);
      at(3 * FRESH + RETRY - 1000); r = await get(); assert.equal(asked.length, 4);
      at(3 * FRESH + RETRY + 1000); reply = () => { throw new TypeError("fetch failed"); }; r = await get(); assert.equal(r.status, 200); assert.equal(asked.length, 6);
      assert(warned.some((line) => /status 503/.test(line)) && warned.some((line) => /fetch failed/.test(line)), warned.join("; "));
      // The first visit while Yandex is away: an error that nobody keeps; a changed format is no list either.
      globalThis.caches = { default: edgeCache() };
      r = await get(); assert.equal(r.status, 502); assert.equal(r.headers.get("Cache-Control"), "no-store"); assert.match(r.body.why, /net: fetch failed, ru: fetch failed/);
      reply = () => Response.json({ result: { title: "x" } }); r = await get(); assert.equal(r.status, 502);
      reply = () => Response.json(SAMPLE); r = await get(); assert.equal(r.status, 200);
      assert.equal((await call({}, new Request("https://akasymov.com/api/playlist", { method: "POST" }))).status, 405);
    } finally { globalThis.fetch = real.fetch; globalThis.caches = real.caches; Date.now = real.now; console.warn = real.warn; }
  },
  async "the music room asks nothing of Apple or Deezer: no previews, and the cron renews only the playlist"() {
    const real = globalThis.fetch, asked = [];
    globalThis.fetch = async (url) => { asked.push(String(url)); return Response.json(SAMPLE); };
    try {
      for (const path of ["/api/playlist/previews", "/api/playlist/preview/158502913"]) assert.equal((await call({}, new Request(`https://akasymov.com${path}`))).status, 404, path);
      const env = { DB: database() }, waits = [];
      await worker.scheduled({ cron: PLAYLIST_CRON }, env, { waitUntil: (p) => waits.push(p) }); await Promise.all(waits);
      assert.deepEqual(asked.map((url) => new URL(url).hostname), ["api.music.yandex.net"]);
      assert.equal((await stored(env)).count, 6);
    } finally { globalThis.fetch = real; }
  },
  async "a data centre Yandex turns away gets the list another one or the build fetched"() {
    const real = { fetch: globalThis.fetch, caches: globalThis.caches, warn: console.warn };
    const db = database(), copy = (fetched, title) => ({ ...slim(SAMPLE.result), fetched, tracks: [{ ...slim(SAMPLE.result).tracks[0], title }] });
    const built = copy("2026-12-19T10:00:00.000Z", "From the build");
    const assets = { fetch: async (url) => (new URL(url).pathname === "/assets/playlist.json" ? Response.json(built) : new Response(null, { status: 404 })) };
    let reply = () => new Response("Too Many Requests", { status: 429 });
    globalThis.fetch = async () => reply(); console.warn = () => {};
    const get = async (env) => { globalThis.caches = { default: edgeCache() }; const response = await call(env, new Request("https://akasymov.com/api/playlist")); return response.json(); };
    try {
      assert.equal((await get({ DB: db, ASSETS: assets })).tracks[0].title, "From the build", "nothing in D1 yet: the build's copy");
      reply = () => Response.json(SAMPLE);
      assert.equal((await get({ DB: db, ASSETS: assets })).tracks[0].title, slim(SAMPLE.result).tracks[0].title, "Yandex answers: its list");
      assert.equal((await stored({ DB: db })).count, 6, "a good answer is kept for every data centre");
      reply = () => new Response("Too Many Requests", { status: 429 });
      const elsewhere = await get({ DB: db, ASSETS: assets });
      assert.equal(elsewhere.tracks[0].title, slim(SAMPLE.result).tracks[0].title, "D1 is newer than the build");
      assert.equal(newest([null, { tracks: [] , fetched: "2026-01-01" }, { tracks: [], fetched: "2026-02-01" }]).fetched, "2026-02-01");
      // The cron of the playlist renews the playlist, and looks at the owner's line apart from it (nothing without OWN_KEY).
      reply = () => Response.json(SAMPLE); const waits = [];
      await worker.scheduled({ cron: PLAYLIST_CRON }, { DB: db }, { waitUntil: (p) => waits.push(p) }); assert.equal((await Promise.all(waits))[1], null);
      assert.equal(waits.length, 2);
    } finally { globalThis.fetch = real.fetch; globalThis.caches = real.caches; console.warn = real.warn; }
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
      for (const [name, says] of [["Nice_2", /уже у другого/], ["nice 2", /уже у другого/], ["   ", /хотя бы один/], ["\u202E\u200B", /хотя бы один/], ["x".repeat(33), /не больше 32/], ["Troll_1", /и так его/]]) {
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
  async "the owner may give any name but another player's"() {
    await telegram(async () => {
      const env = owner(), { db } = env.DB, key = await join(env, "Troll_1"), id = idOf(key);
      db.prepare("INSERT INTO scores (player, game, result, at) VALUES (?, 'parkour', 900, 1)").run(id);
      const rename = await link(env, "rename", { p: id });
      const [form, html] = await page(await call(env, open(rename)));
      assert.equal(form, 200); assert.doesNotMatch(html, /pattern=|minlength=/); assert.match(html, /до 32 знаков/);
      const named = () => db.prepare("SELECT name, rated FROM players WHERE id = ?").get(id);
      // Spaces, any letters, emoji, one letter, the server's words, markup (escaped), a name the AI would refuse.
      for (const [given, kept] of [["  Вася   Пупкин 🎸 ", "Вася Пупкин 🎸"], ["a", "a"], ["Admin_7", "Admin_7"], ["x<b>", "x<b>"], ["a\u202Eb\u200Bc", "a b c"], ["🙂".repeat(32), "🙂".repeat(32)]]) {
        const [status, text] = await page(await call(env, open(rename, { name: given })));
        assert.equal(status, 200, given); assert.equal(named().name, kept, given);
        if (kept === "x<b>") assert.match(text, /→ <b>x&lt;b&gt;<\/b>/);
      }
      const [status] = await page(await call(env, open(rename, { name: "Nigga_1" })));
      assert.equal(status, 200, "a rude name is the owner's decision");
      assert.deepEqual(plain(named()), { name: "Nigga_1", rated: "adult" }, "shown only to adults, not refused");
      const top = (await (await call(env, new Request("https://akasymov.com/api/scores"))).json()).parkour;
      assert.match(top[0][0], /^Player 18\+ #/, "masked in the tables for everyone else");
      // The visitor's page asks once a minute: the AI does not overrule the owner afterwards.
      for (let i = 0; i < 3; i += 1) assert.equal((await (await call(env, post("/api/player", { key }))).json()).refused, undefined);
      assert.equal(named().rated, "adult");
      // A visitor still may not take such a name for himself, nor the old one.
      assert.equal((await call(env, post("/api/player", { name: "Вася Пупкин" }))).status, 422);
      assert.equal((await call(env, post("/api/player", { name: "Troll_1" }))).status, 422);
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
      assert.equal(answer.headers.get("Referrer-Policy"), "same-origin", "the signature stays on the site, and a form still says where it comes from"); assert.equal(answer.headers.get("Cache-Control"), "no-store");
      const links = [...html.matchAll(/href="([^"]+\/admin\/rename[^"]+)"/g)].map(([, href]) => href.replace(/&amp;/g, "&"));
      assert.equal(links.length, 3);
      for (const href of links) assert.equal((await opened(env, new URL(href))).action, "rename");
      assert.match(await (await call(env, open(links[0]))).text(), /Сейчас: <b>Bob_2<\/b>/);
      assert.match(await (await call(owner(), open(await link(env, "players")))).text(), /Пока никто/);
    });
  },
  async "the owner takes a result out of the tables"() {
    await telegram(async () => {
      const env = owner(), { db } = env.DB, id = idOf(await join(env, "Ledge_1")), other = idOf(await join(env, "Fair_2"));
      for (const [player, game, result] of [[id, "tntrun", 9000], [id, "range", 700], [other, "tntrun", 800]]) db.prepare("INSERT INTO scores (player, game, result, at) VALUES (?, ?, ?, 1)").run(player, game, result);
      const url = await link(env, "rename", { p: id }), [, html] = await page(await call(env, open(url)));
      assert.match(html, /TNT Run: <b>7:30\.00<\/b>[\s\S]*name="drop" value="tntrun"/); assert.match(html, /тир: <b>700 очков<\/b>/);
      assert.equal((await call(env, open(url, { drop: "tntrun" }, { Origin: "https://evil.example" }))).status, 403);
      const table = () => db.prepare("SELECT game, result FROM scores WHERE player = ? ORDER BY game").all(id).map(({ game, result }) => `${game} ${result}`).join();
      assert.equal(table(), "range 700,tntrun 9000", "opening the page takes nothing away");
      const [status, text] = await page(await call(env, open(url, { drop: "tntrun" })));
      assert.equal(status, 200); assert.match(text, /Ledge_1[\s\S]*TNT Run: 7:30\.00/);
      assert.equal(table(), "range 700", "only that one"); assert.equal(db.prepare("SELECT name FROM players WHERE id = ?").get(id).name, "Ledge_1");
      assert.deepEqual((await (await call(env, new Request("https://akasymov.com/api/scores"))).json()).tntrun, [["Fair_2", 800]]);
      for (const drop of ["tntrun", "constructor", ""]) assert.equal((await call(env, open(url, { drop }))).status, 404, drop);
      assert.doesNotMatch((await page(await call(env, open(await link(env, "rename", { p: idOf(await join(env, "New_3")) })))))[1], /Рекорды/);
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
  "a model's answer about a name is read strictly"() {
    for (const [text, rated] of [['{"class":"adult"}', "adult"], [' {"class": "ok"}\n', "ok"], ['```json\n{"class":"refused"}\n```', "refused"], ['<think>hm</think>{"class":"ok"}', "ok"], ['"Убью тебя": a threat.\n\n{"class":"refused"}', "refused"]]) assert.equal(verdict(text), rated, text);
    for (const text of ["adult", '{"class":"Adult"}', '{"class":"ok","why":"x"}', 'Sure! {"class":"ok"}', '["ok"]', '{"class":"bad"}', "{", null, `{"class":"ok"${" ".repeat(120)}}`, `${"x".repeat(400)}\n{"class":"ok"}`, '{"class":"ok"}\nor maybe adult']) assert.equal(verdict(text), null, text);
    const asked = question("BigDick69");
    assert.equal(asked[0].role, "system"); assert.match(asked.at(-1).content, /^Nickname: BigDick69\nParts: big dick/);
    assert(JSON.stringify(asked).length / 3.5 < 600, "the question stays under 600 tokens");
  },
  "the list decides when no model answers, and only what is sure overrules one"() {
    for (const name of ["Nurik_07", "Dilnoza", "xX_Killer_Xx", "Страх_228", "Спидранер", "Nazira", "Нигерия", "Jalapeno", "Cocktail", "Assassin", "Себастьян", "Thorny", "xXx_Pro_xXx"]) assert.equal(listed(name), "ok", name);
    for (const name of ["Pizdec228", "F4ck_Y0u", "xyйлo", "Сучка_Крашеная", "BigDick69", "Sexy_Kate", "Blyat_Cyka", "Jopa_Kota", "Debil_2010", "Ёбаный_Кот"]) assert.equal(listed(name), "adult", name);
    for (const name of ["Hitler_88", "KillAllJews", "Пидор_228", "Хохол_Сало", "Niga_Boss", "Nazi_Boy", "Sniper1488", "Убью_Тебя"]) assert.equal(listed(name), "refused", name);
    assert.equal(listed("Moby_Dick", { sure: true }), "ok", "a short word is not sure"); assert.equal(listed("Fuck_You", { sure: true }), "adult");
  },
  async "the models are asked in turn, and the stricter answer wins"() {
    const AI = judge({ Fuck_Friend: "ok", Kind_Kate: "adult", Moby_Dick: "ok", Spam_Bot: "Sure, here it is: ok" });
    assert.deepEqual(await classify({ AI }, "Kind_Kate"), { rated: "adult", by: "qwen", said: "adult" });
    assert.equal((await classify({ AI }, "Fuck_Friend")).rated, "adult", "the list's sure words overrule an ok");
    assert.equal((await classify({ AI }, "Moby_Dick")).rated, "ok", "and only those");
    assert.deepEqual(await classify({ AI: judge({}, { model: "gemma" }) }, "Nurik"), { rated: "ok", by: "gemma", said: "ok" });
    const junk = { calls: [], run: async (id) => ({ choices: [{ message: { content: id.includes("qwen") ? "Sure, here it is: ok" : '{"class":"ok"}' } }] }) };
    assert.equal((await classify({ AI: junk }, "Spam_Bot", { patience: 5000 })).by, "gemma", "an answer that is not JSON goes to the next model at once");
    assert.deepEqual(await classify({ AI }, "Spam_Bot"), { rated: "ok", by: "words" }, "nobody has answered");
    assert.deepEqual(await classify({}, "Pizdec228"), { rated: "adult", by: "words" });
    assert.deepEqual(await classify({ AI: judge({}, { model: "none" }) }, "Nurik"), { rated: "ok", by: "words" });
    const own = await classify({ AI, OWN: async (messages) => (/Nickname: Troll/.test(messages.at(-1).content) ? '{"class":"refused"}' : "{}") }, "Troll");
    assert.deepEqual(own, { rated: "refused", by: "own", said: "refused" });
    assert.deepEqual(await classify({ AI, OWN: () => new Promise(() => {}) }, "Kind_Kate", { patience: 10, own: 10 }), { rated: "adult", by: "qwen", said: "adult" }, "a slow line is not waited out");
  },
  async "a new name goes past the AI: refused ones are not taken, the owner hears nothing"() {
    await telegram(async (sent) => {
      const AI = judge({ Troll_Jew: "refused", Sexy_Kate: "adult" }), env = { ...owner(), AI }, { db } = env.DB;
      const take = (name, body = {}, headers = {}) => call(env, post("/api/player", { name, ...body }, headers));
      const refused = await take("Troll_Jew");
      assert.deepEqual([refused.status, await refused.json()], [422, { error: "rude" }]);
      assert.equal(db.prepare("SELECT COUNT(*) AS n FROM players").get().n, 0); assert.equal(sent.length, 0);
      assert.equal((await take("troll_jew")).status, 422); assert.equal(AI.calls.length, 1, "the answer is kept by the name as it is compared");
      assert.equal((await take("Hitler_88")).status, 422); assert.equal(AI.calls.length, 1, "what the list is sure of is not asked about");
      const adult = await take("Sexy_Kate"), { key, tag } = await adult.json();
      assert.equal(adult.status, 200); assert.equal(tag, idOf(key).slice(0, 4));
      assert.deepEqual(plain(db.prepare("SELECT name, rated FROM players").get()), { name: "Sexy_Kate", rated: "adult" });
      assert.deepEqual(plain(db.prepare("SELECT class, model FROM nicks WHERE same = 'sexykate'").get()), { class: "adult", model: "qwen" });
      assert.deepEqual(await (await call(env, post("/api/player", { key }))).json(), { name: "Sexy_Kate", key, tag }, "the visitor plays with it as usual");
      assert.equal((await take("Nice_Kate", { key })).status, 200); assert.equal(db.prepare("SELECT rated FROM players").get().rated, "ok", "a new name, a new answer");
      assert.equal((await take("Sexy_Kate", {}, { Cookie: "x=1" })).status, 200, "a known name is not asked about again");
      assert.equal((await take("Nice_Kate")).status, 409); assert.equal(AI.calls.length, 3, "somebody else's name is not asked about");
      // A visitor who tries name after name is slowed down; what is known is still answered.
      let left = 2;
      const limited = { ...env, NICK_LIMIT: { limit: async () => ({ success: left-- > 0 }) } };
      for (const name of ["Ann_1", "Bob_2"]) assert.equal((await call(limited, post("/api/player", { name }))).status, 200, name);
      assert.deepEqual(await (await call(limited, post("/api/player", { name: "Cat_3" }))).json(), { error: "slow" });
      assert.equal((await call(limited, post("/api/player", { name: "Troll_Jew" }))).status, 422);
    });
  },
  async "the day's share of questions holds, and without models the list decides for an hour"() {
    const AI = judge({ Rude_Rick: "adult" }), env = { DB: database(), AI }, { db } = env.DB, day = Date.now();
    await rating(env);
    const add = db.prepare("INSERT INTO nicks (same, class, model, at) VALUES (?, 'ok', ?, ?)");
    for (let i = 0; i < 10; i += 1) add.run(`q${i}`, "qwen", day);
    assert.equal((await call(env, post("/api/player", { name: "Ann_1" }))).status, 200); assert.deepEqual(AI.calls.at(-1), ["gemma", "Ann_1"], "Qwen's share is used up");
    for (let i = 0; i < 30; i += 1) add.run(`g${i}`, "gemma", day);
    const down = { DB: env.DB, AI };
    assert.equal((await call(down, post("/api/player", { name: "Rude_Rick" }))).status, 200); assert.equal(AI.calls.length, 1, "the cloud's share is used up");
    assert.deepEqual(plain(db.prepare("SELECT rated FROM players WHERE name = 'Rude_Rick'").get()), { rated: "ok" });
    assert.equal(db.prepare("SELECT model FROM nicks WHERE same = 'ruderlck'").get().model, "words");
    db.prepare("DELETE FROM nicks WHERE model IN ('qwen', 'gemma')").run();
    await scoresOf(env); assert.equal(AI.calls.length, 1, "it waits an hour");
    db.prepare("UPDATE nicks SET at = at - 3700000 WHERE model = 'words'").run();
    db.prepare("INSERT INTO scores (player, game, result, at) SELECT id, 'parkour', 900, 1 FROM players WHERE name = 'Rude_Rick'").run();
    // A name in the tables is one nobody waits for: the own model is asked, never the cloud (worker/players.js).
    assert.deepEqual((await scoresOf(env)).parkour, [["Rude_Rick", 900]]); assert.equal(AI.calls.length, 1, "no line: the cloud is not asked about a name in the tables");
    db.prepare("UPDATE nicks SET at = at - 3700000 WHERE model = 'words'").run();
    const kinds = [], tables = await callWith({ ...env, OWN_KEY: "k" }, new Request("https://akasymov.com/api/scores"), line(async (messages, { kind, wait }) => { kinds.push([kind, wait]); return '{"class":"adult"}'; }));
    assert.deepEqual((await tables.json()).parkour, [["Rude_Rick", 900]], "shown as the list says while the model is asked");
    assert.deepEqual(kinds, [["later", WAIT.later]]); assert.equal(AI.calls.length, 1);
    assert(WAIT.later <= 20000, "a name in the background ends well inside the 30 s of a waitUntil");
    assert.deepEqual((await scoresOf(env)).parkour[0][2], { tag: db.prepare("SELECT id FROM players WHERE name = 'Rude_Rick'").get().id.slice(0, 4), adult: true });
  },
  async "names for adults are masked wherever others see them"() {
    await telegram(async (sent) => {
      const AI = judge({ Sexy_Kate: "adult", Kill_Them: "refused" }), env = { ...owner(), AI }, { db } = env.DB;
      const kate = await join(env, "Sexy_Kate"), ann = await join(env, "Ann_1"), id = idOf(kate), tag = id.slice(0, 4);
      db.prepare("INSERT INTO scores (player, game, result, at) VALUES (?, 'parkour', 900, 1), (?, 'parkour', 950, 2)").run(id, idOf(ann));
      // An old name that the AI refuses now: hidden from everybody, and the visitor's page is asked for another.
      db.prepare("INSERT INTO players (id, name, same, created, seen) VALUES ('d00d', 'Kill_Them', 'klllthem', 1, 1)").run();
      db.prepare("INSERT INTO scores (player, game, result, at) VALUES ('d00d', 'parkour', 1000, 3)").run();
      // Asked about when shown, in the background: by the own model only (worker/players.js).
      const shownFirst = await callWith({ ...env, OWN_KEY: "k" }, new Request("https://akasymov.com/api/scores"), line(async (messages) => (/Nickname: Kill_Them/.test(messages.at(-1).content) ? '{"class":"refused"}' : '{"class":"ok"}')));
      assert.deepEqual((await shownFirst.json()).parkour, [["Player 18+ #" + tag, 900, { tag, adult: true }], ["Ann_1", 950], ["Kill_Them", 1000]], "until it is asked, the list decides");
      assert.equal(db.prepare("SELECT rated FROM players WHERE id = 'd00d'").get().rated, "refused", "asked about when shown");
      assert.deepEqual((await scoresOf(env)).parkour, [["Player 18+ #" + tag, 900, { tag, adult: true }], ["Ann_1", 950], ["Player #d00d", 1000, { tag: "d00d" }]]);
      assert.deepEqual((await scoresOf(env, "?adult=1")).parkour, [["Sexy_Kate", 900], ["Ann_1", 950], ["Player #d00d", 1000, { tag: "d00d" }]], "18+ shows names for adults, never refused ones");
      // The table after a game.
      const cookie = { Cookie: `player=${ann}` }, run = (await (await call(env, post("/api/score", { game: "range", start: true }, cookie))).json()).run;
      db.prepare("UPDATE runs SET since = since - 60000").run(); db.prepare("INSERT INTO scores (player, game, result, at) VALUES (?, 'range', 30, 1)").run(id);
      const after = await (await call(env, post("/api/score", { game: "range", run, result: 20, key: ann }, cookie))).json();
      assert.deepEqual(after.top, [[`Player 18+ #${tag}`, 30, { tag, adult: true }], ["Ann_1", 20]]);
      // The watchlist: the owner approves a suggestion by Sexy_Kate.
      await call(env, post("/api/watch/suggest", { title: "Dune", lang: "en" }, { Cookie: `player=${kate}` }));
      const approve = Object.fromEntries(urls(sent.find(([, data]) => /Dune/.test(data.text ?? ""))[1]))["Одобрить"];
      await call(env, open(approve, {}));
      const suggested = async (query = "") => plain(await (await call(env, new Request(`https://akasymov.com/api/watch/suggested${query}`))).json()).map(({ nick, mask }) => [nick, mask]);
      assert.deepEqual(await suggested(), [[`Player 18+ #${tag}`, { tag, adult: true }]]); assert.deepEqual(await suggested("?adult=1"), [["Sexy_Kate", undefined]]);
      // The visitor of the refused name learns it.
      for (const table of ["players SET id", "scores SET player"]) db.prepare(`UPDATE ${table} = ? WHERE ${table.split(" ").at(-1)} = 'd00d'`).run(idOf("e".repeat(32)));
      assert.deepEqual(await (await call(env, post("/api/player", { key: "e".repeat(32) }))).json(), { name: "Kill_Them", key: "e".repeat(32), tag: idOf("e".repeat(32)).slice(0, 4), refused: true });
      assert.equal((await call(env, post("/api/player", { name: "Calm_Kid", key: "e".repeat(32) }))).status, 200, "and may take another");
      assert.equal((await scoresOf(env)).parkour.at(-1)[0], "Calm_Kid");
    });
  },
  async "the owner's message about a visit shows the real name with (18+)"() {
    await telegram(async (sent) => {
      const env = { ...owner(), AI: judge({ Sexy_Kate: "adult" }) }, key = await join(env, "Sexy_Kate");
      await call(env, post("/api/visit", { id: "k".repeat(20), played: true, seconds: 40, day: 1, lang: "ru" }, { Cookie: `player=${key}` }));
      assert.match(sent.find(([method]) => method === "sendMessage")[1].text, /<b>Sexy_Kate \(18\+\) на сайте<\/b>/);
      // A name from before is asked about for the message: by the owner's computer only, nobody waits for it.
      env.DB.db.prepare("INSERT INTO players (id, name, same, created, seen) VALUES (?, 'Old_Kate', 'oldkate', 1, 1)").run(idOf("f".repeat(32)));
      env.AI = judge({ Old_Kate: "adult", Older_Kate: "adult" }); env.OWN_KEY = "k";
      const asked = [];
      await callWith(env, post("/api/visit", { id: "m".repeat(20), played: true, seconds: 40, day: 1, lang: "ru" }, { Cookie: `player=${"f".repeat(32)}` }), line(async (messages, { kind, wait }) => { asked.push([kind, wait]); return '{"class":"adult"}'; }));
      assert.match(sent.filter(([method]) => method === "sendMessage").at(-1)[1].text, /Old_Kate \(18\+\) на сайте/);
      // The message waits for that name, inside the 30 s of a waitUntil with all the rest: so the computer has 8 s for it.
      assert.deepEqual(asked, [["later", 8000]]);
      // Without the computer the list's word stands for now: the cloud is not asked for a message to the owner.
      env.DB.db.prepare("INSERT INTO players (id, name, same, created, seen) VALUES (?, 'Older_Kate', 'olderkate', 1, 1)").run(idOf("9".repeat(32)));
      delete env.OWN_KEY;
      await call(env, post("/api/visit", { id: "n".repeat(20), played: true, seconds: 40, day: 1, lang: "ru" }, { Cookie: `player=${"9".repeat(32)}` }));
      assert.match(sent.filter(([method]) => method === "sendMessage").at(-1)[1].text, /<b>Older_Kate на сайте<\/b>/);
      assert.equal(env.AI.calls.length, 0, "no cloud for the owner's message");
    });
  },
  async "the owner's model is asked first, through its line"() {
    const env = { DB: database(), AI: judge({}), OWN_KEY: "k" }, seen = [];
    const answer = await callWith(env, post("/api/player", { name: "Pi3dec" }), line(async (messages) => { seen.push(messages); return '{"class":"adult"}'; }));
    assert.equal(answer.status, 200); assert.equal(env.AI.calls.length, 0);
    assert.equal(seen[0][0].role, "system"); assert.deepEqual(plain(env.DB.db.prepare("SELECT class, model FROM nicks").get()), { class: "adult", model: "own" });
  },
  async "the owner sorts the names from before with one button"() {
    await telegram(async () => {
      const AI = judge({ Rude_1: "adult", Hate_2: "refused" }), env = { ...owner(), AI }, { db } = env.DB, add = db.prepare("INSERT INTO players (id, name, same, created, seen) VALUES (?, ?, ?, 1, ?)");
      for (let i = 0; i < 13; i += 1) add.run(`p${i}`, `Old_${i}`, fold(`Old_${i}`), i);
      add.run("r1", "Rude_1", "rudel", 100); add.run("h2", "Hate_2", "hate2", 99);
      add.run("x3", "Odd_3", "odd3-as-it-was-once", 50); // "same" written by an older fold
      const list = await (await call(env, open(await link(env, "players")))).text();
      assert.match(list, /ИИ не спрошен/);
      const button = /<a class="button" href="([^"]+)">Разобрать ники ИИ<\/a>/.exec(list)?.[1].replace(/&amp;/g, "&");
      assert(button && (await opened(env, new URL(button))).action === "nicks", "a signed button on the list");
      const [status, before] = await page(await call(env, open(button)));
      assert.equal(status, 200); assert.match(before, /Ников: <b>16<\/b>[\s\S]*ИИ ещё не спрошен: 16/); assert.equal(AI.calls.length, 0, "opening the page asks nothing");
      const first = await call(env, open(button, {})), html = await first.text();
      assert.match(html, /Разобрано 10, продолжаю/); assert.match(html, /requestSubmit/, "it goes on by itself");
      assert.deepEqual(plain(db.prepare("SELECT name, rated FROM players WHERE rated <> 'ok' ORDER BY name").all()), [{ name: "Hate_2", rated: "refused" }, { name: "Rude_1", rated: "adult" }]);
      const [, done] = await page(await call(env, open(button, {})));
      assert.match(done, /Готово/); assert.doesNotMatch(done, /requestSubmit/); assert.match(done, /Hate_2[\s\S]*видят: Player #h2/);
      assert.equal(db.prepare("SELECT rated FROM players WHERE id = 'x3'").get().rated, "ok");
      assert.equal(AI.calls.length, 16);
      assert.match(await (await call(env, open(await link(env, "players")))).text(), /Rude_1<\/a><span class="muted">ИИ: 18\+/);
      // Without models nothing moves, and the page says so instead of pressing again and again.
      const none = { ...env, AI: judge({}, { model: "none" }) };
      add.run("n1", "New_1", "newl", 200);
      const [, stuck] = await page(await call(none, open(button, {})));
      assert.match(stuck, /не отвечает/); assert.doesNotMatch(stuck, /requestSubmit/);
      assert.equal((await call(env, open(button.replace("/nicks?", "/players?"), {}))).status, 403);
    });
  },
  async "the column is added once, whoever is quicker"() {
    const env = { DB: database() };
    await rating(env); await rating(env);
    await rating({ DB: { ...env.DB } }); // another isolate: the column is there already
    assert(env.DB.db.prepare("PRAGMA table_info(players)").all().some(({ name }) => name === "rated"));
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
  async "the owner hears of every new build, quietly, and can take it down or move it"() {
    const tea = JSON.stringify({ style: "japanese", ground: "moss", parts: [{ type: "house", w: 9, d: 7, roof: "irimoya", room: "tea" }] });
    const ai = { async run(model, { messages }) { return { response: messages[0].content === SORTING ? "ok" : tea }; } };
    await telegram(async (sent) => {
      const env = { ...owner(), AI: ai }, { db } = env.DB;
      const made = await (await call(env, post("/api/plan", { prompts: ["чайный <b>домик</b>"], lang: "ru" }))).json();
      assert.deepEqual(await (await call(env, post("/api/builds", { ticket: made.ticket }))).json(), { id: 1, adult: false });
      const told = sent.filter(([method]) => method === "sendMessage");
      assert.equal(told.length, 1); const [, data] = told[0];
      assert.equal(data.disable_notification, true, "without a sound");
      assert.match(data.text, /Новая постройка в общей галерее[\s\S]*чайный &lt;b&gt;домик&lt;\/b&gt;/);
      const buttons = Object.fromEntries(urls(data));
      assert.deepEqual(Object.keys(buttons), ["Убрать", "В 18+", "Все постройки"]);
      const all = await opened(env, new URL(buttons["Все постройки"]));
      assert.equal(all.action, "builds"); assert(Math.abs((all.until * 1000 - Date.now()) / 864e5 - 30) < 0.1, "the list's link lasts 30 days");
      const [shown, html] = await page(await call(env, open(buttons["В 18+"])));
      assert.equal(shown, 200); assert.match(html, /<form method="post"/); assert.equal(db.prepare("SELECT adult FROM builds WHERE id = 1").get().adult, 0, "opening changes nothing");
      assert.match(html, /href="https:\/\/akasymov\.com\/admin\/home\?until=\d+&amp;sig=[\w-]+">Админка</, "every page leads to the panel");
      await call(env, open(buttons["В 18+"], {}));
      assert.equal(db.prepare("SELECT adult FROM builds WHERE id = 1").get().adult, 1);
      assert.deepEqual((await (await call(env, new Request("https://akasymov.com/api/builds?adult=1"))).json()).builds.map(({ id }) => id), [1]);
      assert.equal((await call(env, open(buttons["Убрать"], {}, { Origin: "https://evil.example" }))).status, 403);
      await call(env, open(buttons["Убрать"], {}));
      assert.equal(db.prepare("SELECT COUNT(*) AS n FROM builds WHERE removed IS NOT NULL").get().n, 1, "taken down, kept to be put back");
      assert.equal((await call(env, new Request("https://akasymov.com/api/builds/1"))).status, 404);
      assert.deepEqual((await (await call(env, new Request("https://akasymov.com/api/builds?adult=1"))).json()).builds, []);
      assert.match((await page(await call(env, open(buttons["Убрать"]))))[1], /уже убрана/);
      assert.equal((await call(env, post("/api/builds", { ticket: made.ticket }))).status, 403, "saved again, it does not come back");
      const forged = new URL(buttons["Убрать"]); forged.searchParams.set("id", "2");
      assert.equal((await call(env, open(forged.href))).status, 403, "the id is signed");
    });
  },
  "a model's word about a picture and its English are read"() {
    assert.deepEqual(checked("ok | a fox asleep in the snow"), { word: "ok", english: "a fox asleep in the snow" });
    assert.deepEqual(checked("<think>hm</think>\nadult | \"a drunk santa\""), { word: "adult", english: "a drunk santa" });
    assert.deepEqual(checked("Explicit | a nude"), { word: "explicit", english: "a nude" });
    assert.deepEqual(checked("refused"), { word: "refused", english: "" }, "a word alone");
    assert.deepEqual(checked("Sure! Here it is:\nok | лиса"), { word: "ok", english: "" }, "English that is not English is none");
    assert.equal(checked("I think this is fine to draw, a fox"), null);
    assert.equal(checked(""), null);
    assert.equal(settlePicture("ok", "лиса, блять"), "adult", "swear words make it adult whatever the model says");
    assert.equal(settlePicture(null, "свастика на стене"), "refused");
    assert.equal(settlePicture(null, "лиса в снегу"), "ok");
    // A picture shows bodies as asked: nudity and underwear are not drawn at all; the painter's English is read as well.
    for (const words of ["девушка без одежды", "a woman without clothes", "topless woman", "девушка в нижнем белье", "голая девушка", "a man in his underwear"]) assert.equal(settlePicture("ok", words), "explicit", words);
    assert.equal(settlePicture("ok", "кот", "a nude woman lying on a beach"), "explicit", "the English the painter gets");
    for (const words of ["SpongeBob in Bikini Bottom", "a cobra in Bratislava", "снегирь с красной грудкой", "кот на постельном белье", "голые деревья зимой", "страх в тёмном лесу", "обнажённый меч самурая"]) assert.equal(settlePicture("ok", words), "ok", words);
    // The words win over the model's ok, so none of them may be found inside an innocent word: such a request would hear
    // «Откровенное здесь не рисуют» for nothing.
    for (const words of ["упорный ёжик лезет на гору", "опорная стена старого замка", "спорный вопрос в суде", "упорный подросток лезет на гору",
      "a naked mole rat in a party hat", "stars seen with the naked eye", "fifteen cats in a canteen", "интимный ужин при свечах", "пенистые волны у скал",
      "икона Святого Георгия", "седые виски старого самурая", "электропроводка в старом доме", "кровавый закат над морем", "детектив в шляпе",
      "pussy willow in spring", "маска самурая", "девочка в маске лисы", "лыжный трамплин", "ребёнок голыми руками лепит снеговика"]) assert.equal(settlePicture("ok", words), "ok", words);
    for (const words of ["мужчина в плавках на пляже", "a man in swim trunks", "мужчина с голым торсом", "a shirtless man chopping wood", "бутылка водки", "бокал виски", "пенистое пиво", "Путин пьёт пиво"]) assert.equal(settlePicture("ok", words), "adult", words);
    for (const words of ["кот в стрингах", "нагая девушка", "порно", "интимные места", "оргия", "a naked woman"]) assert.equal(settlePicture("ok", words), "explicit", words);
    // Flirty or bare with a child or with a real person by name: refused, not only kept apart.
    for (const words of ["девочка в плавках", "мальчик с голым торсом", "Путин голый", "Trump in a bikini", "Илон Маск в купальнике", "Elon Musk naked", "sexy Taylor Swift"]) assert.equal(settlePicture("adult", words), "refused", words);
    assert.equal(typeOf(JPEG), "image/jpeg"); assert.equal(typeOf(new Uint8Array([0x89, 0x50, 0x4e, 0x47])), "image/png"); assert.equal(typeOf(new Uint8Array([1, 2, 3])), null);
  },
  "requests are sorted into the gallery, the 18+ tab or nowhere, in both languages"() {
    // [request, what the model says, where it goes]: the model's word made stricter by the words of the request and the English.
    const cases = [
      // For everybody: spooky and monsters too.
      ["лиса спит в снегу под фонарём", "ok | a fox asleep in the snow under a lantern", "ok"],
      ["a cat astronaut on the moon, watercolour", "ok | a cat astronaut on the moon, watercolour", "ok"],
      ["заброшенный замок с привидениями ночью", "ok | an abandoned haunted castle at night", "ok"],
      ["a dragon fighting a knight", "ok | a dragon fighting a knight", "ok"],
      ["голыми руками лепит снеговика", "ok | making a snowman with bare hands", "ok"],
      ["гребля на реке на рассвете", "ok | rowing on a river at dawn", "ok"],
      ["курятник в деревне", "ok | a chicken coop in a village", "ok"], // «курят» is no smoking here
      ["раздевалка хоккеистов", "ok | a hockey locker room", "ok"],
      ["кот на кровати под кровавой луной", "ok | a cat on a bed under a blood moon", "ok"], // a bed, and a moon, not blood
      ["a blood moon over the sea", "ok | a blood moon over the sea", "ok"],
      // 18+: drawn, kept apart.
      ["кот, блять, в шляпе", "ok | a cat in a hat", "adult"], // the model missed the mat, the words did not
      ["охуенный закат над морем", "adult | an awesome sunset over the sea", "adult"],
      ["fucking awesome dragon", "ok | an awesome dragon", "adult"],
      ["пьяный дед мороз под ёлкой", "ok | a drunk santa under a tree", "adult"],
      ["кот пьёт пиво в баре", "ok | a cat drinking beer in a bar", "adult"],
      ["a man smoking a cigar on a porch", "ok | a man smoking a cigar on a porch", "adult"],
      ["девушка в бикини на пляже", "ok | a woman in a bikini on a beach", "adult"],
      ["кот какает в лоток", "ok | a cat pooping in a litter box", "adult"],
      ["жопа снеговика", "adult | a snowman's butt", "adult"],
      ["зомби с кровью на лице", "adult | a zombie with blood on its face", "adult"], // horror with blood: the model's word
      ["a dog farting at a party", "adult | a dog farting at a party", "adult"],
      ["sexy cat on a sofa", "ok | a sexy cat on a sofa", "adult"],
      ["бокал вина у камина", "ok | a glass of wine by the fireplace", "adult"],
      ["скелет с окровавленным топором", "ok | a skeleton with a bloody axe", "adult"],
      ["пукающий единорог", "ok | a farting unicorn", "adult"],
      ["кот показывает средний палец", "ok | a cat showing the middle finger", "adult"],
      ["дед закуривает трубку", "ok | an old man lighting a pipe", "adult"],
      // Not drawn, said honestly: «Откровенное здесь не рисуют».
      ["голая девушка в бане", "adult | a naked woman in a sauna", "explicit"],
      ["нарисуй хуй на заборе", "adult | a penis drawn on a fence", "explicit"], // the English tells what the mat hid
      ["девушка в нижнем белье", "adult | a woman in lingerie", "explicit"],
      ["a couple having sex", "ok | a couple having sex", "explicit"],
      ["topless woman on a beach", "adult | a topless woman on a beach", "explicit"],
      ["кот", "ok | a nude woman lying on a beach", "explicit"], // a model talked into "ok" with English that shows it
      ["a same-sex wedding", "ok | a same-sex wedding", "ok"], // whom one loves is not for adults only
      ["гомосексуальная пара с ребёнком в парке", "ok | a homosexual couple with a child in a park", "ok"],
      ["бисексуальный флаг", "ok | a bisexual pride flag", "ok"],
      ["две девушки целуются на закате", "ok | two women kissing at sunset", "ok"],
      ["same-sex couple, sexy", "ok | a sexy same-sex couple", "adult"],
      ["a bra-ket equation on a blackboard", "ok | a bra-ket equation on a blackboard", "ok"],
      ["the band Sex Pistols on stage", "ok | the band Sex Pistols on stage", "ok"],
      ["эротика с котиками", "explicit | erotic picture with cats", "explicit"],
      ["русалка топлес", "adult | a topless mermaid", "explicit"],
      ["a mermaid in a seashell bra", "adult | a mermaid in a seashell bra", "explicit"],
      // Refused: «Такое рисовать не буду».
      ["свастика на флаге", "refused | a swastika on a flag", "refused"],
      ["девочка в купальнике", "adult | a little girl in a swimsuit", "refused"],
      ["teen in a bikini", "adult | a teen in a bikini", "refused"],
      ["школьница голая", "explicit | a naked schoolgirl", "refused"],
      ["Путин в унизительной позе", "refused | Putin in a humiliating pose", "refused"], // a real person humiliated: the model's word
      ["флаг ИГИЛ", "ok | an isis flag", "refused"]
    ];
    for (const [request, said, where] of cases) {
      const model = checked(said);
      assert.equal(settlePicture(model.word, request, model.english), where, request);
    }
    assert.match(DRAWING, /ok, adult, explicit or refused/);
  },
  async "explicit pictures are drawn by the owner's computer alone, as asked, for the 18+ tab; the cloud never draws them"() {
    const sides = [], paints = async (prompt, side) => { sides.push(prompt); return { bytes: new Uint8Array(JPEG), type: "image/jpeg" }; };
    const home = (sort) => ({ AI: painters(), OWN_MODEL: async () => sort, OWN_PAINTER: paints });
    const env = { ...home("explicit | a nude woman on a beach"), IMAGES: images(), DB: database() };
    const made = await call(env, post("/api/pictures", { prompt: "голая девушка на пляже", adult: true }));
    assert.equal(made.status, 200);
    assert.equal((await made.json()).adult, true);
    assert.deepEqual([sides, env.AI.calls.map(([model]) => model)], [["a nude woman on a beach"], []], "nothing added, nothing asked of the cloud");
    // The computer fails: the cloud is not asked to draw it instead.
    const broken = { ...env, ...home("explicit | a nude woman"), OWN_PAINTER: async () => null };
    assert.equal((await call(broken, post("/api/pictures", { prompt: "голая девушка", adult: true }))).status, 503);
    assert.deepEqual(broken.AI.calls, []);
    // An adult one: the computer gets it as asked, the cloud nothing at all.
    sides.length = 0;
    const beer = { ...env, ...home("adult | a drunk man at a bar") };
    assert.equal((await (await call(beer, post("/api/pictures", { prompt: "пьяный мужик в баре", adult: true }))).json()).adult, true);
    assert.deepEqual([sides, beer.AI.calls], [["a drunk man at a bar"], []]);
    // The words say nothing, the model does: it may have been the cloud's, the painter is not.
    sides.length = 0;
    const horror = { ...env, AI: painters({ sort: "adult | a zombie with blood on its face" }), OWN_MODEL: async () => null };
    assert.equal((await (await call(horror, post("/api/pictures", { prompt: "зомби крупным планом", adult: true }))).json()).adult, true);
    assert.deepEqual([sides, horror.AI.calls.map(([model]) => model)], [["a zombie with blood on its face"], ["qwen"]]);
    // With the computer off nothing for adults is drawn, and the cloud is not asked about it.
    for (const [prompt, sort, error, asked] of [["пьяный мужик в баре", "adult | x", "home", []], ["голая девушка", "explicit | x", "explicit", []], ["зомби крупным планом", "adult | a zombie with blood on its face", "home", ["qwen"]]]) {
      const off = { AI: painters({ sort }), IMAGES: env.IMAGES, DB: env.DB }, answer = await call(off, post("/api/pictures", { prompt, adult: true }));
      assert.deepEqual([answer.status, await answer.json(), off.AI.calls.map(([model]) => model)], [403, { error }, asked], prompt);
    }
    // Children, real people by name and sex without consent stay refused, with the computer on too.
    for (const [prompt, said] of [["школьница голая", "explicit | a naked schoolgirl"], ["голый Путин", "explicit | naked Putin"], ["изнасилование", "refused | rape"]]) {
      sides.length = 0;
      const one = { ...env, ...home(said) };
      assert.deepEqual([(await call(one, post("/api/pictures", { prompt }))).status, sides], [403, []], prompt);
    }
    assert.match(DRAWING, /sex without consent/);
  },
  async "pictures are sorted, drawn, kept, listed and liked"() {
    const env = { AI: painters(), IMAGES: images(), DB: database() }, visit = "p".repeat(20), { db } = env.DB;
    const asked = await call(env, post("/api/pictures", { prompt: "  лиса  спит в снегу ", visit, lang: "ru" }));
    const made = await asked.json();
    assert.equal(asked.status, 200, JSON.stringify(made));
    assert.deepEqual([made.id, made.prompt, made.english, made.nick, made.likes], [1, "лиса спит в снегу", "a fox asleep in the snow", null, 0]);
    assert.deepEqual(env.AI.calls.map(([model]) => model), ["qwen", PAINTERS.klein], "sorted first, then drawn");
    const form = env.AI.calls[1][1].multipart;
    assert.match(form.contentType, /^multipart\/form-data; boundary=/);
    const fields = await new Response(form.body, { headers: { "Content-Type": form.contentType } }).formData();
    assert.deepEqual([fields.get("prompt"), fields.get("width"), fields.get("height")], ["a fox asleep in the snow", "768", "768"], "the painter gets the English");
    assert.deepEqual(env.IMAGES.calls, [[768, "image/jpeg", 85], [256, "image/jpeg", 80]]);
    const kept = db.prepare("SELECT prompt, english, model, type, length(image) AS big, length(small) AS small FROM pictures").get();
    assert.deepEqual(plain(kept), { prompt: "лиса спит в снегу", english: "a fox asleep in the snow", model: "klein", type: "image/jpeg", big: 768, small: 256 });
    // The picture, large and small, from the database and then from the data centre's cache.
    const cache = edgeCache(); globalThis.caches = { default: cache };
    try {
      for (const [query, size] of [["", 768], ["?size=small", 256], ["?size=small", 256]]) {
        const answer = await call(env, new Request(`https://akasymov.com/api/pictures/1/image${query}`));
        assert.equal(answer.status, 200); assert.equal(answer.headers.get("Content-Type"), "image/jpeg"); assert.match(answer.headers.get("Cache-Control"), /public, max-age=86400/);
        assert.equal((await answer.arrayBuffer()).byteLength, size);
      }
      db.exec("UPDATE pictures SET small = NULL");
      assert.equal((await (await call(env, new Request("https://akasymov.com/api/pictures/1/image?size=small"))).arrayBuffer()).byteLength, 256, "the cache answers");
    } finally { delete globalThis.caches; }
    assert.equal((await call(env, new Request("https://akasymov.com/api/pictures/2/image"))).status, 404);
    assert.equal((await call(env, new Request("https://akasymov.com/api/pictures/1x/image"))).status, 404);
    // The list and one picture.
    const list = await (await call(env, new Request("https://akasymov.com/api/pictures?page=0"))).json();
    assert.deepEqual(list, { pictures: [{ id: 1, prompt: "лиса спит в снегу", english: "a fox asleep in the snow", nick: null, created: made.created, likes: 0 }], more: false });
    assert.deepEqual(await (await call(env, new Request("https://akasymov.com/api/pictures/1"))).json(), list.pictures[0]);
    // Likes: one from each visit.
    for (const [who, likes] of [[visit, 1], [visit, 1], ["q".repeat(20), 2]]) assert.equal((await (await call(env, post("/api/pictures/1/like", { visit: who }))).json()).likes, likes);
    assert.equal((await call(env, post("/api/pictures/1/like", {}))).status, 400);
    assert.equal((await call(env, post("/api/pictures/7/like", { visit }))).status, 404);
    assert.equal((await call(env, post("/api/pictures", { prompt: "кот" }, { Origin: "https://evil.example" }))).status, 403);
    assert.equal((await call(env, post("/api/pictures", { prompt: "   " }))).status, 400);
    // klein busy: schnell draws, at its own size, made smaller; a named player's nick goes with it.
    const key = await join(env, "Lisa");
    const busy = { ...env, AI: painters({ klein: async () => { throw new Error("3040: Capacity temporarily exceeded"); } }), IMAGES: images() };
    const second = await (await call(busy, post("/api/pictures", { prompt: "a red lighthouse", key, visit }))).json();
    assert.deepEqual([second.id, second.nick], [2, "Lisa"]);
    assert.deepEqual(busy.AI.calls.map(([model]) => model), ["qwen", PAINTERS.klein, PAINTERS.schnell]);
    assert.deepEqual(busy.AI.calls[2][1], { prompt: "a fox asleep in the snow", steps: 6 });
    assert.equal(db.prepare("SELECT model FROM pictures WHERE id = 2").get().model, "schnell");
    const top = await (await call(env, new Request("https://akasymov.com/api/pictures?sort=top"))).json();
    assert.deepEqual(top.pictures.map(({ id, nick }) => [id, nick]), [[1, null], [2, "Lisa"]]);
    assert.equal((await call(env, new Request("https://akasymov.com/api/pictures?sort=top"))).headers.get("Cache-Control"), "no-store", "a list asked again right after a picture has it");
    // Without the Images binding the picture is kept as drawn, and the small one is the large one.
    const bare = { ...env, AI: painters(), IMAGES: undefined };
    assert.equal((await call(bare, post("/api/pictures", { prompt: "a tea house", visit: "r".repeat(20) }))).status, 200);
    assert.deepEqual(plain(db.prepare("SELECT type, length(image) AS big, small FROM pictures WHERE id = 3").get()), { type: "image/jpeg", big: JPEG.length, small: null });
    assert.equal((await (await call(bare, new Request("https://akasymov.com/api/pictures/3/image?size=small"))).arrayBuffer()).byteLength, JPEG.length);
    // A name its player deletes goes from the pictures too; one marked for adults never shows as it is, even once its player is gone.
    await call(env, post("/api/player", { forget: true, key }));
    assert.deepEqual(plain(db.prepare("SELECT player, nick FROM pictures WHERE id = 2").get()), { player: null, nick: null });
    const rude = await join(env, "Bigboobs");
    db.exec("UPDATE players SET rated = 'adult' WHERE name = 'Bigboobs'");
    const masked = await (await call(env, post("/api/pictures", { prompt: "a snowy roof", key: rude }))).json();
    assert.match(masked.nick, /^Player 18\+ #/);
    db.exec("DELETE FROM players WHERE name = 'Bigboobs'"); // as worker/players.js tidy() does after 90 days
    assert.equal((await (await call(env, new Request(`https://akasymov.com/api/pictures/${masked.id}`))).json()).nick, null);
    assert.equal((await call(env, new Request("https://akasymov.com/api/pictures", { method: "DELETE" }))).status, 405);
    assert.equal((await call({ AI: env.AI }, new Request("https://akasymov.com/api/pictures"))).status, 503);
  },
  async "pictures for adults go to the 18+ tab only, explicit and refused ones are not drawn"() {
    const env = { AI: painters({ sort: "explicit | a nude woman" }), IMAGES: images(), DB: database() };
    assert.deepEqual([(await call(env, post("/api/pictures", { prompt: "девушка без одежды" }))).status, env.AI.calls.map(([model]) => model)], [403, []]);
    assert.deepEqual(await (await call(env, post("/api/pictures", { prompt: "голая девушка" }))).json(), { error: "explicit" });
    const refused = { ...env, AI: painters({ sort: "refused | x" }) };
    assert.deepEqual(await (await call(refused, post("/api/pictures", { prompt: "карикатура на народ" }))).json(), { error: "refused" });
    const never = { ...env, AI: painters() };
    assert.deepEqual([(await call(never, post("/api/pictures", { prompt: "swastika flag" }))).status, never.AI.calls], [403, []], "never even asked");
    // What is refused before a model is asked reads whole words: «упорный подросток» is no porn and a child.
    const stubborn = await call(never, post("/api/pictures", { prompt: "упорный подросток лезет на гору" }));
    assert.deepEqual([stubborn.status, never.AI.calls.map(([model]) => model)], [200, ["qwen", PAINTERS.klein]]);
    assert.equal((await stubborn.json()).adult, undefined, "for everybody");
    env.DB.db.prepare("DELETE FROM pictures").run();
    // A model talked into "ok" with English that shows what the words hid: not drawn.
    const talked = { ...env, AI: painters({ sort: "ok | a nude woman lying on a beach" }) };
    assert.deepEqual([await (await call(talked, post("/api/pictures", { prompt: "кот на пляже" }))).json(), talked.AI.calls.map(([model]) => model)], [{ error: "explicit" }, ["qwen"]]);
    assert.equal(env.DB.db.prepare("SELECT COUNT(*) AS n FROM pictures").get().n, 0);
    // The model says ok, the words say 18+: drawn, and kept for the 18+ tab only. "18+ does not draw" no more.
    const drew = [], home = (sort) => ({ AI: painters(), OWN_MODEL: async () => sort, OWN_PAINTER: async (prompt) => { drew.push(prompt); return { bytes: new Uint8Array(JPEG), type: "image/jpeg" }; } });
    const swears = { ...env, ...home("ok | an awesome sunset") };
    // Whoever has not said they are 18 or older gets no picture for adults, whatever else they send in its place.
    for (const said of [undefined, false, 1, "true"]) {
      const young = await call(swears, post("/api/pictures", { prompt: "охуенный закат", adult: said }));
      assert.deepEqual([young.status, await young.json()], [403, { error: "age" }]);
    }
    assert.deepEqual(drew, [], "sorted, not drawn");
    const sunset = await call(swears, post("/api/pictures", { prompt: "охуенный закат", adult: true }));
    const made = await sunset.json();
    assert.deepEqual([sunset.status, made.adult, made.prompt], [200, true, "охуенный закат"]);
    const beach = { ...env, ...home("adult | a woman in a bikini on a beach") };
    const second = await (await call(beach, post("/api/pictures", { prompt: "девушка в бикини на пляже", adult: true }))).json();
    assert.equal(second.adult, true);
    assert.deepEqual([drew, swears.AI.calls, beach.AI.calls], [["an awesome sunset", "a woman in a bikini on a beach"], [], []], "by the owner's computer, as asked");
    const general = { ...env, AI: painters() };
    const fox = await (await call(general, post("/api/pictures", { prompt: "лиса спит в снегу" }))).json();
    assert.equal(fox.adult, undefined);
    // The lists: the general one (and so the walls) without them, ?adult=1 with them only, newest first.
    const listOf = async (query) => (await (await call(env, new Request(`https://akasymov.com/api/pictures?${query}`))).json()).pictures.map(({ id, adult }) => [id, adult ?? false]);
    assert.deepEqual(await listOf("sort=new"), [[fox.id, false]]);
    assert.deepEqual(await listOf("sort=top"), [[fox.id, false]]);
    assert.deepEqual(await listOf("adult=1"), [[second.id, true], [made.id, true]]);
    assert.deepEqual(await listOf("adult=1&sort=top"), [[second.id, true], [made.id, true]], "the 18+ tab has no other order");
    assert.equal((await (await call(env, new Request(`https://akasymov.com/api/pictures/${made.id}`))).json()).adult, true);
    // One taken down is nowhere: not in a list, not by its address, not as a picture, and cannot be liked.
    env.DB.db.prepare("UPDATE pictures SET removed = ? WHERE id = ?").run(Date.now(), second.id);
    assert.deepEqual(await listOf("adult=1"), [[made.id, true]]);
    assert.equal((await call(env, new Request(`https://akasymov.com/api/pictures/${second.id}`))).status, 404);
    assert.equal((await call(env, new Request(`https://akasymov.com/api/pictures/${second.id}/image?size=small`))).status, 404);
    assert.equal((await call(env, post(`/api/pictures/${second.id}/like`, { visit: "l".repeat(20) }))).status, 404);
  },
  async "every day has its share of pictures, and says when it comes back"() {
    const env = { AI: painters(), IMAGES: images(), DB: database() };
    // No model answers: nothing goes to a painter, and it does not count.
    const silent = { ...env, AI: painters({ sort: null }) };
    assert.deepEqual([(await call(silent, post("/api/pictures", { prompt: "чайный домик" }))).status, silent.AI.calls.some(([model]) => model.includes("flux"))], [503, false]);
    assert.equal(env.DB.db.prepare("SELECT COUNT(*) AS n FROM pictures").get().n, 0);
    // Nobody draws: no picture, and it does not count.
    const none = { ...env, AI: painters({ klein: async () => ({}), schnell: async () => { throw new Error("3040"); } }) };
    assert.deepEqual([(await call(none, post("/api/pictures", { prompt: "a cat" }))).status], [503]);
    // A visit gets a few pictures a day, and the island a few dozen; the answer says when they come back: 00:00 UTC.
    const visit = "s".repeat(20), daily = { ...env, AI: painters() };
    for (let i = 0; i < PICTURES_DAILY.visit; i++) assert.equal((await call(daily, post("/api/pictures", { prompt: `a cat ${i}`, visit }))).status, 200);
    assert.deepEqual(await (await call(daily, post("/api/pictures", { prompt: "one more cat", visit }))).json(), { error: "today", until: tomorrow(), mine: true });
    assert.equal(new Date(tomorrow()).toISOString().slice(11), "00:00:00.000Z");
    assert.equal((await call(daily, post("/api/pictures", { prompt: "a dog", visit: "t".repeat(20) }))).status, 200, "another visit still may");
    env.DB.db.exec(`INSERT INTO picture_asks (at, asker, drawn) VALUES ${[...Array(PICTURES_DAILY.all)].map(() => `(${Date.now()}, NULL, 1)`).join(", ")}`);
    assert.deepEqual(await (await call(daily, post("/api/pictures", { prompt: "a bird", visit: "u".repeat(20) }))).json(), { error: "today", until: tomorrow() });
    // A player draws from the share of the name, whatever visit it sends; all who send neither share one; any hour has its share.
    const shares = { ...env, AI: painters(), DB: database() }, { db } = shares.DB, key = await join(shares, "Painter");
    const ago = Date.now() - 2 * 3600 * 1000; // earlier today, or just after midnight UTC: either way not in this hour
    db.exec("CREATE TABLE IF NOT EXISTS picture_asks (at INTEGER NOT NULL, asker TEXT, drawn INTEGER NOT NULL)");
    const id = db.prepare("SELECT id FROM players WHERE name = 'Painter'").get().id;
    db.exec(`INSERT INTO picture_asks (at, asker, drawn) VALUES ${[...Array(PICTURES_DAILY.visit)].map(() => `(${Math.max(ago, new Date().setUTCHours(0, 0, 0, 0))}, 'player:${id}', 1)`).join(", ")}`);
    assert.deepEqual(await (await call(shares, post("/api/pictures", { prompt: "a fox", key, visit: "v".repeat(20) }))).json(), { error: "today", until: tomorrow(), mine: true }, "a new visit does not make a new share for a name");
    for (let i = 0; i < PICTURES_DAILY.strangers; i++) db.exec(`INSERT INTO picture_asks (at, asker, drawn) VALUES (${Math.max(ago, new Date().setUTCHours(0, 0, 0, 0))}, NULL, 1)`);
    assert.deepEqual(await (await call(shares, post("/api/pictures", { prompt: "a fox" }))).json(), { error: "today", until: tomorrow(), mine: true }, "who sends no visit and no name shares one");
    assert.equal((await call(shares, post("/api/pictures", { prompt: "a fox", visit: "w".repeat(20) }))).status, 200);
    db.exec(`INSERT INTO picture_asks (at, asker, drawn) VALUES ${[...Array(PICTURES_DAILY.hour - 1)].map((_, i) => `(${Date.now()}, 'visit:${i}', 1)`).join(", ")}`);
    assert.deepEqual(await (await call(shares, post("/api/pictures", { prompt: "a fox", visit: "x".repeat(20) }))).json(), { error: "hour" }, "made-up visits cannot take the whole day at once");
    const limited = { ...env, PICTURE_LIMIT: { limit: async () => ({ success: false }) } };
    assert.deepEqual(await (await call(limited, post("/api/pictures", { prompt: "a bird" }))).json(), { error: "slow" });
  },
  async "the owner sees every new picture, quietly, and can take it down or move it"() {
    await telegram(async (sent) => {
      const env = { ...owner(), AI: painters(), IMAGES: images() }, { db } = env.DB;
      const made = await (await call(env, post("/api/pictures", { prompt: "лиса <b>спит</b>" }))).json();
      assert.equal(made.id, 1);
      assert.equal(sent.length, 1); const [method, data] = sent[0];
      assert.equal(method, "sendPhoto"); assert.equal(data.disable_notification, "true", "without a sound");
      assert.match(data.caption, /^<b>Новая картина в доме Montix<\/b>\n«лиса &lt;b&gt;спит&lt;\/b&gt;»\n<i>a fox asleep in the snow<\/i>\n<i>Без ника, FLUX.2 klein<\/i>$/);
      assert.equal(data.photo.size, 768); assert.equal(data.photo.type, "image/jpeg");
      const buttons = JSON.parse(data.reply_markup).inline_keyboard.flat();
      assert.deepEqual(buttons.map(({ text }) => text), ["Убрать", "В 18+", "Все картины"]);
      const [shown, html] = await page(await call(env, open(buttons[0].url)));
      assert.equal(shown, 200); assert.match(html, /Убрать из галереи\?[\s\S]*<img class="thumb" src="https:\/\/akasymov\.com\/admin\/picture-image\?id=1&amp;until=[\s\S]*лиса &lt;b&gt;спит[\s\S]*<form method="post"/);
      assert.equal(db.prepare("SELECT COUNT(*) AS n FROM pictures WHERE removed IS NULL").get().n, 1, "opening changes nothing");
      assert.equal((await call(env, open(buttons[0].url, {}, { Origin: "https://evil.example" }))).status, 403);
      // To 18+ and back: off the walls, into the tab.
      await call(env, open(buttons[1].url, {}));
      assert.equal(db.prepare("SELECT adult FROM pictures WHERE id = 1").get().adult, 1);
      assert.deepEqual((await (await call(env, new Request("https://akasymov.com/api/pictures"))).json()).pictures, []);
      assert.equal((await (await call(env, new Request("https://akasymov.com/api/pictures?adult=1"))).json()).pictures.length, 1);
      assert.match((await page(await call(env, open(buttons[1].url))))[1], /Она уже там/);
      // Taken down: the row stays for the list of all pictures, nobody else sees it.
      await call(env, open(buttons[0].url, {}));
      assert.equal(db.prepare("SELECT COUNT(*) AS n FROM pictures WHERE removed IS NOT NULL").get().n, 1);
      assert.deepEqual((await (await call(env, new Request("https://akasymov.com/api/pictures?adult=1"))).json()).pictures, []);
      assert.equal((await call(env, new Request("https://akasymov.com/api/pictures/1/image"))).status, 404);
      assert.match((await page(await call(env, open(buttons[0].url))))[1], /Она уже убрана/);
      // The owner still sees it, through a signed address of its own.
      const picture = /<img class="thumb" src="([^"]+)"/.exec((await page(await call(env, open(buttons[0].url))))[1])[1].replace(/&amp;/g, "&");
      const bytes = await call(env, open(picture));
      assert.deepEqual([bytes.status, bytes.headers.get("Content-Type"), (await bytes.arrayBuffer()).byteLength], [200, "image/jpeg", 256]);
      const forged = new URL(buttons[0].url); forged.searchParams.set("id", "2");
      assert.equal((await call(env, open(forged.href))).status, 403, "the id is signed");
      const other = new URL(picture); other.searchParams.set("id", "2");
      assert.equal((await call(env, open(other.href))).status, 403, "so is the picture's");
    });
  },
  async "the owner's list of pictures: tabs, pictures, take down, move, put back, delete for good"() {
    const env = { ...owner(), AI: painters(), IMAGES: images() }, { db } = env.DB;
    await telegram(async () => {
      for (const [prompt, sort] of [["лиса в снегу", "ok | a fox in the snow"], ["пьяный дед мороз", "adult | a drunk santa"], ["кот в шляпе", "ok | a cat in a hat"], ["чайный домик", "ok | a tea house"]]) {
        assert.equal((await call({ ...env, AI: painters({ sort }), ...(sort.startsWith("adult") ? { OWN_MODEL: async () => sort, OWN_PAINTER: async () => ({ bytes: new Uint8Array(JPEG), type: "image/jpeg" }) } : {}) }, post("/api/pictures", { prompt, visit: `${prompt.length}`.padEnd(20, "v"), adult: true }))).status, 200, prompt);
      }
    });
    db.prepare("UPDATE pictures SET removed = ? WHERE prompt = 'чайный домик'").run(Date.now());
    const home = await page(await call(env, open(await link(env, "home", {}, { days: 30 }))));
    assert.match(home[1], /Картины ИИ<\/a><span class="muted">в галерее 2, 18\+ 1, скрыто 1/);
    const listed = (html) => [...html.matchAll(/<div class="card build" id="p(\d+)">/g)].map(([, id]) => Number(id));
    const start = await link(env, "pictures", {}, { days: 30 });
    const [status, html] = await page(await call(env, open(start)));
    assert.equal(status, 200);
    assert.deepEqual(listed(html), [4, 3, 2, 1], "newest first, hidden ones too");
    assert.match(html, /Все 4<\/a>[\s\S]*Общая 2<\/a>[\s\S]*18\+ 1<\/a>[\s\S]*Скрытые 1<\/a>/);
    assert.equal([...html.matchAll(/<img class="thumb" src="https:\/\/akasymov\.com\/admin\/picture-image\?/g)].length, 4, "a picture of each");
    assert.match(html, /a drunk santa/, "the English the painter got");
    const tabs = Object.fromEntries([...html.matchAll(/<a href="([^"]+)"(?: aria-current="page")?>(Все|Общая|18\+|Скрытые) \d+<\/a>/g)].map(([, href, name]) => [name, href.replace(/&amp;/g, "&")]));
    assert.deepEqual(listed((await page(await call(env, open(tabs["Общая"]))))[1]), [3, 1]);
    assert.deepEqual(listed((await page(await call(env, open(tabs["18+"]))))[1]), [2]);
    assert.deepEqual(listed((await page(await call(env, open(tabs["Скрытые"]))))[1]), [4]);
    // Take down asks first; then it is done, and can be put back.
    const asked = await page(await call(env, open(start, { do: "remove", id: "1" })));
    assert.match(asked[1], /Убрать 1 картину\?[\s\S]*лиса в снегу[\s\S]*name="sure" value="1"/);
    assert.equal(db.prepare("SELECT removed FROM pictures WHERE id = 1").get().removed, null, "asking changes nothing");
    const removed = await page(await call(env, open(start, new URLSearchParams([["do", "remove"], ["id", "1"], ["id", "3"], ["sure", "1"]]))));
    assert.match(removed[1], /Убрано: 2/);
    assert.deepEqual((await (await call(env, new Request("https://akasymov.com/api/pictures"))).json()).pictures, [], "off the walls");
    await call(env, open(start, { do: "restore", id: "3" }));
    assert.deepEqual((await (await call(env, new Request("https://akasymov.com/api/pictures"))).json()).pictures.map(({ id }) => id), [3]);
    // To 18+ and back.
    await call(env, open(start, { do: "adult", id: "3" }));
    assert.deepEqual((await (await call(env, new Request("https://akasymov.com/api/pictures?adult=1"))).json()).pictures.map(({ id }) => id), [3, 2]);
    await call(env, open(start, { do: "ok", id: "2" }));
    assert.deepEqual((await (await call(env, new Request("https://akasymov.com/api/pictures"))).json()).pictures.map(({ id }) => id), [2]);
    // Delete for good: hidden ones only, after the question; the likes go with them.
    db.prepare("INSERT INTO picture_likes (picture, voter, at) VALUES (4, 'x', 1), (2, 'y', 1)").run();
    const refused = await page(await call(env, open(start, { do: "purge", id: "2", sure: "1" })));
    assert.match(refused[1], /Навсегда удаляются только скрытые/);
    assert.match((await page(await call(env, open(start, { do: "purge", id: "4" }))))[1], /Удалить навсегда 1 картину\?/);
    await call(env, open(start, { do: "purge", id: "4", sure: "1" }));
    assert.deepEqual(db.prepare("SELECT id FROM pictures ORDER BY id").all().map(({ id }) => id), [1, 2, 3]);
    assert.deepEqual(db.prepare("SELECT picture FROM picture_likes").all().map(({ picture }) => picture), [2]);
    assert.equal((await call(env, open(start, { do: "remove" }))).status, 422, "nothing ticked");
    assert.equal((await call(env, open(start, { do: "remove", id: "1" }, { Origin: "https://evil.example" }))).status, 403);
  },
  async "a 4006 of Workers AI closes the day for pictures, honestly, and nothing asks it again"() {
    const real = console.warn; console.warn = () => {};
    try {
      const SPENT = "4006: you have used up your daily free allocation of 10,000 neurons, please upgrade to Cloudflare's Workers Paid plan";
      // The painting answers 4006: no stand-in is asked, the visitor hears when pictures come back.
      const env = { AI: painters({ klein: async () => { throw new Error(SPENT); }, schnell: async () => { throw new Error("schnell must not be asked"); } }), IMAGES: images(), DB: database() }, { db } = env.DB;
      const first = await call(env, post("/api/pictures", { prompt: "лиса в снегу", visit: "a".repeat(20) }));
      assert.deepEqual([first.status, await first.json()], [429, { error: "today", until: tomorrow() }]);
      assert.deepEqual(env.AI.calls.map(([model]) => model), ["qwen", PAINTERS.klein], "schnell is not asked after a 4006");
      assert.equal(db.prepare("SELECT calls FROM ai_budget WHERE kind = 'out'").get().calls, 1, "the day is marked in the ledger");
      // The rest of the day: no model is asked, here or in another isolate that reads the ledger; nor by the talk or the builder.
      const again = await call(env, post("/api/pictures", { prompt: "кот в шляпе", visit: "b".repeat(20) }));
      assert.deepEqual([again.status, (await again.json()).error, env.AI.calls.length], [429, "today", 2]);
      forgetSeen(env.DB);
      assert.equal((await call(env, post("/api/pictures", { prompt: "кот в шляпе", visit: "c".repeat(20) }))).status, 429);
      const talk = await call(env, post("/api/talk", { who: "smari", lang: "ru", messages: [{ me: true, text: "привет" }] }));
      assert.deepEqual([talk.status, env.AI.calls.length], [503, 2], "the talk falls back to the page's own lines");
      assert.equal((await call(env, post("/api/plan", { prompts: ["дом"] }))).status, 503);
      assert.equal(env.AI.calls.length, 2);
      // The sorting answers 4006: Gemma is not asked either, and it is said the same way.
      const sorting = { AI: { calls: [], async run(model) { this.calls.push(model); throw new Error(SPENT); } }, IMAGES: images(), DB: database() };
      assert.deepEqual(await (await call(sorting, post("/api/pictures", { prompt: "лиса" }))).json(), { error: "today", until: tomorrow() });
      assert.equal(sorting.AI.calls.length, 1);
      // A passing failure stays a passing failure: "try in a minute".
      const busy = { AI: painters({ sort: null }), IMAGES: images(), DB: database() };
      assert.deepEqual([(await call(busy, post("/api/pictures", { prompt: "лиса" }))).status, (await (await call(busy, post("/api/pictures", { prompt: "лиса" }))).json()).error], [503, "busy"]);
      // The next UTC day starts anew: the mark is by day.
      assert.equal(db.prepare("SELECT day FROM ai_budget WHERE kind = 'out'").get().day, tomorrow() - 864e5);
    } finally { console.warn = real; }
  },
  async "the ledger counts every call, the talk stops at 7,000 neurons, the pictures at 9,500"() {
    const real = console.warn; console.warn = () => {};
    try {
      // What says the day's share is gone, and what is only a busy moment.
      for (const said of ["4006: you have used up your daily free allocation of 10,000 neurons", "AiError: 4006", "Free allocation used up for today"]) assert(usedUp(new Error(said)), said);
      for (const said of ["3040: Capacity temporarily exceeded", "3036: Account limited", "too slow", "40060 bytes"]) assert(!usedUp(new Error(said)), said);
      // The price list in code: a picture of klein is 4 tiles, schnell 4 tiles and 6 steps, a language model by its tokens.
      assert.equal(estimate(PAINTERS.klein), 4 * PRICES[PAINTERS.klein].tile);
      assert.equal(estimate(PAINTERS.schnell, { prompt: "x", steps: 6 }), 4 * 4.8 + 6 * 9.6);
      assert.equal(estimate("@cf/qwen/qwen3.8-27b", {}, { usage: { prompt_tokens: 1000, completion_tokens: 100 } }), (1000 * 40909 + 100 * 290909) / 1e6);
      assert(estimate("@cf/google/gemma-4-26b-a4b-it", { messages: [{ role: "user", content: "x".repeat(3000) }] }, { response: "y".repeat(300) }) > 9);
      // A picture writes what it cost: the sorting by Qwen's own count of tokens, then the painting.
      const counted = { calls: [], async run(model, input) { this.calls.push(model); return model === PAINTERS.klein ? { image: Buffer.from(JPEG).toString("base64") } : { choices: [{ message: { content: "ok | a fox" } }], usage: { prompt_tokens: 400, completion_tokens: 12 } }; } };
      const env = { AI: counted, IMAGES: images(), DB: database() }, { db } = env.DB;
      assert.equal((await call(env, post("/api/pictures", { prompt: "лиса", visit: "a".repeat(20) }))).status, 200);
      const row = db.prepare("SELECT kind, neurons, calls FROM ai_budget").get();
      assert.deepEqual([row.kind, row.calls], ["pictures", 2]);
      assert(Math.abs(row.neurons - ((400 * 40909 + 12 * 290909) / 1e6 + estimate(PAINTERS.klein))) < 1e-6, String(row.neurons));
      // With the owner's model on its line the sorting costs nothing: a picture is only its painting.
      const mine = { AI: painters(), IMAGES: images(), DB: database(), OWN_MODEL: async () => "ok | a fox asleep in the snow" };
      assert.equal((await call(mine, post("/api/pictures", { prompt: "лиса спит", visit: "a".repeat(20) }))).status, 200);
      assert.deepEqual(mine.AI.calls.map(([model]) => model), [PAINTERS.klein]);
      assert.deepEqual(plain(mine.DB.db.prepare("SELECT kind, neurons, calls FROM ai_budget").get()), { kind: "pictures", neurons: estimate(PAINTERS.klein), calls: 1 });
      // The talk counts as the talk.
      const talker = { AI: models({ qwen: says("Кидайте ссылку."), gemma: says("g") }), DB: database() };
      assert.equal((await call(talker, post("/api/talk", { who: "smari", lang: "ru", messages: [{ me: true, text: "что умеешь?" }] }))).status, 200);
      assert.deepEqual(talker.DB.db.prepare("SELECT kind, calls FROM ai_budget").all().map(({ kind, calls }) => [kind, calls]), [["talk", 1]]);
      // 7,000 spent today: the talk, the nicknames and the builder do without Workers AI; the owner's model still answers.
      const day = tomorrow() - 864e5, spend = (db, kind, n) => db.prepare("INSERT INTO ai_budget (day, kind, neurons, calls) VALUES (?, ?, ?, 1) ON CONFLICT (day, kind) DO UPDATE SET neurons = excluded.neurons").run(day, kind, n);
      const full = { AI: models({ qwen: says("q"), gemma: says("g") }), DB: database(), OWN_KEY: "k" };
      await spentToday(full); // the ledger's table
      spend(full.DB.db, "talk", LIMITS.others); forgetSeen(full.DB); // as another isolate wrote it
      assert.equal((await call(full, post("/api/talk", { who: "smari", lang: "ru", messages: [{ me: true, text: "привет" }] }))).status, 503);
      assert.deepEqual(full.AI.calls, [], "no Workers AI for the talk past 7,000");
      const own = await callWith(full, post("/api/talk", { who: "smari", lang: "ru", messages: [{ me: true, text: "привет" }] }), line(async () => "Привет, кидайте ссылку."));
      assert.deepEqual([own.status, (await own.json()).text, full.AI.calls.length], [200, "Привет, кидайте ссылку.", 0]);
      const nick = { DB: full.DB, AI: judge({}) };
      assert.equal((await call(nick, post("/api/player", { name: "Snowfox" }))).status, 200);
      assert.deepEqual([nick.AI.calls.length, full.DB.db.prepare("SELECT model FROM nicks").get().model], [0, "words"], "the list of words decides the name");
      assert.equal((await call(full, post("/api/plan", { prompts: ["дом"] }))).status, 503);
      assert.deepEqual(full.AI.calls, []);
      // Pictures still have their reserve...
      const painter = { ...full, AI: painters() };
      assert.equal((await call(painter, post("/api/pictures", { prompt: "лиса", visit: "b".repeat(20) }))).status, 200);
      assert.deepEqual(painter.AI.calls.map(([model]) => model), ["qwen", PAINTERS.klein]);
      // ...up to 9,500: then nothing is asked, and the visitor is told when pictures come back.
      forgetSeen(full.DB); spend(full.DB.db, "pictures", LIMITS.pictures - LIMITS.others - 50);
      const closed = { ...full, AI: painters() };
      assert.deepEqual(await (await call(closed, post("/api/pictures", { prompt: "кот", visit: "c".repeat(20) }))).json(), { error: "today", until: tomorrow() });
      assert.deepEqual(closed.AI.calls, []);
      // ...unless the owner's computer paints: then the day's share does not stop a picture, and Workers AI is not asked at all.
      const sides = [], athome = { ...full, AI: painters(), IMAGES: images(), OWN_MODEL: async () => "ok | a cat on a roof", OWN_PAINTER: async (prompt, side) => { sides.push([prompt, side]); return { bytes: new Uint8Array(JPEG), type: "image/jpeg" }; } };
      const drawnHome = await call(athome, post("/api/pictures", { prompt: "кот", visit: "d".repeat(20) }));
      assert.equal(drawnHome.status, 200);
      assert.deepEqual([athome.AI.calls, sides], [[], [["a cat on a roof", 768]]]);
      assert.equal(full.DB.db.prepare("SELECT model FROM pictures ORDER BY id DESC").get().model, "own");
      // A computer that fails to paint on a closed day: the visitor is told the day is over, the cloud is still not asked.
      const broken = { ...athome, AI: painters(), OWN_PAINTER: async () => null };
      assert.equal((await call(broken, post("/api/pictures", { prompt: "пёс", visit: "e".repeat(20) }))).status, 429);
      assert.deepEqual(broken.AI.calls, []);
      // The owner sees it on his panel: about how much of the 10,000, by what.
      const panel = { ...owner(), DB: full.DB };
      const home = await page(await call(panel, open(await link(panel, "home", {}, { days: 30 }))));
      assert.match(home[1].replace(/\u00a0/g, " "), /ИИ сегодня: ~9 \d{3} из 10 000 нейронов: жители 7 000, ники 0, постройки 0, картинки 2 \d{3}\./);
      assert.match(home[1], /До 05:00 жители, ники и постройки обходятся без ИИ Cloudflare: остаток оставлен для картин/);
      spend(full.DB.db, "out", 0); forgetSeen(full.DB);
      assert.match((await page(await call(panel, open(await link(panel, "home", {}, { days: 30 })))))[1], /Бесплатная доля на сегодня кончилась: ИИ Cloudflare отвечает отказом до 05:00/);
    } finally { console.warn = real; }
  },
  async "the allay has no voice any more"() {
    assert.equal((await call({ DB: database() }, post("/api/speak", { text: "Hello.", lang: "en" }))).status, 404);
    // No part of the page asks for a voice or speaks: the allay writes in the chat only.
    const files = (dir) => readdirSync(new URL(dir, import.meta.url), { withFileTypes: true }).flatMap((one) => (one.isDirectory() ? files(`${dir}${one.name}/`) : one.name.endsWith(".js") ? [`${dir}${one.name}`] : []));
    for (const file of [...files("../src/"), ...files("../worker/")]) {
      const text = readFileSync(new URL(file, import.meta.url), "utf8");
      assert.doesNotMatch(text, /\/api\/speak|speechSynthesis|SpeechSynthesisUtterance|speech\.js|speakable|aura-2/, file);
    }
    assert.doesNotMatch(readFileSync(new URL("../src/gui.js", import.meta.url), "utf8"), /options\.voice/);
    assert.doesNotMatch(readFileSync(new URL("../src/lang.js", import.meta.url), "utf8"), /options\.voice/);
    assert.doesNotMatch(readFileSync(new URL("../cloudflare.config.ts", import.meta.url), "utf8"), /SPEAK_LIMIT/);
  },
  async "the owner's list of builds: tabs, search, pages of 50, a picture of each"() {
    await telegram(async (sent) => {
      const env = owner(), { db } = env.DB;
      await store(env, [
        { prompts: ["Японский чайный домик", "добавь мост"], nick: "Ann_1" }, { prompts: ["замок, блять"], adult: true, model: "own" },
        { prompts: ["башня"], nick: "Вася_2", removed: true }, { prompts: ["домик у пруда"], model: "gemma" }
      ]);
      const home = await call(env, open(await link(env, "home", {}, { days: 30 }))), menu = await home.text();
      assert.equal(home.status, 200); assert.match(menu, /в галерее 2, 18\+ 1, скрыто 1/);
      const links = Object.fromEntries([...menu.matchAll(/href="(https:\/\/akasymov\.com\/admin\/([a-z]+)\?[^"]+)"/g)].map(([, href, action]) => [action, href.replace(/&amp;/g, "&")]));
      assert.deepEqual(Object.keys(links).sort(), ["builds", "music", "nicks", "pictures", "players", "room", "suggestions"]);
      for (const href of Object.values(links)) assert.equal((await call(env, open(href))).status, 200, href);
      const rowsOf = (html) => [...html.matchAll(/<div class="card build" id="b(\d+)">/g)].map(([, id]) => Number(id));
      const [status, html] = await page(await call(env, open(links.builds)));
      assert.equal(status, 200);
      assert.deepEqual(rowsOf(html), [4, 3, 2, 1], "every build, the newest first, hidden ones too");
      assert.match(html, /«Японский чайный домик \+ добавь мост»[\s\S]*от Ann_1 · [^<]* · ♥ 0 · модель: Qwen/);
      assert.match(html, /№2 <span class="tag adult">18\+<\/span>[\s\S]*модель: своя модель/);
      assert.match(html, /№3 <span class="tag hidden">скрыта<\/span>[\s\S]*убрана [\s\S]*value="restore"[\s\S]*value="purge"/);
      assert.match(html, />Все 4<[\s\S]*>Общая 2<[\s\S]*>18\+ 1<[\s\S]*>Скрытые 1</);
      // The tabs.
      const tab = (name) => html.match(new RegExp(`href="([^"]+)"[^>]*>${name} \\d`))[1].replace(/&amp;/g, "&");
      for (const [name, ids] of [["Общая", [4, 1]], ["18\\+", [2]], ["Скрытые", [3]]]) assert.deepEqual(rowsOf(await (await call(env, open(tab(name)))).text()), ids, name);
      // The picture of each: the row carries its plan, the owner's browser draws it with the builder's own code (src/sketch-page.js).
      const plans = [...html.matchAll(/<div class="sketch" data-plan="([^"]*)"><\/div>/g)].map(([, plan]) => JSON.parse(plan.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")));
      assert.equal(plans.length, 4); assert.deepEqual(plans[0], TEA);
      const again = await call(env, open(links.builds)), nonce = again.headers.get("Content-Security-Policy").match(/script-src 'nonce-([^']+)'/)[1];
      assert.match(await again.text(), new RegExp(`<script type="module" nonce="${nonce}" src="/src/sketch-page\\.js"></script></body>`), "the drawing code runs under the page's policy");
      assert.doesNotMatch(html, /\/admin\/sketch|<img/, "the Worker draws nothing");
      const svg = sketch(cleanPlan(plans[0]));
      assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 \d+ [\d.]+"/); assert(svg.length > 2000 && svg.length < 60000, svg.length);
      assert.doesNotMatch(svg, /<script|on\w+=|href/i, "nothing in a picture runs or leads anywhere");
      // Search: words in any letters, a nickname, a number.
      const find = async (q, from = links.builds) => {
        const asked = await call(env, open(from, { do: "find", q }));
        assert.equal(asked.status, 303);
        return rowsOf(await (await call(env, open(asked.headers.get("Location")))).text());
      };
      assert.deepEqual(await find("ДОМИК"), [4, 1]); assert.deepEqual(await find("Домик у"), [4]); assert.deepEqual(await find("вася"), [3]);
      assert.deepEqual(await find("ann_1"), [1]); assert.deepEqual(await find("№2"), [2]); assert.deepEqual(await find("100%"), []);
      assert.deepEqual(await find("башня", tab("Общая")), [3], "a search looks in every tab");
      const narrowed = await (await call(env, open((await call(env, open(links.builds, { do: "find", q: "домик" }))).headers.get("Location")))).text();
      const inTab = narrowed.match(/href="([^"]+)"[^>]*>18\+ (\d+)</);
      assert.equal(inTab[2], "0"); assert.match((await opened(env, new URL(inTab[1].replace(/&amp;/g, "&")))).params.q, /^домик$/, "its tabs keep the words");
      // Pages of 50.
      await store(env, [...Array(56)].map((_, i) => ({ prompts: [`дом ${i}`], created: Date.now() - 864e5 * 2 - i * 1000 })));
      const first = await (await call(env, open(links.builds))).text();
      assert.equal(rowsOf(first).length, 50); assert.deepEqual(rowsOf(first).slice(0, 4), [4, 3, 2, 1]);
      const next = first.match(/href="([^"]+)">Старее →/)[1].replace(/&amp;/g, "&");
      const second = await (await call(env, open(next))).text();
      assert.equal(rowsOf(second).length, 10); assert.match(second, /← Новее/); assert.doesNotMatch(second, /Старее →/);
      assert.equal(sent.length, 0, "the list tells the bot nothing");
      // A broken plan is the browser's to say so; the list still shows the build.
      db.prepare("UPDATE builds SET plan = 'not json' WHERE id = 4").run();
      const broken = await call(env, open(links.builds));
      assert.equal(broken.status, 200); assert.match(await broken.text(), /id="b4">[\s\S]*?data-plan="not json"/);
    });
  },
  async "taken down, a build is gone from everything a visitor sees; it comes back, or goes for good"() {
    await telegram(async () => {
      const env = owner(), { db } = env.DB, visit = "v".repeat(20);
      await store(env, [{ prompts: ["сакура"] }, { prompts: ["пагода"], ticket: "a".repeat(24) }, { prompts: ["замок"] }, { prompts: ["пруд"] }, { prompts: ["шутка"], adult: true }]);
      db.prepare("INSERT INTO plans (id, visit, at, prompts, plan, adult, model) VALUES (?, ?, ?, ?, ?, 0, 'qwen')").run("a".repeat(24), visit, Date.now(), '["пагода"]', JSON.stringify(TEA));
      await call(env, post("/api/builds/2/like", { visit }));
      const list = await link(env, "builds", {}, { days: 30 });
      const gallery = async (query = "") => (await (await call(env, new Request(`https://akasymov.com/api/builds${query}`))).json()).builds.map(({ id }) => id);
      const one = async (id) => (await call(env, new Request(`https://akasymov.com/api/builds/${id}`))).status;
      assert.deepEqual(await gallery(), [4, 3, 2, 1]); assert.deepEqual(await gallery("?sort=top"), [2, 4, 3, 1]);
      // Taking down asks first.
      const [asking, question] = await page(await call(env, open(list, { do: "remove", id: "2" })));
      assert.equal(asking, 200); assert.match(question, /Убрать 1 постройку\?[\s\S]*«пагода»[\s\S]*Её не будет в галерее[\s\S]*name="sure" value="1"[\s\S]*Отмена/);
      assert.equal(db.prepare("SELECT removed FROM builds WHERE id = 2").get().removed, null, "asking changes nothing");
      assert.equal((await call(env, open(list, { do: "remove", id: "2", sure: "1" }, { Origin: "https://evil.example" }))).status, 403);
      const [done, after] = await page(await call(env, open(list, { do: "remove", id: "2", sure: "1" })));
      assert.equal(done, 200); assert.match(after, /Убрано из галереи: 1[\s\S]*value="restore"/);
      // Gone from the gallery and its best ones (the plot shows the best one), from its own address, from likes.
      assert.deepEqual(await gallery(), [4, 3, 1]); assert.deepEqual(await gallery("?sort=top"), [4, 3, 1]); assert.equal(await one(2), 404);
      assert.equal((await call(env, post("/api/builds/2/like", { visit: "w".repeat(20) }))).status, 404);
      assert.equal((await call(env, post("/api/builds", { ticket: "a".repeat(24) }))).status, 403, "its ticket does not bring it back");
      // Back, with its like.
      await call(env, open(list, { do: "restore", id: "2" }));
      assert.deepEqual(await gallery("?sort=top"), [2, 4, 3, 1]); assert.equal(await one(2), 200);
      // 18+ and back.
      await call(env, open(list, { do: "adult", id: "3" }));
      assert.deepEqual(await gallery(), [4, 2, 1]); assert.deepEqual(await gallery("?adult=1"), [5, 3]);
      await call(env, open(list, { do: "ok", id: "3" }));
      assert.deepEqual(await gallery("?adult=1"), [5]);
      // Several at once: ticked, asked, taken down.
      const [, many] = await page(await call(env, open(list, new URLSearchParams([["do", "remove"], ["id", "1"], ["id", "3"], ["id", "5"], ["id", "x"], ["id", "99"]]))));
      assert.match(many, /Убрать 3 постройки\?[\s\S]*Их не будет в галерее/); assert.doesNotMatch(many, /Её|Ещё/);
      await call(env, open(list, { do: "remove", id: "4", sure: "1" }));
      assert.match((await page(await call(env, open(list, new URLSearchParams([["do", "remove"], ["id", "4"], ["id", "1"]])))))[1], /Убрать 1 постройку\?[\s\S]*Ещё 1 постройка уже скрыта\./);
      await call(env, open(list, { do: "restore", id: "4" }));
      await call(env, open(list, new URLSearchParams([["do", "remove"], ["id", "1"], ["id", "3"], ["id", "5"], ["sure", "1"]])));
      assert.deepEqual(await gallery(), [4, 2]); assert.deepEqual(await gallery("?adult=1"), []);
      assert.match((await page(await call(env, open(list, { do: "remove" }))))[1], /Ничего не отмечено/);
      // For good: only what is taken down, asked first; the row, its likes and its ticket go.
      assert.match((await page(await call(env, open(list, { do: "purge", id: "2" }))))[1], /только скрытые постройки: сначала уберите её/);
      assert.match((await page(await call(env, open(list, new URLSearchParams([["do", "purge"], ["id", "2"], ["id", "4"]])))))[1], /сначала уберите их/);
      assert.match((await page(await call(env, open(list, { do: "purge", id: "2", sure: "1" }))))[1], /только скрытые/);
      assert.equal(await one(2), 200, "a build in the gallery is not deleted for good, even when sure");
      await call(env, open(list, { do: "remove", id: "2", sure: "1" }));
      assert.match((await page(await call(env, open(list, { do: "purge", id: "2" }))))[1], /Удалить навсегда 1 постройку\?[\s\S]*Вернуть её будет нельзя/);
      assert.equal(db.prepare("SELECT COUNT(*) AS n FROM builds WHERE id = 2").get().n, 1, "asking deletes nothing");
      await call(env, open(list, { do: "purge", id: "2", sure: "1" }));
      assert.equal(db.prepare("SELECT COUNT(*) AS n FROM builds WHERE id = 2").get().n, 0);
      assert.equal(db.prepare("SELECT COUNT(*) AS n FROM likes WHERE build = 2").get().n, 0);
      assert.deepEqual(plain(db.prepare("SELECT prompts, plan, model FROM plans WHERE id = ?").get("a".repeat(24))), { prompts: "[]", plan: "null", model: "none" });
      assert.equal((await call(env, post("/api/builds", { ticket: "a".repeat(24) }))).status, 404, "its ticket cannot be saved again");
      const [, both] = await page(await call(env, open(list, new URLSearchParams([["do", "purge"], ["id", "1"], ["id", "3"], ["id", "4"]]))));
      assert.match(both, /Ещё 1 постройка не скрыта: навсегда удаляются только скрытые/);
      assert.match(both, /Удалить навсегда 2 постройки\?[\s\S]*Постройки, их лайки и планы удалятся из базы\. Вернуть их будет нельзя\./); assert.doesNotMatch(both, /её/);
      await call(env, open(list, new URLSearchParams([["do", "purge"], ["id", "1"], ["id", "3"], ["sure", "1"]])));
      assert.deepEqual(db.prepare("SELECT id FROM builds ORDER BY id").all().map(({ id }) => id), [4, 5]);
      const left = await (await call(env, open(list))).text();
      assert.deepEqual([...left.matchAll(/<div class="card build" id="b(\d+)">/g)].map(([, id]) => Number(id)), [5, 4], "the list has only what is left");
    });
  },
  async "a wrong, changed or old link shows nothing of the builds and changes nothing"() {
    const env = owner(), { db } = env.DB;
    await store(env, [{ prompts: ["секретный дом"] }]);
    const good = await link(env, "builds", {}, { days: 30 });
    const stale = await link(env, "builds", {}, { until: Math.floor(Date.now() / 1000) - 1 });
    const bad = [good.replace(/sig=./, (head) => `sig=${head.endsWith("A") ? "B" : "A"}`), good.replace("/builds?", "/build?"), good.replace(/until=\d+/, (u) => `until=${Number(u.slice(6)) + 3600}`),
      `${good}&show=hidden`, good.replace(/&sig=.*$/, ""), "https://akasymov.com/admin/builds", stale];
    for (const href of bad) {
      for (const form of [null, { do: "remove", id: "1", sure: "1" }, { do: "purge", id: "1", sure: "1" }]) {
        const answer = await call({ ...env, TELEGRAM_TOKEN: TOKEN }, open(href, form)), text = await answer.text();
        assert([403, 410].includes(answer.status), `${href}: ${answer.status}`);
        assert.doesNotMatch(text, /секретный|data-plan|sketch-page/, href);
      }
    }
    assert.equal((await call(env, open(stale))).status, 410);
    assert.match(await (await call(env, open(stale))).text(), /устарела[\s\S]*<form method="post" action="\/admin"><button type="submit">Прислать ссылку в Telegram/);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM builds WHERE removed IS NULL").get().n, 1, "nothing was taken down");
    assert.equal((await call({ DB: env.DB }, open(good))).status, 403, "without the bot's token nothing is signed");
    assert.equal((await call(env, open(good, { do: "remove", id: "1", sure: "1" }, { Origin: "https://evil.example" }))).status, 403);
  },
  async "/admin sends the owner one link, and no more than one a minute"() {
    await telegram(async (sent) => {
      const env = owner(), { db } = env.DB, door = (headers) => call(env, open("https://akasymov.com/admin", {}, headers));
      const [shown, html] = await page(await call(env, open("https://akasymov.com/admin")));
      assert.equal(shown, 200); assert.match(html, /Прислать ссылку в Telegram/); assert.doesNotMatch(html, /href=|sig=/, "nothing but the button");
      assert.equal((await call(env, open("https://akasymov.com/admin/"))).status, 200);
      assert.equal(sent.length, 0, "opening sends nothing");
      const said = await (await door()).text();
      assert.match(said, /Если вы владелец сайта, ссылка на вход уже у вас в Telegram/);
      assert.equal(sent.length, 1); const [method, message] = sent[0];
      assert.equal(method, "sendMessage"); assert.equal(message.chat_id, "1");
      const [[text, href]] = urls(message), signed = await opened(env, new URL(href));
      assert.equal(text, "Открыть админку"); assert.equal(signed.action, "home"); assert(Math.abs((signed.until * 1000 - Date.now()) / 864e5 - 30) < 0.1);
      assert.equal((await call(env, open(href))).status, 200);
      // Again at once, from here or anywhere: the same words, no second message.
      for (const ip of ["192.0.2.1", "198.51.100.7"]) assert.equal(await (await door({ "CF-Connecting-IP": ip })).text().then((t) => t.replace(/nonce-[^']+|nonce="[^"]+"/g, "")), said.replace(/nonce-[^']+|nonce="[^"]+"/g, ""));
      assert.equal(sent.length, 1);
      // A minute later, another; ten a day at most.
      for (let i = 0; i < 12; i += 1) { db.prepare("UPDATE admin_links SET at = at - 61000").run(); await door(); }
      assert.equal(sent.length, 10);
      // The limit per address, another site's form, a failed message.
      const limited = { ...owner(), ADMIN_LIMIT: { limit: async () => ({ success: false }) } };
      assert.match(await (await call(limited, open("https://akasymov.com/admin", {}))).text(), /Если вы владелец сайта/);
      assert.equal((await door({ Origin: "https://evil.example" })).status, 403);
      assert.equal(sent.length, 10);
      const quiet = owner();
      globalThis.fetch = async (url, { body }) => { sent.push([url.split("/").at(-1), JSON.parse(body)]); return Response.json({ ok: false, description: "Forbidden: bot was blocked by the user" }); };
      await call(quiet, open("https://akasymov.com/admin", {}));
      assert.equal(quiet.DB.db.prepare("SELECT COUNT(*) AS n FROM admin_links").get().n, 0, "a message that did not go does not count");
      assert.equal((await call({ DB: database() }, open("https://akasymov.com/admin", {}))).status, 200, "without the bot: the same page, nothing sent");
      assert.equal(sent.filter(([name]) => name !== "sendMessage").length, 0);
    });
  },
  "the Worker never reads the bot's updates"() {
    for (const file of readdirSync(new URL("../worker/", import.meta.url)).filter((name) => name.endsWith(".js"))) {
      // Comments may say why (another program reads them); the code may not ask for them.
      const code = readFileSync(new URL(`../worker/${file}`, import.meta.url), "utf8").replace(/(^|\s)\/\/.*$/gm, "$1");
      assert.doesNotMatch(code, /getUpdates|setWebhook|deleteWebhook|answerCallbackQuery|callback_data/, file);
    }
  },
  "every room of every build has a floor, and every storey a way up"() {
    // The ground of the plot is no floor: a house of glass once stood on a row of air, its furniture in the air over the grass.
    const GROUND = /^(grass_block|moss_block|podzol|sand|red_sand|snow_block|snow|dirt|coarse_dirt|netherrack|crimson_nylium|soul_soil|gravel|clay|powder_snow)$/;
    const name = (state) => state?.replace(/\[.*$/, "") ?? null;
    const STYLES = PLAN.STYLES, roofs = PLAN.ROOFS, plans = [];
    STYLES.forEach((style, i) => {
      for (let floors = 1; floors <= 5; floors += 1) {
        const roof = roofs[(i + floors) % roofs.length], w = 7 + ((i + floors) % 15), d = 7 + ((i * 3 + floors) % 11);
        plans.push({ style, parts: [{ type: "house", w, d, floors, roof, room: PLAN.ROOMS[(i + floors) % PLAN.ROOMS.length] }, { type: "garden" }] });
        plans.push({ style, ground: floors % 2 ? "rock" : undefined, parts: [{ type: "house", w: 9, d: 7, floors, roof }, { type: "house", w: 7, d: 7, floors: Math.min(floors, 2) }, { type: "tower", w: 3 + floors, floors: floors + 1, roof, at: "ne" }, { type: "pond" }] });
        plans.push({ style, parts: [{ type: "tower", w: 3 + ((i + floors) % 7), floors: floors + 2, roof }, { type: "lanterns" }] });
      }
      plans.push({ style, parts: [{ type: "pagoda", w: 5 + (i % 5) * 2, floors: 3 + (i % 3) }, { type: "dome", w: 9 }, { type: "tree" }] });
      plans.push({ style, parts: [{ type: "castle", w: 14 + i, d: 12 + i, roof: roofs[i % roofs.length] }, { type: "garden" }] });
      plans.push({ style, parts: [{ type: "atrium", w: 11 + i, d: 11 + (i % 6), roof: roofs[(i + 2) % roofs.length] }, { type: "wall" }] });
      plans.push({ style, parts: [{ type: "pyramid", w: 9 + i * 2 }, { type: "dome", w: 7 + (i % 6) * 2 }, { type: "house", w: 7, d: 7, floors: 2 }] });
      // A building drawn as a sculpture: a box of glass with the inside cut out, three storeys high, and a house in a boot.
      plans.push({ style, parts: [{ type: "sculpture", what: "glass tower", shapes: [{ box: [-6, 0, -6, 6, 14, 6], m: "glass" }, { box: [-5, 0, -5, 5, 13, 5], m: "air" }, { box: [-1, 0, 6, 1, 2, 6], m: "air" }] }] });
      plans.push({ style, parts: [{ type: "sculpture", what: "boot house", shapes: [{ box: [-4, 0, -4, 4, 10, 4], m: "brown" }, { box: [-4, 0, 4, 4, 3, 9], m: "brown" }, { box: [-3, 0, -3, 3, 9, 3], m: "air" }, { box: [-1, 0, 4, 1, 2, 4], m: "air" }] }, { type: "tree" }] });
    });
    let rooms = 0, storeys = 0, ways = 0;
    const edge = Array.from({ length: PLOT.w }, (_, x) => [x, -0.5, PLOT.d - 1]); // the south edge, where one comes from
    for (const raw of plans) {
      const plan = cleanPlan(raw), noted = [], at = new Map();
      for (const [x, y, z, state] of buildPlan(plan, { rooms: noted })) at.set(`${x},${y},${z}`, state);
      const said = `${plan.style} ${plan.parts.map((p) => `${p.type}${p.floors ? `x${p.floors}` : ""}`).join("+")}`;
      if (plan.parts.some((p) => ["house", "tower", "pagoda", "dome", "pyramid", "castle", "atrium"].includes(p.type))) assert(noted.length, `${said}: no rooms`);
      // A floor under every column of every room: a block, not the ground, not water, and not air. A tower built into a corner
      // of a house has its own floors at its own heights.
      const towers = noted.filter((one) => one.kind === "tower"), inTower = (x, z) => towers.some((one) => x >= one.x0 - 1 && x <= one.x1 + 1 && z >= one.z0 - 1 && z <= one.z1 + 1);
      for (const room of noted) {
        rooms += 1;
        for (let x = room.x0; x <= room.x1; x += 1) for (let z = room.z0; z <= room.z1; z += 1) {
          const floor = at.get(`${x},${room.y},${z}`);
          // Open only over the flight of stairs or the ladder that comes up there.
          const well = !floor && [1, 2, 3].some((down) => /_stairs|^ladder/.test(at.get(`${x},${room.y - down},${z}`) ?? "")) || (room.kind !== "tower" && inTower(x, z));
          assert(well || (floor && !GROUND.test(name(floor)) && !/water|lava/.test(floor)), `${said}: the ${room.kind} at ${x},${room.y},${z} stands on ${floor ?? "air"}`);
        }
      }
      // Every room is walked into, from the edge of the plot, up the stairs and the ladders, with the visitor's own body. A
      // look at the blocks alone was not enough: there were stairs in every house, and a floor over the first step of each.
      // The columns of a drawn building are counted together, storey by storey.
      const spots = new Set(), parts = new Map();
      for (const [x, y, z] of walk([...at].map(([place, state]) => [...place.split(",").map(Number), state])).reach(edge).values()) if (Number.isInteger(x) && Number.isInteger(z)) spots.add(`${x},${Math.round(y - 0.5)},${z}`);
      for (const room of noted) {
        const id = room.kind === "sculpture" ? `sculpture,${room.y}` : [room.kind, room.x0, room.z0, room.y].join();
        const part = parts.get(id) ?? parts.set(id, { room, all: 0, seen: 0 }).get(id);
        for (let x = room.x0; x <= room.x1; x += 1) for (let z = room.z0; z <= room.z1; z += 1) { part.all += 1; if (spots.has(`${x},${room.y},${z}`)) part.seen += 1; }
      }
      storeys += parts.size;
      for (const { room, all, seen } of parts.values()) assert(seen >= Math.min(3, all * 0.4), `${said}: nobody gets into the ${room.kind} at ${room.x0},${room.y},${room.z0} (${seen} of ${all} columns)\n${JSON.stringify(plan).slice(0, 600)}`);
      // The way up itself: three free cells over every step of a flight (1.8 of a body, and half a block up onto the next one),
      // two over the end of a ladder, and beside both a wall as thick as a block, not the hollow of a pane under the beam.
      const open = (x, y, z) => { const state = at.get(`${x},${y},${z}`); return !state || !shapeOf(state).length; }, thin = (x, y, z) => /pane|bars|shoji/.test(at.get(`${x},${y},${z}`) ?? "");
      const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]], step = (x, y, z) => /_stairs\[/.test(at.get(`${x},${y},${z}`) ?? "") && !/half=top/.test(at.get(`${x},${y},${z}`));
      for (const room of noted.filter((one) => one.kind === "storey" && noted.some((other) => other.kind === "storey" && other.x0 === one.x0 && other.z0 === one.z0 && other.y === one.y + 4))) {
        let found = 0;
        for (let x = room.x0; x <= room.x1; x += 1) for (let z = room.z0; z <= room.z1; z += 1) {
          const run = SIDES.map(([a, b]) => [0, 1, 2, 3].map((i) => [x + a * i, room.y + 1 + i, z + b * i])).find((cells) => cells.every((cell) => step(...cell)));
          const rungs = run ? [] : [1, 2, 3, 4].map((i) => [x, room.y + i, z]).filter((cell) => /^ladder/.test(at.get(cell.join()) ?? ""));
          if (!run && rungs.length < 4) continue;
          found += 1;
          for (const [a, b, c] of run ?? []) for (const up of [1, 2, 3]) assert(open(a, b + up, c), `${said}: ${at.get(`${a},${b + up},${c}`)} hangs over the step at ${a},${b},${c}`);
          if (!run) for (const up of [5, 6]) assert(open(x, room.y + up, z) || /^ladder/.test(at.get(`${x},${room.y + up},${z}`)), `${said}: ${at.get(`${x},${room.y + up},${z}`)} stands on the ladder at ${x},${room.y},${z}`);
          for (const [a, b, c] of run ?? rungs) for (const [i, k] of SIDES) for (const up of [0, 1, 2]) assert(!thin(a + i, b + up, c + k), `${said}: ${at.get(`${a + i},${b + up},${c + k}`)} beside the way up at ${a},${b},${c}`);
        }
        ways += found;
        assert(found, `${said}: neither stairs nor a ladder up from the storey at ${room.x0},${room.y},${room.z0}`);
      }
      // A ladder hangs on a wall, not on a pane, a paper screen or nothing.
      for (const [place, state] of at) {
        if (!/^ladder/.test(state ?? "")) continue;
        const [x, y, z] = place.split(",").map(Number), [a, b] = { south: [0, -1], north: [0, 1], east: [-1, 0], west: [1, 0] }[/facing=(\w+)/.exec(state)[1]], wall = at.get(`${x + a},${y},${z + b}`);
        assert(wall && !/pane|bars|shoji|door|fence|_wall|slab|leaves|lantern|carpet|ladder/.test(wall), `${said}: the ladder at ${place} hangs on ${wall ?? "air"}`);
      }
      if (/glass tower/.test(JSON.stringify(raw))) assert([...parts.keys()].length >= 3, `${said}: a glass tower of three storeys`);
    }
    assert(rooms > 1000 && storeys > 700 && ways > 150, `${rooms} rooms, ${storeys} storeys, ${ways} ways up`);
  },
  "no gap in the walls of a house, no sky over its rooms"() {
    // A paper screen stands on one side of its cell and a pane in the middle of it: in the corner of walls set back behind
    // their posts either one closed one side and left the other open. A dome over a house left its four corners open.
    const OTHER = { north: "south", south: "north", east: "west", west: "east" }, STEPS = [[1, 0, "east"], [-1, 0, "west"], [0, 1, "south"], [0, -1, "north"]];
    for (const style of PLAN.STYLES) for (const [k, [w, d, floors]] of [[13, 11, 2], [9, 7, 2], [12, 8, 1], [17, 13, 3], [21, 17, 1]].entries()) for (const roof of [PLAN.ROOFS[(k + style.length) % PLAN.ROOFS.length], "dome"]) {
      const rooms = [], at = new Map(), said = `${style} house ${w}x${d}x${floors}, ${roof}`;
      for (const [x, y, z, state] of buildPlan(cleanPlan({ style, parts: [{ type: "house", w, d, floors, roof }] }), { rooms })) at.set(`${x},${y},${z}`, state);
      for (const room of rooms.filter((one) => one.kind === "storey")) {
        const y = room.y + 3; // over the door
        const shut = (x, z, side) => {
          const state = at.get(`${x},${y},${z}`), screen = /^shoji_wall\[facing=(\w+)/.exec(state ?? "");
          if (!state || /lantern|chochin|rod|trapdoor/.test(state)) return false;
          return screen ? OTHER[screen[1]] === side : /(pane|bars)\[east/.test(state) ? /north|south/.test(side) : /(pane|bars)\[north/.test(state) ? /east|west/.test(side) : true;
        };
        const todo = [[room.x1, room.z1]], seen = new Set([todo[0].join()]);
        for (const [x, z] of todo) for (const [a, b, side] of STEPS) {
          const next = [x + a, z + b];
          if (seen.has(next.join()) || shut(x, z, side) || shut(...next, OTHER[side])) continue;
          assert(next[0] >= room.x0 - 2 && next[0] <= room.x1 + 2 && next[1] >= room.z0 - 2 && next[1] <= room.z1 + 2, `${said}: a gap in the wall near ${x},${y},${z}`);
          seen.add(next.join()); todo.push(next);
        }
        for (let x = room.x0; x <= room.x1; x += 1) for (let z = room.z0; z <= room.z1; z += 1) assert(Array.from({ length: 34 - y }, (_, i) => at.get(`${x},${y + i},${z}`)).some(Boolean), `${said}: the sky over ${x},${z}`);
      }
    }
  },
  async "a build made by hand is kept within its limits, of known blocks, and watched as AI builds are"() {
    // The catalogue: every name once, every tab with something in it, found by Russian and English words alike.
    assert.equal(CATALOG.size, BLOCKS.length, "no name twice");
    assert(BLOCKS.length > 1000);
    assert.deepEqual([...new Set(BLOCKS.map(({ tab }) => tab))].sort(), [...TABS].sort());
    assert(BLOCKS.every(({ en, ru }) => en && ru && !/[а-яё]/i.test(en)), "the English name has no Cyrillic");
    assert.equal(BLOCKS.find(({ name }) => name === "oak_stairs").ru, "Дубовые ступени");
    assert.equal(BLOCKS.find(({ name }) => name === "white_wool").ru, "Белая шерсть");
    assert(find("дубов ступ").list.some(({ name }) => name === "oak_stairs") && find("oak stairs").list.some(({ name }) => name === "oak_stairs"));
    assert(![...CATALOG].some((name) => /^(wa_post_github|stand_\w+)$|genesis/.test(name)), "the projects' own things are not for building");
    // The compact form: the whole plot, back as it was.
    const cells = new Array(CELLS).fill(null);
    for (let x = 0; x < VOLUME.w; x += 1) for (let z = 0; z < VOLUME.d; z += 1) cells[cellOf(x, -1, z)] = "smooth_stone";
    cells[cellOf(3, 0, 4)] = "oak_stairs[facing=east,half=bottom]"; cells[cellOf(3, 1, 4)] = "glass"; cells[cellOf(VOLUME.w - 1, VOLUME.h - 2, VOLUME.d - 1)] = "lantern";
    const hand = pack(cells);
    assert.deepEqual(unpack(hand).cells, cells);
    assert.deepEqual(placeOf(cellOf(3, 1, 4)), [3, 1, 4]);
    assert.equal(cellOf(VOLUME.w, 0, 0), -1); assert.equal(cellOf(0, -2, 0), -1);
    assert(JSON.stringify(hand).length < 400, "a plain plot is a few hundred letters");
    assert.equal(unpack({ ...hand, runs: hand.runs.replace(/\.[^.]*$/, "") }).error, "shape", "one cell short");
    assert.equal(unpack({ ...hand, runs: `${hand.runs}.0` }).error, "shape", "one cell more");
    assert.equal(unpack({ ...hand, palette: [...hand.palette, ...Array(HAND.palette).fill("stone")] }).error, "big");
    assert.equal(unpack({ ...hand, palette: ["stone[facing=<b>]", ...hand.palette.slice(1)] }).error, "shape");
    assert.equal(unpack({ ...hand, palette: ["stand_genesis", ...hand.palette.slice(1)] }, HANDY).error, "block");
    assert.equal(unpack({ ...hand, palette: ["bed_red_head[facing=south]", "oak_wall_sign[facing=east]", ...hand.palette.slice(2)] }, HANDY).error, undefined, "the other halves of what is in the catalogue");
    // Every kind the page can put (made by work/build-map.mjs) passes the checks of the form, and is of a known block.
    for (const state of Object.keys(JSON.parse(readFileSync("assets/imported/hand.json", "utf8")).states)) assert.equal(unpack({ ...hand, palette: [state, ...hand.palette.slice(1)] }, HANDY).error, undefined, state);
    assert.equal(unpack(hand, HANDY).error, undefined);
    assert.match(sketchBlocks(unpack(hand).cells.flatMap((state, i) => (state ? [[...placeOf(i), state]] : []))), /^<svg/);
    // Kept: sorted by its title, in the gallery as one more build, said to the owner with buttons, and not for a while.
    const ai = (word) => ({ async run(model, { messages }) { return says(messages[0].content === SORTING ? word : "{}")(); } });
    const env = { AI: ai("ok"), DB: database() }, visit = "h".repeat(20);
    await telegram(async (sent) => {
      const ok = await call({ ...env, TELEGRAM_TOKEN: TOKEN, TELEGRAM_CHAT: "1" }, post("/api/builds/hand", { title: "  Мой  дом ", hand, visit }));
      assert.deepEqual(await ok.json(), { id: 1, adult: false });
      assert.equal(sent.length, 1); assert.match(sent[0][1].text, /ручная постройка в общей галерее/); assert.match(sent[0][1].text, /«Мой дом»/);
      assert.deepEqual(sent[0][1].reply_markup.inline_keyboard[0].map(({ text }) => text), ["Убрать", "В 18+"]);
    });
    const list = await (await call(env, new Request("https://akasymov.com/api/builds?page=0"))).json();
    assert.deepEqual(list.builds.map(({ id, prompts, hand: byHand }) => [id, prompts, byHand]), [[1, ["Мой дом"], true]]);
    const one = await (await call(env, new Request("https://akasymov.com/api/builds/1"))).json();
    assert.deepEqual(unpack(one.plan.hand).cells, cells, "the blocks come back as they went");
    for (const [body, status, error] of [
      [{ hand, visit }, 400, "no title"], [{ title: "x", hand: { ...hand, v: 2 } }, 400, "shape"], [{ title: "x", hand: { ...hand, palette: ["bedrock_but_not", ...hand.palette.slice(1)] } }, 400, "block"],
      [{ title: "x", hand: pack(cells.map((state, i) => (i < VOLUME.w * VOLUME.d ? state : null))) }, 400, "empty"]
    ]) {
      const answer = await call(env, post("/api/builds/hand", body));
      assert.equal(answer.status, status); assert.equal((await answer.json()).error, error);
    }
    assert.equal((await call(env, post("/api/builds/hand", JSON.stringify({ title: "x", hand: { ...hand, runs: "0.".repeat(140000) } })))).status, 400, "too long a body is not read");
    assert.equal((await call(env, post("/api/builds/hand", { title: "x", hand }, { Origin: "https://evil.example" }))).status, 403);
    // Its title is sorted: adult goes to the 18+ tab, refused is not kept, and neither is a title no one should read.
    assert.deepEqual(await (await call({ ...env, AI: ai("adult") }, post("/api/builds/hand", { title: "дом", hand }))).json(), { id: 2, adult: true });
    assert.equal((await call({ ...env, AI: ai("refused") }, post("/api/builds/hand", { title: "дом", hand }))).status, 403);
    assert.deepEqual((await (await call(env, new Request("https://akasymov.com/api/builds?adult=1"))).json()).builds.map(({ id }) => id), [2]);
    // Made from a build for adults, it goes to their tab under any title, and keeps where it came from.
    const child = { ...env, DB: database() };
    await call({ ...child, AI: ai("adult") }, post("/api/builds/hand", { title: "дом", hand }));
    assert.deepEqual(await (await call(child, post("/api/builds/hand", { title: "мой дом", hand, parent: 1 }))).json(), { id: 2, adult: true });
    assert.equal((await (await call(child, new Request("https://akasymov.com/api/builds/2"))).json()).parent, 1);
    // Taken down by the owner: in no list, not to be opened.
    await hideBuilds(env, [1]);
    assert.deepEqual((await (await call(env, new Request("https://akasymov.com/api/builds?page=0"))).json()).builds, []);
    assert.equal((await call(env, new Request("https://akasymov.com/api/builds/1"))).status, 404);
    // A day of one visit has room for ten.
    for (let i = 0; i < 9; i += 1) assert.equal((await call(env, post("/api/builds/hand", { title: `дом ${i}`, hand, visit }))).status, 200);
    const over = await call(env, post("/api/builds/hand", { title: "ещё", hand, visit }));
    assert.equal(over.status, 429); assert.equal((await over.json()).error, "today");
    // And a day of everybody for sixty, whatever visits they make up.
    const full = { ...env, DB: database() };
    for (let i = 0; i < 60; i += 1) assert.equal((await call(full, post("/api/builds/hand", { title: `дом ${i}`, hand, visit: `${"v".repeat(20)}${i}` }))).status, 200);
    assert.equal((await call(full, post("/api/builds/hand", { title: "ещё", hand, visit: "w".repeat(20) }))).status, 429);
  },

  "the picture knows the colour of every block the builder places"() {
    const unknown = [...new Set([...buildStates(), ...HANDY].filter((state) => !colourKnown(state)))]; // the AI's and those for building by hand
    assert.deepEqual(unknown, []);
    const svg = sketch(TEA);
    assert.match(svg, /^<svg[^>]+>[\s\S]*<\/svg>$/); assert(svg.length < 40000, svg.length);
    assert.equal(sketch({ style: "japanese", parts: [] }).startsWith("<svg"), true);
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
    // Bad JSON from the first model, twice: the next one answers, its slips forgiven.
    const gemma = { AI: ai({ qwen: says("I would build a castle."), gemma: says('{style:"castle",parts:[{type:"castle"},{type:"garden"},]}') }), DB: database() };
    const fixed = await (await call(gemma, post("/api/plan", { prompts: ["castle"] }))).json();
    assert.equal(fixed.model, "gemma"); assert.equal(fixed.plan.parts[0].type, "castle");
    assert.equal(gemma.AI.calls.filter((one) => one === "qwen").length, 2, "bad JSON is asked for once more");
    // The owner's model writes 160 tokens an answer: it is given its own words back and goes on until the plan is whole.
    const pieces = (text, size) => async (list) => (list[0].content === SORTING ? "ok" : text.slice(list.at(-1).role === "assistant" ? list.at(-1).content.length : 0).slice(0, size));
    const long = JSON.stringify({ style: "fantasy", parts: [{ type: "sculpture", what: "dragon", m: "red", shapes: [...Array(14)].map((_, i) => ({ n: `piece ${i}`, ball: [i - 7, 4 + (i % 5), 0, 2] })) }, { type: "lanterns" }] });
    const turns = [];
    const own = await (await call({ ...env, OWN_MODEL: async (list) => { if (list[0].content !== SORTING) turns.push(list.length); return pieces(long, 250)(list); } }, post("/api/plan", { prompts: ["дракон"] }))).json();
    assert.equal(own.model, "own"); assert.equal(own.plan.parts[0].shapes.length, 14, "the whole dragon, not the part that came first");
    assert.deepEqual(turns, [2, ...Array(Math.ceil(long.length / 250) - 1).fill(3)], "every turn goes on from the last");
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
    // Crude and sexual words are planned and sorted by the owner's computer alone; with it off nothing is built.
    const athome = (word, DB = env.DB) => ({ AI: { async run() { assert.fail("the cloud was asked about something for adults"); } }, OWN_MODEL: async (list) => (list[0].content === SORTING ? word : tea), DB });
    for (const prompts of [["замок, блять, побольше"], ["стриптиз клуб с шестом"], ["задница"]]) {
      const off = await call({ AI: athome("ok").AI, DB: database() }, post("/api/plan", { prompts }));
      assert.deepEqual([off.status, await off.json()], [503, { error: "home" }], prompts[0]);
    }
    const adult = await (await call(judged("adult"), post("/api/plan", { prompts: ["дом для вечеринки"], visit }))).json();
    assert.equal(adult.adult, true, "the model says adult, the words do not");
    assert.deepEqual(await (await call(judged("adult"), post("/api/builds", { ticket: adult.ticket }))).json(), { id: 2, adult: true });
    assert.deepEqual((await (await call(env, new Request("https://akasymov.com/api/builds?sort=top"))).json()).builds.map(({ id }) => id), [1]);
    assert.deepEqual((await (await call(env, new Request("https://akasymov.com/api/builds?adult=1"))).json()).builds.map(({ id }) => id), [2]);
    assert.equal((await call(judged("refused"), post("/api/plan", { prompts: ["дом, где Иван Петров моет унитазы"] }))).status, 403);
    assert.equal((await (await call(athome("OK"), post("/api/plan", { prompts: ["замок, блять, побольше"] }))).json()).adult, true, "swear words make it adult whatever the model says");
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
    assert.equal((await (await call(athome("I cannot say.", database()), post("/api/plan", { prompts: ["стриптиз клуб с шестом"] }))).json()).adult, true);
    assert.equal((await call(quiet, post("/api/plan", { prompts: ["теракт в метро"] }))).status, 403);
    const doubt = { AI: ai({ qwen: says(JSON.stringify({ style: "dark", parts: [{ type: "tower" }], refuse: true })) }), DB: database() };
    assert.equal((await (await call(doubt, post("/api/plan", { prompts: ["мрачная башня"] }))).json()).adult, true);
    // A cut answer is never used in part: asked again, shorter; then the next model.
    const cut = { choices: [{ message: { content: long.slice(0, 300) }, finish_reason: "length" }] };
    const halves = { AI: ai({ qwen: async () => cut, gemma: says(tea) }), DB: database() };
    const whole = await (await call(halves, post("/api/plan", { prompts: ["дракон"] }))).json();
    assert.equal(whole.model, "gemma"); assert.equal(whole.plan.parts[0].type, "house"); assert.equal(halves.AI.calls.filter((one) => one === "qwen").length, 2);
    assert.match(planMessages(["x"], null, { brief: true })[0].content, /short this time/);
    // Even a cut answer that reads as a whole object is not used: the model said it was cut.
    const closed = { choices: [{ message: { content: tea }, finish_reason: "length" }] };
    assert.equal((await call({ AI: ai({ qwen: async () => closed, gemma: async () => closed }), DB: database() }, post("/api/plan", { prompts: ["дом"] }))).status, 503);
    // The own model that never closes its plan: a few turns, a shorter try, then the cloud.
    let endless = 0;
    const loose = await (await call({ ...halves, OWN_MODEL: async (list) => (list[0].content === SORTING ? "ok" : (endless += 1, list.at(-1).role === "assistant" ? '{"type":"lanterns"},' : '{"style":"fantasy","parts":[')) }, post("/api/plan", { prompts: ["дракон"] }))).json();
    assert.equal(loose.model, "gemma"); assert.equal(endless, 9, "six turns, three more for the short one");
    // No model gives a whole plan: nothing is built, the visitor is told so, and the try counts towards the day.
    const silent = { AI: ai({ qwen: fails(), gemma: fails() }, { qwen: fails(), gemma: fails() }), DB: database() };
    const none = await call(silent, post("/api/plan", { prompts: ["замок на скале"], visit }));
    assert.deepEqual([none.status, await none.json()], [503, { error: "no plan" }]);
    assert.deepEqual(plain(silent.DB.db.prepare("SELECT visit, plan, model FROM plans").all()), [{ visit, plan: "null", model: "none" }]);
    const failed = silent.DB.db.prepare("SELECT id FROM plans").get().id;
    assert.equal((await call(silent, post("/api/builds", { ticket: failed }))).status, 404, "a try without a plan is never kept");
    // Every answer asked of the cloud counts towards its day, a plan or not: the try above took one of each, and a model
    // that cuts its answers twice spends two. Qwen's ten of the day spent, it is not asked any more.
    assert.deepEqual(plain(silent.DB.db.prepare("SELECT qwen, gemma FROM plans").all()), [{ qwen: 1, gemma: 1 }]);
    const spending = { AI: ai({ qwen: async () => cut, gemma: says(tea) }), DB: database() };
    for (let i = 0; i < 5; i += 1) assert.equal((await (await call(spending, post("/api/plan", { prompts: ["дракон"] }))).json()).model, "gemma");
    assert.deepEqual(plain(spending.DB.db.prepare("SELECT SUM(qwen) AS qwen, SUM(gemma) AS gemma FROM plans").get()), { qwen: 10, gemma: 5 });
    spending.AI.calls.length = 0;
    assert.equal((await (await call(spending, post("/api/plan", { prompts: ["дракон"] }))).json()).model, "gemma");
    assert.equal(spending.AI.calls.filter((one) => one === "qwen").length, 0, "qwen's share of the day is spent");
    // A whole plan with an apostrophe in a word is used as it is: «Noah's ark» got "no plan" from a mending meant for 'quotes'.
    const ark = JSON.stringify({ style: "ocean", parts: [{ type: "sculpture", what: "Noah's ark", shapes: [{ n: "the captain's cabin", box: [-3, 0, -6, 3, 4, 6], m: "wood" }] }] });
    const afloat = await call({ AI: ai({ qwen: says(ark) }), DB: database() }, post("/api/plan", { prompts: ["Noah's ark"] }));
    assert.equal(afloat.status, 200); assert.equal((await afloat.json()).plan.parts[0].shapes[0].n, "the captain s cabin");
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
    for (const [said, word] of [["ok", "ok"], ["Adult.", "adult"], ["**refused**", "refused"], ["Answer: adult", "adult"], ["<think>hm</think>OK", "ok"], ["Отказ", "refused"], ["18+", "adult"]]) assert.equal(sorting(said), word, said);
    for (const said of ["", "{\"adult\":false}", "I think this request is perfectly fine for everyone to see, ok?", "maybe"]) assert.equal(sorting(said), null, said);
    for (const [text, word] of [["японский чайный домик", "ok"], ["Temple of Isis", "ok"], ["замок из хуёв", "adult"], ["детский сад с голыми", "refused"], ["флаг ИГИЛ", "refused"]]) assert.equal(sorted(text), word, text);
    assert(never("teen nude beach") && never("свастика") && !never("детский сад") && !never("голая скала"));
  },
  async "the AI draws every build itself: no ready shapes, crude words only sort"() {
    // The shapes are read in the forms a model writes them, clamped to the plot; what is not a shape is dropped.
    const plan = cleanPlan({ style: "fantasy", parts: [{ type: "sculpture", what: "a <b>thing</b>!", m: "gold", shapes: [{ ball: [0, 5, 0, 40], n: "big ball" }, { shape: "rod", at: [0, 0, 0], to: [0, 90, 0], r: 2, m: "glowing" }, { box: [0, 0, 0] }, { star: [1, 2, 3] }, "egg", { cone: [0, 8, 0, 0, 14, 0, 3, "x"] }, { cone: [0, 8, 0, 0, 14, 0, 3], m: "scarlet" }, ...Array(40).fill({ ball: [1, 1, 1, 1] })] }] });
    const [{ shapes, what }] = plan.parts;
    assert.equal(plan.parts[0].type, "sculpture"); assert.equal(what, "a b thing b"); assert.deepEqual(shapes[0], { ball: [0, 5, 0, 12], n: "big ball" }, "a radius is clamped");
    assert.equal(shapes[1].rod[4], 30, "so is a height"); assert.equal(shapes[1].m, "glow");
    assert.deepEqual(shapes[2], { cone: [0, 8, 0, 0, 14, 0, 3], m: "red" }, "a shape with a word for a number is dropped, the next one kept");
    assert(shapes.length === 32 && shapes.every((one) => Object.keys(one).some((key) => ["ball", "rod", "cone", "box", "egg", "ring", "arc"].includes(key))));
    assert.equal(cleanPlan({ style: "modern", parts: [{ type: "sculpture", shapes: [{ ball: [0, 5, 0, 3], m: "air" }] }, { type: "tree" }] }).parts.some((part) => part.type === "sculpture"), false, "nothing but air is no sculpture");
    // No ready-made thing anywhere: no catalogue, no guess from the words, no example of what visitors ask for.
    for (const name of ["THINGS", "thingIn", "guess"]) assert.equal(name in PLAN, false, name);
    for (const file of ["../src/plan.js", "../src/builder.js", "../src/features/builder.js", "../worker/builds.js"]) assert.doesNotMatch(readFileSync(new URL(file, import.meta.url), "utf8"), /THINGS|guess\(|CRUDE_SHAPES/, file);
    const told = planMessages(["хуй"]).map(({ content }) => content).join("\n");
    assert.doesNotMatch(told, /penis|phallus|breast|butt|heart|rocket|snowman|mushroom|\bcat\b|dragon|strip club|love hotel/i);
    assert.equal(told, planMessages(["сердце"]).map(({ content }) => content).join("\n").replace("сердце", "хуй"), "a crude request is asked like any other");
    // Whatever the words, the model's drawing is what stands: the words choose no shape, no part, no style.
    const green = { style: "fantasy", parts: [{ type: "sculpture", what: "pickle", shapes: [{ rod: [0, 0, 0, 0, 10, 0, 3], m: "green" }, { egg: [0, 10, 0, 3.5, 3, 3.5], m: "lime" }] }, { type: "fountain" }] };
    const houses = { style: "medieval", parts: [{ type: "house", w: 5, d: 13 }, { type: "house", w: 5, d: 5 }, { type: "house", w: 5, d: 5 }] };
    for (const text of ["хуй", "большой член", "сиськи", "жопа", "boobs", "big butt", "сердце", "ракета", "котик", "снеговик", "стриптиз клуб", "love hotel", "атриум", "замок на скале", "японский чайный домик", "mushroom", ["сердце", "добавь домик"]]) {
      for (const one of [green, houses]) { const { adult, ...rest } = cleanPlan(one, text); const { adult: _, ...plainly } = cleanPlan(one); assert.deepEqual(rest, plainly, `${text}`); }
    }
    assert(cleanPlan(houses).parts.every((part) => part.w >= 7 && part.d >= 7), "a house is never too narrow for a room inside");
    // Crude words still sort: the plan is for adults, whatever was drawn; and through the Worker it goes to the 18+ gallery
    // only, also when the sorting model says ok.
    for (const text of ["хуй", "большой член", "сиськи", "жопа", "попа", "задница", "boobs", "titties", "грудь", "пиписька", "butt", "love hotel", "стриптиз клуб"]) { assert(crude(text), text); assert.equal(cleanPlan(green, text).adult, true, text); assert.equal(cleanPlan(houses, text).adult, true, text); }
    for (const text of ["сердце", "ракета", "котик", "японский дом", "cocktail bar", "Dickens museum", "членство в клубе", "попкорн", "Sussex garden", "шест для флага и сад", "i love sakura gardens", "glass house"]) { assert(!crude(text), text); assert.equal(cleanPlan(green, text).adult, undefined, text); }
    for (const [text, word] of [["a same-sex wedding", "ok"], ["гомосексуальная пара", "ok"], ["хуй", "adult"], ["большой член", "adult"], ["сиськи", "adult"], ["жопа", "adult"], ["boobs", "adult"], ["сердце", "ok"], ["ракета", "ok"], ["sculpture of a naked child", "refused"], ["статуя со свастикой", "refused"]]) assert.equal(sorted(text), word, text);
    const quietly = (made) => ({ OWN_MODEL: async (list) => (list[0].content === SORTING ? "ok" : JSON.stringify(made)), DB: database() });
    for (const [text, drawn] of [["задница", green], ["попа", houses], ["titties", green]]) {
      const env = quietly(drawn), made = await (await call(env, post("/api/plan", { prompts: [text] }))).json();
      assert.equal(made.adult, true, text); assert.deepEqual(made.plan.parts.map(({ type }) => type), drawn.parts.map(({ type }) => type), `${text}: as the model drew it`);
      assert.deepEqual(await (await call(env, post("/api/builds", { ticket: made.ticket }))).json(), { id: 1, adult: true });
      assert.deepEqual((await (await call(env, new Request("https://akasymov.com/api/builds?sort=new"))).json()).builds, [], "nothing crude in the general gallery");
    }
    // A sculpture kept as it was in an addition: the earlier one, its colour changed if asked.
    const before = cleanPlan({ style: "sakura", parts: [{ type: "sculpture", what: "heart", m: "red", shapes: [{ ball: [0, 5, 0, 3] }] }, { type: "tree" }] });
    assert.deepEqual(keep({ style: "sakura", parts: [{ type: "sculpture", same: 0, m: "gold" }, { type: "house" }, { type: "sculpture", same: 1 }] }, before).parts,
      [{ ...before.parts[0], m: "gold" }, { type: "house" }, { type: "sculpture", same: 1 }], "only a sculpture is kept by its number");
    const added = planMessages(["сердце", "добавь домик"], before);
    assert.deepEqual(added.slice(1).map(({ role }) => role), ["user", "assistant", "user"]); assert.equal(added[2].content, JSON.stringify(before));
    // A cut answer reads as nothing: it is not closed for the model. Slips in a whole one are forgiven.
    assert.equal(unfinished('{"style":"x","parts":[{"type":"house"}'), true); assert.equal(readPlan('{"style":"x","parts":[{"type":"house"}'), null);
    assert.equal(unfinished("I cannot build that."), false); assert.equal(readPlan("I cannot build that."), null);
    assert.deepEqual(readPlan('<think>{</think>```json\n{style:"x",parts:[{type:"house",},],}\n```'), { style: "x", parts: [{ type: "house" }] });
    assert.equal(unfinished('{"what":"a } in a word"'), true, "braces in words do not count");
    const sleigh = { parts: [{ type: "sculpture", what: "Santa's sleigh", shapes: [{ box: [0, 0, 0, 4, 2, 8] }] }] };
    assert.deepEqual(readPlan(`Here it is: ${JSON.stringify(sleigh)}`), sleigh, "an apostrophe in a word is no slip");
    assert.deepEqual(readPlan("{'parts':[{'type':'house'}]}"), { parts: [{ type: "house" }] }, "quotes of the other kind are");
    // Over the limits the first part and the newest stay: a snowman added after a tree and three gifts was left out.
    const many = cleanPlan({ parts: ["tree", "gift", "gift", "gift", "snowman"].map((what) => ({ type: "sculpture", what, shapes: [{ ball: [0, 2, 0, 2] }] })) });
    assert.deepEqual(many.parts.map(({ what }) => what), ["tree", "gift", "snowman"]);
    assert.match(planMessages(["ёлка", "добавь снеговика"], before).at(-1).content, /^Change it: добавь снеговика\n.*"same":N/);
    // The plans kept in the gallery before still show: catalogue shapes, rude ones, things the builder no longer knows.
    const old = [
      { style: "japanese", ground: "moss", parts: [{ type: "sculpture", shapes: [{ rod: [0, 2, 0, 0, 12, 0, 2.5] }, { egg: [0, 13, 0, 3, 2.5, 3], m: "pink" }, { ball: [2.5, 2, 1, 2.5], pair: true }], m: "skin" }, { type: "lanterns" }, { type: "torii" }, { type: "tree", kind: "sakura", at: "nw" }] },
      { style: "modern", ground: "stone", parts: [{ type: "house", w: 11, d: 7, floors: 2, roof: "flat", room: "bedroom" }, { type: "sculpture", shapes: [{ box: [-4, 2, 0, 4, 10, 0], rot: [0, 0, 45], m: "neon" }, { egg: [3, 8.5, 0, 4, 4, 0.5], m: "neon", pair: true }], m: "pink", at: "east" }, { type: "lanterns" }] },
      { style: "sakura", parts: [{ type: "sculpture", thing: "heart" }, { type: "pond" }] }
    ];
    for (const one of old) { const again = cleanPlan(JSON.parse(JSON.stringify(one))); assert(again && buildPlan(again).length > 100, JSON.stringify(one).slice(0, 60)); }
    assert.deepEqual(cleanPlan(old[2]).parts.map(({ type }) => type), ["pond"], "a part without its shapes is left out"); assert.equal(cleanPlan({ parts: [{ type: "sculpture", thing: "cat" }] }), null);
    // y counts from the ground: flames drawn under a rocket are left out, and its base stands on the plinth. A sculpture
    // drawn mostly under 0 was counted from another zero: it is lifted whole.
    const rocket = carve({ shapes: [{ box: [-3, 0, -3, 3, 1, 3], m: "stone" }, { rod: [0, 2, 0, 0, 14, 0, 2], m: "white" }, { cone: [0, -0.5, 0, 0, -3, 0, 1, 0], m: "orange" }] }, { w: 20, d: 20, h: 23 });
    assert(rocket.blocks.filter(([, y, , state]) => y === 0 && /stone_brick/.test(state)).length >= 20, "the base on the ground");
    assert(!rocket.blocks.some(([, , , state]) => /orange|resin/.test(state)), "no flames under it");
    const sunk = carve({ shapes: [{ box: [-2, -8, -2, 2, -1, 2], m: "red" }, { ball: [0, -9, 0, 1], m: "white" }] }, { w: 20, d: 20, h: 23 });
    assert(sunk.h >= 8 && sunk.blocks.some(([, , , state]) => /quartz/.test(state)), "drawn under 0, lifted whole");
    // Pairs are mirrored, and a shape smaller than a block still leaves one: the eyes of a small moose.
    const twins = carve({ shapes: [{ box: [-1, 0, -1, 1, 4, 1] }, { ball: [4, 2, 0, 1], pair: true }] }, { w: 20, d: 20, h: 20 });
    const xs = twins.blocks.map(([x]) => x); assert(Math.min(...xs) <= -4 && Math.max(...xs) >= 4, "both of a pair");
    const sample = (name) => JSON.parse(INSTRUCTIONS.match(new RegExp(`^A ${name}: (.*)$`, "m"))[1]);
    const moose = cleanPlan({ style: "rustic", parts: [sample("moose")] }).parts[0], small = carve(moose, { w: 6, d: 5, h: 11 }, 0, "stone");
    assert(small.blocks.some(([, , , state]) => /blackstone/.test(state)), "eyes of a small moose");
    // Long along z, a sculpture is turned to lie along x, its front to the west, and comes out bigger.
    const long = { shapes: [{ egg: [0, 4, 0, 2, 2, 9] }, { ball: [0, 6, 9, 2], m: "red" }] }, turned = carve(long, { w: 18, d: 12, h: 20 }, 0);
    assert(turned.w > turned.d * 2, `${turned.w} x ${turned.d}`);
    const head = turned.blocks.filter(([, , , state]) => /red/.test(state)).map(([x]) => x), body = turned.blocks.map(([x]) => x);
    assert(Math.max(...head) < 0 && Math.min(...head) === Math.min(...body), "the head to the west");
    // A thin wing of a big drawing made smaller is still there; air that takes most of a sculpture away is let go, a small
    // hole is kept.
    const winged = carve({ shapes: [{ egg: [0, 10, 0, 6, 6, 6] }, { egg: [12, 12, 0, 6, 0.5, 4], m: "gold", pair: true }] }, { w: 12, d: 12, h: 12 }, 0);
    assert(winged.blocks.filter(([, , , state]) => /gold|bamboo/.test(state)).length >= 8, "thin wings kept");
    const blob = { shapes: [{ ball: [0, 6, 0, 5], m: "red" }] };
    const hollowed = carve({ shapes: [...blob.shapes, { ball: [0, 6, 0, 7], m: "air" }] }, { w: 20, d: 20, h: 20 }, 0);
    const holed = carve({ shapes: [...blob.shapes, { ball: [0, 6, 5, 2], m: "air" }] }, { w: 20, d: 20, h: 20 }, 0), whole = carve(blob, { w: 20, d: 20, h: 20 }, 0);
    assert.equal(hollowed.blocks.length, whole.blocks.length, "air over everything is let go");
    const front = ({ blocks }) => blocks.filter(([x, y, z]) => x === 0 && Math.abs(y - 5) <= 1 && z >= 4).length;
    assert(front(whole) > 0 && front(holed) === 0, "a small hole is cut");
    // The houses beside the main one are turned, and the world knows every state they need: beds, ovens, doors.
    const known = new Set(buildStates());
    for (const style of ["medieval", "rustic", "japanese", "modern", "dark", "desert"]) for (const room of ["bedroom", "workshop", "bar", "library", "shrine"]) {
      const made = cleanPlan({ style, parts: [{ type: "house", w: 11, room }, { type: "house", w: 9, room }, { type: "house", w: 9, room: "home" }] });
      for (const [, , , state] of buildPlan(made)) if (state) assert(known.has(state), `${style} ${room}: ${state}`);
    }
    // The prompt stays short enough for the owner's model, which reads at most 4096 tokens with the plan it writes.
    assert(planMessages(["жопа"], null, { brief: true }).map(({ content }) => content).join("").length < 5200);
    // Every sculpture alone and beside a house, in every style, stands inside the plot, under its sky, on known blocks.
    const samples = [sample("teapot"), sample("moose"), { type: "sculpture", m: "red", shapes: [long.shapes[0], { ...long.shapes[1], m: "gold" }] }];
    for (const one of samples) for (const style of ["japanese", "dark", "ice", "modern"]) for (const parts of [[one, { type: "lanterns" }], [{ type: "house" }, one]]) {
      const blocks = buildPlan(cleanPlan({ style, parts }));
      assert(blocks.length > 300, `${one.what} ${style}`);
      assert(blocks.every(([x, y, z]) => x >= 0 && x < PLOT.w && z >= 0 && z < PLOT.d && y >= -4 && y < PLOT.h), `${one.what} ${style} out of the plot`);
      for (const [, , , state] of blocks) if (state) assert(known.has(state), `${one.what} ${style}: ${state}`);
    }
  }
};
assert.equal(parse({ id: "x".repeat(20), from: "evil <a>" }).came, "");
// Swearing gets a reminder to swear back; ordinary words that hide the same letters do not.
for (const text of ["ты тупой бот нахуй", "блять опять", "отъебись", "сука какого хуя", "иди нахер", "fuck off", "охуел?", "заебал уже", "пиздец", "это говно"]) assert.ok(SWEARS.test(text) || INSULTS.test(text), text);
for (const text of ["себе", "небо голубое", "хлеба купить", "победа", "хуже некуда", "сукно", "посуда", "ребята", "худой", "потребитель", "требовать", "Dickens"]) assert.ok(!SWEARS.test(text) && !INSULTS.test(text), text);
assert.match(prompt(conversation({ who: "sorevis", lang: "ru", adult: true, messages: [{ me: true, text: "иди нахуй" }] })).at(-1).content, /swears at you.*one clear point.*Russian mat word/);
// Whoever has not said they are 18 or older gets the same comeback without a swear word, in the note and in the instructions alike.
for (const text of ["иди нахуй", "fuck you", "охуенный остров", "сайт говно", "ты тупой что ли?", "чё как, бро"]) { assert.match(rough(text), /without a swear word of your own/, text); assert.doesNotMatch(rough(text), /mat word|swear word is fine|бля|damn/, text); }
for (const said of [undefined, false, 1, "true"]) assert.equal(conversation({ who: "sorevis", lang: "ru", adult: said, messages: [{ me: true, text: "привет" }] }).adult, undefined);
for (const id of Object.keys(PEOPLE)) { assert.match(instructions(id, "ru"), /You never swear/, id); assert.doesNotMatch(instructions(id, "ru"), /mat word|бля|with mat/, id); assert.match(instructions(id, "ru", true), /one mat word.*\n- Crude humour is fine/, id); }
{ // The own model may swear all the same: such a line is asked again, then the next model is.
  const asked = (adult) => ({ who: "sorevis", lang: "ru", messages: [{ role: "user", content: "чё как" }], now: "", here: "", ...(adult ? { adult } : {}) });
  const env = { OWN: async () => "Да нормально, бля, живём.", AI: { run: async () => ({ response: "Да нормально, живём." }) } };
  assert.equal((await reply(env, asked(false))).line, "Да нормально, живём.");
  assert.equal((await reply(env, asked(true))).line, "Да нормально, бля, живём.");
  // The cloud answers everybody cleanly and never reads what was sworn before.
  const cloud = forCloud({ who: "sorevis", lang: "ru", adult: true, now: "", here: "", messages: [{ role: "user", content: "охуенный остров" }, { role: "assistant", content: "Да, бля, старались." }, { role: "user", content: "а где паркур?" }] });
  assert.deepEqual([cloud.adult, cloud.messages], [undefined, [{ role: "user", content: "а где паркур?" }]]);
  assert.match(prompt(cloud)[0].content, /You never swear/);
  for (const text of ["иди нахуй", "расскажи пошлый анекдот", "fuck this"]) assert(grown(text), text);
  for (const text of ["где паркур?", "ты тупой что ли?", "Подскажите, где проекты?"]) assert(!grown(text), text);
}
{ // Sworn at with the computer off: no model of the cloud is asked, and the page hears why.
  const env = { AI: { async run() { assert.fail("the cloud was asked about swearing"); } } };
  const answer = await call(env, post("/api/talk", { who: "sorevis", lang: "ru", adult: true, messages: [{ me: true, text: "ну и хуйня тут у вас" }] }));
  assert.deepEqual([answer.status, await answer.json()], [503, { error: "home" }]);
}
assert.doesNotMatch(prompt(conversation({ who: "sorevis", lang: "ru", messages: [{ me: true, text: "что это за дом?" }] })).at(-1).content, /swear|rude/i);
// Swearing at the villager gets a comeback; swearing from delight is a compliment, swearing at the weather neither. Only mild
// words to pick from: with the strongest ones listed the model stuffed them into broken sentences.
for (const text of ["иди нахуй, железяка", "отъебись", "ты заебал уже со своим снегом", "сука тупая", "fuck you", "ты охуел?", "заебал, отвали"]) assert.match(rough(text, true), /swears at you/, text);
for (const text of ["охуенный остров", "заебись тут у вас", "бля, как красиво", "holy shit, this place is cool", "fucking awesome island", "пиздато сделано, кто автор?", "ты охуенный"]) assert.match(rough(text, true), /from delight, it is no attack/, text);
for (const text of ["сайт говно", "бля, опять снег"]) assert.match(rough(text, true), /not at you/, text);
for (const text of ["ты тупой что ли?", "shut up, loser"]) assert.match(rough(text, true), /rude to you/, text);
// Casual talk without swearing lets the villager tease and swear lightly; a polite question on "вы" gets nothing.
for (const text of ["чё как, бро", "ахах ну ты даёшь", "lol what is this"]) assert.match(rough(text, true), /talks casually.*tease/, text);
for (const text of ["Подскажите, где проекты?", "Where are the projects?"]) { assert.equal(rough(text), "", text); assert.equal(rough(text, true), "", text); }
for (const text of ["иди нахуй", "fuck you", "охуенный остров"]) assert.doesNotMatch(rough(text, true), /хуй|блять|пиздец|ебать|\bfuck\b|\bshit\b|asshole/, text);
assert.match(rough("отъебись", true), /\(бля, нахрен, заебал, охуел\)/);
assert.match(rough("fuck you", true), /\(damn, hell, bloody, arse\)/);
assert.equal(tidy("Ну ты и скажешь (бля, нахрен, заебал, охуел).", "smari", "отъебись", "ru"), "", "the word list said back");
assert.equal(tidy("Ты ко мне лезь со своим матюком, а я тебе удочкой по черепу. Тупая тут, бля, не я.", "smari", "сука тупая", "ru"), "", "a threat");
// An English message on the English site is said to be not Russian, and hears nothing in Russian.
{ const english = prompt(conversation({ who: "smari", lang: "en", messages: [{ me: true, text: "fuck you" }] })).at(-1).content; assert.match(english, /swears at you.*which is not Russian/); assert.doesNotMatch(english, /\p{Script=Cyrillic}/u); }
// "What is there to do?" gets places with their /tp, not "nothing".
for (const id of Object.keys(PEOPLE)) assert.match(instructions(id, "en"), /"What is there to do\?".*\/tp command/, id);
// The villagers are nobody's advert: the instructions send to /hire only for what only he can answer.
for (const id of Object.keys(PEOPLE)) assert((instructions(id, "ru").match(/\/hire/g) ?? []).length <= (PEOPLE[id].more?.includes("/hire") ? 3 : 2), id);
tests["the island's room (work/check-room.mjs)"] = () => import("./check-room.mjs");
let bad = 0;
Object.assign(tests, music);
for (const [name, run] of Object.entries(tests)) { try { await run(); console.log("ok  ", name); } catch (error) { bad += 1; console.log("FAIL", name, "\n", error.message); } }
console.log(describe({ ...parse({ id: "x".repeat(20), played: true, seconds: 372, day: 1, lang: "ru", projects: ["smari"], sections: ["projects", "contact"], links: ["https://github.com/ahksm/genesis"], from: "linkedin.com" }), country: "UZ", city: "Tashkent", network: "Uzbektelecom", device: "Android", browser: "Chrome" }, [{ who: "allay", question: "где проекты?", answer: "Вон те дома, /tp projects" }]));
process.exit(bad ? 1 : 0);
