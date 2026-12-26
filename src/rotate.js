// The game on a phone is made for a sideways screen: held upright, a cover asks to turn the phone, and offers to play
// upright anyway or the simple view. Only while playing; the title screen and its menus work upright.
// The browser inside an app (Instagram, Facebook, TikTok, Telegram and others) often cannot turn at all, whatever the
// phone's auto-rotate says: there the cover is not shown, and the game is played upright as it is.
import { t } from "./lang.js";
import { chose, simplePage } from "./simple-view.js";

const KEY = "voxelUpright"; // "1": this visit plays upright
export const INSIDE_APP = /\b(?:Instagram|FBAN|FBAV|FB_IAB|FBIOS|Threads|Barcelona|TikTok|musical_ly|BytedanceWebview|Snapchat|Telegram|TelegramBot|WhatsApp|Line\/|VKClient|MicroMessenger|Twitter)\b|; wv\)/i;
const remembered = () => { try { return sessionStorage.getItem(KEY) === "1"; } catch { return false; } };

export function createRotate(isTouch, agent = navigator.userAgent) {
  if (!isTouch) return { update() {} };
  let allowed = INSIDE_APP.test(agent) || remembered();
  const upright = window.matchMedia("(orientation: portrait)");
  const cover = document.createElement("div");
  cover.className = "rotate";
  cover.hidden = true;
  cover.setAttribute("role", "alertdialog");
  const phone = Object.assign(document.createElement("div"), { className: "rotate-phone" });
  const title = Object.assign(document.createElement("p"), { className: "rotate-title" });
  const text = Object.assign(document.createElement("p"), { className: "rotate-text" });
  // Upright is cramped, but it works: the pad, the jump and the hotbar have an upright place of their own.
  const stay = Object.assign(document.createElement("button"), { type: "button", className: "rotate-simple rotate-stay" });
  stay.addEventListener("click", () => {
    allowed = true;
    try { sessionStorage.setItem(KEY, "1"); } catch { /* private mode */ }
    update(true);
    window.dispatchEvent(new Event("resize"));
  });
  const away = Object.assign(document.createElement("a"), { className: "rotate-simple" });
  away.addEventListener("click", () => chose("simple"));
  cover.append(phone, title, text, stay, away);
  // Nothing under the cover may be touched by accident.
  for (const type of ["touchstart", "touchmove", "pointerdown"]) cover.addEventListener(type, (event) => event.stopPropagation(), { passive: true });
  document.body.append(cover);

  let shown = false;
  function update(playing) {
    const want = playing && upright.matches && !allowed;
    if (want === shown) return;
    shown = want;
    if (want) {
      title.textContent = t("rotate.title");
      text.textContent = t("rotate.text");
      stay.textContent = t("rotate.stay");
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
