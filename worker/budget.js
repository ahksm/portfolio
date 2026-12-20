// The free share of Workers AI: 10,000 neurons a day for the whole account, counted by UTC days, and the same share pays for
// everything on this Worker: the talk when the owner's computer is off (worker/talk.js), the nicknames (worker/nick.js), the
// builder (worker/builds.js) and the pictures (worker/pictures.js). Once it is gone every call answers 4006 until 00:00 UTC.
// So every call of env.AI goes through metered(): it writes its estimate into a ledger in D1 (one row per UTC day and kind),
// the other uses stop at OTHERS so that a few pictures stay possible, the pictures at PICTURES, and a 4006 closes the day for
// all of them at once, without asking the AI again. The owner sees the day on /admin/home (worker/panel.js).
//   metered(env, ctx, kind)        -> env whose AI.run counts and refuses; kind: "talk", "nick", "builds", "pictures"
//   await closed(env, kind, cost?)  -> true when kind may not call Workers AI today (the day is spent, or its limit is reached)
//   await spentToday(env)           -> { total, kinds: { talk: n, ... }, out } for the panel
//   tomorrow()                      -> ms of the next 00:00 UTC, when the share comes back
import { tables as made } from "./admin.js";

export const FREE = 10000; // neurons a day
// The talk, nicknames and builds stop here, the pictures a little before the end: estimates are estimates.
export const LIMITS = { others: 7000, pictures: 9500 };
// Neurons by Cloudflare's price list (developers.cloudflare.com/workers-ai/platform/pricing, December 2026; $0.011 per 1,000
// neurons). Language models: per million tokens in and out. Painters: FLUX.2 [klein] per 512 x 512 tile it draws (a 768 px
// picture is taken as 4 tiles, every side rounded up), FLUX.1 [schnell] per tile (1024 px: 4) and per step.
export const PRICES = {
  "@cf/qwen/qwen3.8-27b": { input: 40909, output: 290909 },
  "@cf/google/gemma-4-26b-a4b-it": { input: 9091, output: 27273 },
  "@cf/black-forest-labs/flux-2-klein-4b": { tile: 26.05 },
  "@cf/black-forest-labs/flux-1-schnell": { tile: 4.8, step: 9.6 }
};
const UNKNOWN = 150; // a model not in the list: about a long answer of Qwen
const FRESH = 30000; // ms an isolate trusts its own sums before it reads the ledger again
const TABLES = [
  "CREATE TABLE IF NOT EXISTS ai_budget (day INTEGER NOT NULL, kind TEXT NOT NULL, neurons REAL NOT NULL DEFAULT 0, calls INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, kind))"
];
// kind "out": the AI has answered 4006 today. Not a use, a mark.
const OUT = "out";

export const dayOf = (ms = Date.now()) => new Date(ms).setUTCHours(0, 0, 0, 0);
export const tomorrow = (ms = Date.now()) => dayOf(ms) + 864e5;
/** Whether an error of Workers AI says the day's free share is used up (4006), or our own mark of it. */
export const usedUp = (error) => Boolean(error?.today) || /\b4006\b|daily free allocation|used up your daily/i.test(`${error?.message ?? error ?? ""}`);

const tokens = (text) => Math.ceil(`${text ?? ""}`.length / 3); // Cyrillic and JSON take more tokens than English: 3 characters each
const said = (result) => result?.choices?.[0]?.message?.content ?? result?.response ?? "";
/** The neurons of one call, from the answer's own count of tokens where it has one. */
export function estimate(model, input = {}, result = null) {
  const price = PRICES[model];
  if (!price) return UNKNOWN;
  if (price.tile) {
    const side = (n, or) => Math.ceil((Number(n) || or) / 512);
    const tiles = model.includes("klein") ? side(768, 768) ** 2 : side(input.width, 1024) * side(input.height, 1024);
    return tiles * price.tile + (price.step ? (input.steps ?? 4) * price.step : 0);
  }
  const words = typeof said(result) === "string" ? said(result) : JSON.stringify(said(result));
  const into = result?.usage?.prompt_tokens ?? tokens(JSON.stringify(input.messages ?? input.prompt ?? ""));
  const out = result?.usage?.completion_tokens ?? tokens(words);
  return (into * price.input + out * price.output) / 1e6;
}

