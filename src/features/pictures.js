// The gallery of the Montix house: a visitor writes at the lectern before the altar what to draw, a model of Workers AI draws it
// (worker/pictures.js), and the picture comes up on the wall like a print in the developer, with the request and the nick on a
// paper label. The north-east wall holds the newest pictures, the north-west wall over the screens the most liked; a frame opens
// its picture, and from there or the lectern the gallery, a screen with all of them and their likes. Workers AI has no video model
// in the free share, so the pictures move by themselves instead: a slow drift and zoom, with snow or motes of light. They are
// called living pictures, never videos. What the AI finds is for adults is drawn too, but hangs only in the gallery's 18+ tab,
// behind the same question as the builds of the AI builder (src/adult.js), never on the walls.
//   game.pictures: { open(), gallery(), view(picture), draw(text), refresh() }
import * as THREE from "three";
import { adult } from "../adult.js";
import { span } from "../chat.js";
import { pick } from "../lang.js";
import { PICTURES } from "../places.js";
import { settings } from "../settings.js";
import { light, SKY_GLSL } from "../sky.js";
import { call, who } from "../who.js";

const TEXT = {
  title: { en: "Montix pictures", ru: "Картины Montix" },
  studio: { en: "Montix", ru: "Montix" },
  use: { en: "Ask the AI for a picture", ru: "Попросить ИИ нарисовать" },
  intro: { en: "Describe a picture in a few words. The AI draws it, and it hangs on the wall of this house for every visitor to see.", ru: "Опишите картину в паре слов. ИИ нарисует её, и она повиснет на стене этого дома, её увидят все гости." },
  note: { en: "Drawn by an AI, it can get things wrong.", ru: "Рисует ИИ, он может ошибаться." },
  examples: { en: ["a fox asleep in the snow under a lantern", "a cat astronaut on the moon, watercolour", "a night street in Tashkent, neon and rain"], ru: ["лиса спит в снегу под фонарём", "кот-космонавт на Луне, акварель", "ночной Ташкент, неон и дождь"] },
  draw: { en: "Draw", ru: "Нарисовать" }, gallery: { en: "Gallery", ru: "Галерея" }, done: { en: "Done", ru: "Готово" }, back: { en: "Back", ru: "Назад" },
  developing: { en: "The picture is developing…", ru: "Картина проявляется…" },
  ready: { en: "Ready, it's on the wall. Click it to take a closer look.", ru: "Готово, картина на стене. Нажмите на неё, чтобы рассмотреть." },
  readyTouch: { en: "Ready, it's on the wall. Tap it to take a closer look.", ru: "Готово, картина на стене. Коснитесь её, чтобы рассмотреть." },
  explicit: { en: "Explicit pictures are drawn only on the owner's computer, and it is off now. Try later or ask for something else.", ru: "Откровенное рисует только компьютер хозяина, а он сейчас выключен. Попробуйте позже или попросите другое." },
  refused: { en: "I won't draw that.", ru: "Такое рисовать не буду." },
  home: { en: "18+ pictures are drawn only on the owner's computer, and it is off now. Try later or ask for something else.", ru: "Картины 18+ рисует только компьютер хозяина, а он сейчас выключен. Попробуйте позже или попросите другое." },
  age: { en: "This picture is for adults. Say that you are 18 or older, and the AI will draw it.", ru: "Эта картина для взрослых. Подтвердите, что вам есть 18, и ИИ её нарисует." },
  slow: { en: "Too many requests, wait a minute.", ru: "Слишком часто, подождите минуту." },
  // until: when the share comes back (00:00 UTC), said in the visitor's own time; mine: the visitor's own share, not everybody's.
  today: {
    en: (time, mine) => (!time ? "That's all the pictures for today. Come back tomorrow." : mine ? `That's all your pictures for today. Back at ${time}.` : `Free pictures are used up for today. Back at ${time}.`),
    ru: (time, mine) => (!time ? "На сегодня картины кончились. Приходите завтра." : mine ? `Ваши рисунки на сегодня кончились. Снова можно с ${time}.` : `Бесплатные рисунки на сегодня кончились. Снова можно с ${time}.`)
  },
  grown: { en: "Done. It's one for adults, so it goes to the 18+ tab of the gallery, not on the wall.", ru: "Готово. Картина для взрослых, поэтому она не на стене, а в галерее во вкладке 18+." },
  hour: { en: "Lots of pictures this hour. Try again a bit later.", ru: "За этот час нарисовали уже много. Попробуйте чуть позже." },
  busy: { en: "The AI could not draw it now. Try again in a minute.", ru: "ИИ сейчас не смог нарисовать. Попробуйте через минуту." },
  offline: { en: "The server is not answering.", ru: "Сервер не отвечает." },
  galleryTitle: { en: "Picture gallery", ru: "Галерея картин" },
  newest: { en: "New", ru: "Новые" }, best: { en: "Best", ru: "Лучшие" }, adults: { en: "18+", ru: "18+" },
  hidden: { en: "Pictures the AI found to be for adults. They are hidden in this browser.", ru: "Картины, которые ИИ счёл взрослыми. В этом браузере они скрыты." },
  reveal: { en: "Show", ru: "Показать" },
  empty: { en: "No pictures yet. Be the first.", ru: "Картин пока нет. Будьте первыми." }, more: { en: "More", ru: "Ещё" },
  guest: { en: "guest", ru: "гость" },
  living: { en: "Living picture", ru: "Живая картина" }, still: { en: "Still picture", ru: "Обычная картина" },
  look: { en: "Open the picture", ru: "Открыть картину" },
  blank: { en: ["Your picture", "can hang here"], ru: ["Здесь может", "висеть ваша картина"] },
  ask: { en: "Ask at the lectern", ru: "Попросите у кафедры" },
  waiting: { en: "developing…", ru: "проявляется…" },
  untitled: { en: "Untitled", ru: "Без названия" }
};
const LENGTH = 200, PAGE = 8, NEAR = 26, EVERY = 60000; // letters of a request; pictures a page; blocks; ms between looks at the walls
const MIDDLE = [-19, 52, -21]; // of the room

