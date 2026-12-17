// Tells akasymov that somebody has been here: /api/visit (worker/visits.js) gets a few words at the start
// and a summary when the page is put away. No cookies, nothing that follows the visitor to other sites;
// browsers that ask not to be tracked are left alone. The owner opens /?me once and is not counted.
import { settings } from "../settings.js";
import { progress } from "../progress.js";

const MINE = "voxelMe", WAIT = 6000;

export function visits(game) {
  const mine = () => { try { return Boolean(localStorage.getItem(MINE)); } catch { return false; } };
  const address = new URL(window.location.href);
  if (address.searchParams.has("me")) {
    try { localStorage.setItem(MINE, "1"); } catch { /* private mode */ }
    address.searchParams.delete("me");
    window.history.replaceState(null, "", address);
  }
  if (mine() || navigator.webdriver || navigator.globalPrivacyControl || navigator.doNotTrack === "1" || !crypto.randomUUID || !/^https/.test(address.protocol)) return;

  const id = crypto.randomUUID(), seen = { sections: new Set(), projects: new Set(), games: new Set(), links: new Set() };
  game.talk.visit = id;
  let here = 0, since = document.visibilityState === "visible" ? performance.now() : 0, played = false, told = false;
  const lucky = progress.lucky.length;
  let came = "";
  try { came = document.referrer && new URL(document.referrer).hostname; } catch { /* not an address */ }
  if (came === address.hostname) came = "";
  came ||= (address.searchParams.get("utm_source") ?? "").slice(0, 60);

  const time = () => here + (since ? performance.now() - since : 0);
  function tell(over = false) {
    if (!told && time() < WAIT && !played) return; // a page closed at once is not a visit
    told = true;
    if (progress.lucky.length > lucky) seen.games.add("lucky");
    const data = { id, over, played, seconds: Math.round(time() / 1000), day: progress.days.length, lang: settings.lang, touch: document.body.classList.contains("touch"), from: came.replace(/^www\./, "") };
    for (const [name, values] of Object.entries(seen)) data[name] = [...values];
    navigator.sendBeacon("/api/visit", new Blob([JSON.stringify(data)], { type: "application/json" }));
  }

  window.setTimeout(tell, WAIT + 100);
  game.on("entered", () => { if (!played) { played = true; tell(); } });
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
