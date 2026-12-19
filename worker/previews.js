// Half a minute of each track of the music room, from catalogues that give it to anybody: Apple's iTunes Search API first,
// Deezer's second. Yandex gives whole tracks only to its subscribers, and nothing here is copied or kept but the address of
// a preview: the browser fetches the sound from Apple or Deezer itself (src/radio.js).
//
// A track is looked for once and the answer is kept (D1, and assets/previews.json from the build, which runs on a computer
// the catalogues answer when they turn Cloudflare away). A track is played only when the name, the artist, the version and
// the length agree: no preview is better than a wrong song. Deezer signs its preview addresses for 15 minutes, so for a
// Deezer track only its number is kept and the address is asked for when the track is about to play.
import { stored as storedPlaylist } from "./playlist.js";

export const ITUNES = "https://itunes.apple.com/search";
export const DEEZER = "https://api.deezer.com/";
export const AGAIN = 14 * 24 * 3600 * 1000; // a track with no sure match is looked for again after two weeks
const BATCH = 4; // tracks looked for at a time by the Worker: up to three questions each
const QUIET = 2 * 60 * 1000; // at least this long between two batches of the Worker
const SIGNED = 10 * 60; // seconds a signed Deezer address is used for (it lasts 15 minutes)
const LIST = 5 * 60 * 1000; // how long the list of previews is kept in the data centre's cache

// ---- Telling whether two names are one track ----
const CYRILLIC = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya", і: "i", ї: "yi", є: "ye", ґ: "g", ў: "u", қ: "q", ғ: "g", ҳ: "h" };
// Lower case, Latin letters, no accents or punctuation: "Марк Аврельев" and "Mark Avrelev" come out the same.
export const fold = (text) => String(text ?? "").toLowerCase().replace(/[\u0400-\u04ff]/g, (c) => CYRILLIC[c] ?? "")
  .normalize("NFKD").replace(/\p{M}/gu, "").replace(/&/g, " and ").replace(/['’`´]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

// Words in brackets or after a dash that make another recording of a song. "Radio edit", "remastered", "from the film…" do not.
const MARKS = [[/\bsped up\b|\bspeed up\b|\bsped\b/, "sped"], [/\bslow(ed)?\b/, "slowed"], [/\breverb\b/, "reverb"], [/\bnightcore\b/, "nightcore"],
  [/\bre ?mix\b|\brmx\b|\bmix\b|\bbootleg\b|\bflip\b|\bmashup\b/, "remix"], [/\blive\b|\bunplugged\b/, "live"], [/\binstrumental\b|\bkaraoke\b/, "instrumental"],
  [/\bacoustic\b/, "acoustic"], [/\bcover\b/, "cover"], [/\bpiano\b/, "piano"], [/\borchestral\b/, "orchestral"], [/\bdark\b/, "dark"],
  [/\b(japan(ese)?|korean|chinese|english|spanish|french|german|italian|russian) (version|ver)\b/, "language"], [/\bhardstyle\b/, "hardstyle"], [/\bsoul\b/, "soul"], [/\blo ?fi\b/, "lofi"], [/\bdemo\b/, "demo"], [/\bextended\b/, "extended"], [/\bphonk\b/, "phonk"], [/\b8d\b/, "8d"]];
const PLAIN = /\b(radio|single|album|original|clean|explicit|main|mono|stereo) (edit|version|mix)\b|\bremaster(ed)?\b|\b(from|feat|ft|featuring|with|prod|iz filma)\b.*$/g;
// "Name (Sped Up) [feat. X] - Live" -> { names: ["name", …], marks: Set { "sped", "live" }, extra: 3 }
export function title(text) {
  const extra = [];
  let main = String(text ?? "").replace(/[([{«]([^)\]}»]*)[)\]}»]/g, (_, inner) => { extra.push(inner); return " "; });
  main = main.replace(/\s(feat\.?|ft\.?|featuring)\s.*$/i, " ");
  const [head, ...tail] = main.split(/\s[-–—]\s/);
  const marks = new Set();
  for (const part of [...extra, ...tail]) {
    const words = fold(part).replace(PLAIN, " ");
    for (const [pattern, mark] of MARKS) if (pattern.test(words)) marks.add(mark);
  }
  // "A.Vivaldi - Presto" is a name with a dash in it, "Humanity - Album Version" a name and its version: both are tried.
  const names = [...new Set([fold(main), fold(head)].filter(Boolean))];
  return { names, marks, extra: extra.length + tail.length };
}
const sameMarks = (a, b) => a.size === b.size && [...a].every((mark) => b.has(mark));
// The same name, or one inside the other as whole words ("Presto" in "A Vivaldi Presto"); 1 if the same, 0.5, or 0.
// Small words do not count: "Can't Take My Eyes Off Of You" is "Can't Take My Eyes Off You".
const bare = (name) => name.replace(/\b(the|a|an|of|and)\b/g, " ").replace(/\s+/g, " ").trim();
function nameScore(a, b) {
  let best = 0;
  for (const x of a) for (const y of b) {
    if (x === y || bare(x) === bare(y)) return 1;
    const [short, long] = x.length < y.length ? [x, y] : [y, x];
    if (short.length >= 5 && ` ${long} `.includes(` ${short} `)) best = 0.5;
  }
  return best;
}
const people = (text) => String(text ?? "").split(/\s*(?:,|&|\band\b|\bx\b|\bfeat\.?|\bft\.?|\bwith\b|\bvs\.?)\s*/i).map(fold).filter(Boolean);
// Somebody of the one list is in the other: "Giant Rooks, Solann" and "Giant Rooks & Solann".
export function sameArtist(ours, theirs) {
  const a = people(ours), b = people(theirs);
  return a.some((x) => b.some((y) => x === y || x.replace(/ /g, "") === y.replace(/ /g, "") || (Math.min(x.length, y.length) >= 6 && (` ${x} `.includes(` ${y} `) || ` ${y} `.includes(` ${x} `)))));
}
// Who sings along, as a name writes it: "Song (feat. A & B)" or "Song ft. A" -> "A & B"; "" when nobody.
const GUESTS = /(?:[([{]\s*(?:feat\.?|ft\.?|featuring|with)|\s(?:feat\.?|ft\.?|featuring))\s+([^)\]}»]+)/i;
export const guests = (name) => GUESTS.exec(String(name ?? ""))?.[1] ?? "";
// Their name has guests none of whom our track has: another take of the song ("Ma Meilleure Ennemie" with Coldplay or with
// Elyanna). A track of one artist is let through: catalogues name the guests of the same recording differently.
const otherGuests = (track, theirName) => {
  const theirs = guests(theirName), ours = [track.artists, guests(track.title)].filter(Boolean).join(", ");
  return Boolean(theirs) && people(ours).length > 1 && !sameArtist(ours, theirs);
};
// How far the lengths may differ: a radio edit against the album take, not a slowed version against the original.
const near = (ms) => Math.max(12000, ms * 0.1);

