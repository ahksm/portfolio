// POST /api/speak { text, lang } -> audio/mpeg: a line of the allay read by a voice of Workers AI, for src/speech.js.
// Workers AI has good voices for English only (Deepgram Aura 2); for Russian it has none, so Russian is 404 "no voice"
// and the page uses a natural voice of the browser or stays silent. Every line is voiced once: the audio is kept in D1
// (table voices) and in the data centre's cache, by a hash of the voice and the words, so the guide's fixed lines cost
// nothing after the first time. New lines are limited per address (SPEAK_LIMIT) and per day (DAILY), because the free
// share of Workers AI is the talk's as well.
import { languageOf, speakable } from "../src/speakable.js";

// Aura 2 costs about 2.7 neurons a character ($0.030 per 1,000 characters, December 2026). Luna: young, friendly, natural.
export const VOICES = { en: { model: "@cf/deepgram/aura-2-en", speaker: "luna" } };
// Characters of new lines a day, about 2,200 neurons of the free 10,000; the guide's ~2,600 characters of fixed English
// lines are voiced over the first days and stay.
export const DAILY = 800;
const LONGEST = 2000, PATIENCE = 9000; // characters a request may bring; ms the model may take
const KEPT = 90 * 24 * 3600 * 1000; // a line nobody has heard for that long goes
const DAY = 24 * 3600 * 1000;

const TABLES = [
  "CREATE TABLE IF NOT EXISTS voices (key TEXT PRIMARY KEY, lang TEXT NOT NULL, text TEXT NOT NULL, audio BLOB NOT NULL, made INTEGER NOT NULL, used INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS voices_made ON voices (made)"
];
const ready = new WeakMap(); // database -> its table is there: once in the life of an isolate
function tables(db) {
  if (!ready.has(db)) ready.set(db, db.batch(TABLES.map((sql) => db.prepare(sql))).catch((error) => { ready.delete(db); throw error; }));
  return ready.get(db);
}

const sorry = (error, status) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
const sound = (bytes) => new Response(bytes, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
/** The key of a line: the same words in the same voice are the same audio. */
export const keyOf = async (voice, text) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${voice.model}|${voice.speaker}|${text}`)));

// The binding gives a stream; other shapes are accepted too, in case it changes.
async function bytesOf(result) {
  if (result instanceof Response) return new Uint8Array(await result.arrayBuffer());
  if (result instanceof ReadableStream) return new Uint8Array(await new Response(result).arrayBuffer());
  if (result instanceof ArrayBuffer) return new Uint8Array(result);
  if (ArrayBuffer.isView(result)) return new Uint8Array(result.buffer, result.byteOffset, result.byteLength);
  if (typeof result?.audio === "string") return Uint8Array.from(atob(result.audio), (c) => c.charCodeAt(0));
  return null;
}
// MP3: a tag or a frame header first. Anything else (an error as JSON, nothing) is not kept.
const isMp3 = (bytes) => bytes?.length > 400 && ((bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0));

export async function speak(request, env, ctx) {
  let body = null;
  try { const text = await request.text(); if (text.length < LONGEST * 4) body = JSON.parse(text); } catch { /* answered below */ }
  if (typeof body?.text !== "string" || body.text.length > LONGEST) return sorry("not a line", 400);
  const lang = body.lang === "ru" ? "ru" : "en", voice = VOICES[lang];
  if (!voice) return sorry("no voice", 404);
  const text = speakable(body.text, lang);
  if (!text || languageOf(body.text) !== lang) return sorry("nothing to say", 400);
  const key = await keyOf(voice, text), now = Date.now();
  const cached = new URL(`/api/speak/${key}`, request.url).href; // the key in the data centre's cache
  const keep = (bytes) => caches.default.put(cached, new Response(bytes, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "public, max-age=2592000" } }));

  const near = await caches.default.match(cached).catch(() => null);
  if (near) return sound(near.body);
  if (env.DB) {
    await tables(env.DB);
    const kept = await env.DB.prepare("SELECT audio, used FROM voices WHERE key = ?").bind(key).first();
    if (kept) {
      const bytes = new Uint8Array(kept.audio); // D1 gives a BLOB as an array of numbers
      ctx.waitUntil(Promise.all([keep(bytes), kept.used < now - DAY && env.DB.prepare("UPDATE voices SET used = ? WHERE key = ?").bind(now, key).run()]).catch((error) => console.warn("speak:", error.message)));
      return sound(bytes);
    }
  }

  // A new line: limits first.
  if (!env.AI) return sorry("no voice", 404);
  if (env.SPEAK_LIMIT && !(await env.SPEAK_LIMIT.limit({ key: request.headers.get("CF-Connecting-IP") ?? "nobody" })).success) return sorry("slow down", 429);
  if (env.DB) {
    const day = new Date(now).setUTCHours(0, 0, 0, 0); // the free share is counted by UTC days
    const { said } = await env.DB.prepare("SELECT COALESCE(SUM(LENGTH(text)), 0) AS said FROM voices WHERE made >= ?").bind(day).first();
    if (said + text.length > DAILY) return sorry("enough for today", 429);
  }
  let bytes;
  try {
    const run = env.AI.run(voice.model, { text, speaker: voice.speaker, encoding: "mp3" }).then(bytesOf);
    bytes = await Promise.race([run, new Promise((_, fail) => { setTimeout(() => fail(new Error("too slow")), PATIENCE); })]);
    if (!isMp3(bytes)) throw new Error(`not audio: ${bytes?.length ?? 0} bytes`);
  } catch (error) {
    console.warn("speak:", error.errors?.map((e) => e.message).join("; ") ?? error.message);
    return sorry("the voice is away", 503);
  }
  ctx.waitUntil(Promise.all([
    keep(bytes),
    env.DB?.prepare("INSERT OR IGNORE INTO voices (key, lang, text, audio, made, used) VALUES (?, ?, ?, ?, ?, ?)").bind(key, lang, text, bytes, now, now).run()
  ]).catch((error) => console.warn("speak:", error.message)));
  return sound(bytes);
}

/** Lines nobody has heard for three months go. */
export async function forgetVoices(env) {
  if (!env.DB) return;
  await tables(env.DB);
  await env.DB.prepare("DELETE FROM voices WHERE used < ?").bind(Date.now() - KEPT).run();
}
