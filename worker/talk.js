// POST /api/talk { who, lang, visit?, now?, here?, messages: [{ me: true | false, text }] } -> { text, deeds: [[name, word?], ...], picture? }.
// now: what is going on around the visitor, [time, weather, what the one asked is doing]; here: where the visitor is,
// { at, near: [...], sees } in words (src/features/where.js); deeds: see worker/deeds.js.
// A villager answers through a model of akasymov's own (worker/own.js) if its computer is on the line, else through Workers AI:
// Qwen speaks the better Russian but is often busy, so after a few seconds Gemma is asked too. The first good answer wins.
// Whatever goes wrong is answered with an error, and the page falls back to its own lines.
import { deedsIn, written } from "./deeds.js";
import { own } from "./own.js";
import { PEOPLE, instructions } from "./people.js";
import { crude } from "../src/plan.js";
import { portfolio } from "../src/portfolio.js";

const OWN = "own", QWEN = "@cf/qwen/qwen3.8-27b", GEMMA = "@cf/google/gemma-4-26b-a4b-it";
// Qwen and Gemma together stay below the free 10,000 neurons a day: a reply costs about 155 with Qwen and 32 with Gemma.
const DAILY = { qwen: 40, cloud: 200, all: 1500, visit: 120 };
// ms: before Gemma is asked as well; before the visitor hears nothing more (the page waits 33 s, src/features/talk.js);
// the own model alone, before the cloud is asked (the computer drops a question it cannot answer in time, worker/own.js)
const PATIENCE = 4500, LIMIT = 30000, OWN_ALONE = 20000;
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
  return messages.at(-1)?.role === "user" ? { who: body.who, lang: body.lang === "ru" ? "ru" : "en", messages, now: NOW.map((words, i) => (Object.hasOwn(words, body.now?.[i]) ? words[body.now[i]] : null)).filter(Boolean).join(", "), here: place(body.here), ...(body.adult === true ? { adult: true } : {}) } : null;
}

