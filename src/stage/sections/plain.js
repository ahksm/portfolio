// The first plain state of a section that has not been built yet: he in the middle, its rows in the list at the right, what the
// current row says at the left, and the way to that part of the plain page. A section of its own replaces it file by file.
import { END, SNOW } from "../palettes.js";

export const plain = (id, more = {}) => ({
  id, palette: SNOW, zero: END, look: {}, zeroLook: { tint: "#b9a6e6", rim: "#b77dff", rimLight: 0.6 }, ...more,
  words: ({ data, say }) => ({ strip: { label: say.sections[id], words: null }, listLabel: say.sections[id], list: data[id].map(({ name }) => name) }),
  async build(stage) {
    const rows = stage.data[id];
    let current = -1, on = false;
    return {
      ready: Promise.resolve(),
      enter() { current = -1; on = true; }, leave() { on = false; },
      get current() { return ((Math.round(stage.turn.aim) % rows.length) + rows.length) % rows.length; },
      frame() { if (on && this.current !== current) { current = this.current; stage.detail(rows[current]); } },
      pose() {}, glows: () => [], targets: () => [], hint: () => null, tap() {},
      go(place) { stage.input.bring(place, rows.length); }, openCurrent(place) { if (rows[place].href) location.assign(rows[place].href); }, place: () => -1,
      dispose() {}
    };
  }
});
