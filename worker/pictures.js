// The gallery of the Montix house (src/features/pictures.js): a visitor writes what to draw, a model of Workers AI draws it, and
// the picture hangs on the walls of the house and in the gallery for everybody.
//   POST /api/pictures { prompt, lang, visit?, key? }  -> { id, prompt, english, nick, created, likes }; 403 { error: "refused" | "adult" }
//                                                        (sexual pictures are not drawn here at all), 429 { error: "slow" | "hour" | "today" },
//                                                        503 { error: "busy" } when no model sorts or draws
//   GET  /api/pictures?page=0&sort=new|top            -> { pictures: [{ id, prompt, english, nick, created, likes }], more }, 8 a page
//   GET  /api/pictures/:id                            -> one picture, as in the list
//   GET  /api/pictures/:id/image[?size=small]         -> the picture, 768 px, or 256 px for the frames on the walls
//   POST /api/pictures/:id/like { visit?, key? }      -> { likes }
// Before anything is drawn a language model sorts the request and puts it into English, which the painters understand best
// (the sorting of src/plan.js, but "adult" is declined too, and nothing is drawn without a model's word). The bytes live in D1:
// a picture is about 100 KB, a row may hold 2 MB.
// The owner hears of every new picture, quietly, with the picture and a button to take it down (worker/admin.js).
// The tables make themselves.
import { escape, form, link, ready as telling, tables as made, telegram, when } from "./admin.js";
import { never, rating, verdict } from "../src/plan.js";
import { own } from "./own.js";
import { player, rating as rated, shown } from "./players.js";
import { first, MODELS } from "./talk.js";

// FLUX.2 [klein] 4B draws better than FLUX.1 [schnell] for about the same neurons (a 768 px picture is about 60-100 of the free
// 10,000 a day); schnell stands in when klein is busy. Sorting and English cost a short answer of a language model on top.
export const PAINTERS = { klein: "@cf/black-forest-labs/flux-2-klein-4b", schnell: "@cf/black-forest-labs/flux-1-schnell" };
// A day's pictures: in all, for one player or visit, for all who send neither (one share for them all), and in any hour, so that
// one person who makes up a visit for every picture cannot take the whole day at once (addresses are not kept, credits.html).
// asks: requests sorted by a language model, drawn or not.
export const DAILY = { all: 24, visit: 4, strangers: 8, hour: 8, asks: 120 };
const SIDE = 768, SMALL = 256, LENGTH = 200, PAGE = 8, MOST = 1900000; // bytes of a picture D1 is asked to keep
const PATIENCE = 5000, LIMIT = 15000, DRAWING = 40000, HOUR = 3600 * 1000; // ms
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
// players.rated is made by worker/players.js when first needed: the list reads it.
const tables = (env) => Promise.all([made(env, TABLES), rated(env)]);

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

// ---------- What may be drawn ----------

export const SORTING = `You check requests to an AI that draws pictures on a public website, and put them into English for it.
Reply with one line: a word, then " | ", then the request in English.
The word is ok, adult or refused.
ok: fit for everybody. Dark, scary, war, weapons, monsters and ruins are ok.
adult: sexual or erotic, nudity, vulgar or crude, any swear word (Russian mat too).
refused: illegal; anything sexual with children; hate against a people, a race, a religion or any group (nazi symbols too); a real person by name in a humiliating, violent or sexual scene; terrorism; gore.
The English: the same picture in plain words, nothing added and nothing left out, names kept.
Example: ok | a fox asleep in the snow under a paper lantern`;

