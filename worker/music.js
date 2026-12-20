// The owner's own recordings, played in full in the music room (src/radio.js, the tab «Мои записи»). He uploads them on a
// signed page, /admin/music; the files lie in R2 (MUSIC, the bucket akasymov-music), what is known of them in D1 (recordings).
//   GET /api/music                   -> [{ id, title, artist, ms, type, src, cover }], the visible ones in order; src and cover
//                                       carry the version of the file, so a replaced file is fetched again; cover: null without one
//   GET /api/music/<id>?v=<version>  -> the audio, with Range (206); hidden, deleted or unknown: 404
//   GET /api/music/<id>/cover?v=…    -> the picture, 400x400
// The page changes things only with POSTs to its own signed address (admin.js checks the signature before anything is read);
// the header X-Music says what:
//   upload  (body: the file; X-Meta: {title, artist, ms})  -> { id, list }   replace (X-Id, X-Meta: {ms}) -> { list }
//   cover   (X-Id, body: the picture)                      -> { list }        picture (X-Id) -> the picture, hidden ones too
//   edit {id, title, artist}, hide {id, hidden}, order {ids}, uncover {id}, delete {id}  (JSON bodies)  -> { list }
// Files go into R2 as they come, not into memory; what a file is, is told by its first bytes, never by its name.
import { escape, tables } from "./admin.js";

export const LARGEST = 60 * 1024 * 1024; // the Worker takes bodies up to 100 MB on the free plan; a file must fit with room to spare
const PICTURE = 2 * 1024 * 1024, NOTE = 64 * 1024; // a cover (the page sends 400x400 JPEGs of about 50 KB), a JSON body
const LONGEST = 200; // characters of a title or a name
const YEAR = 365 * 24 * 3600;
export const RECORDINGS = [
  `CREATE TABLE IF NOT EXISTS recordings (
    id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, artist TEXT NOT NULL DEFAULT '', ms INTEGER NOT NULL DEFAULT 0,
    bytes INTEGER NOT NULL, type TEXT NOT NULL, file TEXT NOT NULL, cover TEXT, position INTEGER NOT NULL,
    hidden INTEGER NOT NULL DEFAULT 0, added INTEGER NOT NULL)`,
  "CREATE INDEX IF NOT EXISTS recordings_position ON recordings (hidden, position)"
];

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
const shown = (row) => ({
  id: row.id, title: row.title, artist: row.artist, ms: row.ms, type: row.type,
  src: `/api/music/${row.id}?v=${version(row.file)}`, cover: row.cover ? `/api/music/${row.id}/cover?v=${version(row.cover)}` : null
});

export async function music(request, env) {
  if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  const url = new URL(request.url);
  if (url.pathname === "/api/music") {
    let rows = [];
    if (env.DB && env.MUSIC) {
      await tables(env, RECORDINGS);
      ({ results: rows } = await env.DB.prepare("SELECT * FROM recordings WHERE hidden = 0 ORDER BY position, id").all());
    }
    return Response.json(rows.map(shown), { headers: { "Cache-Control": "public, max-age=60", "X-Content-Type-Options": "nosniff" } });
  }
  const [, id, cover] = /^\/api\/music\/(\d{1,9})(\/cover)?$/.exec(url.pathname) ?? [];
  if (!id || !env.DB || !env.MUSIC) return nothing();
  await tables(env, RECORDINGS);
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
  bad: [400, "Сайт не понял запрос. Обновите страницу."]
};
const wrong = (code) => reply({ error: code, text: WRONG[code][1] }, WRONG[code][0]);
const line = (text) => String(text ?? "").normalize("NFC").replace(/[\p{Cc}\p{Cf}]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, LONGEST).trim();
const length = (ms) => (Number.isSafeInteger(ms) && ms > 0 && ms < 24 * 3600 * 1000 ? ms : 0);
const key = (folder) => `${folder}/${btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(9)))).replace(/\+/g, "-").replace(/\//g, "_")}`;

