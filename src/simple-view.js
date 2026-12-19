// The simple view: the portfolio as a plain page without the game (work/simple-site.mjs), /simple/ in Russian and
// /en/simple/ in English. Every way to it goes through here, so that the choice is remembered in one place: the title
// screen puts the one taken last first, and asks again on every visit.
import { settings } from "./settings.js";

const KEY = "voxelChoice"; // "game" or "simple"; index.html and the simple page write it too

export const simplePage = () => (settings.lang === "ru" ? "/simple/" : "/en/simple/");
// The short name of the way out, where a button has no room for more: the corner of the game, the nickname question.
export const SHORT = { en: "Simple view", ru: "Без игры" };

export function chose(choice) {
  try { localStorage.setItem(KEY, choice); } catch { /* private mode */ }
}

export function lastChoice() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}