// What this isolate knows of today: by database, read again after FRESH, plus what it has spent itself since.
const seen = new WeakMap(); // database -> { day, at, kinds, out }
const NOBODY = {}; // without a database nothing is counted: closed() then says no only after a 4006 in this isolate
async function today(env) {
  const key = env.DB ?? NOBODY, day = dayOf(), now = Date.now();
  let known = seen.get(key);
  if (known && known.day === day && (!env.DB || now - known.at < FRESH)) return known;
  const fresh = { day, at: now, kinds: {}, out: false };
  if (known?.day === day) Object.assign(fresh, { kinds: { ...known.kinds }, out: known.out }); // until the ledger says more
  seen.set(key, fresh);
  if (env.DB) {
    try {
      await made(env, TABLES);
      const { results } = await env.DB.prepare("SELECT kind, neurons, calls FROM ai_budget WHERE day = ?").bind(day).all();
      fresh.kinds = {};
      for (const row of results) { if (row.kind === OUT) fresh.out = row.calls > 0; else fresh.kinds[row.kind] = Number(row.neurons) || 0; }
      fresh.out ||= Boolean(known?.day === day && known.out);
    } catch (error) { console.warn("budget:", error.message); }
  }
  known = fresh;
  return known;
}
const sum = (kinds) => Object.values(kinds).reduce((a, b) => a + b, 0);

/** Today's spending, for the owner's panel. */
export async function spentToday(env) {
  const { kinds, out } = await today(env);
  return { total: sum(kinds), kinds: { ...kinds }, out };
}

/** True when kind may not call Workers AI now: the day is spent, or this call (cost) would pass its limit. */
export async function closed(env, kind, cost = 0) {
  const { kinds, out } = await today(env);
  return out || sum(kinds) + cost > (kind === "pictures" ? LIMITS.pictures : LIMITS.others);
}

// One UPSERT per call, after the answer: the visitor does not wait for the ledger.
// A database that fails costs the ledger a line, never the answer.
async function write(env, day, kind, neurons) {
  try {
    await made(env, TABLES);
    await env.DB.prepare("INSERT INTO ai_budget (day, kind, neurons, calls) VALUES (?, ?, ?, 1) ON CONFLICT (day, kind) DO UPDATE SET neurons = neurons + excluded.neurons, calls = calls + 1").bind(day, kind, neurons).run();
  } catch (error) { console.warn("budget:", error.message); }
}

/** env with an AI binding that counts every call as kind and refuses when the share says no. Without AI or a database to
 * count into, env as it is. */
export function metered(env, ctx, kind) {
  if (!env?.AI || !env.DB || !kind) return env;
  const real = env.AI;
  const later = (promise) => (ctx?.waitUntil ? ctx.waitUntil(promise) : promise);
  async function run(model, input, ...rest) {
    const known = await today(env);
    if (known.out) throw Object.assign(new Error("4006: today's free share of Workers AI is used up (kept)"), { today: true });
    if (sum(known.kinds) >= (kind === "pictures" ? LIMITS.pictures : LIMITS.others)) throw Object.assign(new Error(`budget: ${kind} has had its share of Workers AI today`), { budget: true, today: kind === "pictures" });
    let result;
    try { result = await real.run(model, input, ...rest); } catch (error) {
      if (usedUp(error) && !known.out) {
        known.out = true; // the rest of the isolate's requests today do not ask again; the ledger tells the other isolates
        if (env.DB) later(write(env, known.day, OUT, 0));
      }
      throw error;
    }
    const neurons = estimate(model, input, result);
    known.kinds[kind] = (known.kinds[kind] ?? 0) + neurons;
    if (env.DB) later(write(env, known.day, kind, neurons));
    return result;
  }
  const AI = new Proxy(real, { get: (target, name) => (name === "run" ? run : typeof target[name] === "function" ? target[name].bind(target) : target[name]) });
  return { ...env, AI };
}

/** For work/check-worker.mjs: the isolate forgets what it knew of a database, as a new isolate would. */
export const forgetSeen = (db) => seen.delete(db ?? NOBODY);

/** Once a day: the ledger keeps a month. */
export async function sweepBudget(env) {
  if (!env.DB) return;
  await made(env, TABLES);
  await env.DB.prepare("DELETE FROM ai_budget WHERE day < ?").bind(dayOf() - 31 * 864e5).run();
}
