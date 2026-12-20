// Tries the owner's own recordings (worker/music.js) in Node: the page /admin/music that uploads, edits, hides, orders and
// deletes them, and /api/music that lists and plays them. The database is SQLite in memory, R2 a stand-in in memory, nothing
// goes to the network. node work/check-worker.mjs runs these too.
// Usage: node work/check-music.mjs
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";
import { link } from "../worker/admin.js";
import worker from "../worker/index.js";
import { LARGEST, drawing, kind, span } from "../worker/music.js";

// The Workers runtime's stream of a known length, which R2 needs: it fails when more or fewer bytes come than were promised.
globalThis.FixedLengthStream ??= class extends TransformStream {
  constructor(expected) {
    let seen = 0;
    super({
      transform(chunk, controller) { seen += chunk.byteLength; if (seen > expected) controller.error(new TypeError("too many bytes")); else controller.enqueue(chunk); },
      flush(controller) { if (seen !== expected) controller.error(new TypeError(`expected ${expected} bytes, got ${seen}`)); }
    });
  }
};

export function database() {
  const db = new DatabaseSync(":memory:");
  const all = new URL("../worker/migrations/", import.meta.url);
  for (const file of readdirSync(all).sort()) db.exec(readFileSync(new URL(file, all), "utf8"));
  const reads = (sql) => /^\s*(SELECT|WITH)\b|\bRETURNING\b/i.test(sql);
  const prepare = (sql) => {
    const run = (values) => ({
      first: async () => db.prepare(sql).get(...values) ?? null, all: async () => ({ results: db.prepare(sql).all(...values) }), run: async () => db.prepare(sql).run(...values),
      now: () => (reads(sql) ? { results: db.prepare(sql).all(...values) } : db.prepare(sql).run(...values))
    });
    return { ...run([]), bind: (...values) => run(values) };
  };
  const batch = async (all) => {
    db.exec("BEGIN");
    try { const results = all.map((statement) => statement.now()); db.exec("COMMIT"); return results; } catch (failure) { db.exec("ROLLBACK"); throw failure; }
  };
  return { prepare, batch, db };
}

// R2 in memory: put takes a stream of a known length (as the real one does), get reads a range, list is never asked for.
export function bucket() {
  const kept = new Map(), calls = [];
  const object = (key, { bytes, type }, range) => {
    const part = range ? bytes.subarray(range.offset, range.offset + range.length) : bytes;
    return { key, size: bytes.length, range, httpMetadata: { contentType: type }, body: new Blob([part]).stream(), part };
  };
  return {
    kept, calls,
    async put(key, value, { httpMetadata } = {}) {
      calls.push(["put", key]);
      assert(value instanceof ReadableStream, "a file goes into R2 as a stream, not from memory");
      const bytes = new Uint8Array(await new Response(value).arrayBuffer());
      kept.set(key, { bytes, type: httpMetadata?.contentType });
      return { key, size: bytes.length };
    },
    async get(key, { range } = {}) {
      calls.push(["get", key, range]);
      const one = kept.get(key);
      if (!one) return null;
      if (range && (range.offset + range.length > one.bytes.length)) throw new Error("R2: range out of the object");
      return object(key, one, range);
    },
    async head(key) { const one = kept.get(key); return one ? { key, size: one.bytes.length } : null; },
    async delete(keys) { calls.push(["delete", keys]); for (const key of [keys].flat()) kept.delete(key); },
    async list() { throw new Error("the bucket is never listed"); }
  };
}

const TOKEN = "123456:stand-in", SITE = "https://akasymov.com";
const owner = () => ({ DB: database(), MUSIC: bucket(), TELEGRAM_TOKEN: TOKEN, TELEGRAM_CHAT: "1" });
async function call(env, request) { const waits = [], answer = await worker.fetch(request, env, { waitUntil: (p) => waits.push(p) }); await Promise.all(waits); return answer; }
const get = (env, path, headers = {}) => call(env, new Request(`${SITE}${path}`, { headers }));
const listed = async (env) => (await (await get(env, "/api/music")).json());

