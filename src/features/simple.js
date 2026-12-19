// The way out of the game for whoever does not want to play: a labelled button in the top left corner at any moment, and
// once a visit an offer to someone who seems lost: stands where they came in for half a minute, clicks and taps without
// walking, or gets a picture too slow to play. Both lead to the simple view (src/simple-view.js).
import { pick } from "../lang.js";
import { progress } from "../progress.js";
import { onChange } from "../settings.js";
import { simplePage, chose } from "../simple-view.js";

const TEXT = {
  corner: { en: "Simple view", ru: "Без игры" },
  cornerLabel: { en: "Simple view: projects, experience and contacts on one page", ru: "Посмотреть без игры: проекты, опыт и контакты на одной странице" },
  lost: {
    en: ["You can skip the game", "Projects, experience and contacts are also on one simple page."],
    ru: ["Можно и без игры", "Проекты, опыт и контакты есть и на обычной странице."]
  },
  slow: {
    en: ["The game is slow here", "It is heavy for this device. Everything is also on one simple page."],
    ru: ["Игра тормозит", "Для этого устройства она тяжёлая. Всё то же есть на обычной странице."]
  },
  go: { en: "Simple view", ru: "Посмотреть без игры" },
  stay: { en: "Keep playing", ru: "Играть дальше" }
};

const OFFERED = "voxelOffered"; // sessionStorage: once a visit, reloads included
const STILL = 25; // seconds in the world without walking off
const TAPS = 10; // clicks or taps without walking off
const AWAY = 3; // blocks from where one came in that count as walking
const SLOW = 14; // frames a second, for three windows of four seconds in a row
const SEASONED = 150; // blocks walked on earlier visits: such a visitor is not lost

const el = (tag, props = {}, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };
const offeredBefore = () => { try { return sessionStorage.getItem(OFFERED) === "1"; } catch { return false; } };

export function simpleView(game) {
  const { gui, player } = game;
  const click = () => game.audio.ui?.("click");
  const leave = () => { click(); chose("simple"); gui.linkOpened(simplePage()); };
  let shown = null; // the offer on the screen: { lang(), close(), tick(delta) }

  // ---------- The corner ----------

  // With the cursor caught by the game a click cannot reach it: the key that frees the cursor stands beside the word.
  const word = el("span"), key = el("kbd", { textContent: "Esc" });
  const corner = el("a", { className: "button simple-corner", href: simplePage(), onclick: leave }, word, key);
  // One column in the corner: the offer comes under the button, however many lines the button takes on a small phone.
  const box = el("div", { className: "simple-box", hidden: true }, corner);
  document.body.append(box);
  onChange("lang", () => {
    word.textContent = pick(TEXT.corner);
    corner.ariaLabel = pick(TEXT.cornerLabel);
    corner.href = simplePage();
    if (shown) shown.lang();
  });
  document.addEventListener("pointerlockchange", () => document.body.classList.toggle("locked", Boolean(document.pointerLockElement)));

  // ---------- The offer ----------

  let offered = offeredBefore();
  const from = player.pos.clone();
  let still = 0, taps = 0, walked = false;
  const fps = { frames: 0, since: 0, low: 0 };
  game.on("entered", () => { from.copy(player.pos); still = 0; taps = 0; walked = false; fps.low = 0; fps.since = 0; });
  game.on("left", () => shown?.close());

  // Clicks of the mouse on the world, and short taps of a finger where it looks around; not the hotbar or the buttons.
  let down = null;
  window.addEventListener("pointerdown", (event) => {
    if (gui.atTitle || walked || !(event.target === game.renderer.domElement || event.target.closest?.(".touch-look"))) return;
    if (event.pointerType === "mouse") taps += 1;
    else down = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp };
  }, true);
  window.addEventListener("pointerup", (event) => {
    if (down?.id === event.pointerId && event.timeStamp - down.at < 300 && Math.hypot(event.clientX - down.x, event.clientY - down.y) < 12) taps += 1;
    if (down?.id === event.pointerId) down = null;
  }, true);

  function offer(kind) {
    if (shown) return;
    offered = true;
    try { sessionStorage.setItem(OFFERED, "1"); } catch { /* private mode */ }
    // A click must be able to reach the buttons; the menu does not open for that, a click on the world goes on playing.
    if (!game.isTouch && document.pointerLockElement) game.releasePointer();
    // Whoever taps and clicks a lot may hit the offer the moment it comes: the first second it takes nothing.
    const since = performance.now(), early = (event) => { if (performance.now() - since > 1000) return false; event.preventDefault(); return true; };
    const name = el("p", { className: "name" }), text = el("p", { className: "text" });
    const go = el("a", { className: "button", href: simplePage(), onclick: (event) => { if (!early(event)) leave(); } });
    const stay = el("button", { className: "button", type: "button", onclick: (event) => { if (early(event)) return; click(); close(); if (!game.isTouch) game.capturePointer(); } });
    const node = el("div", { className: "simple-offer", role: "dialog" }, name, text, el("div", { className: "simple-offer-buttons" }, go, stay));
    const at = player.pos.clone();
    let age = 0;
    function lang() {
      [name.textContent, text.textContent] = pick(TEXT[kind]);
      go.textContent = pick(TEXT.go); go.href = simplePage();
      stay.textContent = pick(TEXT.stay);
      node.ariaLabel = name.textContent;
    }
    function close() {
      if (shown !== self) return;
      shown = null;
      node.classList.remove("in");
      setTimeout(() => node.remove(), 400);
    }
    // It goes by itself once the visitor walks off, or after a while.
    function tick(delta) {
      age += delta;
      if (age > 45 || Math.hypot(player.pos.x - at.x, player.pos.z - at.z) > AWAY + 1) close();
    }
    const self = { lang, close, tick };
    lang();
    box.append(node);
    requestAnimationFrame(() => node.classList.add("in"));
    game.audio.ui?.("toast");
    shown = self;
  }
  game.offerSimple = offer; // ("lost" | "slow"), for checks

  game.onFrame((delta) => {
    box.hidden = gui.atTitle;
    if (gui.atTitle) return;
    // A menu takes the offer away; the pause menu has the same button.
    if (shown && (gui.screen || game.reader?.open || gui.box.open)) shown.close();
    shown?.tick(delta);
    if (offered) return;
    const busy = gui.screen || game.reader?.open || gui.box.open || game.games?.running || player.vehicle;

    // A picture too slow to play, measured by the clock: delta is capped.
    const now = performance.now();
    if (busy || document.hidden || !fps.since) { fps.since = now; fps.frames = 0; } else {
      fps.frames += 1;
      if (now - fps.since > 4000) {
        fps.low = fps.frames / ((now - fps.since) / 1000) < SLOW ? fps.low + 1 : 0;
        fps.since = now; fps.frames = 0;
        if (fps.low >= 3) { offer("slow"); return; }
      }
    }

    if (walked || busy || progress.stats.distance > SEASONED) return;
    if (Math.hypot(player.pos.x - from.x, player.pos.z - from.z) > AWAY) { walked = true; return; }
    still += delta;
    if (still > STILL || (taps >= TAPS && still > 6)) offer("lost");
  });
}
