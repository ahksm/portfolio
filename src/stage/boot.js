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
let stage = null, making = null;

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
  html.classList.add("on-stage");
  if (stage) { stage.show(true); stage.follow(); return; }
  if (making) return;
  loader.hidden = seenBefore; root.hidden = false;
  const began = performance.now();
  let share = 0; const progress = (to) => { share = Math.max(share, to); crack(share); };
  progress(0.08);
  // The files come in one after another; between them the block goes on cracking a little by itself.
  const creep = setInterval(() => progress(Math.min(share + 0.03, 0.7)), 180);
  try {
    if (!document.querySelector("link[data-stage]")) await new Promise((done, stop) => { document.head.append(Object.assign(document.createElement("link"), { rel: "stylesheet", href: data.css, onload: done, onerror: () => stop(new Error("no styles")) })); });
    making = import("./stage.js").then(({ makeStage }) => { progress(0.45); return makeStage({ root, data, say, lang, calm, phone, progress, onList: () => { keep("list"); list(); toggle.focus({ preventScroll: true }); }, onPage: list, onFail: fail }); });
    stage = await making;
  } catch (error) { console.warn(error); fail(error.message); return; } finally { clearInterval(creep); }
  if (new URLSearchParams(location.search).has("stage")) window.stage = stage; // for checks
  try { sessionStorage.setItem("stageSeen", "1"); } catch { /* private mode */ }
  crack(1);
  const block = loader.hidden ? null : { size: loader.querySelector(".stage-block").offsetWidth, turn: [28 * Math.PI / 180, 45 * Math.PI / 180, 0] };
  if (block && performance.now() - began < 500) await new Promise((done) => { setTimeout(done, 220); }); // one look at the block, at least
  const field = getComputedStyle(loader).backgroundColor;
  await stage.open({ field, block });
  requestAnimationFrame(() => { loader.hidden = true; });
}
function fail(why) { console.warn(`stage: ${why}`); html.classList.remove("on-stage"); root.hidden = true; root.replaceChildren(); stage = null; toggle.hidden = true; }

// The way back to the stage, in the bar of the page.
const toggle = document.querySelector(".to-stage");
const can = able();
if (can) { toggle.hidden = false; toggle.addEventListener("click", () => { keep("stage"); if (!location.hash || document.getElementById(location.hash.slice(1))) history.replaceState(null, "", "#projects"); show(); }); }
window.stageAlive = true;
if (html.classList.contains("on-stage")) { if (can) show(); else fail("no graphics card for it"); }
