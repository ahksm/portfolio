// Tells akasymov that somebody has been here: /api/visit (worker/visits.js) gets a few words at the start
// and a summary when the page is put away. Opening the page again within a day goes on with the same visit.
// Nothing follows the visitor to other sites; browsers that ask not to be tracked are left alone.
// The owner has a button under every message, it opens /?me=... and that browser is not counted any more.
import { settings } from "../settings.js";
import { progress } from "../progress.js";

const MINE = "voxelMe", VISIT = "voxelVisit", WAIT = 6000, STAYED = 30000, DAY = 24 * 3600 * 1000;
const load = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const store = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ } };
const send = (data) => navigator.sendBeacon("/api/visit", new Blob([JSON.stringify(data)], { type: "application/json" }));

export function visits(game) {
  if (!crypto.randomUUID) return;
  const address = new URL(window.location.href), before = load(VISIT) ?? {}, visitor = before.visitor ?? crypto.randomUUID();
  if (address.searchParams.has("me")) {
    store(MINE, 1);
    const id = address.searchParams.get("me");
    if (id) send({ mine: id, visitor });
    address.searchParams.delete("me");
    window.history.replaceState(null, "", address);
  }
  if (load(MINE) || navigator.webdriver || navigator.globalPrivacyControl || navigator.doNotTrack === "1" || !/^https/.test(address.protocol)) return;

  const same = before.id && Date.now() - before.since < DAY, id = same ? before.id : crypto.randomUUID(), since0 = same ? before.since : Date.now();
  const seen = Object.fromEntries(["sections", "projects", "games", "links"].map((name) => [name, new Set(same ? before[name] : [])]));
  game.talk.visit = id;
  let here = same ? before.here : 0, since = document.visibilityState === "visible" ? performance.now() : 0, played = Boolean(same && before.played), told = false;
  const opened = performance.now(), lucky = progress.lucky.length;
  let came = "";
  try { came = document.referrer && new URL(document.referrer).hostname; } catch { /* not an address */ }
  if (came === address.hostname) came = "";
  came ||= (address.searchParams.get("utm_source") ?? "").slice(0, 60) || (same && before.came) || "";

  const time = () => here + (since ? performance.now() - since : 0);
  function tell(over = false) {
    if (!told && performance.now() - opened < WAIT && !entered) return; // a page closed at once is not a visit
    told = true;
    if (progress.lucky.length > lucky) seen.games.add("lucky");
    const data = { id, visitor, over, played, seconds: Math.round(time() / 1000), day: progress.days.length, lang: settings.lang, touch: document.body.classList.contains("touch"), from: came.replace(/^www\./, "") };
    for (const [name, values] of Object.entries(seen)) data[name] = [...values];
    data.together = Math.max(same ? before.together ?? 0 : 0, game.multi?.met ?? 0); // the others met on the island (src/features/multi.js)
    send(data);
    store(VISIT, { visitor, id, since: since0, here: time(), played, came, together: data.together, ...Object.fromEntries(Object.keys(seen).map((name) => [name, data[name]])) });
  }

  for (const wait of [WAIT, STAYED]) window.setTimeout(() => { if (since) tell(); }, wait + 100);
  let entered = false;
  game.on("entered", () => { if (!entered) { entered = played = true; tell(); } });
  game.on("read", (section, project) => { seen.sections.add(section); if (project) seen.projects.add(project); });
  game.on("game", (which, state) => { if (state === "start") seen.games.add(which); });
  game.on("childhood", (there) => { if (there) seen.games.add("portal"); });
  game.on("link", (href) => seen.links.add(href));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") { since = performance.now(); return; }
    here = time(); since = 0;
    tell(true);
  });
  window.addEventListener("pagehide", () => { if (since) { here = time(); since = 0; tell(true); } });
  window.setInterval(() => { if (since && told) tell(); }, 180000); // in case the page never gets to say goodbye
}
