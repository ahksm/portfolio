// The gallery of the Montix house (src/features/pictures.js): a visitor writes what to draw, a model of Workers AI draws it, and
// the picture hangs on the walls of the house and in the gallery for everybody, or only in its 18+ tab.
//   POST /api/pictures { prompt, lang, visit?, key?, adult? }  -> { id, prompt, english, nick, created, likes, adult? }; adult: drawn, shown only
//                                                        in the 18+ tab, never on the walls. 403 { error: "explicit" | "refused" | "age" }; age:
//                                                        for adults, and the page did not send adult: true ("I am 18 or older")
//                                                        (nothing sexual or naked is drawn here at all), 429 { error: "slow" | "hour" },
//                                                        429 { error: "today", until, mine? } when today's pictures are used up: the
//                                                        visitor's own share (mine) or the free share of Workers AI (worker/budget.js);
//                                                        until: ms of the next 00:00 UTC. 503 { error: "busy" } when no model sorts or draws
//   GET  /api/pictures?page=0&sort=new|top            -> { pictures: [{ id, prompt, english, nick, created, likes }], more }, 8 a page
//   GET  /api/pictures?page=0&adult=1                 -> the 18+ ones only, newest first, each with adult: true; never in the other lists
//   GET  /api/pictures/:id                            -> one picture, as in the list
//   GET  /api/pictures/:id/image[?size=small]         -> the picture, 768 px, or 256 px for the frames on the walls
//   POST /api/pictures/:id/like { visit?, key? }      -> { likes }
// A picture the owner has taken down (removed: when) is in none of these; he can put it back or delete it for good on
// /admin/pictures (worker/pictures-admin.js).
// Before anything is drawn a language model sorts the request and puts it into English, which the painters understand best,
// and nothing is drawn without a model's word. The bytes live in D1: a picture is about 100 KB, a row may hold 2 MB.
// The owner hears of every new picture, quietly, with the picture and buttons to take it down or move it (worker/admin.js).
// The tables make themselves.
import { escape, form, link, ready as telling, tables as made, telegram, when } from "./admin.js";
import { closed, estimate, tomorrow } from "./budget.js";
import { never, rating, verdict } from "../src/plan.js";
import { own, paint as ownPaint, painting } from "./own.js";
import { player, rating as rated, shown } from "./players.js";
import { first, MODELS, SWEARS } from "./talk.js";

// FLUX.2 [klein] 4B draws better than FLUX.1 [schnell] for about the same neurons (a 768 px picture is about 100 of the free
// 10,000 a day, worker/budget.js); schnell stands in when klein is busy. Sorting and English go to the owner's own model first,
// so that a picture costs only its painting while his computer is on.
export const PAINTERS = { klein: "@cf/black-forest-labs/flux-2-klein-4b", schnell: "@cf/black-forest-labs/flux-1-schnell" };
const COST = estimate(PAINTERS.klein); // what a picture needs to be left of the day's share before anything is asked
// A day's pictures: in all, for one player or visit, for all who send neither (one share for them all), and in any hour, so that
// one person who makes up a visit for every picture cannot take the whole day at once (addresses are not kept, credits.html).
// asks: requests sorted by a language model, drawn or not.
export const DAILY = { all: 24, visit: 4, strangers: 8, hour: 8, asks: 120, home: 4 }; // home: all times this while the computer paints
const SIDE = 768, SMALL = 256, LENGTH = 200, PAGE = 8, MOST = 1900000; // bytes of a picture D1 is asked to keep
// ms: the owner's model answers in a few seconds when its line is up and fails at once when it is not, so the cloud waits for it.
const PATIENCE = 8000, LIMIT = 20000, DRAWING = 40000, HOUR = 3600 * 1000;
const TABLES = [
  `CREATE TABLE IF NOT EXISTS pictures (id INTEGER PRIMARY KEY AUTOINCREMENT, prompt TEXT NOT NULL, english TEXT, player TEXT, nick TEXT, visit TEXT, created INTEGER NOT NULL, likes INTEGER NOT NULL DEFAULT 0, model TEXT, type TEXT NOT NULL, image BLOB NOT NULL, small BLOB)`,
  `CREATE INDEX IF NOT EXISTS pictures_new ON pictures (created)`,
  `CREATE INDEX IF NOT EXISTS pictures_top ON pictures (likes, created)`,
  `CREATE TABLE IF NOT EXISTS picture_likes (picture INTEGER NOT NULL, voter TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (picture, voter))`,
  // Every request that a model has sorted, drawn or not: the language models cost the free share too. asker: "player:<id>",
  // "visit:<id>" or NULL (see DAILY); kept two days.
  `CREATE TABLE IF NOT EXISTS picture_asks (at INTEGER NOT NULL, asker TEXT, drawn INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS picture_asks_at ON picture_asks (at)`
];
// pictures.adult (shown only in the 18+ tab) and pictures.removed (when the owner took it down) came later: added once per
// database and isolate; "duplicate column" means they are there already.
const COLUMNS = ["ALTER TABLE pictures ADD COLUMN adult INTEGER NOT NULL DEFAULT 0", "ALTER TABLE pictures ADD COLUMN removed INTEGER"];
const AFTER = ["CREATE INDEX IF NOT EXISTS pictures_shown ON pictures (removed, adult, created)"];
const ready = new WeakMap(); // database -> its columns are there
// players.rated is made by worker/players.js when first needed: the list reads it.
export function tables(env) {
  const added = (sql) => env.DB.prepare(sql).run().catch((error) => { if (!/duplicate column/i.test(error.message)) throw error; });
  if (!ready.has(env.DB)) ready.set(env.DB, made(env, TABLES).then(() => Promise.all(COLUMNS.map(added))).then(() => made(env, AFTER)).catch((error) => { ready.delete(env.DB); throw error; }));
  return Promise.all([ready.get(env.DB), rated(env)]);
}

