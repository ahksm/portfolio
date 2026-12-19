// The Yandex Music playlist of the music room (src/features/playlist.js). Yandex gives a public playlist to anybody who
// knows its address, without a login. Only what the room shows is passed on: nothing about the account it belongs to.
// The audio is never touched here: the room plays it with Yandex's own player.
import { portfolio } from "../src/portfolio.js";

// "https://music.yandex.com/playlists/lk.d107…" -> "lk.d107…"
export const UUID = /\/playlists\/([\w.-]+)/.exec(portfolio.links.music ?? "")?.[1] ?? "";
const API = "https://api.music.yandex.net/playlist/";
export const FRESH = 5 * 60 * 1000; // additions and removals show up within minutes
const RETRY = 60 * 1000; // after a failure
const KEEP = 30 * 24 * 3600; // seconds the last good list is kept for an outage

const cut = (value, max) => {
  const text = String(value ?? "").replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
};

// Yandex's answer -> { uuid, title, count, ms, revision, modified, tracks: [{ id, album, title, artists, ms }] }.
export function slim(result) {
  if (!result || typeof result !== "object" || !Array.isArray(result.tracks)) throw new Error("the playlist has changed its format");
  const tracks = result.tracks.map((item) => item?.track ?? item).filter((track) => track?.id && track.title).map((track) => ({
    id: cut(track.id, 20),
    album: cut(track.albums?.[0]?.id ?? "", 20),
    title: cut(track.version ? `${track.title} (${track.version})` : track.title, 140),
    artists: cut((track.artists ?? []).map(({ name }) => name).filter(Boolean).join(", "), 140),
    ms: Number.isFinite(track.durationMs) ? Math.round(track.durationMs) : 0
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
  const response = await fetcher(`${API}${encodeURIComponent(UUID)}`, {
    headers: { Accept: "application/json", "User-Agent": "portfolio-site" },
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error(`status ${response.status}`);
  const { result } = await response.json();
  return { ...slim(result), fetched: new Date().toISOString() };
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
    try { data = await read(fetch); } catch (error) { why = String(error.message).slice(0, 80); console.warn("playlist:", why); }
    const good = data ?? last;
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
