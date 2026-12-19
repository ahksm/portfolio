// Whether this browser may see what visitors made for adults (the 18+ builds of src/features/builder.js and whatever else
// the site keeps apart): localStorage "voxelAdult" is "1" only after the visitor has said they are 18 or older on the screen
// "adult" of src/gui.js, and "0" after a no or after it was switched off in the options. Every part reads this one key.
const KEY = "voxelAdult";

export function adult() {
  try { return localStorage.getItem(KEY) === "1"; } catch { return false; }
}
export function setAdult(yes) {
  try { localStorage.setItem(KEY, yes ? "1" : "0"); } catch { /* private mode: asked again next time */ }
}
