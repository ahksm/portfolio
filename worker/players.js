// Names and the best results of the mini-games.
//   POST /api/player { name, key? }      takes a name or changes it -> { name, key, tag }; {} says who this is -> { name, key, tag, renamed?, refused? };
//                                        { forget: true } deletes all. renamed: when the owner last changed the name (worker/rename.js)
//                                        422 { error: "rude" }: the AI refuses the name (worker/nick.js); 429 { error: "slow" }
//   POST /api/score { game, start: true } the clock starts here     -> { run }
//   POST /api/score { run, game, result, key?, adult? }             -> { place, record, best, top }
//   GET  /api/scores[?adult=1]                                      -> { parkour: [[name, result, mask?], ...], ... }
// A player is a random key, kept in a cookie and in the browser's storage; the table knows only its hash. IP addresses
// are used to slow down whoever sends too much and are not kept.
// Every new name is shown to an AI model first (worker/nick.js): a refused one is not taken; one for adults is kept, and
// the tables show it to others as "Player 18+ #tag" with mask { tag, adult: true } unless their browser has said it is 18
// or older (adult=1). tag: the start of the player's id, the same in every table; the page knows its own and shows its own name.
import { tables } from "./admin.js";
import { classify, listed } from "./nick.js";
import { own } from "./own.js";

const DAY = 24 * 3600 * 1000;
const HOUR = 3600 * 1000;
const YEAR = 400 * 24 * 3600; // seconds: the longest a cookie may live
export const TOP = 10;

// What a result can be. Times are ticks, 20 a second; more: the higher the better; lasts: seconds a round takes at least.
// TNT Run: 507 blocks, each good for 8 ticks and a jump of 12 at the very best.
export const GAMES = {
  parkour: { least: 400, most: 72000 },
  dropper: { least: 240, most: 72000 },
  tntrun: { least: 1, most: 10200, more: true },
  range: { least: 1, most: 1500, more: true, lasts: 30 }
};

// ---------- Names ----------

const NAME = /^[A-Za-zА-Яа-яЁёЎўҚқҒғҲҳ0-9_]{2,16}$/;
const ALIKE = { а: "a", в: "b", е: "e", ё: "e", з: "3", і: "i", к: "k", қ: "k", м: "m", н: "h", о: "o", р: "p", с: "c", т: "t", у: "y", ў: "y", х: "x", ҳ: "x", ғ: "г", 0: "o", 1: "l", i: "l" };
/** The name as it is compared, so that "Akasymov" and "аkаsymоv" are one. */
export const fold = (name) => [...name.normalize("NFKC").toLowerCase()].map((c) => ALIKE[c] ?? c).join("").replace(/[_\s]/g, ""); // "Nice_2", "nice 2" and "NICE2" are one name
const RESERVED = ["akasymov", "kasymov", "касымов", "admin", "админ", "moder", "модер", "server", "сервер", "mojang"].map(fold);

// Names the owner has changed. gone: the old name as it is compared; nobody may take it again.
export const RENAMES = [
  "CREATE TABLE IF NOT EXISTS renames (id INTEGER PRIMARY KEY AUTOINCREMENT, player TEXT NOT NULL, name TEXT NOT NULL, was TEXT NOT NULL, gone TEXT NOT NULL, at INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS renames_player ON renames (player, at)",
  "CREATE INDEX IF NOT EXISTS renames_gone ON renames (gone)"
];
/** true if the owner has taken this name away from somebody. */
export async function removed(env, name) {
  await tables(env, RENAMES);
  return Boolean(await env.DB.prepare("SELECT 1 FROM renames WHERE gone = ? LIMIT 1").bind(fold(name)).first());
}

/** null if the name has the shape of one and is not the server's, otherwise why not. What it says is for the AI (rate). */
export function wrong(name) {
  if (typeof name !== "string" || !NAME.test(name)) return "shape";
  const same = fold(name);
  if (same.length < 2) return "shape";
  return RESERVED.some((word) => same.includes(word)) ? "reserved" : null;
}

// ---------- What the AI makes of a name (worker/nick.js) ----------

