// Checks the villagers' knowledge (src/knowledge.js): the cards are whole and safe, the lists they follow have not moved on,
// and 20 questions in Russian, English and Uzbek bring up the cards they should. Prints what comes up for each question.
// Usage: node work/npc-eval/check-knowledge.mjs [--quiet]
import { readFileSync } from "node:fs";
import { CARDS, CORE, ageOf, brief, fill, pick, score } from "../../src/knowledge.js";
import { portfolio } from "../../src/portfolio.js";

const quiet = process.argv.includes("--quiet");
const problems = [], warnings = [];
const fail = (what) => problems.push(what), warn = (what) => warnings.push(what);

// ---- The cards themselves ----
const ids = new Set();
for (const card of CARDS) {
  if (ids.has(card.id)) fail(`${card.id}: id twice`);
  ids.add(card.id);
  if (!["core", "person", "contact", "work", "skills", "project", "side", "taste", "island", "fun"].includes(card.kind)) fail(`${card.id}: kind ${card.kind}`);
  if (!card.src) fail(`${card.id}: no source`);
  if (!card.keys?.length) fail(`${card.id}: no keys`);
  for (const lang of ["en", "ru"]) {
    const text = card.text?.[lang] ?? "";
    if (!text) { fail(`${card.id}: no ${lang} text`); continue; }
    const sentences = text.split(/(?<=[.!?])\s+(?=[\p{Lu}«"/(])/u).length;
    if (sentences > 3) fail(`${card.id}/${lang}: ${sentences} sentences`);
    if (text.length > 440) fail(`${card.id}/${lang}: ${text.length} characters`);
    if (lang === "en" && /\p{Script=Cyrillic}/u.test(text.replace(/«[^»]*»|'Мне нравится'|Тихоня|Абдурахман Касымов|Петрович|В лесу родилась ёлочка/g, ""))) fail(`${card.id}/en: Cyrillic`);
  }
  for (const key of card.keys) if (key !== key.toLowerCase()) fail(`${card.id}: key "${key}" not in lower case`);
}
if (CARDS.length < 80 || CARDS.length > 200) fail(`${CARDS.length} cards, 80 to 200 wanted`);
if (CORE.length !== 2) fail(`${CORE.length} core cards`);

// What never goes into a card: where any model runs, servers and keys, private repositories, unreleased features, private
// details that the site does not publish (the legal name on sorevis.com, the support phone).
const NEVER = [/ollama|11434|localhost|qwen|gemma|workers ai|own model|своя модель|durable|cloudflare worker|\bserver(?!'s plugins| restart)|сервер(?! на livekit)(?!а)|api key|token|secret key|\.env\b|\bpasswords? (?:is|are)\b|ssh|vps\b|caddy/i,
  /jarvis|claude-memory|upwork|diordev|montix-front|moodo|kartext-tool|fayzullo|chatbot-ui|metronic|my-project-2/i,
  /qosimov|boxodir|\+998|orinapp|catalog of specialists|каталог мастеров|ai administrator|ai-администратор|sorevis biz|режим организации/i];
for (const card of CARDS) for (const lang of ["en", "ru"]) for (const pattern of NEVER) {
  const text = card.text[lang].replace(/LiveKit voice server|голосовой сервер на LiveKit|fake server restart|ложный рестарт сервера|The server's plugins|плагины сервера|server's plugins/gi, "");
  if (pattern.test(text)) fail(`${card.id}/${lang}: says ${pattern.exec(text)[0]}`);
}

// ---- The lists the cards follow ----
const watchlist = JSON.parse(readFileSync(new URL("../../data/watchlist.json", import.meta.url), "utf8"));
const watching = watchlist.filter((title) => title.status === "watching").map((title) => title.en).sort();
const card = CARDS.find((c) => c.id === "watch-now");
if (JSON.stringify([...card.watching].sort()) !== JSON.stringify(watching)) warn(`watch-now is stale: the watchlist says ${watching.join(", ")}`);
if (watchlist.length < 120) warn(`watch-what says "more than 120 titles", the watchlist has ${watchlist.length}`);
const planned = watchlist.filter((t) => t.status === "planned" && t.type === "anime").length;
if (planned < 50 || planned > 70) warn(`watch-planned says "some sixty anime", the watchlist has ${planned}`);
const playlist = JSON.parse(readFileSync(new URL("../../assets/playlist.json", import.meta.url), "utf8"));
if (playlist.tracks.length < 100) warn(`music-playlist says "more than a hundred tracks", the snapshot has ${playlist.tracks.length}`);
for (const job of portfolio.experience.filter((j) => j.dates)) {
  const name = typeof job.company === "string" ? job.company : job.company.en;
  if (!CARDS.some((c) => c.kind === "work" && c.text.en.includes(name))) fail(`no work card names ${name}`);
}
for (const project of portfolio.projects) if (!CARDS.some((c) => c.topic === project.slug && c.kind === "project")) fail(`no project card for ${project.slug}`);
const facts = readFileSync(new URL("./facts.md", import.meta.url), "utf8");
for (const c of CARDS) if (!facts.includes(`\`${c.id}\``)) fail(`facts.md does not list ${c.id}`);
if (portfolio.born !== "2005-01-05") fail("the birthday in portfolio.js changed: person-age and fun-seed say 5 January 2005");

// ---- Ages ----
const at = (iso) => new Date(iso);
for (const [iso, age] of [["2026-12-20T12:00:00Z", 21], ["2027-01-04T18:59:00Z", 21], ["2027-01-04T19:00:00Z", 22], ["2030-06-01T00:00:00Z", 25]]) {
  if (ageOf(at(iso)) !== age) fail(`age on ${iso}: ${ageOf(at(iso))}, not ${age}`);
}
const aged = fill(CARDS.find((c) => c.id === "person-age"), at("2026-12-20T12:00:00Z"));
if (!aged.text.ru.includes("ему 21 год") || !aged.text.ru.includes("исполнится 22 года") || !aged.text.en.includes("he is 21")) fail(`person-age filled wrong: ${aged.text.ru}`);
if (/\{\w+\}/.test(JSON.stringify(CARDS.map((c) => fill(c).text)))) fail("a {placeholder} is left after fill()");

// ---- 20 questions: the cards in want must be among the n that come up ----
const QUESTIONS = [
  { q: "сколько ему лет?", want: ["person-age"] },
  { q: "на чём сделан Anilay?", want: ["anilay-stack"] },
  { q: "what is Sorevis?", want: ["sorevis-what"] },
  { q: "где он работал раньше?", want: ["job-timeline"] },
  { q: "как с ним связаться?", want: ["contact-telegram"] },
  { q: "а что он сейчас смотрит?", want: ["watch-now"] },
  { q: "какую музыку он слушает", want: ["music-playlist"] },
  { q: "тут кошки есть?", want: ["cats-cafe"] },
  { q: "I'm bored, what can I do here?", want: ["how-games"] },
  { q: "u qayerda o'qiydi? universitet", want: ["person-education"] },
  { q: "расскажи про генезис", want: ["genesis-what"] },
  { q: "а что он там делал?", history: [{ me: true, text: "расскажи про Montix" }, { me: false, text: "Montix — это сервис, где ИИ делает картинки и видео." }], want: ["montix-role"] },
  { q: "что это за место?", here: { at: "inside the cinema of the watchlist, between the Montix and Anilay houses", near: ["the seats of the cinema 3 m ahead", "a film projector 5 m behind"], sees: "posters from the watchlist" }, want: ["place-cinema"] },
  { q: "can he build me a telegram bot? how much would it cost?", want: ["person-open", "services-2"] },
  { q: "who is Gary the creeper?", want: ["place-creeper"] },
  { q: "Sorevis bu nima? qanday xizmat?", want: ["sorevis-what"] },
  { q: "почему Kartext на паузе?", want: ["kartext-more"] },
  { q: "how do I fly with the wings?", want: ["place-elytra"] },
  { q: "какие языки программирования он знает? на go пишет?", want: ["skills-languages"] },
  { q: "what languages does he speak?", want: ["person-languages"] }
];
const N = 6;
for (const { q, history = [], here = null, want } of QUESTIONS) {
  const scored = score(q, history, here).filter(({ card: c }) => c.kind !== "core");
  const top = scored.slice(0, N);
  const missing = want.filter((id) => !top.some(({ card: c }) => c.id === id));
  if (missing.length) fail(`"${q}": ${missing.join(", ")} not among the first ${N}`);
  if (!quiet) {
    console.log(`\n${missing.length ? "FAIL" : "ok  "} ${q}${history.length ? `   (after: ${history.map((m) => m.text).join(" / ")})` : ""}${here ? `   (here: ${here.at})` : ""}`);
    for (const { card: c, score: s } of top) console.log(`       ${s.toFixed(1).padStart(5)}  ${c.id}${want.includes(c.id) ? "  <-" : ""}`);
  }
}
// Small talk brings up next to nothing: the core cards are enough.
for (const q of ["привет", "как дела?", "ахаха ну ты даёшь", "ok cool"]) {
  const extra = pick(q, [], null, N).length - CORE.length;
  if (extra > 2) fail(`small talk "${q}" brought ${extra} cards`);
}
// pick() gives the core first and n more at most, filled in; brief() makes lines of them.
const picked = pick("на чём сделан Sorevis?", [], null, 4, at("2026-12-20T12:00:00Z"));
if (picked.length > CORE.length + 4 || picked[0].id !== "core-who" || picked[1].id !== "core-island") fail(`pick() order: ${picked.map((c) => c.id).join(", ")}`);
if (!picked.some((c) => c.id === "sorevis-stack")) fail("pick() lost sorevis-stack");
const lines = brief(picked, "ru");
if (!lines.startsWith("- akasymov — это Абдурахман Касымов") || /\{age/.test(lines)) fail(`brief(): ${lines.slice(0, 80)}`);
const chars = (lang) => Math.max(...QUESTIONS.map(({ q, history, here }) => brief(pick(q, history, here, N), lang).length));

const kinds = Object.entries(CARDS.reduce((all, c) => ({ ...all, [c.kind]: (all[c.kind] ?? 0) + 1 }), {})).map(([k, n]) => `${k} ${n}`).join(", ");
console.log(`\n${CARDS.length} cards (${kinds}); the longest brief of the 20 questions: ${chars("ru")} characters in Russian, ${chars("en")} in English`);
for (const line of warnings) console.log(`warning: ${line}`);
if (problems.length) { console.log(`\n${problems.length} problems:\n${problems.map((p) => `- ${p}`).join("\n")}`); process.exit(1); }
console.log("all right");
