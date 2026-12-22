// The colours of the worlds. A section names one for the day and one for "Zero gravity"; the stage goes from one to the other
// over half a second and tells the page its ink through CSS variables.
//   paper, breath: the background and the colour that drifts through it; grid: the lines of the drum
//   blend: "difference" turns the words into the opposite of whatever passes behind them, for a white or a black world;
//          "ink" writes them in the colour ink, for a strong colour
//   key, sky, ground, back: the light on him; edge: the pixels he falls apart into; glow: how strongly cards light him
//   flake, flakes: colour of the snow or dust and how much of it; stars 0..1
//   light, night: for the little buildings, ores and items (uLight, uNight in src/stage/models.js)
//   negative: 0 the cards as they are, 1 their dark opposite
import * as THREE from "three";

const base = { blend: "difference", ink: "#0c1410", stars: 0, negative: 0, night: 0, light: "#ffffff", glow: 1, flakes: 1 };
export const SNOW = { ...base, paper: "#fafcfe", breath: "#d8e8f6", grid: "#d3e0ea", key: "#ffeed4", keyPower: 2.1, sky: "#9dbbe0", ground: "#7c94b2", back: "#bfe0ff", edge: "#12b76a", flake: "#a9c4da" };
export const END = { ...base, paper: "#0b0612", breath: "#2a1445", grid: "#2b1d40", ink: "#f3f0c8", key: "#fdf6d0", keyPower: 1.25, sky: "#8c6fc0", ground: "#3a2160", back: "#c08bff", edge: "#e7e9a4", flake: "#d9c7ff", flakes: 0.55, stars: 1, night: 0.75, light: "#d8c8ff", negative: 1 };
export const END_INK = { ...END, blend: "ink" }; // where nothing pale passes behind the words
// Skills: deepslate, lit by amethyst. Experience: the amber of a lamp. About: a cold clear morning over ice. Contact: emerald.
export const DEEP = { ...base, paper: "#17181f", breath: "#3e2d69", grid: "#2d2d3c", blend: "ink", ink: "#f4f0ff", key: "#f0e6ff", keyPower: 1.9, sky: "#7b74a6", ground: "#3a2f57", back: "#b690ff", edge: "#a66bff", flake: "#b99af0", flakes: 0.6, night: 0.42, light: "#d9d2f5", glow: 1.25 };
export const AMBER = { ...base, blend: "ink", ink: "#1d1003", paper: "#f9ab1d", breath: "#ffcb52", grid: "#e2920f", key: "#fff1d2", keyPower: 2.1, sky: "#ffd992", ground: "#a65a10", back: "#ffe9b0", edge: "#7a3208", flake: "#fff0c4", flakes: 0.45, light: "#fff2da" };
export const ICE = { ...base, blend: "ink", ink: "#07204a", paper: "#dcecfb", breath: "#8fc1f6", grid: "#b7d5f2", key: "#ffffff", keyPower: 1.9, sky: "#b7d8ff", ground: "#5f93cf", back: "#ffffff", edge: "#3d8bf0", flake: "#ffffff", flakes: 0.9, light: "#eaf5ff" };
export const EMERALD = { ...base, blend: "ink", ink: "#03170c", paper: "#1fbb72", breath: "#5fe0a1", grid: "#17a663", key: "#fff6df", keyPower: 2.1, sky: "#a6f0cb", ground: "#0b6b40", back: "#d5ffe8", edge: "#053d23", flake: "#e2ffef", flakes: 0.7, light: "#ffffff" };

const COLOURS = ["paper", "breath", "grid", "ink", "key", "sky", "ground", "back", "edge", "flake", "light"], NUMBERS = ["keyPower", "stars", "negative", "night", "glow", "flakes"];
export const blank = () => Object.fromEntries([...COLOURS.map((key) => [key, new THREE.Color()]), ...NUMBERS.map((key) => [key, 0])]);
export function read(palette) {
  const out = blank();
  for (const key of COLOURS) out[key].set(palette[key]);
  for (const key of NUMBERS) out[key] = palette[key];
  return out;
}
export function blendInto(out, a, b, k) {
  for (const key of COLOURS) out[key].copy(a[key]).lerp(b[key], k);
  for (const key of NUMBERS) out[key] = a[key] + (b[key] - a[key]) * k;
  return out;
}
