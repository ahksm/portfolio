// Contact: he is himself again, in a world of his own colour. Telegram and e-mail stand large at his left and his right, and
// round him turn the things one would write to him with: paper and feathers, ender pearls that take one there at once,
// amethyst that rings when it is touched.
import * as THREE from "three";
import { makeHush } from "../beside.js";
import { makeHelix } from "../helix.js";
import { endSkin } from "../looks.js";
import { another, loadItems } from "../models.js";
import { EMERALD, END_INK } from "../palettes.js";
import { el } from "../words.js";

const TURN = ["ender_pearl", "paper", "amethyst_shard", "feather", "ender_pearl", "amethyst_shard", "paper", "amethyst_shard", "ender_pearl", "feather", "paper", "amethyst_shard"];
const THROWS = { ender_pearl: "#1f9c84", paper: "#fff7e0", amethyst_shard: "#b36bff", feather: "#ffffff" }; // the colour each leaves on him

export default {
  id: "contact", rocks: 0.2, raised: true, palette: EMERALD, zero: END_INK,
  look: { gloss: 0.1, rim: "#d9ffe9", rimLight: 0.55 }, zeroLook: { skin: endSkin, glow: 0.1, rim: "#b77dff", rimLight: 0.5 },
  words: () => ({ strip: null, list: [] }),

  async build(stage) {
    const { data, view, say, lang } = stage, [telegram, mail, github, resume] = data.contact, count = TURN.length, helix = makeHelix({ slots: count * 0.7, view, lean: 0 }), hush = makeHush(stage);
    let shown = 0, target = 0;

    // ---------- Its words ----------
    const told = el("p", { className: "st-said", attrs: { role: "status" } });
    async function copy(text, button) {
      let done = true;
      try { await navigator.clipboard.writeText(text); } catch { // an old browser, or no leave: the way it was done before
        const field = el("textarea", { value: text, readOnly: true }); field.style.cssText = "position:fixed;opacity:0"; document.body.append(field); field.select();
        try { done = document.execCommand("copy"); } catch { done = false; } field.remove();
      }
      if (!done) { getSelection().selectAllChildren(button.closest(".st-contact").querySelector(".st-large")); return; }
      const was = button.dataset.text ??= button.textContent; button.textContent = say.copied; told.textContent = `${say.copied}: ${text}`; stage.figure.knock(0.5);
      clearTimeout(button.back); button.back = setTimeout(() => { button.textContent = was; told.textContent = ""; }, 1800);
    }
    // An address may be broken at the @ and before a dot, never in a word.
    const broken = (text) => text.split(/(?=@.)/).filter(Boolean).flatMap((part, i) => (i ? [document.createElement("wbr"), part] : [part]));
    const outward = { target: "_blank", rel: "noopener" };
    const block = (side, one, text, more) => {
      const copies = el("button", { type: "button", className: "st-line", textContent: say.copy, attrs: { "aria-label": `${say.copy} ${text}` }, onclick: (event) => copy(text, event.currentTarget) });
      const away = /^https?:/.test(one.href) ? outward : {};
      return el("div", { className: `st-own st-contact ${side}` }, el("p", { className: "st-strip-label", textContent: one.name }), el("a", { className: "st-large", href: one.href, ...away, onclick: () => { if (!away.target) copy(text, copies); } }, ...broken(one.text)),
        el("p", { className: "st-acts" }, copies, el("a", { className: "st-line", href: more.href, ...outward, textContent: more.text })));
    };
    const left = block("left", telegram, telegram.text, { href: github.href, text: `GitHub ${github.text}` }), right = block("right", mail, mail.text, { href: resume.href, text: `${resume.name}, ${resume.text}` });
    const tower = el("a", { className: "st-own st-tower", href: "/#tp=tower", textContent: say.tower });
    // Both as large as the longer one can be.
    function fit() {
      if (!left.isConnected) return;
      const both = [left, right].map((node) => node.querySelector(".st-large")), room = left.clientWidth;
      for (let size = view.narrow ? Math.min(46, view.width * 0.088) : Math.min(64, view.width * 0.031, view.height * 0.07); size > 14; size -= 1) { for (const node of both) node.style.fontSize = `${size}px`; if (both.every((node) => node.scrollWidth <= room + 1)) break; }
      hush.over([left, right]);
    }

    // ---------- What turns round him ----------
    const things = [];
    const loaded = loadItems([...new Set(TURN)]).then((all) => {
      TURN.forEach((name, i) => {
        const mesh = another(all[name]), size = view.house * (name === "ender_pearl" ? 0.8 : 1.02);
        const one = helix.add({ mesh, at: i * 0.7, up: [0.1, -0.22, 0.26, -0.05, 0.18, -0.28][i % 6], out: (i % 3) * 0.16 - 0.1, name, scale: size, base: size, spin: 0.34 + (i % 4) * 0.09, flat: true, born: 0, ring: 0 });
        mesh.userData.thing = one; mesh.material.uniforms.uGone.value = 1; one.glow = new THREE.Color(THROWS[name]); things.push(one);
      });
      stage.arrived();
    }).catch((error) => console.warn(error.message));

    // Amethyst: two soft notes, the way the crystal of the game sounds. Only when somebody touches it.
    let sound = null;
    function ring() {
      try {
        sound ??= new AudioContext(); sound.resume();
        const from = sound.currentTime, root = [1318.5, 1568, 1760, 2093][Math.floor(Math.random() * 4)];
        for (const [times, late, loud] of [[1, 0, 0.05], [1.5, 0.07, 0.035], [2.76, 0, 0.012]]) {
          const tone = sound.createOscillator(), volume = sound.createGain(); tone.frequency.value = root * times;
          volume.gain.setValueAtTime(0, from + late); volume.gain.linearRampToValueAtTime(loud, from + late + 0.008); volume.gain.exponentialRampToValueAtTime(0.0001, from + late + 1.4);
          tone.connect(volume).connect(sound.destination); tone.start(from + late); tone.stop(from + late + 1.5);
        }
      } catch { /* no sound here */ }
    }

    return {
      group: helix.group, nodes: [left, right, tower, told], slots: count * 0.7, feel: { wheel: 0.26, touch: 0.6, drift: 0.05 },
      ready: loaded, current: 0,
      enter() { target = 1; }, leave() { target = 0; },
      size: fit,
      frame(dt) {
        shown += Math.max(-dt * 2.6, Math.min(dt * 1.1, target - shown));
        things.forEach((one, i) => {
          one.born = Math.min(1, one.born + dt * 1.2); one.ring *= Math.exp(-dt * 1.6);
          one.lift += ((one === stage.hover ? 1 : 0) - one.lift) * (1 - Math.exp(-dt * 8));
          const there = Math.max(0, Math.min(one.born, shown * 1.6 - 0.6 * (i / count))); one.mesh.material.uniforms.uGone.value = 1 - there; one.grow = there > 0.02 ? 1 : 0;
          one.scale = one.base * (1 + one.lift * 0.2 + Math.sin(one.ring * 40) * one.ring * 0.12);
        });
      },
      pose(zero, palette, time) {
        helix.place(stage.turn.at, zero, time);
        for (const one of things) {
          const u = one.mesh.material.uniforms, bright = 1 + one.lift * 0.25 + one.ring * 1.4;
          u.uFar.value = Math.max(one.far * 0.45, (0.82 + 0.12 * palette.night) * hush.of(one.mesh, one.scale * 0.45)); u.uPale.value.copy(palette.paper); u.uLight.value.copy(palette.light).multiplyScalar(bright); u.uNight.value = palette.night * 0.6 * (1 - one.lift);
        }
      },
      glows: () => things.map((one) => ({ at: one.mesh.position, colour: one.glow, power: one.mesh.visible ? (Math.max(0, one.mesh.position.z / view.radius + 0.35) * 0.7 + one.ring * 2) * Math.max(0, 1 - Math.abs(one.mesh.position.y) / 2.6) * shown : 0 })),
      targets: () => things.filter((one) => one.mesh.visible && one.grow > 0.5),
      hint: (one) => ({ text: `${one.mesh.userData.name[lang]}: ${one.mesh.userData.stands[lang]}`, pixel: true }),
      // A pearl takes one to the chat, paper and feather to a letter; an amethyst rings.
      tap(one) {
        if (one.name === "amethyst_shard") { one.ring = 1; ring(); }
        else if (one.name === "ender_pearl") open(telegram.href, "_blank", "noopener");
        else location.assign(mail.href);
      },
      go() {}, openCurrent() {}, place: () => -1,
      dispose() { sound?.close(); }
    };
  }
};
