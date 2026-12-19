// Titles visitors suggest for the watchlist. They go to the owner in Telegram and reach the site only when he approves.
//   POST /api/watch/suggest { title (1..120), comment? (0..500), lang }  -> 200 { ok: true } | 400 { error: "bad" | "title" | "comment" } | 429 { error: "slow" | "limit" }
//                                                                          (503 { error: "unavailable" } if the database is down)
//   GET  /api/watch/suggested[?adult=1]                                 -> [{ id, title, comment, nick, created, mask? }], approved ones, the latest decision first;
//                                                                          nick: null without a name; created: ms since 1970; cached for a minute;
//                                                                          a name the AI has marked comes masked, as in the tables (players.js, shown)
// Links, addresses and markup are dropped from what is written. The name comes from the player's cookie (players.js).
// The owner decides on a signed page (admin.js): /admin/watch?id=…&do=approve|reject.
import { escape, form, link, ready, tables, telegram, when } from "./admin.js";
import { player, rating, shown } from "./players.js";

const DAY = 24 * 3600 * 1000;
const LIMIT = { visitor: 5, nameless: 10, all: 50 }; // a day: from one player; from all who have no name, together; from everybody
const LONGEST = { title: 120, comment: 500 };
export const WATCH = [
  `CREATE TABLE IF NOT EXISTS watch_suggestions (
    id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, comment TEXT NOT NULL DEFAULT '', nick TEXT, visitor TEXT,
    created INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending', decided INTEGER, lang TEXT, message INTEGER)`,
  "CREATE INDEX IF NOT EXISTS watch_suggestions_created ON watch_suggestions (created)",
  "CREATE INDEX IF NOT EXISTS watch_suggestions_status ON watch_suggestions (status, decided)"
];

// ---------- What a visitor has written ----------