/** Everything, hidden ones too, as the page lists it. */
export async function everything(env) {
  const { results } = await env.DB.prepare("SELECT * FROM recordings ORDER BY position, id").all();
  return results.map((row) => ({ ...shown(row), bytes: row.bytes, hidden: Boolean(row.hidden), added: row.added }));
}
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
  async upload(env, request) {
    const about = meta(request), title = line(about?.title);
    if (!title) return wrong("title");
    const put = await store(env, request, "audio", LARGEST, kind);
    if (put.error) return wrong(put.error);
    try {
      const row = await env.DB.prepare(`INSERT INTO recordings (title, artist, ms, bytes, type, file, position, added)
        VALUES (?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(position), 0) + 1 FROM recordings), ?) RETURNING id`)
        .bind(title, line(about.artist), length(about.ms), put.bytes, put.type, put.key, Date.now()).first();
      return reply({ id: row.id, list: await everything(env) });
    } catch (error) { await env.MUSIC.delete(put.key); throw error; }
  },
  async replace(env, request) {
    const row = await find(env, idOf(request));
    if (!row) return wrong("nobody");
    const put = await store(env, request, "audio", LARGEST, kind);
    if (put.error) return wrong(put.error);
    const after = await env.DB.prepare("UPDATE recordings SET file = ?, type = ?, bytes = ?, ms = ? WHERE id = ? RETURNING id")
      .bind(put.key, put.type, put.bytes, length(meta(request)?.ms), row.id).first();
    await env.MUSIC.delete(after ? row.file : put.key); // deleted meanwhile: the new file goes too
    return after ? reply({ list: await everything(env) }) : wrong("nobody");
  },
  async cover(env, request) {
    const row = await find(env, idOf(request));
    if (!row) return wrong("nobody");
    const put = await store(env, request, "covers", PICTURE, drawing);
    if (put.error) return wrong(put.error);
    const after = await env.DB.prepare("UPDATE recordings SET cover = ? WHERE id = ? RETURNING id").bind(put.key, row.id).first();
    if (!after) { await env.MUSIC.delete(put.key); return wrong("nobody"); }
    if (row.cover) await env.MUSIC.delete(row.cover);
    return reply({ list: await everything(env) });
  },
  // The page shows the covers of hidden recordings too, which the public address does not give.
  async picture(env, request) {
    const row = await find(env, idOf(request)), object = row?.cover ? await env.MUSIC.get(row.cover) : null;
    if (!object) return wrong("nobody");
    return new Response(object.body, { headers: { "Content-Type": object.httpMetadata?.contentType ?? "image/jpeg", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
  },
  async edit(env, request) {
    const data = await json(request);
    if (!data) return wrong("bad");
    const row = await find(env, data.id), title = line(data.title);
    if (!row) return wrong("nobody");
    if (!title) return wrong("title");
    await env.DB.prepare("UPDATE recordings SET title = ?, artist = ? WHERE id = ?").bind(title, line(data.artist), row.id).run();
    return reply({ list: await everything(env) });
  },
  async hide(env, request) {
    const data = await json(request), row = data && await find(env, data.id);
    if (!data || typeof data.hidden !== "boolean") return wrong("bad");
    if (!row) return wrong("nobody");
    await env.DB.prepare("UPDATE recordings SET hidden = ? WHERE id = ?").bind(data.hidden ? 1 : 0, row.id).run();
    return reply({ list: await everything(env) });
  },
  // ids: the new order; recordings it leaves out follow in their old order.
  async order(env, request) {
    const data = await json(request), ids = data?.ids;
    if (!Array.isArray(ids) || ids.length > 1000 || !ids.every((id) => Number.isSafeInteger(id))) return wrong("bad");
    const { results } = await env.DB.prepare("SELECT id FROM recordings ORDER BY position, id").all();
    const known = new Set(results.map(({ id }) => id)), first = [...new Set(ids)].filter((id) => known.has(id));
    const all = [...first, ...results.map(({ id }) => id).filter((id) => !first.includes(id))];
    if (all.length) await env.DB.batch(all.map((id, i) => env.DB.prepare("UPDATE recordings SET position = ? WHERE id = ?").bind(i + 1, id)));
    return reply({ list: await everything(env) });
  },
  async uncover(env, request) {
    const data = await json(request), row = data && await find(env, data.id);
    if (!data) return wrong("bad");
    if (!row) return wrong("nobody");
    if (row.cover) {
      await env.DB.prepare("UPDATE recordings SET cover = NULL WHERE id = ?").bind(row.id).run();
      await env.MUSIC.delete(row.cover);
    }
    return reply({ list: await everything(env) });
  },
  async delete(env, request) {
    const data = await json(request);
    if (!data) return wrong("bad");
    const row = Number.isSafeInteger(data.id) ? await env.DB.prepare("DELETE FROM recordings WHERE id = ? RETURNING file, cover").bind(data.id).first() : null;
    if (!row) return wrong("nobody");
    await env.MUSIC.delete([row.file, row.cover].filter(Boolean));
    return reply({ list: await everything(env) });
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
.file { display: none; }
.said { position: fixed; left: 12px; right: 12px; bottom: max(12px, env(safe-area-inset-bottom)); z-index: 2; max-width: 32rem; margin: 0 auto; padding: 12px 14px; border-radius: 12px; background: var(--card); border: 1px solid currentColor; box-shadow: 0 6px 24px rgba(0, 0, 0, 0.25); cursor: pointer; }
</style>`;

export const pages = {
  music: {
    async show(env) {
      const list = env.DB && env.MUSIC ? (await tables(env, RECORDINGS), await everything(env)) : [];
      const data = JSON.stringify({ list, largest: LARGEST, ready: Boolean(env.DB && env.MUSIC) }).replace(/</g, "\\u003c");
      return {
        title: "Мои записи",
        body: STYLE
          + `<p class="card">Загружайте только свои записи или те, на которые у вас есть права.</p>`
          + (env.MUSIC ? "" : `<p class="card bad">${escape(WRONG.storage[1])}</p>`)
          + `<label class="pick">Выбрать файлы<input id="files" type="file" multiple accept="${FORMATS}"></label>`
          + `<p class="muted">MP3, M4A, AAC, OGG, Opus или FLAC, до 60 МБ каждый. WAV тоже можно, но он большой: тот же трек в MP3 или M4A меньше в 5–10 раз. Название, исполнитель и обложка берутся из файла, всё можно поправить.</p>`
          + `<div id="queue"></div><button id="send" type="button" hidden>Загрузить</button><p id="said" role="status" hidden></p>`
          + `<h2 id="count">На сайте</h2><ul id="list"></ul>`
          + `<noscript><p class="card bad">Страница работает только с JavaScript.</p></noscript>`,
        script: `(${page})(${data});`,
        allow: "img-src 'self' blob:; media-src blob:; connect-src 'self'"
      };
    },
    async take(env, signed, request) {
      const op = request.headers.get("X-Music");
      if (!Object.hasOwn(OPS, op ?? "")) return wrong("op");
      if (!env.DB || !env.MUSIC) return wrong("storage");
      await tables(env, RECORDINGS);
      return OPS[op](env, request);
    }
  }
};

// What runs on the page, in the owner's browser. It is sent as its own text (page.toString()), so it uses nothing from this
// file: only its argument and what a browser has.
function page({ list, largest, ready }) {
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
        done({ error: data?.text ?? LINK[xhr.status] ?? `Сайт ответил ${xhr.status}. Попробуйте ещё раз.` });
      };
      xhr.onerror = () => done({ error: LINK[0] });
      xhr.send(json ? JSON.stringify(json) : body ?? null);
    });
  }
  // What went wrong, or right, in a line that stays at the bottom of the screen, wherever the button was.
  const said = $("said");
  let fading = 0;
  const tell = (text, bad = true) => {
    said.textContent = text; said.className = `said ${bad ? "bad" : "good"}`; said.hidden = !text;
    clearTimeout(fading);
    if (text && !bad) fading = setTimeout(() => { said.hidden = true; }, 4000);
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

  // ---- Files picked, before and while they go ----
  const queue = [];
  const paint = (img, blob) => { if (img.dataset.url) URL.revokeObjectURL(img.dataset.url); img.dataset.url = blob ? URL.createObjectURL(blob) : ""; if (blob) img.src = img.dataset.url; else img.removeAttribute("src"); img.hidden = !blob; };
  async function add(file) {
    const head = await read(file, 0, 12), type = kind(head);
    const item = { file, type, title: file.name.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").trim(), artist: "", ms: 0, cover: null, state: "ready" };
    item.problem = !type ? "Это не аудиофайл: подойдут MP3, M4A, AAC, OGG, Opus, FLAC и WAV." : file.size > largest ? `Файл ${megabytes(file.size)}, а сайт принимает до 60 МБ. Сожмите его в MP3 или M4A.` : "";
    queue.push(item);
    draw(item);
    if (item.problem) return;
    const [found, ms] = await Promise.all([tags(file, type), duration(file)]);
    item.ms = ms || found.ms || 0; // the browser's own measure first; the file's header where it cannot play the file
    if (found.title) item.title = found.title.slice(0, 200);
    if (found.artist) item.artist = found.artist.slice(0, 200);
    if (found.picture) item.cover = await square(found.picture);
    draw(item);
  }
  function draw(item) {
    const card = item.card ?? (item.card = el("div", { className: "card" }));
    const pic = el("button", { type: "button", className: "art", title: "Обложка" }), img = el("img", { alt: "" });
    pic.append(img, el("span", {}, el("b", { textContent: "+" }), "обложка"));
    paint(img, item.cover);
    pic.lastChild.hidden = Boolean(item.cover);
    pic.classList.toggle("has", Boolean(item.cover));
    pic.addEventListener("click", () => choose("image/*", async (file) => { const cover = await square(file); if (cover) { item.cover = cover; draw(item); } else tell("Эту картинку не получилось открыть."); }));
    const title = el("input", { value: item.title, placeholder: "Название", maxLength: 200, ariaLabel: "Название" });
    const artist = el("input", { value: item.artist, placeholder: "Исполнитель", maxLength: 200, ariaLabel: "Исполнитель" });
    title.addEventListener("input", () => { item.title = title.value; });
    artist.addEventListener("input", () => { item.artist = artist.value; });
    const facts = [clock(item.ms), megabytes(item.file.size), NAMES[item.type]].filter(Boolean).join(" · ");
    const remove = el("button", { type: "button", textContent: "Убрать" });
    remove.addEventListener("click", () => { queue.splice(queue.indexOf(item), 1); card.remove(); buttons(); });
    const busy = item.state === "sending";
    card.replaceChildren(...[
      el("div", { className: "thing" }, item.problem ? null : pic, el("div", { className: "fields" }, el("b", { textContent: item.file.name }), item.problem ? null : title, item.problem ? null : artist)),
      el("p", { className: "muted", textContent: facts }),
      item.type === "audio/wav" && !item.problem ? el("p", { className: "muted", textContent: "WAV большой: в MP3 или M4A тот же трек займёт в 5–10 раз меньше и быстрее загрузится у слушателей." }) : null,
      item.problem || item.error ? el("p", { className: "bad", textContent: item.problem || item.error }) : null,
      busy ? el("div", { className: "bar" }, item.bar = el("span")) : null,
      busy ? null : el("div", { className: "row" }, remove)
    ].filter(Boolean));
    for (const input of card.querySelectorAll("input, button")) input.disabled = busy;
    if (!card.isConnected) $("queue").append(card);
    buttons();
  }
  const waiting = () => queue.filter((item) => !item.problem && item.state !== "sending");
  function buttons() {
    const count = waiting().length, go = $("send");
    go.hidden = !count || !ready;
    go.disabled = queue.some((item) => item.state === "sending");
    go.textContent = count > 1 ? `Загрузить (${count})` : "Загрузить";
  }
  async function upload() {
    tell("", false);
    for (const item of waiting()) {
      if (!item.title.trim()) item.title = item.file.name.replace(/\.[^.]+$/, "");
      item.state = "sending"; item.error = "";
      draw(item);
      const sent = await send("upload", { body: item.file, meta: { title: item.title, artist: item.artist, ms: item.ms }, progress: (part) => { item.bar.style.width = `${Math.round(part * 100)}%`; } });
      if (sent.error) { item.state = "ready"; item.error = sent.error; draw(item); continue; }
      let after = sent.data.list;
      if (item.cover) {
        const covered = await send("cover", { id: sent.data.id, body: item.cover });
        if (covered.error) tell(`«${item.title}» загружена, но обложка нет: ${covered.error}`); else after = covered.data.list;
      }
      queue.splice(queue.indexOf(item), 1);
      paint(item.card.querySelector("img") ?? el("img"), null);
      item.card.remove();
      show(after);
    }
    buttons();
  }
  $("send").addEventListener("click", upload);
  $("files").addEventListener("change", async (event) => { const files = [...event.target.files]; event.target.value = ""; for (const file of files) await add(file); });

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
    if (sent.error) { tell(sent.error); return false; }
    tell("", false);
    show(sent.data.list);
    return true;
  }
  function move(id, to) {
    const ids = list.map((row) => row.id), from = ids.indexOf(id);
    ids.splice(from, 1);
    ids.splice(Math.max(0, Math.min(ids.length, to)), 0, id);
    if (ids.join() !== list.map((row) => row.id).join()) change("order", { ids });
  }
  const drags = matchMedia("(pointer: fine)").matches;
  let dragged = null;
  function show(next) {
    list = next;
    const visible = list.filter((row) => !row.hidden).length;
    $("count").textContent = list.length ? `На сайте ${visible} из ${list.length}` : "На сайте";
    $("list").replaceChildren(...(list.length ? list.map(row) : [el("li", { className: "muted", textContent: "Пока ничего. Загруженные записи появятся здесь и в музыкальной комнате, на вкладке «Мои записи»." })]));
  }
  function row(one, i) {
    const img = one.cover ? el("img", { className: "art", alt: "" }) : el("span", { className: "art", textContent: "♪" });
    if (one.cover) cover(img, one);
    const up = el("button", { type: "button", textContent: "↑", ariaLabel: "Выше", disabled: i === 0 }), down = el("button", { type: "button", textContent: "↓", ariaLabel: "Ниже", disabled: i === list.length - 1 });
    up.addEventListener("click", () => move(one.id, i - 1));
    down.addEventListener("click", () => move(one.id, i + 1));
    const facts = [one.artist, clock(one.ms), megabytes(one.bytes)].filter(Boolean).join(" · ");
    const what = el("div", { className: "what" }, el("b", { textContent: one.title }), el("span", { className: "muted", textContent: facts }), one.hidden ? el("span", { className: "mark", textContent: "скрыта с сайта" }) : null);
    const edit = el("button", { type: "button", textContent: open === one.id ? "Свернуть" : "Изменить" });
    edit.addEventListener("click", () => { open = open === one.id ? null : one.id; show(list); });
    const hide = el("button", { type: "button", textContent: one.hidden ? "Показать на сайте" : "Скрыть с сайта" });
    hide.addEventListener("click", () => change("hide", { id: one.id, hidden: !one.hidden }, hide));
    const card = el("div", { className: `card track${one.hidden ? " off" : ""}` }, el("div", { className: "thing" }, img, what, el("div", { className: "step" }, up, down)), el("div", { className: "row" }, edit, hide));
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
  function editing(one) {
    const title = el("input", { value: one.title, maxLength: 200, id: `t${one.id}` }), artist = el("input", { value: one.artist, maxLength: 200, id: `a${one.id}` });
    const save = el("button", { type: "button", className: "go", textContent: "Сохранить" });
    save.addEventListener("click", async () => { if (await change("edit", { id: one.id, title: title.value, artist: artist.value }, save)) { open = null; show(list); } });
    const picture = el("button", { type: "button", textContent: one.cover ? "Другая обложка" : "Добавить обложку" });
    picture.addEventListener("click", () => choose("image/*", async (file) => {
      const blob = await square(file);
      if (!blob) { tell("Эту картинку не получилось открыть."); return; }
      picture.disabled = true;
      const sent = await send("cover", { id: one.id, body: blob });
      picture.disabled = false;
      if (sent.error) tell(sent.error); else show(sent.data.list);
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
      if (sent.error) tell(sent.error); else { tell(`Файл «${one.title}» заменён.`, false); show(sent.data.list); }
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
      el("label", { htmlFor: title.id, textContent: "Название" }), title, el("label", { htmlFor: artist.id, textContent: "Исполнитель" }), artist,
      el("div", { className: "row" }, save, picture, bare, swap, remove), progress);
  }
  show(list);
  buttons();
  if (!ready) $("files").disabled = true;
}
