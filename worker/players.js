// Names and the best results of the mini-games.
//   POST /api/player { name, key? }      takes a name or changes it -> { name, key }; {} says who this is -> { name, key, renamed? };
//                                        { forget: true } deletes all. renamed: when the owner last changed the name (worker/rename.js)
//   POST /api/score { game, start: true } the clock starts here     -> { run }
//   POST /api/score { run, game, result, key? }                     -> { place, record, best, top }
//   GET  /api/scores                                                -> { parkour: [[name, result], ...], ... }
// A player is a random key, kept in a cookie and in the browser's storage; the table knows only its hash. IP addresses
// are used to slow down whoever sends too much and are not kept.
import { tables } from "./admin.js";

const DAY = 24 * 3600 * 1000;
const HOUR = 3600 * 1000;
const YEAR = 400 * 24 * 3600; // seconds: the longest a cookie may live
export const TOP = 10;

// What a result can be. Times are ticks, 20 a second; more: the higher the better; lasts: seconds a round takes at least.
export const GAMES = {
  parkour: { least: 400, most: 72000 },
  dropper: { least: 240, most: 72000 },
  tntrun: { least: 1, most: 12000, more: true },
  range: { least: 1, most: 1500, more: true, lasts: 30 }
};

// ---------- Names ----------

const NAME = /^[A-Za-zА-Яа-яЁёЎўҚқҒғҲҳ0-9_]{2,16}$/;
const ALIKE = { а: "a", в: "b", е: "e", ё: "e", з: "3", і: "i", к: "k", қ: "k", м: "m", н: "h", о: "o", р: "p", с: "c", т: "t", у: "y", ў: "y", х: "x", ҳ: "x", ғ: "г", 0: "o", 1: "l", i: "l" };
/** The name as it is compared, so that "Akasymov" and "аkаsymоv" are one. */
export const fold = (name) => [...name.normalize("NFKC").toLowerCase()].map((c) => ALIKE[c] ?? c).join("").replace(/_/g, "");
const RESERVED = ["akasymov", "kasymov", "касымов", "admin", "админ", "moder", "модер", "server", "сервер", "mojang"].map(fold);
const RUDE = ["хуй", "хуе", "хуё", "хуи", "хую", "пизд", "ебать", "ебан", "еблан", "ебло", "уеб", "выеб", "заеб", "бляд", "блят", "мудак", "мудил", "пидор", "пидар", "педик", "гандон", "шлюх", "чурк", "хохол", "гитлер", "fuck", "shit", "cunt", "nigg", "faggot", "bitch", "whore", "hitler", "nazi", "porn", "qotoq", "котак", "jalap", "жалап", "onangni", "онангни", "sikay", "сикай"].map(fold);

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

/** null if the name may be taken, otherwise why not. */
export function wrong(name) {
  if (typeof name !== "string" || !NAME.test(name)) return "shape";
  const same = fold(name);
  if (same.length < 2) return "shape";
  if (RESERVED.some((word) => same.includes(word))) return "reserved";
  return RUDE.some((word) => same.includes(word)) ? "rude" : null;
}

// ---------- Who it is ----------

const KEY = /^[a-f0-9]{32}$/;
const hash = async (key) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const newKey = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
const keyOf = (request, body) => [body?.key, /(?:^|;\s*)player=([a-f0-9]{32})/.exec(request.headers.get("Cookie") ?? "")?.[1]].find((key) => KEY.test(key ?? ""));

/** The player a request comes from: { id, key, name } or null. */
export async function player(request, env, body) {
  const key = keyOf(request, body);
  if (!key || !env.DB) return null;
  const id = await hash(key), row = await env.DB.prepare("SELECT name FROM players WHERE id = ?").bind(id).first();
  return row ? { id, key, name: row.name } : null;
}

const cookie = (key, age = YEAR) => `player=${key}; Path=/api; Max-Age=${age}; Secure; HttpOnly; SameSite=Lax`;
const reply = (data, { status = 200, headers } = {}) => Response.json(data, { status, headers: { "Cache-Control": "no-store", ...headers } });
async function read(request) {
  try { const text = await request.text(); if (text.length < 1000) return JSON.parse(text) ?? {}; } catch { /* not ours */ }
  return null;
}
const slow = async (request, env) => env.PLAYER_LIMIT && !(await env.PLAYER_LIMIT.limit({ key: request.headers.get("CF-Connecting-IP") ?? "nobody" })).success;