const DOMAIN = "com|net|org|ru|su|uz|kz|ua|by|io|me|ly|gg|tv|co|cc|to|fm|am|ws|in|us|uk|de|be|info|biz|pro|xyz|site|online|top|link|app|dev|club|shop|store|live|fun|click";
// A word that is an address: with a scheme, www., mail, a bare domain (t.me/x, example.com) or a Telegram name.
const ADDRESS = new RegExp(String.raw`(?:https?|ftp|tg):\/\/|www\.|@[\w-]+\.\w|^[\w-]+(?:\.[\w-]+)*\.(?:${DOMAIN})(?:[\/:?#]|$)|^@\w{5,}$`, "iu");
const WORD = 60; // a longer word is no word
/** The text without links and markup, on one line; "" if nothing is left. Word by word, so that the work grows with the length only. */
export const clean = (text) => String(text).normalize("NFKC")
  .replace(/[\p{Cc}\p{Cf}]+/gu, " ")
  .replace(/\[([^[\]]*)\]\([^()]*\)/g, " $1 ") // [text](address): the text stays
  .replace(/<[^<>]*>/g, " ") // tags
  .split(/\s+/).filter((word) => word.length <= WORD && !ADDRESS.test(word.replace(/^[^\p{L}\p{N}@]+|[^\p{L}\p{N}/]+$/gu, ""))).join(" ")
  .replace(/[<>*`~|\\]+/g, "")
  .replace(/\s+/g, " ").trim();

const reply = (data, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
const slow = async (request, env) => env.PLAYER_LIMIT && !(await env.PLAYER_LIMIT.limit({ key: request.headers.get("CF-Connecting-IP") ?? "nobody" })).success;

export async function suggest(request, env, ctx) {
  if (await slow(request, env)) return reply({ error: "slow" }, 429);
  let body = null;
  try { const text = await request.text(); if (text.length < 4000) body = JSON.parse(text); } catch { /* answered below */ }
  if (!body || typeof body !== "object" || !env.DB) return reply({ error: "bad" }, 400);
  const title = typeof body.title === "string" ? clean(body.title) : "", comment = typeof body.comment === "string" ? clean(body.comment) : body.comment == null ? "" : null;
  if (!title || title.length > LONGEST.title) return reply({ error: "title" }, 400);
  if (comment === null || comment.length > LONGEST.comment) return reply({ error: "comment" }, 400);
  try { return await keep(request, env, ctx, body, title, comment); } catch (error) {
    console.warn("watch:", error.message);
    return reply({ error: "unavailable" }, 503);
  }
}

async function keep(request, env, ctx, body, title, comment) {
  await tables(env, WATCH);
  const me = await player(request, env, body), now = Date.now();
  const { n, mine } = await env.DB.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(visitor IS ?1), 0) AS mine FROM watch_suggestions WHERE created >= ?2").bind(me?.id ?? null, now - DAY).first();
  if (n >= LIMIT.all || mine >= (me ? LIMIT.visitor : LIMIT.nameless)) return reply({ error: "limit" }, 429);
  // The same title again from the same player, still waiting: once is enough for the owner.
  if (me && await env.DB.prepare("SELECT 1 FROM watch_suggestions WHERE visitor = ? AND title = ? COLLATE NOCASE AND status = 'pending'").bind(me.id, title).first()) return reply({ ok: true });
  const row = await env.DB.prepare("INSERT INTO watch_suggestions (title, comment, nick, visitor, created, lang) VALUES (?, ?, ?, ?, ?, ?) RETURNING *")
    .bind(title, comment, me?.name ?? null, me?.id ?? null, now, body.lang === "ru" ? "ru" : "en").first();
  if (ready(env)) ctx.waitUntil(tell(env, row).catch((error) => console.warn("watch:", error.message)));
  return reply({ ok: true });
}

// ---------- The owner's message and his decision ----------

const STATUS = { pending: "ждёт решения", approved: "одобрено, на сайте", rejected: "отклонено" };
export function message(row) {
  const lines = ["<b>Предложение в вотчлист</b>", `«${escape(row.title)}»`];
  if (row.comment) lines.push(escape(row.comment));
  lines.push(`<i>${row.nick ? `От ${escape(row.nick)}` : "Без ника"}, ${row.lang === "ru" ? "на русском" : "на английском"}</i>`);
  if (row.status !== "pending") lines.push("", `<b>${row.status === "approved" ? "Одобрено" : "Отклонено"}</b>`);
  return lines.join("\n");
}
const buttons = async (env, id) => ({ inline_keyboard: [[{ text: "Одобрить", url: await link(env, "watch", { id, do: "approve" }) }, { text: "Отклонить", url: await link(env, "watch", { id, do: "reject" }) }]] });

/** Sends the message about a new suggestion, or brings the one sent before up to date. */
export async function tell(env, row) {
  const data = { text: message(row), parse_mode: "HTML", link_preview_options: { is_disabled: true }, reply_markup: await buttons(env, row.id) };
  if (row.message) return telegram(env, "editMessageText", { ...data, message_id: row.message });
  const answer = await telegram(env, "sendMessage", data);
  if (answer.ok) await env.DB.prepare("UPDATE watch_suggestions SET message = ? WHERE id = ?").bind(answer.result.message_id, row.id).run();
  return answer;
}

const listed = (url, adult) => new URL(`/api/watch/suggested${adult ? "?adult=1" : ""}`, url).href;
export async function suggested(request, env, ctx) {
  const adult = new URL(request.url).searchParams.get("adult") === "1", key = listed(request.url, adult), cache = globalThis.caches?.default;
  const kept = await cache?.match(key);
  if (kept) return kept;
  let rows = [];
  if (env.DB) {
    try {
      await Promise.all([tables(env, WATCH), rating(env)]);
      ({ results: rows } = await env.DB.prepare(`SELECT w.id, w.title, w.comment, w.nick, w.created, w.visitor, p.rated FROM watch_suggestions w LEFT JOIN players p ON p.id = w.visitor
        WHERE w.status = 'approved' ORDER BY w.decided DESC, w.id DESC LIMIT 300`).all());
    } catch (error) {
      console.warn("watch:", error.message);
      return Response.json({ error: "unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
  }
  const nick = ({ nick, visitor, rated }) => (nick && visitor ? shown({ id: visitor, name: nick, rated }, adult) : [nick ?? null]);
  const answer = Response.json(rows.map((row) => { const [name, mask] = nick(row); return { id: row.id, title: row.title, comment: row.comment ?? "", nick: name, created: row.created, ...(mask && { mask }) }; }), {
    headers: { "Cache-Control": "public, max-age=60", "X-Content-Type-Options": "nosniff" }
  });
  if (cache) ctx.waitUntil(cache.put(key, answer.clone()));
  return answer;
}

const card = (row) => `<div class="card"><b>«${escape(row.title)}»</b>${row.comment ? `<p>${escape(row.comment)}</p>` : ""}`
  + `<p class="muted">${row.nick ? `От ${escape(row.nick)}` : "Без ника"} · ${escape(when(row.created))}<br>Сейчас: ${escape(STATUS[row.status] ?? row.status)}</p></div>`;
const find = async (env, id) => (/^\d{1,12}$/.test(id ?? "") ? env.DB.prepare("SELECT * FROM watch_suggestions WHERE id = ?").bind(Number(id)).first() : null);
const gone = { title: "Предложение не найдено", body: '<p class="card">Его нет в базе.</p>', status: 404 };

export const pages = {
  watch: {
    async show(env, signed) {
      await tables(env, WATCH);
      const row = await find(env, signed.params.id), approve = signed.params.do === "approve";
      if (!row || !["approve", "reject"].includes(signed.params.do)) return gone;
      const other = await link(env, "watch", { id: row.id, do: approve ? "reject" : "approve" }, { until: signed.until });
      const done = row.status === (approve ? "approved" : "rejected");
      return {
        title: approve ? "Одобрить предложение?" : "Отклонить предложение?",
        body: card(row) + (done ? `<p class="muted">Уже ${approve ? "одобрено" : "отклонено"}.</p>` : form(signed, "", approve ? "Одобрить" : "Отклонить", { danger: !approve }))
          + `<p class="muted">${approve ? "Название и комментарий появятся в списке на сайте." : "На сайт не попадёт."} <a href="${escape(other)}">${approve ? "Отклонить" : "Одобрить"} вместо этого</a></p>`
      };
    },
    async act(env, signed, data, ctx) {
      await tables(env, WATCH);
      const row = await find(env, signed.params.id), approve = signed.params.do === "approve";
      if (!row || !["approve", "reject"].includes(signed.params.do)) return gone;
      const after = await env.DB.prepare("UPDATE watch_suggestions SET status = ?, decided = ? WHERE id = ? RETURNING *").bind(approve ? "approved" : "rejected", Date.now(), row.id).first();
      await Promise.all([false, true].map((adult) => globalThis.caches?.default.delete(listed(signed.url, adult))));
      if (ready(env) && after.message) ctx.waitUntil(tell(env, after).catch((error) => console.warn("watch:", error.message)));
      return { title: approve ? "Одобрено" : "Отклонено", body: card(after) + `<p class="muted">${approve ? "На сайте появится в течение минуты." : "На сайте его не будет."}</p>` };
    }
  }
};

/** Once a day: suggestions rejected, or left without a decision, more than 90 days ago go. */
export async function sweep(env) {
  await tables(env, WATCH);
  await env.DB.prepare("DELETE FROM watch_suggestions WHERE (status = 'rejected' AND decided < ?1) OR (status = 'pending' AND created < ?1)").bind(Date.now() - 90 * DAY).run();
}
