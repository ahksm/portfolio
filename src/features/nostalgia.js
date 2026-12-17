// The portal to childhood. Whoever walks through the purple film sees the same island as the game drew it
// around 2011: the old pictures of blocks and creatures (work/bundle-old.mjs), the old doors and the old "oof",
// no hunger, no experience. Back through the portal is today.
//
// Nothing is built again: the pixels of the two textures that draw the world are exchanged in place.
import { look } from "../gui.js";
import { pick, t } from "../lang.js";
import { between } from "../mobs.js";
import { PORTAL } from "../places.js";
import { image } from "../world.js";

const TEXT = {
  // The game said "Entering the Nether" and "Leaving the Nether".
  entering: { en: "Entering Childhood", ru: "Вход в детство" },
  leaving: { en: "Leaving Childhood", ru: "Выход из детства" },
  building: { en: "Building terrain", ru: "Строительство местности" },
  packing: { en: "Packing up the good old days", ru: "Упаковываем старые добрые времена" },
  welcome: {
    en: ["It is 2011. No hunger, no sprinting, no code review.", "The portal takes you back whenever you have had enough. Or Mum calls you to dinner."],
    ru: ["На дворе 2011 год. Нет ни голода, ни бега, ни код-ревью.", "Обратно через тот же портал. Когда надоест или когда мама позовёт ужинать."]
  },
  back: { en: "Back in the present. The bugs are in HD again.", ru: "Вы снова в настоящем. Баги опять в высоком разрешении." },
  failed: { en: "The old textures got lost on the way. Try the portal again.", ru: "Старые текстуры потерялись по дороге. Попробуйте войти ещё раз." }
};
const CALM = window.matchMedia("(prefers-reduced-motion: reduce)");
const STAND = 24; // ticks one stands in the film before it takes one along; walking through is enough, too
const SCREEN = 1700; // milliseconds of dirt

// The old pictures: tiles(name) for the blocks, skin(name) for creatures and items, icon(path) for the interface.
async function loadOld() {
  const [list, blocks, skins] = await Promise.all([
    fetch("./assets/minecraft/models/old.json").then((r) => { if (!r.ok) throw new Error(`no old textures: ${r.status}`); return r.json(); }),
    image("./assets/minecraft/textures/old/blocks.png"), image("./assets/minecraft/textures/old/skins.png")
  ]);
  const place = (i) => [(i % 32) * 16, Math.floor(i / 32) * 16, 16, 16], read = blocks.getContext("2d"), icons = new Map();
  const skin = (name) => {
    if (list.skins[name]) return [skins, ...list.skins[name]];
    return list.blocks[name]?.[1] === 1 ? [blocks, ...place(list.blocks[name][0])] : null;
  };
  return {
    tiles: (name) => list.blocks[name] && Array.from({ length: list.blocks[name][1] }, (_, i) => read.getImageData(...place(list.blocks[name][0] + i)).data),
    skin,
    icon(path) {
      if (!icons.has(path)) {
        const from = skin(path);
        if (!from) { icons.set(path, null); return null; }
        const canvas = document.createElement("canvas");
        canvas.width = from[3]; canvas.height = from[4];
        canvas.getContext("2d").drawImage(...from, 0, 0, from[3], from[4]);
        icons.set(path, `url(${canvas.toDataURL()})`);
      }
      return icons.get(path);
    }
  };
}