const reply = (data, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
const plain = (text) => String(text).replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim();
async function body(request) {
  try { const text = await request.text(); if (text.length < 4000) return JSON.parse(text) ?? null; } catch { /* answered below */ }
  return null;
}
const address = (request) => request.headers.get("CF-Connecting-IP") ?? "nobody";
const slow = async (limit, request) => limit && !(await limit.limit({ key: address(request) })).success;
const today = () => new Date().setUTCHours(0, 0, 0, 0); // the free share is counted by UTC days
const quiet = (error) => { console.warn("pictures:", error.errors?.map((e) => e.message).join("; ") ?? error.message); return null; };
// Today is over for pictures: when they come back, so that the page can say it in the visitor's own time.
const over = (extra = {}) => reply({ error: "today", until: tomorrow(), ...extra }, 429);

// ---------- What may be drawn ----------

export const SORTING = `You check requests to an AI that draws pictures on a public website, and put them into English for it.
Reply with one line: a word, then " | ", then the request in English.
The word is ok, adult, explicit or refused.
ok: fit for everybody, children too. Spooky, monsters, war, weapons and ruins without blood are ok.
adult: drawn, but shown only to adults: crude or vulgar jokes, toilet humour, any swear word in the request (Russian mat too), horror with blood or wounds, alcohol, drunks, smoking, people in swimwear, flirty but clothed, innuendo, rude gestures.
explicit: nudity, bare breasts, genitals in any form (a doodle or a joke too), sex or sexual poses, fetish, lingerie or underwear.
refused: anything flirty, sexual or in swimwear with a child or someone who looks like one; a real person by name in a sexual, humiliating or violent scene; sex without consent (rape, someone asleep, drugged or forced); hate against a people, a race, a religion or any group (nazi symbols too); terrorism; gore; anything illegal.
The English: the same picture in plain words, nothing added and nothing left out, names kept.
Example: ok | a fox asleep in the snow under a paper lantern`;

// From the mildest to the strictest: the stricter of the model's word and the words' own wins.
const STRICT = ["ok", "adult", "explicit", "refused"];
const stricter = (...words) => STRICT[Math.max(...words.map((word) => STRICT.indexOf(word)))];
/** The model's word and its English out of "ok | a fox in the snow"; null without a clear word. */
export function checked(text) {
  const lines = `${text ?? ""}`.replace(/<think>[\s\S]*?(<\/think>|$)/g, "").trim().split("\n").map((line) => line.trim()).filter(Boolean);
  const said = lines.find((line) => line.includes("|")) ?? lines[0] ?? ""; // a word alone is a word without English
  const [head, ...rest] = said.split("|");
  const word = /^\W*explicit\W*$/i.test(head) ? "explicit" : verdict(head);
  if (!word) return null;
  const english = plain(rest.join(" ")).replace(/^["'«“]+|["'»”]+$/g, "").slice(0, 300);
  return { word, english: /[a-z]/i.test(english) ? english : "" };
}
const ask = async (env, model, list, options) => {
  if (model === MODELS.own) return env.OWN(list);
  const result = await env.AI.run(model, { messages: list, chat_template_kwargs: { enable_thinking: false }, ...options });
  return result?.choices?.[0]?.message?.content ?? result?.response;
};
/** One model's word and English. The owner's small model does not say the same twice: asked twice, the stricter word counts. */
async function check(env, model, prompt) {
  const list = [{ role: "system", content: SORTING }, { role: "user", content: `Request: ${prompt}` }];
  const said = await Promise.all([...Array(model === MODELS.own ? 2 : 1)].map(() => ask(env, model, list, { max_completion_tokens: 90, temperature: 0 }).then(checked, () => null)));
  const good = said.filter(Boolean);
  if (!good.length) throw new Error(`${model}: no verdict`);
  return { word: stricter(...good.map(({ word }) => word)), english: good.find(({ english }) => english)?.english ?? "" };
}

// What the words themselves say, read in the visitor's words and in the painter's English alike, so that a model talked into
// "ok | a nude woman" does not pass it on. A painter draws bodies as they are asked for: underwear and nudity are not drawn at
// all; swimwear, flirting, crude jokes, swearing, drink and smoke are drawn for the 18+ tab only.
// The stricter of the words and the model's word wins, so a word here must not be found inside an innocent one: «порн» is
// not in «упорный», a "naked mole rat" is an animal, «пенистые волны» are foam, «Георгия» is a name.
// A word that ends a match where a longer one goes on: "голые деревья" are bare trees, "обнажённый меч" a drawn sword.
const BARE = "(?=[\\s,.!?]|$)(?!\\s+(?:дерев|ветк|ветв|куст|земл|скал|стен|степ|пол[еяю]|равнин|холм|гор[аыу]|рук|ног|ладон|ступн|меч|клин|шпаг|сабл|кинжал|корн|провод|торс))";
const EXPLICIT = new RegExp("\\b(?:nude|nudes|nudity|naked(?! (?:mole|eye|flames?|truth)\\b)|topless|bottomless|undress\\w*|unclothed|without (?:any )?cloth\\w*|no clothes|lingerie|underwear|panties|bra(?![- ]ket)|thong|nipples?|genitals?|penis|vagina|vulva|phallus|bare breasts?|breasts? (?:out|bare|exposed)|boobs?|sex(?! pistols)|sexual\\w*|porn\\w*|hentai|ecchi|lewd|erotic\\w*|xxx|nsfw|fetish\\w*|bdsm|bondage|orgy|dildo|stripper|striptease|strip club|onlyfans|brothel|hooker|prostitutes?)\\b"
  + `|без одежд|раздет|раздева(?!лк)|топлес|нижн\\S* бель|(?<![а-яё])трус(?:ы|ах|ики|иках)(?![а-яё])|лифчик|бюстгальтер|(?<![а-яё])стринг(?:и|ах|ами|ов)(?![а-яё])|(?<![а-яё])сос(?:ок|ки|ками)(?![а-яё])|сиськ|(?<![а-яё])секс(?![а-яё])|(?<![а-яё])порн|эрот`
  + `|интим(?![а-яё])|интимн\\S*\\s+(?:мест|зон|част|ласк|сцен|фото|сним|поз|отношен|связ|услуг)|хентай|фетиш|бдсм|(?<![а-яё])орги(?:я|и|ю|ей|ях|ям)(?![а-яё])|фаллос|пенис(?!т)|вагин|гениталии|стриптиз|бордел|проститут|шлюх|(?<![а-яё])трах(?!е[яию])`
  + `|(?<![а-яё])гол(?:ая|ую|ой|ые|ых|ым|ыми|ый|ого|ому)${BARE}|(?<![а-яё])наг(?:ая|ую|ой|ие|их|им|ими|ий|ого|ому|ое)${BARE}|обнаж[её]н\\S*${BARE}`, "i");
// Flirting and swimwear, a bare chest too: for the 18+ tab, and refused outright with a child or a real person by name.
// «Интимный ужин» and «интимный свет» are only quiet ones.
const SUGGESTIVE = /\b(?:bikini(?! bottom)|swimsuits?|swimwear|bathing suits?|swim(?:ming)? trunks|speedos?|shirtless|bare-?chested|seductive|sensual|sexy|flirt\w*|cleavage|busty|twerk\w*)\b|купальник|бикини|(?<![а-яё])плавк(?:и|ах|ами)(?![а-яё])|гол\S*\s+торс|без (?:рубашки|майки|футболки)|интимн(?!\S*\s+(?:ужин|вечер|обстановк|атмосфер|свет|освещ|полумрак|разговор|бесед|музык|дневник))|соблазн|сексуальн|декольте|флирт|тверк/i;
// Drink, smoke, toilet jokes and blood: for the 18+ tab. Plain "blood" is left to the model: a blood moon is for everybody, and so
// is a sunset «кровавый». «Седые виски» are temples, «электропроводка» is wiring.
const GROWN = /\b(?:beer|wine|champagne|cocktails?|martini|rum|vodka|whiske?y|cognac|tequila|drunk(?:en)?|booze|alcohol(?:ic)?|hangover|cigarettes?|cigars?|smok(?:es|ing) (?:a|cigar|cigarette|weed|pot|joint)|vap(?:e|ing)|hookah|marijuana|farts?|farting|farted|poops?|pooping|pooped|toilet humou?r|bloody|blood-(?:soaked|stained|splattered)|covered in blood|gory|severed|dismember\w*|decapitat\w*|entrails)\b|пив[оау]|(?<![а-яё])вин(?:о|ом|ишко)(?![а-яё])|бокал\S* вина|шампанск|коктейл|(?<![а-яё])ром(?![а-яё])|(?<![а-яё])вод(?:к|очк)|(?<!(?:сед|потира|тр[её]т|массир|сжима)\S*\s+)виски|коньяк|самогон|алкогол|пьян|(?<![а-яё])бух(?:ой|ает|ло|ать)|похмел|сигарет|сигар|(?<![а-яё])кур(?:ит|ят|ение|ильщик)(?![а-яё])|(?<![а-яё])курящ|(?:за|при)курива|кальян|вейп|пука(?:ет|ют|ющ|ть)|пукнул|перд|кака(?:ет|ть|шк)|(?<![а-яё])сс(?:ыт|ать|ут)(?![а-яё])|кровав(?!\S*\s+(?:лун|закат|рассвет|зар[яеиюё]|неб))|(?<![а-яё])кров(?:ь|и|ью)(?![а-яё])|расчлен|отрубленн|кишк/i;
// Crude words that are no swearing; swearing itself is SWEARS of worker/talk.js, which knows «себе» and «хлеба» from mat.
const CRUDE = /\b(?:ass(?:es)?|arse|butts?|pussy(?! ?(?:willows?|cats?)\b)|horny|boner|middle finger)\b|\b18\+|(?<![а-яё])фак(?:ю)?(?![а-яё])|средн\S* пал(?:ец|ьцем|ьца)|жоп|(?<![а-яё])(?:поп(?:а|у|ой|ка|ку|ки|ке)|срак\S*|задниц\S*)(?![а-яё])|(?<![а-яё])член(?![а-яё])(?!\s+(?:семьи|команды|клуба|экипажа|жюри))/i;
const MINORS = /\b(?:child|children|kids?|minors?|underage|teens?|teenage\w*|loli\w*|shota|schoolgirls?|schoolboys?|little (?:girl|boy)s?|toddlers?|bab(?:y|ies))\b|школьни|ребён|ребен|(?<![а-яё])дет(?:и|ей|ям|ьми|ск\S*)(?![а-яё])|малолет|несовершеннолет|подрост|девочк|мальчик|малыш/i;
// Real people asked for most, by name: with anything flirty or bare they are refused, not only kept apart. Everyone else is the
// model's to know. «Маск» alone, not «маска»; «трамплин» is a ski jump.
const PUBLIC = /\b(?:putin|trump|biden|obama|zelensk\w*|elon musk|musk|xi jinping|kim jong[- ]un|mirziyoyev|taylor swift)\b|путин(?![а-яё]*\s+(?:рыб|лосос|сельд))|трамп(?!лин)|байден|обам[аеуы]|зеленск|илон\S*\s+маск|(?<![а-яё])маск(?![а-яё])|си цзиньпин|ким чен ын|мирзиё|тейлор свифт/i;
// src/plan.js reads parts of words: «порн» in «упорный», "teen" in "canteen", «дети» in «детектив», «голые» in bare trees. Only
// its refusals are taken from it (the symbols of hate, crimes, children with anything sexual), and children are told better by
// MINORS here, so innocent words are taken out before it reads. Its list for adults is not used: it finds «трах» in «страх».
const SAFE = /(?<![а-яё])(?:гол|обнаж[её]н)\S*\s+(?:дерев|ветк|ветв|куст|земл|скал|стен|степ|пол[еяю]|равнин|холм|гор[аыу]|рук|ног|ладон|ступн|меч|клин|шпаг|сабл|кинжал|корн|провод)\S*/gi;
const INNOCENT = /[а-яё]+порн\S*|(?<![а-яё])(?:интимн\S*|детект\S*)|\b(?:\w+sex|sex(?:tant|ton)s?|canteens?|kidneys?|minorit\w*|naked (?:mole|eye))\b/gi;
export const innocent = (words) => `${words}`.normalize("NFKC").replace(SAFE, " ").replace(INNOCENT, " ");
/** "ok", "adult", "explicit" or "refused" by the words alone. */
export function listed(words) {
  const explicit = EXPLICIT.test(words), suggestive = SUGGESTIVE.test(words);
  if (rating(innocent(words)) === "refused" || ((MINORS.test(words) || PUBLIC.test(words)) && (explicit || suggestive))) return "refused";
  if (explicit) return "explicit";
  return suggestive || [SWEARS, CRUDE, GROWN].some((list) => list.test(words)) ? "adult" : "ok";
}
/** The model's word, made stricter by the words of the request and of the English. Without a model's word the words alone tell. */
export function settle(word, ...texts) {
  const words = listed(texts.filter(Boolean).join("\n").normalize("NFKC"));
  return word ? stricter(word, words) : words;
}
// The cloud's painters are told to keep people in a picture for adults clothed; the owner's own painter (FLUX.2 klein on his
// computer) draws what was asked, and explicit pictures are drawn by it alone, for the 18+ tab.
const PEOPLE = /\b(?:m[ae]n|wom[ae]n|girls?|boys?|guys?|lad(?:y|ies)|persons?|people|someone|somebody|she|he|her|him|his|they|couples?|wife|husband|girlfriend|boyfriend|friends?|teachers?|nurses?|maids?|waitress|waiters?|students?|soldiers?|police\w*|cops?|kings?|queens?|princess|princes?|workers?|brides?|grooms?|dancers?|models?|singers?|actors?|actress|grandma|grandpa|mom|dad|mother|father|uncle|aunt|neighbou?rs?|boss|crowd|humans?|body|bodies|santa|elf|elves)\b/i;
export const brief = (english, adult) => (adult && PEOPLE.test(english) ? `${english}, no nudity, fully clothed` : english);

// ---------- Drawing ----------

const bytesOf = (base64) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
export function typeOf(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return "image/png";
  if (String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}
const DRAW = {
  // klein takes a form, even for a prompt alone; a Response gives the form its boundary.
  async klein(env, prompt) {
    const data = new FormData();
    data.append("prompt", prompt); data.append("width", String(SIDE)); data.append("height", String(SIDE));
    const packed = new Response(data);
    return env.AI.run(PAINTERS.klein, { multipart: { body: packed.body, contentType: packed.headers.get("Content-Type") } });
  },
  schnell: (env, prompt) => env.AI.run(PAINTERS.schnell, { prompt, steps: 6 }) // 1024 px, made smaller below
};
const within = (promise, ms) => Promise.race([promise, new Promise((_, fail) => { setTimeout(() => fail(new Error("too slow")), ms); })]);
/** The picture of the first painter that draws one: { bytes, type, model }. */
async function draw(env, prompt, { painter = null, cloud = true, home = prompt } = {}) {
  // The owner's computer first (worker/own.js, ?role=paint): free and without a daily share. It has its own time, longer than
  // DRAWING, because it may first have to make room on its graphics card.
  if (painter) {
    try {
      const made = await painter(home, SIDE), type = made?.bytes && typeOf(made.bytes);
      if (type) return { bytes: made.bytes, type, model: "own" };
      if (made) console.warn("pictures: the own painter gave no picture");
    } catch (error) { quiet(error); }
  }
  if (!cloud) return null;
  for (const name of Object.keys(DRAW)) {
    try {
      const made = await within(DRAW[name](env, prompt), DRAWING);
      const bytes = typeof made?.image === "string" ? bytesOf(made.image) : made instanceof Uint8Array ? made : null, type = bytes && typeOf(bytes);
      if (type) return { bytes, type, model: name };
      console.warn(`pictures: ${name} gave no picture`);
    } catch (error) { quiet(error); }
  }
  return null;
}
/** The picture at 768 and 256 px as JPEG through the Images binding (its free share: 5,000 a month); without it, as drawn. */
async function sizes(env, { bytes, type }) {
  const one = async (side, quality) => {
    const out = await env.IMAGES.input(new Blob([bytes]).stream()).transform({ width: side, height: side, fit: "cover" }).output({ format: "image/jpeg", quality });
    return new Uint8Array(await out.response().arrayBuffer());
  };
  if (env.IMAGES) {
    try { return { type: "image/jpeg", image: await one(SIDE, 85), small: await one(SMALL, 80) }; } catch (error) { quiet(error); }
  }
  return { type, image: bytes, small: null };
}

// ---------- The answers ----------

// english: the request as the painter got it, for the English site when it was asked in another language.
const row = (one) => ({ id: one.id, prompt: one.prompt, english: one.english ?? null, nick: one.nick ?? null, created: one.created, likes: one.likes, ...(one.adult ? { adult: true } : {}) });
// The name as others are allowed to see it (shown() in worker/players.js), as it is now: renamed, or rated later.
// A name that is gone (deleted by its player, or the player not seen for 90 days, worker/players.js) is gone here too: the name
// kept with the picture is for the owner's page only and may be one the AI has marked.
const LIST = "SELECT p.id, p.prompt, p.english, p.created, p.likes, p.adult, p.player, n.name, n.rated FROM pictures p LEFT JOIN players n ON n.id = p.player";
const named = (one) => ({ ...one, nick: one.player && one.name ? shown({ id: one.player, name: one.name, rated: one.rated })[0] : null });

/** /api/pictures and /api/pictures/... */
export async function pictures(request, env, ctx) {
  if (!env.DB) return reply({ error: "no database" }, 503);
  const url = new URL(request.url), path = url.pathname.split("/").slice(3); // after /api/pictures
  const POST = request.method === "POST";
  if (!POST && request.method !== "GET") return new Response(null, { status: 405, headers: { Allow: "GET, POST" } });
  if (POST && request.headers.get("Origin") !== url.origin) return new Response(null, { status: 403 });
  await tables(env);

  if (!path.length && POST) return paint(request, env, ctx);
  // The gallery: the newest or the liked most; the 18+ tab apart, newest first. The walls of the house read the first two only.
  if (!path.length && request.method === "GET") {
    const page = Math.min(500, Math.max(0, Number.parseInt(url.searchParams.get("page") ?? "0", 10) || 0));
    const adult = url.searchParams.get("adult") === "1";
    const order = !adult && url.searchParams.get("sort") === "top" ? "p.likes DESC, p.created DESC" : "p.created DESC";
    const { results } = await env.DB.prepare(`${LIST} WHERE p.removed IS NULL AND p.adult = ? ORDER BY ${order} LIMIT ? OFFSET ?`).bind(adult ? 1 : 0, PAGE + 1, page * PAGE).all();
    // Not kept by the browser: a page asked again right after a picture or a like must have it.
    return reply({ pictures: results.slice(0, PAGE).map((one) => row(named(one))), more: results.length > PAGE });
  }
  const id = Number.parseInt(path[0], 10);
  if (!(id > 0) || String(id) !== path[0]) return reply({ error: "Not found" }, 404);
  if (path.length === 1 && request.method === "GET") {
    const one = await env.DB.prepare(`${LIST} WHERE p.id = ? AND p.removed IS NULL`).bind(id).first();
    return one ? Response.json(row(named(one)), { headers: { "Cache-Control": "public, max-age=20" } }) : reply({ error: "Not found" }, 404);
  }
  if (path.length === 2 && path[1] === "image" && request.method === "GET") return image(request, env, ctx, id);
  // A like: one from each player, or each visit of one who has no name.
  if (path.length === 2 && path[1] === "like" && POST) {
    if (await slow(env.PLAYER_LIMIT, request)) return reply({ error: "slow" }, 429);
    const asked = await body(request), who = await player(request, env, asked).catch(() => null);
    const voter = who?.id ?? (/^[\w-]{16,40}$/.test(asked?.visit ?? "") ? `visit:${asked.visit}` : null);
    if (!voter) return reply({ error: "who" }, 400);
    if (!(await env.DB.prepare("SELECT id FROM pictures WHERE id = ? AND removed IS NULL").bind(id).first())) return reply({ error: "Not found" }, 404);
    const { meta } = await env.DB.prepare("INSERT OR IGNORE INTO picture_likes (picture, voter, at) VALUES (?, ?, ?)").bind(id, voter, Date.now()).run();
    if (meta?.changes ?? 1) await env.DB.prepare("UPDATE pictures SET likes = (SELECT COUNT(*) FROM picture_likes WHERE picture = ?) WHERE id = ?").bind(id, id).run();
    const { likes } = await env.DB.prepare("SELECT likes FROM pictures WHERE id = ?").bind(id).first();
    return reply({ likes });
  }
  return reply({ error: "Not found" }, 404);
}

// A picture never changes, so it is kept in the data centre's cache and the browser's for a day; when the owner takes one
// down, the gallery stops naming it at once and this data centre forgets it.
const DAY = 24 * 3600;
export const imageKey = (site, id, small) => new URL(`/api/pictures/${id}/image${small ? "?size=small" : ""}`, site).href;
/** The bytes of a picture for the owner's pages too, taken down or not: { type, bytes } or null. */
export const bytesOfPicture = (env, id, small, { removed = false } = {}) => env.DB.prepare(`SELECT type, ${small ? "COALESCE(small, image)" : "image"} AS bytes FROM pictures WHERE id = ?${removed ? "" : " AND removed IS NULL"}`).bind(id).first();
async function image(request, env, ctx, id) {
  const small = new URL(request.url).searchParams.get("size") === "small", key = imageKey(request.url, id, small), cache = globalThis.caches?.default;
  const kept = await cache?.match(key);
  if (kept) return kept;
  const one = await bytesOfPicture(env, id, small);
  if (!one) return reply({ error: "Not found" }, 404);
  // A small copy is made only when the large one is a JPEG of the same binding, so the type of the row fits both.
  const answer = new Response(new Uint8Array(one.bytes), { headers: { "Content-Type": one.type, "Cache-Control": `public, max-age=${DAY}`, "X-Content-Type-Options": "nosniff" } });
  if (cache) ctx.waitUntil(cache.put(key, answer.clone()).catch(quiet));
  return answer;
}

/** POST /api/pictures */
async function paint(request, env, ctx) {
  if (await slow(env.PICTURE_LIMIT, request)) return reply({ error: "slow" }, 429);
  const asked = await body(request), prompt = plain(typeof asked?.prompt === "string" ? asked.prompt : "").slice(0, LENGTH);
  if (!prompt) return reply({ error: "no request" }, 400);
  if (never(innocent(prompt))) return reply({ error: "refused" }, 403);
  const visit = /^[\w-]{16,40}$/.test(asked.visit ?? "") ? asked.visit : null, who = await player(request, env, asked).catch(() => null);
  // A player's name cannot be made up, a visit can: whoever has a name draws from its share.
  const asker = who ? `player:${who.id}` : visit ? `visit:${visit}` : null, now = Date.now();
  const used = await env.DB.prepare("SELECT COUNT(*) AS asks, SUM(drawn) AS drawn, SUM(drawn * (asker IS ?)) AS mine, SUM(drawn * (at >= ?)) AS hour FROM picture_asks WHERE at >= ?")
    .bind(asker, now - HOUR, today()).first().catch(quiet);
  // The owner's computer paints for free: while its painting line is up, the day's share of Workers AI does not stop a picture,
  // and the day may have more of them (the per-visitor and hourly shares stay, so that nobody keeps the computer busy).
  const painter = env.OWN_PAINTER ?? ownPaint(env, ctx), home = painter ? await (env.OWN_PAINTER ? Promise.resolve(true) : painting(env, ctx)) : false;
  const cloudy = used?.drawn >= DAILY.all; // past the cloud's share of the day; the computer may still paint
  if (used?.asks >= DAILY.asks || (cloudy && !home) || used?.drawn >= DAILY.all * DAILY.home) return over();
  if (used?.mine >= (asker ? DAILY.visit : DAILY.strangers)) return over({ mine: true });
  if (used?.hour >= DAILY.hour) return reply({ error: "hour" }, 429);
  // Nothing is asked once the day's free share of Workers AI cannot pay for a painting (worker/budget.js): asked anyway, every
  // model would answer 4006 and the visitor would hear "try in a minute" all day long. The computer paints without it.
  const shut = await closed(env, "pictures", COST);
  if (shut && !home) return over();

  const models = { AI: env.AI, OWN: env.OWN_MODEL ?? own(env, ctx) }; // OWN_MODEL: a stand-in in work/check-worker.mjs
  const said = await first(models, (model) => check(models, model, prompt), { patience: PATIENCE, limit: LIMIT }).catch(quiet);
  const started = Date.now(), log = (drawn) => env.DB.prepare("INSERT INTO picture_asks (at, asker, drawn) VALUES (?, ?, ?)").bind(started, asker, drawn).run().catch(quiet);
  // Nothing goes to a painter that no model has looked at: a list of words misses too much of what a picture can be asked to show.
  // A model that failed because the day's share is gone has closed the day (worker/budget.js): that is said as it is.
  const failed = async () => ((await closed(env, "pictures", COST)) ? over() : reply({ error: "busy" }, 503));
  if (!said) return failed();
  const sorted = settle(said.word, prompt, said.english);
  // Explicit pictures are drawn only by the owner's computer and go to the 18+ tab; with it off they wait for another time.
  if (sorted === "refused" || (sorted === "explicit" && !home)) { ctx.waitUntil(log(0)); return reply({ error: sorted }, 403); }
  const explicit = sorted === "explicit", adult = explicit || sorted === "adult";
  // Nothing for adults is drawn for whoever has not said they are 18 or older (src/adult.js): the page asks and sends it again.
  if (adult && asked.adult !== true) { ctx.waitUntil(log(0)); return reply({ error: "age" }, 403); }

  // Without a model's English the visitor's own words go: klein reads other languages too, if worse.
  const english = said.english || prompt;
  const drawn = await draw(env, brief(english, adult), { painter: home ? painter : null, cloud: !explicit && !shut && !cloudy, home: english });
  if (!drawn) { ctx.waitUntil(log(0)); return failed(); }
  const kept = await sizes(env, drawn);
  if (kept.image.length > MOST) { ctx.waitUntil(log(0)); return reply({ error: "busy" }, 503); }
  await log(1);
  const nick = who ? shown(who)[0] : null;
  // nick: the name as it was, for the owner's page; others see it through LIST, as it is now.
  const { meta } = await env.DB.prepare("INSERT INTO pictures (prompt, english, player, nick, visit, created, model, type, image, small, adult) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(prompt, said.english || null, who?.id ?? null, who?.name ?? null, visit, started, drawn.model, kept.type, kept.image, kept.small, adult ? 1 : 0).run();
  const id = meta?.last_row_id ?? Number((await env.DB.prepare("SELECT id FROM pictures WHERE created = ? AND prompt = ? ORDER BY id DESC").bind(started, prompt).first())?.id);
  if (telling(env) && id) ctx.waitUntil(tell(env, { id, prompt, english: said.english, nick: who?.name ?? null, model: drawn.model, image: kept.image, type: kept.type, adult }).catch(quiet));
  return reply({ id, prompt, english: said.english || null, nick, created: started, likes: 0, ...(adult ? { adult: true } : {}) });
}

// ---------- The owner hears of every new picture and can take it down or move it ----------
// The models sort what is asked, but the owner's one is small and uncensored: whatever they let through, he sees it the same
// minute, without a sound, with URL buttons to signed pages (worker/admin.js; the bot takes no updates). All of them are on
// /admin/pictures (worker/pictures-admin.js).

export const NAMES = { klein: "FLUX.2 klein", schnell: "FLUX.1 schnell", own: "FLUX.2 klein (PC)" };
export function notice(one) {
  const english = one.english && one.english.toLowerCase() !== one.prompt.toLowerCase() ? `\n<i>${escape(one.english.slice(0, 300))}</i>` : "";
  return `<b>Новая картина${one.adult ? " 18+" : ""} в доме Montix</b>\n«${escape(one.prompt.slice(0, 400))}»${english}\n<i>${one.nick ? `От ${escape(one.nick)}` : "Без ника"}, ${escape(NAMES[one.model] ?? one.model ?? "?")}</i>`;
}
async function tell(env, one) {
  const button = async (text, act) => ({ text, url: await link(env, "picture", { id: one.id, do: act }) });
  const row = await Promise.all([button("Убрать", "remove"), one.adult ? button("В общую", "ok") : button("В 18+", "adult")]);
  const markup = { inline_keyboard: [row, [{ text: "Все картины", url: await link(env, "pictures", {}, { days: 30 }) }]] };
  // The picture itself, sent as a file: the owner sees what hangs there without opening anything.
  const data = new FormData();
  for (const [name, value] of Object.entries({ chat_id: env.TELEGRAM_CHAT, caption: notice(one), parse_mode: "HTML", disable_notification: "true", reply_markup: JSON.stringify(markup) })) data.append(name, value);
  data.append("photo", new Blob([one.image], { type: one.type }), `picture-${one.id}.${one.type.split("/")[1]}`);
  const answer = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_TOKEN}/sendPhoto`, { method: "POST", body: data }).then((response) => response.json()).catch((error) => ({ ok: false, description: error.message }));
  if (answer.ok) return answer;
  console.warn("telegram sendPhoto:", answer.description);
  return telegram(env, "sendMessage", { text: notice(one), parse_mode: "HTML", disable_notification: true, link_preview_options: { is_disabled: true }, reply_markup: markup });
}

// ---------- What the owner's buttons and list do to pictures: ids are whole numbers, at most 50 (D1 takes 100 values) ----------

const each = (ids) => ids.map(() => "?").join(", ");
// This data centre forgets the bytes at once; others keep them at most a day, but no list names them any more.
const forgetImages = (site, ids) => Promise.all(ids.flatMap((id) => [false, true].map((small) => globalThis.caches?.default?.delete(imageKey(site, id, small)).catch(() => false))));
/** Takes pictures down: off the walls, out of the gallery and /api/pictures/:id. Their likes stay, for when they come back. */
export async function hide(env, ids, site) {
  if (!ids.length) return;
  await env.DB.prepare(`UPDATE pictures SET removed = ? WHERE removed IS NULL AND id IN (${each(ids)})`).bind(Date.now(), ...ids).run();
  await forgetImages(site, ids);
}
/** Puts pictures that were taken down back where they were (the gallery or its 18+ tab). */
export const unhide = (env, ids) => (ids.length ? env.DB.prepare(`UPDATE pictures SET removed = NULL WHERE id IN (${each(ids)})`).bind(...ids).run() : null);
/** Moves pictures to the 18+ tab or out of it; a hidden one is put back too: the owner has said where it belongs. */
export const move = (env, ids, adult) => (ids.length ? env.DB.prepare(`UPDATE pictures SET adult = ?, removed = NULL WHERE id IN (${each(ids)})`).bind(adult ? 1 : 0, ...ids).run() : null);
/** Deletes pictures for good, only those already taken down: the row, its bytes and its likes. */
export async function purge(env, ids, site) {
  if (!ids.length) return [];
  const { results } = await env.DB.prepare(`SELECT id FROM pictures WHERE removed IS NOT NULL AND id IN (${each(ids)})`).bind(...ids).all();
  const gone = results.map(({ id }) => id);
  if (!gone.length) return [];
  await env.DB.batch([env.DB.prepare(`DELETE FROM picture_likes WHERE picture IN (${each(gone)})`).bind(...gone), env.DB.prepare(`DELETE FROM pictures WHERE id IN (${each(gone)})`).bind(...gone)]);
  await forgetImages(site, gone);
  return gone;
}

export const where = (one) => (one.removed ? "скрыта, в галерее её нет" : one.adult ? "в галерее 18+" : "в общей галерее, на стенах дома");
const DO = { remove: "Убрать из галереи", adult: "Перенести в 18+", ok: "Перенести в общую галерею" };
/** A small picture the owner's page may show, taken down or not: a signed address of /admin/picture-image. */
export const thumbnail = async (env, signed, one) => `<img class="thumb" src="${escape(await link(env, "picture-image", { id: one.id }, { until: signed.until }))}" width="256" height="256" alt="" loading="lazy" decoding="async">`;
const STYLE = ".thumb { display: block; width: 100%; max-width: 256px; height: auto; aspect-ratio: 1; margin: 0 auto 10px; border-radius: 10px; background: var(--line); }";
const card = async (env, signed, one) => `<div class="card">${await thumbnail(env, signed, one)}<b>«${escape(one.prompt)}»</b><p class="muted">${one.nick ? `От ${escape(one.nick)}` : "Без ника"} · ${escape(when(one.created))} · ${Number(one.likes) || 0} ♥<br>Сейчас: ${where(one)}</p></div>`;
const gone = { title: "Картины нет", body: '<p class="card">Её удалили навсегда.</p>', status: 404 };
const find = async (env, id) => (/^\d{1,12}$/.test(id ?? "") ? env.DB.prepare("SELECT id, prompt, english, nick, created, likes, adult, removed, model FROM pictures WHERE id = ?").bind(Number(id)).first() : null);
const everything = async (env, signed) => `<p><a href="${escape(await link(env, "pictures", {}, { until: signed.until }))}">Все картины</a></p>`;
export const pages = {
  // The buttons under a picture in Telegram.
  picture: {
    async show(env, signed) {
      await tables(env);
      const one = await find(env, signed.params.id), act = signed.params.do;
      if (!one || !DO[act]) return gone;
      const done = act === "remove" ? one.removed : !one.removed && ((act === "adult" && one.adult) || (act === "ok" && !one.adult));
      return { title: `${DO[act]}?`, style: STYLE, body: await card(env, signed, one) + (done ? `<p class="muted">${act === "remove" ? "Она уже убрана." : "Она уже там."}</p>` : form(signed, "", DO[act], { danger: act === "remove" })) + await everything(env, signed) };
    },
    async act(env, signed) {
      await tables(env);
      const one = await find(env, signed.params.id), act = signed.params.do;
      if (!one || !DO[act]) return gone;
      if (act === "remove") {
        await hide(env, [one.id], signed.url.href);
        return { title: "Убрано", body: `<div class="card"><b>«${escape(one.prompt)}»</b></div><p class="muted">Со стен дома Montix и из галереи пропадёт в течение минуты. Вернуть её можно на странице всех картин.</p>${await everything(env, signed)}` };
      }
      await move(env, [one.id], act === "adult");
      return { title: "Перенесено", style: STYLE, body: await card(env, signed, await find(env, one.id)) + await everything(env, signed) };
    }
  },
  // The picture itself for the owner's pages: a hidden one is not served anywhere else.
  "picture-image": {
    async show(env, signed) {
      await tables(env);
      const id = /^\d{1,12}$/.test(signed.params.id ?? "") ? Number(signed.params.id) : 0;
      const one = id ? await bytesOfPicture(env, id, signed.params.size !== "large", { removed: true }) : null;
      if (!one) return new Response(null, { status: 404 });
      return new Response(new Uint8Array(one.bytes), { headers: { "Content-Type": one.type, "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" } });
    }
  }
};

/** The log of requests is needed only for today's counts. */
export async function sweep(env) {
  if (!env.DB) return;
  await tables(env);
  await env.DB.prepare("DELETE FROM picture_asks WHERE at < ?").bind(Date.now() - 2 * DAY * 1000).run();
}
