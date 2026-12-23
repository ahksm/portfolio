// The owner changes a visitor's nickname: with the button "Сменить ник" under the message about a visit, or from the list
// of recent nicknames (/admin/players, a button under every such message). The owner's word is enough: any name of up
// to MOST characters (spaces, any letters, emoji), even a reserved, a taken-away or a rude one; only another player's
// name is refused, or the tables of results would mix the two up. The old name cannot be taken again by a visitor. A name is kept in players (the tables of results
// read it from there), in visits and in the suggestions for the watchlist; the server's cookie holds only the key. The
// visitor's page asks about once a minute and takes the new name with a notice (src/who.js).
// The AI looks at a name the owner gives as at any other (worker/nick.js); the list shows what it has said of each, and
// /admin/nicks asks it about the names from before it was there.
import { escape, form, link, tables, when } from "./admin.js";
import { RENAMES, absent, fold, rate, rating, shown } from "./players.js";
import { retell } from "./visits.js";
import { listed } from "./nick.js";

const GAMES = { parkour: "паркур", dropper: "дроппер", tntrun: "TNT Run", range: "тир" };
// A result in words, as the tables on the site show it.
const clock = (ticks) => { const all = Math.round(ticks * 5), rest = all % 6000; return `${Math.floor(all / 6000)}:${String(Math.floor(rest / 100)).padStart(2, "0")}.${String(rest % 100).padStart(2, "0")}`; };
const result = ({ game, result }) => (game === "range" ? `${result} очков` : clock(result));
const MOST = 32;
const WRONG = {
  shape: `Нужен хотя бы один знак и не больше ${MOST}.`,
  taken: "Этот ник уже у другого игрока.",
  same: "Это и так его ник.",
  nobody: "Такого игрока больше нет: он удалил свой ник или давно не заходил."
};

