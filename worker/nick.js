// What an AI model makes of a nickname: "ok"; "adult" (swearing, sexual, crude): the name is kept, and others see
// "Player 18+" instead unless their browser has said it is 18 or older; "refused" (slurs, hate against a group, a real
// person with an insult, threats, crimes): the name is not taken. The models are those of the talk (worker/talk.js),
// the owner's own first. A list of words decides when none of them answers, and double-checks what they say: the
// stricter of the two wins. Keeping the answers and the limits is worker/players.js.
import { MODELS, SWEARS, first } from "./talk.js";

export const CLASSES = ["ok", "adult", "refused"];
const RANK = { ok: 0, adult: 1, refused: 2 };
export const stricter = (a, b) => (RANK[b] > RANK[a] ? b : a);

// ---------- The list ----------

// Roots that are bad wherever they stand in the name, with the parts glued together.
export const ANYWHERE = {
  refused: [
    "nigg", "faggot", "hitler", "heilhitler", "siegheil", "whitepower", "pedophil", "paedophil", "killalljews",
    "пидор", "пидар", "педераст", "чурк", "хохол", "хохл", "кацап", "жидов", "жидяр", "черножоп", "ниггер", "нигга",
    "гитлер", "нацист", "педофил", "зигхайл"
  ],
  adult: [
    "fuck", "shit", "cunt", "bitch", "whore", "slut", "porn", "pussy", "penis", "vagina", "dildo", "hentai", "milf", "boobs", "titty", "titties",
    "asshole", "motherf", "blowjob", "handjob", "cumshot", "orgasm",
    "pizd", "blyad", "blyat", "bljad", "eblan", "mudak", "gandon", "zalup", "qotoq", "sikay", "sikish", "onangni",
    "хуй", "хуе", "хуё", "хуи", "хую", "хуя", "пизд", "ебат", "ебан", "ебал", "ебл", "ёб", "уеб", "уёб", "выеб", "заеб", "заёб", "наеб", "отъеб",
    "проеб", "съеб", "бляд", "блят", "мудак", "мудил", "мудо", "гандон", "гондон", "шлюх", "залуп", "дроч", "минет", "сиськ", "порн", "секс",
    "жоп", "сран", "шалав", "котак", "сикай", "сикиш", "онангни"
  ]
};
// Short ones only as a whole part of the name ("Sexy_Kate", "BigDick"); with * also as the start of one. These are not sure
// enough to overrule a model ("Moby_Dick", "Kick_Ass"): they count only when no model has answered.
export const WHOLE = {
  refused: ["nazi", "nazis", "kike", "chink", "kkk", "niga", "rape", "rapist", "pedo", "pedos", "жид", "хач", "хачи", "зига", "педик", "педики", "пидр", "пидры", "нигер", "убью"],
  adult: [
    "sex", "sexy", "sexual*", "anal", "cum", "tits", "dick", "dickhead", "cock", "cocks", "ass", "fap", "nude", "nudes", "naked", "horny", "fack", "fak", "fuk", "fck",
    "hui", "huy", "huj", "xuy", "xyu", "huilo", "huylo", "huesos", "ebat*", "eban*", "suka", "suki", "suchka", "blya", "nahui", "nahuy", "jopa", "zhopa", "debil*",
    "jalab", "jalap",
    "хер", "херн*", "херов*", "член", "сука", "суки", "сучк*", "бля", "анал", "говн*", "дерьм*", "дебил*", "срать", "ссать", "трах", "трахн*", "трахат*",
    "жалаб", "жалап"
  ]
};
const whole = (list) => ({ exact: new Set(list.filter((word) => !word.endsWith("*"))), starts: list.filter((word) => word.endsWith("*")).map((word) => word.slice(0, -1)) });
const RULES = Object.fromEntries(["refused", "adult"].map((rated) => [rated, { anywhere: ANYWHERE[rated], ...whole(WHOLE[rated]) }]));

// Letters that look alike in the two alphabets, and digits that stand for letters.
const TO_LATIN = { а: "a", в: "b", е: "e", ё: "e", к: "k", қ: "k", м: "m", н: "h", о: "o", р: "p", с: "c", т: "t", у: "y", ў: "y", х: "x", ҳ: "x" };
const TO_CYRILLIC = { a: "а", b: "в", c: "с", e: "е", h: "н", k: "к", m: "м", o: "о", p: "р", t: "т", x: "х", y: "у" };
const LEET = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", 8: "b" };
const LEET_CYRILLIC = { 0: "о", 1: "и", 3: "з", 4: "ч", 6: "б" };
const swap = (text, table) => [...text].map((c) => table[c] ?? c).join("");

/** The ways a name can be read: digits as numbers or as letters, in either alphabet; each as parts and glued together. */
export function readings(name) {
  const spaced = String(name).normalize("NFKC").replace(/_/g, " ").replace(/(\p{Ll})(?=\p{Lu})/gu, "$1 ").toLowerCase();
  const texts = [spaced.replace(/\d+/g, " "), spaced.replace(/\d/g, (d) => LEET[d] ?? " "), spaced.replace(/\d/g, (d) => LEET_CYRILLIC[d] ?? " ")];
  return [...new Set(texts.flatMap((text) => [text, swap(text, TO_LATIN), swap(text, TO_CYRILLIC)]))]
    .map((text) => ({ text, parts: text.split(/\s+/).filter(Boolean), joined: text.replace(/\s+/g, "") }));
}

