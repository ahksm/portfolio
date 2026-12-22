// The Yandex Music playlist of the music room (src/features/playlist.js). Yandex gives a public playlist to anybody who
// knows its address, without a login. Only what the room shows is passed on: nothing about the account it belongs to.
// No sound comes from here: the room plays the owner's own recordings (worker/music.js), which follow the order of this
// list and show its covers, and links to the playlist on Yandex Music for the rest.
import { portfolio } from "../src/portfolio.js";

// "https://music.yandex.com/playlists/lk.d107…" -> "lk.d107…"
export const UUID = /\/playlists\/([\w.-]+)/.exec(portfolio.links.music ?? "")?.[1] ?? "";
// Yandex often answers Cloudflare's shared addresses with 429 while it answers a home computer: the second address is
// tried too, and when neither answers the last good list is taken from D1 (the same in every data centre) or from the
// copy the build took (work/build-site.mjs, /assets/playlist.json).
export const APIS = ["https://api.music.yandex.net/playlist/", "https://api.music.yandex.ru/playlist/"];
export const FRESH = 5 * 60 * 1000; // additions and removals show up within minutes
export const RETRY = 10 * 60 * 1000; // after a failure: asking every minute does not make a 429 go
const KEEP = 30 * 24 * 3600; // seconds the last good list is kept for an outage

const cut = (value, max) => {
  const text = String(value ?? "").replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
};

// "avatars.yandex.net/get-music-content/…/%%" -> the address of the cover, 200 pixels a side; anything else -> "".
const COVER = /^avatars\.yandex\.net\/get-music-content\/[\w.-]+(\/[\w.-]+)*\/%%$/;
export const cover = (uri) => (COVER.test(uri ?? "") ? `https://${uri.replace("%%", "200x200")}` : "");

// Yandex's answer -> { uuid, title, count, ms, revision, modified, tracks: [{ id, album, title, artists, ms, cover }] }.
export function slim(result) {
  if (!result || typeof result !== "object" || !Array.isArray(result.tracks)) throw new Error("the playlist has changed its format");
  const tracks = result.tracks.map((item) => item?.track ?? item).filter((track) => track?.id && track.title).map((track) => ({
    id: cut(track.id, 20),
    album: cut(track.albums?.[0]?.id ?? "", 20),
    title: cut(track.version ? `${track.title} (${track.version})` : track.title, 140),
    artists: cut((track.artists ?? []).map(({ name }) => name).filter(Boolean).join(", "), 140),
    ms: Number.isFinite(track.durationMs) ? Math.round(track.durationMs) : 0,
    cover: cover(track.coverUri ?? track.albums?.[0]?.coverUri)
  }));
  if (result.trackCount > 0 && !tracks.length) throw new Error("the tracks have gone from the answer");
  return {
    uuid: cut(result.playlistUuid ?? UUID, 60),
    title: cut(result.title, 80),
    count: tracks.length,
    ms: tracks.reduce((sum, { ms }) => sum + ms, 0),
    revision: Number(result.revision) || 0,
    modified: Number.isNaN(Date.parse(result.modified)) ? null : new Date(result.modified).toISOString(),
    tracks
  };
}

export async function read(fetcher) {
  const failed = [];
  for (const api of APIS) {
    try {
      const response = await fetcher(`${api}${encodeURIComponent(UUID)}`, {
        headers: { Accept: "application/json", "User-Agent": "portfolio-site" },
        signal: AbortSignal.timeout(8000)
      });
      if (!response.ok) throw new Error(`status ${response.status}`);
      const { result } = await response.json();
      return { ...slim(result), fetched: new Date().toISOString() };
    } catch (error) { failed.push(`${new URL(api).hostname.split(".").at(-1)}: ${error.message}`); }
  }
  throw new Error(failed.join(", "));
}

// The last good list for every data centre: one row of D1.
const TABLE = "CREATE TABLE IF NOT EXISTS kept (name TEXT PRIMARY KEY, at INTEGER NOT NULL, data TEXT NOT NULL)";
export const KEPT = TABLE; // small things kept for every data centre (worker/music.js keeps the order of the recordings there)
export async function stored(env) {
  if (!env.DB) return null;
  try {
    await env.DB.prepare(TABLE).run();
    const row = await env.DB.prepare("SELECT data FROM kept WHERE name = 'playlist'").first();
    return row ? JSON.parse(row.data) : null;
  } catch { return null; }
}
export async function store(env, data) {
  if (!env.DB) return;
  try {
    await env.DB.prepare(TABLE).run();
    await env.DB.prepare("INSERT INTO kept (name, at, data) VALUES ('playlist', ?, ?) ON CONFLICT (name) DO UPDATE SET at = excluded.at, data = excluded.data")
      .bind(Date.now(), JSON.stringify(data)).run();
  } catch (error) { console.warn("playlist: not kept:", error.message); }
}
// The newest of the lists at hand, by the time each was fetched.
export const newest = (lists) => lists.filter((list) => Array.isArray(list?.tracks)).sort((a, b) => String(b.fetched ?? "").localeCompare(String(a.fetched ?? "")))[0] ?? null;
/** The tracks as last known, without asking Yandex: D1's list, or the build's copy when D1 has none yet. url: of this site. */
export async function known(env, url) {
  const kept = await stored(env);
  const snapshot = kept ? null : await env.ASSETS?.fetch(new URL("/assets/playlist.json", url)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  return newest([kept, snapshot])?.tracks ?? [];
}

// Every 20 minutes (cloudflare.config.ts): a fresh list when no visitor is in the room, for the order of the recordings too.
export async function refresh(env) {
  try { await store(env, await read(fetch)); } catch (error) { console.warn("playlist:", error.message); }
}

const answer = (data, { age = 60, headers } = {}) => Response.json(data, {
  headers: { "Cache-Control": `public, max-age=${age}`, "X-Content-Type-Options": "nosniff", ...headers }
});

// GET /api/playlist. As /api/github: the list is kept in the data centre's cache and renewed in the background when it is
// older than FRESH, so only the first visitor waits, and an outage at Yandex leaves the last good list in place.
export async function playlist(request, env, ctx) {
  const key = new URL("/api/playlist", request.url).href;
  const cached = await caches.default.match(key);
  const last = cached ? await cached.json().catch(() => null) : null;

  let why = "";
  const renew = async () => {
    let data = null;
    try { data = await read(fetch); await store(env, data); } catch (error) { why = String(error.message).slice(0, 120); console.warn("playlist:", why); }
    const snapshot = data ? null : await env.ASSETS?.fetch(new URL("/assets/playlist.json", request.url)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const good = data ?? newest([last, await stored(env), snapshot]);
    if (good) {
      const due = Date.now() + (data ? FRESH : RETRY);
      await caches.default.put(key, answer(good, { age: KEEP, headers: { "X-Renew-After": String(due) } }));
    }
    return good;
  };

  if (last) {
    if (Date.now() > Number(cached.headers.get("X-Renew-After"))) ctx.waitUntil(renew());
    return answer(last);
  }
  const renewal = renew();
  ctx.waitUntil(renewal); // finish even if the visitor has stopped waiting
  const data = await renewal;
  return data ? answer(data) : Response.json({ error: "Yandex Music is unavailable", why }, { status: 502, headers: { "Cache-Control": "no-store" } });
}
