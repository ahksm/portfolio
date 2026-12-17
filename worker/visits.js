// POST /api/visit: a page tells that somebody is here and, later, what they have looked at.
// One row a visit in D1 and one message a visit in Telegram. No cookies and no IP addresses are
// kept: country, city and network come from Cloudflare. Rows are deleted after 90 days.
import { portfolio } from "../src/portfolio.js";
import { PEOPLE } from "./people.js";

const DAILY = 400; // visits a day that are written down
const KEPT = 90 * 24 * 3600 * 1000;
const BOTS = /bot\b|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|curl|python|monitor/i;

// What a page may say. Everything else is dropped, so that nobody can write into the owner's Telegram.
const SECTIONS = { about: "обо мне", projects: "проекты", experience: "опыт", skills: "навыки", contact: "контакты", github: "GitHub" };
const GAMES = { parkour: "паркур", dropper: "дроппер", tntrun: "TNT Run", range: "тир", lucky: "лаки-блоки", portal: "портал в старый Майнкрафт" };
const PROJECTS = Object.fromEntries(portfolio.projects.map(({ slug, title }) => [slug, title.ru ?? title]));
const LINKS = new Set([...portfolio.projects.map(({ live }) => live), ...Object.values(portfolio.links ?? {}), portfolio.resume].filter((href) => typeof href === "string"));
const known = (list, names) => (Array.isArray(list) ? [...new Set(list.filter((id) => typeof id === "string" && Object.hasOwn(names, id)))] : []);
const whole = (value, most) => Math.max(0, Math.min(most, Math.round(Number(value)) || 0));

