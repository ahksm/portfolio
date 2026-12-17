// Who is playing: the name given at the first visit and a secret key that proves it is the same player
// (worker/players.js). Both are in the browser's storage, the key is in a cookie too, so one of them is enough.
import { setPlayer } from "./lang.js";

const KEY = "voxelPlayer";
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };
const saved = read();

// asked: the question has been answered, if only with "no name".
export const who = { name: saved.name ?? "", key: saved.key ?? "", asked: Boolean(saved.asked || saved.name) };
setPlayer(who.name);

function keep(change) {
  Object.assign(who, change);
  setPlayer(who.name);
  try { localStorage.setItem(KEY, JSON.stringify(who)); } catch { /* private mode */ }
}

// { status, data }, or null if there is no answer from the server.
export async function call(path, body, wait = 6000) {
  try {
    const answer = await fetch(path, { method: body ? "POST" : "GET", headers: body ? { "Content-Type": "application/json" } : {}, body: body && JSON.stringify(body), signal: AbortSignal.timeout(wait) });
    if (!/json/.test(answer.headers.get("Content-Type") ?? "")) return null; // a plain file server
    return { status: answer.status, data: await answer.json() };
  } catch { return null; }
}

export const skip = () => keep({ asked: true });

// What is wrong with a name, as far as it can be seen without the server; null if nothing.
export const shape = (name) => (/^[A-Za-zА-Яа-яЁёЎўҚқҒғҲҳ0-9_]{2,16}$/.test(name) ? null : "shape");

// Takes a name. Returns null, or why not: shape, taken, reserved, rude, slow.
export async function take(name) {
  const bad = shape(name);
  if (bad) return bad;
  const answer = await call("/api/player", { name, key: who.key || undefined });
  if (answer && answer.status !== 200) return answer.data.error ?? "slow";
  keep({ name, asked: true, key: answer?.data.key ?? who.key }); // no server: the name is asked for again next time
  return null;
}

// Deletes the name and the results, here and on the server; false if the server has not answered.
export async function forget() {
  if (who.key && (await call("/api/player", { forget: true, key: who.key }))?.status !== 200) return false;
  keep({ name: "", key: "", asked: true });
  return true;
}

// Once when the page opens: the server knows best what the name is.
export async function recall() {
  const answer = await call("/api/player", { key: who.key || undefined });
  if (answer?.status !== 200) return;
  if (answer.data.name) keep({ name: answer.data.name, key: answer.data.key, asked: true });
  else if (who.name && (await take(who.name))) keep({ name: "", key: "", asked: false }); // somebody else has it by now
}
