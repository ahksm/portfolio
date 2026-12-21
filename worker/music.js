// The owner's own recordings, the music of the music room (src/radio.js). He uploads them on a signed page, /admin/music; the
// files lie in R2 (MUSIC, the bucket akasymov-music), what is known of them in D1 (recordings). He records covers of his
// Yandex Music playlist (worker/playlist.js): a recording may be linked to one of its tracks (recordings.track, one recording
// a track), and the room plays them in the playlist's order, unless he has set an order by hand.
//   GET /api/music                   -> [{ id, title, artist, ms, type, src, cover }], the visible ones in order; src and cover
//                                       carry the version of the file, so a replaced file is fetched again; cover: his own, or
//                                       the cover of the linked track on Yandex Music, or null
//   GET /api/music/<id>?v=<version>  -> the audio, with Range (206); hidden, deleted or unknown: 404
//   GET /api/music/<id>/cover?v=…    -> the picture, 400x400
// The page changes things only with POSTs to its own signed address (admin.js checks the signature before anything is read);
// the header X-Music says what:
//   upload  (body: the file; X-Meta: {title, artist, ms, track, move}) -> { id, list, hand, linked, taken }
//   replace (X-Id, X-Meta: {ms}) -> { list, hand }   cover (X-Id, body: the picture) -> { list, hand }   picture (X-Id) -> the picture, hidden ones too
//   edit {id, title, artist}, hide {id, hidden}, order {ids}, uncover {id}, delete {id}, link {id, track, move}, match {pairs},
//   sort {}  (JSON bodies)  -> { list, hand }
// Which track a file is, is found by the page (worker/match.js); here it is only checked. Files go into R2 as they come, not
// into memory; what a file is, is told by its first bytes, never by its name.
import { escape, tables } from "./admin.js";
import { matching } from "./match.js";
import { KEPT, known } from "./playlist.js";

export const LARGEST = 60 * 1024 * 1024; // the Worker takes bodies up to 100 MB on the free plan; a file must fit with room to spare
const PICTURE = 2 * 1024 * 1024, NOTE = 64 * 1024; // a cover (the page sends 400x400 JPEGs of about 50 KB), a JSON body
const LONGEST = 200; // characters of a title or a name
const YEAR = 365 * 24 * 3600;
export const RECORDINGS = [
  `CREATE TABLE IF NOT EXISTS recordings (
    id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, artist TEXT NOT NULL DEFAULT '', ms INTEGER NOT NULL DEFAULT 0,
    bytes INTEGER NOT NULL, type TEXT NOT NULL, file TEXT NOT NULL, cover TEXT, position INTEGER NOT NULL,
    hidden INTEGER NOT NULL DEFAULT 0, added INTEGER NOT NULL, track TEXT)`,
  "CREATE INDEX IF NOT EXISTS recordings_position ON recordings (hidden, position)"
];
// recordings.track, the playlist track a recording is of, came later: added once per database and isolate ("duplicate
// column": it is there already). A track has one recording at most, which the unique index keeps even against two pages.
const TRACK = "ALTER TABLE recordings ADD COLUMN track TEXT";
const LATER = ["CREATE UNIQUE INDEX IF NOT EXISTS recordings_track ON recordings (track) WHERE track IS NOT NULL", KEPT];
const made = new WeakMap(); // database -> its table is ready
export function ready(env) {
  if (!made.has(env.DB)) {
    made.set(env.DB, tables(env, RECORDINGS)
      .then(() => env.DB.prepare(TRACK).run().catch((error) => { if (!/duplicate column/i.test(error.message)) throw error; }))
      .then(() => tables(env, LATER))
      .catch((error) => { made.delete(env.DB); throw error; }));
  }
  return made.get(env.DB);
}

// ---------- What a file is, by its first bytes ----------

const ascii = (bytes, from, to) => String.fromCharCode(...bytes.subarray(from, to));
const PICTURES = /^(hei|hev|mif|msf|avi[fsco]|crx)/; // brands of ISO files that hold pictures, not sound
/** The audio type of a file from its first 12 bytes, or "" when it is none of those the page takes. */
export function kind(bytes) {
  if (bytes.length < 12) return "";
  if (ascii(bytes, 0, 3) === "ID3") return "audio/mpeg";
  if (ascii(bytes, 0, 4) === "OggS") return "audio/ogg";
  if (ascii(bytes, 0, 4) === "fLaC") return "audio/flac";
  if (ascii(bytes, 4, 8) === "ftyp") return PICTURES.test(ascii(bytes, 8, 12)) ? "" : "audio/mp4"; // a phone's HEIC or AVIF photo is an ftyp too
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WAVE") return "audio/wav";
  if (bytes[0] === 0xff && (bytes[1] & 0xf6) === 0xf0) return "audio/aac"; // ADTS: the frame sync of AAC, layer 00
  // An MPEG audio frame: 11 bits of sync, a version and a layer that exist, a bitrate and a sample rate that exist.
  if (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0 && (bytes[1] & 0x18) !== 0x08 && (bytes[1] & 0x06) && bytes[2] >> 4 !== 15 && (bytes[2] & 0x0c) !== 0x0c) return "audio/mpeg";
  return "";
}
/** The type of a picture from its first bytes, or "". */
export function drawing(bytes) {
  if (bytes.length < 12) return "";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (ascii(bytes, 0, 8) === "\x89PNG\r\n\x1a\n") return "image/png";
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") return "image/webp";
  return "";
}

// ---------- The public side ----------