// players.rated: "ok", "adult" or "refused"; NULL for a name from before that nobody has asked about yet. nicks: the answers
// by the name as it is compared, so that a name is asked about once. model: who answered; "words" when no model did (the
// name is asked about again when it is next shown, an hour later at the earliest), "list" when the list left no doubt.
export const NICKS = [
  "CREATE TABLE IF NOT EXISTS nicks (same TEXT PRIMARY KEY, class TEXT NOT NULL, model TEXT NOT NULL, at INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS nicks_at ON nicks (at)"
];
// The column came after the first migrations: the Worker adds it itself, once per database and isolate, as tables() makes
// tables. "duplicate column" means it is there already.
const rated = new WeakMap(); // database -> promise
export function rating(env) {
  if (!rated.has(env.DB)) {
    rated.set(env.DB, Promise.all([
      tables(env, NICKS),
      env.DB.prepare("ALTER TABLE players ADD COLUMN rated TEXT").run().catch((failure) => { if (!/duplicate column/i.test(failure.message)) throw failure; })
    ]).catch((failure) => { rated.delete(env.DB); throw failure; }));
  }
  return rated.get(env.DB);
}

// A day's questions about names. The cloud's free share is the talk's as well (worker/talk.js), so names get little of it:
// a name costs about a third of a talk's reply (430 tokens in, 8 out).
const ASK = { qwen: 10, cloud: 40, all: 600 };
const AGAIN = HOUR; // a name the list has decided waits this long before a model is asked again
// ms the own model has for a name nobody waits for: what runs after an answer (ctx.waitUntil) is cut at 30 s, and the
// questions to the database before and after it need their time too
const BACKGROUND = 20000;
const asking = new Set(); // names being asked about in this isolate: the tables do not ask twice at once

/**
 * The class of a name: the answer kept, or a model's. address: the visitor who wants the name, for the limit of questions a
 * minute (NICK_LIMIT); without one, as for the names in the tables, only the day's share counts. player: the id of the one
 * who has it, and was: their rated, to spare a write. again: ask a model even if the list has decided within the hour.
 * background: nobody waits for the answer, so only the own model is asked, for at most wait ms (the message to the owner
 * waits for it, worker/visits.js, and gives it less).
 * -> "ok", "adult" or "refused"; null if it may not be asked now and nothing is known.
 */
export async function rate(env, ctx, name, { address = null, player = null, was, again = false, background = false, wait = BACKGROUND } = {}) {
  await rating(env);
  const same = fold(name), now = Date.now();
  // By the id as well: a row written before the comparison changed may keep another "same".
  const mark = (rated) => env.DB.prepare("UPDATE players SET rated = ?1 WHERE same = ?2 OR id = ?3").bind(rated, same, player);
  const keep = async (rated, model) => {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO nicks (same, class, model, at) VALUES (?, ?, ?, ?) ON CONFLICT (same) DO UPDATE SET class = excluded.class, model = excluded.model, at = excluded.at").bind(same, rated, model, now),
      mark(rated)
    ]);
    return rated;
  };
  const kept = await env.DB.prepare("SELECT class, model, at FROM nicks WHERE same = ?").bind(same).first();
  if (kept && (kept.model !== "words" || (!again && now - kept.at < AGAIN))) {
    if (kept.class !== was) await mark(kept.class).run();
    return kept.class;
  }
  // No model makes a name better than the list says it is.
  const sure = listed(name, { sure: true });
  if (sure === "refused") return keep("refused", "list");
  if (asking.has(same) || (address && env.NICK_LIMIT && !(await env.NICK_LIMIT.limit({ key: address })).success)) return kept?.class ?? null;
  asking.add(same);
  try {
    const day = new Date(now).setUTCHours(0, 0, 0, 0); // the free share is counted by UTC days
    const used = await env.DB.prepare("SELECT COUNT(*) AS \"all\", SUM(model = 'qwen') AS qwen, SUM(model IN ('qwen', 'gemma')) AS cloud FROM nicks WHERE at >= ? AND model NOT IN ('words', 'list')").bind(day).first();
    const cloud = sure !== "adult" && !(used?.cloud >= ASK.cloud); // a name for adults is asked of the owner's computer alone
    // A name nobody waits for (background: the tables, the page's minute ping) is never worth the cloud: the own model has
    // its time, and without its answer the list's word stands until a model is asked again (AGAIN).
    const said = used?.all >= ASK.all ? { rated: listed(name), by: "words" }
      : background ? await classify({ AI: env.AI, OWN: ctx ? own(env, ctx, "later", wait) : null }, name, { qwen: false, gemma: false, own: wait, limit: wait })
        : await classify({ AI: env.AI, OWN: ctx ? own(env, ctx, "nick") : null }, name, { qwen: cloud && !(used?.qwen >= ASK.qwen), gemma: cloud });
    return await keep(said.rated, said.by);
  } finally { asking.delete(same); }
}

