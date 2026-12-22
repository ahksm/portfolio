// POST /api/visit: a page tells that somebody is here and, later, what they have looked at.
// One row in D1 and one message in Telegram for a browser and a day, however often the page is opened; the message
// comes when somebody has entered the world or stayed for a while, and has a button "that's me" for the owner, and buttons to change the
// visitor's nickname or to see all nicknames (worker/rename.js). IP addresses are not kept: country, city and
// network come from Cloudflare, the name from the player (players.js), if they have one. Rows are deleted after 90 days.
// The owner sees the real name, with "(18+)" if the AI has marked it as one for adults (worker/nick.js).
import { portfolio } from "../src/portfolio.js";
import { link } from "./admin.js";
import { warm } from "./own.js";
import { PEOPLE } from "./people.js";
import { fold, player, rate, rating } from "./players.js";

const STAYED = 30; // seconds on the title screen that make a visitor of somebody
const DAILY = 400; // visits a day that are written down
const KEPT = 90 * 24 * 3600 * 1000;
// ms the owner's computer has to say what an unknown name is before the message goes without it: the message is sent from
// what runs after the answer (ctx.waitUntil), which is cut at 30 s, and a "told" written before a cut would lose it
const RATE = 8000;
const BOTS = /bot\b|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|curl|python|monitor/i;

// What a page may say. Everything else is dropped, so that nobody can write into the owner's Telegram.
const SECTIONS = { about: "обо мне", projects: "проекты", experience: "опыт", skills: "навыки", contact: "контакты", github: "GitHub" };
const GAMES = { parkour: "паркур", dropper: "дроппер", tntrun: "TNT Run", range: "тир", lucky: "лаки-блоки" };
const PROJECTS = Object.fromEntries(portfolio.projects.map(({ slug, title }) => [slug, title.ru ?? title]));
const LINKS = new Set([...portfolio.projects.map(({ live }) => live), ...Object.values(portfolio.links ?? {}), portfolio.resume].filter((href) => typeof href === "string"));
const known = (list, names) => (Array.isArray(list) ? [...new Set(list.filter((id) => typeof id === "string" && Object.hasOwn(names, id)))] : []);
const whole = (value, most) => Math.max(0, Math.min(most, Math.round(Number(value)) || 0));