/** The best of the candidates [{ name, by, ms, ... }] for a track { title, artists, ms }, or null. */
export function best(track, candidates) {
  const ours = title(track.title);
  let found = null, score = Infinity;
  for (const one of candidates) {
    const theirs = title(one.name), named = nameScore(ours.names, theirs.names);
    if (!named || !sameMarks(ours.marks, theirs.marks) || !sameArtist(track.artists, one.by) || otherGuests(track, one.name)) continue;
    const off = track.ms && one.ms ? Math.abs(track.ms - one.ms) : 0;
    if (track.ms && one.ms && off > near(track.ms)) continue;
    // Closest in length; a name that is only contained, or brackets ours does not have ("Japan Version"), count against it.
    const s = off + (named === 1 ? 0 : 15000) + 2000 * Math.max(0, theirs.extra - ours.extra);
    if (s < score) { found = one; score = s; }
  }
  return found;
}

// ---- Asking the catalogues ----
const ITUNES_AUDIO = /^https:\/\/[\w.-]+\.(itunes\.apple\.com|mzstatic\.com)\/[\w./%+-]+\.(m4a|mp3|aac|m4p)$/;
const DEEZER_AUDIO = /^https:\/\/[\w.-]+\.dzcdn\.net\/[\w./%+=~,*?&-]+$/;
const short = (text) => String(text ?? "").slice(0, 140);
// What to search for: the first artist and the name without brackets, as the catalogues write them.
const query = (track) => [track.artists.split(",")[0], String(track.title).replace(/[([{«][^)\]}»]*[)\]}»]/g, " ").replace(/\s(feat\.?|ft\.?)\s.*$/i, " ")].join(" ").replace(/\s+/g, " ").trim();

