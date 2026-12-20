// Finds a 30-second preview for every track of the music room (worker/previews.js) and keeps the answers in
// assets/previews.json, which goes into git and which the Worker falls back to when the catalogues turn Cloudflare away.
// Only tracks that have no answer yet are looked for, and gently: Apple allows about 20 searches a minute.
// Usage: node work/match-previews.mjs [--again]   (--again: look for every track anew)
// work/build-site.mjs runs it too.
import { readFileSync, writeFileSync } from "node:fs";
import { matchMany } from "../worker/previews.js";

const FILE = new URL("../assets/previews.json", import.meta.url);
const GAP = { itunes: 3200, deezer: 600 }; // milliseconds between two questions to one catalogue
const read = (url) => { try { return JSON.parse(readFileSync(url, "utf8")); } catch { return null; } };

export async function matchPreviews({ tracks, again = false, most = Infinity, log = console.log } = {}) {
  const list = tracks ?? read(new URL("../assets/playlist.json", import.meta.url))?.tracks ?? [];
  const kept = again ? {} : read(FILE)?.tracks ?? {};
  const last = {};
  const pace = async (source) => {
    const wait = (last[source] ?? 0) + GAP[source] - Date.now();
    if (wait > 0) await new Promise((done) => setTimeout(done, wait));
    last[source] = Date.now();
  };
  const show = (track, entry) => log(`${entry.from ? entry.from.padEnd(6) : "-     "} ${track.title} — ${track.artists}${entry.from ? `  =  ${entry.name} — ${entry.by} (${Math.round((entry.ms - track.ms) / 1000)} s)` : ""}`);
  const { looked, problems } = await matchMany(fetch, list, kept, { most, pace, log: show });
  // Only the tracks of the playlist, in its order, so that the file reads like the list.
  const tracksOut = Object.fromEntries(list.filter(({ id }) => kept[id]).map(({ id }) => [id, kept[id]]));
  if (looked) writeFileSync(FILE, `${JSON.stringify({ matched: new Date().toISOString(), tracks: tracksOut }, null, 1)}\n`);
  const found = Object.values(tracksOut).filter(({ from }) => from).length;
  log(`previews: ${found} of ${list.length} tracks have one, ${looked} looked for now${problems.length ? `, not answered: ${problems.length} (${problems.slice(0, 3).join("; ")})` : ""}`);
  return { found, looked, problems, tracks: tracksOut };
}

if (import.meta.url === `file://${process.argv[1]}`) await matchPreviews({ again: process.argv.includes("--again") });