const nothing = () => Response.json({ error: "Not found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
const version = (key) => key.slice(key.lastIndexOf("/") + 1);
const own = (row) => (row.cover ? `/api/music/${row.id}/cover?v=${version(row.cover)}` : null);
// A recording of a track without a cover of its own shows the track's cover from Yandex Music.
const shown = (row, track) => ({
  id: row.id, title: row.title, artist: row.artist, ms: row.ms, type: row.type,
  src: `/api/music/${row.id}?v=${version(row.file)}`, cover: own(row) ?? (track?.cover || null)
});

// How the room orders them: by hand once the owner has moved one (kept, the row 'recordings-order'), otherwise as his
// playlist on Yandex Music: those of its tracks by their place in it, then the rest in the order they came.
export async function byHand(env) {
  const row = await env.DB.prepare("SELECT data FROM kept WHERE name = 'recordings-order'").first();
  return row?.data === "hand";
}
const setHand = (env, hand) => (hand
  ? env.DB.prepare("INSERT INTO kept (name, at, data) VALUES ('recordings-order', ?, 'hand') ON CONFLICT (name) DO UPDATE SET at = excluded.at, data = excluded.data").bind(Date.now())
  : env.DB.prepare("DELETE FROM kept WHERE name = 'recordings-order'")).run();
/** rows in the order of position -> in the room's order. */
export function arranged(rows, tracks, hand) {
  if (hand) return rows;
  const at = new Map((tracks ?? []).map(({ id }, i) => [id, i])), place = (row) => at.get(row.track) ?? Infinity;
  return [...rows].sort((a, b) => place(a) - place(b) || a.id - b.id);
}

export async function music(request, env) {
  if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  const url = new URL(request.url);
  if (url.pathname === "/api/music") {
    let list = [];
    if (env.DB && env.MUSIC) {
      await ready(env);
      const { results: rows } = await env.DB.prepare("SELECT * FROM recordings WHERE hidden = 0 ORDER BY position, id").all();
      const tracks = rows.some((row) => row.track) ? await known(env, url) : [], of = new Map(tracks.map((track) => [track.id, track]));
      list = arranged(rows, tracks, rows.length > 1 && await byHand(env)).map((row) => shown(row, of.get(row.track)));
    }
    return Response.json(list, { headers: { "Cache-Control": "public, max-age=60", "X-Content-Type-Options": "nosniff" } });
  }
  const [, id, cover] = /^\/api\/music\/(\d{1,9})(\/cover)?$/.exec(url.pathname) ?? [];
  if (!id || !env.DB || !env.MUSIC) return nothing();
  await ready(env);
  const row = await env.DB.prepare("SELECT * FROM recordings WHERE id = ? AND hidden = 0").bind(Number(id)).first();
  if (!row || (cover && !row.cover)) return nothing();
  return cover ? picture(env, row.cover, url) : sound(request, env, row, url);
}

// The address carries the version: the right one may be kept for a year, an old one is answered for a minute only.
const keeping = (key, url) => (url.searchParams.get("v") === version(key) ? `public, max-age=${YEAR}, immutable` : "public, max-age=60");

async function picture(env, key, url) {
  const object = await env.MUSIC.get(key);
  if (!object) return nothing();
  return new Response(object.body, { headers: {
    "Content-Type": object.httpMetadata?.contentType ?? "image/jpeg", "Cache-Control": keeping(key, url), ETag: `"${version(key)}"`, "X-Content-Type-Options": "nosniff"
  } });
}

/** One range of bytes=…, as R2 wants it, for a file of `size` bytes: { offset, length }, null for the whole file, "no" for none of it. */
export function span(header, size) {
  const [, from, to] = /^bytes=(\d*)-(\d*)$/.exec(String(header ?? "").trim()) ?? [];
  if (from === undefined || (from === "" && to === "")) return null; // several ranges or nonsense: the whole file, as HTTP allows
  if (from === "") { const last = Math.min(Number(to), size); return last > 0 ? { offset: size - last, length: last } : "no"; }
  const offset = Number(from), end = to === "" ? size - 1 : Math.min(Number(to), size - 1);
  return offset < size && end >= offset ? { offset, length: end - offset + 1 } : "no";
}

async function sound(request, env, row, url) {
  const tag = `"${version(row.file)}"`, headers = new Headers({
    "Content-Type": row.type, "Accept-Ranges": "bytes", ETag: tag, "Cache-Control": keeping(row.file, url), "X-Content-Type-Options": "nosniff"
  });
  if ((request.headers.get("If-None-Match") ?? "").split(/\s*,\s*/).includes(tag)) return new Response(null, { status: 304, headers });
  const ifRange = request.headers.get("If-Range");
  const range = ifRange && ifRange !== tag ? null : span(request.headers.get("Range"), row.bytes);
  if (range === "no") {
    headers.set("Content-Range", `bytes */${row.bytes}`);
    return new Response(null, { status: 416, headers });
  }
  if (range) headers.set("Content-Range", `bytes ${range.offset}-${range.offset + range.length - 1}/${row.bytes}`);
  const status = range ? 206 : 200;
  if (request.method === "HEAD") {
    headers.set("Content-Length", String(range ? range.length : row.bytes));
    return new Response(null, { status, headers });
  }
  const object = await env.MUSIC.get(row.file, range ? { range } : {});
  if (!object) return nothing();
  return new Response(object.body, { status, headers });
}

// ---------- The owner's side: what the page sends ----------

const reply = (data, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
const WRONG = {
  storage: [503, "Хранилище для записей ещё не подключено."],
  op: [400, "Сайт не понял, что сделать. Обновите страницу."],
  length: [411, "Браузер не сказал размер файла. Попробуйте ещё раз."],
  big: [413, "Файл больше 60 МБ, столько сайт не примет. Сожмите его в MP3 или M4A."],
  audio: [415, "Это не аудиофайл. Подойдут MP3, M4A, AAC, OGG, Opus, FLAC и WAV."],
  picture: [415, "Это не картинка. Подойдут JPEG, PNG и WebP."],
  broken: [400, "Файл дошёл не целиком. Попробуйте ещё раз."],
  title: [400, "Нужно название."],
  nobody: [404, "Такой записи уже нет. Обновите страницу."],
  bad: [400, "Сайт не понял запрос. Обновите страницу."],
  track: [400, "Такого трека в плейлисте уже нет. Обновите страницу."],
  taken: [409, "У этого трека уже есть запись."]
};
const wrong = (code, text = WRONG[code][1], more = {}) => reply({ error: code, text, ...more }, WRONG[code][0]);
const line = (text) => String(text ?? "").normalize("NFC").replace(/[\p{Cc}\p{Cf}]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, LONGEST).trim();
const length = (ms) => (Number.isSafeInteger(ms) && ms > 0 && ms < 24 * 3600 * 1000 ? ms : 0);
const key = (folder) => `${folder}/${btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(9)))).replace(/\+/g, "-").replace(/\//g, "_")}`;

/** Everything, hidden ones too, in the room's order, as the page lists it: cover is his own only, track the linked one. */
export async function everything(env, tracks = []) {
  const { results } = await env.DB.prepare("SELECT * FROM recordings ORDER BY position, id").all();
  return arranged(results, tracks, await byHand(env)).map((row) => ({ ...shown(row), cover: own(row), track: row.track ?? null, bytes: row.bytes, hidden: Boolean(row.hidden), added: row.added }));
}
const state = async (env, tracks, more = {}) => reply({ list: await everything(env, tracks), hand: await byHand(env), ...more });
const positions = (env, ids) => (ids.length ? env.DB.batch(ids.map((id, i) => env.DB.prepare("UPDATE recordings SET position = ? WHERE id = ?").bind(i + 1, id))) : null);
// In an order set by hand, a recording that gets a track goes where the playlist has it: before the first recording of a
// later track, else after the last one of an earlier track; the rest stays as the owner left it.
async function place(env, id, tracks) {
  if (!await byHand(env)) return;
  const at = new Map(tracks.map((track, i) => [track.id, i])), { results } = await env.DB.prepare("SELECT id, track FROM recordings ORDER BY position, id").all();
  const me = results.find((row) => row.id === id), rest = results.filter((row) => row.id !== id);
  if (!me || !at.has(me.track)) return;
  let i = rest.findIndex((row) => at.has(row.track) && at.get(row.track) > at.get(me.track));
  if (i < 0) i = rest.findLastIndex((row) => at.has(row.track)) + 1;
  rest.splice(i, 0, me);
  await positions(env, rest.map((row) => row.id));
}
// Who has a track already: { id, title } of the other recording, or null.
const holder = (env, track, id = 0) => env.DB.prepare("SELECT id, title FROM recordings WHERE track = ? AND id != ?").bind(track, id).first();
const takenText = (other) => `У этого трека уже есть запись «${other.title}».`;
const find = (env, id) => (Number.isSafeInteger(id) && id > 0 ? env.DB.prepare("SELECT * FROM recordings WHERE id = ?").bind(id).first() : null);
const idOf = (request) => Number(request.headers.get("X-Id"));
function meta(request) {
  try { const text = request.headers.get("X-Meta") ?? "{}"; return text.length < 4000 ? JSON.parse(decodeURIComponent(text)) : null; } catch { return null; }
}

// The body goes into R2 as it comes: its first bytes are read to know what it is, the rest is piped by the runtime.
// accept(bytes) -> a type or "". Returns { type, bytes } or { error }. The length is Content-Length, or X-Size, which the page
// sends too, for a browser that streams without one; either way FixedLengthStream refuses a body of another length.
async function store(env, request, folder, most, accept) {
  const said = request.headers.get("Content-Length") ?? request.headers.get("X-Size"), size = Number(said);
  if (!said || !/^\d{1,12}$/.test(said.trim()) || !Number.isSafeInteger(size) || !request.body) return { error: "length" };
  if (size > most) return { error: "big" };
  const reader = request.body.getReader();
  let head = new Uint8Array(0);
  try {
    while (head.length < 12) {
      const { value, done } = await reader.read();
      if (done) break;
      const both = new Uint8Array(head.length + value.length);
      both.set(head); both.set(value, head.length);
      head = both;
    }
  } catch { return { error: "broken" }; }
  const type = accept(head);
  if (!type) { reader.cancel().catch(() => {}); return { error: folder === "audio" ? "audio" : "picture" }; }
  reader.releaseLock();
  const name = key(folder), { readable, writable } = new FixedLengthStream(size);
  const stored = env.MUSIC.put(name, readable, { httpMetadata: { contentType: type } });
  const writer = writable.getWriter();
  const piped = writer.write(head).then(() => { writer.releaseLock(); return request.body.pipeTo(writable); });
  try { await Promise.all([stored, piped]); } catch (error) {
    console.warn("music:", error.message);
    await env.MUSIC.delete(name).catch(() => {});
    return { error: "broken" };
  }
  return { key: name, type, bytes: size };
}

async function json(request) {
  if (Number(request.headers.get("Content-Length")) > NOTE) return null;
  try { const text = await request.text(), data = text.length <= NOTE && JSON.parse(text); return data && typeof data === "object" ? data : null; } catch { return null; }
}

const OPS = {
  // track: the playlist track the page found or was told; taken by another recording, the new one comes without it, unless
  // move says the owner agreed to take it over.
  async upload(env, request, tracks) {
    const about = meta(request), track = tracks.find(({ id }) => id === about?.track) ?? null, title = line(about?.title) || line(track?.title);
    if (!title) return wrong("title");
    const put = await store(env, request, "audio", LARGEST, kind);
    if (put.error) return wrong(put.error);
    let row;
    try {
      if (track && about.move === true) await env.DB.prepare("UPDATE recordings SET track = NULL WHERE track = ?").bind(track.id).run();
      row = await env.DB.prepare(`INSERT INTO recordings (title, artist, ms, bytes, type, file, position, added, track)
        VALUES (?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(position), 0) + 1 FROM recordings), ?, CASE WHEN EXISTS (SELECT 1 FROM recordings WHERE track = ?) THEN NULL ELSE ? END)
        RETURNING id, track`).bind(title, line(about.artist), length(about.ms), put.bytes, put.type, put.key, Date.now(), track?.id ?? null, track?.id ?? null).first();
    } catch (error) { await env.MUSIC.delete(put.key); throw error; }
    if (row.track) await place(env, row.id, tracks);
    return state(env, tracks, { id: row.id, linked: row.track ?? null, taken: Boolean(track && !row.track) });
  },
  async replace(env, request, tracks) {
    const row = await find(env, idOf(request));
    if (!row) return wrong("nobody");
    const put = await store(env, request, "audio", LARGEST, kind);
    if (put.error) return wrong(put.error);
    const after = await env.DB.prepare("UPDATE recordings SET file = ?, type = ?, bytes = ?, ms = ? WHERE id = ? RETURNING id")
      .bind(put.key, put.type, put.bytes, length(meta(request)?.ms), row.id).first();
    await env.MUSIC.delete(after ? row.file : put.key); // deleted meanwhile: the new file goes too
    return after ? state(env, tracks) : wrong("nobody");
  },
  async cover(env, request, tracks) {
    const row = await find(env, idOf(request));
    if (!row) return wrong("nobody");
    const put = await store(env, request, "covers", PICTURE, drawing);
    if (put.error) return wrong(put.error);
    const after = await env.DB.prepare("UPDATE recordings SET cover = ? WHERE id = ? RETURNING id").bind(put.key, row.id).first();
    if (!after) { await env.MUSIC.delete(put.key); return wrong("nobody"); }
    if (row.cover) await env.MUSIC.delete(row.cover);
    return state(env, tracks);
  },
  // The page shows the covers of hidden recordings too, which the public address does not give.
  async picture(env, request) {
    const row = await find(env, idOf(request)), object = row?.cover ? await env.MUSIC.get(row.cover) : null;
    if (!object) return wrong("nobody");
    return new Response(object.body, { headers: { "Content-Type": object.httpMetadata?.contentType ?? "image/jpeg", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
  },
  // An empty title of a recording of a track is the track's.
  async edit(env, request, tracks) {
    const data = await json(request);
    if (!data) return wrong("bad");
    const row = await find(env, data.id), title = line(data.title) || line(tracks.find(({ id }) => id === row?.track)?.title);
    if (!row) return wrong("nobody");
    if (!title) return wrong("title");
    await env.DB.prepare("UPDATE recordings SET title = ?, artist = ? WHERE id = ?").bind(title, line(data.artist), row.id).run();
    return state(env, tracks);
  },
  async hide(env, request, tracks) {
    const data = await json(request), row = data && await find(env, data.id);
    if (!data || typeof data.hidden !== "boolean") return wrong("bad");
    if (!row) return wrong("nobody");
    await env.DB.prepare("UPDATE recordings SET hidden = ? WHERE id = ?").bind(data.hidden ? 1 : 0, row.id).run();
    return state(env, tracks);
  },
  // ids: the new order, set by hand from now on; recordings it leaves out follow in the order they had.
  async order(env, request, tracks) {
    const data = await json(request), ids = data?.ids;
    if (!Array.isArray(ids) || ids.length > 1000 || !ids.every((id) => Number.isSafeInteger(id))) return wrong("bad");
    const was = (await everything(env, tracks)).map(({ id }) => id), first = [...new Set(ids)].filter((id) => was.includes(id));
    await positions(env, [...first, ...was.filter((id) => !first.includes(id))]);
    await setHand(env, true);
    return state(env, tracks);
  },
  // «Как в плейлисте»: back to the playlist's order, which then follows the playlist by itself.
  async sort(env, request, tracks) {
    await setHand(env, false);
    await positions(env, (await everything(env, tracks)).map(({ id }) => id));
    return state(env, tracks);
  },
  // track: a track of the playlist, or null for none. One that has another recording is refused (409, with its title),
  // unless move: the owner agreed to take it over.
  async link(env, request, tracks) {
    const data = await json(request), row = data && await find(env, data.id);
    if (!data || !(data.track === null || typeof data.track === "string")) return wrong("bad");
    if (!row) return wrong("nobody");
    if (data.track === null) {
      await env.DB.prepare("UPDATE recordings SET track = NULL WHERE id = ?").bind(row.id).run();
      return state(env, tracks);
    }
    if (!tracks.some(({ id }) => id === data.track)) return wrong("track");
    const other = await holder(env, data.track, row.id);
    if (other && data.move !== true) return wrong("taken", takenText(other), { other: other.id });
    if (other) await env.DB.prepare("UPDATE recordings SET track = NULL WHERE id = ?").bind(other.id).run();
    try { await env.DB.prepare("UPDATE recordings SET track = ? WHERE id = ?").bind(data.track, row.id).run(); } catch (error) {
      if (!/unique/i.test(error.message)) throw error;
      return wrong("taken"); // another page took it meanwhile
    }
    await place(env, row.id, tracks);
    return state(env, tracks);
  },
  // pairs: [[recording, track], …] the page found for recordings without a track; only free tracks of unlinked ones are taken.
  async match(env, request, tracks) {
    const data = await json(request), pairs = data?.pairs;
    if (!Array.isArray(pairs) || pairs.length > 1000 || !pairs.every((pair) => Array.isArray(pair) && Number.isSafeInteger(pair[0]) && typeof pair[1] === "string")) return wrong("bad");
    const { results } = await env.DB.prepare("SELECT id, track FROM recordings").all(), known = new Set(tracks.map(({ id }) => id));
    const used = new Set(results.map(({ track }) => track).filter(Boolean)), bare = new Set(results.filter(({ track }) => !track).map(({ id }) => id)), take = [];
    for (const [id, track] of pairs) if (bare.has(id) && known.has(track) && !used.has(track)) { take.push([id, track]); used.add(track); bare.delete(id); }
    if (take.length) await env.DB.batch(take.map(([id, track]) => env.DB.prepare("UPDATE recordings SET track = ? WHERE id = ? AND track IS NULL").bind(track, id)));
    for (const [id] of take) await place(env, id, tracks);
    return state(env, tracks, { linked: take.length });
  },
  async uncover(env, request, tracks) {
    const data = await json(request), row = data && await find(env, data.id);
    if (!data) return wrong("bad");
    if (!row) return wrong("nobody");
    if (row.cover) {
      await env.DB.prepare("UPDATE recordings SET cover = NULL WHERE id = ?").bind(row.id).run();
      await env.MUSIC.delete(row.cover);
    }
    return state(env, tracks);
  },
  async delete(env, request, tracks) {
    const data = await json(request);
    if (!data) return wrong("bad");
    const row = Number.isSafeInteger(data.id) ? await env.DB.prepare("DELETE FROM recordings WHERE id = ? RETURNING file, cover").bind(data.id).first() : null;
    if (!row) return wrong("nobody");
    await env.MUSIC.delete([row.file, row.cover].filter(Boolean));
    return state(env, tracks);
  }
};

// ---------- The page ----------

const FORMATS = "audio/*,.mp3,.m4a,.aac,.ogg,.oga,.opus,.flac,.wav";
const STYLE = `<style>
main { padding-bottom: 120px; } /* the last buttons can be scrolled up from under a line at the bottom (.said) */
.pick { position: relative; display: block; text-align: center; font-weight: 600; padding: 13px; border-radius: 12px; background: #2e7d32; color: #fff; cursor: pointer; margin: 0 0 8px; }
.pick input { position: absolute; inset: 0; opacity: 0; width: 100%; cursor: pointer; }
.pick:focus-within { outline: 3px solid var(--accent); outline-offset: 2px; }
h2 { font-size: 18px; margin: 26px 0 10px; }
.thing { display: flex; gap: 12px; align-items: center; }
.art { flex: none; width: 56px; height: 56px; border-radius: 8px; object-fit: cover; background: var(--line); }
button.art { padding: 0; margin: 0; overflow: hidden; border: 1px dashed var(--muted); background: var(--bg); color: var(--muted); font-size: 10px; font-weight: 400; line-height: 1.1; white-space: nowrap; }
button.art b { display: block; font-size: 22px; font-weight: 400; line-height: 1; }
button.art img { width: 100%; height: 100%; object-fit: cover; display: block; }
button.art img[hidden] { display: none; }
button.art.has { border-style: solid; border-color: transparent; }
span.art { display: flex; align-items: center; justify-content: center; color: var(--muted); font-size: 24px; }
.what { flex: 1; min-width: 0; }
.what b, .what span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: left; }
.fields { display: grid; gap: 8px; flex: 1; min-width: 0; }
.fields input { padding: 9px 10px; }
.bar { height: 6px; border-radius: 3px; background: var(--line); overflow: hidden; margin-top: 10px; }
.bar span { display: block; height: 100%; width: 0; background: var(--accent); transition: width 0.2s; }
.row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
.row button, .step button { width: auto; margin: 0; padding: 9px 14px; font-weight: 500; background: var(--bg); color: var(--fg); border: 1px solid var(--line); }
.row button.bad { background: none; color: var(--bad); border-color: var(--bad); }
.row button.go { background: #2e7d32; color: #fff; border-color: #2e7d32; }
.row button.bad.sure { background: #c62828; color: #fff; border-color: #c62828; }
#list { margin: 0; }
#list > li { display: block; padding: 0; border: 0; }
.track { padding: 10px 12px; margin-bottom: 8px; }
.track.off .what, .track.off .art { opacity: 0.5; }
.track.drag { opacity: 0.4; }
.track.over { box-shadow: 0 -3px 0 var(--accent); }
.step { flex: none; display: flex; flex-direction: column; gap: 4px; }
.step button { padding: 4px 12px; line-height: 1.2; }
.step button:disabled { opacity: 0.35; cursor: default; }
.edit { margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--line); }
.edit label { margin: 8px 0 4px; }
.edit .row { display: grid; grid-template-columns: 1fr 1fr; }
.edit .row .go { grid-column: 1 / -1; }
.mark { color: var(--bad); }
.pair { margin-top: 10px; padding-top: 10px; border-top: 1px dashed var(--line); }
.pair .thing { gap: 10px; }
.pair p { margin: 0; }
.pair > p.muted { margin-top: 8px; font-size: 14px; }
img.mini { flex: none; width: 40px; height: 40px; border-radius: 6px; object-fit: cover; background: var(--line); }
img.mini.none { visibility: hidden; }
button.link { flex: none; width: auto; margin: 0; padding: 8px 12px; font-weight: 500; background: var(--bg); color: var(--fg); border: 1px solid var(--line); }
.offers, .options { display: grid; grid-template-columns: minmax(0, 1fr); gap: 6px; margin-top: 6px; } /* long names are cut, not the card */
.offers button, .option { display: flex; gap: 10px; align-items: center; width: 100%; margin: 0; padding: 6px 8px; text-align: left; font-size: 15px; font-weight: 400; line-height: 1.3; background: var(--bg); color: var(--fg); border: 1px solid var(--line); border-radius: 10px; }
.option.on { border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); }
.offers button.sure, .option.sure { border-color: var(--bad); color: var(--bad); }
.picker { margin-top: 10px; }
.picker input { padding: 9px 10px; }
.options { max-height: 320px; overflow: auto; margin-top: 8px; padding: 0; list-style: none; overscroll-behavior: contain; }
#list .muted { text-align: left; } /* not the right-aligned notes of the plain lists */
.options > li, #left li { display: block; padding: 0; border: 0; }
#left summary { cursor: pointer; font-weight: 600; }
#left ol { margin: 10px 0 0; padding: 0; list-style: none; max-height: 360px; overflow: auto; }
#left li { padding: 5px 0; font-size: 15px; border-top: 1px solid var(--line); }
#left li:first-child { border-top: 0; }
#tools { align-items: center; margin: 0 0 12px; }
#tools[hidden] { display: none; }
#tools p { margin: 0; flex: 1 1 100%; }
#going { margin: 8px 0 0; }
.file { display: none; }
.said { position: fixed; left: 12px; right: 12px; bottom: max(12px, env(safe-area-inset-bottom)); z-index: 2; max-width: 32rem; margin: 0 auto; padding: 12px 14px; border-radius: 12px; background: var(--card); border: 1px solid currentColor; box-shadow: 0 6px 24px rgba(0, 0, 0, 0.25); cursor: pointer; }
</style>`;

export const pages = {
  music: {
    async show(env, signed) {
      const on = Boolean(env.DB && env.MUSIC), tracks = on ? await known(env, signed.url) : [];
      const list = on ? (await ready(env), await everything(env, tracks)) : [], hand = on && await byHand(env);
      const playlist = tracks.map(({ id, title, artists, cover }) => ({ id, title, artists, cover }));
      const data = JSON.stringify({ list, hand, playlist, largest: LARGEST, ready: on }).replace(/</g, "\\u003c");
      return {
        title: "Мои записи",
        body: STYLE
          + `<p class="card">Загружайте только свои записи или те, на которые у вас есть права.</p>`
          + (env.MUSIC ? "" : `<p class="card bad">${escape(WRONG.storage[1])}</p>`)
          + `<label class="pick">Выбрать файлы<input id="files" type="file" multiple accept="${FORMATS}"></label>`
          + `<p class="muted">Можно сразу несколько. MP3, M4A, AAC, OGG, Opus или FLAC, до 60 МБ каждый. WAV тоже можно, но он большой: тот же трек в MP3 или M4A меньше в 5–10 раз. Название, исполнитель и обложка берутся из файла, пара в плейлисте находится по названию; всё можно поправить.</p>`
          + `<div id="queue"></div><button id="send" type="button" hidden>Загрузить</button><p id="going" class="muted" hidden></p><p id="said" role="status" hidden></p>`
          + `<details id="left" class="card" hidden><summary id="left-count"></summary><ol id="left-list"></ol></details>`
          + `<h2 id="count">На сайте</h2><div id="tools" class="row" hidden></div><ul id="list"></ul>`
          + `<noscript><p class="card bad">Страница работает только с JavaScript.</p></noscript>`,
        // The matcher (worker/match.js) goes as its own text, as the page does.
        script: `(${page})(${data}, (${matching})());`,
        allow: "img-src 'self' blob: https://avatars.yandex.net; media-src blob:; connect-src 'self'"
      };
    },
    async take(env, signed, request) {
      const op = request.headers.get("X-Music");
      if (!Object.hasOwn(OPS, op ?? "")) return wrong("op");
      if (!env.DB || !env.MUSIC) return wrong("storage");
      await ready(env);
      return OPS[op](env, request, await known(env, signed.url));
    }
  }
};

// What runs on the page, in the owner's browser. It is sent as its own text (page.toString()), so it uses nothing from this
// file: only its arguments, the data and the matcher of worker/match.js, and what a browser has.
function page({ list, hand, playlist, largest, ready }, match) {
  const MB = 1024 * 1024, address = location.pathname + location.search;
  const $ = (id) => document.getElementById(id);
  const el = (tag, props = {}, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children.filter((child) => child != null)); return node; };
  const clock = (ms) => (ms ? `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}` : "");
  const megabytes = (bytes) => `${(bytes / MB).toFixed(1).replace(".", ",")} МБ`;
  const NAMES = { "audio/mpeg": "MP3", "audio/mp4": "M4A", "audio/aac": "AAC", "audio/ogg": "OGG", "audio/flac": "FLAC", "audio/wav": "WAV" };
  const LINK = { 403: "Подпись ссылки не сходится. Откройте ссылку из бота ещё раз.", 410: "Ссылка устарела: они живут две недели. Откройте страницу по свежей ссылке.", 0: "Нет связи с сайтом. Попробуйте ещё раз." };
  let open = null; // the recording whose editing is open

  // ---- Talking to the Worker: every change is a POST to this very address ----
  function send(op, { id, body, meta, json, progress } = {}) {
    return new Promise((done) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", address);
      xhr.setRequestHeader("X-Music", op);
      if (id) xhr.setRequestHeader("X-Id", String(id));
      if (meta) xhr.setRequestHeader("X-Meta", encodeURIComponent(JSON.stringify(meta)));
      if (json) xhr.setRequestHeader("Content-Type", "application/json");
      if (body instanceof Blob) xhr.setRequestHeader("X-Size", String(body.size));
      xhr.responseType = op === "picture" ? "blob" : "json";
      if (progress) xhr.upload.onprogress = (event) => event.lengthComputable && progress(event.loaded / event.total);
      xhr.onload = () => {
        const data = xhr.response;
        if (xhr.status >= 200 && xhr.status < 300) return done({ data });
        done({ error: data?.text ?? LINK[xhr.status] ?? `Сайт ответил ${xhr.status}. Попробуйте ещё раз.`, status: xhr.status, data });
      };
      xhr.onerror = () => done({ error: LINK[0] });
      xhr.send(json ? JSON.stringify(json) : body ?? null);
    });
  }
  // What went wrong, or right, in a line that stays at the bottom of the screen, wherever the button was.
  const said = $("said");
  let fading = 0;
  const tell = (text, bad = true, stay = false) => {
    said.textContent = text; said.className = `said ${bad ? "bad" : "good"}`; said.hidden = !text;
    clearTimeout(fading);
    if (text && !bad && !stay) fading = setTimeout(() => { said.hidden = true; }, 4000);
  };
  said.addEventListener("click", () => { said.hidden = true; });

  // ---- Reading a file before it goes: its kind, its tags, its length ----
  const read = async (file, from, to) => new Uint8Array(await file.slice(from, to).arrayBuffer());
  const ascii = (bytes, from = 0, to = bytes.length) => String.fromCharCode(...bytes.subarray(from, to));
  const be32 = (b, i) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
  const le32 = (b, i) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;
  const syncsafe = (b, i) => ((b[i] & 127) << 21) | ((b[i + 1] & 127) << 14) | ((b[i + 2] & 127) << 7) | (b[i + 3] & 127);
  const utf8 = (bytes) => new TextDecoder().decode(bytes);
  const find = (bytes, text) => { next: for (let i = 0; i + text.length <= bytes.length; i += 1) { for (let j = 0; j < text.length; j += 1) if (bytes[i + j] !== text.charCodeAt(j)) continue next; return i; } return -1; };
  const tidy = (text) => text.split("\0").map((part) => part.trim()).filter(Boolean).join(", ");
  function kind(b) { // as worker/music.js decides it
    if (b.length < 12) return "";
    if (ascii(b, 0, 3) === "ID3") return "audio/mpeg";
    if (ascii(b, 0, 4) === "OggS") return "audio/ogg";
    if (ascii(b, 0, 4) === "fLaC") return "audio/flac";
    if (ascii(b, 4, 8) === "ftyp") return /^(hei|hev|mif|msf|avi[fsco]|crx)/.test(ascii(b, 8, 12)) ? "" : "audio/mp4";
    if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WAVE") return "audio/wav";
    if (b[0] === 0xff && (b[1] & 0xf6) === 0xf0) return "audio/aac";
    if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0 && (b[1] & 0x18) !== 0x08 && (b[1] & 0x06) && b[2] >> 4 !== 15 && (b[2] & 0x0c) !== 0x0c) return "audio/mpeg";
    return "";
  }
  // ID3's "ISO-8859-1", which Russian taggers fill with Windows-1251.
  function single(bytes) {
    const high = bytes.filter((byte) => byte >= 0x80);
    return new TextDecoder(high.length && high.every((byte) => byte >= 0xc0 || byte === 0xa8 || byte === 0xb8) ? "windows-1251" : "windows-1252").decode(bytes);
  }
  const unsync = (bytes) => { const out = []; for (let i = 0; i < bytes.length; i += 1) { out.push(bytes[i]); if (bytes[i] === 0xff && bytes[i + 1] === 0) i += 1; } return Uint8Array.from(out); };
  function words(body) {
    const data = body.subarray(1);
    return tidy([single, (b) => new TextDecoder("utf-16").decode(b), (b) => new TextDecoder("utf-16be").decode(b), utf8][body[0]]?.(data) ?? "");
  }
  function framed(body, old) { // APIC (PIC in ID3v2.2): the picture after its type and description
    const wide = body[0] === 1 || body[0] === 2;
    let at = 1, type = "image/jpeg";
    if (old) { type = ascii(body, 1, 4).toUpperCase() === "PNG" ? "image/png" : type; at = 4; } else {
      const end = body.indexOf(0, 1);
      if (end < 0 || end > 80) return {};
      type = ascii(body, 1, end) || type; at = end + 1;
      if (!type.includes("/")) type = `image/${type.toLowerCase()}`;
    }
    const front = body[at] === 3;
    at += 1;
    if (wide) { while (at + 1 < body.length && (body[at] || body[at + 1])) at += 2; at += 2; } else { while (at < body.length && body[at]) at += 1; at += 1; }
    return { picture: new Blob([body.subarray(at)], { type }), front };
  }
  async function id3(file) {
    const head = await read(file, 0, 10), major = head[3], flags = head[5];
    let tag = await read(file, 10, 10 + Math.min(syncsafe(head, 6), 16 * MB));
    if (flags & 0x80 && major < 4) tag = unsync(tag);
    const found = {}, old = major === 2, size = old ? 6 : 10;
    let at = flags & 0x40 ? (major === 4 ? syncsafe(tag, 0) : 4 + be32(tag, 0)) : 0;
    while (at + size <= tag.length) {
      const id = ascii(tag, at, at + (old ? 3 : 4));
      if (!/^[A-Z0-9]+$/.test(id)) break; // the padding
      const length = old ? (tag[at + 3] << 16) | (tag[at + 4] << 8) | tag[at + 5] : major === 4 ? syncsafe(tag, at + 4) : be32(tag, at + 4);
      let body = tag.subarray(at + size, at + size + length);
      if (major === 4 && tag[at + 9] & 0x02) body = unsync(body);
      if (major === 4 && tag[at + 9] & 0x01) body = body.subarray(4);
      at += size + length;
      if (id === "TIT2" || id === "TT2") found.title ??= words(body);
      else if (id === "TPE1" || id === "TP1") found.artist ??= words(body);
      else if (id === "TPE2" || id === "TP2") found.band ??= words(body);
      else if (id === "APIC" || id === "PIC") { const one = framed(body, old); if (one.picture && (!found.picture || (one.front && !found.front))) Object.assign(found, one); }
    }
    return { title: found.title, artist: found.artist || found.band, picture: found.picture };
  }
  function comments(bytes) { // Vorbis comments, in FLAC and in Ogg: KEY=value in UTF-8 with little-endian lengths
    const found = {};
    let at = 4 + le32(bytes, 0);
    const count = le32(bytes, at);
    at += 4;
    for (let n = 0; n < count && at + 4 <= bytes.length; n += 1) {
      const size = le32(bytes, at), text = utf8(bytes.subarray(at + 4, at + 4 + size)), cut = text.indexOf("=");
      at += 4 + size;
      const name = text.slice(0, cut).toUpperCase(), value = text.slice(cut + 1).trim();
      if (name === "TITLE") found.title ??= value;
      else if (name === "ARTIST") found.artist ??= value;
      else if (name === "ALBUMARTIST") found.band ??= value;
      else if (name === "METADATA_BLOCK_PICTURE") found.block ??= value;
    }
    return found;
  }
  function flacPicture(bytes) {
    let at = 4;
    const type = ascii(bytes, at + 4, at + 4 + be32(bytes, at)) || "image/jpeg";
    at += 4 + be32(bytes, at);
    at += 4 + be32(bytes, at) + 16;
    return new Blob([bytes.subarray(at + 4, at + 4 + be32(bytes, at))], { type });
  }
  async function flac(file) {
    const found = {};
    for (let at = 4, n = 0; n < 64; n += 1) {
      const head = await read(file, at, at + 4);
      if (head.length < 4) break;
      const type = head[0] & 0x7f, size = (head[1] << 16) | (head[2] << 8) | head[3];
      if (type === 4) Object.assign(found, comments(await read(file, at + 4, at + 4 + size)));
      if (type === 0) { // STREAMINFO: 20 bits of sample rate and 36 of samples, 10 bytes in
        const info = await read(file, at + 14, at + 22), rate = (info[0] << 12) | (info[1] << 4) | (info[2] >> 4), samples = (info[3] & 15) * 2 ** 32 + be32(info, 4);
        if (rate && samples) found.ms = Math.round((samples / rate) * 1000);
      }
      if (type === 6 && !found.picture) found.picture = flacPicture(await read(file, at + 4, at + 4 + Math.min(size, 16 * MB)));
      at += 4 + size;
      if (head[0] & 0x80) break;
    }
    return { title: found.title, artist: found.artist || found.band, picture: found.picture, ms: found.ms };
  }
  async function ogg(file) { // the pages of the first stream joined, then its comment packet
    const bytes = await read(file, 0, Math.min(file.size, 4 * MB)), parts = [];
    let serial = null;
    for (let at = 0; at + 27 <= bytes.length && ascii(bytes, at, at + 4) === "OggS";) {
      const count = bytes[at + 26], size = bytes.subarray(at + 27, at + 27 + count).reduce((a, b) => a + b, 0), start = at + 27 + count;
      serial ??= le32(bytes, at + 14);
      if (le32(bytes, at + 14) === serial) parts.push(bytes.subarray(start, start + size));
      at = start + size;
    }
    const stream = new Uint8Array(await new Blob(parts).arrayBuffer());
    let at = find(stream, "OpusTags"), skip = 8;
    if (at < 0) { at = find(stream, "\x03vorbis"); skip = 7; }
    if (at < 0) return {};
    const found = comments(stream.subarray(at + skip));
    let picture;
    try { if (found.block) picture = flacPicture(Uint8Array.from(atob(found.block), (c) => c.charCodeAt(0))); } catch { /* none */ }
    return { title: found.title, artist: found.artist || found.band, picture };
  }
  function child(bytes, name) {
    for (let at = 0; at + 8 <= bytes.length;) {
      const size = be32(bytes, at);
      if (size < 8) return null;
      if (ascii(bytes, at + 4, at + 8) === name) return bytes.subarray(at + 8, at + size);
      at += size;
    }
    return null;
  }
  async function mp4(file) { // moov > udta > meta > ilst: ©nam, ©ART, covr
    let moov = null;
    for (let at = 0; at + 8 <= file.size && !moov;) {
      const head = await read(file, at, at + 16);
      let size = be32(head, 0), skip = 8;
      if (size === 1) { size = be32(head, 8) * 2 ** 32 + be32(head, 12); skip = 16; } else if (size === 0) size = file.size - at;
      if (size < skip) break;
      if (ascii(head, 4, 8) === "moov") moov = await read(file, at + skip, at + Math.min(size, 32 * MB));
      at += size;
    }
    const head = moov && child(moov, "mvhd"); // the length: a duration in units of a time scale
    const ms = !head ? 0 : head[0] === 1 ? ((be32(head, 24) * 2 ** 32 + be32(head, 28)) / be32(head, 20)) * 1000 : (be32(head, 16) / be32(head, 12)) * 1000;
    const meta = moov && (child(child(moov, "udta") ?? new Uint8Array(0), "meta") ?? child(moov, "meta"));
    const items = meta && (child(meta.subarray(4), "ilst") ?? child(meta, "ilst"));
    if (!items) return { ms: Math.round(ms) || 0 };
    const value = (name) => { const data = child(child(items, name) ?? new Uint8Array(0), "data"); return data && { type: be32(data, 0), bytes: data.subarray(8) }; };
    const title = value("\xa9nam"), artist = value("\xa9ART") ?? value("aART"), cover = value("covr");
    return { title: title && utf8(title.bytes), artist: artist && utf8(artist.bytes), picture: cover && new Blob([cover.bytes], { type: cover.type === 14 ? "image/png" : "image/jpeg" }), ms: Math.round(ms) || 0 };
  }
  async function tags(file, type) {
    try {
      const found = await ({ "audio/flac": flac, "audio/mp4": mp4, "audio/ogg": ogg }[type] ?? ((await read(file, 0, 3)).join() === "73,68,51" ? id3 : null))?.(file);
      return found ?? {};
    } catch { return {}; }
  }
  const duration = (file) => new Promise((done) => {
    const probe = new Audio(), url = URL.createObjectURL(file);
    let over = false;
    const finish = (seconds) => { if (over) return; over = true; URL.revokeObjectURL(url); probe.removeAttribute("src"); done(Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds * 1000) : 0); };
    probe.preload = "metadata";
    probe.onloadedmetadata = () => finish(probe.duration);
    probe.onerror = () => finish(0);
    setTimeout(() => finish(0), 15000);
    probe.src = url;
  });
  // A cover: cut to a square from the middle and drawn at 400x400 as a JPEG.
  async function square(blob) {
    const url = URL.createObjectURL(blob);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const side = Math.min(image.naturalWidth, image.naturalHeight), canvas = el("canvas", { width: 400, height: 400 }), draw = canvas.getContext("2d");
      draw.imageSmoothingQuality = "high";
      draw.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, 400, 400);
      return await new Promise((done) => canvas.toBlob(done, "image/jpeg", 0.88));
    } catch { return null; } finally { URL.revokeObjectURL(url); }
  }
  const choose = (accept, run, multiple = false) => { const input = el("input", { type: "file", accept, multiple, className: "file" }); input.addEventListener("change", () => { if (input.files.length) run(multiple ? [...input.files] : input.files[0]); input.remove(); }); document.body.append(input); input.click(); };

  // ---- The playlist: which track a recording is of ----
  const tracks = match.prepare(playlist), byId = new Map(playlist.map((track) => [track.id, track])), number = new Map(playlist.map((track, i) => [track.id, i + 1]));
  const small = (track) => (track?.cover ? track.cover.replace("/200x200", "/100x100") : "");
  const named = (track) => (track.artists ? `${track.title} — ${track.artists}` : track.title);
  // Who has a track: a recording on the site (its id) or a file in the queue (the item), with its title.
  function holders() {
    const map = new Map();
    for (const row of list) if (row.track) map.set(row.track, { owner: row.id, title: row.title });
    for (const item of queue) if (item.track && !item.problem && !map.has(item.track)) map.set(item.track, { owner: item, title: item.title });
    return map;
  }
  const holderOf = (track, self) => { const one = holders().get(track); return one && one.owner !== self ? one.title : ""; };
  const thumb = (track, lazy = false) => { const img = el("img", { className: "mini", alt: "", loading: lazy ? "lazy" : "eager", referrerPolicy: "no-referrer" }); const src = small(track); if (src) img.src = src; else img.classList.add("none"); return img; };
  let picking = null, query = ""; // the recording or file whose picker is open, and what was typed in it
  // The list of tracks to pick from: search, the tracks with the one that is chosen marked and the taken ones said, "none".
  function picker(self, current, pick) {
    const input = el("input", { type: "search", value: query, placeholder: "Название или исполнитель", ariaLabel: "Найти трек в плейлисте" });
    const options = el("ol", { className: "options" });
    const fill = () => {
      query = input.value;
      const found = match.search(input.value, tracks);
      options.replaceChildren(...found.slice(0, 60).map((track) => {
        const other = holderOf(track.id, self);
        const option = el("button", { type: "button", className: `option${track.id === current ? " on" : ""}` }, thumb(track, true),
          el("span", { className: "what" }, el("b", { textContent: `${number.get(track.id)}. ${track.title}` }), el("span", { className: "muted", textContent: [track.artists, other && `уже есть: «${other}»`].filter(Boolean).join(" · ") })));
        option.addEventListener("click", () => pick(track, other, option));
        return el("li", {}, option);
      }), ...[found.length > 60 ? el("li", { className: "muted", textContent: `И ещё ${found.length - 60}: уточните поиск.` }) : null, found.length ? null : el("li", { className: "muted", textContent: "Такого трека в плейлисте нет." })].filter(Boolean));
    };
    input.addEventListener("input", fill);
    fill();
    const none = el("button", { type: "button", textContent: "Без пары" }), close = el("button", { type: "button", textContent: "Закрыть" });
    none.addEventListener("click", () => pick(null, "", none));
    close.addEventListener("click", () => { picking = null; query = ""; redrawPicker(); });
    if (matchMedia("(pointer: fine)").matches) requestAnimationFrame(() => input.focus());
    return el("div", { className: "picker" }, input, options, el("div", { className: "row" }, current ? none : null, close));
  }
  let redrawPicker = () => {};
  // The line under a recording or a file: its track, or none with the closest ones to take at a press, and the picker.
  function pairLine(self, current, guess, pick) {
    const box = el("div", { className: "pair" }), track = current && byId.get(current);
    const open = el("button", { type: "button", className: "link", textContent: current ? "Сменить" : "Выбрать трек" });
    open.addEventListener("click", () => { picking = picking === self ? null : self; query = ""; redrawPicker(); });
    if (track) box.append(el("div", { className: "thing" }, thumb(track), el("div", { className: "what" }, el("span", { className: "muted", textContent: `№ ${number.get(track.id)} в плейлисте` }), el("b", { textContent: named(track) })), open));
    else {
      const offers = (guess?.suggestions ?? []).filter(({ id }) => byId.has(id));
      // Why there is none: the track is someone else's, or several tracks fit as well (one name, no artist to tell them apart).
      const lines = [current ? "Этого трека в плейлисте больше нет." : "Пары в плейлисте нет."];
      if (guess?.taken) lines.push(`Похоже на «${byId.get(guess.taken)?.title}», но у него уже есть запись «${holderOf(guess.taken, self)}». Чтобы пара перешла сюда, выберите трек.`);
      else if (offers.filter(({ score }) => score >= match.SURE).length > 1) lines.push("Подходят несколько треков с таким названием: выберите нужный.");
      box.append(el("div", { className: "thing" }, el("p", { className: "muted what", textContent: lines.join(" ") }), open));
      if (offers.length) {
        box.append(el("p", { className: "muted", textContent: "Похоже на:" }), el("div", { className: "offers" }, ...offers.map(({ id, score }) => {
          const b = el("button", { type: "button" }, thumb(byId.get(id)), el("span", { textContent: `${named(byId.get(id))} · ${Math.round(score * 100)} %` }));
          b.addEventListener("click", () => pick(byId.get(id), holderOf(id, self), b));
          return b;
        })));
      }
    }
    if (picking === self) box.append(picker(self, current, pick));
    return box;
  }

  // ---- Files picked, before and while they go ----
  const queue = [];
  const paint = (img, blob) => { if (img.dataset.url) URL.revokeObjectURL(img.dataset.url); img.dataset.url = blob ? URL.createObjectURL(blob) : ""; if (blob) img.src = img.dataset.url; else img.removeAttribute("src"); img.hidden = !blob; };
  // Files are read one at a time, so that fifty of them do not take the phone's memory at once; each card shows at once.
  let reading = Promise.resolve();
  function add(file) {
    // named: the title the file name gives. A title from the name follows the pair (the track's title) until one is typed;
    // one from the tags stays.
    const named = file.name.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").trim();
    const item = { file, type: "", named, title: named, typed: false, tagged: false, artist: "", ms: 0, cover: null, state: "reading", track: null, chosen: false, move: false };
    queue.push(item);
    draw(item);
    item.read = reading = reading.then(() => fill(item)).catch(() => { item.state = "ready"; draw(item); });
  }
  async function fill(item) {
    const { file } = item;
    item.type = kind(await read(file, 0, 12));
    item.problem = !item.type ? "Это не аудиофайл: подойдут MP3, M4A, AAC, OGG, Opus, FLAC и WAV." : file.size > largest ? `Файл ${megabytes(file.size)}, а сайт принимает до 60 МБ. Сожмите его в MP3 или M4A.` : "";
    if (!item.problem && queue.includes(item)) {
      const [found, ms] = await Promise.all([tags(file, item.type), duration(file)]);
      item.ms = ms || found.ms || 0; // the browser's own measure first; the file's header where it cannot play the file
      if (found.title) { item.title = found.title.slice(0, 200); item.tagged = true; }
      if (found.artist) item.artist = found.artist.slice(0, 200);
      if (found.picture) item.cover = await square(found.picture);
    }
    item.state = "ready";
    guessAll();
    draw(item);
  }
  // The pairs of the files that were not given one by hand, in the order of the queue: an earlier file takes a track first.
  function guessAll() {
    const open = queue.filter((item) => !item.chosen && !item.problem && item.state !== "reading");
    for (const item of open) item.track = null;
    for (const item of open) {
      item.guess = match.best({ title: given(item), artist: item.artist }, tracks, { taken: new Map([...holders()].map(([track, one]) => [track, one.owner])), self: item });
      item.track = item.guess.id;
    }
    for (const item of queue) { follow(item); drawPair(item); }
  }
  // What the file calls itself: the typed title, the tags' one, or the name of the file.
  const given = (item) => ((item.typed || item.tagged) && item.title.trim()) || item.named;
  function follow(item) {
    const track = item.track && byId.get(item.track);
    if (item.field) item.field.placeholder = track ? track.title : "Название";
    if (item.typed || item.tagged) return;
    item.title = track ? track.title : item.named;
    if (item.field && item.field.value !== item.title) item.field.value = item.title;
  }
  // The same file on the site already: of the same size, and of the same name or the track this one is sure of.
  const twin = (item) => list.find((row) => row.bytes === item.file.size && (match.fold(row.title) === match.fold(given(item)) || (item.guess?.taken && row.track === item.guess.taken)));
  let later = 0;
  const soon = () => { clearTimeout(later); later = setTimeout(guessAll, 300); };
  function drawPair(item) {
    if (!item.pair) return;
    const note = item.move && item.track && holderOf(item.track, item) ? el("p", { className: "bad", textContent: `У этого трека уже есть запись «${holderOf(item.track, item)}»: при загрузке пара перейдёт к новой.` }) : null;
    const same = item.problem || item.state === "reading" ? null : twin(item);
    item.pair.replaceChildren(...(item.problem || item.state === "reading" ? [] : [pairLine(item, item.track, item.chosen ? null : item.guess, (track, other) => {
      item.track = track?.id ?? null; item.chosen = true; item.move = Boolean(track && other); picking = null; query = ""; guessAll();
    }), note, same ? el("p", { className: "bad", textContent: `Такой же файл уже есть на сайте: «${same.title}». Если он не нужен второй раз, уберите его отсюда.` }) : null].filter(Boolean)));
  }
  function draw(item) {
    const card = item.card ?? (item.card = el("div", { className: "card" }));
    const pic = el("button", { type: "button", className: "art", title: "Обложка" }), img = el("img", { alt: "" });
    pic.append(img, el("span", {}, el("b", { textContent: "+" }), "обложка"));
    paint(img, item.cover);
    pic.lastChild.hidden = Boolean(item.cover);
    pic.classList.toggle("has", Boolean(item.cover));
    pic.addEventListener("click", () => choose("image/*", async (file) => { const cover = await square(file); if (cover) { item.cover = cover; draw(item); } else tell("Эту картинку не получилось открыть."); }));
    const title = item.field = el("input", { value: item.title, placeholder: "Название", maxLength: 200, ariaLabel: "Название" });
    const artist = el("input", { value: item.artist, placeholder: "Исполнитель", maxLength: 200, ariaLabel: "Исполнитель" });
    title.addEventListener("input", () => { item.title = title.value; item.typed = true; soon(); });
    artist.addEventListener("input", () => { item.artist = artist.value; soon(); });
    const facts = item.state === "reading" ? "Читаю файл…" : [clock(item.ms), megabytes(item.file.size), NAMES[item.type]].filter(Boolean).join(" · ");
    const remove = el("button", { type: "button", textContent: "Убрать" });
    remove.addEventListener("click", () => { const at = queue.indexOf(item); if (at >= 0) queue.splice(at, 1); card.remove(); guessAll(); buttons(); });
    const busy = item.state === "sending", plain = item.problem || item.state === "reading";
    item.pair = el("div");
    card.replaceChildren(...[
      el("div", { className: "thing" }, plain ? null : pic, el("div", { className: "fields" }, el("b", { textContent: item.file.name }), plain ? null : title, plain ? null : artist)),
      el("p", { className: "muted", textContent: facts }),
      item.type === "audio/wav" && !item.problem ? el("p", { className: "muted", textContent: "WAV большой: в MP3 или M4A тот же трек займёт в 5–10 раз меньше и быстрее загрузится у слушателей." }) : null,
      item.pair,
      item.problem || item.error ? el("p", { className: "bad", textContent: item.problem || item.error }) : null,
      busy ? el("div", { className: "bar" }, item.bar = el("span")) : null,
      busy ? null : el("div", { className: "row" }, remove)
    ].filter(Boolean));
    for (const input of card.querySelectorAll("input, button")) input.disabled = busy;
    follow(item);
    drawPair(item);
    if (!card.isConnected) $("queue").append(card);
    buttons();
  }
  let running = false;
  const waiting = () => queue.filter((item) => !item.problem && item.state !== "sending");
  function buttons() {
    const count = waiting().length, go = $("send");
    go.hidden = !count || !ready;
    go.disabled = running;
    go.textContent = running ? "Загружается…" : count > 1 ? `Загрузить (${count})` : "Загрузить";
  }
  // One file after another; one that fails keeps its card and its reason, and the rest go on. At the end, what came of it.
  async function upload() {
    if (running) return;
    running = true;
    tell("", false);
    const tried = new Set(), sent = [], failed = [], going = $("going");
    buttons();
    for (;;) {
      const item = queue.find((one) => !one.problem && !tried.has(one));
      if (!item) break;
      tried.add(item);
      await item.read; // its tags and its pair first
      if (!queue.includes(item) || item.problem) continue;
      if (!item.title.trim()) item.title = byId.get(item.track)?.title ?? item.named;
      item.state = "sending"; item.error = "";
      going.hidden = false;
      going.textContent = `Загружается ${tried.size} из ${tried.size + queue.filter((one) => !one.problem && !tried.has(one)).length}: «${item.title}»`;
      draw(item);
      const answer = await send("upload", { body: item.file, meta: { title: item.title, artist: item.artist, ms: item.ms, track: item.track, move: item.move }, progress: (part) => { item.bar.style.width = `${Math.round(part * 100)}%`; } });
      if (answer.error) { item.state = "ready"; item.error = answer.error; failed.push(item); draw(item); continue; }
      let after = answer.data;
      if (item.cover) {
        const covered = await send("cover", { id: answer.data.id, body: item.cover });
        if (covered.error) item.coverError = covered.error; else after = covered.data;
      }
      // taken: its track had a recording, so it came without a pair; the page knew it already (no track sent) or the server
      // found it (another page took the track meanwhile).
      sent.push({ title: item.title, linked: answer.data.linked, taken: answer.data.taken || (!item.chosen && !item.track && Boolean(item.guess?.taken)), cover: item.coverError });
      queue.splice(queue.indexOf(item), 1);
      paint(item.card.querySelector("img") ?? el("img"), null);
      item.card.remove();
      show(after);
      guessAll();
    }
    running = false;
    going.hidden = true;
    buttons();
    if (!sent.length && !failed.length) return;
    const linked = sent.filter((one) => one.linked).length, words = [];
    words.push(failed.length ? `Загружено ${sent.length} из ${sent.length + failed.length}.` : `Загружено: ${sent.length}.`);
    if (sent.length) words.push(`С парой в плейлисте: ${linked}, без пары: ${sent.length - linked}.`);
    const taken = sent.filter((one) => one.taken);
    if (taken.length) words.push(`${taken.length === 1 ? `«${taken[0].title}» без пары: у её трека уже есть запись.` : `Без пары, потому что у их треков уже есть записи: ${taken.map((one) => `«${one.title}»`).join(", ")}.`} Пару можно перенести в карточке записи, а лишнюю запись удалить.`);
    const covers = sent.filter((one) => one.cover);
    if (covers.length) words.push(`Без обложки остались: ${covers.map((one) => `«${one.title}»`).join(", ")}.`);
    if (failed.length) words.push(`Не загрузились: ${failed.map((one) => `«${one.title}»`).join(", ")}. Причина в карточке, «Загрузить» попробует ещё раз.`);
    tell(words.join(" "), failed.length > 0, true);
  }
  $("send").addEventListener("click", upload);
  $("files").addEventListener("change", (event) => { const files = [...event.target.files]; event.target.value = ""; for (const file of files) add(file); });

  // ---- What is on the site ----
  const pictures = new Map(); // cover address -> a blob URL of it
  async function cover(img, row) {
    if (!pictures.has(row.cover)) pictures.set(row.cover, send("picture", { id: row.id }).then(({ data }) => (data ? URL.createObjectURL(data) : "")));
    const url = await pictures.get(row.cover);
    if (url) img.src = url;
  }
  async function change(op, json, button) {
    if (button) button.disabled = true;
    const sent = await send(op, { json });
    if (button) button.disabled = false;
    if (sent.error) { tell(sent.error); return sent; }
    tell("", false);
    show(sent.data);
    return sent;
  }
  function move(id, to) {
    const ids = list.map((row) => row.id), from = ids.indexOf(id);
    ids.splice(from, 1);
    ids.splice(Math.max(0, Math.min(ids.length, to)), 0, id);
    if (ids.join() !== list.map((row) => row.id).join()) change("order", { ids });
  }
  // A track for a recording on the site; one that has another recording asks again on the button that was pressed.
  async function link(one, track, other, button) {
    picking = null; query = "";
    if (track && other && button.dataset.sure !== "1") {
      button.dataset.sure = "1";
      button.classList.add("sure");
      button.replaceChildren(el("span", { textContent: `У этого трека уже есть «${other}». Нажмите ещё раз, чтобы перенести пару сюда.` }));
      picking = one.id;
      return;
    }
    await change("link", { id: one.id, track: track?.id ?? null, move: Boolean(track && other) }, button);
  }
  // Pairs for the recordings that have none, found the same way as for new files.
  async function rematch(button) {
    const taken = new Map(list.filter((row) => row.track).map((row) => [row.track, row.id])), pairs = [];
    for (const row of list.filter((one) => !one.track)) {
      const found = match.best({ title: row.title, artist: row.artist }, tracks, { taken });
      if (found.id) { pairs.push([row.id, found.id]); taken.set(found.id, row.id); }
    }
    const bare = list.filter((one) => !one.track).length;
    if (!pairs.length) { tell(`Для ${bare === 1 ? "записи без пары" : `${bare} записей без пары`} новых пар не нашлось. Трек можно выбрать в карточке.`, true, true); return; }
    const sent = await change("match", { pairs }, button);
    if (!sent.error) tell(`Нашлись пары: ${sent.data.linked}. Без пары осталось: ${list.filter((one) => !one.track).length}.`, false, true);
  }
  const drags = matchMedia("(pointer: fine)").matches;
  let dragged = null;
  function show(next) {
    ({ list, hand } = Array.isArray(next) ? { list: next, hand } : next);
    const visible = list.filter((row) => !row.hidden).length, bare = list.filter((row) => !row.track).length;
    $("count").textContent = list.length ? `На сайте ${visible} из ${list.length}` : "На сайте";
    $("list").replaceChildren(...(list.length ? list.map(row) : [el("li", { className: "muted", textContent: "Пока ничего. Загруженные записи появятся здесь и в плеере музыкальной комнаты." })]));
    // The order and the pairs: what they are and the buttons that change them.
    const sort = el("button", { type: "button", textContent: "Как в плейлисте" }), again = el("button", { type: "button", textContent: `Подобрать пары (без пары: ${bare})` });
    sort.addEventListener("click", () => change("sort", {}, sort));
    again.addEventListener("click", () => rematch(again));
    $("tools").replaceChildren(...[el("p", { className: "muted", textContent: hand ? "Порядок задан вручную." : "Порядок как в плейлисте; записи без пары в конце." }), hand ? sort : null, bare && playlist.length ? again : null].filter(Boolean));
    $("tools").hidden = list.length < 1;
    // What is left to record.
    const left = match.remaining(list, playlist);
    $("left").hidden = !playlist.length;
    $("left-count").textContent = `Осталось записать: ${left.length} из ${playlist.length}`;
    $("left-list").replaceChildren(...left.map((track) => el("li", {}, el("span", { textContent: `${number.get(track.id)}. ${named(track)}` }))));
  }
  function row(one, i) {
    const track = one.track && byId.get(one.track);
    const img = one.cover ? el("img", { className: "art", alt: "" }) : track?.cover ? el("img", { className: "art", alt: "", src: small(track), referrerPolicy: "no-referrer" }) : el("span", { className: "art", textContent: "♪" });
    if (one.cover) cover(img, one);
    const up = el("button", { type: "button", textContent: "↑", ariaLabel: "Выше", disabled: i === 0 }), down = el("button", { type: "button", textContent: "↓", ariaLabel: "Ниже", disabled: i === list.length - 1 });
    up.addEventListener("click", () => move(one.id, i - 1));
    down.addEventListener("click", () => move(one.id, i + 1));
    const facts = [one.artist, clock(one.ms), megabytes(one.bytes)].filter(Boolean).join(" · ");
    const what = el("div", { className: "what" }, el("b", { textContent: one.title }), el("span", { className: "muted", textContent: facts }), one.hidden ? el("span", { className: "mark", textContent: "скрыта с сайта" }) : null);
    const edit = el("button", { type: "button", textContent: open === one.id ? "Свернуть" : "Изменить" });
    edit.addEventListener("click", () => { open = open === one.id ? null : one.id; show({ list, hand }); });
    const hide = el("button", { type: "button", textContent: one.hidden ? "Показать на сайте" : "Скрыть с сайта" });
    hide.addEventListener("click", () => change("hide", { id: one.id, hidden: !one.hidden }, hide));
    const guess = one.track ? null : match.best({ title: one.title, artist: one.artist }, tracks, { taken: new Map(list.filter((r) => r.track).map((r) => [r.track, r.id])), self: one.id });
    const card = el("div", { className: `card track${one.hidden ? " off" : ""}` }, el("div", { className: "thing" }, img, what, el("div", { className: "step" }, up, down)),
      playlist.length ? pairLine(one.id, one.track, guess, (picked, other, button) => link(one, picked, other, button)) : null, el("div", { className: "row" }, edit, hide));
    if (open === one.id) card.append(editing(one));
    const item = el("li", {}, card);
    if (drags) {
      card.draggable = true;
      card.addEventListener("dragstart", (event) => { dragged = one.id; card.classList.add("drag"); event.dataTransfer.effectAllowed = "move"; });
      card.addEventListener("dragend", () => { dragged = null; card.classList.remove("drag"); });
      card.addEventListener("dragover", (event) => { if (dragged === null || dragged === one.id) return; event.preventDefault(); card.classList.add("over"); });
      card.addEventListener("dragleave", () => card.classList.remove("over"));
      card.addEventListener("drop", (event) => { event.preventDefault(); card.classList.remove("over"); const from = list.findIndex((r) => r.id === dragged); if (from >= 0) move(dragged, from < i ? i - 1 : i); });
    }
    return item;
  }
  redrawPicker = () => { show({ list, hand }); for (const item of queue) drawPair(item); };
  function editing(one) {
    const track = one.track && byId.get(one.track);
    const title = el("input", { value: one.title, maxLength: 200, id: `t${one.id}`, placeholder: track ? track.title : "" }), artist = el("input", { value: one.artist, maxLength: 200, id: `a${one.id}` });
    const save = el("button", { type: "button", className: "go", textContent: "Сохранить" });
    save.addEventListener("click", async () => { if (!(await change("edit", { id: one.id, title: title.value, artist: artist.value }, save)).error) { open = null; show({ list, hand }); } });
    const picture = el("button", { type: "button", textContent: one.cover ? "Другая обложка" : "Добавить обложку" });
    picture.addEventListener("click", () => choose("image/*", async (file) => {
      const blob = await square(file);
      if (!blob) { tell("Эту картинку не получилось открыть."); return; }
      picture.disabled = true;
      const sent = await send("cover", { id: one.id, body: blob });
      picture.disabled = false;
      if (sent.error) tell(sent.error); else show(sent.data);
    }));
    const bare = one.cover ? el("button", { type: "button", textContent: "Убрать обложку" }) : null;
    bare?.addEventListener("click", () => change("uncover", { id: one.id }, bare));
    const bar = el("span"), progress = el("div", { className: "bar", hidden: true }, bar);
    const swap = el("button", { type: "button", textContent: "Заменить файл" });
    swap.addEventListener("click", () => choose($("files").accept, async (file) => {
      const type = kind(await read(file, 0, 12));
      if (!type) { tell("Это не аудиофайл: подойдут MP3, M4A, AAC, OGG, Opus, FLAC и WAV."); return; }
      if (file.size > largest) { tell(`Файл ${megabytes(file.size)}, а сайт принимает до 60 МБ.`); return; }
      swap.disabled = true; progress.hidden = false;
      const sent = await send("replace", { id: one.id, body: file, meta: { ms: (await duration(file)) || (await tags(file, type)).ms || 0 }, progress: (part) => { bar.style.width = `${Math.round(part * 100)}%`; } });
      swap.disabled = false; progress.hidden = true;
      if (sent.error) tell(sent.error); else { tell(`Файл «${one.title}» заменён.`, false); show(sent.data); }
    }));
    // Asked again on the button itself, not in a line at the bottom, which would lie over it on a phone: confirm() is
    // answered "no" without a word by some in-app browsers.
    const remove = el("button", { type: "button", className: "bad", textContent: "Удалить" });
    let sure = 0;
    remove.addEventListener("click", () => {
      if (sure) { clearTimeout(sure); sure = 0; change("delete", { id: one.id }, remove); return; }
      remove.textContent = "Удалить насовсем?"; remove.classList.add("sure");
      sure = setTimeout(() => { sure = 0; remove.textContent = "Удалить"; remove.classList.remove("sure"); }, 6000);
    });
    return el("div", { className: "edit" },
      el("label", { htmlFor: title.id, textContent: "Название" }), title, track ? el("p", { className: "muted", textContent: "Пустое название — как у трека в плейлисте." }) : null,
      el("label", { htmlFor: artist.id, textContent: "Исполнитель" }), artist,
      el("div", { className: "row" }, save, picture, bare, swap, remove), progress);
  }
  show({ list, hand });
  buttons();
  if (!ready) $("files").disabled = true;
}
