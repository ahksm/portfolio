// Who is playing: the name given at the first visit and a secret key that proves it is the same player
// (worker/players.js). There is no playing without a name: it is asked for once and then remembered. The name is kept
// in the browser's storage and in a cookie of this page, the key in the storage and in the server's cookie, so that a
// browser which empties one of them still knows the visitor. The owner may change a name (worker/rename.js): the server
// then says when, and the page takes the new name. An AI looks at every name first (worker/nick.js): one it refuses is not
// taken; one for adults is, and others see "Player 18+ #tag" instead, where tag is the same short mark for this player in
// every table (src/features/leaderboards.js shows the visitor their own name there).
import { setPlayer } from "./lang.js";

const KEY = "voxelPlayer", COOKIE = "voxelName", YEAR = 400 * 24 * 3600;
const fromCookie = () => { try { return decodeURIComponent(/(?:^|;\s*)voxelName=([^;]*)/.exec(document.cookie)?.[1] ?? ""); } catch { return ""; } };
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };
const saved = read();

// renamed: when the owner last changed the name, as the server has told; a newer time means a new name from him.
// refused: the AI has refused a name given before it was there; the visitor is asked for another.
export const who = { name: saved.name || fromCookie(), key: saved.key ?? "", renamed: Number(saved.renamed) || 0, tag: saved.tag ?? "", refused: Boolean(saved.refused) };
setPlayer(who.name);

function keep(change) {
  Object.assign(who, change);
  setPlayer(who.name);
  try { localStorage.setItem(KEY, JSON.stringify(who)); } catch { /* private mode */ }
  try {
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = who.name ? `${COOKIE}=${encodeURIComponent(who.name)}; Path=/; Max-Age=${YEAR}; SameSite=Lax${secure}` : `${COOKIE}=; Path=/; Max-Age=0`;
  } catch { /* no cookies */ }
}
if (who.name && !saved.name) keep({}); // the storage was emptied: write it back from the cookie

// { status, data }, or null if there is no answer from the server.
export async function call(path, body, wait = 6000) {
  try {
    const answer = await fetch(path, { method: body ? "POST" : "GET", headers: body ? { "Content-Type": "application/json" } : {}, body: body && JSON.stringify(body), signal: AbortSignal.timeout(wait) });
    if (!/json/.test(answer.headers.get("Content-Type") ?? "")) return null; // a plain file server
    return { status: answer.status, data: await answer.json() };
  } catch { return null; }
}

// What is wrong with a name, as far as it can be seen without the server; null if nothing.
export const shape = (name) => (/^[A-Za-zА-Яа-яЁёЎўҚқҒғҲҳ0-9_]{2,16}$/.test(name) ? null : "shape");

// What the server can say against a name; anything else is the server's own trouble.
const WRONG = new Set(["shape", "taken", "reserved", "rude", "slow"]);

// Takes a name. Returns null, or why not: shape, taken, reserved, rude (the AI refuses it), slow.
export async function take(name) {
  const bad = shape(name);
  if (bad) return bad;
  // The server asks an AI about a new name, which may take some seconds.
  const answer = await call("/api/player", { name, key: who.key || undefined }, 15000);
  const error = answer && answer.status !== 200 ? answer.data.error ?? "slow" : null;
  if (WRONG.has(error)) return error;
  // The name is fine but the server is away or broken: it is kept here and given to the server at the next visit (recall).
  keep({ name, key: answer?.data.key ?? who.key, tag: answer?.data.tag ?? who.tag, refused: false });
  return null;
}

// Deletes the name and the results, here and on the server; false if the server has not answered.
export async function forget() {
  if (who.key && (await call("/api/player", { forget: true, key: who.key }))?.status !== 200) return false;
  keep({ name: "", key: "", renamed: 0, tag: "", refused: false });
  return true;
}

const renames = new Set();
/** fn(name, was) when the owner has changed the name. */
export const onRenamed = (fn) => { renames.add(fn); };

// The server knows best what the name is (it knows the key from its cookie even when the browser's storage was
// emptied). Returns what it has said, or null without an answer.
export async function check() {
  const answer = await call("/api/player", { key: who.key || undefined });
  if (answer?.status !== 200) return null;
  const { name, key } = answer.data, renamed = Number(answer.data.renamed) || 0;
  if (name) {
    const was = who.name, news = renamed > who.renamed;
    keep({ name, key, renamed: Math.max(renamed, who.renamed), tag: answer.data.tag ?? who.tag, refused: Boolean(answer.data.refused) });
    if (news && was && was !== name) for (const fn of renames) fn(name, was);
  }
  return answer.data;
}

// Once when the page opens. `recalled` is settled when the server has answered or given up.
async function ask() {
  const known = await check();
  if (!known || known.name || !who.name) return;
  const reason = await take(who.name);
  if (reason && reason !== "slow") keep({ name: "", key: "", tag: "" }); // somebody else has it by now, or it is not allowed any more
}
export let recalled = Promise.resolve();
export const recall = () => (recalled = ask());
