// The owner's admin panel: one place for what he looks after on the site. Every page but the first is a signed link
// (worker/admin.js), so nothing here is shown to whoever only knows the addresses.
//   /admin              public: a button that makes the bot send the owner a fresh link to /admin/home (30 days). It answers
//                       the same to anybody and sends at most one link a minute and ten a day, so it cannot be used to spam him.
//   /admin/home         the sections, with counts, and how much of today's free share of Workers AI is spent (worker/budget.js)
//   /admin/pictures     the pictures of the Montix house, the same way (worker/pictures-admin.js)
//   /admin/builds       every build of the AI builder (worker/builds.js), newest first, 50 a page: all, the general gallery,
//                       18+, the ones taken down; search by words or nickname; take down (with a confirmation), move to 18+
//                       and back, put back, delete for good; several at once. ?show=gallery|adult|hidden&q=…&page=…
//                       Each row carries its plan, and the owner's browser draws its picture (src/sketch-page.js): drawn
//                       here, a sculpture took about 20 ms of CPU, twice what a request may take on Workers Free.
//   /admin/room         playing together on and off (worker/room-admin.js)
//   /admin/suggestions  the titles visitors suggest for the watchlist, with the links that decide (worker/watch.js)
// The bot takes no updates (worker/admin.js), so the link comes as a message with a URL button, never as a webhook.
import { DOOR, escape, link, page, ready, tables as made, telegram, when } from "./admin.js";
import { MODEL, hide, move, purge, tables, unhide } from "./builds.js";
import { FREE, LIMITS, spentToday, tomorrow } from "./budget.js";
import { tables as pictureTables } from "./pictures.js";
import { roomNote } from "./room-admin.js";
import { WATCH } from "./watch.js";