// ---------- A frame: dark wood, the picture, a paper label under it; one small texture ----------
// 288 x 340 pixels: a border of 16, the picture at 256 (the size the Worker makes for the walls), wood, the label of 44.
const W = 288, H = 340, PIC = 256, BORDER = 16, LABEL = 44, TOP = BORDER + PIC + 8;
const RECT = new THREE.Vector4(BORDER / W, 1 - (BORDER + PIC) / H, PIC / W, PIC / H); // the picture in the texture's coordinates
const VERTEX = "varying vec2 vUv; varying vec3 vWorld; void main() { vUv = uv; vec4 p = modelMatrix * vec4(position, 1.0); vWorld = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }";
// The picture develops from bare paper through a violet tint to its colours, in patches; while the AI draws, the paper breathes.
// A living one drifts and zooms a little, with snow falling or motes of light rising in front of it.
const FRAGMENT = /* glsl */`
uniform sampler2D uMap;
uniform vec4 uRect;
uniform float uDevelop, uWait, uLive, uKind, uSeed;
varying vec2 vUv;
varying vec3 vWorld;
${SKY_GLSL}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float flakes(vec2 q, float t, float scale, float speed, float size) {
  vec2 g = vec2(q.x * scale + sin(t * 0.4 + q.y * 4.0) * 0.25, q.y * scale + t * speed);
  vec2 cell = floor(g), f = fract(g) - 0.5, o = vec2(hash(cell + uSeed + 3.1), hash(cell + uSeed + 7.7)) - 0.5;
  return step(0.62, hash(cell + uSeed)) * smoothstep(size, size * 0.3, length(f - o * 0.6));
}
void main() {
  vec2 q = (vUv - uRect.xy) / uRect.zw;
  vec3 c;
  if (q.x >= 0.0 && q.y >= 0.0 && q.x <= 1.0 && q.y <= 1.0) {
    vec2 p = q;
    float t = uTime + uSeed * 37.0;
    if (uLive > 0.5) {
      float zoom = 1.035 + 0.035 * sin(t * 0.045);
      vec2 middle = vec2(0.5) + 0.02 * vec2(sin(t * 0.031), cos(t * 0.027));
      p = middle + (q - middle) / zoom;
    }
    c = texture2D(uMap, uRect.xy + p * uRect.zw).rgb;
    if (uLive > 0.5) {
      if (uKind < 0.5) c = mix(c, vec3(1.0), clamp(flakes(q, t, 9.0, 0.35, 0.16) * 0.8 + flakes(q, t, 16.0, 0.6, 0.12) * 0.55, 0.0, 1.0));
      else c += vec3(1.0, 0.78, 0.45) * (flakes(q, -t, 7.0, 0.12, 0.3) * 0.45 + flakes(q, -t, 12.0, 0.2, 0.22) * 0.3) * (0.6 + 0.4 * sin(t * 2.0 + q.x * 9.0));
    }
    vec3 paper = vec3(0.86, 0.82, 0.74);
    float spot = hash(floor(q * 18.0) + uSeed) * 0.55;
    vec3 tint = vec3(dot(c, vec3(0.3, 0.59, 0.11))) * vec3(0.62, 0.5, 0.75) + vec3(0.12, 0.08, 0.16);
    c = mix(paper, mix(tint, c, smoothstep(0.55, 1.0, uDevelop)), smoothstep(spot, spot + 0.35, uDevelop * 1.1));
    if (uWait > 0.5) c = paper * (0.93 + 0.05 * sin(uTime * 2.6 + q.y * 5.0)) + vec3(0.05, 0.0, 0.07) * (0.5 + 0.5 * sin(uTime * 1.7 - q.x * 4.0));
  } else c = texture2D(uMap, vUv).rgb;
  c *= mix(1.0, 0.8, uNight);
  gl_FragColor = vec4(applyFog(c, vWorld - cameraPosition), 1.0);
  #include <colorspace_fragment>
}`;