const DEVICE = [[/iPhone/, "iPhone"], [/iPad/, "iPad"], [/Android/, "Android"], [/Windows/, "Windows"], [/Mac OS X|Macintosh/, "Mac"], [/CrOS/, "ChromeOS"], [/Linux/, "Linux"]];
const BROWSER = [[/Telegram/i, "Telegram"], [/Instagram/, "Instagram"], [/YaBrowser/, "Яндекс Браузер"], [/SamsungBrowser/, "Samsung Internet"], [/EdgA?\//, "Edge"], [/OPR\//, "Opera"], [/Firefox|FxiOS/, "Firefox"], [/CriOS|Chrome/, "Chrome"], [/Safari/, "Safari"]];
const called = (agent, list) => list.find(([pattern]) => pattern.test(agent))?.[1] ?? "";

const ID = /^[\w-]{16,40}$/;
/** What is kept of a visit, out of what the page has sent. */
export function parse(body) {
  if (!body || !ID.test(body.id)) return null;
  const from = typeof body.from === "string" && /^[a-z0-9.-]{3,80}$/i.test(body.from) ? body.from.toLowerCase() : "";
  return {
    id: body.id, visitor: ID.test(body.visitor ?? "") ? body.visitor : body.id, over: body.over ? 1 : 0, played: body.played ? 1 : 0,
    seconds: whole(body.seconds, 6 * 3600), day: whole(body.day, 999), lang: body.lang === "ru" ? "ru" : "en", touch: body.touch ? 1 : 0, came: from,
    seen: JSON.stringify({
      sections: known(body.sections, SECTIONS), projects: known(body.projects, PROJECTS), games: known(body.games, GAMES),
      links: Array.isArray(body.links) ? [...new Set(body.links.filter((href) => LINKS.has(href)))] : [],
      together: whole(body.together, 999) // how many other visitors were on the island at the same time (worker/room.js)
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
  if (seen.together) lines.push(`Играли вместе: ${seen.together}`);
  for (const { who, question, answer } of talks.slice(0, 8)) lines.push(`\n${PEOPLE[who]?.name.ru ?? who}\n— ${question}\n— ${answer}`);
  if (talks.length > 8) lines.push(`\nи ещё реплик: ${talks.length - 8}`);
  const who = visit.player ? `${visit.player}${{ adult: " (18+)", refused: " (ник скрыт)" }[visit.rated] ?? ""}` : "Гость";
  return { title: visit.day > 1 ? `${who} снова на сайте, день ${visit.day}` : `${who} на сайте`, body: lines.join("\n") };
}

// ---------- Straight to Telegram, if the owner has given the Worker a bot ----------

const SITE = "https://akasymov.com";
const ready = (env) => Boolean(env.TELEGRAM_TOKEN && env.TELEGRAM_CHAT);
const html = (text) => text.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);

// The buttons are links only: another program of the owner reads the bot's updates, so the Worker takes none (worker/admin.js).
async function buttons(env, visit, named) {
  return [
    [{ text: "Это я, не считать", url: `${SITE}/?me=${visit.id}` }],
    [...(named ? [{ text: "Сменить ник", url: await link(env, "rename", { p: named.id, v: visit.id }) }] : []), { text: "Все ники", url: await link(env, "players") }]
  ];
}

async function deliver(env, id, ctx) {
  const visit = await env.DB.prepare("SELECT * FROM visits WHERE id = ?").bind(id).first();
  if (!visit || !(visit.message || visit.played || visit.seconds >= STAYED)) return;
  const { results } = await env.DB.prepare("SELECT who, question, answer FROM talks WHERE visit = ? ORDER BY at").bind(id).all();
  if (visit.player) await rating(env);
  const named = visit.player && await env.DB.prepare("SELECT id, rated FROM players WHERE same = ? AND name = ?").bind(fold(visit.player), visit.player).first();
  // A name from before the AI is asked about now, so that the message can say what it is: by the owner's computer only, as
  // a name nobody waits for (worker/players.js), for RATE; without it the list's word stands until a model is asked again.
  const rated = named ? named.rated ?? await rate(env, ctx, visit.player, { player: named.id, background: true, wait: RATE }).catch((error) => { console.warn("nick:", error.message); return null; }) : null;
  const { title, body } = describe({ ...visit, rated }, results), text = `<b>${html(title)}</b>\n${html(body)}`.slice(0, 4000), keyboard = await buttons(env, visit, named);
  const call = (method, data) => fetch(`https://api.telegram.org/bot${env.TELEGRAM_TOKEN}/${method}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT, text, parse_mode: "HTML", link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: keyboard }, ...data })
  }).then((answer) => answer.json());
  // One message a visit: it comes at once and is filled in as the visit goes on. Whoever writes "told" first sends it.
  if (!visit.message && !(await env.DB.prepare("UPDATE visits SET told = ? WHERE id = ? AND told IS NULL RETURNING id").bind(Date.now(), id).first())) return;
  const answer = visit.message ? await call("editMessageText", { message_id: visit.message }) : await call("sendMessage", { disable_notification: visit.day > 1 });
  if (!answer.ok && !/not modified/.test(answer.description)) console.warn("telegram:", answer.description);
  if (!visit.message) await env.DB.prepare("UPDATE visits SET message = ?, told = ? WHERE id = ?").bind(answer.ok ? answer.result.message_id : null, answer.ok ? Date.now() : null, id).run();
}

/** The message about a visit again, after its visitor's name has changed. */
export const retell = (env, id, ctx) => (ready(env) ? deliver(env, id, ctx) : Promise.resolve());

// "That's me" under a message: the browser it was about and the one that has followed the link are not counted any more.
// Only the owner knows the number of somebody else's visit.
async function mine(env, { mine: id, visitor }) {
  const visit = await env.DB.prepare("SELECT visitor, message FROM visits WHERE id = ?").bind(id).first();
  if (!visit) return;
  for (const one of new Set([visit.visitor ?? id, ID.test(visitor ?? "") ? visitor : id])) await env.DB.prepare("INSERT OR IGNORE INTO owners (visitor, at) VALUES (?, ?)").bind(one, Date.now()).run();
  if (ready(env) && visit.message) {
    await fetch(`https://api.telegram.org/bot${env.TELEGRAM_TOKEN}/editMessageText`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT, message_id: visit.message, text: "Это были вы. Этот браузер больше не считается." })
    });
  }
}

export async function visit(request, env, ctx) {
  const done = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  const agent = request.headers.get("User-Agent") ?? "";
  if (!env.DB || !agent || BOTS.test(agent)) return done();
  if (env.VISIT_LIMIT && !(await env.VISIT_LIMIT.limit({ key: request.headers.get("CF-Connecting-IP") ?? "nobody" })).success) return done();
  let body = null, own = null;
  try {
    const text = await request.text(), said = text.length < 4000 ? JSON.parse(text) : null;
    if (ID.test(said?.mine ?? "")) own = said; else body = parse(said);
  } catch { /* not ours */ }
  if (own) { ctx.waitUntil(mine(env, own).catch((error) => console.warn("visit:", error.message))); return done(); }
  if (!body) return done();

  const now = Date.now(), { cf = {} } = request;
  ctx.waitUntil((async () => {
    if (await env.DB.prepare("SELECT 1 FROM owners WHERE visitor = ?").bind(body.visitor).first()) return;
    // Somebody is here: the owner's computer loads its model now, so that their first question to a villager finds it ready
    // (at most every 5 minutes, worker/own.js).
    ctx.waitUntil(warm(env, ctx));
    const who = await player(request, env);
    const here = await env.DB.prepare("SELECT id FROM visits WHERE id = ?").bind(body.id).first();
    if (!here) {
      const { n } = await env.DB.prepare("SELECT COUNT(*) AS n FROM visits WHERE started >= ?").bind(now - 24 * 3600 * 1000).first();
      if (n >= DAILY) return;
      await env.DB.prepare("INSERT OR IGNORE INTO visits (id, visitor, started, country, city, network, device, browser) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(body.id, body.visitor, now, cf.country ?? "", cf.city ?? "", cf.asOrganization ?? "", called(agent, DEVICE), called(agent, BROWSER)).run();
    }
    await env.DB.prepare("UPDATE visits SET last = ?, over = ?, played = MAX(played, ?), seconds = MAX(seconds, ?), day = ?, lang = ?, touch = ?, came = ?, seen = ?, player = COALESCE(?, player) WHERE id = ?")
      .bind(now, body.over, body.played, body.seconds, body.day, body.lang, body.touch, body.came, body.seen, who?.name ?? null, body.id).run();
    if (ready(env)) await deliver(env, body.id, ctx);
  })().catch((error) => console.warn("visit:", error.message)));
  return done();
}

/** Once a day: what is older than 90 days goes. */
export async function forget(env) {
  const before = Date.now() - KEPT;
  await env.DB.batch([env.DB.prepare("DELETE FROM visits WHERE started < ?").bind(before), env.DB.prepare("DELETE FROM talks WHERE at < ?").bind(before)]);
}
