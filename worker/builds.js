// The AI builder of the plot north-east of the winter square (src/features/builder.js) and the gallery of what it built.
//   POST /api/plan { prompts: [text, ...], base?, lang, visit? } -> { ticket, plan, adult, model }
//        prompts: the first request and every addition; base: the plan they add to. A model writes the plan in the language
//        of src/plan.js and draws every sculpture itself; nothing is built from a ready shape. At the same time a model sorts
//        the request (SORTING in src/plan.js): ok, adult or refused. 403 { error: "refused" } for what is not built at all,
//        503 { error: "no plan" } when no model gave a whole plan, 429 { error: "slow" | "today" }.
//   POST /api/builds { ticket, parent?, key? }    keeps a plan in the gallery -> { id, adult }; the request and the plan are sorted
//                                                 once more, a refused one is not kept (403)
//   GET  /api/builds?page=0&sort=new|top          the gallery, 8 a page -> { builds: [{ id, prompts, nick, created, likes }], more }
//   GET  /api/builds?page=0&adult=1               only the builds for adults; never in the other lists
//   GET  /api/builds/:id                          one build with its plan -> { id, prompts, plan, nick, created, likes, adult, parent }
//   POST /api/builds/:id/like { visit?, key? }    -> { likes }
//   POST /api/builds/hand { title, hand, parent?, key?, visit? }   keeps a build made by hand (src/handmade.js) -> { id, adult };
//        its title is sorted as a request is, its blocks must be of the catalogue (src/creative.js) or of the builder;
//        400 { error: "no title" | "shape" | "big" | "block" | "empty" }, 403 refused, 429 { error: "slow" | "today" }.
//        In the lists it has hand: true; GET /api/builds/:id gives its plan as { hand }.
// A build the owner has taken down (removed: when) is in none of these, as if it were not there; he can put it back from
// /admin/builds (worker/panel.js), and only "delete for good" takes the row away.
// A plan is kept for a day as a ticket, so that only what a model has made gets into the gallery, never a plan written by
// hand. The tables make themselves.
import { escape, form, link, ready as telling, telegram, when } from "./admin.js";
import { SORTING, clean, crude, keep, messages, never, rating, read, unfinished, verdict } from "../src/plan.js";
import { ALLOWED } from "../src/creative.js";
import { filled, pack, unpack } from "../src/handmade.js";
import { own } from "./own.js";
import { player } from "./players.js";
import { first, MODELS } from "./talk.js";

// Plans cost more of the free share than lines of talk: a few cloud answers a day, the own model as many as it likes. The
// cloud is counted by the answers asked of it, a plan or not (one plan may take two: whole, then brief).
const DAILY = { qwen: 10, cloud: 30, all: 400, visit: 15, saves: 20, hand: 10, hands: 60 }; // hand: builds by hand of one visit, hands: of everybody (a visit is easy to make up)
const PATIENCE = 6000, LIMIT = 22000; // ms: the sorting, a word
// A plan of twenty shapes is 500 tokens and more. The cloud models get room for all of it at once; the owner's model writes
// 160 tokens an answer (its line on his computer), about 3.5 seconds, and is asked to go on where it stopped. It is free and
// the cloud's share is small, so it is given the time for that before the next model is asked.
const ROOM = 1800, TURNS = 6, DRAWING = { patience: 30000, limit: 80000 };
const PAGE = 8, KEPT = 24 * 3600 * 1000, PROMPTS = 6, LENGTH = 200, TITLE = 60, HAND_BODY = 260000; // letters of a body with a build
const TABLES = [
  `CREATE TABLE IF NOT EXISTS plans (id TEXT PRIMARY KEY, visit TEXT, at INTEGER NOT NULL, prompts TEXT NOT NULL, plan TEXT NOT NULL, adult INTEGER NOT NULL, model TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS plans_at ON plans (at)`,
  `CREATE TABLE IF NOT EXISTS builds (id INTEGER PRIMARY KEY AUTOINCREMENT, prompts TEXT NOT NULL, plan TEXT NOT NULL, nick TEXT, player TEXT, created INTEGER NOT NULL, adult INTEGER NOT NULL, likes INTEGER NOT NULL DEFAULT 0, parent INTEGER, model TEXT, ticket TEXT UNIQUE)`,
  `CREATE INDEX IF NOT EXISTS builds_list ON builds (adult, created)`,
  `CREATE INDEX IF NOT EXISTS builds_top ON builds (adult, likes, created)`,
  `CREATE TABLE IF NOT EXISTS likes (build INTEGER NOT NULL, voter TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (build, voter))`
];
// plans.qwen and plans.gemma, how many answers a request took of each cloud model, and builds.removed, when the owner took a
// build down, came later: added here, once per database and isolate; "duplicate column" means they are there already.
// builds.visit, the visit that saved a build made by hand, came with those: counts its day.
const COLUMNS = ["ALTER TABLE plans ADD COLUMN qwen INTEGER NOT NULL DEFAULT 0", "ALTER TABLE plans ADD COLUMN gemma INTEGER NOT NULL DEFAULT 0", "ALTER TABLE builds ADD COLUMN removed INTEGER", "ALTER TABLE builds ADD COLUMN visit TEXT"];
const ready = new WeakMap(); // database -> its tables are there: once in the life of an isolate
export function tables(db) {
  const added = (sql) => db.prepare(sql).run().catch((error) => { if (!/duplicate column/i.test(error.message)) throw error; });
  if (!ready.has(db)) ready.set(db, db.batch(TABLES.map((sql) => db.prepare(sql))).then(() => Promise.all(COLUMNS.map(added))).catch((error) => { ready.delete(db); throw error; }));
  return ready.get(db);
}