const DAYS = 30; // how long a link of the panel works
const LINKS = ["CREATE TABLE IF NOT EXISTS admin_links (at INTEGER NOT NULL)"]; // when a link was sent from /admin
const SENDING = { gap: 60e3, daily: 10 };
const plain = (text) => String(text ?? "").replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim();
const forms = (n, [one, few, many]) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many}`;

/* global __SKETCH_PAGE__ */
// The code that draws the pictures: bundled under a hashed name by work/build-site.mjs, which tells it to the Worker; unbundled
// (work/check-worker.mjs), the source itself.
const SKETCHES = typeof __SKETCH_PAGE__ === "string" ? __SKETCH_PAGE__ : "/src/sketch-page.js";

// ---------- /admin: the way in ----------

const SAID = '<p class="card">Если вы владелец сайта, ссылка на вход уже у вас в Telegram. Она работает 30 дней.</p>';
export async function door(request, env) {
  const url = new URL(request.url);
  if (request.method === "GET" || request.method === "HEAD") {
    return page({ title: "Админка", body: '<p class="card">Здесь владелец сайта убирает постройки и картины ИИ, меняет ники и решает, что попадёт в вотчлист. Вход по ссылке, которую бот присылает ему в Telegram.</p>' + DOOR });
  }
  if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "GET, POST" } });
  if (request.headers.get("Origin") !== url.origin) return new Response(null, { status: 403 });
  // The same answer whatever happens: it tells nobody whether a message went.
  const answer = () => page({ title: "Админка", body: SAID });
  const ip = request.headers.get("CF-Connecting-IP") ?? "nobody";
  if (env.ADMIN_LIMIT && !(await env.ADMIN_LIMIT.limit({ key: ip })).success) return answer();
  if (!ready(env) || !env.DB) return answer();
  await made(env, LINKS);
  // At most one a minute and ten a day, whoever asks: one statement, so two presses at once cannot both pass.
  const now = Date.now();
  const allowed = await env.DB.prepare("INSERT INTO admin_links (at) SELECT ?1 WHERE NOT EXISTS (SELECT 1 FROM admin_links WHERE at > ?2) AND (SELECT COUNT(*) FROM admin_links WHERE at > ?3) < ?4 RETURNING at")
    .bind(now, now - SENDING.gap, now - 864e5, SENDING.daily).first();
  if (!allowed) return answer();
  const home = await link(env, "home", {}, { days: DAYS });
  const sent = await telegram(env, "sendMessage", {
    text: "<b>Вход в админку akasymov.com</b>\nСсылка работает 30 дней. Её попросили на странице akasymov.com/admin; если это были не вы, ничего делать не нужно.",
    parse_mode: "HTML", link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: [[{ text: "Открыть админку", url: home }]] }
  });
  // A message that did not go does not count: the owner may press again at once.
  await env.DB.batch([
    ...(sent.ok ? [] : [env.DB.prepare("DELETE FROM admin_links WHERE at = ?").bind(now)]),
    env.DB.prepare("DELETE FROM admin_links WHERE at < ?").bind(now - 2 * 864e5)
  ]);
  return answer();
}

// ---------- The look of the lists ----------

// Shared with the owner's list of pictures (worker/pictures-admin.js).
export const STYLE = `
.tabs { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 12px; }
.tabs a { flex: 1 1 auto; text-align: center; text-decoration: none; font-size: 15px; padding: 8px 10px; border: 1px solid var(--line); border-radius: 10px; background: var(--card); }
.tabs a[aria-current] { background: var(--fg); color: var(--bg); border-color: var(--fg); }
.find { display: flex; gap: 8px; margin: 0 0 14px; }
.find input { flex: 1; min-width: 0; }
.find button { width: auto; margin: 0; padding: 0 16px; }
.sketch { display: flex; align-items: center; justify-content: center; height: 150px; margin: 0 0 8px; }
.sketch svg { display: block; width: 100%; height: 100%; }
.build p { margin: 6px 0; }
.pick { display: flex; align-items: center; gap: 10px; margin: 0 0 6px; color: var(--muted); }
.pick input { width: 22px; height: 22px; margin: 0; flex: none; }
.tag { font-size: 13px; padding: 1px 8px; border-radius: 999px; border: 1px solid var(--line); }
.tag.adult { color: #b35c00; border-color: #b35c00; }
.tag.hidden { color: var(--bad); border-color: var(--bad); }
.acts { display: flex; gap: 8px; margin-top: 10px; }
.acts form { flex: 1 1 0; }
.acts button, .bulk button { margin: 0; padding: 9px 10px; font-size: 15px; }
button.small { width: auto; margin: 0 0 0 6px; padding: 5px 12px; font-size: 14px; font-weight: 500; }
button.plain { background: transparent; color: var(--fg); border: 1px solid var(--line); }
.pages { display: flex; justify-content: space-between; gap: 12px; margin: 0 0 14px; }
.bulk { position: sticky; bottom: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 10px 12px; margin: 0 -4px 14px; border: 1px solid var(--line); border-radius: 14px; background: var(--card); box-shadow: 0 -4px 16px rgb(0 0 0 / 0.12); }
.bulk[hidden] { display: none; }
.bulk span { flex: 1 1 100%; color: var(--muted); font-size: 15px; }
.bulk button { flex: 1 1 0; }
.note { margin: 0 0 14px; }
.note form { margin-top: 8px; }
.note button { width: auto; margin: 0; padding: 8px 18px; }
.chosen li { display: block; }
.chosen li .muted { display: block; text-align: left; }
`;
// Ticks for several at once; the bar with what can be done to them shows when one is ticked.
export const BULK = `const boxes = [...document.querySelectorAll('input[form="bulk"]')], bar = document.getElementById("bulkbar"), count = document.getElementById("picked");
const update = () => { const n = boxes.filter((box) => box.checked).length; count.textContent = "Отмечено: " + n; bar.hidden = n === 0; };
for (const box of boxes) box.addEventListener("change", update);
const all = document.getElementById("all");
if (all && boxes.length) { all.hidden = false; all.addEventListener("click", () => { const to = !boxes.every((box) => box.checked); for (const box of boxes) box.checked = to; update(); }); }
update();`;

// ---------- /admin/builds ----------

const PAGE = 50; // also the most that can be ticked at once: D1 takes 100 values in one statement
const SHOWS = { all: "Все", gallery: "Общая", adult: "18+", hidden: "Скрытые" };
const FILTER = { all: "1", gallery: "removed IS NULL AND adult = 0", adult: "removed IS NULL AND adult = 1", hidden: "removed IS NOT NULL" };
/** What the list shows, out of the signed parameters. */
const view = (params) => ({
  show: Object.hasOwn(FILTER, params.show) ? params.show : "all", q: plain(params.q).slice(0, 80),
  page: Math.min(1000, Math.max(0, Number.parseInt(params.page ?? "0", 10) || 0))
});
// The signed parameters of a view: nothing that is the default.
const signs = ({ show, q, page: at }) => ({ show: show === "all" ? undefined : show, q: q || undefined, page: at > 0 ? at : undefined });
/**
 * The words in the request or the nickname, or the number of a build. LIKE tells small from capital letters apart in
 * Cyrillic (it knows the case of Latin only), so the words are also tried in small letters, in capitals and with a capital first.
 */
function search(q) {
  if (!q) return { sql: "", values: [] };
  const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const all = [...new Set([like, like.toLowerCase(), like.toUpperCase(), `%${like.charAt(1).toUpperCase()}${like.slice(2).toLowerCase()}`])];
  const id = /^(?:№|#)?\s*(\d{1,9})$/.exec(q)?.[1];
  return {
    sql: `AND (${all.map(() => "prompts LIKE ? ESCAPE '\\' OR nick LIKE ? ESCAPE '\\'").join(" OR ")}${id ? " OR id = ?" : ""})`,
    values: [...all.flatMap((one) => [one, one]), ...(id ? [Number(id)] : [])]
  };
}
const ids = (data) => [...new Set(data.getAll("id").map((id) => (/^\d{1,12}$/.test(id) ? Number(id) : 0)).filter((id) => id > 0))].slice(0, PAGE);
const asked = (one) => { try { return JSON.parse(one.prompts).join(" + "); } catch { return "?"; } };
const by = (one) => (one.nick ? `от ${one.nick}` : "без ника");
const here = (signed) => escape(signed.url.pathname + signed.url.search);
const action = (signed, act, list, text, kind = "", extra = "") => `<form method="post" action="${here(signed)}"><input type="hidden" name="do" value="${act}">`
  + `${list.map((id) => `<input type="hidden" name="id" value="${id}">`).join("")}${extra}<button type="submit"${kind ? ` class="${kind}"` : ""}>${escape(text)}</button></form>`;
const COLUMNS = "id, prompts, nick, created, adult, likes, model, removed, parent";

function row(signed, one) {
  const tag = one.removed ? '<span class="tag hidden">скрыта</span>' : one.adult ? '<span class="tag adult">18+</span>' : '<span class="tag">в галерее</span>';
  const facts = [by(one), when(one.created), `♥ ${Number(one.likes) || 0}`, `модель: ${MODEL[one.model] ?? one.model ?? "?"}`, one.parent ? `дополняет №${one.parent}` : ""].filter(Boolean).join(" · ");
  const acts = one.removed
    ? [action(signed, "restore", [one.id], "Вернуть", "plain"), action(signed, "purge", [one.id], "Удалить навсегда", "bad")]
    : [action(signed, "remove", [one.id], "Убрать", "bad"), action(signed, one.adult ? "ok" : "adult", [one.id], one.adult ? "В общую" : "В 18+", "plain")];
  return `<div class="card build" id="b${one.id}"><label class="pick"><input type="checkbox" name="id" value="${one.id}" form="bulk" aria-label="Отметить №${one.id}">№${one.id} ${tag}</label>`
    + `<div class="sketch" data-plan="${escape(one.plan)}"></div><p><b>«${escape(asked(one))}»</b></p>`
    + `<p class="muted">${escape(facts)}${one.removed ? `<br>убрана ${escape(when(one.removed))}` : ""}</p><div class="acts">${acts.join("")}</div></div>`;
}

/** The list as the signed link asks for it; note: [class, html] said above it after an action. */
async function list(env, signed, { note = null, status = 200 } = {}) {
  await tables(env.DB);
  const v = view(signed.params), found = search(v.q);
  const [counted, { results }] = await Promise.all([
    env.DB.prepare(`SELECT COUNT(*) AS "all", COALESCE(SUM(removed IS NULL AND adult = 0), 0) AS gallery, COALESCE(SUM(removed IS NULL AND adult = 1), 0) AS adult, COALESCE(SUM(removed IS NOT NULL), 0) AS hidden FROM builds WHERE 1 ${found.sql}`).bind(...found.values).first(),
    env.DB.prepare(`SELECT ${COLUMNS}, plan FROM builds WHERE ${FILTER[v.show]} ${found.sql} ORDER BY created DESC, id DESC LIMIT ? OFFSET ?`).bind(...found.values, PAGE + 1, v.page * PAGE).all()
  ]);
  const go = (change) => link(env, "builds", signs({ ...v, page: 0, ...change }), { until: signed.until });
  const tabs = await Promise.all(Object.entries(SHOWS).map(async ([show, name]) => `<a href="${escape(await go({ show }))}"${show === v.show ? ' aria-current="page"' : ""}>${name} ${counted[show]}</a>`));
  const rows = results.slice(0, PAGE).map((one) => row(signed, one));
  const pages = v.page > 0 || results.length > PAGE
    ? `<div class="pages">${v.page > 0 ? `<a href="${escape(await go({ page: v.page - 1 }))}">← Новее</a>` : "<span></span>"}<span class="muted">страница ${v.page + 1}</span>${results.length > PAGE ? `<a href="${escape(await go({ page: v.page + 1 }))}">Старее →</a>` : "<span></span>"}</div>`
    : "";
  const hidden = v.show === "hidden";
  const bulk = `<form id="bulk" method="post" action="${here(signed)}"></form><div class="bulk" id="bulkbar"><span id="picked">Отмеченные:</span>`
    + (hidden
      ? '<button type="submit" form="bulk" name="do" value="restore" class="plain">Вернуть</button><button type="submit" form="bulk" name="do" value="purge" class="bad">Удалить навсегда</button>'
      : '<button type="submit" form="bulk" name="do" value="remove" class="bad">Убрать отмеченные</button>')
    + "</div>";
  const empty = v.q ? "Ничего не нашлось." : { all: "Построек пока нет.", gallery: "В общей галерее пусто.", adult: "В 18+ пусто.", hidden: "Скрытых построек нет." }[v.show];
  return {
    title: "Постройки ИИ",
    status,
    style: STYLE,
    body: (note ? `<div class="note ${note[0]}">${note[1]}</div>` : "")
      + `<nav class="tabs">${tabs.join("")}</nav>`
      + `<form method="post" action="${here(signed)}" class="find"><input type="hidden" name="do" value="find"><input type="search" name="q" value="${escape(v.q)}" placeholder="Слова или ник" aria-label="Найти" autocomplete="off"><button type="submit">Найти</button></form>`
      + (v.q ? `<p class="muted">Поиск: «${escape(v.q)}». <a href="${escape(await go({ q: "" }))}">Показать все</a></p>` : "")
      + (rows.length ? `<p class="muted">Свежие сверху.${hidden ? " Посетители их не видят." : ""} <button type="button" id="all" class="plain small" hidden>Отметить все</button></p>` : `<p class="card">${empty}</p>`)
      + rows.join("") + pages + (rows.length ? bulk : ""),
    script: rows.length ? BULK : "",
    module: rows.length ? SKETCHES : ""
  };
}

/** Asks before builds are taken down or deleted for good. */
async function confirm(env, signed, act, chosen) {
  const { results } = await env.DB.prepare(`SELECT ${COLUMNS} FROM builds WHERE id IN (${chosen.map(() => "?").join(", ")}) ORDER BY created DESC`).bind(...chosen).all();
  const fit = results.filter((one) => (act === "purge" ? one.removed : !one.removed)); // only hidden ones go for good
  const them = (n) => (n > 1 ? "их" : "её");
  if (!fit.length) return list(env, signed, { note: ["bad", act === "purge" ? `Навсегда удаляются только скрытые постройки: сначала уберите ${them(chosen.length)}.` : chosen.length > 1 ? "Эти постройки уже скрыты." : "Эта постройка уже скрыта."] });
  const n = fit.length, what = forms(n, ["постройку", "постройки", "построек"]);
  // A long request took the whole line and left the number a column one letter wide: the number goes under it.
  const items = fit.map((one) => `<li>«${escape(asked(one))}»<span class="muted">№${one.id}, ${escape(by(one))}</span></li>`).join("");
  // Ticked ones that the action does not touch are said, so that "3 ticked, 2 asked" is no riddle.
  const left = results.length - n, others = `Ещё ${forms(left, ["постройка", "постройки", "построек"])}`, is = left % 10 === 1 && left % 100 !== 11 ? "скрыта" : "скрыты";
  const skipped = left > 0 ? `<p class="muted">${act === "purge" ? `${others} не ${is}: навсегда удаляются только скрытые.` : `${others} уже ${is}.`}</p>` : "";
  return {
    title: act === "purge" ? `Удалить навсегда ${what}?` : `Убрать ${what}?`,
    style: STYLE,
    body: `<div class="card"><ul class="chosen">${items}</ul></div>${skipped}<p class="muted">${act === "purge"
      ? (n > 1 ? "Постройки, их лайки и планы удалятся из базы. Вернуть их будет нельзя." : "Постройка, её лайки и план удалятся из базы. Вернуть её будет нельзя.")
      : `${n > 1 ? "Их" : "Её"} не будет в галерее, на площадке ИИ-строителя и по прямой ссылке. Вернуть можно во вкладке «Скрытые».`}</p>`
      + action(signed, act, fit.map((one) => one.id), act === "purge" ? "Удалить навсегда" : "Убрать", "bad", '<input type="hidden" name="sure" value="1">')
      + `<p><a href="${here(signed)}">Отмена</a></p>`
  };
}

// Today's free share of Workers AI by what spent it (worker/budget.js): estimates, rounded.
const KINDS = { talk: "жители", nick: "ники", builds: "постройки", pictures: "картинки" };
const AT = new Intl.DateTimeFormat("ru", { timeZone: "Asia/Tashkent", hour: "2-digit", minute: "2-digit" });
const neurons = (n) => Math.round(n).toLocaleString("ru").replace(/\s/g, "\u00a0");
export function budgetNote({ total, kinds, out }) {
  const parts = Object.entries(KINDS).map(([kind, name]) => `${name} ${neurons(kinds[kind] ?? 0)}`).join(", ");
  // What has stopped asking Workers AI today (worker/budget.js LIMITS), so that a quiet villager is no surprise.
  const until = AT.format(tomorrow());
  const spent = out ? `<br><span class="bad">Бесплатная доля на сегодня кончилась: ИИ Cloudflare отвечает отказом до ${until}.</span>`
    : total >= LIMITS.pictures ? `<br><span class="bad">До ${until} ИИ Cloudflare больше не спрашивается: ни жителями, ни для картин.</span>`
      : total >= LIMITS.others ? `<br><span class="muted">До ${until} жители, ники и постройки обходятся без ИИ Cloudflare: остаток оставлен для картин.</span>` : "";
  return `<p class="card">ИИ сегодня: ~${neurons(total)} из ${neurons(FREE)} нейронов: ${parts}.${spent}</p>`;
}

export const pages = {
  home: {
    async show(env, signed) {
      await Promise.all([tables(env.DB), made(env, WATCH), pictureTables(env)]);
      const [builds, waiting, players, records, pictures, ai] = await Promise.all([
        env.DB.prepare("SELECT COALESCE(SUM(removed IS NULL AND adult = 0), 0) AS gallery, COALESCE(SUM(removed IS NULL AND adult = 1), 0) AS adult, COALESCE(SUM(removed IS NOT NULL), 0) AS hidden FROM builds").first(),
        env.DB.prepare("SELECT COUNT(*) AS n FROM watch_suggestions WHERE status = 'pending'").first(),
        env.DB.prepare("SELECT COUNT(*) AS n FROM players").first().catch(() => null),
        env.DB.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(hidden = 0), 0) AS shown FROM recordings").first().catch(() => null), // made on /admin/music (worker/music.js)
        env.DB.prepare("SELECT COALESCE(SUM(removed IS NULL AND adult = 0), 0) AS gallery, COALESCE(SUM(removed IS NULL AND adult = 1), 0) AS adult, COALESCE(SUM(removed IS NOT NULL), 0) AS hidden FROM pictures").first(),
        spentToday(env) // worker/budget.js
      ]);
      const go = (action) => link(env, action, {}, { until: signed.until });
      const rows = [
        [await go("builds"), "Постройки ИИ", `в галерее ${builds.gallery}, 18+ ${builds.adult}, скрыто ${builds.hidden}`],
        [await go("pictures"), "Картины ИИ", `в галерее ${pictures.gallery}, 18+ ${pictures.adult}, скрыто ${pictures.hidden}`],
        [await go("music"), "Мои записи", records?.n ? `в плеере ${records.shown} из ${records.n}` : "загрузить"],
        [await go("players"), "Ники игроков", players ? `всего ${players.n}` : ""],
        [await go("nicks"), "Разобрать ники ИИ", ""],
        [await go("suggestions"), "Предложения в вотчлист", waiting.n ? `ждут решения: ${waiting.n}` : "новых нет"],
        [await go("room"), "Мультиплеер", await roomNote(env)]
      ];
      return {
        title: "Админка",
        body: budgetNote(ai) + `<div class="card"><ul>${rows.map(([href, name, note]) => `<li><a href="${escape(href)}">${name}</a><span class="muted">${escape(note)}</span></li>`).join("")}</ul></div>`
          + `<p class="muted">Эта ссылка работает до ${escape(when(signed.until * 1000))}. Новую пришлёт бот: кнопка на странице akasymov.com/admin или «Все постройки» под сообщением о постройке.</p>`
      };
    }
  },
  builds: {
    show: (env, signed) => list(env, signed),
    async act(env, signed, data) {
      await tables(env.DB);
      const act = String(data.get("do") ?? "");
      if (act === "find") {
        // A search looks everywhere; its tabs then narrow it down.
        const to = await link(env, "builds", signs({ show: "all", q: plain(data.get("q")).slice(0, 80), page: 0 }), { until: signed.until });
        return new Response(null, { status: 303, headers: { Location: to, "Cache-Control": "no-store" } });
      }
      const chosen = ids(data);
      if (!chosen.length) return list(env, signed, { note: ["bad", "Ничего не отмечено."], status: 422 });
      if ((act === "remove" || act === "purge") && data.get("sure") !== "1") return confirm(env, signed, act, chosen);
      const n = (word) => forms(chosen.length, word);
      if (act === "remove") {
        await hide(env, chosen);
        return list(env, signed, { note: ["good", `Убрано из галереи: ${chosen.length}. Посетители перестанут ${chosen.length > 1 ? "их" : "её"} видеть в течение минуты.${action(signed, "restore", chosen, "Вернуть", "plain")}`] });
      }
      if (act === "restore") {
        await unhide(env, chosen);
        return list(env, signed, { note: ["good", `Возвращено в галерею: ${n(["постройка", "постройки", "построек"])}.`] });
      }
      if (act === "adult" || act === "ok") {
        await move(env, chosen, act === "adult");
        return list(env, signed, { note: ["good", `${act === "adult" ? "Перенесено в 18+" : "Перенесено в общую галерею"}: ${chosen.length}.${action(signed, act === "adult" ? "ok" : "adult", chosen, "Отменить", "plain")}`] });
      }
      if (act === "purge") {
        const gone = await purge(env, chosen);
        return list(env, signed, { note: [gone.length ? "good" : "bad", gone.length ? `Удалено навсегда: ${gone.length}.` : "Навсегда удаляются только скрытые постройки."] });
      }
      return list(env, signed, { note: ["bad", "Такого действия нет."], status: 400 });
    }
  },
  suggestions: {
    async show(env, signed) {
      await made(env, WATCH);
      const { results } = await env.DB.prepare("SELECT id, title, comment, nick, created, status FROM watch_suggestions ORDER BY status = 'pending' DESC, created DESC LIMIT 100").all();
      const STATUS = { pending: "ждёт решения", approved: "одобрено, на сайте", rejected: "отклонено" };
      const decide = (one, act, text) => link(env, "watch", { id: one.id, do: act }, { until: signed.until }).then((href) => `<a href="${escape(href)}">${text}</a>`);
      const cards = await Promise.all(results.map(async (one) => {
        const choices = one.status === "pending" ? [await decide(one, "approve", "Одобрить"), await decide(one, "reject", "Отклонить")]
          : [one.status === "approved" ? await decide(one, "reject", "Отклонить") : await decide(one, "approve", "Одобрить")];
        return `<div class="card"><b>«${escape(one.title)}»</b>${one.comment ? `<p>${escape(one.comment)}</p>` : ""}`
          + `<p class="muted">${escape(by(one))} · ${escape(when(one.created))}<br>${STATUS[one.status] ?? escape(one.status)}</p><p>${choices.join(" · ")}</p></div>`;
      }));
      return { title: "Предложения в вотчлист", body: cards.length ? `<p class="muted">Ждущие решения сверху, потом свежие.</p>${cards.join("")}` : '<p class="card">Предложений пока нет.</p>' };
    }
  }
};