// Files as the page sends them: the bytes, and what X-Music, X-Id and X-Meta say.
const bytes = (...parts) => Uint8Array.from(parts.flatMap((part) => (typeof part === "string" ? [...part].map((c) => c.charCodeAt(0)) : part)));
const filler = (n, seed = 7) => Array.from({ length: n }, (_, i) => (i * 31 + seed) % 251);
const MP3 = bytes("ID3", [4, 0, 0, 0, 0, 0, 0], filler(4000));
const FRAMES = bytes([0xff, 0xfb, 0x90, 0x64], filler(3000, 3)); // MPEG-1 layer III without a tag
const FLAC = bytes("fLaC", [0x80, 0, 0, 34], filler(2000, 5));
const M4A = bytes([0, 0, 0, 0x20], "ftypM4A ", filler(2500, 9));
const OGG = bytes("OggS", [0, 2], filler(1500, 11));
const WAV = bytes("RIFF", [0, 0, 0, 0], "WAVEfmt ", filler(1800, 13));
const AAC = bytes([0xff, 0xf1, 0x50, 0x80], filler(1200, 17));
const JPEG = bytes([0xff, 0xd8, 0xff, 0xe0], filler(900, 19));
const PNG = bytes("\x89PNG\r\n\x1a\n", filler(700, 23));

let address = "";
const signed = async (env, until) => (address = await link(env, "music", {}, until ? { until } : {}));
// A POST of the page: a raw body (an upload) or JSON (the rest).
function send(op, { body, json, id, meta, length, url = address, origin = SITE, headers = {} } = {}) {
  const data = json ? JSON.stringify(json) : body;
  const extra = { ...(op && { "X-Music": op }), ...(id !== undefined && { "X-Id": String(id) }), ...(meta && { "X-Meta": encodeURIComponent(JSON.stringify(meta)) }), ...(origin && { Origin: origin }) };
  const size = length ?? (data == null ? undefined : typeof data === "string" ? Buffer.byteLength(data) : data.length);
  return new Request(url, { method: "POST", body: data, headers: { ...(size !== undefined && { "Content-Length": String(size) }), ...extra, ...headers } });
}
// A body that notes whether anybody has read it.
function watched(content) {
  const seen = { read: false };
  const body = new ReadableStream({ pull(controller) { seen.read = true; controller.enqueue(content); controller.close(); } }, { highWaterMark: 0 });
  return { seen, request: (url, headers = {}) => new Request(url, { method: "POST", body, duplex: "half", headers: { "Content-Length": String(content.length), "X-Music": "upload", "X-Meta": encodeURIComponent(JSON.stringify({ title: "x" })), Origin: SITE, ...headers } }) };
}
const answerOf = async (response) => [response.status, await response.json()];
async function upload(env, file, meta = {}) {
  const [status, data] = await answerOf(await call(env, send("upload", { body: file, meta: { title: "Track", ...meta } })));
  assert.equal(status, 200, JSON.stringify(data));
  return data;
}
const read = async (response) => new Uint8Array(await response.arrayBuffer());