async function ask(fetcher, url) {
  const response = await fetcher(url, { headers: { Accept: "application/json", "User-Agent": "akasymov.com music room" }, signal: AbortSignal.timeout(8000) });
  if (!response.ok) { const error = new Error(`status ${response.status}`); error.status = response.status; throw error; }
  return response.json();
}
export async function fromItunes(fetcher, track) {
  const url = `${ITUNES}?${new URLSearchParams({ term: query(track), media: "music", entity: "song", limit: "10" })}`;
  const { results = [] } = await ask(fetcher, url);
  return results.filter((r) => ITUNES_AUDIO.test(r?.previewUrl ?? "")).map((r) => ({ from: "itunes", url: r.previewUrl, name: short(r.trackName), by: short(r.artistName), ms: Number(r.trackTimeMillis) || 0 }));
}
export async function fromDeezer(fetcher, track, loose = false) {
  const plain = String(track.title).replace(/[([{«][^)\]}»]*[)\]}»]/g, " ").replace(/"/g, "").trim();
  const q = loose ? query(track) : `artist:"${track.artists.split(",")[0].replace(/"/g, "")}" track:"${plain}"`;
  const { data = [] } = await ask(fetcher, `${DEEZER}search?${new URLSearchParams({ q, limit: "10" })}`);
  return data.filter((r) => r?.readable !== false && DEEZER_AUDIO.test(r?.preview ?? "") && /^\d+$/.test(String(r.id)))
    .map((r) => ({ from: "deezer", ref: String(r.id), name: short(r.title), by: short(r.artist?.name), ms: (Number(r.duration) || 0) * 1000 }));
}

/**
 * Looks for one track: { from: "itunes", url, … } | { from: "deezer", ref, … } | { from: "" } when nothing is sure.
 * Throws when a catalogue did not answer, so that the track is tried again later rather than marked as missing.
 * away: sources that refused this time (a rate limit); they are skipped for the rest of the round.
 */
export async function match(fetcher, track, { away = new Set(), pace = async () => {} } = {}) {
  const at = Date.now(), failed = [];
  const tries = [["itunes", () => fromItunes(fetcher, track)], ["deezer", () => fromDeezer(fetcher, track)], ["deezer", () => fromDeezer(fetcher, track, true)]];
  for (const [source, run] of tries) {
    if (away.has(source)) { failed.push(`${source}: away`); continue; }
    try {
      await pace(source);
      const found = best(track, await run());
      if (found) return { ...found, at };
    } catch (error) {
      failed.push(`${source}: ${error.message}`);
      if (error.status === 403 || error.status === 429 || error.name === "TimeoutError") away.add(source);
    }
  }
  if (failed.length) throw new Error(failed.join(", "));
  return { from: "", at };
}

/** Whether a track still has to be looked for. */
export const due = (entry, now = Date.now()) => !entry || (!entry.from && now - (entry.at ?? 0) > AGAIN);

/**
 * Looks for the tracks of the list that have no answer yet, at most `most` of them. known: { id: entry }, changed in place.
 * Returns how many were looked for and the failures.
 */
export async function matchMany(fetcher, tracks, known, { most = Infinity, pace, log = () => {} } = {}) {
  const away = new Set(), problems = [];
  let looked = 0;
  for (const track of tracks) {
    if (looked >= most || away.size === 2) break;
    if (!/^\d{1,20}$/.test(String(track?.id)) || !due(known[track.id])) continue;
    looked += 1;
    try {
      known[track.id] = await match(fetcher, track, { away, pace });
      log(track, known[track.id]);
    } catch (error) { problems.push(`${track.id}: ${error.message}`); }
  }
  return { looked, problems };
}

// ---- In the Worker ----
const TABLE = "CREATE TABLE IF NOT EXISTS previews (id TEXT PRIMARY KEY, at INTEGER NOT NULL, data TEXT NOT NULL)";
async function rows(env) {
  if (!env.DB) return {};
  try {
    await env.DB.prepare(TABLE).run();
    const { results = [] } = await env.DB.prepare("SELECT id, data FROM previews").all();
    return Object.fromEntries(results.map(({ id, data }) => [id, JSON.parse(data)]));
  } catch { return {}; }
}
async function keep(env, id, entry) {
  if (!env.DB) return;
  await env.DB.prepare(TABLE).run();
  await env.DB.prepare("INSERT INTO previews (id, at, data) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET at = excluded.at, data = excluded.data")
    .bind(id, entry.at ?? Date.now(), JSON.stringify(entry)).run();
}
const asset = (env, path) => env.ASSETS?.fetch(new URL(path, "https://akasymov.com")).then((r) => (r.ok ? r.json() : null)).catch(() => null) ?? null;