export async function name(request, env) {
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
      // Suggestions for the watchlist (worker/watch.js) and builds (worker/builds.js) stay, without the name.
      await env.DB.prepare("UPDATE watch_suggestions SET nick = NULL, visitor = NULL WHERE visitor = ?").bind(me.id).run().catch(absent);
      await env.DB.prepare("UPDATE builds SET nick = NULL, player = NULL WHERE player = ?").bind(me.id).run().catch(absent);
    }
    return reply({}, { headers: { "Set-Cookie": cookie("", 0) } });
  }
  if (body.name === undefined) {
    if (!me) return reply({});
    // The page asks about once a minute (src/who.js): "seen" is written at most once an hour.
    const [renamed] = await Promise.all([
      tables(env, RENAMES).then(() => env.DB.prepare("SELECT MAX(at) AS at FROM renames WHERE player = ?").bind(me.id).first()).catch((failure) => { console.warn("player:", failure.message); return null; }),
      env.DB.prepare("UPDATE players SET seen = ? WHERE id = ? AND seen < ?").bind(now, me.id, now - HOUR).run()
    ]);
    return reply({ name: me.name, key: me.key, ...(renamed?.at && { renamed: renamed.at }) }, { headers: { "Set-Cookie": cookie(me.key) } });
  }
  const same = typeof body.name === "string" ? fold(body.name) : "";
  // A name the owner has taken away (worker/rename.js) stays away; one's own name in other letters is still one's own.
  const error = wrong(body.name) ?? (same !== fold(me?.name ?? "") && await removed(env, body.name) ? "reserved" : null);
  if (error) return reply({ error }, { status: 422 });
  const key = me?.key ?? newKey(), id = me?.id ?? await hash(key);
  try {
    await env.DB.prepare("INSERT INTO players (id, name, same, created, seen) VALUES (?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET name = excluded.name, same = excluded.same, seen = excluded.seen")
      .bind(id, body.name, same, now, now).run();
  } catch (failure) {
    if (/UNIQUE/i.test(failure.message)) return reply({ error: "taken" }, { status: 409 });
    throw failure;
  }
  return reply({ name: body.name, key }, { headers: { "Set-Cookie": cookie(key) } });
}

// ---------- Results ----------

const order = (game) => (GAMES[game].more ? "DESC" : "ASC");
const table = (env, game) => env.DB.prepare(`SELECT p.name, s.result FROM scores s JOIN players p ON p.id = s.player WHERE s.game = ? ORDER BY s.result ${order(game)}, s.at LIMIT ${TOP}`).bind(game);
const rows = ({ results }) => results.map((row) => [row.name, row.result]);

export async function score(request, env) {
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
  const [, , , top] = await env.DB.batch([
    env.DB.prepare("DELETE FROM runs WHERE id = ?").bind(body.run), // a run counts once
    env.DB.prepare(`INSERT INTO scores (player, game, result, at) VALUES (?, ?, ?, ?) ON CONFLICT (player, game) DO UPDATE SET result = excluded.result, at = excluded.at WHERE excluded.result ${better} scores.result`).bind(me.id, game, result, now),
    env.DB.prepare("UPDATE players SET seen = ? WHERE id = ?").bind(now, me.id),
    table(env, game)
  ]);
  const mine = await env.DB.prepare("SELECT result, at FROM scores WHERE player = ? AND game = ?").bind(me.id, game).first();
  const { n } = await env.DB.prepare(`SELECT COUNT(*) AS n FROM scores WHERE game = ?1 AND (result ${better} ?2 OR (result = ?2 AND at < ?3))`).bind(game, mine.result, mine.at).first();
  return reply({ place: n + 1, best: mine.result, record: !before || mine.result !== before.result, top: rows(top) });
}

export async function scores(env) {
  if (!env.DB) return reply({});
  const games = Object.keys(GAMES), answers = await env.DB.batch(games.map((game) => table(env, game)));
  return Response.json(Object.fromEntries(games.map((game, i) => [game, rows(answers[i])])), { headers: { "Cache-Control": "public, max-age=15" } });
}

/** For a statement on a table the Worker makes only when it is first needed: no table, nothing to change. */
export const absent = (failure) => { if (!/no such table/i.test(failure.message)) throw failure; };

/** Once a day: games nobody has finished, and names without a result that have not been here for 90 days. */
export async function tidy(env) {
  const now = Date.now();
  await tables(env, RENAMES);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM runs WHERE since < ?").bind(now - DAY),
    env.DB.prepare("DELETE FROM players WHERE seen < ? AND id NOT IN (SELECT player FROM scores)").bind(now - 90 * DAY),
    env.DB.prepare("DELETE FROM renames WHERE player NOT IN (SELECT id FROM players)")
  ]);
}
