// POST /api/talk { who, lang, visit?, now?, messages: [{ me: true | false, text }] } -> { text, deeds: [[name, word?], ...], picture? }.
// now: what is going on around the visitor, [time, weather, what the one asked is doing]; deeds: see worker/deeds.js.
// A villager answers through a model of akasymov's own (worker/own.js) if its computer is on the line, else through Workers AI:
// Qwen speaks the better Russian but is often busy, so after a few seconds Gemma is asked too. The first good answer wins.
// Whatever goes wrong is answered with an error, and the page falls back to its own lines.
import { deedsIn, written } from "./deeds.js";
import { own } from "./own.js";
import { PEOPLE, instructions } from "./people.js";

const OWN = "own", QWEN = "@cf/qwen/qwen3.8-27b", GEMMA = "@cf/google/gemma-4-26b-a4b-it";
// Qwen and Gemma together stay below the free 10,000 neurons a day: a reply costs about 125 with Qwen and 27 with Gemma.
const DAILY = { qwen: 40, cloud: 200, all: 1500, visit: 120 };
const PATIENCE = 4500, LIMIT = 13000; // ms: before Gemma is asked as well; before the visitor hears nothing more
const NOW = [
  { day: "it is day", sunset: "the sun is going down", night: "it is night" }, { clear: "clear sky", snow: "it snows", thunder: "a thunderstorm" },
  { home: "you are at your place", follow: "you go along with the visitor", stay: "you wait where the visitor told you to", away: "you have gone away and hear the visitor from afar ([come] brings you back)", lead: "you are showing the visitor the way" }
];
const HISTORY = 8, LENGTH = 300;

const sorry = (error, status) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
const plain = (text) => String(text).replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim();

/** Reads the conversation out of the request; null if it is not one. */
export function conversation(body) {
  if (!body || !Object.hasOwn(PEOPLE, body.who) || !Array.isArray(body.messages)) return null;
  const messages = [];
  for (const { me, text } of body.messages.slice(-HISTORY).filter((m) => typeof m?.text === "string")) {
    const content = plain(text).slice(0, LENGTH), role = me ? "user" : "assistant";
    if (!content || (!messages.length && role === "assistant")) continue;
    if (messages.at(-1)?.role === role) messages.at(-1).content = `${messages.at(-1).content} ${content}`.slice(-LENGTH);
    else messages.push({ role, content });
  }
  return messages.at(-1)?.role === "user" ? { who: body.who, lang: body.lang === "ru" ? "ru" : "en", messages, now: NOW.map((words, i) => (Object.hasOwn(words, body.now?.[i]) ? words[body.now[i]] : null)).filter(Boolean).join(", ") } : null;
}

/** One line of chat out of what a model has written; "" if it cannot be used. */
export function tidy(text, who, question, lang) {
  // Without what it has thought and without stage directions: *turns away*.
  let line = plain(String(text ?? "").replace(/<think>[\s\S]*?(<\/think>|$)/g, "").replace(/(?<!\*)\*[^*\n]*\s[^*\n]*\*(?!\*)[ \t]*(?=\n|$)/g, "")).replace(/(?<!\d)[*_`#]+(?=\S)|(?<=\S)[*`]+(?!\d)/g, "");
  for (const name of Object.values(PEOPLE[who].name)) if (line.startsWith(`${name}:`)) line = line.slice(name.length + 1).trim();
  line = line.replace(/^["“«](.*)["”»]$/, "$1").replace(/\s*\p{Extended_Pictographic}\uFE0F?/gu, "");
  // Addresses that are not on the site are not to be trusted.
  line = line.replace(/https?:\/\/(www\.)?/g, "");
  if (/\p{Script=Han}|\p{Script=Hangul}/u.test(line) && !/\p{Script=Han}|\p{Script=Hangul}/u.test(question)) return "";
  if (/HOW TO ANSWER|WHAT YOU KNOW|WHAT YOU CAN DO|LIMITS\b|You play one character/i.test(line)) return ""; // its instructions
  // It thinks aloud, or says the question again and starts anew: what came before that can stay.
  const aloud = [/\b(?:let me think|(?:the|this) (?:visitor|user) (?:says|said|asks|asked|wants|is)|I should|so the (?:natural )?(?:response|answer))\b/i.exec(line)?.index ?? -1, question.length > 10 ? line.indexOf(question, 12) : -1].filter((at) => at >= 0);
  if (aloud.length) line = line.slice(0, Math.min(...aloud)).trim();
  if (!/[.!?…)]$/.test(line) && aloud.length) line = line.slice(0, Math.max(...[".", "!", "?"].map((mark) => line.lastIndexOf(mark))) + 1);
  if (/^(the|this) (visitor|user)\b/i.test(line)) return "";
  // In another language than the question.
  const words = line.replace(/(^|\s)\/[a-z]+( [a-z_]+)?/g, ""), russian = /\p{Script=Cyrillic}{2}/u;
  if (russian.test(question) ? !russian.test(words) && (words.match(/(?<![\p{L}])[a-z]{2,}/gu) ?? []).length > 2 : lang === "en" && russian.test(words)) return "";
  if (line.length > 320) { const end = Math.max(...[".", "!", "?"].map((mark) => line.lastIndexOf(mark, 300))); line = end > 80 ? line.slice(0, end + 1) : `${line.slice(0, 300)}…`; }
  return line;
}