const reply = (data, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
const plain = (text) => String(text).replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim();
const ticketOf = () => [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, "0")).join("");
async function body(request, most = 8000) {
  try { const text = await request.text(); if (text.length < most) return JSON.parse(text) ?? null; } catch { /* answered below */ }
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

/**
 * What a model writes for a plan and whether it was cut off: { text, cut }. The owner's model goes on from where it stopped,
 * its own words given back to it as the start of its answer, up to `turns` answers; a cloud model has one answer of ROOM tokens.
 */
async function write(env, model, list, turns = TURNS) {
  if (model !== MODELS.own) {
    if (env.spent) env.spent[NAMES[model]] += 1; // counted before it answers: a late or failed answer costs the share too
    const result = await env.AI.run(model, { messages: list, chat_template_kwargs: { enable_thinking: false }, max_completion_tokens: ROOM, temperature: 0.4 });
    const choice = result?.choices?.[0], said = choice?.message?.content ?? result?.response;
    if (said && typeof said === "object") return { text: said, cut: false }; // a model that hands the JSON over already read
    const text = `${said ?? ""}`;
    return { text, cut: choice?.finish_reason === "length" || unfinished(text) };
  }
  let text = "";
  for (let turn = 0; turn < turns; turn += 1) {
    text += await env.OWN(turn ? [...list, { role: "assistant", content: text }] : list);
    if (!unfinished(text)) return { text, cut: false };
  }
  return { text, cut: true };
}

/**
 * A plan from one model, read and checked; throws when there is nothing to build from it. A cut answer is never used in
 * part (half a dragon, or a body without its head, is worse than none): the model is asked once more, for a shorter plan,
 * and then the next model is.
 */
async function draw(env, model, prompts, base) {
  for (const brief of [false, true]) {
    if (brief && env.done) break; // another model has given the plan meanwhile: no more of the share is spent
    const said = await write(env, model, messages(prompts, base, { brief }), brief ? 3 : TURNS);
    const raw = said.cut ? null : typeof said.text === "object" ? said.text : read(said.text);
    const plan = raw && clean(keep(raw, base), prompts);
    if (plan) return { plan, model };
  }
  throw new Error(`${model}: no plan`);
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

// Crude and sexual words are for the owner's computer alone: no model of Workers AI is asked about them.
const grown = (words) => rating(words) === "adult" || crude(words);
const cloudOf = (left, words) => ({ qwen: left.qwen && !grown(words), gemma: left.gemma && !grown(words) });

const NAMES = { [MODELS.own]: "own", [MODELS.qwen]: "qwen", [MODELS.gemma]: "gemma" };
const today = () => new Date().setUTCHours(0, 0, 0, 0); // the free share is counted by UTC days
/** What is left of today's share: which models may be asked, and whether this visit may ask at all. */
async function share(env, visit) {
  if (env.DB) await tables(env.DB).catch((error) => console.warn("builds:", error.message));
  // A row from before the counts holds one answer of the model that made its plan.
  const used = await env.DB?.prepare("SELECT COUNT(*) AS \"all\", SUM(MAX(qwen, model = 'qwen')) AS qwen, SUM(MAX(qwen + gemma, model IN ('qwen', 'gemma'))) AS cloud, SUM(visit = ?) AS visit FROM plans WHERE at >= ?").bind(visit, today()).first()
    .catch((error) => { console.warn("builds:", error.message); return null; });
  return { over: used?.all >= DAILY.all || used?.visit >= DAILY.visit, qwen: !(used?.qwen >= DAILY.qwen || used?.cloud >= DAILY.cloud), gemma: !(used?.cloud >= DAILY.cloud) };
}
// OWN_MODEL: a stand-in in work/check-worker.mjs. spent: the answers asked of each cloud model while drawing.
const modelsOf = (env, ctx) => ({ AI: env.AI, OWN: env.OWN_MODEL ?? own(env, ctx), spent: { qwen: 0, gemma: 0 } });
const quiet = (error) => { console.warn("builds:", error.errors?.map((e) => e.message).join("; ") ?? error.message); return null; };

/** POST /api/plan */
export async function plan(request, env, ctx, { patience = PATIENCE, limit = LIMIT, drawing = DRAWING } = {}) {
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
  const models = modelsOf(env, ctx), options = { ...cloudOf(left, words), patience, limit };
  const sorting = first(models, (model) => sort(models, model, prompts, null), options).catch(quiet);
  const made = await first(models, (model) => draw(models, model, prompts, base), { ...options, ...drawing }).catch(quiet);
  models.done = true;
  // A model that flags its own plan makes it adult at least: the small ones flag too often to refuse on that. So do crude
  // words (clean() in src/plan.js), whatever a model has sorted or drawn.
  const sorted = settle(await sorting, words);
  if (sorted === "refused") return reply({ error: "refused" }, 403);
  const ticket = ticketOf(), keeping = (plan, adult, model) => {
    if (env.DB) ctx.waitUntil(env.DB.prepare("INSERT INTO plans (id, visit, at, prompts, plan, adult, model, qwen, gemma) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(ticket, visit, Date.now(), JSON.stringify(prompts), JSON.stringify(plan), adult ? 1 : 0, model, models.spent.qwen, models.spent.gemma).run().catch(quiet));
  };
  // Nothing whole from any model: nothing is built, and the visitor is told so. The try counts towards the day all the same.
  if (!made) { keeping(null, sorted === "adult", "none"); return reply({ error: grown(words) ? "home" : "no plan" }, 503); }
  const adult = sorted === "adult" || Boolean(made.plan.adult) || Boolean(made.plan.refuse);
  const { adult: _a, refuse: _r, ...kept } = made.plan;
  const model = NAMES[made.model];
  keeping(kept, adult, model);
  return reply({ ticket: env.DB ? ticket : null, plan: kept, adult, model });
}

const row = (one, withPlan) => ({
  id: one.id, prompts: JSON.parse(one.prompts), nick: one.nick ?? null, created: one.created, likes: one.likes, ...(one.model === "hand" ? { hand: true } : {}),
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
    const { results } = await env.DB.prepare(`SELECT id, prompts, nick, created, likes, model FROM builds WHERE adult = ? AND removed IS NULL ORDER BY ${order} LIMIT ? OFFSET ?`).bind(adult, PAGE + 1, page * PAGE).all();
    return Response.json({ builds: results.slice(0, PAGE).map((one) => row(one)), more: results.length > PAGE }, { headers: { "Cache-Control": "public, max-age=20" } });
  }
  // Keeping a plan.
  if (!path.length && POST) {
    if (await slow(env.PLAYER_LIMIT, request)) return reply({ error: "slow" }, 429);
    const asked = await body(request);
    if (!/^[a-f0-9]{24}$/.test(asked?.ticket ?? "")) return reply({ error: "no ticket" }, 400);
    const made = await env.DB.prepare("SELECT * FROM plans WHERE id = ? AND at >= ? AND model <> 'none'").bind(asked.ticket, Date.now() - KEPT).first();
    if (!made) return reply({ error: "no ticket" }, 404);
    const saved = await env.DB.prepare("SELECT id, adult, removed FROM builds WHERE ticket = ?").bind(asked.ticket).first();
    if (saved?.removed) return reply({ error: "refused" }, 403); // the owner has taken it down: saving it again does not bring it back
    if (saved) return reply({ id: saved.id, adult: Boolean(saved.adult) });
    const kept = await env.DB.prepare("SELECT COUNT(*) AS n FROM builds b JOIN plans p ON p.id = b.ticket WHERE p.visit IS ? AND b.created >= ?").bind(made.visit, today()).first();
    if (made.visit && kept?.n >= DAILY.saves) return reply({ error: "today" }, 429);
    // Sorted again with the plan, before it is shown to everybody. Adult once is adult for good.
    const prompts = JSON.parse(made.prompts), left = await share(env, null), models = modelsOf(env, ctx);
    const word = await first(models, (model) => sort(models, model, prompts, JSON.parse(made.plan)), { ...(made.adult ? { qwen: false, gemma: false } : cloudOf(left, prompts.join(". "))), patience: PATIENCE, limit: LIMIT }).catch(quiet);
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
  if (path.length === 1 && path[0] === "hand" && POST) return keepHand(request, env, ctx);
  const id = Number.parseInt(path[0], 10);
  if (!(id > 0) || String(id) !== path[0]) return reply({ error: "Not found" }, 404);
  // One build, to build it again.
  if (path.length === 1 && request.method === "GET") {
    const one = await env.DB.prepare("SELECT * FROM builds WHERE id = ? AND removed IS NULL").bind(id).first();
    return one ? Response.json(row(one, true), { headers: { "Cache-Control": "public, max-age=60" } }) : reply({ error: "Not found" }, 404);
  }
  // A like: one from each player, or each visit of one who has no name.
  if (path.length === 2 && path[1] === "like" && POST) {
    if (await slow(env.PLAYER_LIMIT, request)) return reply({ error: "slow" }, 429);
    const asked = await body(request), who = await player(request, env, asked).catch(() => null);
    const voter = who?.id ?? (/^[\w-]{16,40}$/.test(asked?.visit ?? "") ? `visit:${asked.visit}` : null);
    if (!voter) return reply({ error: "who" }, 400);
    if (!(await env.DB.prepare("SELECT id FROM builds WHERE id = ? AND removed IS NULL").bind(id).first())) return reply({ error: "Not found" }, 404);
    const { meta } = await env.DB.prepare("INSERT OR IGNORE INTO likes (build, voter, at) VALUES (?, ?, ?)").bind(id, voter, Date.now()).run();
    if (meta?.changes ?? 1) await env.DB.prepare("UPDATE builds SET likes = (SELECT COUNT(*) FROM likes WHERE build = ?) WHERE id = ?").bind(id, id).run();
    const { likes } = await env.DB.prepare("SELECT likes FROM builds WHERE id = ?").bind(id).first();
    return reply({ likes });
  }
  return POST || request.method === "GET" ? reply({ error: "Not found" }, 404) : new Response(null, { status: 405 });
}

/** POST /api/builds/hand: a build made by hand, into the gallery as an AI build goes, with the same watch over it. */
async function keepHand(request, env, ctx) {
  if (await slow(env.PLAYER_LIMIT, request)) return reply({ error: "slow" }, 429);
  const asked = await body(request, HAND_BODY), title = plain(asked?.title ?? "").slice(0, TITLE);
  if (!title) return reply({ error: "no title" }, 400);
  if (never(title)) return reply({ error: "refused" }, 403);
  const { cells, error, block } = unpack(asked.hand, ALLOWED);
  if (!cells) return reply({ error, ...(block ? { block } : {}) }, 400);
  if (!filled(cells)) return reply({ error: "empty" }, 400);
  const visit = /^[\w-]{16,40}$/.test(asked.visit ?? "") ? asked.visit : null;
  const kept = await env.DB.prepare("SELECT COUNT(*) AS n, SUM(visit = ?) AS mine FROM builds WHERE model = 'hand' AND created >= ?").bind(visit, today()).first();
  if (kept?.n >= DAILY.hands || kept?.mine >= DAILY.hand) return reply({ error: "today" }, 429);
  // The title is all the words there are: sorted as a request is, before everybody sees it.
  const left = await share(env, null), models = modelsOf(env, ctx);
  const word = await first(models, (model) => sort(models, model, [title], null), { ...cloudOf(left, title), patience: PATIENCE, limit: LIMIT }).catch(quiet);
  const sorted = settle(word, title);
  if (sorted === "refused") return reply({ error: "refused" }, 403);
  const prompts = JSON.stringify([title]), who = await player(request, env, asked).catch(() => null);
  // Made from a build for adults, it is for adults as well: its title alone does not say so.
  const parent = Number.isInteger(asked.parent) && asked.parent > 0 ? asked.parent : null;
  const from = parent ? await env.DB.prepare("SELECT adult FROM builds WHERE id = ?").bind(parent).first() : null;
  const adult = sorted === "adult" || from?.adult ? 1 : 0;
  const made = await env.DB.prepare("INSERT INTO builds (prompts, plan, nick, player, created, adult, parent, model, visit) VALUES (?, ?, ?, ?, ?, ?, ?, 'hand', ?) RETURNING id")
    .bind(prompts, JSON.stringify({ hand: pack(cells) }), who?.name ?? null, who?.id ?? null, Date.now(), adult, parent, visit).first();
  const id = made?.id;
  if (telling(env) && id) ctx.waitUntil(tell(env, { id, prompts, nick: who?.name ?? null, adult, model: "hand" }).catch(quiet));
  return reply({ id, adult: Boolean(adult) });
}

// ---------- The owner hears of every build that goes into the gallery, and can take it down ----------
// The models sort what is asked, but the owner's one is small and uncensored: whatever they let through, he sees it the
// same minute, without a sound, with URL buttons to signed pages (worker/admin.js; the bot takes no updates).

const asked = (one) => JSON.parse(one.prompts).join(" + ");
const where = (one) => (one.removed ? "скрыта, в галерее её нет" : one.adult ? "в галерее 18+" : "в общей галерее");
export const MODEL = { own: "своя модель", qwen: "Qwen", gemma: "Gemma", hand: "вручную" };
export function notice(one) {
  const made = one.model === "hand" ? "построена вручную" : `модель: ${escape(NAMES[one.model] ?? one.model ?? "?")}`;
  return [`<b>Новая ${one.model === "hand" ? "ручная " : ""}постройка ${where(one)}</b>`, `«${escape(asked(one).slice(0, 600))}»`, `<i>${one.nick ? `От ${escape(one.nick)}` : "Без ника"}, ${made}</i>`].join("\n");
}
async function tell(env, one) {
  const button = async (text, act) => ({ text, url: await link(env, "build", { id: one.id, do: act }) });
  const row = await Promise.all([button("Убрать", "remove"), one.adult ? button("В общую", "ok") : button("В 18+", "adult")]);
  const all = { text: "Все постройки", url: await link(env, "builds", {}, { days: 30 }) }; // worker/panel.js
  return telegram(env, "sendMessage", { text: notice(one), parse_mode: "HTML", disable_notification: true, link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: [row, [all]] } });
}

const DO = { remove: "Убрать из галереи", adult: "Перенести в 18+", ok: "Перенести в общую галерею" };
const card = (one) => `<div class="card"><b>«${escape(asked(one))}»</b><p class="muted">${one.nick ? `От ${escape(one.nick)}` : "Без ника"} · ${escape(when(one.created))} · ${Number(one.likes) || 0} ♥<br>Сейчас: ${where(one)}</p></div>`;
const gone = { title: "Постройки нет", body: '<p class="card">Её удалили навсегда.</p>', status: 404 };
const find = async (env, id) => (/^\d{1,12}$/.test(id ?? "") ? env.DB.prepare("SELECT * FROM builds WHERE id = ?").bind(Number(id)).first() : null);
const everything = async (env, signed) => `<p><a href="${escape(await link(env, "builds", {}, { until: signed.until }))}">Все постройки</a></p>`;
export const pages = {
  build: {
    async show(env, signed) {
      await tables(env.DB);
      const one = await find(env, signed.params.id), act = signed.params.do;
      if (!one || !DO[act]) return gone;
      const done = act === "remove" ? one.removed : !one.removed && ((act === "adult" && one.adult) || (act === "ok" && !one.adult));
      return { title: `${DO[act]}?`, body: card(one) + (done ? `<p class="muted">${act === "remove" ? "Она уже убрана." : "Она уже там."}</p>` : form(signed, "", DO[act], { danger: act === "remove" })) + await everything(env, signed) };
    },
    async act(env, signed) {
      await tables(env.DB);
      const one = await find(env, signed.params.id), act = signed.params.do;
      if (!one || !DO[act]) return gone;
      if (act === "remove") {
        await hide(env, [one.id]);
        return { title: "Убрано", body: `<div class="card"><b>«${escape(asked(one))}»</b></div><p class="muted">Из галереи и с площадки пропадёт в течение минуты. Вернуть её можно на странице всех построек.</p>${await everything(env, signed)}` };
      }
      // A move puts a hidden build back too: the owner has said where it belongs.
      const after = await env.DB.prepare("UPDATE builds SET adult = ?, removed = NULL WHERE id = ? RETURNING *").bind(act === "adult" ? 1 : 0, one.id).first();
      return { title: "Перенесено", body: card(after) + await everything(env, signed) };
    }
  }
};

// ---------- What the owner's list (worker/panel.js) does to builds: ids are whole numbers, at most 50 (D1 takes 100 values) ----------

const each = (ids) => ids.map(() => "?").join(", ");
/** Takes builds down: out of the gallery, the plot and /api/builds/:id. Their likes stay, for when they come back. */
export const hide = (env, ids) => (ids.length ? env.DB.prepare(`UPDATE builds SET removed = ? WHERE removed IS NULL AND id IN (${each(ids)})`).bind(Date.now(), ...ids).run() : null);
/** Puts builds that were taken down back where they were (the gallery or its 18+ tab). */
export const unhide = (env, ids) => (ids.length ? env.DB.prepare(`UPDATE builds SET removed = NULL WHERE id IN (${each(ids)})`).bind(...ids).run() : null);
/** Moves builds to the 18+ tab or out of it. */
export const move = (env, ids, adult) => (ids.length ? env.DB.prepare(`UPDATE builds SET adult = ? WHERE id IN (${each(ids)})`).bind(adult ? 1 : 0, ...ids).run() : null);
/**
 * Deletes builds for good, only those already taken down: the row, its likes, and the words and plan of its ticket, so that
 * the same ticket cannot be saved again (the empty ticket row still counts towards the day, as every try does).
 */
export async function purge(env, ids) {
  if (!ids.length) return [];
  const { results } = await env.DB.prepare(`SELECT id, ticket FROM builds WHERE removed IS NOT NULL AND id IN (${each(ids)})`).bind(...ids).all();
  const gone = results.map(({ id }) => id), tickets = results.map(({ ticket }) => ticket).filter(Boolean);
  if (!gone.length) return [];
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM likes WHERE build IN (${each(gone)})`).bind(...gone),
    ...(tickets.length ? [env.DB.prepare(`UPDATE plans SET prompts = '[]', plan = 'null', model = 'none' WHERE id IN (${each(tickets)})`).bind(...tickets)] : []),
    env.DB.prepare(`DELETE FROM builds WHERE id IN (${each(gone)})`).bind(...gone)
  ]);
  return gone;
}

/** Plans that were never kept go after a week; the daily counts need only today's. */
export async function sweep(env) {
  if (!env.DB) return;
  await tables(env.DB);
  await env.DB.prepare("DELETE FROM plans WHERE at < ? AND id NOT IN (SELECT ticket FROM builds WHERE ticket IS NOT NULL)").bind(Date.now() - 7 * KEPT).run();
}