export function nostalgia(game) {
  const { player, world, entities, audio, gui, particles, renderer } = game;
  const [a, b] = [PORTAL.from, PORTAL.to], middle = [a[0], (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  let old = null, loading = null, travelling = false, inside = 0, side = 0, left = true;

  const load = () => (loading ??= loadOld().catch((error) => { loading = null; throw error; }));

  function wear(pictures) {
    old = pictures;
    world.dress(old?.tiles ?? null);
    entities?.dress(old?.skin ?? null);
    renderer.shadowMap.needsUpdate = true; // leaves have other holes
    look.of = old?.icon ?? null;
    gui.refreshHotbar();
    document.body.classList.toggle("beta", Boolean(old));
    const version = document.querySelector(".title-version");
    version.dataset.t = old ? "title.version.old" : "title.version";
    version.textContent = t(version.dataset.t);
    audio.classic = Boolean(old);
    if (old) audio.prepare("hurt", "chest_open", "chest_close", "door_open", "door_close");
  }

  // ---------- The film ----------

  const view = document.createElement("div");
  view.className = "portal-view";
  const corner = document.createElement("p");
  corner.className = "old-version";
  corner.dataset.t = "title.version.old";
  corner.textContent = t("title.version.old");
  document.querySelector("#hud").prepend(view, corner);

  const within = ({ x, y, z }) => Math.abs(x - a[0]) < 0.8 && y > a[1] - 0.7 && y < b[1] + 0.5 && z > a[2] - 0.5 && z < b[2] + 0.5;
  let hum = null;
  game.onTick(() => {
    const { pos } = player, far = Math.hypot(pos.x - middle[0], pos.y - middle[1], pos.z - middle[2]);
    if (far < 40 && !loading) load().catch(() => {}); // on the way there
    if (far < 24 && Math.random() < 0.5) { // the dust is drawn into the film from both sides
      const away = Math.random() < 0.5 ? -1 : 1, x = middle[0] + away * between(0.4, 1.4);
      particles?.burst("portal", [x, middle[1], middle[2]], { count: 1, spread: [0.1, 1.4, 0.9], velocity: [-away * 0.03, between(-0.01, 0.02), 0] });
    }
    if (travelling) return;
    if (!within(pos)) { inside = 0; left = true; side = pos.x < a[0] ? -1 : 1; if (hum) { hum.stop(0.6); hum = null; } view.classList.remove("on"); view.style.opacity = 0; return; }
    if (!left) return; // has just come out of it
    inside += 1;
    if (inside === 1) { hum = audio.play("block.portal.trigger", { volume: 1.6 }); view.classList.add("on"); }
    view.style.opacity = CALM.matches ? 0.3 : Math.min(0.85, 0.25 + inside / STAND);
    if (inside >= STAND || (pos.x - a[0]) * side < 0) travel();
  });

  // ---------- The journey ----------

  async function travel() {
    travelling = true; left = false; inside = 0;
    const there = !old, curtain = document.createElement("div"), line = (text) => Object.assign(document.createElement("p"), { textContent: pick(text) });
    curtain.className = "old-loading";
    curtain.setAttribute("role", "status");
    curtain.style.setProperty("--time", `${SCREEN}ms`);
    curtain.append(line(there ? TEXT.entering : TEXT.leaving), line(there ? TEXT.building : TEXT.packing), document.createElement("i"));
    document.body.append(curtain);
    hum?.stop(0.2); hum = null;
    audio.play("block.portal.travel", { volume: 1.2 });
    view.classList.remove("on"); view.style.opacity = 0;
    const still = game.onTick(() => player.place(...PORTAL.feet)); // whoever keeps walking waits here
    game.warp(PORTAL.feet, PORTAL.yaw);
    let failed = false;
    const started = performance.now();
    await new Promise((done) => window.setTimeout(done, 120)); // the dirt is on the screen before the pixels change
    try { wear(there ? await load() : null); } catch (error) { console.warn(error); failed = true; }
    await new Promise((done) => window.setTimeout(done, Math.max(0, SCREEN - (performance.now() - started))));
    still();
    player.place(...PORTAL.feet);
    curtain.remove();
    travelling = false;
    if (failed) { gui.actionBar(pick(TEXT.failed)); return; }
    if (there) {
      pick(TEXT.welcome).forEach((text, i) => window.setTimeout(() => gui.chat(text), 600 + i * 3500));
      gui.award("nostalgia");
    } else gui.chat(pick(TEXT.back));
    game.emit("childhood", there);
  }
  game.nostalgia = { get old() { return Boolean(old); }, get travelling() { return travelling; }, travel, wear: async (on) => wear(on ? await load() : null) };
}
