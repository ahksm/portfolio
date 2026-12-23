// Skills: the eight groups are the eight ores of the forge under the island (src/features/forge.js), and between them turn
// items of the game that stand for something in the group (ITEMS in src/stage/models.js says what). He is deepslate himself,
// and the ore in him is that of the group in front. Its technologies stand at the left in large letters.
import * as THREE from "three";
import { makeHush } from "../beside.js";
import { makeHelix } from "../helix.js";
import { twoSkin } from "../looks.js";
import { ITEMS, loadItems, loadOres, ORES } from "../models.js";
import { DEEP, END_INK } from "../palettes.js";
import { el } from "../words.js";

// Dark, middle and light of every mineral, and the colour it throws on him.
const MINERAL = {
  diamond_ore: ["#0f8a8c", "#3fe0d8", "#d9fffb"], lapis_ore: ["#142f9c", "#3565e6", "#9db9ff"], iron_ore: ["#8a5a3c", "#dda77f", "#ffe2cc"], gold_ore: ["#b06a00", "#ffc02e", "#fff3a0"],
  emerald_ore: ["#0a7a32", "#22d860", "#c8ffd6"], redstone_ore: ["#8c0000", "#ff2a1c", "#ffb0a2"], coal_ore: ["#050507", "#2b2b33", "#8e8ea0"], copper_ore: ["#2f7d5f", "#f0764a", "#ffc9a8"]
};
const SLATE = ["#1b1c23", "#51525e", "#9b9cab"], skin = twoSkin({ blot: 2.4, seed: 3, flat: 0.45, face: true });
const SHARE = 0.2;
const RISE = [0, 0.2, -0.16, 0.24, -0.1, 0.14, -0.22, 0.08];
const colours = ORES.map(({ block }) => MINERAL[block].map((hex) => new THREE.Color(hex)));