const prompt = ({ who, lang, messages, now }) => [{ role: "system", content: instructions(who, lang) }, ...messages.slice(0, -1), { role: "user", content: `${now ? `(Right now ${now}.)\n` : ""}${messages.at(-1).content}` }];

async function ask(env, model, talk, again = model === OWN) { // the own one is quick and free: it may try twice
  let said;
  if (model === OWN) said = await env.OWN(prompt(talk));
  else {
    const result = await env.AI.run(model, { messages: prompt(talk), max_completion_tokens: 220, temperature: 0.8, chat_template_kwargs: { enable_thinking: false } });
    said = result?.choices?.[0]?.message?.content ?? result?.response;
  }
  const { text, deeds } = deedsIn(String(said ?? "").replace(/<think>[\s\S]*?(<\/think>|$)/g, ""), talk.who);
  const line = tidy(text, talk.who, talk.messages.at(-1).content, talk.lang) || (deeds.length && !text.trim() ? "…" : ""); // a deed may do without words
  if (!line && again) return ask(env, model, talk, false);
  if (!line) throw new Error(`${model}: nothing usable`);
  return { line, deeds, model };
}

const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

/** The first good answer. They are asked one after the other: the next one as soon as the one before has failed or takes too long. */
export async function reply(env, talk, { qwen = true, gemma = true, patience = PATIENCE, limit = LIMIT } = {}) {
  const models = [env.OWN && OWN, qwen && QWEN, gemma && GEMMA].filter(Boolean), answers = [];
  let answered = false, turn = Promise.resolve();
  for (const model of models) {
    const before = turn;
    const answer = before.then(() => { if (answered) throw new Error("not needed"); return ask(env, model, talk); }).then((said) => { answered = true; return said; });
    answers.push(answer);
    turn = Promise.race([before.then(() => wait(patience)), answer.catch(() => {})]);
  }
  return Promise.race([Promise.any(answers), wait(limit).then(() => { throw new Error("too slow"); })]);
}

export async function talk(request, env, ctx) {
  const address = request.headers.get("CF-Connecting-IP") ?? "nobody";
  if (env.TALK_LIMIT && !(await env.TALK_LIMIT.limit({ key: address })).success) return sorry("slow down", 429);
  let body = null;
  try { body = await request.json(); } catch { /* answered below */ }
  const asked = conversation(body);
  if (!asked) return sorry("not a conversation", 400);
  const visit = /^[\w-]{16,40}$/.test(body.visit) ? body.visit : null;

  const day = new Date().setUTCHours(0, 0, 0, 0); // the free share is counted by UTC days
  const used = await env.DB?.prepare("SELECT COUNT(*) AS \"all\", SUM(model = 'qwen') AS qwen, SUM(model <> 'own') AS cloud, SUM(visit = ?) AS visit FROM talks WHERE at >= ?").bind(visit, day).first()
    .catch((error) => { console.warn("talk:", error.message); return null; });
  if (used?.all >= DAILY.all || used?.visit >= DAILY.visit) return sorry("enough for today", 429);

  const started = Date.now();
  let said;
  try { said = await reply({ AI: env.AI, OWN: own(env, ctx) }, asked, { qwen: !(used?.qwen >= DAILY.qwen || used?.cloud >= DAILY.cloud), gemma: !(used?.cloud >= DAILY.cloud) }); }
  catch (error) {
    console.warn("talk:", error.errors?.map((e) => e.message).join("; ") ?? error.message);
    return sorry("nobody answers", 503);
  }
  if (env.DB) ctx.waitUntil(env.DB.prepare("INSERT INTO talks (visit, at, who, question, answer, model, ms) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(visit, started, asked.who, asked.messages.at(-1).content, said.line + written(said.deeds), { [OWN]: "own", [QWEN]: "qwen", [GEMMA]: "gemma" }[said.model], Date.now() - started).run()
    .catch((error) => console.warn("talk:", error.message)));
  return Response.json({ text: said.line, deeds: said.deeds }, { headers: { "Cache-Control": "no-store" } });
}

// ---------- For other questions than talk: the plans of the builder (worker/builds.js) ----------

export const MODELS = { own: OWN, qwen: QWEN, gemma: GEMMA };
/** The first good result of run(model), asking the models in the same order and the same way as reply() does. */
export async function first(env, run, { qwen = true, gemma = true, patience = PATIENCE, limit = LIMIT } = {}) {
  const models = [env.OWN && OWN, qwen && QWEN, gemma && GEMMA].filter(Boolean), answers = [];
  let answered = false, turn = Promise.resolve();
  for (const model of models) {
    const before = turn;
    const answer = before.then(() => { if (answered) throw new Error("not needed"); return run(model); }).then((made) => { answered = true; return made; });
    answers.push(answer);
    turn = Promise.race([before.then(() => wait(patience)), answer.catch(() => {})]);
  }
  return Promise.race([Promise.any(answers), wait(limit).then(() => { throw new Error("too slow"); })]);
}