const DEVICE = [[/iPhone/, "iPhone"], [/iPad/, "iPad"], [/Android/, "Android"], [/Windows/, "Windows"], [/Mac OS X|Macintosh/, "Mac"], [/CrOS/, "ChromeOS"], [/Linux/, "Linux"]];
const BROWSER = [[/Telegram/i, "Telegram"], [/Instagram/, "Instagram"], [/YaBrowser/, "Яндекс Браузер"], [/SamsungBrowser/, "Samsung Internet"], [/EdgA?\//, "Edge"], [/OPR\//, "Opera"], [/Firefox|FxiOS/, "Firefox"], [/CriOS|Chrome/, "Chrome"], [/Safari/, "Safari"]];
const called = (agent, list) => list.find(([pattern]) => pattern.test(agent))?.[1] ?? "";

/** What is kept of a visit, out of what the page has sent. */
export function parse(body) {
  if (!body || !/^[\w-]{16,40}$/.test(body.id)) return null;
  const from = typeof body.from === "string" && /^[a-z0-9.-]{3,80}$/i.test(body.from) ? body.from.toLowerCase() : "";
  return {
    id: body.id, over: body.over ? 1 : 0, played: body.played ? 1 : 0,
    seconds: whole(body.seconds, 6 * 3600), day: whole(body.day, 999), lang: body.lang === "ru" ? "ru" : "en", touch: body.touch ? 1 : 0, came: from,
    seen: JSON.stringify({
      sections: known(body.sections, SECTIONS), projects: known(body.projects, PROJECTS), games: known(body.games, GAMES),
      links: Array.isArray(body.links) ? [...new Set(body.links.filter((href) => LINKS.has(href)))] : []
    })
  };
}

const duration = (seconds) => (seconds < 60 ? `${seconds} с` : seconds < 3600 ? `${Math.round(seconds / 60)} мин` : `${Math.floor(seconds / 3600)} ч ${Math.round((seconds % 3600) / 60)} мин`);
const short = (href) => href.replace(/^(https?:\/\/(www\.)?|mailto:)/, "").replace(/\/$/, "");
const country = (code) => { try { return new Intl.DisplayNames("ru", { type: "region" }).of(code); } catch { return code; } };

/** The message: { title, body } in plain words. talks: rows of the table, oldest first. */
export function describe(visit, talks = []) {
  const seen = JSON.parse(visit.seen || "{}"), lines = [];
  lines.push([visit.city, visit.country && country(visit.country), visit.network].filter(Boolean).join(", ") || "Откуда, неизвестно");
  lines.push([visit.device, visit.browser, visit.lang === "ru" ? "на русском" : "на английском", visit.came && `пришли с ${visit.came}`].filter(Boolean).join(", "));
  lines.push(!visit.played ? `Дальше заставки не пошли, ${duration(visit.seconds)}` : `Гуляли ${duration(visit.seconds)}`);
  const looked = [...(seen.projects ?? []).map((slug) => PROJECTS[slug] ?? slug), ...(seen.sections ?? []).filter((id) => id !== "projects" || !seen.projects?.length).map((id) => SECTIONS[id] ?? id)];
  if (looked.length) lines.push(`Смотрели: ${looked.join(", ")}`);
  if (seen.games?.length) lines.push(`Играли: ${seen.games.map((id) => GAMES[id] ?? id).join(", ")}`);
  if (seen.links?.length) lines.push(`Открыли: ${seen.links.map(short).join(", ")}`);
  for (const { who, question, answer } of talks.slice(0, 8)) lines.push(`\n${PEOPLE[who]?.name.ru ?? who}\n— ${question}\n— ${answer}`);
  if (talks.length > 8) lines.push(`\nи ещё реплик: ${talks.length - 8}`);
  return { title: visit.day > 1 ? `Снова на сайте, день ${visit.day}` : "Гость на сайте", body: lines.join("\n") };
}

// ---------- Straight to Telegram, if the owner has given the Worker a bot ----------

const ready = (env) => Boolean(env.TELEGRAM_TOKEN && env.TELEGRAM_CHAT);
const html = (text) => text.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);

async function deliver(env, id) {
  const visit = await env.DB.prepare("SELECT * FROM visits WHERE id = ?").bind(id).first();
  if (!visit) return;
  const { results } = await env.DB.prepare("SELECT who, question, answer FROM talks WHERE visit = ? ORDER BY at").bind(id).all();
  const { title, body } = describe(visit, results), text = `<b>${html(title)}</b>\n${html(body)}`.slice(0, 4000);
  const call = (method, data) => fetch(`https://api.telegram.org/bot${env.TELEGRAM_TOKEN}/${method}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT, text, parse_mode: "HTML", link_preview_options: { is_disabled: true }, ...data })
  }).then((answer) => answer.json());
  // One message a visit: it comes at once and is filled in as the visit goes on.
  const answer = visit.message ? await call("editMessageText", { message_id: visit.message }) : await call("sendMessage", { disable_notification: false });
  if (!answer.ok && !/not modified/.test(answer.description)) console.warn("telegram:", answer.description);
  if (answer.ok && !visit.message) await env.DB.prepare("UPDATE visits SET message = ?, told = ? WHERE id = ?").bind(answer.result.message_id, Date.now(), id).run();
}

export async function visit(request, env, ctx) {
  const done = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  const agent = request.headers.get("User-Agent") ?? "";
  if (!env.DB || !agent || BOTS.test(agent)) return done();
  if (env.VISIT_LIMIT && !(await env.VISIT_LIMIT.limit({ key: request.headers.get("CF-Connecting-IP") ?? "nobody" })).success) return done();
  let body = null;
  try { const text = await request.text(); if (text.length < 4000) body = parse(JSON.parse(text)); } catch { /* not ours */ }
  if (!body) return done();

  const now = Date.now(), { cf = {} } = request;
  ctx.waitUntil((async () => {
    const here = await env.DB.prepare("SELECT id FROM visits WHERE id = ?").bind(body.id).first();
    if (!here) {
      const { n } = await env.DB.prepare("SELECT COUNT(*) AS n FROM visits WHERE started >= ?").bind(now - 24 * 3600 * 1000).first();
      if (n >= DAILY) return;
      await env.DB.prepare("INSERT OR IGNORE INTO visits (id, started, country, city, network, device, browser) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .bind(body.id, now, cf.country ?? "", cf.city ?? "", cf.asOrganization ?? "", called(agent, DEVICE), called(agent, BROWSER)).run();
    }
    await env.DB.prepare("UPDATE visits SET last = ?, over = ?, played = MAX(played, ?), seconds = MAX(seconds, ?), day = ?, lang = ?, touch = ?, came = ?, seen = ? WHERE id = ?")
      .bind(now, body.over, body.played, body.seconds, body.day, body.lang, body.touch, body.came, body.seen, body.id).run();
    if (ready(env)) await deliver(env, body.id);
  })().catch((error) => console.warn("visit:", error.message)));
  return done();
}

/** Once a day: what is older than 90 days goes. */
export async function forget(env) {
  const before = Date.now() - KEPT;
  await env.DB.batch([env.DB.prepare("DELETE FROM visits WHERE started < ?").bind(before), env.DB.prepare("DELETE FROM talks WHERE at < ?").bind(before)]);
}
