// Player settings shared by the menus, the renderer and the sound engine.
// Saved in localStorage; `onChange(key, fn)` runs fn now and after every change.
const KEY = "voxelSettings";
const defaults = {
  lang: navigator.language?.toLowerCase().startsWith("ru") ? "ru" : "en",
  shaders: "auto", // auto | fancy | fast | off
  time: "day", // day | night
  snow: "light", // falling snow: light | heavy | off
  allay: "on", // the guide: on | off
  voice: "on", // whether the guide speaks aloud as well: on | off
  music: 0.5, // 0..1
  sound: 0.8 // 0..1
};
const listeners = new Map();

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; }
}

export const settings = { ...defaults, ...load() };
if (typeof settings.snow === "boolean") settings.snow = settings.snow ? "light" : "off"; // saved before there was light snow

export function setSetting(key, value) {
  if (settings[key] === value) return;
  settings[key] = value;
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* private mode */ }
  for (const fn of listeners.get(key) ?? []) fn(value);
}

export function onChange(key, fn) {
  if (!listeners.has(key)) listeners.set(key, new Set());
  listeners.get(key).add(fn);
  fn(settings[key]);
}