/** Asks about names from before in the background, a few at a time: rows with id, name, rated, model and asked (nicks.at). */
function later(env, ctx, rows) {
  const now = Date.now(), stale = rows.filter((row) => row.rated == null || (row.model === "words" && now - row.asked >= AGAIN));
  for (const row of [...new Map(stale.map((row) => [row.name, row])).values()].slice(0, 3)) {
    ctx?.waitUntil(rate(env, ctx, row.name, { player: row.id, was: row.rated, background: true }).catch((failure) => console.warn("nick:", failure.message)));
  }
}

/**
 * What others see of a player's name: [name], or [mask, { tag, adult? }] for one the AI has marked: for adults ("Player 18+ #tag",
 * unless adult: the browser has said it is 18 or older) or refused ("Player #tag", always). A name nobody has asked about yet
 * goes by the list. row: { id, name, rated }.
 */
export function shown({ id, name, rated }, adult = false) {
  const as = rated ?? listed(name);
  if (as === "ok" || (as === "adult" && adult)) return [name];
  const tag = String(id).slice(0, 4);
  return as === "adult" ? [`Player 18+ #${tag}`, { tag, adult: true }] : [`Player #${tag}`, { tag }];
}

// ---------- Who it is ----------

const KEY = /^[a-f0-9]{32}$/;
const hash = async (key) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const newKey = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
const keyOf = (request, body) => [body?.key, /(?:^|;\s*)player=([a-f0-9]{32})/.exec(request.headers.get("Cookie") ?? "")?.[1]].find((key) => KEY.test(key ?? ""));

/** The player a request comes from: { id, key, name, rated } or null. */
export async function player(request, env, body) {
  const key = keyOf(request, body);
  if (!key || !env.DB) return null;
  await rating(env);
  const id = await hash(key), row = await env.DB.prepare("SELECT name, rated FROM players WHERE id = ?").bind(id).first();
  return row ? { id, key, name: row.name, rated: row.rated } : null;
}

const cookie = (key, age = YEAR) => `player=${key}; Path=/api; Max-Age=${age}; Secure; HttpOnly; SameSite=Lax`;
const reply = (data, { status = 200, headers } = {}) => Response.json(data, { status, headers: { "Cache-Control": "no-store", ...headers } });
async function read(request) {
  try { const text = await request.text(); if (text.length < 1000) return JSON.parse(text) ?? {}; } catch { /* not ours */ }
  return null;
}
const slow = async (request, env) => env.PLAYER_LIMIT && !(await env.PLAYER_LIMIT.limit({ key: request.headers.get("CF-Connecting-IP") ?? "nobody" })).success;

