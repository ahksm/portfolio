// The owner changes a visitor's nickname: with the button "Сменить ник" under the message about a visit, or from the list
// of recent nicknames (/admin/players, a button under every such message). The new name obeys the rules of a name a
// visitor picks (players.js), and the old one cannot be taken again. A name is kept in players (the tables of results
// read it from there), in visits and in the suggestions for the watchlist; the server's cookie holds only the key. The
// visitor's page asks about once a minute and takes the new name with a notice (src/who.js).
import { escape, form, link, tables, when } from "./admin.js";
import { RENAMES, absent, fold, removed, wrong } from "./players.js";
import { retell } from "./visits.js";

const GAMES = { parkour: "паркур", dropper: "дроппер", tntrun: "TNT Run", range: "тир" };
const WRONG = {
  shape: "Нужно от 2 до 16 букв, цифр или _.",
  reserved: "Этот ник занят сервером или уже был снят.",
  rude: "Такой ник не пропускает фильтр.",
  taken: "Этот ник уже у другого игрока.",
  same: "Это и так его ник.",
  nobody: "Такого игрока больше нет: он удалил свой ник или давно не заходил."
};

/** Gives player `id` a new name: { name, was } or { error } (one of WRONG). */
export async function rename(env, id, wanted) {
  const name = String(wanted ?? "").trim(), error = wrong(name);
  if (error) return { error };
  await tables(env, RENAMES);
  const row = typeof id === "string" ? await env.DB.prepare("SELECT name FROM players WHERE id = ?").bind(id).first() : null;
  if (!row) return { error: "nobody" };
  if (row.name === name) return { error: "same" };
  const own = fold(name) === fold(row.name); // only the letters change: nothing is taken away
  if (!own && await removed(env, name)) return { error: "reserved" };
  try {
    await env.DB.batch([
      env.DB.prepare("UPDATE players SET name = ?, same = ? WHERE id = ?").bind(name, fold(name), id),
      env.DB.prepare("INSERT INTO renames (player, name, was, gone, at) VALUES (?, ?, ?, ?, ?)").bind(id, name, row.name, own ? "" : fold(row.name), Date.now()),
      env.DB.prepare("UPDATE visits SET player = ? WHERE player = ?").bind(name, row.name)
    ]);
  } catch (failure) {
    if (/UNIQUE/i.test(failure.message)) return { error: "taken" };
    throw failure;
  }
  await env.DB.prepare("UPDATE watch_suggestions SET nick = ? WHERE visitor = ?").bind(name, id).run().catch(absent);
  await env.DB.prepare("UPDATE builds SET nick = ? WHERE player = ?").bind(name, id).run().catch(absent); // worker/builds.js
  return { name, was: row.name };
}

const games = (list) => (list ? `рекорды: ${[...new Set(list.split(","))].map((id) => GAMES[id] ?? id).join(", ")}` : "");
const everyone = async (env, signed) => `<p><a href="${escape(await link(env, "players", {}, { until: signed.until }))}">Все ники</a></p>`;
const FIND = `const rows = document.querySelectorAll("#list li");
document.getElementById("find").addEventListener("input", (event) => {
  const wanted = event.target.value.trim().toLowerCase();
  for (const row of rows) row.hidden = !row.dataset.name.includes(wanted);
});`;

async function ask(env, signed, { error, value = "" } = {}) {
  const row = typeof signed.params.p === "string" ? await env.DB.prepare("SELECT name, seen, created, (SELECT GROUP_CONCAT(game) FROM scores WHERE player = players.id) AS games FROM players WHERE id = ?").bind(signed.params.p).first() : null;
  if (!row) return { title: "Игрока нет", body: `<p class="card">${escape(WRONG.nobody)}</p>${await everyone(env, signed)}`, status: 404 };
  const facts = [`выбрал ник ${when(row.created)}`, `заходил ${when(row.seen)}`, games(row.games)].filter(Boolean).join(" · ");
  const field = `<label for="name">Новый ник</label><input id="name" name="name" required minlength="2" maxlength="16" pattern="[A-Za-zА-Яа-яЁёЎўҚқҒғҲҳ0-9_]{2,16}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" value="${escape(value)}">`;
  return {
    title: "Сменить ник",
    status: error ? 422 : 200,
    body: `<div class="card"><p>Сейчас: <b>${escape(row.name)}</b></p><p class="muted">${escape(facts)}</p></div>`
      + (error ? `<p class="bad">${escape(WRONG[error] ?? error)}</p>` : "")
      + form(signed, field, "Сменить ник")
      + `<p class="muted">От 2 до 16 букв, цифр или _, правила те же, что у ника, который выбирает сам игрок. Старый ник больше никто не сможет взять.</p>`
      + await everyone(env, signed)
  };
}

export const pages = {
  rename: {
    show: (env, signed) => ask(env, signed),
    async act(env, signed, data, ctx) {
      const value = String(data.get("name") ?? ""), done = await rename(env, signed.params.p, value);
      if (done.error) return ask(env, signed, { error: done.error, value });
      // The message about that visit shows the new name at once.
      if (/^[\w-]{16,40}$/.test(signed.params.v ?? "")) ctx.waitUntil(retell(env, signed.params.v).catch((error) => console.warn("rename:", error.message)));
      return {
        title: "Ник изменён",
        body: `<div class="card"><p>${escape(done.was)} → <b>${escape(done.name)}</b></p></div>`
          + `<p class="muted">Если игрок сейчас на сайте, ник сменится у него в течение минуты, если нет, при следующем заходе. Он увидит: «Ваш ник изменён на ${escape(done.name)}».</p>`
          + await everyone(env, signed)
      };
    }
  },
  players: {
    async show(env, signed) {
      const { results } = await env.DB.prepare("SELECT id, name, seen, (SELECT GROUP_CONCAT(game) FROM scores WHERE player = players.id) AS games FROM players ORDER BY seen DESC LIMIT 200").all();
      const rows = await Promise.all(results.map(async (row) => `<li data-name="${escape(row.name.toLowerCase())}"><a href="${escape(await link(env, "rename", { p: row.id }, { until: signed.until }))}">${escape(row.name)}</a>`
        + `<span class="muted">${escape([games(row.games), when(row.seen)].filter(Boolean).join(" · "))}</span></li>`));
      return {
        title: "Ники игроков",
        body: results.length
          ? `<p class="muted">Последние ${results.length}, свежие сверху. Нажмите на ник, чтобы сменить его.</p><p><input id="find" type="search" placeholder="Найти ник" autocomplete="off" aria-label="Найти ник"></p><div class="card"><ul id="list">${rows.join("")}</ul></div>`
          : '<p class="card">Пока никто не выбрал ник.</p>',
        script: results.length ? FIND : ""
      };
    }
  }
};
