// The owner's list of the Montix pictures (worker/pictures.js), as /admin/builds is for the builds (worker/panel.js):
//   /admin/pictures   every picture, newest first, 50 a page: all, the general gallery (the walls show only these), 18+, the
//                     ones taken down; each with its picture. Take down (with a confirmation), move to 18+ and back, put back,
//                     delete for good; several at once. ?show=gallery|adult|hidden&page=…
// The pictures come through /admin/picture-image, signed like the page itself: a picture taken down is served nowhere else.
import { escape, link, when } from "./admin.js";
import { BULK, STYLE } from "./panel.js";
import { NAMES, hide, move, purge, tables, thumbnail, unhide } from "./pictures.js";

const PAGE = 50; // also the most that can be ticked at once: D1 takes 100 values in one statement
const SHOWS = { all: "Все", gallery: "Общая", adult: "18+", hidden: "Скрытые" };
const FILTER = { all: "1", gallery: "removed IS NULL AND adult = 0", adult: "removed IS NULL AND adult = 1", hidden: "removed IS NOT NULL" };
const forms = (n, [one, few, many]) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many}`;
const view = (params) => ({ show: Object.hasOwn(FILTER, params.show) ? params.show : "all", page: Math.min(1000, Math.max(0, Number.parseInt(params.page ?? "0", 10) || 0)) });
const signs = ({ show, page }) => ({ show: show === "all" ? undefined : show, page: page > 0 ? page : undefined });
const ids = (data) => [...new Set(data.getAll("id").map((id) => (/^\d{1,12}$/.test(id) ? Number(id) : 0)).filter((id) => id > 0))].slice(0, PAGE);
const by = (one) => (one.nick ? `от ${one.nick}` : "без ника");
const here = (signed) => escape(signed.url.pathname + signed.url.search);
const action = (signed, act, list, text, kind = "", extra = "") => `<form method="post" action="${here(signed)}"><input type="hidden" name="do" value="${act}">`
  + `${list.map((id) => `<input type="hidden" name="id" value="${id}">`).join("")}${extra}<button type="submit"${kind ? ` class="${kind}"` : ""}>${escape(text)}</button></form>`;
const COLUMNS = "id, prompt, english, nick, created, adult, likes, model, removed";
const MORE = ".build .thumb { display: block; width: 100%; max-width: 256px; height: auto; aspect-ratio: 1; margin: 0 auto 10px; border-radius: 10px; background: var(--line); }";

async function row(env, signed, one) {
  const tag = one.removed ? '<span class="tag hidden">скрыта</span>' : one.adult ? '<span class="tag adult">18+</span>' : '<span class="tag">в галерее</span>';
  const facts = [by(one), when(one.created), `♥ ${Number(one.likes) || 0}`, NAMES[one.model] ?? one.model ?? ""].filter(Boolean).join(" · ");
  const english = one.english && one.english.toLowerCase() !== one.prompt.toLowerCase() ? `<p class="muted"><i>${escape(one.english)}</i></p>` : "";
  const acts = one.removed
    ? [action(signed, "restore", [one.id], "Вернуть", "plain"), action(signed, "purge", [one.id], "Удалить навсегда", "bad")]
    : [action(signed, "remove", [one.id], "Убрать", "bad"), action(signed, one.adult ? "ok" : "adult", [one.id], one.adult ? "В общую" : "В 18+", "plain")];
  return `<div class="card build" id="p${one.id}"><label class="pick"><input type="checkbox" name="id" value="${one.id}" form="bulk" aria-label="Отметить №${one.id}">№${one.id} ${tag}</label>`
    + `${await thumbnail(env, signed, one)}<p><b>«${escape(one.prompt)}»</b></p>${english}`
    + `<p class="muted">${escape(facts)}${one.removed ? `<br>убрана ${escape(when(one.removed))}` : ""}</p><div class="acts">${acts.join("")}</div></div>`;
}

/** The list as the signed link asks for it; note: [class, html] said above it after an action. */
async function list(env, signed, { note = null, status = 200 } = {}) {
  await tables(env);
  const v = view(signed.params);
  const [counted, { results }] = await Promise.all([
    env.DB.prepare("SELECT COUNT(*) AS \"all\", COALESCE(SUM(removed IS NULL AND adult = 0), 0) AS gallery, COALESCE(SUM(removed IS NULL AND adult = 1), 0) AS adult, COALESCE(SUM(removed IS NOT NULL), 0) AS hidden FROM pictures").first(),
    env.DB.prepare(`SELECT ${COLUMNS} FROM pictures WHERE ${FILTER[v.show]} ORDER BY created DESC, id DESC LIMIT ? OFFSET ?`).bind(PAGE + 1, v.page * PAGE).all()
  ]);
  const go = (change) => link(env, "pictures", signs({ ...v, page: 0, ...change }), { until: signed.until });
  const tabs = await Promise.all(Object.entries(SHOWS).map(async ([show, name]) => `<a href="${escape(await go({ show }))}"${show === v.show ? ' aria-current="page"' : ""}>${name} ${counted[show]}</a>`));
  const rows = await Promise.all(results.slice(0, PAGE).map((one) => row(env, signed, one)));
  const pages = v.page > 0 || results.length > PAGE
    ? `<div class="pages">${v.page > 0 ? `<a href="${escape(await go({ page: v.page - 1 }))}">← Новее</a>` : "<span></span>"}<span class="muted">страница ${v.page + 1}</span>${results.length > PAGE ? `<a href="${escape(await go({ page: v.page + 1 }))}">Старее →</a>` : "<span></span>"}</div>`
    : "";
  const hidden = v.show === "hidden";
  const bulk = `<form id="bulk" method="post" action="${here(signed)}"></form><div class="bulk" id="bulkbar"><span id="picked">Отмеченные:</span>`
    + (hidden
      ? '<button type="submit" form="bulk" name="do" value="restore" class="plain">Вернуть</button><button type="submit" form="bulk" name="do" value="purge" class="bad">Удалить навсегда</button>'
      : '<button type="submit" form="bulk" name="do" value="remove" class="bad">Убрать отмеченные</button>')
    + "</div>";
  const empty = { all: "Картин пока нет.", gallery: "В общей галерее пусто.", adult: "В 18+ пусто.", hidden: "Скрытых картин нет." }[v.show];
  return {
    title: "Картины ИИ",
    status,
    style: STYLE + MORE,
    body: (note ? `<div class="note ${note[0]}">${note[1]}</div>` : "")
      + `<nav class="tabs">${tabs.join("")}</nav>`
      + (rows.length ? `<p class="muted">Свежие сверху. На стенах дома Montix только общие.${hidden ? " Скрытые посетители не видят." : ""} <button type="button" id="all" class="plain small" hidden>Отметить все</button></p>` : `<p class="card">${empty}</p>`)
      + rows.join("") + pages + (rows.length ? bulk : ""),
    script: rows.length ? BULK : ""
  };
}

/** Asks before pictures are taken down or deleted for good. */
async function confirm(env, signed, act, chosen) {
  const { results } = await env.DB.prepare(`SELECT ${COLUMNS} FROM pictures WHERE id IN (${chosen.map(() => "?").join(", ")}) ORDER BY created DESC`).bind(...chosen).all();
  const fit = results.filter((one) => (act === "purge" ? one.removed : !one.removed)); // only hidden ones go for good
  if (!fit.length) return list(env, signed, { note: ["bad", act === "purge" ? "Навсегда удаляются только скрытые картины: сначала уберите их." : chosen.length > 1 ? "Эти картины уже скрыты." : "Эта картина уже скрыта."] });
  const n = fit.length, what = forms(n, ["картину", "картины", "картин"]);
  const items = fit.map((one) => `<li>«${escape(one.prompt)}»<span class="muted">№${one.id}, ${escape(by(one))}</span></li>`).join("");
  return {
    title: act === "purge" ? `Удалить навсегда ${what}?` : `Убрать ${what}?`,
    style: STYLE,
    body: `<div class="card"><ul class="chosen">${items}</ul></div><p class="muted">${act === "purge"
      ? (n > 1 ? "Картины и их лайки удалятся из базы. Вернуть их будет нельзя." : "Картина и её лайки удалятся из базы. Вернуть её будет нельзя.")
      : `${n > 1 ? "Их" : "Её"} не будет на стенах дома Montix, в галерее и по прямой ссылке. Вернуть можно во вкладке «Скрытые».`}</p>`
      + action(signed, act, fit.map((one) => one.id), act === "purge" ? "Удалить навсегда" : "Убрать", "bad", '<input type="hidden" name="sure" value="1">')
      + `<p><a href="${here(signed)}">Отмена</a></p>`
  };
}

export const pages = {
  pictures: {
    show: (env, signed) => list(env, signed),
    async act(env, signed, data) {
      await tables(env);
      const act = String(data.get("do") ?? ""), chosen = ids(data);
      if (!chosen.length) return list(env, signed, { note: ["bad", "Ничего не отмечено."], status: 422 });
      if ((act === "remove" || act === "purge") && data.get("sure") !== "1") return confirm(env, signed, act, chosen);
      if (act === "remove") {
        await hide(env, chosen, signed.url.href);
        return list(env, signed, { note: ["good", `Убрано: ${chosen.length}. Со стен и из галереи пропадут в течение минуты.${action(signed, "restore", chosen, "Вернуть", "plain")}`] });
      }
      if (act === "restore") {
        await unhide(env, chosen);
        return list(env, signed, { note: ["good", `Возвращено: ${forms(chosen.length, ["картина", "картины", "картин"])}.`] });
      }
      if (act === "adult" || act === "ok") {
        await move(env, chosen, act === "adult");
        return list(env, signed, { note: ["good", `${act === "adult" ? "Перенесено в 18+" : "Перенесено в общую галерею"}: ${chosen.length}.${action(signed, act === "adult" ? "ok" : "adult", chosen, "Отменить", "plain")}`] });
      }
      if (act === "purge") {
        const gone = await purge(env, chosen, signed.url.href);
        return list(env, signed, { note: [gone.length ? "good" : "bad", gone.length ? `Удалено навсегда: ${gone.length}.` : "Навсегда удаляются только скрытые картины."] });
      }
      return list(env, signed, { note: ["bad", "Такого действия нет."], status: 400 });
    }
  }
};