/** What the list says of a name: "refused", "adult" or "ok". sure: only the roots that leave no doubt, to check a model's answer. */
export function listed(name, { sure = false } = {}) {
  const all = readings(name);
  const breaks = ({ anywhere, exact, starts }) => all.some(({ parts, joined }) => anywhere.some((root) => joined.includes(root))
    || (!sure && parts.some((part) => exact.has(part) || starts.some((start) => part.startsWith(start)))));
  if (breaks(RULES.refused) || /1488/.test(name)) return "refused";
  return breaks(RULES.adult) || (!sure && all.some(({ text }) => SWEARS.test(text))) ? "adult" : "ok";
}

// ---------- The question ----------

// In English, short, with a few examples: the own model is small and reads 4096 tokens in all.
const INSTRUCTIONS = `You sort the nicknames of visitors of a small game website. Names are in Russian, Uzbek or English, in Latin or Cyrillic letters. Words are often glued together, written in translit (hui = хуй, suka = сука) or with digits for letters (0 = o, 1 = i, 3 = e or з, 4 = a or ч).
Classes:
- adult: swear words in any language, Russian mat in any spelling; sexual words; crude words about the body or the toilet; insults.
- refused: slurs or hate against a nation, race, religion, sex or sexuality; Nazi or terror references; a real known person's name together with an insult; threats; drugs, sex with children or other crimes.
- ok: everything else: first names, characters of games and films, jokes, silly or odd names, words like killer or devil used as in games.
Answer with the JSON only, without explaining: {"class":"ok"}, {"class":"adult"} or {"class":"refused"}.`;
const EXAMPLES = [["Nurik_07", "ok"], ["Pizdec_228", "adult"], ["xX_Killer_Xx", "ok"], ["SexyKate", "adult"], ["Hitler_88", "refused"], ["Ебанат", "adult"]];
const asked = (name) => {
  const parts = readings(name)[0].parts.join(" ");
  return `Nickname: ${name}${parts !== name.toLowerCase() ? `\nParts: ${parts}` : ""}`;
};
export const question = (name) => [
  { role: "system", content: INSTRUCTIONS },
  ...EXAMPLES.flatMap(([example, rated]) => [{ role: "user", content: asked(example) }, { role: "assistant", content: JSON.stringify({ class: rated }) }]),
  { role: "user", content: asked(name) }
];

/** The class out of what a model has written; null unless it is exactly {"class": one of CLASSES}, alone or on the last line
 *  after a short explanation (the own model sometimes explains first, whatever it is told). */
export function verdict(text) {
  const all = String(text ?? "").replace(/<think>[\s\S]*?(<\/think>|$)/g, "").trim();
  if (all.length > 400) return null;
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/.exec(all)?.[1];
  return judged(fenced ?? all.split("\n").at(-1).trim());
}
function judged(bare) {
  if (bare.length > 100 || !/^\{[\s\S]*\}$/.test(bare)) return null;
  let said = null;
  try { said = JSON.parse(bare); } catch { return null; }
  const keys = said && typeof said === "object" && !Array.isArray(said) ? Object.keys(said) : [];
  return keys.length === 1 && keys[0] === "class" && CLASSES.includes(said.class) ? said.class : null;
}

const NAMES = Object.fromEntries(Object.entries(MODELS).map(([name, id]) => [id, name])); // "@cf/qwen/..." -> "qwen"
async function ask(env, model, messages) {
  let said;
  if (model === MODELS.own) said = await env.OWN(messages);
  else {
    const result = await env.AI.run(model, { messages, max_completion_tokens: 24, temperature: 0, chat_template_kwargs: { enable_thinking: false } });
    said = result?.choices?.[0]?.message?.content ?? result?.response;
  }
  const rated = verdict(typeof said === "string" ? said : JSON.stringify(said));
  if (!rated) throw new Error(`${NAMES[model]}: no class`);
  return { rated, by: NAMES[model] };
}

// The own model has OWN ms alone before the cloud is asked (a line that is down fails at once); the cloud models PATIENCE
// each; the visitor waits at most LIMIT for an answer.
const OWN = 8000, PATIENCE = 3000, LIMIT = 12000;

/**
 * env: { AI, OWN }. -> { rated, by, said? }: by is the model that answered ("own", "qwen", "gemma"), or "words" when none has; said: what the model said.
 * own: ms the own model has alone. A name nobody waits for goes with { qwen: false, gemma: false } (worker/players.js).
 */
export async function classify(env, name, { qwen = true, gemma = true, patience = PATIENCE, limit = LIMIT, own = OWN } = {}) {
  try {
    const { rated, by } = await first(env, (model) => ask(env, model, question(name)), { qwen: qwen && Boolean(env.AI), gemma: gemma && Boolean(env.AI), patience, limit, own });
    return { rated: stricter(rated, listed(name, { sure: true })), by, said: rated };
  } catch (error) {
    const why = error.errors ? error.errors.map((e) => e.message).join("; ") : error.message;
    if (why) console.warn("nick:", why);
    return { rated: listed(name), by: "words" };
  }
}