const ink = (ctx, text, x, y, color, size = 2) => { ctx.font = `${8 * size}px Minecraft`; ctx.fillStyle = color; ctx.fillText(text, x, y); };
/** The text cut to a width, with an ellipsis. */
function fit(ctx, text, width) {
  if (ctx.measureText(text).width <= width) return text;
  let end = text.length;
  while (end > 1 && ctx.measureText(`${text.slice(0, end).trimEnd()}…`).width > width) end -= 1;
  return `${text.slice(0, end).trimEnd()}…`;
}
// A small heart of pixels, for the likes on the label (the game's font has none).
function heart(ctx, x, y, color) {
  ctx.fillStyle = color;
  for (const [dx, dy, w] of [[1, 0, 2], [4, 0, 2], [0, 1, 7], [0, 2, 7], [1, 3, 5], [2, 4, 3], [3, 5, 1]]) ctx.fillRect(x + dx * 2, y + dy * 2, w * 2, 2);
}

function paint(canvas, { image, prompt, nick, likes, empty, waiting }) {
  const ctx = canvas.getContext("2d");
  // Wood with a light upper and a dark lower edge, as a frame of the game is drawn.
  ctx.fillStyle = "#3a2817"; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#5b4028"; ctx.fillRect(0, 0, W, 4); ctx.fillRect(0, 0, 4, H);
  ctx.fillStyle = "#24170c"; ctx.fillRect(0, H - 4, W, 4); ctx.fillRect(W - 4, 0, 4, H);
  ctx.fillStyle = "#1c1209"; ctx.fillRect(BORDER - 2, BORDER - 2, PIC + 4, PIC + 4);
  ctx.fillStyle = "#dbd1bd"; ctx.fillRect(BORDER, BORDER, PIC, PIC);
  if (image) ctx.drawImage(image, BORDER, BORDER, PIC, PIC);
  else if (empty) {
    ctx.textAlign = "center";
    pick(TEXT.blank).forEach((line, i) => ink(ctx, line, W / 2, BORDER + PIC / 2 - 4 + i * 20, "#8c7f6a"));
    ctx.textAlign = "left";
  }
  // The label: the request, then who asked and the likes.
  ctx.fillStyle = "#efe6d2"; ctx.fillRect(BORDER, TOP, PIC, LABEL);
  ctx.fillStyle = "#c9bda4"; ctx.fillRect(BORDER, TOP + LABEL - 2, PIC, 2);
  ctx.textBaseline = "alphabetic";
  ctx.font = "16px Minecraft";
  const first = empty ? pick(TEXT.ask) : prompt ?? "";
  ink(ctx, fit(ctx, first, PIC - 12), BORDER + 6, TOP + 18, "#2b2118");
  if (!empty) {
    const by = waiting ? pick(TEXT.waiting) : nick ?? pick(TEXT.guest), room = PIC - 12 - (waiting ? 0 : 40);
    ctx.font = "16px Minecraft";
    ink(ctx, fit(ctx, by, room), BORDER + 6, TOP + 38, "#7a6a52");
    if (!waiting) {
      const count = String(likes ?? 0); ctx.font = "16px Minecraft";
      const right = BORDER + PIC - 6, width = ctx.measureText(count).width;
      ink(ctx, count, right - width, TOP + 38, "#b0413e");
      heart(ctx, right - width - 18, TOP + 26, "#c94a46");
    }
  }
}

