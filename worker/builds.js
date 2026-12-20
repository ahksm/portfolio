// The AI builder of the plot north-east of the winter square (src/features/builder.js) and the gallery of what it built.
//   POST /api/plan { prompts: [text, ...], base?, lang, visit? } -> { ticket, plan, adult, model }
//        prompts: the first request and every addition; base: the plan they add to. A model writes the plan in the language
//        of src/plan.js; without an answer it is guessed from the words (model "words"). At the same time a model sorts the
//        request (SORTING in src/plan.js): ok, adult or refused. 403 { error: "refused" } for what is not built at all,
//        429 { error: "slow" | "today" }.
//   POST /api/builds { ticket, parent?, key? }    keeps a plan in the gallery -> { id, adult }; the request and the plan are sorted
//                                                 once more, a refused one is not kept (403)
//   GET  /api/builds?page=0&sort=new|top          the gallery, 8 a page -> { builds: [{ id, prompts, nick, created, likes }], more }
//   GET  /api/builds?page=0&adult=1               only the builds for adults; never in the other lists
//   GET  /api/builds/:id                          one build with its plan -> { id, prompts, plan, nick, created, likes, adult, parent }
//   POST /api/builds/:id/like { visit?, key? }    -> { likes }
// A plan is kept for a day as a ticket, so that only what a model or the guess has made gets into the gallery, never a plan
// written by hand. The tables make themselves.
import { escape, form, link, ready as telling, telegram, when } from "./admin.js";
import { SORTING, clean, guess, messages, never, rating, read, verdict } from "../src/plan.js";
import { own } from "./own.js";
import { player } from "./players.js";
import { first, MODELS } from "./talk.js";

// Plans cost more of the free share than lines of talk: a few cloud ones a day, the own model as many as it likes.
const DAILY = { qwen: 10, cloud: 30, all: 400, visit: 15, saves: 20 };
const PATIENCE = 6000, LIMIT = 22000; // ms: a plan is longer than a line of talk
const PAGE = 8, KEPT = 24 * 3600 * 1000, PROMPTS = 6, LENGTH = 200;
const TABLES = [
  `CREATE TABLE IF NOT EXISTS plans (id TEXT PRIMARY KEY, visit TEXT, at INTEGER NOT NULL, prompts TEXT NOT NULL, plan TEXT NOT NULL, adult INTEGER NOT NULL, model TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS plans_at ON plans (at)`,
  `CREATE TABLE IF NOT EXISTS builds (id INTEGER PRIMARY KEY AUTOINCREMENT, prompts TEXT NOT NULL, plan TEXT NOT NULL, nick TEXT, player TEXT, created INTEGER NOT NULL, adult INTEGER NOT NULL, likes INTEGER NOT NULL DEFAULT 0, parent INTEGER, model TEXT, ticket TEXT UNIQUE)`,
  `CREATE INDEX IF NOT EXISTS builds_list ON builds (adult, created)`,
  `CREATE INDEX IF NOT EXISTS builds_top ON builds (adult, likes, created)`,
  `CREATE TABLE IF NOT EXISTS likes (build INTEGER NOT NULL, voter TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (build, voter))`
];
const ready = new WeakMap(); // database -> its tables are there: once in the life of an isolate
function tables(db) {
  if (!ready.has(db)) ready.set(db, db.batch(TABLES.map((sql) => db.prepare(sql))).catch((error) => { ready.delete(db); throw error; }));
  return ready.get(db);
}

const reply = (data, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
const plain = (text) => String(text).replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim();
const ticketOf = () => [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, "0")).join("");
async function body(request) {
  try { const text = await request.text(); if (text.length < 8000) return JSON.parse(text) ?? null; } catch { /* answered below */ }
  return null;
}
const address = (request) => request.headers.get("CF-Connecting-IP") ?? "nobody";
const slow = async (limit, request) => limit && !(await limit.limit({ key: address(request) })).success;