// The name as it is kept: no invisible or direction-turning characters, single spaces, trimmed.
export const tidy = (wanted) => String(wanted ?? "").normalize("NFC").replace(/[\p{Cc}\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/gu, " ").replace(/\s+/g, " ").trim();

/** Gives player `id` a new name: { name, was, rated } or { error } (one of WRONG). */
export async function rename(env, id, wanted, ctx) {
  const name = tidy(wanted);
  if (!fold(name).trim() || [...name].length > MOST) return { error: "shape" };
  await Promise.all([tables(env, RENAMES), rating(env)]);
  const row = typeof id === "string" ? await env.DB.prepare("SELECT name FROM players WHERE id = ?").bind(id).first() : null;
  if (!row) return { error: "nobody" };
  if (row.name === name) return { error: "same" };
  const own = fold(name) === fold(row.name); // only the letters change: nothing is taken away
  if (await env.DB.prepare("SELECT 1 FROM players WHERE same = ? AND id <> ?").bind(fold(name), id).first()) return { error: "taken" };
  // The AI is still asked, for the tables: a name it would refuse is shown as one for adults (18+ only), never refused.
  // When no model answers, the list of words decides, so nothing has to ask again later and overrule him.
  const asked = (await rate(env, ctx, name).catch(() => null)) ?? listed(name), rated = asked === "refused" ? "adult" : asked;
  try {
    await env.DB.batch([
      env.DB.prepare("UPDATE players SET name = ?, same = ?, rated = ? WHERE id = ?").bind(name, fold(name), rated, id),
      env.DB.prepare("INSERT INTO renames (player, name, was, gone, at) VALUES (?, ?, ?, ?, ?)").bind(id, name, row.name, own ? "" : fold(row.name), Date.now()),
      env.DB.prepare("UPDATE visits SET player = ? WHERE player = ?").bind(name, row.name)
    ]);
  } catch (failure) {
    if (/UNIQUE/i.test(failure.message)) return { error: "taken" };
    throw failure;
  }
  await env.DB.prepare("UPDATE watch_suggestions SET nick = ? WHERE visitor = ?").bind(name, id).run().catch(absent);
  await env.DB.prepare("UPDATE builds SET nick = ? WHERE player = ?").bind(name, id).run().catch(absent); // worker/builds.js
  return { name, was: row.name, rated };
}

const games = (list) => (list ? `рекорды: ${[...new Set(list.split(","))].map((id) => GAMES[id] ?? id).join(", ")}` : "");
const everyone = async (env, signed) => `<p><a href="${escape(await link(env, "players", {}, { until: signed.until }))}">Все ники</a></p>`;
// What the AI has said of a name, in a word for the lists; nothing for an ordinary one.
const RATED = { adult: "18+", refused: "скрыт", null: "ИИ не спрошен", words: "по списку слов" };
const mark = (row) => (row.rated == null ? RATED.null : row.rated === "ok" ? (row.model === "words" ? RATED.words : "") : RATED[row.rated]);
const SEEN = { adult: "Другие видят его как «Player 18+ #%s», пока у них не включён показ 18+.", refused: "Другие видят его как «Player #%s»." };
const FIND = `const rows = document.querySelectorAll("#list li");
document.getElementById("find").addEventListener("input", (event) => {
  const wanted = event.target.value.trim().toLowerCase();
  for (const row of rows) row.hidden = !row.dataset.name.includes(wanted);
});`;

async function ask(env, signed, { error, value = "" } = {}) {
  await rating(env);
  const row = typeof signed.params.p === "string" ? await env.DB.prepare("SELECT p.id, p.name, p.seen, p.created, p.rated, n.model, (SELECT GROUP_CONCAT(game) FROM scores WHERE player = p.id) AS games FROM players p LEFT JOIN nicks n ON n.same = p.same WHERE p.id = ?").bind(signed.params.p).first() : null;
  if (!row) return { title: "Игрока нет", body: `<p class="card">${escape(WRONG.nobody)}</p>${await everyone(env, signed)}`, status: 404 };
  const facts = [`выбрал ник ${when(row.created)}`, `заходил ${when(row.seen)}`, games(row.games), mark(row) && `ИИ: ${mark(row)}`].filter(Boolean).join(" · ");
  const { results } = await env.DB.prepare("SELECT game, result, at FROM scores WHERE player = ? ORDER BY game").bind(row.id).all().catch((failure) => { absent(failure); return { results: [] }; });
  const scores = results.filter(({ game }) => Object.hasOwn(GAMES, game)).map((one) => form(signed, `<p>${escape(GAMES[one.game])}: <b>${escape(result(one))}</b> <span class="muted">${escape(when(one.at))}</span></p><input type="hidden" name="drop" value="${escape(one.game)}">`, "Убрать результат", { danger: true })).join("");
  const field = `<label for="name">Новый ник</label><input id="name" name="name" required maxlength="${MOST * 2}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" value="${escape(value)}">`;
  return {
    title: "Сменить ник",
    status: error ? 422 : 200,
    body: `<div class="card"><p>Сейчас: <b>${escape(row.name)}</b></p><p class="muted">${escape(facts)}</p></div>`
      + (error ? `<p class="bad">${escape(WRONG[error] ?? error)}</p>` : "")
      + form(signed, field, "Сменить ник")
      + `<p class="muted">Любой ник до ${MOST} знаков: пробелы, любые буквы, эмодзи. Нельзя только ник другого игрока. Если ИИ сочтёт ник грубым, его увидят только в таблицах 18+. Старый ник игроки больше не смогут взять себе сами.</p>`
      + (scores ? `<h2>Рекорды</h2>${scores}<p class="muted">Для накрученных результатов. Строка исчезнет из таблицы; сыграв снова, игрок попадёт в неё с новым результатом.</p>` : "")
      + await everyone(env, signed)
  };
}

// Takes one result out of the tables.
async function drop(env, signed, game) {
  const { p } = signed.params, row = Object.hasOwn(GAMES, game) && typeof p === "string" ? await env.DB.prepare("SELECT p.name, s.game, s.result FROM scores s JOIN players p ON p.id = s.player WHERE s.player = ? AND s.game = ?").bind(p, game).first() : null;
  if (!row) return { title: "Такого результата нет", status: 404, body: `<p class="card">Его уже убрали.</p>${await everyone(env, signed)}` };
  await env.DB.prepare("DELETE FROM scores WHERE player = ? AND game = ?").bind(p, game).run();
  return { title: "Результат убран", body: `<div class="card"><p><b>${escape(row.name)}</b>, ${escape(GAMES[game])}: ${escape(result(row))}</p></div><p class="muted">На сайте таблица обновится в течение минуты.</p>${await everyone(env, signed)}` };
}

export const pages = {
  rename: {
    show: (env, signed) => ask(env, signed),
    async act(env, signed, data, ctx) {
      const game = data.get("drop");
      if (game !== null) return drop(env, signed, String(game));
      const value = String(data.get("name") ?? ""), done = await rename(env, signed.params.p, value, ctx);
      if (done.error) return ask(env, signed, { error: done.error, value });
      // The message about that visit shows the new name at once.
      if (/^[\w-]{16,40}$/.test(signed.params.v ?? "")) ctx.waitUntil(retell(env, signed.params.v, ctx).catch((error) => console.warn("rename:", error.message)));
      return {
        title: "Ник изменён",
        body: `<div class="card"><p>${escape(done.was)} → <b>${escape(done.name)}</b>${done.rated === "adult" ? " (18+)" : ""}</p></div>`
          + `<p class="muted">Если игрок сейчас на сайте, ник сменится у него в течение минуты, если нет, при следующем заходе. Он увидит: «Ваш ник изменён на ${escape(done.name)}».`
          + `${SEEN[done.rated] ? ` ${escape(SEEN[done.rated].replace("%s", signed.params.p.slice(0, 4)))}` : ""}</p>`
          + await everyone(env, signed)
      };
    }
  },
  players: {
    async show(env, signed) {
      await rating(env);
      const { results } = await env.DB.prepare("SELECT p.id, p.name, p.seen, p.rated, n.model, (SELECT GROUP_CONCAT(game) FROM scores WHERE player = p.id) AS games FROM players p LEFT JOIN nicks n ON n.same = p.same ORDER BY p.seen DESC LIMIT 200").all();
      const rows = await Promise.all(results.map(async (row) => `<li data-name="${escape(row.name.toLowerCase())}"><a href="${escape(await link(env, "rename", { p: row.id }, { until: signed.until }))}">${escape(row.name)}</a>`
        + `<span class="muted">${escape([mark(row) && `ИИ: ${mark(row)}`, games(row.games), when(row.seen)].filter(Boolean).join(" · "))}</span></li>`));
      const sort = `<a class="button" href="${escape(await link(env, "nicks", {}, { until: signed.until }))}">Разобрать ники ИИ</a>`;
      return {
        title: "Ники игроков",
        body: results.length
          ? `<p class="muted">Последние ${results.length}, свежие сверху. Нажмите на ник, чтобы сменить его.</p>${sort}<p><input id="find" type="search" placeholder="Найти ник" autocomplete="off" aria-label="Найти ник"></p><div class="card"><ul id="list">${rows.join("")}</ul></div>`
          : '<p class="card">Пока никто не выбрал ник.</p>',
        script: results.length ? FIND : ""
      };
    }
  },
  // All names the AI has not been asked about yet, or about which no model answered: a few at every press, and the
  // page presses again by itself until none is left. Few, because a request may make only so many calls (D1, the models).
  nicks: {
    show: async (env, signed) => sorting(env, signed),
    async act(env, signed, data, ctx) {
      await Promise.all([rating(env), tables(env, RENAMES)]);
      // A name the owner gave is his decision: the AI does not mark it again.
      const { results } = await env.DB.prepare(`SELECT p.id, p.name, p.rated FROM players p LEFT JOIN nicks n ON n.same = p.same
        WHERE (p.rated IS NULL OR n.model = 'words') AND NOT EXISTS (SELECT 1 FROM renames r WHERE r.player = p.id AND r.name = p.name)
        ORDER BY p.seen DESC LIMIT ${BATCH}`).all();
      const before = await counts(env);
      for (const row of results) await rate(env, ctx, row.name, { player: row.id, was: row.rated, again: true });
      return sorting(env, signed, { done: results.length, before });
    }
  }
};

const BATCH = 10;
const counts = (env) => env.DB.prepare(`SELECT COUNT(*) AS everyone, COALESCE(SUM(p.rated IS NULL), 0) AS unasked, COALESCE(SUM(n.model = 'words'), 0) AS guessed,
  COALESCE(SUM(p.rated = 'adult'), 0) AS adult, COALESCE(SUM(p.rated = 'refused'), 0) AS refused FROM players p LEFT JOIN nicks n ON n.same = p.same`).first();
// After a press with something left: the next press, unless nothing has changed (no model answers).
const AGAIN = `setTimeout(() => document.querySelector("form").requestSubmit(), 800);`;

async function sorting(env, signed, { done, before } = {}) {
  await rating(env);
  const now = await counts(env), left = now.unasked + now.guessed;
  const { results: marked } = await env.DB.prepare("SELECT id, name, rated FROM players WHERE rated IN ('adult', 'refused') ORDER BY seen DESC LIMIT 100").all();
  const list = await Promise.all(marked.map(async (row) => `<li><a href="${escape(await link(env, "rename", { p: row.id }, { until: signed.until }))}">${escape(row.name)}</a><span class="muted">${escape(`${RATED[row.rated]} · видят: ${shown(row)[0]}`)}</span></li>`));
  const stuck = done !== undefined && left > 0 && left >= before.unasked + before.guessed;
  return {
    title: "Разобрать ники ИИ",
    body: `<div class="card"><p>Ников: <b>${now.everyone}</b>. 18+: <b>${now.adult}</b>, скрыто: <b>${now.refused}</b>.</p>`
      + `<p class="muted">ИИ ещё не спрошен: ${now.unasked}. Разобраны только списком слов, потому что ИИ не ответил: ${now.guessed}.</p></div>`
      + (done !== undefined ? `<p class="${stuck ? "bad" : "good"}">${stuck ? "ИИ сейчас не отвечает. Попробуйте позже." : left ? `Разобрано ${done}, продолжаю…` : "Готово, все ники разобраны."}</p>` : "")
      + (left ? form(signed, "", `Разобрать оставшиеся (${left})`) : "")
      + `<p class="muted">18+: мат, грубое или откровенное. Ник остаётся у игрока, другие видят «Player 18+ #…», пока у них не включён показ 18+. Скрыто: оскорбления, ненависть, угрозы; такой ник новый игрок взять не может, а старый видят как «Player #…».</p>`
      + (list.length ? `<div class="card"><ul>${list.join("")}</ul></div>` : "")
      + await everyone(env, signed),
    script: done !== undefined && left && !stuck ? AGAIN : ""
  };
}
