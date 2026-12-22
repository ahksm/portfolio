// About: he is clear blue ice. His name stands behind him from edge to edge; turned on, it makes room for the text, whose lines
// keep to his outline, on his left and on his right by turns, and move with it when he does. After the last words the name
// comes again. Whoever hits the ice cracks it: at the fourth blow he bursts, and is there again.
import * as THREE from "three";
import { fontsFor, linesOf, makeLetters } from "../letters.js";
import { END_INK, ICE } from "../palettes.js";
import { el } from "../words.js";

const ROWS = 56; // his outline is asked for in so many rows of the window
const REACH = 1.6; // how far his hands go to the side, in units of the stage
const BLOWS = [0.26, 0.56, 0.9]; // how much is cracked after each; the next one is the last
const CAP = 0.71; // height of a capital, in sizes of the letters
const ease = (k) => k * k * (3 - 2 * k), clamp = (v, low = 0, high = 1) => Math.max(low, Math.min(high, v));

export default {
  id: "about", mist: 0.82, rocks: 0.42, palette: ICE, zero: END_INK,
  look: { clear: 1, tint: "#83bfff", gloss: 0.6, rim: "#ffffff", rimLight: 0.35 },
  zeroLook: { clear: 1, tint: "#a583ff", gloss: 0.6, rim: "#efe2ff", rimLight: 0.4 },
  words: () => ({ strip: null, list: [] }),

  async build(stage) {
    const { data: { about }, view, say, family, figure } = stage, phrases = about.text;
    const giant = makeLetters({ family }), letters = makeLetters({ family }), group = new THREE.Group(); group.add(giant.mesh, letters.mesh);
    await fontsFor(family, about.name.join("") + phrases.join(""));
    let shown = 0, target = 0;

    // ---------- What can be read and pressed without seeing the picture ----------
    const said = el("div", { className: "st-own st-said" }, el("h2", { textContent: about.name.join(" ") }), ...phrases.map((text) => el("p", { textContent: text })));
    const hint = el("p", { className: "st-own st-hint", attrs: { "aria-hidden": "true" }, textContent: view.narrow || stage.phone ? say.swipe : say.scroll });
    const blow = el("button", { type: "button", className: "st-own st-blow", textContent: say.hit, onclick: () => strike(null) });

    // ---------- Where everything is, in pixels of the window; the whole of it is `long`, then it begins again ----------
    let lines = [], big = [], size = 40, step = 50, long = 1000, slot = 340, last = 0, before = "";
    function lay() {
      const { width, height, narrow, tall } = view, key = `${width} ${height} ${stage.ratio}`;
      if (key === before) return;
      before = key;
      const scale = height / tall, pad = narrow ? 18 : clamp(width * 0.022, 16, 44), gap = narrow ? 0 : clamp(width * 0.02, 12, 34);
      const wide = narrow ? width - pad * 2 : width / 2 - REACH * scale - gap - pad;
      const word = Math.max(...phrases.flatMap((text) => text.split(" ")).map((text) => letters.measure({ text, size: 100 }))) / 100;
      size = Math.floor(Math.min(narrow ? width * 0.071 : height * 0.052, 62, wide / (narrow ? 11 : 9.8), wide / word));
      step = Math.round(size * 1.28);

      // The name: one word under the other, each as wide as the window; in a very low window both in one line.
      const m = narrow ? 8 : width * 0.012, fit = (text) => (width - m * 2) / (giant.measure({ text, size: 100, spacing: -0.055 }) / 100);
      let words = about.name.map((text) => ({ text, size: fit(text), spacing: -0.055 })), air = Math.max(10, height * 0.035), high = words.reduce((sum, one) => sum + one.size * CAP, air);
      if (high > height * 0.76) { const text = about.name.join(" "); words = [{ text, size: fit(text), spacing: -0.055 }]; high = words[0].size * CAP; air = 0; }
      giant.write(words, stage.ratio);
      let y = narrow ? Math.max(88, height * 0.15) : height * 0.49 - high / 2;
      big = words.map((one, i) => { const place = { line: i, x: m - one.size * 0.02, y: y + one.size * CAP / 2 }; y += one.size * CAP + air; return place; });

      // The text: every phrase on one side, the next one on the other.
      const measure = (text) => letters.measure({ text, size }), texts = [];
      let down = height * 1.02; lines = [];
      phrases.forEach((phrase, i) => {
        last = down;
        for (const text of linesOf(phrase, wide, measure)) { lines.push({ line: texts.length, y: down, side: i % 2 ? 1 : -1, pad, gap, wide }); texts.push({ text, size }); down += step; }
        down += step * (narrow ? 1.1 : 0.55);
      });
      letters.write(texts, stage.ratio); letters.before(narrow); // beside him there is no room on a phone: it passes in front of him
      const whole = down + height * 0.16, turns = Math.round(whole / (height * 0.42));
      long = whole; slot = whole / turns; last = (last - height * 0.4) / slot;
      for (const one of [giant, letters]) one.uniforms.uWindow.value.set(width, height);
      sides = null;
    }

    // ---------- His outline ----------
    const rows = new Array(ROWS), free = [new Float32Array(ROWS), new Float32Array(ROWS)];
    let sides = null; // how far from the middle of the window he goes, for every row: [left, right], in pixels, smoothed
    function follow(dt) {
      const { height, tall, far } = view, scale = height / tall, near = 0.3;
      figure.outline(rows, { far, tall });
      for (let i = 0; i < ROWS; i += 1) for (const side of [0, 1]) {
        // What is close above and below counts too, or a line would touch his elbow with its corner.
        let most = near;
        for (let k = Math.max(0, i - 2); k <= Math.min(ROWS - 1, i + 2); k += 1) if (rows[k]) most = Math.max(most, side ? rows[k][1] : -rows[k][0]);
        free[side][i] = most * scale;
      }
      const soft = sides ? 1 - Math.exp(-dt * 7) : 1; sides ??= [new Float32Array(ROWS), new Float32Array(ROWS)];
      for (const side of [0, 1]) for (let i = 0; i < ROWS; i += 1) {
        let sum = 0, weight = 0;
        for (let k = -4; k <= 4; k += 1) { const at = clamp(i + k, 0, ROWS - 1), w = 5 - Math.abs(k); sum += free[side][at] * w; weight += w; }
        sides[side][i] += (sum / weight - sides[side][i]) * soft;
      }
    }
    const beside = (y, side) => { const at = clamp(y / view.height * ROWS - 0.5, 0, ROWS - 1), i = Math.floor(at), k = at - i; return sides[side][i] * (1 - k) + sides[side][Math.min(ROWS - 1, i + 1)] * k; };

    // ---------- The ice ----------
    let blows = 0, crack = 0;
    function strike(pointer) {
      if (!figure.mesh.visible) return;
      blows += 1;
      figure.knock((pointer ? Math.sign(pointer.px - view.width / 2) || 1 : blows % 2 ? 1 : -1) * (0.8 + blows * 0.25));
      const tint = stage.zero ? "#c9b0ff" : "#c4e4ff";
      if (blows <= BLOWS.length) { stage.chip(pointer, tint, 8 + blows * 6); return; }
      blows = 0; stage.shatter(tint);
    }

    return {
      group, nodes: [said, hint, blow], feel: { wheel: 0.34, touch: 0.42, drift: 0 },
      get slots() { return last + 0.4; }, // the next section is named with his last words, not after them
      ready: Promise.resolve(), current: 0,
      him: { hint: () => ({ text: say.hit }), tap: strike, quiet: true },
      enter() { target = 1; blows = 0; crack = figure.uniforms.uCrack.value = 0; lay(); }, leave() { target = 0; },
      size: lay,
      frame(dt) {
        shown += Math.max(-dt * 3.2, Math.min(dt * 0.95, target - shown));
        if (!lines.length) return;
        follow(dt);
        if (!figure.mesh.visible) crack = 0;
        crack += ((BLOWS[blows - 1] ?? 0) - crack) * (1 - Math.exp(-dt * 16));
        if (target) figure.uniforms.uCrack.value = crack;
        const begun = Math.abs(stage.turn.at) > 0.35; for (const node of [hint, blow]) node.classList.toggle("gone", begun);
      },
      pose(zero, palette, time) {
        if (!lines.length || !sides) return;
        const { width, height } = view, loose = ease(zero), at = stage.turn.at * slot, ink = palette.ink;
        const free = view.narrow ? 5 : 9; // the name goes from edge to edge: it has little room to float
        const show = (y) => clamp(shown * 1.9 - 0.9 * clamp(y / height));
        for (const one of [giant, letters]) { one.uniforms.uInk.value.copy(ink); one.uniforms.uShift.value.set(-stage.camera.position.x * 14, stage.camera.position.y * 14); }
        if (view.narrow && target) {
          // The text passes in front of him there: light letters need darker ice.
          const gone = ((at % long) + long) % long, over = ease(clamp(Math.min(gone, long - gone) / (height * 0.4)));
          figure.tune({ shade: 1 - 0.62 * over * loose });
        }
        giant.begin(); letters.begin();
        // Everything that is in the window now, of this round and of the one before or after it.
        for (let round = Math.floor((at - height) / long); round <= Math.ceil((at + height) / long); round += 1) {
          const from = round * long - at;
          for (const { line, x, y } of big) { const down = y + from; if (down > -height * 0.4 && down < height * 1.4) giant.put(line, x + Math.sin(time * 0.3 + line * 2) * free * loose, down + Math.sin(time * 0.4 + line) * 10 * loose, { show: show(down), tilt: Math.sin(time * 0.23 + line * 2.4) * 0.03 * loose }); }
          for (const { line, y, side, pad, gap, wide } of lines) {
            const down = y + from; if (down < -step || down > height + step) continue;
            const long2 = letters.width(line), drift = Math.sin(time * 0.6 + line * 1.7) * size * 0.16 * loose;
            const x = view.narrow ? (side < 0 ? pad : width - pad - long2) : side < 0 ? Math.max(pad, width / 2 - beside(down, 0) - gap - long2) : Math.min(width - pad - wide, width / 2 + beside(down, 1) + gap);
            // On a phone the switches are under the text, not beside it: the lines are gone before they get there.
            const strong = view.narrow ? clamp((height - 88 - down) / (step * 1.6)) : 1;
            if (strong) letters.put(line, x + drift, down, { strong, show: show(down), tilt: Math.sin(time * 0.41 + line * 2.1) * 0.035 * loose });
          }
        }
        giant.end(); letters.end();
      },
      glows: () => [], targets: () => [], hint: () => null, tap() {}, go() {}, openCurrent() {}, place: () => -1,
      dispose() { giant.dispose(); letters.dispose(); }
    };
  }
};
