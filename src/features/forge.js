// The ores of the forge: eight blocks, one for every group of skills. The button held down (or a finger that
// stays) mines them as in the game: cracks, crumbs, a blow every four ticks, and a gem that flies to the
// visitor. A mined block grows back after a minute; all eight open the skills.
import * as THREE from "three";
import { pick } from "../lang.js";
import { between } from "../mobs.js";
import { FORGE } from "../places.js";

const TEXT = {
  name: { en: "What I write in", ru: "На чём пишу" },
  dig: { en: "Every ore can be mined", ru: "Любую руду можно добыть" },
  years: { en: ["4+", "years in", "production"], ru: ["4+", "года", "в проде"] },
  hold: { en: "Hold to mine", ru: "Удерживайте кнопку, чтобы добыть" },
  holdTouch: { en: "Keep your finger on the ore to mine it", ru: "Держите палец на руде, чтобы добыть" },
  got: { en: "Mined: %s", ru: "Добыто: %s" },
  count: { en: "Skills mined: %n of %m", ru: "Навыков добыто: %n из %m" },
  all: { en: "The full stack!", ru: "Фулл-стак собран!" },
  allText: { en: "All eight groups of skills", ru: "Все восемь групп навыков" }
};
// What falls out of an ore.
const GEMS = {
  coal_ore: "item/coal", copper_ore: "item/raw_copper", iron_ore: "item/raw_iron", gold_ore: "item/raw_gold",
  redstone_ore: "item/redstone", lapis_ore: "item/lapis_lazuli", emerald_ore: "item/emerald", diamond_ore: "item/diamond"
};
const TIME = 23; // ticks an ore takes with a pickaxe of diamond
const CLICK = 6; // ticks a single click is worth
const FORGET = 60; // ticks until the cracks close again
const GROWS = 60000; // ms

