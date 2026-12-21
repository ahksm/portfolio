// Player settings shared by the menus, the renderer and the sound engine.
// Saved in localStorage; `onChange(key, fn)` runs fn now and after every change.
const KEY = "voxelSettings";
const defaults = {
  lang: navigator.language?.toLowerCase().startsWith("ru") ? "ru" : "en",
  shaders: "auto", // auto | fancy | fast | off
  time: "day", // day | night
  snow: "light", // falling snow: light | heavy | off
  allay: "on", // the guide: on | off
  music: 0.5, // 0..1
  sound: 0.8 // 0..1
};
const listeners = new Map();

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; }
}

export const settings = { ...defaults, ...load() };
if (typeof settings.snow === "boolean") settings.snow = settings.snow ? "light" : "off"; // saved before there was light snow
delete settings.adult;
delete settings.voice; // the allay spoke aloud once; it writes in the chat only now

// Whether this browser may see what the AI has marked 18+ (nicknames, builds): localStorage "voxelAdult" is "1" only after
// the visitor has said they are 18 or older (the options, src/gui.js). Every part that shows such things reads that key
// itself, so it is kept apart from the other settings: settings.adult reads it, setSetting("adult", true | false) writes it.
export const ADULT = "voxelAdult";
Object.defineProperty(settings, "adult", { enumerable: false, get: () => { try { return localStorage.getItem(ADULT) === "1"; } catch { return false; } } });
const told = (key, value) => { for (const fn of listeners.get(key) ?? []) fn(value); };

export function setSetting(key, value) {
  if (settings[key] === value) return;
  if (key === "adult") {
    try { localStorage.setItem(ADULT, value ? "1" : "0"); } catch { /* private mode */ }
    told(key, settings.adult);
    return;
  }
  settings[key] = value;
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* private mode */ }
  told(key, value);
}
// Another tab has changed it.
window.addEventListener("storage", (event) => { if (event.key === ADULT) told("adult", settings.adult); });

export function onChange(key, fn) {
  if (!listeners.has(key)) listeners.set(key, new Set());
  listeners.get(key).add(fn);
  fn(settings[key]);
}
