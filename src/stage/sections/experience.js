// Experience: one strong colour. The places he worked at and their years run past him in two waves of large letters. The one
// in front is dark, and the waves part under it for his role, the dates and what he did there. He is copper, and copper
// tells time in the game: for the job of today it is bright, for the first one it has gone green.
import * as THREE from "three";
import { fontsFor, makeLetters } from "../letters.js";
import { twoSkin } from "../looks.js";
import { AMBER, END_INK } from "../palettes.js";
import { el } from "../words.js";

const skin = twoSkin({ blot: 5.5, seed: 5, flat: 0.3 });
const FAINT = 0.52;
const ease = (k) => k * k * (3 - 2 * k), clamp = (v) => Math.max(0, Math.min(1, v));

export default {
  id: "experience", mist: 0.82, rocks: 0.42, palette: AMBER, zero: END_INK,
  look: { skin, two: { one: ["#4a1a0c", "#bf5c36", "#ffb892"], other: ["#0d3b34", "#3f9c83", "#b4f2d6"], share: 0, light: 0 }, gloss: 0.5, rim: "#fff0c8", rimLight: 0.5 },
  zeroLook: { skin, two: { one: ["#130b26", "#4b3a7c", "#b7a8ea"], other: ["#5c5a38", "#d2d296", "#fbf9d2"], share: 0, light: 0.05 }, gloss: 0.4, rim: "#c08bff", rimLight: 0.6 },
  words: ({ data, say }) => ({ strip: null, listLabel: say.sections.experience, list: data.experience.map(({ name }) => name) }),

  async build(stage) {
    const { data, view, say, family } = stage, jobs = data.experience, count = jobs.length;
    const letters = makeLetters({ family }), group = new THREE.Group(); group.add(letters.mesh);
    await fontsFor(family, jobs.map(({ name, years }) => name + years).join(""));
    let shown = 0, target = 0, current = -1, open = 0;

    // ---------- Its words ----------
    const last = jobs.at(-1).from, now = Math.max(...jobs.map(({ from }) => from));
    const role = el("p", { className: "st-role" }), where = el("p", { className: "st-where" }), dates = el("p", { className: "st-role" }), what = el("ul"), rest = el("button", { type: "button", className: "st-line", hidden: true });
    const left = el("div", { className: "st-own st-job" }, role, where), right = el("div", { className: "st-own st-job st-did" }, dates, what, rest);
    // The rows themselves are drawn; these lie over them, for a click and for Tab.
    const rows = jobs.map(({ name, years }, i) => el("button", { type: "button", attrs: { "aria-label": `${name}, ${years}` }, onclick: () => stage.input.bring(i, count) }));
    const nav = el("nav", { className: "st-own st-rows", attrs: { "aria-label": say.sections.experience } }, ...rows);
    function fill(i) {
      const job = jobs[i];
      role.textContent = job.role; dates.textContent = job.dates;
      where.replaceChildren(...[job.was, ...job.links.map(({ href, text }) => el("a", { href, textContent: text, target: "_blank", rel: "noopener" }))].filter(Boolean).flatMap((one, n) => (n ? [", ", one] : [one])), i ? "" : el("br"), i ? "" : el("a", { href: "/#tp=mine", textContent: say.ride }));
      what.replaceChildren(...job.bullets.map((text) => el("li", { textContent: text.replace(/ (\S{1,6})$/, "\u00a0$1") })));
      few(false);
    }
    // What he did has the room under the waves, on a phone only that under his knees: as many lines as fit, the rest on request.
    function few(all) {
      right.classList.toggle("all", all);
      const items = [...what.children]; items.forEach((li) => { li.hidden = false; }); rest.hidden = true;
      const room = view.narrow ? view.height * 0.12 : view.height - size * 2.92 - 134; let n = items.length;
      right.style.maxHeight = `${view.narrow ? view.height * 0.62 : view.height - size * 2.92 - 62}px`;
      if (all) { rest.hidden = what.offsetHeight <= room; rest.textContent = say.less; return; }
      while (n > 1 && what.offsetHeight > room) { n -= 1; items[n].hidden = true; }
      if (n < items.length) { rest.hidden = false; rest.textContent = say.more.replace("%s", items.length - n); }
    }
    rest.addEventListener("click", () => few(!right.classList.contains("all")));

    // ---------- Where everything is ----------
    let foot = 1e9, size = 30, line = 40, top = 300, gap = 200, pad = 90, sway = 30, before = "";
    function lay() {
      const key = `${view.width} ${view.height} ${stage.ratio}`;
      if (!left.isConnected) return;
      if (key !== before) {
        before = key;
        const { width, height, narrow } = view, style = getComputedStyle(left);
        pad = narrow ? 16 : parseFloat(style.left) || 90; sway = narrow ? width * 0.03 : width * 0.022;
        const long = Math.max(...jobs.map(({ name }) => letters.measure({ text: name, size: 100 }))) / 100;
        size = narrow ? Math.min(44, (width - 32) / long * 0.88) : Math.min(58, Math.max(height * 0.062, 25), (width * (width < 900 ? 0.5 : 0.36) - pad - sway) / long); // in a small window the longest one passes behind him
        line = Math.round(size * (narrow ? 2.1 : 1.32));
        letters.write([...jobs.map(({ name }) => ({ text: name, size })), ...jobs.map(({ years }) => ({ text: years, size }))], stage.ratio);
        letters.uniforms.uWindow.value.set(width, height);
      }
      // The highest of the texts says how far the waves part, so that nothing jumps from one place to the next.
      const kept = current; let high = 0;
      for (let i = 0; i < count; i += 1) { fill(i); high = Math.max(high, left.offsetHeight, view.narrow ? 0 : right.offsetHeight); }
      if (kept >= 0) fill(kept);
      gap = high + size * 0.5; top = view.narrow ? 84 + size / 2 : Math.max(size * 2.2, Math.min(view.height * 0.37, view.height - 62 - high - size));
      left.style.top = right.style.top = `${top + size * 0.72}px`; if (view.narrow) right.style.top = "";
      foot = view.narrow ? right.offsetTop - 10 : 1e9;
    }
    const wave = (y, side) => sway * (1 + Math.sin(y / view.height * 5.2 + (side ? 2.2 : 0.4)));

    return {
      group, nodes: [nav, left, right], slots: count, feel: { wheel: 0.42, touch: view.narrow ? 0.9 : 0.72, drift: 0, snap: true },
      ready: Promise.resolve(),
      him: { hint: () => ({ text: stage.zero ? say.purpur : say.copper }), tap() {} },
      enter() { target = 1; lay(); }, leave() { target = 0; },
      size: lay,
      get current() { return ((Math.round(stage.turn.aim) % count) + count) % count; },
      frame(dt) {
        shown += Math.max(-dt * 3.2, Math.min(dt * 1.1, target - shown));
        const at = stage.turn.at, near = ((Math.round(at) % count) + count) % count;
        if (near !== current && target) { current = near; fill(near); rows.forEach((row, i) => { if (i === near) row.setAttribute("aria-current", "true"); else row.removeAttribute("aria-current"); }); }
        // A name comes up through the place of the texts: they wait until it is over them.
        const d = Math.round(at) - at; open = d > 0 ? clamp(1.4 - (d * line + gap * ease(d)) / (size * 0.45)) : clamp(1.25 + d * 4);
        // Not before the new world has come down to them: on a phone what he did stands low.
        for (const node of [left, right]) { node.style.opacity = target ? open * (node === right && view.narrow ? clamp((shown - 0.8) * 6) : clamp((shown - 0.3) * 4)) : ""; node.style.visibility = open < 0.02 ? "hidden" : ""; }
        // How green: between two places, on the way.
        const age = (i) => { const job = jobs[((i % count) + count) % count]; return (now - job.from) / Math.max(1, now - last); }, k = at - Math.floor(at);
        if (target) stage.figure.tune({ share: -0.1 + 1.2 * (age(Math.floor(at)) * (1 - ease(k)) + age(Math.floor(at) + 1) * ease(k)) });
      },
      pose(zero, palette, time) {
        letters.uniforms.uInk.value.copy(palette.ink); letters.uniforms.uShift.value.set(-stage.camera.position.x * 14, stage.camera.position.y * 14);
        const at = stage.turn.at, { width, height, narrow } = view, free = ease(zero), used = new Set();
        letters.begin();
        for (let n = Math.floor(at - top / line) - 1; n <= Math.ceil(at + (height - top) / line) + 1; n += 1) {
          const d = n - at, i = ((n % count) + count) % count, y = top + d * line + gap * (d <= 0 ? 0 : d >= 1 ? 1 : ease(d));
          if (y < -line || y > height + line) continue;
          const under = clamp((foot - y) / line), strong = (FAINT + (1 - FAINT) * ease(clamp(1 - Math.abs(d) * 1.7))) * under, show = clamp(shown * 2.1 - Math.abs(y - top) / height * 1.1);
          const off = Math.sin(time * 0.5 + n * 1.9) * free * size * (narrow ? 0.28 : 0.5), tilt = Math.sin(time * 0.37 + n * 2.7) * free * 0.032; // so far and no further, or they lie on each other
          const x = pad + wave(y, 0), wide = letters.width(count + i), late = narrow ? line * 0.5 : 0;
          letters.put(i, x + off, y + off * 0.16, { strong, show, tilt });
          letters.put(count + i, width - pad - wave(y + late, 1) - wide - off, y + late - off * 0.16, { strong: narrow ? FAINT * clamp(Math.abs(d) * 2) * clamp((foot - y - late) / line) : strong, show, tilt: -tilt });
          if (Math.abs(d) <= count / 2 && !used.has(i) && !narrow) { used.add(i); const row = rows[i]; row.style.transform = `translate(${x}px, ${y - line / 2}px)`; row.style.width = `${letters.width(i)}px`; row.style.height = `${line}px`; row.style.visibility = y > 40 && y < height - 40 ? "" : "hidden"; }
        }
        letters.end();
        rows.forEach((row, i) => { if (!used.has(i)) row.style.visibility = "hidden"; }); // not in the window: nothing for Tab to land on
        if (open > 0.01) { left.style.left = `${pad + wave(top, 0)}px`; right.style.right = narrow ? "" : `${pad + wave(top, 1) - 8}px`; }
      },
      glows: () => [], targets: () => [], hint: () => null, tap() {},
      go(place) { stage.input.bring(place, count); }, openCurrent() {}, place: () => -1,
      dispose() { letters.dispose(); }
    };
  }
};
