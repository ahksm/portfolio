// Tries the Worker's talk, visits, playlist, the owner's signed pages, the watchlist suggestions and what the AI makes of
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
import { APIS, FRESH, RETRY, newest, slim, stored } from "../worker/playlist.js";
import { PLAYLIST_CRON } from "../worker/index.js";
import { INSULTS, SWEARS, conversation, place, prompt, reply, rough, tidy } from "../worker/talk.js";
import { describe, parse } from "../worker/visits.js";
import { clean } from "../worker/watch.js";
import { requests } from "../worker/builds.js";
import { SORTING, never, rating as sorted, verdict as sorting } from "../src/plan.js";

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
// The owner's model on its line (worker/own.js), as the Worker sees it: answer(messages) -> its text.
const line = (answer) => ({ waitUntil() {}, exports: { OwnModel: { getByName: () => ({ fetch: async (url, { body }) => new Response(await answer(JSON.parse(body))) }) } } });
async function callWith(env, request, ctx = {}) { const waits = [], answer = await worker.fetch(request, env, { ...ctx, waitUntil: (p) => waits.push(p) }); await Promise.all(waits); return answer; }
const scoresOf = async (env, query = "") => (await (await call(env, new Request(`https://akasymov.com/api/scores${query}`))).json());

// A real answer of Yandex Music, cut short and without the account of the owner (work/fixtures/).
const SAMPLE = JSON.parse(readFileSync(new URL("./fixtures/yandex-playlist.json", import.meta.url), "utf8"));
// The data centre's cache of a Worker: answers kept as they were put.
const edgeCache = () => { const kept = new Map(); return { async match(key) { return kept.get(String(key))?.clone(); }, async put(key, response) { kept.set(String(key), response.clone()); } }; };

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
      // The cron of the playlist only renews the playlist.
      reply = () => Response.json(SAMPLE); const waits = [];
      await worker.scheduled({ cron: PLAYLIST_CRON }, { DB: db }, { waitUntil: (p) => waits.push(p) }); await Promise.all(waits);
      assert.equal(waits.length, 1);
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
      for (const [name, says] of [["Nice_2", /уже у другого/], ["a", /от 2 до 16/i], ["x<b>", /от 2 до 16/i], ["Admin_7", /занят сервером/], ["Nigga_1", /не пропускает/], ["Troll_1", /и так его/]]) {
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
    assert.deepEqual(await classify({ AI, OWN: () => new Promise(() => {}) }, "Kind_Kate", { patience: 10 }), { rated: "adult", by: "qwen", said: "adult" }, "a slow line is not waited out");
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
    assert.deepEqual((await scoresOf(env)).parkour, [["Rude_Rick", 900]], "shown as the list says while the model is asked");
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
      assert.deepEqual((await scoresOf(env)).parkour, [["Player 18+ #" + tag, 900, { tag, adult: true }], ["Ann_1", 950], ["Kill_Them", 1000]], "until it is asked, the list decides");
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
      // A name from before is asked about for the message.
      env.DB.db.prepare("INSERT INTO players (id, name, same, created, seen) VALUES (?, 'Old_Kate', 'oldkate', 1, 1)").run(idOf("f".repeat(32)));
      env.AI = judge({ Old_Kate: "adult" });
      await call(env, post("/api/visit", { id: "m".repeat(20), played: true, seconds: 40, day: 1, lang: "ru" }, { Cookie: `player=${"f".repeat(32)}` }));
      assert.match(sent.filter(([method]) => method === "sendMessage").at(-1)[1].text, /Old_Kate \(18\+\) на сайте/);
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
      assert.deepEqual(Object.keys(buttons), ["Убрать", "В 18+"]);
      const [shown, html] = await page(await call(env, open(buttons["В 18+"])));
      assert.equal(shown, 200); assert.match(html, /<form method="post"/); assert.equal(db.prepare("SELECT adult FROM builds WHERE id = 1").get().adult, 0, "opening changes nothing");
      await call(env, open(buttons["В 18+"], {}));
      assert.equal(db.prepare("SELECT adult FROM builds WHERE id = 1").get().adult, 1);
      assert.deepEqual((await (await call(env, new Request("https://akasymov.com/api/builds?adult=1"))).json()).builds.map(({ id }) => id), [1]);
      assert.equal((await call(env, open(buttons["Убрать"], {}, { Origin: "https://evil.example" }))).status, 403);
      await call(env, open(buttons["Убрать"], {}));
      assert.equal(db.prepare("SELECT COUNT(*) AS n FROM builds").get().n, 0);
      assert.equal((await call(env, new Request("https://akasymov.com/api/builds/1"))).status, 404);
      assert.equal((await page(await call(env, open(buttons["Убрать"]))))[0], 404, "gone is gone");
      const forged = new URL(buttons["Убрать"]); forged.searchParams.set("id", "2");
      assert.equal((await call(env, open(forged.href))).status, 403, "the id is signed");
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
    for (const [said, word] of [["ok", "ok"], ["Adult.", "adult"], ["**refused**", "refused"], ["Answer: adult", "adult"], ["<think>hm</think>OK", "ok"], ["Отказ", "refused"], ["18+", "adult"]]) assert.equal(sorting(said), word, said);
    for (const said of ["", "{\"adult\":false}", "I think this request is perfectly fine for everyone to see, ok?", "maybe"]) assert.equal(sorting(said), null, said);
    for (const [text, word] of [["японский чайный домик", "ok"], ["Temple of Isis", "ok"], ["замок из хуёв", "adult"], ["детский сад с голыми", "refused"], ["флаг ИГИЛ", "refused"]]) assert.equal(sorted(text), word, text);
    assert(never("teen nude beach") && never("свастика") && !never("детский сад") && !never("голая скала"));
  }
};
assert.equal(parse({ id: "x".repeat(20), from: "evil <a>" }).came, "");
// Swearing gets a reminder to swear back; ordinary words that hide the same letters do not.
for (const text of ["ты тупой бот нахуй", "блять опять", "отъебись", "сука какого хуя", "иди нахер", "fuck off", "охуел?", "заебал уже", "пиздец", "это говно"]) assert.ok(SWEARS.test(text) || INSULTS.test(text), text);
for (const text of ["себе", "небо голубое", "хлеба купить", "победа", "хуже некуда", "сукно", "посуда", "ребята", "худой", "потребитель", "требовать", "Dickens"]) assert.ok(!SWEARS.test(text) && !INSULTS.test(text), text);
assert.match(prompt(conversation({ who: "sorevis", lang: "ru", messages: [{ me: true, text: "иди нахуй" }] })).at(-1).content, /swears at you.*one clear point.*Russian mat word/);
assert.doesNotMatch(prompt(conversation({ who: "sorevis", lang: "ru", messages: [{ me: true, text: "что это за дом?" }] })).at(-1).content, /swear|rude/i);
// Swearing at the villager gets a comeback; swearing from delight is a compliment, swearing at the weather neither. Only mild
// words to pick from: with the strongest ones listed the model stuffed them into broken sentences.
for (const text of ["иди нахуй, железяка", "отъебись", "ты заебал уже со своим снегом", "сука тупая", "fuck you", "ты охуел?", "заебал, отвали"]) assert.match(rough(text), /swears at you/, text);
for (const text of ["охуенный остров", "заебись тут у вас", "бля, как красиво", "holy shit, this place is cool", "fucking awesome island", "пиздато сделано, кто автор?", "ты охуенный"]) assert.match(rough(text), /from delight, it is no attack/, text);
for (const text of ["сайт говно", "бля, опять снег"]) assert.match(rough(text), /not at you/, text);
for (const text of ["ты тупой что ли?", "shut up, loser"]) assert.match(rough(text), /rude to you/, text);
for (const text of ["иди нахуй", "fuck you", "охуенный остров"]) assert.doesNotMatch(rough(text), /хуй|блять|пиздец|ебать|\bfuck\b|\bshit\b|asshole/, text);
assert.match(rough("отъебись"), /\(бля, хрен, нахрена, заебал\)/);
assert.match(rough("fuck you"), /\(damn, hell, bloody, arse\)/);
assert.equal(tidy("Ну ты и скажешь (бля, хрен, нахрена, заебал).", "smari", "отъебись", "ru"), "", "the word list said back");
assert.equal(tidy("Ты ко мне лезь со своим матюком, а я тебе удочкой по черепу. Тупая тут, бля, не я.", "smari", "сука тупая", "ru"), "", "a threat");
// An English message on the English site is said to be not Russian, and hears nothing in Russian.
{ const english = prompt(conversation({ who: "smari", lang: "en", messages: [{ me: true, text: "fuck you" }] })).at(-1).content; assert.match(english, /swears at you.*which is not Russian/); assert.doesNotMatch(english, /\p{Script=Cyrillic}/u); }
// "What is there to do?" gets places with their /tp, not "nothing".
for (const id of Object.keys(PEOPLE)) assert.match(instructions(id, "en"), /"What is there to do\?".*\/tp command/, id);
// The villagers are nobody's advert: the instructions send to /hire only for what only he can answer.
for (const id of Object.keys(PEOPLE)) assert((instructions(id, "ru").match(/\/hire/g) ?? []).length <= (PEOPLE[id].more?.includes("/hire") ? 3 : 2), id);
let bad = 0;
for (const [name, run] of Object.entries(tests)) { try { await run(); console.log("ok  ", name); } catch (error) { bad += 1; console.log("FAIL", name, "\n", error.message); } }
console.log(describe({ ...parse({ id: "x".repeat(20), played: true, seconds: 372, day: 1, lang: "ru", projects: ["smari"], sections: ["projects", "contact"], links: ["https://github.com/ahksm/genesis"], from: "linkedin.com" }), country: "UZ", city: "Tashkent", network: "Uzbektelecom", device: "Android", browser: "Chrome" }, [{ who: "allay", question: "где проекты?", answer: "Вон те дома, /tp projects" }]));
process.exit(bad ? 1 : 0);