export async function name(request, env, ctx) {
  if (await slow(request, env)) return reply({ error: "slow" }, { status: 429 });
  const body = await read(request);
  if (!body || !env.DB) return reply({ error: "bad" }, { status: 400 });
  const me = await player(request, env, body), now = Date.now();
  if (body.forget) {
    if (me) {
      await tables(env, RENAMES);
      await env.DB.batch([
        env.DB.prepare("DELETE FROM scores WHERE player = ?").bind(me.id), env.DB.prepare("DELETE FROM players WHERE id = ?").bind(me.id),
        env.DB.prepare("DELETE FROM renames WHERE player = ?").bind(me.id)
      ]);
      // Suggestions for the watchlist (worker/watch.js), builds (worker/builds.js) and pictures (worker/pictures.js) stay, without the name.
      await env.DB.prepare("UPDATE watch_suggestions SET nick = NULL, visitor = NULL WHERE visitor = ?").bind(me.id).run().catch(absent);
      await env.DB.prepare("UPDATE builds SET nick = NULL, player = NULL WHERE player = ?").bind(me.id).run().catch(absent);
      await env.DB.prepare("UPDATE pictures SET nick = NULL, player = NULL WHERE player = ?").bind(me.id).run().catch(absent);
    }
    return reply({}, { headers: { "Set-Cookie": cookie("", 0) } });
  }
  if (body.name === undefined) {
    if (!me) return reply({});
    // The page asks about once a minute (src/who.js): "seen" is written at most once an hour. A name from before the AI
    // is asked about now; the page learns the answer the next time.
    const [renamed] = await Promise.all([
      tables(env, RENAMES).then(() => env.DB.prepare("SELECT name, at FROM renames WHERE player = ? ORDER BY at DESC LIMIT 1").bind(me.id).first()).catch((failure) => { console.warn("player:", failure.message); return null; }),
      env.DB.prepare("UPDATE players SET seen = ? WHERE id = ? AND seen < ?").bind(now, me.id, now - HOUR).run()
    ]);
    // A name the owner gave (worker/rename.js) stays as he left it; any other is asked about again in time, in the
    // background: nobody waits for it, so only the own model is asked.
    if (renamed?.name !== me.name) ctx?.waitUntil(rate(env, ctx, me.name, { player: me.id, was: me.rated, background: true }).catch((failure) => console.warn("nick:", failure.message)));
    return reply({ name: me.name, key: me.key, tag: me.id.slice(0, 4), ...(renamed?.at && { renamed: renamed.at }), ...(me.rated === "refused" && { refused: true }) }, { headers: { "Set-Cookie": cookie(me.key) } });
  }
  const same = typeof body.name === "string" ? fold(body.name) : "";
  // A name the owner has taken away (worker/rename.js) stays away; one's own name in other letters is still one's own.
  const error = wrong(body.name) ?? (same !== fold(me?.name ?? "") && await removed(env, body.name) ? "reserved" : null);
  if (error) return reply({ error }, { status: 422 });
  const key = me?.key ?? newKey(), id = me?.id ?? await hash(key);
  // Somebody else's name is not worth a question to the AI.
  if (await env.DB.prepare("SELECT 1 FROM players WHERE same = ? AND id <> ?").bind(same, id).first()) return reply({ error: "taken" }, { status: 409 });
  const rated = await rate(env, ctx, body.name, { address: request.headers.get("CF-Connecting-IP") ?? "nobody", was: me?.rated });
  if (!rated) return reply({ error: "slow" }, { status: 429 });
  // "rude" is what the pages have always been told for a name that is not allowed.
  if (rated === "refused") return reply({ error: "rude" }, { status: 422 });
  try {
    await env.DB.prepare("INSERT INTO players (id, name, same, created, seen, rated) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET name = excluded.name, same = excluded.same, seen = excluded.seen, rated = excluded.rated")
      .bind(id, body.name, same, now, now, rated).run();
  } catch (failure) {
    if (/UNIQUE/i.test(failure.message)) return reply({ error: "taken" }, { status: 409 });
    throw failure;
  }
  return reply({ name: body.name, key, tag: id.slice(0, 4) }, { headers: { "Set-Cookie": cookie(key) } });
}

// ---------- Results ----------

const order = (game) => (GAMES[game].more ? "DESC" : "ASC");
const table = (env, game) => env.DB.prepare(`SELECT p.id, p.name, p.rated, n.model, n.at AS asked, s.result FROM scores s JOIN players p ON p.id = s.player LEFT JOIN nicks n ON n.same = p.same
  WHERE s.game = ? ORDER BY s.result ${order(game)}, s.at LIMIT ${TOP}`).bind(game);