export default {
  id: "skills", palette: DEEP, zero: END_INK,
  look: { skin, two: { one: SLATE, other: MINERAL.diamond_ore, share: SHARE, light: 0.4 }, gloss: 0.12, rim: "#b48cff", rimLight: 0.85 },
  zeroLook: { skin, two: { one: ["#6d6748", "#d9d79c", "#fbf9d2"], other: MINERAL.diamond_ore, share: SHARE, light: 0.4 }, glow: 0.05, rim: "#b77dff", rimLight: 0.6 },
  words: ({ data, say }) => ({ strip: null, listLabel: say.sections.skills, list: data.skills.map(({ name }) => name) }),

  async build(stage) {
    const { data, view, say, lang } = stage, count = data.skills.length, helix = makeHelix({ slots: count, view, lean: 0 }), hush = makeHush(stage);
    let shown = 0, target = 0, current = -1, gone = false;

    // ---------- Its words ----------
    const label = el("p", { className: "st-strip-label" }), list = el("ul", { className: "st-tech" }), legend = el("ul", { className: "st-legend" });
    const box = el("div", { className: "st-own st-skill" }, label, list, legend);
    const upper = (text) => text[0].toUpperCase() + text.slice(1), meaning = (stands) => stands.split(": ").at(-1);
    function fit() {
      if (!list.isConnected) return;
      // As large as fits: no word broken, no more than two lines for one of them, not higher than its share of the window.
      // On a phone they run on in lines above him, one after another.
      const { narrow, width, height } = view, most = narrow ? Math.min(44, width * 0.074) : Math.min(76, width * 0.042), least = narrow ? 15 : 17, room = height * (narrow ? 0.125 : 0.44);
      for (let size = most; size > least; size -= size > 40 ? 2 : 1) { list.style.fontSize = `${size}px`; if (list.scrollWidth <= list.clientWidth + 1 && list.offsetHeight <= room && (narrow || [...list.children].every((li) => li.offsetHeight < size * 2.5))) break; }
      hush.over([list, legend, label, stage.list]);
    }
    function say2(i) {
      const { name, items } = data.skills[i], ore = ORES[i].name[lang];
      label.replaceChildren(el("b", { textContent: name }), " ", el("span", { textContent: ore }));
      list.replaceChildren(...items.map((item, n) => { const li = el("li", { textContent: upper(item) }); li.style.setProperty("--n", n); return li; }));
      legend.replaceChildren(...Object.values(ITEMS).filter(({ skill }) => skill === i).map(({ name: called, stands }) => el("li", {}, el("b", { textContent: `${called[lang]}:` }), " ", meaning(stands[lang]))), el("li", {}, el("a", { href: "/#tp=forge", textContent: say.forge })));
      fit();
    }

    // ---------- What turns round him ----------
    const things = { ores: [], items: [] };
    function add(mesh, kind, skill, at, up) {
      const size = (kind === "ore" ? 0.86 : 0.78) * view.house, one = helix.add({ mesh, at, up, out: kind === "ore" ? -0.1 : -0.02, kind, skill, scale: size, base: size, spin: kind === "ore" ? 0.3 : 0.42, flat: true, born: 0, name: mesh.userData.name[lang], stands: mesh.userData.stands?.[lang] });
      mesh.userData.thing = one; mesh.material.uniforms.uGone.value = 1; stage.arrived(); things[kind === "ore" ? "ores" : "items"].push(one);
    }
    const ores = loadOres().then((all) => all.forEach((mesh, i) => add(mesh, "ore", i, i, RISE[i])));
    ores.then(() => loadItems(Object.keys(ITEMS).filter((name) => ITEMS[name].skill !== null))).then((all) => {
      if (gone) return;
      for (let i = 0; i < count; i += 1) { const mine = Object.values(all).filter(({ userData }) => userData.skill === i); mine.forEach((mesh, k) => add(mesh, "item", i, i + (k + 1) / (mine.length + 1), RISE[i] * 0.4 + (k % 2 ? -0.24 : 0.26))); }
    }).catch((error) => console.warn(error.message));

    const accent = colours[0].map((colour) => colour.clone());
    return {
      group: helix.group, nodes: [box], slots: count, feel: { wheel: 0.3, touch: 0.6, drift: 0.055, rest: true },
      ready: ores,
      him: { hint: () => ({ text: stage.zero ? say.ofEnd : say.ofOre }), tap() {} },
      enter() { target = 1; }, leave() { target = 0; },
      size: fit,
      get current() { return ((Math.round(stage.turn.aim - 0.1) % count) + count) % count; },
      frame(dt) {
        shown += Math.max(-dt * 2.6, Math.min(dt * 1.1, target - shown));
        if (target && this.current !== current) { current = this.current; say2(current); }
        for (const one of helix.things) {
          one.born = Math.min(1, one.born + dt * 1.2);
          one.lift += ((one === stage.hover ? 1 : one.skill === current ? 0.45 : 0) - one.lift) * (1 - Math.exp(-dt * 7));
          const there = Math.min(one.born, shown * 1.6 - 0.6 * (one.skill / count)); one.mesh.material.uniforms.uGone.value = 1 - Math.max(0, there); one.grow = there > 0.02 ? 1 : 0;
          one.scale = one.base * (1 + one.lift * 0.22);
        }
        // The mineral in him turns into that of the group in front.
        accent.forEach((colour, k) => colour.lerp(colours[current < 0 ? 0 : current][k], 1 - Math.exp(-dt * 4)));
        if (target) stage.figure.tune({ other: accent });
      },
      pose(zero, palette, time) {
        helix.place(stage.turn.at, zero, time);
        for (const one of helix.things) {
          const u = one.mesh.material.uniforms, mine = one.skill === current ? 1 : 0;
          const behind = hush.of(one.mesh, view.house * (one.kind === "ore" ? 0.42 : 0.34)) * (1 - one.lift * (one === stage.hover ? 1 : 0));
          u.uFar.value = Math.max(0.94 * behind, Math.min(0.72, one.far * 0.5 + (one.kind === "item" && !mine ? 0.12 : 0))); u.uPale.value.copy(palette.paper); u.uLight.value.copy(palette.light).multiplyScalar(1 + one.lift * 0.2); u.uNight.value = palette.night * (1 - one.lift * 0.5);
        }
      },
      glows: () => things.ores.map((one) => ({ at: one.mesh.position, colour: colours[one.skill][1], power: one.mesh.visible ? Math.max(0, one.mesh.position.z / view.radius + 0.4) * Math.max(0, 1 - Math.abs(one.mesh.position.y) / 2.8) * shown * 0.9 : 0 })),
      targets: () => helix.things.filter((one) => one.mesh.visible && one.grow > 0.5),
      hint: (one) => ({ text: `${one.name}: ${one.kind === "ore" ? data.skills[one.skill].name : meaning(one.stands)}`, pixel: true }),
      tap(one) { this.go(one.skill); },
      go(place) { stage.input.bring(place, count); }, openCurrent() {}, place: () => -1,
      dispose() { gone = true; }
    };
  }
};