// The answers of the build and of D1 together: a match wins over a miss, the newer match over the older one.
export function merge(...lists) {
  const all = {};
  for (const list of lists) for (const [id, entry] of Object.entries(list ?? {})) {
    if (!entry || typeof entry !== "object") continue;
    const had = all[id];
    if (!had || (entry.from && (!had.from || (entry.at ?? 0) > (had.at ?? 0))) || (!entry.from && !had.from && (entry.at ?? 0) > (had.at ?? 0))) all[id] = entry;
  }
  return all;
}
async function known(env) { return merge((await asset(env, "/assets/previews.json"))?.tracks, await rows(env)); }
async function tracks(env) {
  const list = await storedPlaylist(env) ?? await asset(env, "/assets/playlist.json");
  return Array.isArray(list?.tracks) ? list.tracks : [];
}

/** A few tracks that have no answer yet, looked for and kept in D1. Every 20 minutes, and after a visit to the room. */
export async function matchSome(env, fetcher = fetch, most = BATCH) {
  if (!env.DB) return 0;
  try {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS kept (name TEXT PRIMARY KEY, at INTEGER NOT NULL, data TEXT NOT NULL)").run();
    const last = await env.DB.prepare("SELECT at FROM kept WHERE name = 'previews'").first();
    if (last && Date.now() - last.at < QUIET) return 0;
    await env.DB.prepare("INSERT INTO kept (name, at, data) VALUES ('previews', ?, '') ON CONFLICT (name) DO UPDATE SET at = excluded.at").bind(Date.now()).run();
    const have = await known(env), before = { ...have };
    const { looked, problems } = await matchMany(fetcher, await tracks(env), have, { most });
    for (const [id, entry] of Object.entries(have)) if (entry !== before[id]) await keep(env, id, entry);
    if (problems.length) console.warn("previews:", problems.join("; ").slice(0, 300));
    return looked;
  } catch (error) { console.warn("previews:", error.message); return 0; }
}

// What a browser needs: the address of an iTunes preview, or that Deezer has one (asked for through /api/playlist/preview/<id>).
export const slimmed = (all) => Object.fromEntries(Object.entries(all).filter(([, e]) => e.from === "itunes" ? ITUNES_AUDIO.test(e.url ?? "") : e.from === "deezer" && /^\d+$/.test(e.ref ?? ""))
  .map(([id, e]) => [id, e.from === "itunes" ? { from: "itunes", url: e.url } : { from: "deezer" }]));

/** GET /api/playlist/previews -> { tracks: { id: { from, url? } }, looking: n } */
export async function previews(request, env, ctx) {
  const key = new URL("/api/playlist/previews", request.url).href;
  const cached = await caches.default.match(key);
  if (cached && Date.now() < Number(cached.headers.get("X-Renew-After"))) return cached;
  const all = await known(env), list = await tracks(env);
  const looking = list.filter((track) => due(all[track.id])).length;
  if (looking) ctx.waitUntil(matchSome(env));
  const answer = Response.json({ tracks: slimmed(all), looking }, {
    headers: { "Cache-Control": `public, max-age=${looking ? 60 : 300}`, "X-Content-Type-Options": "nosniff", "X-Renew-After": String(Date.now() + (looking ? 60000 : LIST)) }
  });
  ctx.waitUntil(caches.default.put(key, answer.clone()));
  return answer;
}

/** GET /api/playlist/preview/<id>: to the sound of that track. A Deezer address is signed for 15 minutes and asked for here. */
export async function preview(request, env, ctx, id) {
  const none = (status) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  if (!/^\d{1,20}$/.test(id)) return none(404);
  const key = new URL(`/api/playlist/preview/${id}`, request.url).href;
  const cached = await caches.default.match(key);
  const go = (url, age) => new Response(null, { status: 302, headers: { Location: url, "Cache-Control": `private, max-age=${age}` } });
  if (cached) { const { url } = await cached.json(); return go(url, 300); }
  const entry = (await known(env))[id];
  if (entry?.from === "itunes" && ITUNES_AUDIO.test(entry.url ?? "")) return go(entry.url, 86400);
  if (entry?.from !== "deezer" || !/^\d+$/.test(entry.ref ?? "")) return none(404);
  try {
    const { preview: url } = await ask(fetch, `${DEEZER}track/${entry.ref}`);
    if (!DEEZER_AUDIO.test(url ?? "")) throw new Error("no preview");
    ctx.waitUntil(caches.default.put(key, Response.json({ url }, { headers: { "Cache-Control": `public, max-age=${SIGNED}` } })));
    return go(url, 300);
  } catch (error) {
    console.warn("preview:", id, error.message);
    return none(502);
  }
}