const rows = ({ results }, adult) => results.map((row) => { const [name, mask] = shown(row, adult); return mask ? [name, row.result, mask] : [name, row.result]; });

export async function score(request, env, ctx) {
  if (await slow(request, env)) return reply({ error: "slow" }, { status: 429 });
  const body = await read(request), rule = body && Object.hasOwn(GAMES, body.game) ? GAMES[body.game] : null, now = Date.now();
  if (!rule || !env.DB) return reply({ error: "bad" }, { status: 400 });
  if (body.start) {
    const run = crypto.randomUUID();
    await env.DB.prepare("INSERT INTO runs (id, game, since) VALUES (?, ?, ?)").bind(run, body.game, now).run();
    return reply({ run });
  }
  const { game, result } = body, me = await player(request, env, body);
  if (!me) return reply({ error: "nobody" }, { status: 401 });
  const run = typeof body.run === "string" ? await env.DB.prepare("SELECT since FROM runs WHERE id = ? AND game = ?").bind(body.run, game).first() : null;
  // Nobody has played longer than the time that has passed since the start.
  const took = (rule.lasts ? rule.lasts * 1000 : result * 50) * 0.97 - 1500;
  if (!run || !Number.isInteger(result) || result < rule.least || result > rule.most || now - run.since < took) return reply({ error: "odd" }, { status: 422 });
  const better = rule.more ? ">" : "<", before = await env.DB.prepare("SELECT result FROM scores WHERE player = ? AND game = ?").bind(me.id, game).first();
  await rating(env);
  const [, , , top] = await env.DB.batch([
    env.DB.prepare("DELETE FROM runs WHERE id = ?").bind(body.run), // a run counts once
    env.DB.prepare(`INSERT INTO scores (player, game, result, at) VALUES (?, ?, ?, ?) ON CONFLICT (player, game) DO UPDATE SET result = excluded.result, at = excluded.at WHERE excluded.result ${better} scores.result`).bind(me.id, game, result, now),
    env.DB.prepare("UPDATE players SET seen = ? WHERE id = ?").bind(now, me.id),
    table(env, game)
  ]);
  const mine = await env.DB.prepare("SELECT result, at FROM scores WHERE player = ? AND game = ?").bind(me.id, game).first();
  const { n } = await env.DB.prepare(`SELECT COUNT(*) AS n FROM scores WHERE game = ?1 AND (result ${better} ?2 OR (result = ?2 AND at < ?3))`).bind(game, mine.result, mine.at).first();
  later(env, ctx, top.results);
  return reply({ place: n + 1, best: mine.result, record: !before || mine.result !== before.result, top: rows(top, body.adult === true) });
}

export async function scores(request, env, ctx) {
  if (!env.DB) return reply({});
  await rating(env);
  const games = Object.keys(GAMES), answers = await env.DB.batch(games.map((game) => table(env, game))), adult = new URL(request.url).searchParams.get("adult") === "1";
  later(env, ctx, answers.flatMap(({ results }) => results));
  return Response.json(Object.fromEntries(games.map((game, i) => [game, rows(answers[i], adult)])), { headers: { "Cache-Control": "public, max-age=15" } });
}

/** For a statement on a table the Worker makes only when it is first needed: no table, nothing to change. */
export const absent = (failure) => { if (!/no such table/i.test(failure.message)) throw failure; };

/** Once a day: games nobody has finished, names without a result that have not been here for 90 days, and what the AI said of names nobody has had for 90 days. */
export async function tidy(env) {
  const now = Date.now();
  await Promise.all([tables(env, RENAMES), rating(env)]);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM runs WHERE since < ?").bind(now - DAY),
    env.DB.prepare("DELETE FROM players WHERE seen < ? AND id NOT IN (SELECT player FROM scores)").bind(now - 90 * DAY),
    env.DB.prepare("DELETE FROM renames WHERE player NOT IN (SELECT id FROM players)"),
    env.DB.prepare("DELETE FROM nicks WHERE at < ? AND same NOT IN (SELECT same FROM players)").bind(now - 90 * DAY)
  ]);
}