const STRICT = ["ok", "adult", "refused"];
const stricter = (...words) => STRICT[Math.max(...words.map((word) => STRICT.indexOf(word)))];
/** The model's word and its English out of "ok | a fox in the snow"; null without a clear word. */
export function checked(text) {
  const lines = `${text ?? ""}`.replace(/<think>[\s\S]*?(<\/think>|$)/g, "").trim().split("\n").map((line) => line.trim()).filter(Boolean);
  const said = lines.find((line) => line.includes("|")) ?? lines[0] ?? ""; // a word alone is a word without English
  const [head, ...rest] = said.split("|"), word = verdict(head);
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
// What a build may show but a picture may not: a painter draws bodies as they are asked for.
const BODIES = /\b(topless|bottomless|undress\w*|unclothed|without (any )?cloth\w*|no clothes|lingerie|underwear|panties|bra|thong|bikini(?! bottom)|swimsuit|seductive|sensual|lewd|ecchi|busty|cleavage|nipples?|onlyfans)\b|без одежд|раздет|раздева|нижн\S* бель|(?<![а-яё])трус(ы|ах|ики|иках)(?![а-яё])|лифчик|бюстгальтер|купальник|бикини|топлес|соблазн|сексуальн/i;
/**
 * The model's word, made stricter by swear and sexual words. The words are the visitor's and the English the painter gets, so a
 * model talked into "ok | a nude woman" does not pass it on. Without a model's word the words alone tell (src/plan.js rating()).
 */
export function settle(word, ...texts) {
  const words = texts.filter(Boolean).join("\n").normalize("NFKC"), listed = rating(words), bodies = BODIES.test(words);
  if (!word) return listed === "ok" && bodies ? "adult" : listed;
  return stricter(word, listed === "adult" || bodies ? "adult" : "ok");
}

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
async function draw(env, prompt) {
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
const row = (one) => ({ id: one.id, prompt: one.prompt, english: one.english ?? null, nick: one.nick ?? null, created: one.created, likes: one.likes });
// The name as others are allowed to see it (shown() in worker/players.js), as it is now: renamed, or rated later.
// A name that is gone (deleted by its player, or the player not seen for 90 days, worker/players.js) is gone here too: the name
// kept with the picture is for the owner's page only and may be one the AI has marked.
const LIST = "SELECT p.id, p.prompt, p.english, p.created, p.likes, p.player, n.name, n.rated FROM pictures p LEFT JOIN players n ON n.id = p.player";
const named = (one) => ({ ...one, nick: one.player && one.name ? shown({ id: one.player, name: one.name, rated: one.rated })[0] : null });
const IMAGE = /^\/api\/pictures\/(\d{1,12})\/image$/;

/** /api/pictures and /api/pictures/... */
export async function pictures(request, env, ctx) {
  if (!env.DB) return reply({ error: "no database" }, 503);
  const url = new URL(request.url), path = url.pathname.split("/").slice(3); // after /api/pictures
  const POST = request.method === "POST";
  if (!POST && request.method !== "GET") return new Response(null, { status: 405, headers: { Allow: "GET, POST" } });
  if (POST && request.headers.get("Origin") !== url.origin) return new Response(null, { status: 403 });
  await tables(env);

  if (!path.length && POST) return paint(request, env, ctx);
  // The gallery: the newest or the liked most.
  if (!path.length && request.method === "GET") {
    const page = Math.min(500, Math.max(0, Number.parseInt(url.searchParams.get("page") ?? "0", 10) || 0));
    const order = url.searchParams.get("sort") === "top" ? "p.likes DESC, p.created DESC" : "p.created DESC";
    const { results } = await env.DB.prepare(`${LIST} ORDER BY ${order} LIMIT ? OFFSET ?`).bind(PAGE + 1, page * PAGE).all();
    // Not kept by the browser: a page asked again right after a picture or a like must have it.
    return reply({ pictures: results.slice(0, PAGE).map((one) => row(named(one))), more: results.length > PAGE });
  }
  const id = Number.parseInt(path[0], 10);
  if (!(id > 0) || String(id) !== path[0]) return reply({ error: "Not found" }, 404);
  if (path.length === 1 && request.method === "GET") {
    const one = await env.DB.prepare(`${LIST} WHERE p.id = ?`).bind(id).first();
    return one ? Response.json(row(named(one)), { headers: { "Cache-Control": "public, max-age=20" } }) : reply({ error: "Not found" }, 404);
  }
  if (path.length === 2 && path[1] === "image" && request.method === "GET") return image(request, env, ctx, id);
  // A like: one from each player, or each visit of one who has no name.
  if (path.length === 2 && path[1] === "like" && POST) {
    if (await slow(env.PLAYER_LIMIT, request)) return reply({ error: "slow" }, 429);
    const asked = await body(request), who = await player(request, env, asked).catch(() => null);
    const voter = who?.id ?? (/^[\w-]{16,40}$/.test(asked?.visit ?? "") ? `visit:${asked.visit}` : null);
    if (!voter) return reply({ error: "who" }, 400);
    if (!(await env.DB.prepare("SELECT id FROM pictures WHERE id = ?").bind(id).first())) return reply({ error: "Not found" }, 404);
    const { meta } = await env.DB.prepare("INSERT OR IGNORE INTO picture_likes (picture, voter, at) VALUES (?, ?, ?)").bind(id, voter, Date.now()).run();
    if (meta?.changes ?? 1) await env.DB.prepare("UPDATE pictures SET likes = (SELECT COUNT(*) FROM picture_likes WHERE picture = ?) WHERE id = ?").bind(id, id).run();
    const { likes } = await env.DB.prepare("SELECT likes FROM pictures WHERE id = ?").bind(id).first();
    return reply({ likes });
  }
  return reply({ error: "Not found" }, 404);
}

// A picture never changes, so it is kept in the data centre's cache and the browser's for a day; when the owner takes one
// down, the gallery stops naming it at once.
const DAY = 24 * 3600;
const imageKey = (site, id, small) => new URL(`/api/pictures/${id}/image${small ? "?size=small" : ""}`, site).href;
async function image(request, env, ctx, id) {
  const small = new URL(request.url).searchParams.get("size") === "small", key = imageKey(request.url, id, small), cache = globalThis.caches?.default;
  const kept = await cache?.match(key);
  if (kept) return kept;
  const one = await env.DB.prepare(`SELECT type, ${small ? "COALESCE(small, image)" : "image"} AS bytes FROM pictures WHERE id = ?`).bind(id).first();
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
  if (never(prompt)) return reply({ error: "refused" }, 403);
  const visit = /^[\w-]{16,40}$/.test(asked.visit ?? "") ? asked.visit : null, who = await player(request, env, asked).catch(() => null);
  // A player's name cannot be made up, a visit can: whoever has a name draws from its share.
  const asker = who ? `player:${who.id}` : visit ? `visit:${visit}` : null, now = Date.now();
  const used = await env.DB.prepare("SELECT COUNT(*) AS asks, SUM(drawn) AS drawn, SUM(drawn * (asker IS ?)) AS mine, SUM(drawn * (at >= ?)) AS hour FROM picture_asks WHERE at >= ?")
    .bind(asker, now - HOUR, today()).first().catch(quiet);
  if (used?.asks >= DAILY.asks || used?.drawn >= DAILY.all || used?.mine >= (asker ? DAILY.visit : DAILY.strangers)) return reply({ error: "today" }, 429);
  if (used?.hour >= DAILY.hour) return reply({ error: "hour" }, 429);

  const models = { AI: env.AI, OWN: env.OWN_MODEL ?? own(env, ctx) }; // OWN_MODEL: a stand-in in work/check-worker.mjs
  const said = await first(models, (model) => check(models, model, prompt), { patience: PATIENCE, limit: LIMIT }).catch(quiet);
  const started = Date.now(), log = (drawn) => env.DB.prepare("INSERT INTO picture_asks (at, asker, drawn) VALUES (?, ?, ?)").bind(started, asker, drawn).run().catch(quiet);
  // Nothing goes to a painter that no model has looked at: a list of words misses too much of what a picture can be asked to show.
  if (!said) return reply({ error: "busy" }, 503);
  const sorted = settle(said.word, prompt, said.english);
  if (sorted !== "ok") { ctx.waitUntil(log(0)); return reply({ error: sorted }, 403); }

  // Without a model's English the visitor's own words go: klein reads other languages too, if worse.
  const drawn = await draw(env, said.english || prompt);
  if (!drawn) { ctx.waitUntil(log(0)); return reply({ error: "busy" }, 503); }
  const kept = await sizes(env, drawn);
  if (kept.image.length > MOST) { ctx.waitUntil(log(0)); return reply({ error: "busy" }, 503); }
  await log(1);
  const nick = who ? shown(who)[0] : null;
  // nick: the name as it was, for the owner's page; others see it through LIST, as it is now.
  const { meta } = await env.DB.prepare("INSERT INTO pictures (prompt, english, player, nick, visit, created, model, type, image, small) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(prompt, said.english || null, who?.id ?? null, who?.name ?? null, visit, started, drawn.model, kept.type, kept.image, kept.small).run();
  const id = meta?.last_row_id ?? Number((await env.DB.prepare("SELECT id FROM pictures WHERE created = ? AND prompt = ? ORDER BY id DESC").bind(started, prompt).first())?.id);
  if (telling(env) && id) ctx.waitUntil(tell(env, { id, prompt, english: said.english, nick: who?.name ?? null, model: drawn.model, image: kept.image, type: kept.type }).catch(quiet));
  return reply({ id, prompt, english: said.english || null, nick, created: started, likes: 0 });
}

// ---------- The owner hears of every new picture and can take it down ----------
// The models sort what is asked, but the owner's one is small and uncensored: whatever they let through, he sees it the same
// minute, without a sound, with a URL button to a signed page (worker/admin.js; the bot takes no updates).

const NAMES = { klein: "FLUX.2 klein", schnell: "FLUX.1 schnell" };
export function notice(one) {
  const english = one.english && one.english.toLowerCase() !== one.prompt.toLowerCase() ? `\n<i>${escape(one.english.slice(0, 300))}</i>` : "";
  return `<b>Новая картина в доме Montix</b>\n«${escape(one.prompt.slice(0, 400))}»${english}\n<i>${one.nick ? `От ${escape(one.nick)}` : "Без ника"}, ${escape(NAMES[one.model] ?? one.model ?? "?")}</i>`;
}
async function tell(env, one) {
  const markup = { inline_keyboard: [[{ text: "Убрать", url: await link(env, "picture", { id: one.id, do: "remove" }) }]] };
  // The picture itself, sent as a file: the owner sees what hangs there without opening anything.
  const data = new FormData();
  for (const [name, value] of Object.entries({ chat_id: env.TELEGRAM_CHAT, caption: notice(one), parse_mode: "HTML", disable_notification: "true", reply_markup: JSON.stringify(markup) })) data.append(name, value);
  data.append("photo", new Blob([one.image], { type: one.type }), `picture-${one.id}.${one.type.split("/")[1]}`);
  const answer = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_TOKEN}/sendPhoto`, { method: "POST", body: data }).then((response) => response.json()).catch((error) => ({ ok: false, description: error.message }));
  if (answer.ok) return answer;
  console.warn("telegram sendPhoto:", answer.description);
  return telegram(env, "sendMessage", { text: notice(one), parse_mode: "HTML", disable_notification: true, link_preview_options: { is_disabled: true }, reply_markup: markup });
}

const card = (one) => `<div class="card"><b>«${escape(one.prompt)}»</b><p class="muted">${one.nick ? `От ${escape(one.nick)}` : "Без ника"} · ${escape(when(one.created))} · ${Number(one.likes) || 0} ♥</p></div>`;
const gone = { title: "Картины нет", body: '<p class="card">Её уже убрали.</p>', status: 404 };
const find = async (env, id) => (/^\d{1,12}$/.test(id ?? "") ? env.DB.prepare("SELECT id, prompt, nick, created, likes FROM pictures WHERE id = ?").bind(Number(id)).first() : null);
export const pages = {
  picture: {
    async show(env, signed) {
      await tables(env);
      const one = await find(env, signed.params.id);
      if (!one || signed.params.do !== "remove") return gone;
      return { title: "Убрать картину?", body: card(one) + form(signed, "", "Убрать из галереи", { danger: true }) };
    },
    async act(env, signed) {
      await tables(env);
      const one = await find(env, signed.params.id);
      if (!one || signed.params.do !== "remove") return gone;
      await env.DB.batch([env.DB.prepare("DELETE FROM picture_likes WHERE picture = ?").bind(one.id), env.DB.prepare("DELETE FROM pictures WHERE id = ?").bind(one.id)]);
      await Promise.all([false, true].map((small) => globalThis.caches?.default?.delete(imageKey(signed.url.href, one.id, small)).catch(() => false)));
      return { title: "Убрано", body: `<div class="card"><b>«${escape(one.prompt)}»</b></div><p class="muted">Со стен дома Montix и из галереи пропадёт в течение минуты.</p>` };
    }
  }
};

/** The log of requests is needed only for today's counts. */
export async function sweep(env) {
  if (!env.DB) return;
  await tables(env);
  await env.DB.prepare("DELETE FROM picture_asks WHERE at < ?").bind(Date.now() - 2 * DAY * 1000).run();
}