export function pictures(game) {
  const { gui, interact, particles, audio, player } = game;
  const lists = { new: [], top: [], adult: [] }, more = { new: true, top: true, adult: true }, liked = new Set(); // the walls read new and top only
  const made = []; // the visitor's own new pictures: { picture, at }
  const images = new Map(); // id -> promise of the small picture, shared by the frames
  const state = { busy: false, mine: null, viewing: null, living: true, tab: "new", closed: null }; // closed: { until, mine } after a "today" answer

  // ---------- The frames on the walls ----------

  const frames = [...PICTURES.newest.map((spot) => ({ ...spot, wall: "new" })), ...PICTURES.best.map((spot) => ({ ...spot, wall: "best" }))].map((spot, i) => {
    const height = spot.width * (H / W), depth = 0.07, turn = THREE.MathUtils.degToRad(spot.yaw);
    const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H }), texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const uniforms = { ...light, uMap: { value: texture }, uRect: { value: RECT }, uDevelop: { value: 1 }, uWait: { value: 0 }, uLive: { value: 0 }, uKind: { value: 0 }, uSeed: { value: i * 0.37 } };
    const face = new THREE.Mesh(new THREE.PlaneGeometry(spot.width, height), new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT }));
    // A board behind the picture: seen from aside, the frame has a thickness and does not hang like a sheet over the wall.
    const back = new THREE.Mesh(new THREE.BoxGeometry(spot.width, height, depth), new THREE.MeshBasicMaterial({ color: 0x2a1c10 }));
    const out = (by) => [spot.at[0] - Math.sin(turn) * by, spot.at[1], spot.at[2] + Math.cos(turn) * by];
    back.position.set(...out(depth / 2)); face.position.set(...out(depth + 0.003));
    for (const mesh of [back, face]) { mesh.rotation.y = -turn; game.hang(mesh, spot.at[1]); }
    const frame = { ...spot, height, canvas, texture, uniforms, shown: undefined, picture: null };
    interact.addTarget({
      at: spot.at, size: [spot.width * 0.72, height, spot.width * 0.72], reach: 9,
      label: () => pick(frame.picture ? TEXT.look : TEXT.use), use: () => (frame.picture ? view(frame.picture) : open())
    });
    return frame;
  });

  // A frame shows a picture (or the empty paper): redrawn only when what it shows has changed.
  async function hangIn(frame, picture, { waiting = false } = {}) {
    const mark = picture ? `${picture.id ?? "new"}:${picture.likes}:${picture.nick}:${waiting}` : "empty";
    if (frame.shown === mark) return;
    frame.shown = mark;
    frame.picture = waiting ? null : picture;
    const image = picture?.id ? await small(picture.id).catch(() => null) : null;
    if (frame.shown !== mark) return; // something else came meanwhile
    paint(frame.canvas, { image, prompt: picture && said(picture), nick: picture?.nick && named(picture.nick), likes: picture?.likes, empty: !picture, waiting });
    frame.texture.needsUpdate = true;
    frame.uniforms.uWait.value = waiting ? 1 : 0;
    frame.uniforms.uLive.value = image ? 1 : 0;
    frame.uniforms.uKind.value = picture?.id ? picture.id % 2 : 0;
  }
  function small(id) {
    if (!images.has(id)) {
      images.set(id, new Promise((done, fail) => {
        const image = new Image();
        image.decoding = "async";
        image.onload = () => done(image);
        image.onerror = () => { images.delete(id); fail(new Error("no picture")); };
        image.src = `/api/pictures/${id}/image?size=small`;
      }));
    }
    return images.get(id);
  }
  // What was asked, in the language of the page: the English site shows the English the painter got for a request in Russian,
  // and "Untitled" when no model sorted it, rather than Cyrillic.
  const said = (one) => (settings.lang !== "ru" && /\p{Script=Cyrillic}/u.test(one.prompt) ? one.english || pick(TEXT.untitled) : one.prompt);
  // "Player 18+ #tag" and "Player #tag" of worker/players.js in the language of the page.
  const named = (nick) => (settings.lang === "ru" ? nick.replace(/^Player( 18\+)? #/, "Игрок$1 #") : nick);

  /** The walls after the lists: the three newest, and the three most liked of the others. */
  function dress() {
    const newest = state.mine ? [state.mine, ...lists.new.filter(({ id }) => id !== state.mine.id)] : lists.new;
    const shown = new Set(newest.slice(0, 3).map(({ id }) => id));
    const best = lists.top.filter(({ id, likes }) => !shown.has(id) && likes > 0);
    const rest = lists.top.filter(({ id }) => !shown.has(id) && !best.some((one) => one.id === id));
    const walls = { new: newest.slice(0, 3), best: [...best, ...rest].slice(0, 3) };
    const counts = { new: 0, best: 0 };
    for (const frame of frames) {
      const picture = walls[frame.wall][counts[frame.wall]++] ?? null;
      if (!frame.developing) hangIn(frame, picture, { waiting: picture === state.mine && state.busy });
    }
  }
  async function page(which, from = 0) {
    const answer = await call(`/api/pictures?${which === "adult" ? "adult=1" : `sort=${which}`}&page=${Math.floor(from / PAGE)}`);
    if (answer?.status !== 200) return false;
    // A list asked for while one's picture was being drawn may come after it, without it: for a while it stays in.
    const missing = which === "new" && !from ? made.filter(({ picture, at }) => performance.now() - at < 2 * EVERY && !answer.data.pictures.some(({ id }) => id === picture.id)).map(({ picture }) => picture) : [];
    lists[which] = from ? [...lists[which], ...answer.data.pictures] : missing.length ? [...missing, ...answer.data.pictures].sort((a, b) => b.created - a.created) : answer.data.pictures;
    more[which] = answer.data.more;
    return true;
  }
  let looked = -Infinity;
  async function refresh() {
    looked = performance.now();
    await Promise.all([page("new"), page("top")]);
    dress();
  }

  // The pictures are asked for only when somebody comes near the house, and again every minute while they stay.
  const near = () => Math.hypot(player.pos.x - MIDDLE[0], player.pos.z - MIDDLE[2]) < NEAR && Math.abs(player.pos.y - MIDDLE[1]) < 14;
  let dressed = false;
  game.onTick(() => {
    if (!near() || performance.now() - looked < EVERY) return;
    if (!dressed) { dressed = true; for (const frame of frames) hangIn(frame, null); }
    refresh();
  });
  // Fonts come late: the labels are drawn again once the game's font is there.
  document.fonts?.load("8px Minecraft").then(() => { for (const frame of frames) frame.shown = undefined; if (dressed) dress(); }, () => {});

  // ---------- Asking for a picture ----------

  const say = (text, color = "gray") => gui.chat(span(text, color));
  // A moment as the visitor's own clock shows it: "05:00".
  const clock = (ms) => (Number.isFinite(ms) ? new Date(ms).toLocaleTimeString(settings.lang === "ru" ? "ru" : "en-GB", { hour: "2-digit", minute: "2-digit" }) : "");
  async function draw(text) {
    const prompt = `${text}`.replace(/\s+/g, " ").trim().slice(0, LENGTH);
    if (!prompt || state.busy) return;
    state.busy = true;
    state.mine = { id: null, prompt, nick: who.name || null, likes: 0 };
    const first = frames.find(({ wall }) => wall === "new");
    dressed = true;
    dress();
    gui.actionBar(pick(TEXT.developing));
    const sparkle = window.setInterval(() => particles.burst("rune", [PICTURES.lectern[0], PICTURES.lectern[1] + 1.2, PICTURES.lectern[2]], { count: 8, spread: 0.5 }), 600);
    const answer = await call("/api/pictures", { prompt, lang: settings.lang, visit: game.talk?.visit ?? null, key: who.key || undefined, adult: adult() || undefined }, 70000);
    window.clearInterval(sparkle);
    state.busy = false;
    const error = answer?.data?.error;
    if (answer?.status !== 200) {
      state.mine = null;
      gui.actionBar("");
      // Until the share comes back the lectern says so at once, instead of letting the visitor write a request for nothing.
      if (answer?.status === 429 && error === "today" && Number.isFinite(answer.data.until)) state.closed = { until: answer.data.until, mine: Boolean(answer.data.mine) };
      say(answer?.status === 429 && error === "today" ? pick(TEXT.today)(clock(answer.data.until), answer.data.mine)
        : pick(error === "home" ? TEXT.home : answer?.status === 403 ? (error === "explicit" ? TEXT.explicit : error === "age" ? TEXT.age : TEXT.refused) : answer?.status === 429 ? (TEXT[error] ?? TEXT.slow) : answer ? TEXT.busy : TEXT.offline), "red");
      dress();
      if (error === "age" && !adult() && !gui.screen) gui.askAdult(() => draw(prompt));
      return;
    }
    // One for adults: never on the wall. It is shown to the one who asked for it, after the question if this browser has not
    // answered it yet.
    if (answer.data.adult) {
      state.mine = null;
      gui.actionBar("");
      lists.adult = [answer.data, ...lists.adult.filter(({ id }) => id !== answer.data.id)];
      say(pick(TEXT.grown), "yellow");
      dress();
      const show = () => view(answer.data);
      if (!gui.screen) { if (adult()) show(); else gui.askAdult(show); }
      return;
    }
    state.mine = answer.data;
    made.push({ picture: answer.data, at: performance.now() });
    lists.new = [answer.data, ...lists.new.filter(({ id }) => id !== answer.data.id)];
    // Up it comes: the label first, then the picture out of the paper.
    first.developing = true;
    await hangIn(first, answer.data);
    first.uniforms.uDevelop.value = 0;
    audio.play("page", { at: first.at, volume: 0.8 });
    const started = performance.now();
    await new Promise((done) => {
      const step = () => {
        const k = Math.min(1, (performance.now() - started) / 4200);
        first.uniforms.uDevelop.value = k * k * (3 - 2 * k);
        if (k < 1) requestAnimationFrame(step); else done();
      };
      requestAnimationFrame(step);
    });
    first.developing = false;
    particles.burst("glint", first.at, { count: 14, spread: first.width / 2 });
    audio.play("orb", { at: first.at, volume: 0.6 });
    gui.actionBar("");
    gui.chat(span(`[${pick(TEXT.studio)}] `, "gold"), settings.lang === "ru" ? `«${said(answer.data)}» ` : `“${said(answer.data)}” `, span(pick(game.isTouch ? TEXT.readyTouch : TEXT.ready), "gray"));
    state.mine = null;
    dress();
  }

  // ---------- The screen at the lectern ----------

  function open() { if (!gui.screen) gui.open("pictures"); }
  interact.addBlock(...PICTURES.lectern, { label: () => pick(TEXT.use), use: () => open(), reach: 6 });

  gui.addScreen("pictures", ({ el, button }) => {
    const examples = pick(TEXT.examples);
    const input = el("input", { className: "text-field build-field", type: "text", maxLength: LENGTH, placeholder: examples[Math.floor(Math.random() * examples.length)], autocomplete: "off", spellcheck: false, enterKeyHint: "send", ariaLabel: pick(TEXT.title) });
    const shut = state.closed && Date.now() < state.closed.until ? pick(TEXT.today)(clock(state.closed.until), state.closed.mine) : null;
    const go = button(pick(state.busy ? TEXT.developing : TEXT.draw), () => submit(), { className: "half" });
    go.disabled = state.busy || Boolean(shut);
    function submit() {
      const text = input.value.trim();
      if (shut) return;
      if (!text) { input.focus(); return; }
      gui.close();
      if (!game.reader?.open && !game.isTouch) game.capturePointer();
      draw(text);
    }
    // Kept from the window: with the panel closed, main.js would take the same Enter for the chat.
    input.onkeydown = (event) => { if (event.key === "Enter") { event.preventDefault(); event.stopPropagation(); submit(); } };
    queueMicrotask(() => input.focus());
    return [el("div", { className: "menu-ask build-ask" },
      el("h2", { textContent: pick(TEXT.title) }),
      el("p", { className: shut ? "why pic-shut" : "why", textContent: shut ?? pick(TEXT.intro) }),
      input,
      el("div", { className: "menu-buttons" }, go, button(pick(TEXT.gallery), () => gui.open("picture-gallery"), { className: "half" })),
      el("p", { className: "why build-note", textContent: pick(TEXT.note) }),
      button(pick(TEXT.back), () => gui.back(), { className: "wide" }))];
  });

  // ---------- The gallery and one picture ----------

  async function like(picture, node) {
    node.disabled = true;
    const answer = await call(`/api/pictures/${picture.id}/like`, { visit: game.talk?.visit ?? null, key: who.key || undefined });
    if (answer?.status !== 200) { node.disabled = false; return; }
    liked.add(picture.id);
    for (const list of Object.values(lists)) for (const one of list) if (one.id === picture.id) one.likes = answer.data.likes;
    picture.likes = answer.data.likes;
    node.textContent = `♥ ${picture.likes}`;
    dress();
  }
  const heartButton = (button, picture) => {
    const node = button(`♥ ${picture.likes}`, () => like(picture, node), { className: "build-like" });
    node.disabled = liked.has(picture.id);
    return node;
  };
  function view(picture) {
    state.viewing = picture;
    state.fromGallery = gui.screen === "picture-gallery";
    gui.open("picture");
  }
  gui.addScreen("picture-gallery", ({ el, button }) => {
    const list = el("div", { className: "scroll pic-grid", tabIndex: 0 });
    const card = (one) => el("div", { className: "pic-card" },
      el("button", { type: "button", className: "pic-thumb", ariaLabel: said(one), onclick: () => view(one) },
        el("img", { src: `/api/pictures/${one.id}/image?size=small`, alt: "", loading: "lazy", decoding: "async" })),
      el("span", { className: "pic-prompt", textContent: said(one), title: said(one) }),
      el("div", { className: "pic-meta" }, el("span", { className: "build-by", textContent: one.nick ? named(one.nick) : pick(TEXT.guest) }), heartButton(button, one)));
    const fill = () => {
      // What is for adults stays hidden until this browser has said yes once (src/adult.js); the gallery is drawn again after it.
      if (state.tab === "adult" && !adult()) {
        list.replaceChildren(el("div", { className: "build-confirm" }, el("p", { textContent: pick(TEXT.hidden) }), button(pick(TEXT.reveal), () => gui.askAdult(null), { className: "half" })));
        return;
      }
      const all = lists[state.tab];
      list.replaceChildren(...(all.length ? all.map(card) : [el("div", { className: "row stat pic-empty" }, el("span", { textContent: pick(TEXT.empty) }))]),
        ...(more[state.tab] && all.length >= PAGE ? [button(pick(TEXT.more), () => page(state.tab, all.length).then(fill), { className: "build-more pic-more" })] : []));
    };
    const shown = () => state.tab !== "adult" || adult(); // the 18+ list is not even asked for before the question
    const tabs = [["new", TEXT.newest], ["top", TEXT.best], ["adult", TEXT.adults]].map(([id, words]) => button(pick(words), () => { state.tab = id; mark(); fill(); if (shown()) page(id).then((ok) => { if (ok && gui.screen === "picture-gallery") fill(); }); }, { className: "tab" }));
    const mark = () => tabs.forEach((one, i) => one.setAttribute("aria-pressed", String(["new", "top", "adult"][i] === state.tab)));
    mark(); fill();
    if (shown()) page(state.tab).then((ok) => { if (ok && gui.screen === "picture-gallery") fill(); });
    return [
      el("h2", { className: "menu-title", textContent: pick(TEXT.galleryTitle) }),
      el("div", { className: "menu-tabs" }, ...tabs),
      el("div", { className: "menu-list" }, list),
      el("div", { className: "menu-footer" }, button(pick(TEXT.draw), () => gui.open("pictures"), { className: "half" }), button(pick(TEXT.done), () => gui.back(), { className: "half" }))
    ];
  });

  // A living picture on the screen: the same drift as on the wall, with snow or light drawn over it on a canvas of its own.
  let living = null;
  function bringToLife(box, kind) {
    living?.();
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return; // still, as the visitor's system asks
    const canvas = el2("canvas", "pic-motes"), ctx = canvas.getContext("2d"), motes = [];
    box.append(canvas);
    let frame = 0, last = performance.now();
    const step = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const { clientWidth: w, clientHeight: h } = box;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      while (motes.length < (kind ? 34 : 70)) motes.push({ x: Math.random() * w, y: kind ? h + Math.random() * h : -Math.random() * h, r: (kind ? 1.5 : 1) + Math.random() * (kind ? 2.5 : 2.2), v: (kind ? 8 : 18) + Math.random() * (kind ? 10 : 26), p: Math.random() * 6 });
      ctx.clearRect(0, 0, w, h);
      for (const m of motes) {
        m.p += dt; m.y += (kind ? -1 : 1) * m.v * dt; m.x += Math.sin(m.p * 0.8) * 0.3;
        if ((kind && m.y < -10) || (!kind && m.y > h + 10)) { m.y = kind ? h + 10 : -10; m.x = Math.random() * w; }
        ctx.globalAlpha = kind ? 0.35 + 0.35 * Math.sin(m.p * 2) ** 2 : 0.85;
        ctx.fillStyle = kind ? "#ffd27a" : "#ffffff";
        ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    box.classList.add("living");
    living = () => { cancelAnimationFrame(frame); canvas.remove(); box.classList.remove("living"); living = null; };
  }
  const el2 = (tag, className) => Object.assign(document.createElement(tag), { className });
  gui.addScreen("picture", ({ el, button }) => {
    const one = state.viewing;
    if (!one) return [];
    const box = el("div", { className: "pic-large" }, el("img", { src: `/api/pictures/${one.id}/image`, alt: said(one), decoding: "async" }));
    const toggle = button(pick(state.living ? TEXT.still : TEXT.living), () => {
      state.living = !state.living;
      toggle.textContent = pick(state.living ? TEXT.still : TEXT.living);
      if (state.living) bringToLife(box, one.id % 2); else living?.();
    }, { className: "half" });
    if (state.living) queueMicrotask(() => bringToLife(box, one.id % 2));
    const date = new Date(one.created).toLocaleDateString(settings.lang === "ru" ? "ru" : "en", { day: "numeric", month: "long" });
    return [el("div", { className: "menu-ask pic-view" },
      box,
      el("h2", { className: "pic-said", textContent: settings.lang === "ru" ? `«${said(one)}»` : `“${said(one)}”` }),
      el("p", { className: "build-by", textContent: `${one.nick ? named(one.nick) : pick(TEXT.guest)} · ${date}` }),
      el("div", { className: "menu-buttons" }, heartButton(button, one), toggle),
      // Opened from a frame, the picture leads on to all the others; the gallery takes its place, so that coming back from there
      // does not find another picture under this one's name.
      state.fromGallery ? button(pick(TEXT.back), () => gui.back(), { className: "wide" })
        : el("div", { className: "menu-buttons" }, button(pick(TEXT.gallery), () => { gui.close(); gui.open("picture-gallery"); }, { className: "half" }), button(pick(TEXT.back), () => gui.back(), { className: "half" })))];
  }, () => living?.());

  game.pictures = { open, gallery: () => gui.open("picture-gallery"), view, draw, refresh, frames };
}
