// Writing on the walls: names of the houses, stations of the mine, the clock that counts down to New Year
// and to the owner's birthday, the warnings by the hole. One texture per board, letters only, so the wood behind them stays the wall's own.
//
//   const board = game.signs.write({ at, width, height, yaw, lines: () => [{ text, size, color }, ...], pad })
//   board.redraw() after lines() would return something else; board.remove()
//   game.signs.writeAll([{ at, width, height, yaw, lines, ... }, ...]): boards that share one texture and one draw call
//
// Letters glow like a sign rubbed with a glow ink sac: full colour in the dark, with a dark edge around them.
import * as THREE from "three";
import { pick } from "../lang.js";
import { age, newYear, split } from "../age.js";
import { COUNTDOWN, HOUSES, MINE, NOTICES, stationOf } from "../places.js";
import { onChange, settings } from "../settings.js";
import { light, SKY_GLSL } from "../sky.js";
import { panelArt } from "../panels.js";

// One line about every project under its name, from its own description.
export const ABOUT = {
  sorevis: { en: "A platform for any service", ru: "Платформа для любых услуг" },
  ayalito: { en: "ERP for coffee machines", ru: "ERP для кофейных автоматов" },
  anilay: { en: "An anime community", ru: "Аниме-сообщество" },
  montix: { en: "AI images and videos", ru: "ИИ-картинки и видео" },
  ironlab: { en: "Website, CRM and bot", ru: "Сайт, CRM и бот" },
  genesis: { en: "People start from scratch", ru: "Люди начинают с нуля" },
  smari: { en: "Downloads videos from a link", ru: "Скачает видео по ссылке" },
  kartext: { en: "AI for sellers, on hold", ru: "ИИ для продавцов, на паузе" },
  yours: { en: "This house is still free", ru: "Этот дом свободен" }
};
const TEXT = {
  read: { en: "More about %s", ru: "Подробнее: %s" },
  yours: { en: "Your project", ru: "Ваш проект" },
  write: { en: "Message akasymov", ru: "Написать akasymov" },
  left: { en: "New Year %s in", ru: "До Нового %s года" },
  days: { en: { one: "day", other: "days" }, ru: { one: "день", few: "дня", many: "дней", other: "дня" } },
  happy: { en: "Happy New Year", ru: "С Новым годом" },
  soon: { en: "One minute left", ru: "Осталась минута" },
  midnight: { en: "Happy New Year", ru: "С Новым годом" },
  turning: { en: "akasymov turns %s in", ru: "До %s-летия akasymov" },
  zone: { en: "Tashkent time, UTC+5", ru: "по Ташкенту, UTC+5" },
  turned: { en: "akasymov is %s today", ru: "akasymov сегодня %s" },
  levelUp: { en: "Level %s", ru: "Уровень %s" },
  level: { en: "akasymov turned %s", ru: "akasymov исполнилось %s" },
  // By the hole in the plaza.
  holes: [
    { en: ["CAUTION", "hole in", "the ground"], ru: ["ОСТОРОЖНО", "дыра", "в полу"] },
    { en: ["Go on, jump,", "there's a", "lake below"], ru: ["Можно", "прыгать,", "там озеро"] }
  ],
  hole: { en: "A hole", ru: "Дыра" }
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

  // How large the letters of a board are and how big its picture: as large as they fit, every line centred.
  function layout({ width, height, lines, pad = 0.1, most = Infinity }) {
    const rows = lines().map((row) => ({ size: 1, color: "#ffffff", ...row }));
    const high = height - 2 * pad, long = width - 2 * pad;
    const measured = () => [rows.reduce((sum, { size, gap = 0 }) => sum + LINE * size + gap, 2), Math.max(...rows.map(({ text, size }) => measure(text) * size)) + 4];
    let [tall, wide] = measured();
    const unit = Math.min(most, high / tall, long / wide); // blocks per pixel of the font, most: for boards that should look alike
    // Where a long line keeps everything small, the name above it may still be large.
    const title = rows.find(({ grow }) => grow);
    while (title && (tall + LINE / 4) * unit <= high && measure(title.text) * (title.size + 0.25) * unit <= long) { title.size += 0.25; [tall] = measured(); }
    return { rows, tall, unit, w: Math.ceil((width / unit) * PIXEL), h: Math.ceil((height / unit) * PIXEL) };
  }
  // The letters of a board into its picture.
  function paint(ctx, { width, height }, { rows, tall, unit }) {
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
  }
  function canvasTexture() {
    const canvas = document.createElement("canvas"), texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.magFilter = THREE.NearestFilter;
    texture.premultiplyAlpha = true;
    texture.anisotropy = 8;
    return { canvas, texture };
  }
  // Before the glass and paper of the world (renderOrder 1), and its letters keep their depth: a window in front of a
  // board covers it, a board in front of a window is not painted over, and nothing shows through a paper wall.
  // Pushed towards the eye by more steps of the depth buffer than any model is (up to 16, sky.js), so that it never
  // sinks into the wall or the wooden board it hangs on, however far away.
  const material = (texture) => new THREE.ShaderMaterial({
    uniforms: { ...light, uMap: { value: texture } }, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -24
  });

  function write({ at: [x, y, z], width, height, yaw, lines, pad = 0.1, off = 0.02, most = Infinity }) {
    const { canvas, texture } = canvasTexture();
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material(texture));
    const turn = THREE.MathUtils.degToRad(yaw);
    mesh.position.set(x - Math.sin(turn) * off, y, z + Math.cos(turn) * off);
    mesh.rotation.y = -turn;
    mesh.renderOrder = 0.5;
    game.hang(mesh, y);
    const board = {
      mesh,
      redraw() {
        if (!ready) return;
        const laid = layout({ width, height, lines, pad, most });
        if (canvas.width !== laid.w || canvas.height !== laid.h) { canvas.width = laid.w; canvas.height = laid.h; texture.dispose(); }
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, laid.w, laid.h);
        paint(ctx, { width, height }, laid);
        texture.needsUpdate = true;
      },
      remove() { boards.delete(board); mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); texture.dispose(); }
    };
    boards.add(board);
    board.redraw();
    return board;
  }

  // Many small boards in one picture and one mesh, so in one draw call: the arrows of a signpost, each with a face on both
  // sides, were two draw calls an arrow. Each item is what write() takes; the letters are laid out the same way.
  function writeAll(items) {
    const { canvas, texture } = canvasTexture(), geometry = new THREE.BufferGeometry();
    const position = new Float32Array(items.length * 12), index = [];
    items.forEach(({ at: [x, y, z], width, height, yaw, off = 0.02 }, i) => {
      const turn = THREE.MathUtils.degToRad(yaw), cx = x - Math.sin(turn) * off, cz = z + Math.cos(turn) * off;
      const rx = Math.cos(turn) * width / 2, rz = Math.sin(turn) * width / 2, h = height / 2; // to the right as one faces it
      position.set([cx - rx, y - h, cz - rz, cx + rx, y - h, cz + rz, cx + rx, y + h, cz + rz, cx - rx, y + h, cz - rz], i * 12);
      index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    });
    geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
    geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(items.length * 8), 2));
    geometry.setIndex(index);
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, material(texture));
    mesh.renderOrder = 0.5;
    game.hang(mesh, Math.max(...items.map(({ at }) => at[1])));
    const board = {
      mesh,
      // The pictures of the items side by side in rows, like books on shelves: one under another they grew past what the
      // graphics of a phone takes (4096 pixels).
      redraw() {
        if (!ready) return;
        const laid = items.map((item) => layout(item)), widest = Math.max(1024, ...laid.map((l) => l.w)), spots = [];
        let left = 0, top = 0, row = 0, w = 0;
        for (const l of laid) {
          if (left && left + l.w > widest) { top += row; left = 0; row = 0; }
          spots.push([left, top]);
          left += l.w; row = Math.max(row, l.h); w = Math.max(w, left);
        }
        const h = top + row;
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; texture.dispose(); }
        const ctx = canvas.getContext("2d"), uv = geometry.getAttribute("uv");
        ctx.clearRect(0, 0, w, h);
        laid.forEach((l, i) => {
          const [x, y] = spots[i], u0 = x / w, u1 = (x + l.w) / w, v0 = 1 - (y + l.h) / h, v1 = 1 - y / h;
          ctx.save(); ctx.translate(x, y);
          paint(ctx, items[i], l);
          ctx.restore();
          uv.array.set([u0, v0, u1, v0, u1, v1, u0, v1], i * 8);
        });
        uv.needsUpdate = true;
        texture.needsUpdate = true;
      },
      remove() { boards.delete(board); mesh.removeFromParent(); geometry.dispose(); mesh.material.dispose(); texture.dispose(); }
    };
    boards.add(board);
    board.redraw();
    return board;
  }
  // A board with a picture of its own (the map at the spawn): draw(ctx, w, h) paints its w x h pixels, again when the
  // language changes; board.redraw() when it should look otherwise.
  function picture({ at: [x, y, z], width, height, yaw, off = 0.02, size: [w, h], draw }) {
    const { canvas, texture } = canvasTexture();
    Object.assign(canvas, { width: w, height: h });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material(texture));
    const turn = THREE.MathUtils.degToRad(yaw);
    mesh.position.set(x - Math.sin(turn) * off, y, z + Math.cos(turn) * off);
    mesh.rotation.y = -turn;
    mesh.renderOrder = 0.5;
    game.hang(mesh, y);
    const board = {
      mesh,
      redraw() {
        if (!ready) return;
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, w, h);
        draw(ctx, w, h);
        texture.needsUpdate = true;
      },
      remove() { boards.delete(board); mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); texture.dispose(); }
    };
    boards.add(board);
    board.redraw();
    return board;
  }
  game.signs = { write, writeAll, picture };

  const sized = (yaw, width, height) => (yaw % 90 ? [width * 0.7, height, width * 0.7] : yaw % 180 ? [0.3, height, width] : [width, height, 0.3]);

  // ---- Houses ----
  for (const { project: slug, sign } of HOUSES) {
    const project = portfolio.projects.find((p) => p.slug === slug) ?? { title: TEXT.yours, free: true };
    const low = sign.height < 1.5;
    write({ ...sign, pad: low ? 0.06 : 0.16, lines: () => [{ text: pick(project.title), size: low ? 1.5 : 2, color: "#ffe27a", grow: true }, { text: pick(ABOUT[slug]), color: project.paused ? "#ffb04a" : "#ffffff" }] });
    interact.addTarget({ at: sign.at, size: sized(sign.yaw, sign.width, sign.height), reach: 10, label: () => (project.free ? pick(TEXT.write) : pick(TEXT.read).replace("%s", project.title)), use: () => (project.free ? game.open("contact") : game.open("projects", slug)) });
  }

  // ---- Stations ----
  for (const station of MINE.stations) {
    const { sign } = station, { company, role, dates, page } = stationOf(portfolio, station);
    write({ ...sign, pad: 0.14, lines: () => [{ text: pick(company), size: 2, color: "#ffe27a", grow: true }, ...[role, dates].filter(Boolean).map((line, i) => ({ text: pick(line), color: i ? "#b8c4d8" : "#ffffff" }))] });
    interact.addTarget({ at: sign.at, size: sized(sign.yaw, sign.width, sign.height), reach: 12, label: () => pick(TEXT.read).replace("%s", pick(company)), use: () => game.open(...page) });
  }

  // ---- The hole ----
  NOTICES.forEach(([x, y, z, side], i) => {
    const yaw = { south: 0, west: 90, north: 180, east: 270 }[side];
    write({ at: [x, y + 0.83 - 0.5, z], width: 1, height: 0.5, yaw, off: 0.052, pad: 0.015, lines: () => pick(TEXT.holes[i]).map((text, n) => ({ text, color: n ? "#ffffff" : "#ff7a5c" })) });
  });

  // ---- The clock on the gate: New Year, and the owner's birthday ----
  const many = (words, n) => pick(words)[new Intl.PluralRules(settings.lang).select(n)];
  // Both in whole seconds; 0 while the day itself lasts.
  const read = () => {
    const now = game.now(), { year, celebrating, left } = newYear(now), { years, today, next } = age(now);
    return { year, celebrating, left: celebrating ? 0 : Math.ceil(left / 1000), years, today, birthday: today ? 0 : Math.ceil((next - now) / 1000) };
  };
  let time = read();
  const countdown = (left) => {
    if (left < 60) return { text: String(left), size: 2.2, color: "#ff6a4a", gap: 3 };
    const { days, clock } = split(left * 1000);
    return { text: days ? `${days} ${many(TEXT.days, days)} ${clock}` : clock, size: 1.5, color: "#ffd24a", gap: 3 };
  };
  const lines = () => [
    ...(time.celebrating ? [{ text: pick(TEXT.happy), size: 1.1 }, { text: String(time.year), size: 2.2, color: "#ffd24a", gap: 3 }] : [{ text: pick(TEXT.left).replace("%s", time.year), gap: 1 }, countdown(time.left)]),
    ...(time.today ? [{ text: pick(TEXT.turned).replace("%s", time.years), size: 1.1, color: "#80ff20", gap: 2 }] : [{ text: pick(TEXT.turning).replace("%s", time.years + 1), color: "#80ff20", gap: 1 }, countdown(time.birthday)]),
    { text: pick(TEXT.zone), size: 0.8, color: "#9aa4b8" }
  ];
  const { at, back, width, height, yaw } = COUNTDOWN;
  const faces = [write({ at, width, height, yaw, pad: 0.25, lines }), write({ at: back, width, height, yaw: yaw + 180, pad: 0.25, lines })];
  for (const { mesh } of faces) interact.addTarget({ at: mesh.position.toArray(), size: sized(yaw, width, height), reach: 12, label: () => pick(TEXT.read).replace("%s", "akasymov"), use: () => game.open("about") });

  // Every second, if somebody can see it; the last minute before either day everywhere.
  game.onFrame(() => {
    const before = time;
    time = read();
    if (time.left === before.left && time.birthday === before.birthday) return;
    const turn = time.celebrating !== before.celebrating || time.today !== before.today;
    if (turn || game.camera.position.distanceToSquared(faces[0].mesh.position) < 90 ** 2) for (const face of faces) face.redraw();
    if (gui.atTitle) return;
    for (const [left, was] of [[time.left, before.left], [time.birthday, before.birthday]]) {
      if (was > 60 && left <= 60 && left > 10) { gui.chat(pick(TEXT.soon)); audio.play("bell", { volume: 0.7 }); }
      if (left <= 10 && left > 0) {
        gui.title(String(left), "", { in: 0, stay: 18, out: 4, color: "#ffd24a" });
        audio.note("pling", left <= 3 ? 19 : 12, undefined, 0.8);
      }
    }
    if (time.celebrating && !before.celebrating) midnight();
    if (time.today && !before.today) levelUp();
  });
  function midnight() {
    gui.title(pick(TEXT.midnight), String(time.year), { in: 4, stay: 120, out: 30, color: "#ffd24a" });
    gui.chat(pick(TEXT.midnight));
    for (let i = 0; i < 12; i += 1) window.setTimeout(() => audio.play("bell", { volume: 0.6 }), i * 900);
    game.fireworks?.show({ seconds: 60, grand: true });
    game.emit("newyear", time.year);
  }
  function levelUp() {
    gui.title(pick(TEXT.levelUp).replace("%s", time.years), pick(TEXT.level).replace("%s", time.years), { in: 4, stay: 100, out: 30, color: "#80ff20" });
    gui.chat(pick(TEXT.level).replace("%s", time.years));
    audio.play("entity.player.levelup", { volume: 0.9 });
    game.fireworks?.show({ seconds: 40, grand: true });
    game.emit("birthday", time.years);
  }

  // The font is a file of its own.
  panelArt.then(() => { ready = true; for (const board of boards) board.redraw(); }, () => {});
  onChange("lang", () => { for (const board of boards) board.redraw(); });
}