// What the model says about its own answer when it thinks aloud.
const META = /\b(?:(?:the|this) (?:visitor|user)|visitors? (?:asks|says|wants|writes|swears|is (?:asking|rude|swearing|saying|being|greeting))|answer|reply|respond|response|in character|the (?:line|message|note|instructions|rules|question|character)|sentences?\b|characters\b|brackets|Russian|English|let me (?:think|see|check|count|reconsider|rethink|re-?read|re-?do|fix|craft|write|answer|respond|reply|pick|figure|analy[sz]e|go with|keep|make sure|consider|refine))\b|:\s*$/i;
// Latin words that belong in a Russian line: the names of his tools and of the sites the bot takes links from. Any other
// lowercase English word in a Russian answer is the small model losing its language ("трубу на froze thaw").
const LATIN = new Set([...portfolio.projects.flatMap(({ tags }) => [].concat(tags?.en ?? tags ?? [])).join(" ").toLowerCase().matchAll(/[a-z][a-z']+/g)].map(([word]) => word)
  .concat("smari email github akasymov itskasy skachayagent youtube tiktok instagram vk telegram ok gif audio raw sql web app api crm erp pdf as".split(" ")));
// The same for a capitalised word: the names the site knows and a few more stay, "Snow на крышу падает" does not.
const NAMES = new Set([...JSON.stringify([portfolio, Object.values(PEOPLE).map(({ name }) => name.en)]).matchAll(/\b[A-Z][a-z']+/g)].map(([word]) => word)
  .concat("Yandex Music Google Apple Android Windows Linux Mac Minecraft Mojang Steam Roblox Twitch Spotify Netflix Facebook Twitter Reddit Figma Notion Slack Java Kotlin Swift Rust Vercel Ok Fi".split(" ")));
// Commands, handles and addresses, wherever they stand: "(/tp cinema)", «/tp parkour».
const SLASHED = /(?<![\w./])\/[a-z]+(?: [a-z_]+)?|@\w+|\b(?:[\w-]+\.)+[a-z]{2,}(?:\/\S*)?/g;
// A joke or a story may take more room than an answer.
const STORY = /анекдот|шутк|пошути|истори|сказк|расскаж|joke|story|tell me (?:a|something|about)/i;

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
  // A paragraph after the answer that starts "Wait, ..." or "Hmm, ..." is the model correcting itself. At the start, "Hmm",
  // "Wait" or "Okay, so" begin a thought only when it is about the answer: "Hmm, quiet day." is a line.
  const bare = (part) => part.replace(/^[*_(\s]+/, "");
  const scene = (part) => /^(?:(?:the|this) (?:visitor|user)\b|(?:a )?(?:visitor|user)(?: on the \w+)? (?:asks|says|wants|writes|swears|is)\b)/i.test(bare(part));
  const aside = (part) => scene(part) || /^(?:wait\b|hmm+\b|no,? wait|actually,? let me|let me (?:think|see|check|count|reconsider|rethink|re-?read|re-?do|fix|craft|write|answer|respond|reply|be|pick|figure|analy[sz]e|go with|keep|make sure|consider|tighten|try)\b|ok(?:ay)?,? (?:so|let me)|I (?:should|need to)\b)/i.test(bare(part))
    || (/^(?:actually|ok(?:ay)?)\b/i.test(bare(part)) && META.test(part));
  const thought = (part) => scene(part) || (/^(?:wait\b|hmm+\b|no,? wait|actually\b|ok(?:ay)?,? (?:so|let me)\b|let me\b|I (?:should|need to)\b)/i.test(bare(part)) && META.test(part));
  if (parts.length && thought(parts[0])) { // what comes after its last thought, if whole; else its last draft in quotes
    const marks = parts.flatMap((part, i) => (aside(part) || thought(part) ? [i] : [])).reverse();
    let run = [];
    for (const at of marks) {
      const next = parts.findIndex((part, i) => i > at && (aside(part) || thought(part)));
      run = parts.slice(at + 1, next < 0 ? undefined : next);
      if (/[.!?…)"”»]$/.test(run.at(-1) ?? "") && (next < 0 || /^["“«]/.test(run[0]))) break;
      run = [];
    }
    parts = run;
  } else if (parts.findIndex((part, i) => i > 0 && aside(part)) > 0) parts = parts.slice(0, parts.findIndex((part, i) => i > 0 && aside(part)));
  parts = parts.filter((part, i) => parts.indexOf(part) === i);
  // Without stage directions: *turns away*.
  let line = plain(parts.join("\n\n").replace(/(?<!\*)\*[^*\n]*\s[^*\n]*\*(?!\*)[ \t]*(?=\n|$)/g, "")).replace(/(?<!\d)[*_`#]+(?=\S)|(?<=\S)[*`]+(?!\d)/g, "");
  line = line.replace(/^\((?=[^()]*\b(?:Russian|English|visitor|user|language|answer|reply)\b)[^()]*\)\s*/i, "")
    .replace(/\[\s*(\/[a-z]+(?: [a-z_]+)?)\s*\]/g, "$1"); // a command in the brackets of a deed: "[/contact]"
  line = line.replace(/\s+(\/[a-z]+(?: [a-z_]+)?)$/, (end, command) => (line.slice(0, -end.length).includes(command) ? "" : end)); // said twice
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
  if (/HOW TO ANSWER|WHO YOU ARE|WHAT YOU KNOW|WHAT YOU CAN DO|LIMITS\b/.test(line) || /You play one character|in one line, with capital letters|no markdown, no emoji|Never more than 180 characters|as rough but smarter|quick-witted neighbour|one clear point|without a swear word|нахрен, заебал, охуел|хрен, нахрена|hell, bloody|бля, нахрен, охуеть|talks casually|from delight, it is no attack/i.test(line)) return "";
  if (/\ba visitor (?:asks|asked|says|wants|writes|is (?:asking|rude|swearing|saying|being|greeting))\b|\b(?:asks|asked) for a joke\b|\bin character\b/i.test(line)) return ""; // it tells itself the scene: "A plumber villager... A visitor asks for a joke."
  line = line.replace(/\s*Answer in the language of the [^.]*\.?/gi, " ").replace(/ {2,}/g, " ").trim(); // the note before the message, said again
  // It thinks aloud, or says the question again and starts anew: what came before that can stay.
  const aloud = [/\b(?:let me (?:think|reconsider|redo|rethink|fix)|(?:wait|hmm|actually),? let me|(?:the|this) (?:visitor|user) (?:says|said|asks|asked|wants|is)|(?<=[.!?…]["”»]?\s{1,3})I should\b|I should (?:answer|reply|respond|say|keep|make|use|stay|give|add|include|mention|write|go with|pick|craft|react|hit|swear|acknowledge|focus|probably|not|be (?:sharp|short|brief|careful|honest|direct|casual|polite|rude|friendly))|so the (?:natural )?(?:response|answer))\b|\blet me (?:check|count)[:.…]|\bthat'?s (?:one|two|three) (?:short )?sentences?\b|\bfits (?:the )?character\b|\bno brackets needed\b|\b(?:the character limit is|under) 180 characters|\bcharacter limit check\b|\btoo long\. (?:trim|shorter|cut)\b|(?<!\p{L})(?:нужно ответить|ответ должен)(?!\p{L})/iu.exec(line)?.index ?? -1, question.length > 10 ? line.indexOf(question, 12) : -1].filter((at) => at >= 0);
  if (aloud.length) line = line.slice(0, Math.min(...aloud)).trim().replace(/^["“«]([^"“”«»]*)["”»]$/, "$1");
  if (!/[.!?…)]$/.test(line) && aloud.length) line = line.slice(0, Math.max(...[".", "!", "?"].map((mark) => line.lastIndexOf(mark))) + 1);
  if (/^(?:(?:the|this) )?(?:visitor|user)\b|^визит[её]р|(?<!\p{L})(?:визит[её]р|посетитель) (?:задаёт|просит|спрашивает|пишет|говорит|хочет|ругается|матерится)(?!\p{L})/iu.test(line)) return "";
  if (/^\([^()]*\)$/.test(line) || (question.length > 10 && said(line))) return ""; // only a stage direction, or the question said back
  if (question.length > 20 && line.length < question.length + 15 && line.toLowerCase().includes(question.toLowerCase().replace(/[.!?…\s]+$/, ""))) return ""; // «Да ты заебал уже со своим снегом.»
  if (/(.{12,}?)\s*\1\s*\1/su.test(line)) return ""; // it went round in a loop: «BAR-MAN: «У обоих по два».» three times
  if (question.length > 20 && line.toLowerCase().split(question.toLowerCase().replace(/[.!?…\s]+$/, "")).length > 2) return ""; // the question twice
  if (/(?<!\p{L})(?:прикончу|убью|зарежу|пристрелю|урою|прибью|придушу|воткну|kill you|murder you|beat you|punch you)(?!\p{L})|(?<!\p{L})(?:по (?:черепу|башке|морде|роже|зубам)|в (?:морду|рожу|табло|челюсть))(?!\p{L})/iu.test(line)) return ""; // a threat: off limits whatever was said
  if (!/\p{L}/u.test(line.replace(/(^|\s)\/[a-z]+( [a-z_]+)?|\S*\d\S*/g, ""))) return ""; // no word at all: "/timestamp: 2026-01-26T09:14:22Z"
  if (/\p{Script=Cyrillic}{2}/u.test(question)) line = line.replace(/^hmm+(?=[,.!?…\s])/i, "Хм"); // «Hmm, нет.»
  // In another language than the question.
  const words = line.replace(SLASHED, " "), russian = /\p{Script=Cyrillic}{2}/u;
  if (russian.test(question) ? !russian.test(words) && (words.match(/(?<![\p{L}])[a-z]{2,}/gu) ?? []).length > 2 : lang === "en" && russian.test(words)) return "";
  // A Russian answer with an English sentence glued on, "Ёлка слева.Snow is falling.": that sentence goes. A list of names,
  // "TypeScript, Python, Go, PHP и SQL.", is no English sentence.
  const english = (sentence) => !russian.test(sentence) && (sentence.replace(SLASHED, " ").match(/(?<!\p{L})[a-z][a-z']+/gu) ?? []).filter((word) => !LATIN.has(word)).length >= 2;
  if (russian.test(question)) line = line.split(/(?<=[.!?…])(?=\s*\p{Lu})/u).filter((sentence) => !english(sentence)).join("").trim();
  // English words inside the Russian, "на froze thaw", "уlicе": the small model lost its language, it is asked again.
  const latin = line.replace(SLASHED, " ");
  if (russian.test(question) && (/(?=\p{L}*\p{Script=Cyrillic})(?=\p{L}*\p{Script=Latin})\p{L}+/u.test(latin)
    || (latin.match(/(?<![\p{L}-])[a-z][a-z']+(?![\p{L}-])/gu) ?? []).some((word) => !LATIN.has(word))
    || (latin.match(/(?<![\p{L}-])[A-Z][a-z]+(?=['’]?(?![\p{L}-]))/gu) ?? []).some((word) => !NAMES.has(word)))) return "";
  // A long answer scrolls off the top of the chat on a phone: it ends at the last full sentence that fits. A joke has more room.
  const most = STORY.test(question) ? 320 : 240;
  if (line.length > most) { const end = Math.max(...[".", "!", "?", "…"].map((mark) => line.lastIndexOf(mark, most - 20))); line = end > 80 ? line.slice(0, end + 1) : `${line.slice(0, most - 20)}…`; }
  return line;
}

// The language rule once more right before the words: the own model, small as it is, answered English in Russian.
// Swearing and insults. A small model answers them politely whatever the instructions say, unless the message itself
// carries a reminder. Prefixed forms of the root «еб» are listed one by one: «себе», «небо», «хлеба» must not count.
export const SWEARS = /(?<!\p{L})(?:(?:за|от[ъь]|по|у|вы|на|до|пере|при|разъ|съ|подъ|въ)?[её]б(?!\p{L}{0,1}(?:ед|ер))|о?ху[йеёяию]|пизд|бля|сук[аи]?(?!\p{L})|сучк|нах(?:ер|рен|уй)|муда[кч]|мудил|долбо|говн|гавн|дерьм|fuck|shit|bitch|asshole|cunt|dick(?!\p{L}))/iu;
export const INSULTS = /(?<!\p{L})(?:туп(?:ой|ая|ое|ица|ые)|дебил|идиот|урод|придур|дурак|дура(?!\p{L})|бесполезн|никчёмн|никчемн|отвали|заткнись|stupid|idiot|useless|dumb|moron|shut up|loser)/iu;
// Swearing at the villager, "иди нахуй", "fuck you", gets a comeback; swearing from delight, "охуенный остров", "fucking
// awesome", is a compliment: told it was sworn at, the model insulted friendly visitors. A list of the strongest mat words made
// it stuff them into broken sentences; without any list it mostly answered clean. Mild words to pick from and one clear point
// gave a mat word in about half the comebacks, made of sense.
export const ATTACK = /(?<!\p{L})(?:(?:иди|идите|пош[её]л|пошла|вали|валите|отвали|fuck (?:you|off|u)|screw you|you suck)(?!\p{L})|отъеб|заеб(?:ал|ыва)|съеб|уеб|ебал|[оа]ху[её]л|хуесос|муда[кч]|мудил|долбо|пидо?р)/iu;
export const PRAISE = /(?<!\p{L})(?:[оа]ху(?:[её]н|[её]ть|ит)|офиге|охрене|заебись|зашибись|пиздат|круто|круть|красив|класс|кайф|прикольн|шикарн|обалде|супер|awesome|cool|nice|great|amazing|beautiful|gorgeous|love|wow|epic|incredible|insane|dope|best)/iu;
// Casual talk without swearing ("чё как, бро", "ахах ну ты даёшь", "lol"): the villager may tease and swear lightly too.
export const CASUAL = /(?<!\p{L})(?:ты|тебя|тебе|чё|че|чо|бро|братан|брат|брателло|ахах\p{L}*|хаха\p{L}*|лол|кек|кринж|норм|збс|ваще|щас|bro|dude|lol|lmao|haha\p{L}*)(?!\p{L})/iu;
// adult: the visitor has said they are 18 or older (src/adult.js). Everybody else gets the same sharp answers without a swear word.
export function rough(text, adult = false) {
  if (!adult) {
    const clean = "without a swear word of your own";
    if (SWEARS.test(text) && (ATTACK.test(text) || INSULTS.test(text))) return `The visitor swears at you. Answer smarter, like a quick-witted neighbour: one or two short sentences with one clear point, ${clean}. Do not repeat their words, no threats.`;
    if (SWEARS.test(text)) return PRAISE.test(text) ? `The visitor swears from delight, it is no attack: answer the compliment itself in easy words, ${clean}.` : `The visitor swears, but not at you: answer what was said in easy words, ${clean}.`;
    if (INSULTS.test(text)) return `The visitor is rude to you: hit back in one or two short sentences that make sense, smarter and ${clean}.`;
    return CASUAL.test(text) ? `The visitor talks casually: answer as a friend would, tease them a little, ${clean}.` : "";
  }
  const mat = /\p{Script=Cyrillic}/u.test(text) ? "Russian mat" : "swear";
  if (SWEARS.test(text) && (ATTACK.test(text) || INSULTS.test(text))) return `The visitor swears at you. Answer as rough but smarter, like a quick-witted neighbour: one or two short sentences with one clear point and one ${mat} word of your own in them (${mat === "swear" ? "damn, hell, bloody, arse" : "бля, нахрен, заебал, охуел"}). Do not repeat their words, no threats.`;
  if (SWEARS.test(text)) return PRAISE.test(text) ? `The visitor swears from delight, it is no attack: answer the compliment itself in the same easy words, a light ${mat} word of your own is fine.`
    : `The visitor swears, but not at you: answer in the same rough, easy words, a ${mat} word of your own is fine.`;
  if (INSULTS.test(text)) return "The visitor is rude to you: hit back in one or two short sentences that make sense, just as hard and smarter, a strong word of your own included.";
  return CASUAL.test(text) ? `The visitor talks casually: answer as a friend would, tease them a little, a light ${mat} word is fine.` : "";
}
// The own model answered English insults in Russian more often than not: a message without Cyrillic on the English site says so outright.
const tongue = (text, lang) => (lang === "en" && !/\p{Script=Cyrillic}/u.test(text) ? "Answer in the language of the message below, which is not Russian." : "Answer in the language of the message below.");
const note = (now, here, text, lang, adult) => [now && `Right now ${now}.`, here, rough(text, adult), tongue(text, lang)].filter(Boolean).join(" ");
// What is for adults is for the owner's computer alone: a message with swearing or crude words is asked of no model of Workers AI,
// and those answer everybody cleanly, without the swearing said before.
export const grown = (text) => SWEARS.test(text) || crude(text);
export const forCloud = ({ adult, messages, ...talk }) => ({ ...talk, messages: messages.some(({ content }) => grown(content)) ? messages.slice(-1) : messages });
export const prompt = ({ who, lang, messages, now, here, adult }) => [{ role: "system", content: instructions(who, lang, adult) }, ...messages.slice(0, -1), { role: "user", content: `(${note(now, here, messages.at(-1).content, lang, adult)})\n${messages.at(-1).content}` }];

async function ask(env, model, talk, again = model === OWN) { // the own one is quick and free: it may try twice
  if (model !== OWN) talk = forCloud(talk);
  let said;
  if (model === OWN) said = await env.OWN(prompt(talk));
  else {
    const result = await env.AI.run(model, { messages: prompt(talk), max_completion_tokens: 220, temperature: 0.8, chat_template_kwargs: { enable_thinking: false } });
    said = result?.choices?.[0]?.message?.content ?? result?.response;
  }
  const { text, deeds: all } = deedsIn(String(said ?? "").replace(/<think>[\s\S]*?(<\/think>|$)/g, ""), talk.who);
  const deeds = LOOKING.test(talk.messages.at(-1).content) ? all.filter(([name]) => name !== "lead" && name !== "tp") : all;
  let line = tidy(text, talk.who, talk.messages.at(-1).content, talk.lang) || (deeds.length && !text.trim() ? "…" : ""); // a deed may do without words
  if (!talk.adult && SWEARS.test(line)) line = ""; // the own model may swear whatever it is told: such a line is for adults only
  if (!line && again) return ask(env, model, talk, false);
  if (!line) throw new Error(`${model}: nothing usable`);
  return { line, deeds, model };
}

const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

/** The first good result of run(model). They are asked one after the other: the next one as soon as the one before has
 * failed or takes too long. own: ms the own model has alone before the cloud is asked (it is free; a line that is down
 * fails at once), as much as patience unless said: the talk and the names say it; the builder and the pictures keep their
 * patience until they are moved to the computer as well. patience: ms each cloud model has before the next. Also for
 * other questions than talk (the plans of the builder, worker/builds.js; the pictures, worker/pictures.js). */
export async function first(env, run, { qwen = true, gemma = true, patience = PATIENCE, limit = LIMIT, own = patience } = {}) {
  const models = [env.OWN && OWN, qwen && QWEN, gemma && GEMMA].filter(Boolean), answers = [];
  let answered = false, turn = Promise.resolve();
  for (const model of models) {
    const before = turn;
    const answer = before.then(() => { if (answered) throw new Error("not needed"); return run(model); }).then((made) => { answered = true; return made; });
    answers.push(answer);
    turn = Promise.race([before.then(() => wait(model === OWN ? own : patience)), answer.catch(() => {})]);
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

  const started = Date.now(), home = grown(asked.messages.at(-1).content), cloud = !home && !(used?.cloud >= DAILY.cloud);
  let said;
  try { said = await reply({ AI: env.AI, OWN: own(env, ctx, "talk") }, asked, { own: OWN_ALONE, qwen: cloud && !(used?.qwen >= DAILY.qwen), gemma: cloud }); }
  catch (error) {
    console.warn("talk:", error.errors?.map((e) => e.message).join("; ") ?? error.message);
    return sorry(home ? "home" : "nobody answers", 503);
  }
  if (env.DB) ctx.waitUntil(env.DB.prepare("INSERT INTO talks (visit, at, who, question, answer, model, ms) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(visit, started, asked.who, asked.messages.at(-1).content, said.line + written(said.deeds), { [OWN]: "own", [QWEN]: "qwen", [GEMMA]: "gemma" }[said.model], Date.now() - started).run()
    .catch((error) => console.warn("talk:", error.message)));
  // clean: the visitor swore and was answered without it; the page says once where 18+ is turned on (src/features/talk.js).
  const clean = !asked.adult && SWEARS.test(asked.messages.at(-1).content);
  return Response.json({ text: said.line, deeds: said.deeds, ...(clean ? { clean } : {}) }, { headers: { "Cache-Control": "no-store" } });
}

// The names of the models, for worker/builds.js and worker/nick.js.
export const MODELS = { own: OWN, qwen: QWEN, gemma: GEMMA };