export const tests = {
  "a recording is known by its first bytes, never by its name"() {
    assert.equal(kind(MP3), "audio/mpeg"); assert.equal(kind(FRAMES), "audio/mpeg"); assert.equal(kind(FLAC), "audio/flac"); assert.equal(kind(M4A), "audio/mp4");
    assert.equal(kind(OGG), "audio/ogg"); assert.equal(kind(WAV), "audio/wav"); assert.equal(kind(AAC), "audio/aac");
    for (const other of [JPEG, PNG, bytes("<!DOCTYPE html><html>"), bytes("PK\x03\x04", filler(20)), bytes("RIFF", [0, 0, 0, 0], "AVI LIST"), bytes([0xff, 0xff, 0xff, 0xff], filler(20)), bytes([0xff, 0xfb, 0xf0, 0x64], filler(20)), bytes("ID"),
      bytes([0, 0, 0, 0x18], "ftypheic", filler(20)), bytes([0, 0, 0, 0x18], "ftypmif1", filler(20)), bytes([0, 0, 0, 0x1c], "ftypavif", filler(20))]) assert.equal(kind(other), "", String(other.subarray(0, 12)));
    assert.equal(kind(bytes([0, 0, 0, 0x1c], "ftypisom", filler(20))), "audio/mp4"); // what ffmpeg writes into an .m4a
    assert.equal(drawing(JPEG), "image/jpeg"); assert.equal(drawing(PNG), "image/png"); assert.equal(drawing(MP3), "");
  },
  "a range is read as HTTP has it"() {
    assert.deepEqual(span("bytes=0-9", 100), { offset: 0, length: 10 }); assert.deepEqual(span("bytes=90-", 100), { offset: 90, length: 10 });
    assert.deepEqual(span("bytes=-5", 100), { offset: 95, length: 5 }); assert.deepEqual(span("bytes=-500", 100), { offset: 0, length: 100 });
    assert.deepEqual(span("bytes=50-5000", 100), { offset: 50, length: 50 });
    for (const none of ["bytes=100-", "bytes=200-300", "bytes=-0", "bytes=9-3"]) assert.equal(span(none, 100), "no", none);
    for (const whole of [null, "", "bytes=0-1,5-9", "items=0-9", "bytes=-", "bytes=a-b"]) assert.equal(span(whole, 100), null, whole);
  },
  async "a wrong or old signature is refused before the body is read"() {
    const env = owner();
    const url = await signed(env), forged = url.replace(/sig=./, (m) => (m.endsWith("A") ? "sig=B" : "sig=A")), old = await link(env, "music", {}, { until: Math.floor(Date.now() / 1000) - 1 });
    for (const [where, status] of [[forged, 403], [old, 410], [`${SITE}/admin/music`, 403], [url.replace("/music?", "/players?"), 403]]) {
      const { seen, request } = watched(MP3);
      assert.equal((await call(env, request(where))).status, status, where);
      assert.equal(seen.read, false, `the body of ${where} was read`);
    }
    // Another site's page, or a GET, changes nothing either.
    const { seen, request } = watched(MP3);
    assert.equal((await call(env, request(url, { Origin: "https://evil.example" }))).status, 403);
    assert.equal(seen.read, false);
    assert.equal((await call(env, new Request(url, { headers: { "X-Music": "delete" } }))).status, 200, "a GET shows the page");
    assert.equal(env.MUSIC.kept.size, 0); assert.deepEqual(await listed(env), []);
    // The right one reads it.
    const good = watched(MP3);
    assert.equal((await call(env, good.request(url))).status, 200);
    assert.equal(good.seen.read, true);
  },
  async "only audio is taken, up to 60 MB, whole"() {
    const env = owner();
    await signed(env);
    for (const file of [JPEG, bytes("<!DOCTYPE html><html><body>hello</body></html>"), bytes("MZ", filler(200)), bytes("ID")]) {
      const [status, data] = await answerOf(await call(env, send("upload", { body: file, meta: { title: "x.mp3" } })));
      assert.equal(status, 415, String(file.subarray(0, 4))); assert.equal(data.error, "audio"); assert.match(data.text, /не аудиофайл/);
    }
    // Too big: refused by its length, before a byte of it is read.
    const big = watched(MP3);
    const [status, data] = await answerOf(await call(env, big.request(address, { "Content-Length": String(LARGEST + 1) })));
    assert.equal(status, 413); assert.equal(data.error, "big"); assert.match(data.text, /60 МБ/); assert.equal(big.seen.read, false);
    // Fewer bytes than promised (the connection broke): nothing is kept.
    assert.equal((await call(env, send("upload", { body: MP3, length: MP3.length + 500, meta: { title: "x" } }))).status, 400);
    // No length, no title, no idea what to do.
    const streamed = (headers) => new Request(address, { method: "POST", body: new Blob([MP3]).stream(), duplex: "half", headers: { "X-Music": "upload", "X-Meta": encodeURIComponent('{"title":"x"}'), Origin: SITE, ...headers } });
    assert.equal((await call(env, streamed({}))).status, 411);
    // A browser that streams without Content-Length: the length the page said, held to it.
    for (const wrong of [MP3.length - 1, MP3.length + 1, "1e3", "-5"]) assert.equal((await call(env, streamed({ "X-Size": String(wrong) }))).status, typeof wrong === "number" ? 400 : 411, String(wrong));
    assert.equal(env.MUSIC.kept.size, 0);
    assert.equal((await call(env, streamed({ "X-Size": String(MP3.length) }))).status, 200);
    env.MUSIC.kept.clear(); env.DB.db.exec("DELETE FROM recordings");
    assert.equal((await call(env, send("upload", { body: MP3, meta: { title: "  " } }))).status, 400);
    assert.equal((await call(env, send("upload", { body: MP3 }))).status, 400);
    assert.equal((await call(env, send("toString", { body: MP3 }))).status, 400);
    assert.equal((await call(env, send(null, { body: MP3 }))).status, 400);
    assert.equal(env.MUSIC.kept.size, 0, [...env.MUSIC.kept.keys()].join()); assert.equal(env.DB.db.prepare("SELECT COUNT(*) AS n FROM recordings").get().n, 0);
    // Without the bucket the page says so, and nothing is asked.
    const bare = { ...owner(), MUSIC: undefined };
    assert.match(await (await call(bare, new Request(await signed(bare)))).text(), /Хранилище для записей ещё не подключено/);
    assert.equal((await call(bare, send("upload", { body: MP3, meta: { title: "x" } }))).status, 503);
    assert.deepEqual(await listed(bare), []);
  },
  async "uploads are listed in order, with what the page said of them"() {
    const env = owner();
    await signed(env);
    const first = await upload(env, MP3, { title: "  Первая\u0000 запись ", artist: "akasymov", ms: 201500 });
    await upload(env, FLAC, { title: "Second", ms: -5 });
    await upload(env, M4A, { title: "x".repeat(500), artist: "<b>me</b>", ms: 1e12 });
    for (const file of [FRAMES, OGG, WAV, AAC]) await upload(env, file);
    const list = await listed(env);
    assert.deepEqual(list.map(({ type }) => type), ["audio/mpeg", "audio/flac", "audio/mp4", "audio/mpeg", "audio/ogg", "audio/wav", "audio/aac"]);
    assert.deepEqual(list[0], { id: first.id, title: "Первая запись", artist: "akasymov", ms: 201500, type: "audio/mpeg", src: list[0].src, cover: null });
    assert.match(list[0].src, new RegExp(`^/api/music/${first.id}\\?v=[\\w-]{12}$`));
    assert.equal(list[1].ms, 0); assert.equal(list[2].ms, 0); assert.equal(list[2].title.length, 200); assert.equal(list[2].artist, "<b>me</b>", "kept as text; the player writes it as text");
    assert.deepEqual(first.list.map(({ title }) => title), ["Первая запись"], "the page gets the list back");
    assert.equal(env.MUSIC.kept.size, 7);
    // The files are the bytes that were sent, with the type their bytes say.
    const sound = await get(env, list[1].src);
    assert.equal(sound.status, 200); assert.equal(sound.headers.get("Content-Type"), "audio/flac"); assert.deepEqual(await read(sound), FLAC);
    assert.equal(sound.headers.get("Accept-Ranges"), "bytes"); assert.match(sound.headers.get("Cache-Control"), /max-age=31536000, immutable/);
    const answer = await get(env, "/api/music");
    assert.equal(answer.headers.get("Cache-Control"), "public, max-age=60");
    assert(!env.MUSIC.calls.some(([op]) => op === "list"));
  },
  async "the owner edits, hides, orders, replaces and deletes"() {
    const env = owner();
    await signed(env);
    const a = (await upload(env, MP3, { title: "A" })).id, b = (await upload(env, FLAC, { title: "B" })).id, c = (await upload(env, WAV, { title: "C" })).id;
    const titles = async () => (await listed(env)).map(({ title }) => title);
    // Edit.
    assert.equal((await call(env, send("edit", { json: { id: b, title: "Бэ", artist: "Он" } }))).status, 200);
    assert.deepEqual((await listed(env))[1], { ...(await listed(env))[1], title: "Бэ", artist: "Он" });
    assert.equal((await call(env, send("edit", { json: { id: b, title: "" } }))).status, 400);
    assert.equal((await call(env, send("edit", { json: { id: 999, title: "x" } }))).status, 404);
    assert.equal((await call(env, send("edit", { body: "{not json", length: 9 }))).status, 400);
    // Hide: gone from the list, its file and cover answer 404; shown again: back in its place.
    const hidden = (await listed(env))[0];
    assert.equal((await call(env, send("cover", { id: a, body: JPEG }))).status, 200);
    const covered = (await listed(env))[0].cover;
    assert.equal((await get(env, covered)).status, 200);
    const [status, data] = await answerOf(await call(env, send("hide", { json: { id: a, hidden: true } })));
    assert.equal(status, 200); assert.equal(data.list.find(({ id }) => id === a).hidden, true, "the page still lists it");
    assert.deepEqual(await titles(), ["Бэ", "C"]);
    for (const path of [hidden.src, `/api/music/${a}`, covered]) assert.equal((await get(env, path)).status, 404, path);
    assert.equal((await call(env, send("picture", { id: a }))).status, 200, "the page still shows its cover");
    assert.equal((await call(env, send("hide", { json: { id: a, hidden: "no" } }))).status, 400);
    await call(env, send("hide", { json: { id: a, hidden: false } }));
    assert.deepEqual(await titles(), ["A", "Бэ", "C"]);
    // Order: what is named first, the rest after in its old order; nonsense changes nothing.
    await call(env, send("order", { json: { ids: [c, a, b] } }));
    assert.deepEqual(await titles(), ["C", "A", "Бэ"]);
    await call(env, send("order", { json: { ids: [b, 12345, b] } }));
    assert.deepEqual(await titles(), ["Бэ", "C", "A"]);
    assert.equal((await call(env, send("order", { json: { ids: "1,2" } }))).status, 400);
    assert.deepEqual(await titles(), ["Бэ", "C", "A"]);
    // Replace: a new version in the address, the new bytes and type, the old file gone.
    const before = (await listed(env)).find(({ id }) => id === a), oldKey = env.DB.db.prepare("SELECT file FROM recordings WHERE id = ?").get(a).file;
    assert.equal((await call(env, send("replace", { id: a, body: OGG, meta: { ms: 3000 } }))).status, 200);
    const after = (await listed(env)).find(({ id }) => id === a);
    assert.notEqual(after.src, before.src); assert.equal(after.type, "audio/ogg"); assert.equal(after.ms, 3000); assert.equal(after.title, "A");
    assert.equal(env.MUSIC.kept.has(oldKey), false);
    assert.deepEqual(await read(await get(env, after.src)), OGG);
    const stale = await get(env, before.src);
    assert.equal(stale.headers.get("Cache-Control"), "public, max-age=60", "an old address is not kept for long"); assert.deepEqual(await read(stale), OGG);
    assert.equal((await call(env, send("replace", { id: a, body: JPEG }))).status, 415);
    assert.equal((await call(env, send("replace", { id: 999, body: OGG }))).status, 404);
    assert.equal((await listed(env)).find(({ id }) => id === a).src, after.src, "a refused file changes nothing");
    // A new cover replaces the old one; uncover takes it away.
    const coverKey = env.DB.db.prepare("SELECT cover FROM recordings WHERE id = ?").get(a).cover;
    assert.equal((await call(env, send("cover", { id: a, body: PNG }))).status, 200);
    assert.equal(env.MUSIC.kept.has(coverKey), false);
    const drawn = (await listed(env)).find(({ id }) => id === a).cover;
    assert.notEqual(drawn, covered);
    const picture = await get(env, drawn);
    assert.equal(picture.headers.get("Content-Type"), "image/png"); assert.deepEqual(await read(picture), PNG); assert.match(picture.headers.get("Cache-Control"), /immutable/);
    assert.equal((await call(env, send("cover", { id: a, body: MP3 }))).status, 415);
    assert.equal((await call(env, send("cover", { id: a, body: JPEG, length: 3 * 1024 * 1024 }))).status, 413);
    await call(env, send("uncover", { json: { id: a } }));
    assert.equal((await listed(env)).find(({ id }) => id === a).cover, null);
    assert.equal((await get(env, drawn)).status, 404);
    // Delete: the row and both objects go.
    await call(env, send("cover", { id: c, body: JPEG }));
    const keys = env.DB.db.prepare("SELECT file, cover FROM recordings WHERE id = ?").get(c);
    assert.equal((await call(env, send("delete", { json: { id: c } }))).status, 200);
    assert.deepEqual(await titles(), ["Бэ", "A"]);
    assert.equal(env.MUSIC.kept.has(keys.file), false); assert.equal(env.MUSIC.kept.has(keys.cover), false);
    assert.equal((await get(env, `/api/music/${c}`)).status, 404);
    assert.equal((await call(env, send("delete", { json: { id: c } }))).status, 404);
    assert.equal(env.MUSIC.kept.size, 2);
  },
  async "a range gives 206 and exactly its bytes"() {
    const env = owner();
    await signed(env);
    await upload(env, MP3, { title: "R" });
    const [one] = await listed(env), size = MP3.length, tag = (await get(env, one.src)).headers.get("ETag");
    for (const [range, from, to] of [["bytes=0-9", 0, 9], ["bytes=100-", 100, size - 1], ["bytes=-16", size - 16, size - 1], ["bytes=3990-99999", 3990, size - 1]]) {
      const answer = await get(env, one.src, { Range: range });
      assert.equal(answer.status, 206, range);
      assert.equal(answer.headers.get("Content-Range"), `bytes ${from}-${to}/${size}`, range);
      assert.deepEqual(await read(answer), MP3.subarray(from, to + 1), range);
      assert.equal(answer.headers.get("ETag"), tag); assert.equal(answer.headers.get("Content-Type"), "audio/mpeg");
    }
    const none = await get(env, one.src, { Range: `bytes=${size}-` });
    assert.equal(none.status, 416); assert.equal(none.headers.get("Content-Range"), `bytes */${size}`);
    assert.equal((await get(env, one.src, { Range: "bytes=0-1,4-5" })).status, 200, "several ranges: the whole file");
    assert.equal((await get(env, one.src, { Range: "bytes=0-9", "If-Range": '"another"' })).status, 200, "a changed file: the whole of it");
    assert.equal((await get(env, one.src, { "If-None-Match": tag })).status, 304);
    const head = await call(env, new Request(`${SITE}${one.src}`, { method: "HEAD", headers: { Range: "bytes=10-19" } }));
    assert.equal(head.status, 206); assert.equal(head.headers.get("Content-Length"), "10");
    assert.equal((await call(env, new Request(`${SITE}${one.src}`, { method: "DELETE" }))).status, 405);
    for (const path of ["/api/music/999", "/api/music/abc", "/api/music/1%2F..%2F1", "/api/music/-1", "/api/music/1/cover", "/api/music/", "/api/music/1/x", "/api/music/01e3"]) assert.equal((await get(env, path)).status, 404, path);
  },
  async "the page lists everything and lets only its own script run"() {
    const env = owner(), url = await signed(env);
    await upload(env, MP3, { title: "Song </script><b>", artist: "Me" });
    await call(env, send("hide", { json: { id: 1, hidden: true } }));
    const answer = await call(env, new Request(url)), html = await answer.text(), policy = answer.headers.get("Content-Security-Policy");
    assert.equal(answer.status, 200);
    assert.match(html, /Загружайте только свои записи или те, на которые у вас есть права\./);
    assert.match(html, /до 60 МБ/);
    assert(!html.includes("</script><b>"), "a title cannot close the script");
    assert.match(html, /Song \\u003c\/script>\\u003cb>/);
    const nonce = /script-src 'nonce-([^']+)'/.exec(policy)?.[1];
    assert(nonce && html.includes(`<script nonce="${nonce}">`));
    assert.match(policy, /connect-src 'self'/); assert.match(policy, /img-src 'self' blob:/); assert.match(policy, /media-src blob:/); assert.match(policy, /default-src 'none'/);
    // The page's script is whole JavaScript.
    const script = html.slice(html.indexOf(`<script nonce="${nonce}">`) + `<script nonce="${nonce}">`.length, html.lastIndexOf("</script>"));
    assert.doesNotThrow(() => new Function(script));
    assert.match(script, /"hidden":true/);
  }
};

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const real = globalThis.fetch;
  globalThis.fetch = async (url) => { throw new Error(`no network in the checks: ${url}`); };
  let bad = 0;
  for (const [name, run] of Object.entries(tests)) { try { await run(); console.log("ok  ", name); } catch (error) { bad += 1; console.log("FAIL", name, "\n", error.stack); } }
  globalThis.fetch = real;
  process.exit(bad ? 1 : 0);
}