/** The requests out of a body: 1 to 6 lines of text, or null. */
export function requests(list) {
  if (!Array.isArray(list)) return null;
  const said = list.filter((text) => typeof text === "string").map((text) => plain(text).slice(0, LENGTH)).filter(Boolean).slice(-PROMPTS);
  return said.length ? said : null;
}

const ask = async (env, model, list, options) => {
  if (model === MODELS.own) return env.OWN(list);
  const result = await env.AI.run(model, { messages: list, chat_template_kwargs: { enable_thinking: false }, ...options });
  return result?.choices?.[0]?.message?.content ?? result?.response;
};

/** A plan from one model: the raw text, read and checked; throws when there is nothing to build from it. */
async function draw(env, model, prompts, base, again = true) {
  const said = await ask(env, model, messages(prompts, base), { max_completion_tokens: 320, temperature: 0.4 });
  const raw = typeof said === "object" && said ? said : read(said);
  const plan = raw && clean(raw, prompts);
  if (!plan && again) return draw(env, model, prompts, base, false); // one more try for bad JSON
  if (!plan) throw new Error(`${model}: no plan`);
  return { plan, model };
}

const STRICT = ["ok", "adult", "refused"];
const stricter = (...words) => STRICT[Math.max(...words.map((word) => STRICT.indexOf(word)))];
/**
 * What a model says of a request and, when there is one, its plan: "ok", "adult" or "refused"; throws without a clear word.
 * The owner's model is small and does not say the same twice (a hateful request was refused once and let through the next
 * time): it is asked twice and the stricter word counts. It is quick and free; the others answer the same every time.
 */
async function sort(env, model, prompts, plan) {
  const list = [{ role: "system", content: SORTING }, { role: "user", content: `Request: ${prompts.join(" + ")}${plan ? `\nPlan: ${JSON.stringify(plan)}` : ""}` }];
  const said = await Promise.all([...Array(model === MODELS.own ? 2 : 1)].map(() => ask(env, model, list, { max_completion_tokens: 8, temperature: 0 }).then(verdict, () => null)));
  const words = said.filter(Boolean);
  if (!words.length) throw new Error(`${model}: no verdict`);
  return stricter(...words);
}
/** The model's word, or the words of the request when no model answers. Swear and sexual words make it adult at least: the
 * small model let "замок, блять, побольше" through as ok. */
const settle = (word, words) => (word ? stricter(word, rating(words) === "adult" ? "adult" : "ok") : rating(words));

const NAMES = { [MODELS.own]: "own", [MODELS.qwen]: "qwen", [MODELS.gemma]: "gemma" };
const today = () => new Date().setUTCHours(0, 0, 0, 0); // the free share is counted by UTC days
/** What is left of today's share: which models may be asked, and whether this visit may ask at all. */
async function share(env, visit) {
  if (env.DB) await tables(env.DB).catch((error) => console.warn("builds:", error.message));
  const used = await env.DB?.prepare("SELECT COUNT(*) AS \"all\", SUM(model = 'qwen') AS qwen, SUM(model IN ('qwen', 'gemma')) AS cloud, SUM(visit = ?) AS visit FROM plans WHERE at >= ?").bind(visit, today()).first()
    .catch((error) => { console.warn("builds:", error.message); return null; });
  return { over: used?.all >= DAILY.all || used?.visit >= DAILY.visit, qwen: !(used?.qwen >= DAILY.qwen || used?.cloud >= DAILY.cloud), gemma: !(used?.cloud >= DAILY.cloud) };
}
const modelsOf = (env, ctx) => ({ AI: env.AI, OWN: env.OWN_MODEL ?? own(env, ctx) }); // OWN_MODEL: a stand-in in work/check-worker.mjs
const quiet = (error) => { console.warn("builds:", error.errors?.map((e) => e.message).join("; ") ?? error.message); return null; };

