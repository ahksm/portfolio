// POST /api/talk { who, lang, visit?, now?, here?, messages: [{ me: true | false, text }] } -> { text, deeds: [[name, word?], ...], picture? }.
// now: what is going on around the visitor, [time, weather, what the one asked is doing]; here: where the visitor is,
// { at, near: [...], sees } in words (src/features/where.js); deeds: see worker/deeds.js.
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
// Snow is the island's usual weather and goes without saying: named in every note, it was in a third of the answers.
const NOW = [
  { day: "it is day", sunset: "the sun is going down", night: "it is night" }, { clear: "clear sky, no snow", snow: "", thunder: "a thunderstorm" },
  { home: "you are at your place", follow: "you go along with the visitor", stay: "you wait where the visitor told you to", away: "you have gone away and hear the visitor from afar ([come] brings you back)", lead: "you are showing the visitor the way" }
];
const HISTORY = 8, LENGTH = 300, HERE = 360; // characters of the note about the place: about 120 tokens of the 4096 of the own model

// "Where am I?" is no wish to go anywhere, yet the own model liked to add [lead projects] to its answer.
const LOOKING = /^\W*(?:где (?:я|мы)|куда (?:я|мы) попал|что (?:это|тут|здесь|рядом)|а что (?:это|тут|здесь|рядом)|where am i|where are we|what(?:'s| is) (?:this|that|here|near))[^.!?,;]{0,24}[?!.]*\s*$/i;
const sorry = (error, status) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
const plain = (text) => String(text).replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim();

/** The note about the place, checked and cut: whatever the page sends is only words, never instructions or deeds. */
export function place(here) {
  if (!here || typeof here !== "object") return "";
  const words = (value, most) => (typeof value === "string" ? plain(value).replace(/[[\]{}<>]/g, "").slice(0, most).trim() : "");
  const at = words(here.at, 160), sees = words(here.sees, 80);
  const near = (Array.isArray(here.near) ? here.near : []).slice(0, 8).map((one) => words(one, 70)).filter(Boolean);
  let note = [at && `The visitor is ${at}.`, near.length && `Near: ${near.join("; ")}.`, sees && `They look at: ${sees}.`].filter(Boolean).join(" ");
  while (note.length > HERE && near.length) { near.pop(); note = [at && `The visitor is ${at}.`, near.length && `Near: ${near.join("; ")}.`, sees && `They look at: ${sees}.`].filter(Boolean).join(" "); }
  return note.slice(0, HERE);
}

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
  return messages.at(-1)?.role === "user" ? { who: body.who, lang: body.lang === "ru" ? "ru" : "en", messages, now: NOW.map((words, i) => (Object.hasOwn(words, body.now?.[i]) ? words[body.now[i]] : null)).filter(Boolean).join(", "), here: place(body.here) } : null;
}

/** One line of chat out of what a model has written; "" if it cannot be used. */
export function tidy(text, who, question, lang) {
  // Its notes to itself come in paragraphs of their own: "(Russian, rude visitor...)" or "The visitor asks..." before the
  // answer, "Wait, let me reconsider..." after it, or the same answer twice. Only the answer stays. It also says the note
  // before the message back, "(Right now it is day... Answer in the language of the message below.)", with the message.
  let parts = String(text ?? "").replace(/<think>[\s\S]*?(<\/think>|$)/g, "").replace(/^\([^\n]*\bAnswer in the language of the message below\b[^\n]*\)[ \t]*$/gm, "")
    .split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
  const said = (part) => part.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim() === question.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  if (parts.length > 1) parts = parts.filter((part) => !/^\([^()]*\)$/.test(part) && !said(part));
  const rule = parts.findIndex((part) => /^[-*_=~—]{3,}$/.test(part)); // a second answer after a rule: "---"
  if (rule > 0) parts = parts.slice(0, rule);
  const thought = (part) => /^(?:wait\b|hmm\b|no,? wait|actually,? let me|let me (?:think|see|check|count|reconsider|rethink|re-?read|re-?do|fix|craft|write|answer|respond|reply|be|pick|figure|analy[sz]e|go with|keep|make sure|consider)\b|ok(?:ay)?,? (?:so|let me)|(?:the|this) (?:visitor|user)\b|(?:a )?(?:visitor|user)(?: on the \w+)? (?:asks|says|wants|writes|is)\b|I (?:should|need to)\b)/i.test(part.replace(/^[*_(\s]+/, ""));
  if (parts.length && thought(parts[0])) { // what comes after its last thought, if anything whole
    parts = parts.slice(parts.findLastIndex(thought) + 1);
    if (!/[.!?…)]$/.test(parts.at(-1) ?? "")) parts = [];
  } else if (parts.findIndex(thought) > 0) parts = parts.slice(0, parts.findIndex(thought));
  parts = parts.filter((part, i) => parts.indexOf(part) === i);
  // Without stage directions: *turns away*.
  let line = plain(parts.join("\n\n").replace(/(?<!\*)\*[^*\n]*\s[^*\n]*\*(?!\*)[ \t]*(?=\n|$)/g, "")).replace(/(?<!\d)[*_`#]+(?=\S)|(?<=\S)[*`]+(?!\d)/g, "");
  line = line.replace(/^\((?=[^()]*\b(?:Russian|English|visitor|user|language|answer|reply)\b)[^()]*\)\s*/i, "");
  for (const name of Object.values(PEOPLE[who].name)) {
    if (line.startsWith(`(${name})`)) line = line.slice(name.length + 2).trim();
    else if (line.startsWith(`${name}:`) || (name.includes(" ") && line.startsWith(`${name} `) && /^\p{Lu}/u.test(line.slice(name.length + 1)))) line = line.slice(name.length + 1).trim();
  }
  // Its plan for the answer said first: "Warm answer, short, cheerful, in English.", "Straight answer, no dodging."; or a
  // stage direction about the visitor before the words in quotes: "I look back at the visitor. "They ask why...""
  line = line.replace(/^(?:[^.!?:]{0,60}\b(?:short|brief|warm|cheerful|straight|easygoing|calm|dry)\b[^.!?:]{0,30}\b(?:answer|reply|response)\b[^.!?:]*|(?:an? )?[\p{L}'’ ]{0,30}\bjoke\. (?:something|nothing) [\p{L} ]{0,20})\.\s+(?=\S)/iu, "")
    .replace(/^[^"“«]*?(?:\bthe visitor\b|(?<!\p{L})(?:к|на) посетител\p{L}*)[^"“«]*?[.:]\s*["“«]([^"“”«»]+)["”»]?$/iu, "$1");
  const quoted = /^["“«]([^"“”«»]+)["”»]\s*[—–-]\s*(?:in )?(?:English|Russian)\b/i.exec(line); // "nice snow today" — English. Short reply...
  if (quoted && said(quoted[1])) return "";
  line = line.replace(/^["“«](.*)["”»]$/, "$1").replace(/\s*\p{Extended_Pictographic}\uFE0F?/gu, "");
  // Addresses that are not on the site are not to be trusted.
  line = line.replace(/https?:\/\/(www\.)?/g, "");
  if (/\p{Script=Han}|\p{Script=Hangul}/u.test(line) && !/\p{Script=Han}|\p{Script=Hangul}/u.test(question)) return "";
  // Its instructions. The headings only in capitals: "here is what you can do" is an answer.
  if (/HOW TO ANSWER|WHO YOU ARE|WHAT YOU KNOW|WHAT YOU CAN DO|LIMITS\b/.test(line) || /You play one character|in one line, with capital letters|no markdown, no emoji|Never more than 180 characters/i.test(line)) return "";
  if (/\ba visitor (?:asks|asked|says|wants|writes|is)\b|\b(?:asks|asked) for a joke\b|\bin character\b/i.test(line)) return ""; // it tells itself the scene: "A plumber villager... A visitor asks for a joke."
  line = line.replace(/\s*Answer in the language of the [^.]*\.?/gi, " ").replace(/ {2,}/g, " ").trim(); // the note before the message, said again
  // It thinks aloud, or says the question again and starts anew: what came before that can stay.
  const aloud = [/\b(?:let me (?:think|reconsider|redo|rethink|fix)|(?:wait|hmm|actually),? let me|(?:the|this) (?:visitor|user) (?:says|said|asks|asked|wants|is)|I should|so the (?:natural )?(?:response|answer))\b|\blet me (?:check|count)[:.…]|\bthat'?s (?:one|two|three) (?:short )?sentences?\b|\bfits (?:the )?character\b|\bno brackets needed\b|\b(?:the character limit is|under) 180 characters|\btoo long\. (?:trim|shorter|cut)\b|(?<!\p{L})(?:нужно ответить|ответ должен)(?!\p{L})/iu.exec(line)?.index ?? -1, question.length > 10 ? line.indexOf(question, 12) : -1].filter((at) => at >= 0);
  if (aloud.length) line = line.slice(0, Math.min(...aloud)).trim().replace(/^["“«]([^"“”«»]*)["”»]$/, "$1");
  if (!/[.!?…)]$/.test(line) && aloud.length) line = line.slice(0, Math.max(...[".", "!", "?"].map((mark) => line.lastIndexOf(mark))) + 1);
  if (/^(?:(?:the|this) )?(?:visitor|user)\b|^(?:визит[её]р|посетитель (?:задаёт|спрашивает|пишет|говорит|хочет))(?!\p{L})/iu.test(line)) return "";
  if (/^\([^()]*\)$/.test(line) || (question.length > 10 && said(line))) return ""; // only a stage direction, or the question said back
  if (!/\p{L}/u.test(line.replace(/(^|\s)\/[a-z]+( [a-z_]+)?|\S*\d\S*/g, ""))) return ""; // no word at all: "/timestamp: 2026-01-26T09:14:22Z"
  // In another language than the question.
  const words = line.replace(/(^|\s)\/[a-z]+( [a-z_]+)?/g, ""), russian = /\p{Script=Cyrillic}{2}/u;
  if (russian.test(question) ? !russian.test(words) && (words.match(/(?<![\p{L}])[a-z]{2,}/gu) ?? []).length > 2 : lang === "en" && russian.test(words)) return "";
  // A Russian answer with an English sentence glued on, "Ёлка слева.Snow is falling.": that sentence goes.
  const english = (sentence) => !russian.test(sentence) && (sentence.replace(/(^|\s)\/[a-z]+( [a-z_]+)?|@\w+/g, "").match(/[a-z]{2,}/gi) ?? []).length > 2;
  if (russian.test(question)) line = line.split(/(?<=[.!?…])(?=\s*\p{Lu})/u).filter((sentence) => !english(sentence)).join("").trim();
  // English words inside the Russian, "на froze thaw", "уlicе": the small model lost its language, it is asked again.
  const latin = line.replace(/(^|\s)\/[a-z]+( [a-z_]+)?|@\w+|\b(?:[\w-]+\.)+[a-z]{2,}(?:\/\S*)?/g, " ");
  if (russian.test(question) && (/(?=[\p{L}'’]*\p{Script=Cyrillic})(?=[\p{L}'’]*\p{Script=Latin})[\p{L}'’]+/u.test(latin)
    || (latin.match(/(?<![\p{L}-])[a-z][a-z']+(?![\p{L}-])/gu) ?? []).some((word) => !["smari", "email", "github", "akasymov", "itskasy"].includes(word)))) return "";
  if (line.length > 320) { const end = Math.max(...[".", "!", "?"].map((mark) => line.lastIndexOf(mark, 300))); line = end > 80 ? line.slice(0, end + 1) : `${line.slice(0, 300)}…`; }
  return line;
}

// The language rule once more right before the words: the own model, small as it is, answered English in Russian.
// Swearing and insults. A small model answers them politely whatever the instructions say, unless the message itself
// carries a reminder. Prefixed forms of the root «еб» are listed one by one: «себе», «небо», «хлеба» must not count.
export const SWEARS = /(?<!\p{L})(?:(?:за|от[ъь]|по|у|вы|на|до|пере|при|разъ|съ|подъ|въ)?[её]б(?!\p{L}{0,1}(?:ед|ер))|о?ху[йеёяию]|пизд|бля|сук[аи]?(?!\p{L})|сучк|нах(?:ер|рен|уй)|муда[кч]|мудил|долбо|говн|гавн|дерьм|fuck|shit|bitch|asshole|cunt|dick(?!\p{L}))/iu;
export const INSULTS = /(?<!\p{L})(?:туп(?:ой|ая|ое|ица|ые)|дебил|идиот|урод|придур|дурак|дура(?!\p{L})|бесполезн|никчёмн|никчемн|отвали|заткнись|stupid|idiot|useless|dumb|moron|shut up|loser)/iu;
// The words of mat are named only for Russian: named to an English swearer they turned the answer Russian. Short, because
// a relaxed villager left to himself answered an insult with a calm paragraph.
const rough = (text) => SWEARS.test(text) ? `The visitor swears at you. Swear back in one or two short sentences, with one or two strong swear words of your own aimed at them (${/\p{Script=Cyrillic}/u.test(text) ? "Russian mat: хуй, нахуй, блять, пиздец, ебать" : "fuck, shit, asshole"}), sharper and smarter than theirs, no threats.` : INSULTS.test(text) ? "The visitor is rude to you: hit back in one or two short sentences, just as hard and smarter, a strong word of your own included." : "";
// The own model answered English insults in Russian more often than not: a message without Cyrillic on the English site says so outright.
const tongue = (text, lang) => (lang === "en" && !/\p{Script=Cyrillic}/u.test(text) ? "Answer in the language of the message below, which is not Russian." : "Answer in the language of the message below.");
const note = (now, here, text, lang) => [now && `Right now ${now}.`, here, rough(text), tongue(text, lang)].filter(Boolean).join(" ");
export const prompt = ({ who, lang, messages, now, here }) => [{ role: "system", content: instructions(who, lang) }, ...messages.slice(0, -1), { role: "user", content: `(${note(now, here, messages.at(-1).content, lang)})\n${messages.at(-1).content}` }];

async function ask(env, model, talk, again = model === OWN) { // the own one is quick and free: it may try twice
  let said;
  if (model === OWN) said = await env.OWN(prompt(talk));
  else {
    const result = await env.AI.run(model, { messages: prompt(talk), max_completion_tokens: 220, temperature: 0.8, chat_template_kwargs: { enable_thinking: false } });
    said = result?.choices?.[0]?.message?.content ?? result?.response;
  }
  const { text, deeds: all } = deedsIn(String(said ?? "").replace(/<think>[\s\S]*?(<\/think>|$)/g, ""), talk.who);
  const deeds = LOOKING.test(talk.messages.at(-1).content) ? all.filter(([name]) => name !== "lead" && name !== "tp") : all;
  const line = tidy(text, talk.who, talk.messages.at(-1).content, talk.lang) || (deeds.length && !text.trim() ? "…" : ""); // a deed may do without words
  if (!line && again) return ask(env, model, talk, false);
  if (!line) throw new Error(`${model}: nothing usable`);
  return { line, deeds, model };
}

const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

/** The first good result of run(model). They are asked one after the other: the next one as soon as the one before has
 * failed or takes too long. Also for other questions than talk (the plans of the builder, worker/builds.js). */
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
/** The first good answer to a talk. */
export const reply = (env, talk, options) => first(env, (model) => ask(env, model, talk), options);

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

// The names of the models, for worker/builds.js and worker/nick.js.
export const MODELS = { own: OWN, qwen: QWEN, gemma: GEMMA };
