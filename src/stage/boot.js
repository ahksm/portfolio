// Who gets the stage, and what is shown until it stands. The page itself is complete without it (work/simple-site.mjs): search
// engines, whoever asks for less motion or less data, and whoever chose the list read that. A line in its head has already
// decided what to show first (html.on-stage); this file is small, everything heavy comes after it.
const html = document.documentElement;
const { say, lang, ...data } = JSON.parse(document.getElementById("stage-data").textContent);
const KEY = "simpleView"; // "stage" or "list": the last choice, kept in the browser
const keep = (choice) => { try { localStorage.setItem(KEY, choice); } catch { /* private mode */ } };
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const phone = matchMedia("(max-width: 760px), (pointer: coarse) and (max-height: 500px)").matches;
const root = document.getElementById("stage"), loader = document.querySelector(".stage-loader");
let stage = null, making = null, opened = false, skipped = false;

const seenBefore = (() => { try { return sessionStorage.getItem("stageSeen") === "1"; } catch { return false; } })();
function crack(share) { loader.style.setProperty("--n", Math.min(9, Math.floor(share * 10))); loader.dataset.at = Math.min(9, Math.floor(share * 10)); }

function able() {
  if (window.stageForce) return true; // for checks on a machine without a graphics card
  try {
    const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true }), ok = Boolean(gl);
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return ok;
  } catch { return false; }
}

// The page as a plain document. at: a part of it to go to.
function list(at) {
  html.classList.remove("on-stage"); root.hidden = true; stage?.show(false);
  const node = at && document.getElementById(at);
  if (node) node.scrollIntoView(); else scrollTo(0, 0);
}
async function show() {
  html.classList.add("on-stage"); skipped = false;
  if (opened) { stage.show(true); stage.follow(); return; }
  loader.hidden = seenBefore; root.hidden = false;
  making ??= load();
  if (await making && !skipped && !opened) await open();
}
const began = performance.now();
async function load() {
  let share = 0; const progress = (to) => { share = Math.max(share, to); crack(share); };
  progress(0.08);
  // The files come in one after another; between them the block goes on cracking a little by itself.
  const creep = setInterval(() => progress(Math.min(share + 0.03, 0.7)), 180);
  // A slow line: the page itself is here already, so nobody has to wait for the rest.
  const out = setTimeout(() => {
    const way = Object.assign(document.createElement("button"), { type: "button", className: "stage-skip", textContent: say.asList });
    way.addEventListener("click", () => { skipped = true; loader.hidden = true; list(); toggle.focus({ preventScroll: true }); });
    loader.removeAttribute("aria-hidden"); loader.append(way);
  }, 4000);
  try {
    const styles = new Promise((done, stop) => { document.head.append(Object.assign(document.createElement("link"), { rel: "stylesheet", href: data.css, onload: done, onerror: () => stop(new Error("no styles")) })); });
    const [{ makeStage }] = await Promise.all([import("./stage.js"), styles]);
    progress(0.45);
    stage = await makeStage({ root, data, say, lang, calm, phone, progress, onList: (at) => { keep("list"); list(at); toggle.focus({ preventScroll: true }); }, onPage: list, onFail: fail });
  } catch (error) { fail(error.message); return false; } finally { clearInterval(creep); clearTimeout(out); }
  if (new URLSearchParams(location.search).has("stage")) window.stage = stage; // for checks
  try { sessionStorage.setItem("stageSeen", "1"); } catch { /* private mode */ }
  crack(1);
  return true;
}
async function open() {
  opened = true; stage.show(true);
  const block = loader.hidden ? null : { size: loader.querySelector(".stage-block").offsetWidth, turn: [28 * Math.PI / 180, 45 * Math.PI / 180, 0] };
  if (block && performance.now() - began < 500) await new Promise((done) => { setTimeout(done, 220); }); // one look at the block, at least
  await stage.open({ field: getComputedStyle(loader).backgroundColor, block });
  requestAnimationFrame(() => { loader.hidden = true; });
}
function fail(why) { console.warn(`stage: ${why}`); html.classList.remove("on-stage"); root.hidden = true; root.replaceChildren(); stage = null; toggle.hidden = true; }

// The way back to the stage, in the bar of the page.
const toggle = document.querySelector(".to-stage");
const can = able();
if (can) { toggle.hidden = false; toggle.addEventListener("click", () => { keep("stage"); if (/^#(island|watchlist|services)$/.test(location.hash)) history.replaceState(null, "", "#projects"); show(); }); }
window.stageAlive = true;
if (html.classList.contains("on-stage")) { if (can) show(); else fail("no graphics card for it"); }
