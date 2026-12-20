// The game on a phone is made for a sideways screen: held upright, a cover asks to turn the phone, and offers the
// simple view to whoever cannot or will not. Only while playing; the title screen and its menus work upright.
import { t } from "./lang.js";
import { chose, simplePage } from "./simple-view.js";

export function createRotate(isTouch) {
  if (!isTouch) return { update() {} };
  const upright = window.matchMedia("(orientation: portrait)");
  const cover = document.createElement("div");
  cover.className = "rotate";
  cover.hidden = true;
  cover.setAttribute("role", "alertdialog");
  const phone = Object.assign(document.createElement("div"), { className: "rotate-phone" });
  const title = Object.assign(document.createElement("p"), { className: "rotate-title" });
  const text = Object.assign(document.createElement("p"), { className: "rotate-text" });
  const away = Object.assign(document.createElement("a"), { className: "rotate-simple" });
  away.addEventListener("click", () => chose("simple"));
  cover.append(phone, title, text, away);
  // Nothing under the cover may be touched by accident.
  for (const type of ["touchstart", "touchmove", "pointerdown"]) cover.addEventListener(type, (event) => event.stopPropagation(), { passive: true });
  document.body.append(cover);

  let shown = false;
  function update(playing) {
    const want = playing && upright.matches;
    if (want === shown) return;
    shown = want;
    if (want) {
      title.textContent = t("rotate.title");
      text.textContent = t("rotate.text");
      away.textContent = t("rotate.simple");
      away.href = simplePage();
      // Android turns the screen itself in full screen; iPhones ignore it.
      screen.orientation?.lock?.("landscape")?.catch?.(() => {});
    }
    cover.hidden = !want;
    document.body.classList.toggle("turn-phone", want);
  }
  return { update };
}
