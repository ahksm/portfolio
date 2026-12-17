// Writing on the walls: names of the houses, stations of the mine, the countdowns to New Year and to the
// owner's birthday, the warnings by the hole. One texture per board, letters only, so the wood behind them stays the wall's own.
//
//   const board = game.signs.write({ at, width, height, yaw, lines: () => [{ text, size, color }, ...], pad })
//   board.redraw() after lines() would return something else; board.remove()
//
// Letters glow like a sign rubbed with a glow ink sac: full colour in the dark, with a dark edge around them.
import * as THREE from "three";
import { pick } from "../lang.js";
import { age, split } from "../age.js";
import { BIRTHDAY, COUNTDOWN, HOUSES, MINE, NOTICES } from "../places.js";
import { onChange, settings } from "../settings.js";
import { light, SKY_GLSL } from "../sky.js";
import { panelArt } from "../panels.js";

// One line about every project under its name, from its own description.
const ABOUT = {
  sorevis: { en: "B2B SaaS for services", ru: "B2B SaaS для мастеров" },
  ayalito: { en: "ERP for coffee machines", ru: "ERP для кофейных автоматов" },
  anilay: { en: "An anime community", ru: "Сообщество об аниме" },
  montix: { en: "AI images and video", ru: "ИИ-картинки и видео" },
  ironlab: { en: "Website, CRM and bot", ru: "Сайт, CRM и бот" },
  kartext: { en: "On hold", ru: "На паузе" },
  yours: { en: "This house is free", ru: "Этот дом свободен" }
};
const TEXT = {
  read: { en: "Read: %s", ru: "Подробнее: %s" },
  yours: { en: "Your project", ru: "Ваш проект" },
  write: { en: "Write to akasymov", ru: "Написать akasymov" },
  left: { en: "Until New Year %s", ru: "До Нового %s года" },
  days: { en: { one: "day", other: "days" }, ru: { one: "день", few: "дня", many: "дней", other: "дня" } },
  seconds: { en: { one: "second", other: "seconds" }, ru: { one: "секунда", few: "секунды", many: "секунд", other: "секунды" } },
  happy: { en: "Happy New Year", ru: "С Новым годом" },
  soon: { en: "One minute to New Year! Everyone to the tree!", ru: "До Нового года минута! Все к ёлке!" },
  wish: { en: "Make a wish, it goes straight to the backlog.", ru: "Загадывайте желание, оно сразу уйдёт в бэклог." },
  ten: { en: "%s...", ru: "%s..." },
  midnight: { en: "Happy New Year!", ru: "С Новым годом!" },
  wishes: { en: "Green builds and no deploys on Fridays!", ru: "Зелёных сборок и никаких релизов по пятницам!" },
  turning: { en: "I turn %s in", ru: "Мне исполнится %s через" },
  turned: { en: "It's my birthday!", ru: "У меня день рождения!" },
  levelUp: { en: "Level up!", ru: "Новый уровень!" },
  level: { en: "akasymov is now level %s", ru: "akasymov теперь %s уровня" },
  // By the hole in the plaza.
  holes: [
    { en: ["CAUTION", "Error 404:", "floor not found"], ru: ["ОСТОРОЖНО", "Ошибка 404:", "пол не найден"] },
    { en: ["Do not jump.", "Seriously.", "OK, once."], ru: ["Не прыгать!", "Ну правда.", "Ладно, разок."] }
  ],
  hole: { en: "A hole in production", ru: "Дыра в проде" }
};

const PIXEL = 5; // of the picture per pixel of the font
const LINE = 9;

const VERTEX = "varying vec2 vUv; varying vec3 vWorld; void main() { vUv = uv; vec4 p = modelMatrix * vec4(position, 1.0); vWorld = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }";
const FRAGMENT = /* glsl */`
uniform sampler2D uMap;
varying vec2 vUv;
varying vec3 vWorld;
${SKY_GLSL}
void main() {
  vec4 t = texture2D(uMap, vUv);
  if (t.a < 0.02) discard;
  vec3 c = t.rgb / t.a * mix(1.25, 1.0, max(uNight, uCave));
  gl_FragColor = vec4(applyFog(c, vWorld - cameraPosition), t.a);
  #include <colorspace_fragment>
}`;

