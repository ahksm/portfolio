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
export const SNOW = { ...base, paper: "#f5f9fc", breath: "#d3e5f4", grid: "#d5e1ea", key: "#fff6e8", keyPower: 1.35, sky: "#cfe3f7", ground: "#c3d0dd", back: "#a6d0ff", edge: "#12b76a", flake: "#a9c4da" };
export const END = { ...base, paper: "#0b0612", breath: "#2a1445", grid: "#2b1d40", ink: "#f3f0c8", key: "#fdf6d0", keyPower: 1.25, sky: "#8c6fc0", ground: "#3a2160", back: "#c08bff", edge: "#e7e9a4", flake: "#d9c7ff", flakes: 0.55, stars: 1, night: 0.75, light: "#d8c8ff", negative: 1 };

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
