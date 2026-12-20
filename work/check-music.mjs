// Tries the owner's own recordings (worker/music.js) in Node: the page /admin/music that uploads, edits, hides, orders and
// deletes them, links them to the tracks of his playlist (worker/match.js finds which) and puts them in its order, and
// /api/music that lists and plays them; and that the player of the music room plays nothing else. The database is SQLite in
// memory, R2 a stand-in in memory, nothing goes to the network. node work/check-worker.mjs runs these too.
// Usage: node work/check-music.mjs
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";
import { link } from "../worker/admin.js";
import worker from "../worker/index.js";
import { best, fold, prepare, remaining, search } from "../worker/match.js";
import { LARGEST, arranged, drawing, kind, span } from "../worker/music.js";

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
// The owner's playlist as the build keeps it (assets/playlist.json), 122 tracks in the order of Yandex Music.
const PLAYLIST = JSON.parse(readFileSync(new URL("../assets/playlist.json", import.meta.url), "utf8")), TRACKS = PLAYLIST.tracks;
const assets = { fetch: async (url) => (new URL(url).pathname === "/assets/playlist.json" ? Response.json(PLAYLIST) : new Response(null, { status: 404 })) };
const owner = () => ({ DB: database(), MUSIC: bucket(), TELEGRAM_TOKEN: TOKEN, TELEGRAM_CHAT: "1", ASSETS: assets });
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
  "the matcher finds a playlist track by its name, with or without the artist, a cover word or a version"() {
    const all = prepare(TRACKS), find = (title, artist = "") => best({ title, artist }, all), at = (n) => TRACKS[n - 1].id;
    assert.equal(all.length, 122);
    // Every title of the playlist finds its own track; with the artist, even the two names the playlist has twice.
    const twice = new Set(["The Waves", "Unholy"]);
    for (const track of TRACKS) {
      assert.equal(find(track.title, track.artists).id, track.id, `${track.title} — ${track.artists}`);
      if (!twice.has(track.title)) assert.equal(find(track.title).id, track.id, track.title);
    }
    for (const title of twice) { const { id, suggestions } = find(title); assert.equal(id, null, `${title} is not sure`); assert.equal(suggestions.filter((one) => one.score === 1).length, 2, title); }
    // A cover word, a version, the artist before or after, a track number, a typo, the other alphabet.
    for (const [title, n] of [["Killer, Baby (кавер)", 1], ["Killer Baby cover", 1], ["Alfie Castley - Killer, Baby (Sped Up)", 1], ["akasymov — Killer, Baby", 1],
      ["Killer, Baby (Sped Up) [cover by akasymov]", 1], ["01. Chandelier", 61], ["Chandelir", 61], ["Парфюмер (кавер)", 51], ["Parfumer", 51], ["Prekrasnoe daleko", 59],
      ["Okhota na lisitsu - Green Apelsin", 58], ["Thunder Imagine Dragons", 34], ["Imagine Dragons - Thunder", 34], ["MONTAGEM RUGADA slowed cover", 60],
      ["Carol of the Bells", 110], ["Takedown", 72], ["Humanity", 11], ["Lose My Mind feat. Doja Cat", 37], ["Warriors", 121], ["Someone You Love", 25], ["Deja vu", 27], ["La Campanella - Liszt", 109]]) {
      assert.equal(find(title).id, at(n), `${title} -> ${TRACKS[n - 1].title}`);
    }
    assert.equal(find("The Waves", "Giant Rooks, Solann").id, at(4), "the artist tells the two apart");
    assert.equal(find("Unholy", "Simply Three").id, at(42));
    // One of two artists is enough when the other track of that name has neither ("Badscandal, Nito-Onna").
    assert.equal(find("Unholy", "Badscandal").id, at(122)); assert.equal(find("Unholy", "Nito-Onna").id, at(122)); assert.equal(find("Badscandal - Unholy").id, at(122));
    assert.equal(find("The Waves", "Giant Rooks").id, null, "Giant Rooks sing both");
    // Files numbered as the playlist goes: "34 Thunder", "05 Chandelier", "01 - …", every title of it.
    TRACKS.forEach((track, i) => { if (!twice.has(track.title)) assert.equal(find(`${String(i + 1).padStart(2, "0")} ${track.title}`).id, track.id, `numbered ${track.title}`); });
    for (const [title, n] of [["34 Thunder", 34], ["05 Chandelier", 61], ["5 Chandelier (cover)", 61], ["56 2003", 56], ["2003", 56], ["03 - Golden", 75]]) assert.equal(find(title).id, at(n), title);
    // A number and a space may be the name itself: the name as it is wins over the same name without its number.
    const rings = prepare([{ id: "a", title: "7 Rings", artists: "Ariana Grande" }, { id: "b", title: "Rings", artists: "Somebody" }]);
    assert.equal(best({ title: "7 Rings" }, rings).id, "a"); assert.equal(best({ title: "Rings" }, rings).id, "b"); assert.equal(best({ title: "12 Rings" }, rings).id, "b");
    assert.equal(find("12 qwerty").id, null);
    // Not sure: nothing linked, the closest ones offered.
    const both = find("Montagem Rugada");
    assert.equal(both.id, null); assert.deepEqual(both.suggestions.slice(0, 2).map(({ id }) => id).sort(), [at(49), at(60)].sort());
    assert.equal(find("Presto").id, null); assert.equal(find("Presto").suggestions[0].id, at(118));
    for (const nonsense of ["Qwerty zxcvb asdf", "Мой новый трек", "test tone 440", "", "Gols"]) assert.equal(find(nonsense).id, null, nonsense);
    assert.deepEqual(find("Qwerty zxcvb asdf").suggestions, [], "nothing close: nothing offered");
    // A sure track that has another recording is not taken.
    const taken = best({ title: "Chandelier" }, all, { taken: new Map([[at(61), 7]]) });
    assert.equal(taken.id, null); assert.equal(taken.taken, at(61));
    assert.equal(best({ title: "Chandelier" }, all, { taken: new Map([[at(61), 7]]), self: 7 }).id, at(61), "its own track is not taken");
    assert.equal(fold("Прекрасное далёко"), "prekrasnoe daleko"); assert.equal(fold("Déjà Vu"), "deja vu");
    // The picker's search: words of the title or the artist, either alphabet.
    assert.deepEqual(search("green apelsin", all).map(({ id }) => id), [51, 52, 58, 113].map(at));
    assert.deepEqual(search("lisitsu", all).map(({ id }) => id), [at(58)]);
    assert.equal(search("", all).length, 122);
  },
  "what is left to record: the tracks of the playlist without a recording, hidden ones counted"() {
    assert.equal(remaining([], TRACKS).length, 122);
    const left = remaining([{ track: TRACKS[0].id }, { track: TRACKS[5].id, hidden: true }, { track: null }, { track: "gone" }], TRACKS);
    assert.equal(left.length, 120); assert(!left.some(({ id }) => id === TRACKS[0].id || id === TRACKS[5].id));
    assert.deepEqual(left.slice(0, 2).map(({ id }) => id), [TRACKS[1].id, TRACKS[2].id], "in the playlist's order");
  },
  async "recordings follow the playlist's order unless set by hand, and «Как в плейлисте» brings it back"() {
    const env = owner();
    await signed(env);
    const at = (n) => TRACKS[n - 1].id;
    const order = async () => (await listed(env)).map(({ title }) => title);
    const page = async () => { const [, data] = await answerOf(await call(env, send("sort", { json: {} }))); return data; };
    // Uploaded out of order: three linked, two without a track.
    const loose1 = (await upload(env, MP3, { title: "Loose one" })).id;
    await upload(env, FLAC, { title: "Fifty", track: at(50) });
    await upload(env, M4A, { title: "Three", track: at(3) });
    const loose2 = (await upload(env, OGG, { title: "Loose two" })).id;
    const ten = await upload(env, WAV, { title: "Ten", track: at(10) });
    assert.equal(ten.linked, at(10)); assert.equal(ten.hand, false);
    assert.deepEqual(await order(), ["Three", "Ten", "Fifty", "Loose one", "Loose two"], "linked by their place in the playlist, the rest in the order they came");
    assert.deepEqual(ten.list.map(({ title }) => title), await order(), "the page lists them as the room plays them");
    assert.deepEqual(arranged([{ id: 2, track: "b" }, { id: 1, track: null }, { id: 3, track: "a" }], [{ id: "a" }, { id: "b" }], false).map(({ id }) => id), [3, 2, 1]);
    // By hand: the order the owner set, and a new recording of a track goes to its place in the playlist among them.
    const three = (await listed(env)).find(({ title }) => title === "Three").id;
    const [status, moved] = await answerOf(await call(env, send("order", { json: { ids: [loose2, three] } })));
    assert.equal(status, 200); assert.equal(moved.hand, true);
    assert.deepEqual(await order(), ["Loose two", "Three", "Ten", "Fifty", "Loose one"]);
    await upload(env, AAC, { title: "Twenty", track: at(20) });
    assert.deepEqual(await order(), ["Loose two", "Three", "Ten", "Twenty", "Fifty", "Loose one"], "between Ten and Fifty");
    await call(env, send("link", { json: { id: loose1, track: at(1) } }));
    assert.deepEqual(await order(), ["Loose two", "Loose one", "Three", "Ten", "Twenty", "Fifty"], "linked to the first track: before Three");
    // Back to the playlist's order.
    const back = await page();
    assert.equal(back.hand, false);
    assert.deepEqual(await order(), ["Loose one", "Three", "Ten", "Twenty", "Fifty", "Loose two"]);
    assert.deepEqual(back.list.map(({ title }) => title), await order());
    // The order follows the playlist when the owner changes it on Yandex Music.
    const changed = { ...PLAYLIST, fetched: new Date(Date.now() + 1000).toISOString(), tracks: [TRACKS[49], ...TRACKS.filter((_, i) => i !== 49)] };
    env.DB.db.prepare("INSERT INTO kept (name, at, data) VALUES ('playlist', 1, ?)").run(JSON.stringify(changed));
    assert.deepEqual(await order(), ["Fifty", "Loose one", "Three", "Ten", "Twenty", "Loose two"]);
  },
  async "a track has one recording; another is warned, refused or takes it over only when asked"() {
    const env = owner();
    await signed(env);
    const at = (n) => TRACKS[n - 1].id, row = async (id) => env.DB.db.prepare("SELECT track FROM recordings WHERE id = ?").get(id).track;
    const first = await upload(env, MP3, { title: "Chandelier", track: at(61) });
    assert.equal(first.linked, at(61)); assert.equal(first.taken, false);
    // A second upload of the same track comes without it, and says so.
    const second = await upload(env, FLAC, { title: "Chandelier (take 2)", track: at(61) });
    assert.equal(second.linked, null); assert.equal(second.taken, true); assert.equal(await row(second.id), null);
    // Linking it: refused with the other's title; with move, taken over.
    let [status, data] = await answerOf(await call(env, send("link", { json: { id: second.id, track: at(61) } })));
    assert.equal(status, 409); assert.equal(data.error, "taken"); assert.match(data.text, /уже есть запись «Chandelier»/); assert.equal(data.other, first.id);
    [status, data] = await answerOf(await call(env, send("link", { json: { id: second.id, track: at(61), move: true } })));
    assert.equal(status, 200); assert.equal(await row(second.id), at(61)); assert.equal(await row(first.id), null);
    // An upload that is told to take it over.
    const third = await upload(env, M4A, { title: "Chandelier, final", track: at(61), move: true });
    assert.equal(third.linked, at(61)); assert.equal(await row(second.id), null);
    // The database itself keeps one recording a track.
    assert.throws(() => env.DB.db.prepare("UPDATE recordings SET track = ? WHERE id = ?").run(at(61), first.id), /UNIQUE/);
    // Nonsense: no such track, a wrong id, a track that is not a string.
    assert.equal((await call(env, send("link", { json: { id: first.id, track: "999999999" } }))).status, 400);
    assert.equal((await call(env, send("link", { json: { id: 999, track: at(2) } }))).status, 404);
    assert.equal((await call(env, send("link", { json: { id: first.id, track: 61 } }))).status, 400);
    const unknown = await upload(env, OGG, { title: "Nothing", track: "999999999" });
    assert.equal(unknown.linked, null); assert.equal(unknown.taken, false, "a track that is not in the playlist is no track");
    // Unlinking.
    await call(env, send("link", { json: { id: third.id, track: null } }));
    assert.equal(await row(third.id), null);
    // Pairs found again by the page: only free tracks for recordings without one; one track is taken once.
    [status, data] = await answerOf(await call(env, send("match", { json: { pairs: [[first.id, at(61)], [second.id, at(61)], [third.id, at(2)], [unknown.id, "999999999"], [12345, at(3)]] } })));
    assert.equal(status, 200); assert.equal(data.linked, 2);
    assert.equal(await row(first.id), at(61)); assert.equal(await row(second.id), null); assert.equal(await row(third.id), at(2)); assert.equal(await row(unknown.id), null);
    [status, data] = await answerOf(await call(env, send("match", { json: { pairs: [[second.id, at(2)]] } })));
    assert.equal(data.linked, 0, "a recording with a track keeps it; a taken track stays with its recording");
    assert.equal((await call(env, send("match", { json: { pairs: "1,2" } }))).status, 400);
  },
  async "a recording of a track shows the track's cover until it has its own, and may take the track's title"() {
    const env = owner();
    await signed(env);
    const killer = TRACKS[0];
    const { id } = await upload(env, MP3, { title: "Killer, Baby (кавер)", track: killer.id });
    let [one] = await listed(env);
    assert.equal(one.cover, killer.cover); assert.match(one.cover, /^https:\/\/avatars\.yandex\.net\//);
    assert.deepEqual(Object.keys(one).sort(), ["artist", "cover", "id", "ms", "src", "title", "type"], "nothing more goes out");
    await call(env, send("cover", { id, body: JPEG }));
    [one] = await listed(env);
    assert.match(one.cover, new RegExp(`^/api/music/${id}/cover\\?v=`), "its own cover first");
    const [, page] = await answerOf(await call(env, send("uncover", { json: { id } })));
    assert.equal(page.list[0].cover, null, "the page tells its own cover from the track's"); assert.equal(page.list[0].track, killer.id);
    // An empty title of a recording of a track is the track's; of a recording without one, still refused.
    assert.equal((await call(env, send("edit", { json: { id, title: "", artist: "akasymov" } }))).status, 200);
    [one] = await listed(env);
    assert.equal(one.title, killer.title); assert.equal(one.artist, "akasymov");
    const bare = (await upload(env, FLAC, { title: "Bare" })).id;
    assert.equal((await call(env, send("edit", { json: { id: bare, title: "" } }))).status, 400);
    // An upload without a title but with a track takes the track's title.
    const named = await upload(env, OGG, { title: "", track: TRACKS[1].id });
    assert.equal(named.list.find((row) => row.id === named.id).title, TRACKS[1].title);
  },
  async "the page knows the playlist, runs the matcher and shows the covers of Yandex Music"() {
    const env = owner(), url = await signed(env);
    const answer = await call(env, new Request(url)), html = await answer.text(), policy = answer.headers.get("Content-Security-Policy");
    assert.match(policy, /img-src 'self' blob: https:\/\/avatars\.yandex\.net/);
    assert.match(html, /Осталось записать|left-count/); assert.match(html, /"playlist":\[\{"id":"158502913"/);
    const nonce = /script-src 'nonce-([^']+)'/.exec(policy)?.[1];
    const script = html.slice(html.indexOf(`<script nonce="${nonce}">`) + `<script nonce="${nonce}">`.length, html.lastIndexOf("</script>"));
    assert.doesNotThrow(() => new Function(script)); assert.match(script, /function matching\(\)/);
    // An old table, from before the column of the track, gets it.
    const old = { ...owner(), DB: database() };
    old.DB.db.exec(`CREATE TABLE recordings (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, artist TEXT NOT NULL DEFAULT '', ms INTEGER NOT NULL DEFAULT 0,
      bytes INTEGER NOT NULL, type TEXT NOT NULL, file TEXT NOT NULL, cover TEXT, position INTEGER NOT NULL, hidden INTEGER NOT NULL DEFAULT 0, added INTEGER NOT NULL)`);
    old.DB.db.prepare("INSERT INTO recordings (title, bytes, type, file, position, added) VALUES ('Old', 1, 'audio/mpeg', 'audio/x', 1, 1)").run();
    assert.equal((await call(old, new Request(await signed(old)))).status, 200);
    assert(old.DB.db.prepare("PRAGMA table_info(recordings)").all().some(({ name }) => name === "track"));
    assert.deepEqual((await listed(old)).map(({ title }) => title), ["Old"]);
  },
  "the player plays only the owner's recordings: no playlist tab, no previews, the way to Yandex Music kept"() {
    const radio = readFileSync(new URL("../src/radio.js", import.meta.url), "utf8"), room = readFileSync(new URL("../src/features/playlist.js", import.meta.url), "utf8");
    for (const [name, text] of [["src/radio.js", radio], ["src/features/playlist.js", room]]) {
      for (const gone of [/preview/i, /itunes|deezer/i, /radio-tab/, /"Плейлист"/, /Фрагмент/, /30 секунд|30 seconds/, /setList/]) assert.doesNotMatch(text, gone, `${name}: ${gone}`);
    }
    assert.match(radio, /Слушать в Яндекс Музыке/); assert.match(radio, /Здесь будут мои записи\. Пока можно послушать плейлист в Яндекс Музыке\./);
    assert.match(room, /\/api\/music/);
  },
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