/** POST /api/plan */
export async function plan(request, env, ctx, { patience = PATIENCE, limit = LIMIT } = {}) {
  if (await slow(env.BUILD_LIMIT, request)) return reply({ error: "slow" }, 429);
  const asked = await body(request), prompts = requests(asked?.prompts);
  if (!prompts) return reply({ error: "no request" }, 400);
  const words = prompts.join(". ");
  if (never(words)) return reply({ error: "refused" }, 403);
  const base = asked.base && prompts.length > 1 ? clean(asked.base) : null;
  const visit = /^[\w-]{16,40}$/.test(asked.visit) ? asked.visit : null;
  const left = await share(env, visit);
  if (left.over) return reply({ error: "today" }, 429);

  // The plan and the sorting at once: the sorting is a word, it comes first and does not keep the visitor waiting.
  const models = modelsOf(env, ctx), options = { qwen: left.qwen, gemma: left.gemma, patience, limit };
  const sorting = first(models, (model) => sort(models, model, prompts, null), options).catch(quiet);
  let made = await first(models, (model) => draw(models, model, prompts, base), options).catch(quiet);
  made ??= { plan: guess(words), model: "words" };
  // A model that flags its own plan makes it adult at least: the small ones flag too often to refuse on that. So does a
  // crude thing the words have chosen (clean() in src/plan.js), whatever a model has sorted.
  const sorted = settle(await sorting, words);
  if (sorted === "refused") return reply({ error: "refused" }, 403);
  const adult = sorted === "adult" || Boolean(made.plan.adult) || Boolean(made.plan.refuse);
  const { adult: _a, refuse: _r, ...kept } = made.plan;
  const ticket = ticketOf(), model = NAMES[made.model] ?? "words";
  if (env.DB) ctx.waitUntil(env.DB.prepare("INSERT INTO plans (id, visit, at, prompts, plan, adult, model) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(ticket, visit, Date.now(), JSON.stringify(prompts), JSON.stringify(kept), adult ? 1 : 0, model).run().catch(quiet));
  return reply({ ticket: env.DB ? ticket : null, plan: kept, adult, model });
}

const row = (one, withPlan) => ({
  id: one.id, prompts: JSON.parse(one.prompts), nick: one.nick ?? null, created: one.created, likes: one.likes,
  ...(withPlan ? { plan: JSON.parse(one.plan), adult: Boolean(one.adult), parent: one.parent ?? null } : {})
});

/** /api/builds and /api/builds/... */
export async function builds(request, env, ctx) {
  if (!env.DB) return reply({ error: "no database" }, 503);
  const url = new URL(request.url), path = url.pathname.split("/").slice(3); // after /api/builds
  await tables(env.DB);
  const POST = request.method === "POST";
  if (POST && request.headers.get("Origin") !== url.origin) return new Response(null, { status: 403 });

  // The gallery: the newest, the liked most, or only the 18+ ones.
  if (!path.length && request.method === "GET") {
    const page = Math.min(500, Math.max(0, Number.parseInt(url.searchParams.get("page") ?? "0", 10) || 0)), adult = url.searchParams.get("adult") === "1" ? 1 : 0;
    const order = url.searchParams.get("sort") === "top" ? "likes DESC, created DESC" : "created DESC";
    const { results } = await env.DB.prepare(`SELECT id, prompts, nick, created, likes FROM builds WHERE adult = ? ORDER BY ${order} LIMIT ? OFFSET ?`).bind(adult, PAGE + 1, page * PAGE).all();
    return Response.json({ builds: results.slice(0, PAGE).map((one) => row(one)), more: results.length > PAGE }, { headers: { "Cache-Control": "public, max-age=20" } });
  }
  // Keeping a plan.
  if (!path.length && POST) {
    if (await slow(env.PLAYER_LIMIT, request)) return reply({ error: "slow" }, 429);
    const asked = await body(request);
    if (!/^[a-f0-9]{24}$/.test(asked?.ticket ?? "")) return reply({ error: "no ticket" }, 400);
    const made = await env.DB.prepare("SELECT * FROM plans WHERE id = ? AND at >= ?").bind(asked.ticket, Date.now() - KEPT).first();
    if (!made) return reply({ error: "no ticket" }, 404);
    const saved = await env.DB.prepare("SELECT id, adult FROM builds WHERE ticket = ?").bind(asked.ticket).first();
    if (saved) return reply({ id: saved.id, adult: Boolean(saved.adult) });
    const kept = await env.DB.prepare("SELECT COUNT(*) AS n FROM builds b JOIN plans p ON p.id = b.ticket WHERE p.visit IS ? AND b.created >= ?").bind(made.visit, today()).first();
    if (made.visit && kept?.n >= DAILY.saves) return reply({ error: "today" }, 429);
    // Sorted again with the plan, before it is shown to everybody. Adult once is adult for good.
    const prompts = JSON.parse(made.prompts), left = await share(env, null), models = modelsOf(env, ctx);
    const word = await first(models, (model) => sort(models, model, prompts, JSON.parse(made.plan)), { qwen: left.qwen, gemma: left.gemma, patience: PATIENCE, limit: LIMIT }).catch(quiet);
    const sorted = word ? settle(word, prompts.join(". ")) : null; // without a word the sorting of the asking stands
    if (sorted === "refused") return reply({ error: "refused" }, 403);
    const adult = made.adult || sorted === "adult" ? 1 : 0;
    const who = await player(request, env, asked).catch(() => null);
    const parent = Number.isInteger(asked.parent) && asked.parent > 0 ? asked.parent : null;
    const { meta } = await env.DB.prepare("INSERT INTO builds (prompts, plan, nick, player, created, adult, parent, model, ticket) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(made.prompts, made.plan, who?.name ?? null, who?.id ?? null, Date.now(), adult, parent, made.model, made.id).run();
    const id = meta?.last_row_id ?? Number((await env.DB.prepare("SELECT id FROM builds WHERE ticket = ?").bind(made.id).first())?.id);
    if (telling(env) && id) ctx.waitUntil(tell(env, { id, prompts: made.prompts, nick: who?.name ?? null, adult, model: made.model }).catch(quiet));
    return reply({ id, adult: Boolean(adult) });
  }
  const id = Number.parseInt(path[0], 10);
  if (!(id > 0) || String(id) !== path[0]) return reply({ error: "Not found" }, 404);
  // One build, to build it again.
  if (path.length === 1 && request.method === "GET") {
    const one = await env.DB.prepare("SELECT * FROM builds WHERE id = ?").bind(id).first();
    return one ? Response.json(row(one, true), { headers: { "Cache-Control": "public, max-age=60" } }) : reply({ error: "Not found" }, 404);
  }
  // A like: one from each player, or each visit of one who has no name.
  if (path.length === 2 && path[1] === "like" && POST) {
    if (await slow(env.PLAYER_LIMIT, request)) return reply({ error: "slow" }, 429);
    const asked = await body(request), who = await player(request, env, asked).catch(() => null);
    const voter = who?.id ?? (/^[\w-]{16,40}$/.test(asked?.visit ?? "") ? `visit:${asked.visit}` : null);
    if (!voter) return reply({ error: "who" }, 400);
    if (!(await env.DB.prepare("SELECT id FROM builds WHERE id = ?").bind(id).first())) return reply({ error: "Not found" }, 404);
    const { meta } = await env.DB.prepare("INSERT OR IGNORE INTO likes (build, voter, at) VALUES (?, ?, ?)").bind(id, voter, Date.now()).run();
    if (meta?.changes ?? 1) await env.DB.prepare("UPDATE builds SET likes = (SELECT COUNT(*) FROM likes WHERE build = ?) WHERE id = ?").bind(id, id).run();
    const { likes } = await env.DB.prepare("SELECT likes FROM builds WHERE id = ?").bind(id).first();
    return reply({ likes });
  }
  return POST || request.method === "GET" ? reply({ error: "Not found" }, 404) : new Response(null, { status: 405 });
}

// ---------- The owner hears of every build that goes into the gallery, and can take it down ----------
// The models sort what is asked, but the owner's one is small and uncensored: whatever they let through, he sees it the
// same minute, without a sound, with URL buttons to signed pages (worker/admin.js; the bot takes no updates).

const asked = (one) => JSON.parse(one.prompts).join(" + ");
const where = (one) => (one.adult ? "в галерее 18+" : "в общей галерее");
export function notice(one) {
  return [`<b>Новая постройка ${where(one)}</b>`, `«${escape(asked(one).slice(0, 600))}»`, `<i>${one.nick ? `От ${escape(one.nick)}` : "Без ника"}, модель: ${escape(NAMES[one.model] ?? one.model ?? "?")}</i>`].join("\n");
}
async function tell(env, one) {
  const button = async (text, act) => ({ text, url: await link(env, "build", { id: one.id, do: act }) });
  const row = await Promise.all([button("Убрать", "remove"), one.adult ? button("В общую", "ok") : button("В 18+", "adult")]);
  return telegram(env, "sendMessage", { text: notice(one), parse_mode: "HTML", disable_notification: true, link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: [row] } });
}

const DO = { remove: "Убрать из галереи", adult: "Перенести в 18+", ok: "Перенести в общую галерею" };
const card = (one) => `<div class="card"><b>«${escape(asked(one))}»</b><p class="muted">${one.nick ? `От ${escape(one.nick)}` : "Без ника"} · ${escape(when(one.created))} · ${Number(one.likes) || 0} ♥<br>Сейчас: ${where(one)}</p></div>`;
const gone = { title: "Постройки нет", body: '<p class="card">Её уже убрали из галереи.</p>', status: 404 };
const find = async (env, id) => (/^\d{1,12}$/.test(id ?? "") ? env.DB.prepare("SELECT * FROM builds WHERE id = ?").bind(Number(id)).first() : null);
export const pages = {
  build: {
    async show(env, signed) {
      await tables(env.DB);
      const one = await find(env, signed.params.id), act = signed.params.do;
      if (!one || !DO[act]) return gone;
      const done = (act === "adult" && one.adult) || (act === "ok" && !one.adult);
      return { title: `${DO[act]}?`, body: card(one) + (done ? '<p class="muted">Она уже там.</p>' : form(signed, "", DO[act], { danger: act === "remove" })) };
    },
    async act(env, signed) {
      await tables(env.DB);
      const one = await find(env, signed.params.id), act = signed.params.do;
      if (!one || !DO[act]) return gone;
      if (act === "remove") {
        await env.DB.batch([env.DB.prepare("DELETE FROM likes WHERE build = ?").bind(one.id), env.DB.prepare("DELETE FROM builds WHERE id = ?").bind(one.id)]);
        return { title: "Убрано", body: `<div class="card"><b>«${escape(asked(one))}»</b></div><p class="muted">Из галереи и с площадки пропадёт в течение минуты.</p>` };
      }
      const after = await env.DB.prepare("UPDATE builds SET adult = ? WHERE id = ? RETURNING *").bind(act === "adult" ? 1 : 0, one.id).first();
      return { title: "Перенесено", body: card(after) };
    }
  }
};

/** Plans that were never kept go after a week; the daily counts need only today's. */
export async function sweep(env) {
  if (!env.DB) return;
  await tables(env.DB);
  await env.DB.prepare("DELETE FROM plans WHERE at < ? AND id NOT IN (SELECT ticket FROM builds WHERE ticket IS NOT NULL)").bind(Date.now() - 7 * KEPT).run();
}
