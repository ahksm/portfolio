// POST /api/talk { who, lang, visit?, messages: [{ me: true | false, text }] } -> { text }.
// A villager answers through Workers AI. Qwen speaks the better Russian but is often busy, so
// after a few seconds Gemma is asked too and the first good answer wins. Whatever goes wrong is
// answered with an error, and the page falls back to its own lines.
import { PEOPLE, instructions } from "./people.js";

const QWEN = "@cf/qwen/qwen3.8-27b", GEMMA = "@cf/google/gemma-4-26b-a4b-it";
// Both models together stay below the free 10,000 neurons a day: a reply costs about 70 with Qwen and 14 with Gemma.
const DAILY = { qwen: 80, all: 360, visit: 60 };
const PATIENCE = 4500, LIMIT = 13000; // ms: before Gemma is asked as well; before the visitor hears nothing more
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
  return messages.at(-1)?.role === "user" ? { who: body.who, lang: body.lang === "ru" ? "ru" : "en", messages } : null;
}

/** One line of chat out of what a model has written; "" if it cannot be used. */
export function tidy(text, who, question) {
  let line = plain(String(text ?? "").replace(/<think>[\s\S]*?(<\/think>|$)/g, "")).replace(/[*_`#]+(?=\S)|(?<=\S)[*`]+/g, "");
  for (const name of Object.values(PEOPLE[who].name)) if (line.startsWith(`${name}:`)) line = line.slice(name.length + 1).trim();
  line = line.replace(/^["“«](.*)["”»]$/, "$1").replace(/\s*\p{Extended_Pictographic}\uFE0F?/gu, "");
  // Addresses that are not on the site are not to be trusted.
  line = line.replace(/https?:\/\/(www\.)?/g, "");
  if (/\p{Script=Han}|\p{Script=Hangul}/u.test(line) && !/\p{Script=Han}|\p{Script=Hangul}/u.test(question)) return "";
  if (/HOW TO ANSWER|WHAT YOU KNOW|LIMITS\b|You play one character/i.test(line)) return ""; // its instructions
  if (line.length > 320) { const end = Math.max(...[".", "!", "?"].map((mark) => line.lastIndexOf(mark, 300))); line = end > 80 ? line.slice(0, end + 1) : `${line.slice(0, 300)}…`; }
  return line;
}

async function ask(env, model, { who, lang, messages }) {
  const result = await env.AI.run(model, {
    messages: [{ role: "system", content: instructions(who, lang) }, ...messages],
    max_completion_tokens: 220, temperature: 0.6, chat_template_kwargs: { enable_thinking: false }
  });
  const line = tidy(result?.choices?.[0]?.message?.content ?? result?.response, who, messages.at(-1).content);
  if (!line) throw new Error(`${model}: nothing usable`);
  return { line, model };
}

const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

/** The first good answer of the two; qwen: false if its share of the day is used up. */
export async function reply(env, talk, { qwen = true, patience = PATIENCE, limit = LIMIT } = {}) {
  let hurry, answered = false;
  const refused = new Promise((done) => { hurry = done; });
  const first = qwen ? ask(env, QWEN, talk).then((said) => { answered = true; return said; }) : Promise.reject(new Error("the day's share of Qwen is used up"));
  first.catch(() => hurry());
  const second = Promise.race([wait(patience), refused]).then(() => { if (answered) throw new Error("not needed"); return ask(env, GEMMA, talk); });
  return Promise.race([Promise.any([first, second]), wait(limit).then(() => { throw new Error("too slow"); })]);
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
  const used = await env.DB?.prepare("SELECT COUNT(*) AS \"all\", SUM(model = 'qwen') AS qwen, SUM(visit = ?) AS visit FROM talks WHERE at >= ?").bind(visit, day).first()
    .catch((error) => { console.warn("talk:", error.message); return null; });
  if (used?.all >= DAILY.all || used?.visit >= DAILY.visit) return sorry("enough for today", 429);

  const started = Date.now();
  let said;
  try { said = await reply(env, asked, { qwen: !(used?.qwen >= DAILY.qwen) }); }
  catch (error) {
    console.warn("talk:", error.errors?.map((e) => e.message).join("; ") ?? error.message);
    return sorry("nobody answers", 503);
  }
  if (env.DB) ctx.waitUntil(env.DB.prepare("INSERT INTO talks (visit, at, who, question, answer, model, ms) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(visit, started, asked.who, asked.messages.at(-1).content, said.line, said.model === QWEN ? "qwen" : "gemma", Date.now() - started).run()
    .catch((error) => console.warn("talk:", error.message)));
  return Response.json({ text: said.line }, { headers: { "Cache-Control": "no-store" } });
}