export function forge(game) {
  const { interact, world, player, audio, gui, particles, touch, isTouch, portfolio } = game;

  // ---------- Cracks ----------

  // The game multiplies them into the block, twice as strong: grey leaves it as it is.
  const geometry = new THREE.BoxGeometry(1.004, 1.004, 1.004);
  let stages = null;
  const crack = () => {
    stages ??= Array.from({ length: 10 }, (_, i) => {
      const map = new THREE.TextureLoader().load(`${game.textures}/${`block/destroy_stage_${i}`}.png`);
      map.magFilter = map.minFilter = THREE.NearestFilter;
      map.generateMipmaps = false;
      return new THREE.ShaderMaterial({
        uniforms: { uMap: { value: map } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -10,
        blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor,
        vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: "uniform sampler2D uMap; varying vec2 vUv; void main() { vec4 t = texture2D(uMap, vUv); if (t.a < 0.1) discard; gl_FragColor = vec4(vec3(pow(t.r * 2.0, 2.2) * 0.5), 1.0); }"
      });
    });
    const mesh = new THREE.Mesh(geometry, stages[0]);
    mesh.visible = false;
    mesh.renderOrder = 1;
    world.group.add(mesh);
    return mesh;
  };

  // ---------- The ores ----------

  const ores = FORGE.ores.map((at, i) => {
    const [x, y, z] = at, ore = { at, i, state: world.stateAt(x, y, z), name: world.nameAt(x, y, z), done: 0, idle: 0, credit: 0, cracks: null, gone: false, until: 0 };
    ore.group = () => pick(portfolio.skills)[i].split(" — ");
    ore.target = { label: () => ore.group()[0], use: () => hit(ore), ore };
    ore.release = interact.addBlock(x, y, z, ore.target);
    return ore;
  });
  // What it stands for, on the wall over the niche: green while the ore is mined.
  for (const ore of ores) {
    const [x, y, z] = ore.at, south = z < FORGE.feet[2];
    ore.board = game.signs?.write({
      at: [x, y + 2.5, z + (south ? 0.5 : -0.5)], width: 3, height: 2, yaw: south ? 0 : 180, pad: 0.1, most: 0.0215,
      lines: () => { const [title, list] = ore.group(); return [{ text: title, size: 2, gap: 3, color: ore.gone ? "#8ce06a" : "#ffe27a" }, ...rows(list).map((text) => ({ text }))]; }
    });
  }
  game.signs?.write({ ...FORGE.sign, lines: () => [{ text: pick(TEXT.name), size: 2, color: "#ffe27a", grow: true }, { text: pick(TEXT.dig) }] });
  game.signs?.write({ ...FORGE.stack, pad: 0.3, lines: () => pick(TEXT.years).map((text, i) => ({ text, size: i ? 1 : 2, color: i ? "#ffffff" : "#ffe27a" })) });

  let held = false, hinted = false;
  const mined = new Set();
  // A click is worth a few blows, the button that stays down goes on.
  function hit(ore) {
    ore.credit = CLICK;
    if (!hinted) { hinted = true; gui.actionBar(pick(isTouch ? TEXT.holdTouch : TEXT.hold)); }
  }
  const aim = { x: 0, y: 0 };
  const aimAt = (x, y) => { aim.x = (x / window.innerWidth) * 2 - 1; aim.y = 1 - (y / window.innerHeight) * 2; };
  const canvas = game.renderer.domElement;
  canvas.addEventListener("mousedown", (event) => { held = event.button === 0; aimAt(event.clientX, event.clientY); });
  window.addEventListener("mousemove", (event) => { if (held) aimAt(event.clientX, event.clientY); });
  for (const name of ["mouseup", "blur"]) window.addEventListener(name, () => { held = false; });

  function underHand() {
    if (game.reader.open) return null;
    if (isTouch) {
      if (!touch.hold) return null;
      aimAt(touch.hold.x, touch.hold.y);
      return interact.hit(aim);
    }
    return held ? interact.hit(document.pointerLockElement ? undefined : aim) : null; // the crosshair or the free pointer
  }

  function strike(ore, found) {
    if (touch.hold) touch.hold.used = true;
    const [x, y, z] = ore.at;
    ore.idle = 0;
    ore.done += 1;
    if (ore.done % 4 === 1) {
      audio.blockSound(ore.name, "dig", ore.at);
      game.emit("swing");
      // Crumbs come off the side one looks at.
      const at = found?.point && found.target === ore.target ? [found.point.x, found.point.y, found.point.z] : [x, y + 0.1, z + (z < FORGE.feet[2] ? 0.55 : -0.55)];
      particles?.burst(`block:${ore.name}`, at, { count: 3, spread: 0.18, speed: 0.04 });
    }
    if (ore.done >= TIME) { breakOre(ore); return; }
    ore.cracks ??= crack();
    ore.cracks.position.set(x, y, z);
    ore.cracks.material = stages[Math.min(9, Math.floor((ore.done / TIME) * 10))];
    ore.cracks.visible = true;
  }

  // A list in lines of about the same length, the fewest that stay readable.
  function rows(list) {
    const words = list.split(", "), most = Math.max(20, Math.ceil(list.length / 3) + 2), out = [];
    for (const [i, word] of words.entries()) {
      const text = word + (i < words.length - 1 ? "," : "");
      if (out.length && (out.at(-1) + " " + text).length <= most) out[out.length - 1] += ` ${text}`; else out.push(text);
    }
    return out;
  }

  function breakOre(ore) {
    const { at, name } = ore, [x, y, z] = at, [title, list] = ore.group(), side = z < FORGE.feet[2] ? 1 : -1;
    Object.assign(ore, { done: 0, credit: 0, gone: true, until: performance.now() + GROWS });
    ore.cracks.visible = false;
    ore.release();
    ore.board?.redraw();
    game.changeBlocks([{ at, to: null }]);
    audio.blockSound(name, "break", at);
    particles?.burst(`block:${name}`, at, { count: 36, spread: 0.42, speed: 0.06 });
    mined.add(ore.i);
    const count = mined.size, all = count === ores.length;
    gui.actionBar(pick(TEXT.got).replace("%s", title));
    const told = () => {
      gui.actionBar("");
      gui.card(title, list, pick(TEXT.count).replace("%n", count).replace("%m", ores.length), 6000);
      audio.play("orb", { volume: 0.8 });
      if (all) window.setTimeout(everything, 2200); // the card is read first
    };
    if (game.drops) game.drops.drop({ item: GEMS[name] ?? "item/diamond" }, [x, y - 0.2, z + side * 0.2], { velocity: [between(-0.04, 0.04), 0.14, side * 0.08], wait: 22, taken: told }); else told();
    if (game.drops && all) window.setTimeout(() => { if (mined.size === ores.length) told(); }, 5000); // left lying: it counts all the same
  }
  function everything() {
    if (mined.size < ores.length) return;
    mined.clear();
    gui.hideCard();
    gui.award("mine");
    audio.play("levelup");
    gui.title(pick(TEXT.all), pick(TEXT.allText), { in: 6, stay: 40, out: 14, color: "#ffd24a" });
    particles?.burst("totem", [player.pos.x, player.pos.y + 1, player.pos.z], { count: 60 });
    window.setTimeout(() => { if (!gui.screen && !game.reader.open) game.open("skills"); }, 2600);
  }
  function grow(ore) {
    const [x, y, z] = ore.at;
    game.changeBlocks([{ at: ore.at, to: ore.state }]);
    if (player.stuck()) { game.changeBlocks([{ at: ore.at, to: null }]); ore.until = performance.now() + 3000; return; } // somebody is in there
    ore.gone = false;
    ore.board?.redraw();
    ore.release = interact.addBlock(x, y, z, ore.target);
    audio.blockSound(ore.name, "place", ore.at);
    particles?.burst("poof", ore.at, { count: 8, spread: 0.5 });
  }

  game.onTick(() => {
    const found = underHand(), under = found?.target?.ore;
    for (const ore of ores) {
      if (ore.gone) { if (performance.now() > ore.until) grow(ore); continue; }
      if (ore === under) strike(ore, found);
      else if (ore.credit > 0) { ore.credit -= 1; strike(ore, found); }
      else if (ore.done && (ore.idle += 1) > FORGET) { ore.done = 0; ore.cracks.visible = false; }
    }
  });
  game.forge = { ores, get mined() { return mined.size; } };
}