const ruler = document.createElement("canvas").getContext("2d");
const measure = (text) => { ruler.font = "8px Minecraft"; return Math.ceil(ruler.measureText(text).width); };
const darker = (hex) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.22).toString(16).padStart(2, "0")).join("")}`;

export async function signs(game) {
  const { interact, portfolio, gui, audio } = game;
  let ready = false;
  const boards = new Set();

  function write({ at: [x, y, z], width, height, yaw, lines, pad = 0.1, off = 0.02 }) {
    const canvas = document.createElement("canvas"), texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.magFilter = THREE.NearestFilter;
    texture.premultiplyAlpha = true;
    texture.anisotropy = 8;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.ShaderMaterial({
      uniforms: { ...light, uMap: { value: texture } }, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false
    }));
    const turn = THREE.MathUtils.degToRad(yaw);
    mesh.position.set(x - Math.sin(turn) * off, y, z + Math.cos(turn) * off);
    mesh.rotation.y = -turn;
    mesh.renderOrder = 2;
    game.hang(mesh, y);
    const board = {
      mesh,
      // As large as it fits; every line is centred.
      redraw() {
        if (!ready) return;
        const rows = lines().map((row) => ({ size: 1, color: "#ffffff", ...row }));
        const high = height - 2 * pad, long = width - 2 * pad;
        const measured = () => [rows.reduce((sum, { size, gap = 0 }) => sum + LINE * size + gap, 2), Math.max(...rows.map(({ text, size }) => measure(text) * size)) + 4];
        let [tall, wide] = measured();
        const unit = Math.min(high / tall, long / wide); // blocks per pixel of the font
        // Where a long line keeps everything small, the name above it may still be large.
        const title = rows.find(({ grow }) => grow);
        while (title && (tall + LINE / 4) * unit <= high && measure(title.text) * (title.size + 0.25) * unit <= long) { title.size += 0.25; [tall] = measured(); }
        const w = Math.ceil((width / unit) * PIXEL), h = Math.ceil((height / unit) * PIXEL);
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; texture.dispose(); }
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, w, h);
        ctx.textBaseline = "alphabetic";
        let top = (height / unit - tall) / 2 + 1;
        for (const { text, size, color, gap = 0 } of rows) {
          const left = (width / unit - measure(text) * size) / 2;
          ctx.font = `${8 * size * PIXEL}px Minecraft`;
          const put = (dx, dy) => ctx.fillText(text, Math.round((left + dx * size) * PIXEL), Math.round((top + (7 + dy) * size) * PIXEL));
          ctx.fillStyle = darker(color);
          for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) if (dx || dy) put(dx, dy);
          ctx.fillStyle = color;
          put(0, 0);
          top += LINE * size + gap;
        }
        texture.needsUpdate = true;
      },
      remove() { boards.delete(board); mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); texture.dispose(); }
    };
    boards.add(board);
    board.redraw();
    return board;
  }
  game.signs = { write };

  const sized = (yaw, width, height) => (yaw % 180 ? [0.3, height, width] : [width, height, 0.3]);

  // ---- Houses ----
  for (const { project: slug, sign } of HOUSES) {
    const project = portfolio.projects.find((p) => p.slug === slug) ?? { title: TEXT.yours, free: true };
    const low = sign.height < 1.5;
    write({ ...sign, pad: low ? 0.06 : 0.16, lines: () => [{ text: pick(project.title), size: low ? 1.5 : 2, color: "#ffe27a", grow: true }, { text: pick(ABOUT[slug]), color: project.paused ? "#ffb04a" : "#ffffff" }] });
    interact.addTarget({ at: sign.at, size: sized(sign.yaw, sign.width, sign.height), reach: 10, label: () => (project.free ? pick(TEXT.write) : pick(TEXT.read).replace("%s", project.title)), use: () => (project.free ? game.open("contact") : game.open("projects", slug)) });
  }

  // ---- Stations ----
  for (const { job, sign } of MINE.stations) {
    const { company, role, dates } = portfolio.experience[job];
    write({ ...sign, pad: 0.14, lines: () => [{ text: pick(company), size: 2, color: "#ffe27a", grow: true }, ...[role, dates].filter(Boolean).map((line, i) => ({ text: pick(line), color: i ? "#b8c4d8" : "#ffffff" }))] });
    interact.addTarget({ at: sign.at, size: sized(sign.yaw, sign.width, sign.height), reach: 12, label: () => pick(TEXT.read).replace("%s", pick(company)), use: () => game.open("experience", `job-${job}`) });
  }

  // ---- The hole ----
  NOTICES.forEach(([x, y, z, side], i) => {
    const yaw = { south: 0, west: 90, north: 180, east: 270 }[side];
    write({ at: [x, y + 0.83 - 0.5, z], width: 1, height: 0.5, yaw, off: 0.052, pad: 0.015, lines: () => pick(TEXT.holes[i]).map((text, n) => ({ text, color: n ? "#ffffff" : "#ff7a5c" })) });
  });

  // ---- The countdown to New Year ----
  const many = (words, n) => pick(words)[new Intl.PluralRules(settings.lang).select(n)];
  const two = (n) => String(n).padStart(2, "0");
  // What the clock on the wall of the visitor says.
  function clock() {
    const now = new Date(game.now()), year = now.getFullYear();
    if (now.getMonth() === 0 && now.getDate() <= 14) return { year, celebrating: true, left: Infinity };
    return { year: year + 1, left: Math.max(0, Math.ceil((new Date(year + 1, 0, 1) - now) / 1000)) };
  }
  let time = clock();
  const digits = (left) => [Math.floor(left / 86400), Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60];
  const countdown = write({
    ...COUNTDOWN, pad: 0.2,
    lines() {
      if (time.celebrating) return [{ text: pick(TEXT.happy), size: 1, color: "#ffffff" }, { text: String(time.year), size: 2.4, color: "#ffd24a" }];
      const [d, h, m, s] = digits(time.left), first = { text: pick(TEXT.left).replace("%s", time.year), gap: 2 };
      if (time.left < 60) return [first, { text: String(time.left), size: 2.4, color: "#ff6a4a" }, { text: many(TEXT.seconds, time.left), color: "#ffb04a" }];
      return [first, ...(d ? [{ text: `${d} ${many(TEXT.days, d)}`, size: 1.8, color: "#ffd24a" }] : []), { text: [h, m, s].map(two).join(":"), size: d ? 1.8 : 2.4, color: d ? "#9fe0ff" : "#ffd24a" }];
    }
  });

  // ---- The birthday, by the clock of Tashkent ----
  let owner = age(game.now());
  const untilBirthday = () => Math.max(0, Math.ceil((owner.next - game.now()) / 1000) * 1000);
  const birthday = write({
    ...BIRTHDAY, pad: 0.2,
    lines() {
      if (owner.today) return [{ text: pick(TEXT.turned) }, { text: String(owner.years), size: 2.4, color: "#80ff20" }];
      const { days, clock: hours } = split(untilBirthday()), first = { text: pick(TEXT.turning).replace("%s", owner.years + 1), gap: 2 };
      return [first, ...(days ? [{ text: `${days} ${many(TEXT.days, days)}`, size: 1.8, color: "#ff9ad5" }] : []), { text: hours, size: days ? 1.8 : 2.4, color: days ? "#80ff20" : "#ff9ad5" }];
    }
  });
  interact.addTarget({ at: BIRTHDAY.at, size: sized(BIRTHDAY.yaw, BIRTHDAY.width, BIRTHDAY.height), reach: 14, label: () => pick(TEXT.read).replace("%s", "akasymov"), use: () => game.open("about") });
  let ticked = 0;
  game.onFrame(() => {
    const left = untilBirthday();
    if (left === ticked) return;
    ticked = left;
    const before = owner;
    owner = age(game.now());
    if (game.camera.position.distanceToSquared(birthday.mesh.position) < 80 ** 2 || owner.today !== before.today) birthday.redraw();
    // In Tashkent both come at the same midnight: New Year goes first.
    if (owner.today && !before.today && !gui.atTitle) window.setTimeout(levelUp, Math.abs(game.now() - new Date(time.year, 0, 1)) < 5000 ? 9000 : 0);
  });
  function levelUp() {
    gui.title(pick(TEXT.levelUp), pick(TEXT.level).replace("%s", owner.years), { in: 4, stay: 100, out: 30, color: "#80ff20" });
    gui.chat(pick(TEXT.level).replace("%s", owner.years));
    audio.play("entity.player.levelup", { volume: 0.9 });
    game.fireworks?.show({ seconds: 20 });
    game.emit("birthday", owner.years);
  }

  // Every second, if somebody can see it; the last minute of the year everywhere.
  let shown = time.left;
  game.onFrame(() => {
    const before = time;
    time = clock();
    if (time.left === before.left && time.celebrating === before.celebrating) return;
    if (game.camera.position.distanceToSquared(countdown.mesh.position) < 80 ** 2 || time.celebrating !== before.celebrating) { countdown.redraw(); shown = time.left; }
    if (gui.atTitle) return;
    if (!time.celebrating && before.left > 60 && time.left <= 60 && time.left > 10) { gui.chat(pick(TEXT.soon)); audio.play("bell", { volume: 0.7 }); }
    if (time.left === 30) gui.chat(pick(TEXT.wish));
    if (time.left <= 10 && time.left > 0) {
      gui.title(String(time.left), "", { in: 0, stay: 18, out: 4, color: "#ffd24a" });
      if (time.left <= 5) gui.chat(pick(TEXT.ten).replace("%s", time.left));
      audio.note("pling", time.left <= 3 ? 19 : 12, undefined, 0.8);
    }
    if (time.celebrating && !before.celebrating) midnight();
  });
  function midnight() {
    gui.title(pick(TEXT.midnight), String(time.year), { in: 4, stay: 120, out: 30, color: "#ffd24a" });
    gui.chat(pick(TEXT.midnight));
    window.setTimeout(() => gui.chat(pick(TEXT.wishes)), 2500);
    for (let i = 0; i < 12; i += 1) window.setTimeout(() => audio.play("bell", { volume: 0.6 }), i * 900);
    game.fireworks?.show({ seconds: 60, grand: true });
    if (shown !== time.left) countdown.redraw();
    game.emit("newyear", time.year);
  }

  // The font is a file of its own.
  panelArt.then(() => { ready = true; for (const board of boards) board.redraw(); }, () => {});
  onChange("lang", () => { for (const board of boards) board.redraw(); });
}
