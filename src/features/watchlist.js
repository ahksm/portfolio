// The watchlist: what the owner has watched, is watching and means to watch (data/watchlist.json, one title per line),
// as a screen of the game with filters, and a cinema between Montix and Anilay (work/map/89-cinema.mjs) whose screen shows
// what is on now. Visitors may suggest a title: it goes to the owner (worker/watch.js) and shows up here only once he
// has approved it.
//   game.open("watchlist") or game.watchlist.open(); /watchlist in the chat
import * as THREE from "three";
import { pick, t } from "../lang.js";
import { CINEMA } from "../places.js";
import { onChange, settings } from "../settings.js";
import { call, who } from "../who.js";

const TEXT = {
  name: { en: "Watchlist", ru: "Вотчлист" },
  kinds: { en: "anime, series, films", ru: "аниме, сериалы, фильмы" },
  open: { en: "Open the watchlist", ru: "Открыть вотчлист" },
  help: { en: "opens the list of what I watch", ru: "открывает список того, что я смотрю" },
  all: { en: "All", ru: "Все" }, allTypes: { en: "All types", ru: "Все типы" },
  watching: { en: "Watching", ru: "Смотрю" }, planned: { en: "Planned", ru: "В планах" }, watched: { en: "Watched", ru: "Посмотрел" },
  anime: { en: "Anime", ru: "Аниме" }, series: { en: "Series", ru: "Сериалы" }, film: { en: "Films", ru: "Фильмы" },
  one: { anime: { en: "Anime", ru: "Аниме" }, series: { en: "Series", ru: "Сериал" }, film: { en: "Film", ru: "Фильм" } },
  season: { en: "season %s", ru: "%s сезон" }, episode: { en: "ep. %s", ru: "%s серия" }, // short: a card is narrow
  count: { en: "Showing %s of %n", ru: "Показано: %s из %n" },
  none: { en: "Nothing here yet", ru: "Здесь пока ничего" },
  offline: { en: "The list did not load. Try again later.", ru: "Список не загрузился. Попробуйте позже." },
  theirs: { en: "Suggested by visitors", ru: "Советуют посетители" },
  noTheirs: { en: "Nothing here yet.", ru: "Пока здесь пусто." },
  adult: { en: "Player 18+ #%s", ru: "Игрок 18+ #%s" }, hidden: { en: "Player #%s", ru: "Игрок #%s" }, // names the AI has marked
  suggest: { en: "Suggest a title", ru: "Предложить тайтл" },
  title: { en: "Title", ru: "Название" }, comment: { en: "Comment, if you like", ru: "Комментарий, если хотите" },
  why: { en: "Suggestions come to me first. One shows up on the site only after I approve it.", ru: "Предложения сначала приходят мне. На сайте предложение появится, только если я его одобрю." },
  send: { en: "Send", ru: "Отправить" }, wait: { en: "One moment...", ru: "Секунду..." }, more: { en: "Suggest another", ru: "Предложить ещё" },
  thanks: { en: "Thanks!", ru: "Спасибо!" },
  sent: { en: "I've got your suggestion. If I approve it, it will appear under \"Suggested by visitors\".", ru: "Я получил ваше предложение. Если я его одобрю, оно появится в списке «Советуют посетители»." },
  // On the screen of the cinema.
  now: { en: "Watching now", ru: "Смотрю сейчас" }, andMore: { en: "and %s more", ru: "и ещё %s" },
  totals: { en: "Watched %s · planned %n", ru: "Посмотрел %s · в планах %n" },
  click: { en: "Click to open the whole list", ru: "Нажмите, чтобы открыть весь список" }, tap: { en: "Tap to open the whole list", ru: "Коснитесь, чтобы открыть весь список" },
  tickets: { en: "Tickets", ru: "Касса" } // over the ticket window
};
const WRONG = {
  title: { en: "A title is needed: up to 120 characters, no links", ru: "Нужно название: до 120 знаков, без ссылок" },
  comment: { en: "The comment: up to 500 characters, no links", ru: "Комментарий: до 500 знаков, без ссылок" },
  limit: { en: "That's enough suggestions for today. Try tomorrow.", ru: "На сегодня предложений достаточно. Попробуйте завтра." },
  slow: { en: "Too many tries, wait a minute", ru: "Слишком часто, подождите минуту" },
  offline: { en: "The server is not answering", ru: "Сервер не отвечает" }
};
const STATUSES = ["watching", "planned", "watched"], TYPES = ["anime", "series", "film"];
const POSTER = { width: 12.6 / 16, height: 21.6 / 16 }; // the opening of a frame of work/map/89-cinema.mjs, in blocks
const MARK = { watching: "▶️", planned: "⏰", watched: "✅" };
const CYRILLIC = /[\u0400-\u04ff]/;

// The titles, fetched once when first needed; a failure is tried again next time.
let loading = null;
const titles = () => (loading ??= fetch("./data/watchlist.json").then((answer) => (answer.ok ? answer.json() : Promise.reject(new Error(`watchlist: ${answer.status}`))))
  .catch((error) => { loading = null; throw error; }));
const nameOf = (item) => (settings.lang === "ru" ? item.ru : item.en);
const fill = (text, a, b) => pick(text).replace("%s", a).replace("%n", b);
// A name the AI has marked comes masked (worker/watch.js), unless this browser is 18+; the visitor's own is theirs.
const nick = (row) => (!row.mask ? row.nick : who.tag && row.mask.tag === who.tag ? who.name : fill(row.mask.adult ? TEXT.adult : TEXT.hidden, row.mask.tag));
// "Watching · season 8, episode 9"
const stateOf = (item) => [pick(TEXT[item.status]), [item.season && fill(TEXT.season, item.season), item.episode && fill(TEXT.episode, item.episode)].filter(Boolean).join(", ")].filter(Boolean).join(" · ");

export function watchlist(game) {
  const { gui, interact, audio, isTouch } = game;
  let items = null;
  const ready = () => titles().then((list) => { items = list; return list; });

  // ---------- The screen with the list ----------

  let status = "all", type = "all", scrolled = 0, theirs = null;
  gui.addScreen("watchlist", ({ el, button }) => {
    const scroll = el("div", { className: "scroll watch-scroll", tabIndex: 0 });
    const count = el("p", { className: "watch-count gray", role: "status" }), grid = el("div", { className: "watch-grid" }), visitors = el("div", { className: "watch-theirs" });
    scroll.append(count, grid, visitors);
    scroll.onscroll = () => { scrolled = scroll.scrollTop; };
    const tab = (label, pressed, choose, sign) => {
      const node = button(label, () => { choose(); mark(); show(); scroll.scrollTop = 0; }, { className: "tab", ariaLabel: label });
      if (sign) node.replaceChildren(el("span", { textContent: sign }), el("span", { className: "watch-word", textContent: ` ${label}` })); // phones held upright show only the sign
      node.pressed = pressed;
      return node;
    };
    const statusTabs = ["all", ...STATUSES].map((id) => tab(pick(id === "all" ? TEXT.all : TEXT[id]), () => status === id, () => { status = id; }, MARK[id]));
    const typeTabs = ["all", ...TYPES].map((id) => tab(pick(id === "all" ? TEXT.allTypes : TEXT[id]), () => type === id, () => { type = id; }));
    const mark = () => { for (const node of [...statusTabs, ...typeTabs]) node.setAttribute("aria-pressed", String(node.pressed())); };

    function card(item) {
      const name = nameOf(item), other = settings.lang === "ru" && item.en !== item.ru ? item.en : "";
      const picture = el("img", { className: "watch-poster", alt: "", loading: "lazy", decoding: "async", referrerPolicy: "no-referrer", draggable: false });
      const frame = el("span", { className: "watch-frame" }, picture, el("span", { className: "watch-mark", textContent: MARK[item.status] }));
      picture.onerror = () => { frame.classList.add("bare"); picture.remove(); }; // the slot of the game stays, with the mark
      picture.src = item.poster;
      const link = el("a", { className: `watch-card ${item.status}`, href: item.link, target: "_blank", rel: "noopener noreferrer", draggable: false },
        frame,
        el("span", { className: "watch-text" },
          el("span", { className: "watch-name", textContent: name }),
          ...(other ? [el("span", { className: "watch-other gray", textContent: other })] : []),
          el("span", { className: "watch-state", textContent: stateOf(item), title: stateOf(item) }), // a narrow card cuts it
          el("span", { className: "watch-meta gray", textContent: `${pick(TEXT.one[item.type])} · ${item.year}` })));
      link.onclick = () => { audio.ui("click"); gui.linkOpened(item.link); };
      return link;
    }
    function show() {
      if (!items) return;
      const shown = items.filter((item) => (status === "all" || item.status === status) && (type === "all" || item.type === type));
      count.textContent = fill(TEXT.count, shown.length, items.length);
      grid.replaceChildren(...(shown.length ? shown.map(card) : [el("p", { className: "watch-empty gray", textContent: pick(TEXT.none) })]));
    }
    function showTheirs() {
      if (!theirs) { visitors.replaceChildren(); return; }
      // The English site shows no Cyrillic, visitors' words included.
      const rows = settings.lang === "ru" ? theirs : theirs.filter((row) => !CYRILLIC.test(row.title));
      visitors.replaceChildren(el("h3", { className: "watch-heading", textContent: pick(TEXT.theirs) }),
        ...(rows.length ? rows.map((row) => el("p", { className: "watch-their" },
          el("span", { className: "watch-name", textContent: row.title }),
          ...(row.comment && (settings.lang === "ru" || !CYRILLIC.test(row.comment)) ? [el("span", { className: "gray", textContent: row.comment })] : []),
          ...(row.nick ? [el("span", { className: "watch-nick gray", textContent: `— ${nick(row)}` })] : []))) : [el("p", { className: "gray", textContent: pick(TEXT.noTheirs) })]));
    }
    mark();
    if (items) show();
    else {
      count.textContent = pick(TEXT.wait);
      ready().then(() => { if (gui.screen === "watchlist") { show(); scroll.scrollTop = scrolled; } }, () => { count.textContent = pick(TEXT.offline); });
    }
    showTheirs();
    call(settings.adult ? "/api/watch/suggested?adult=1" : "/api/watch/suggested").then((answer) => {
      if (answer?.status !== 200 || !Array.isArray(answer.data)) return;
      theirs = answer.data;
      if (gui.screen === "watchlist") showTheirs();
    });
    requestAnimationFrame(() => { scroll.scrollTop = scrolled; });
    return [
      el("h2", { className: "menu-title", textContent: pick(TEXT.name) }),
      el("div", { className: "watch-filters" }, el("div", { className: "menu-tabs watch-tabs" }, ...statusTabs), el("div", { className: "menu-tabs watch-tabs" }, ...typeTabs)),
      el("div", { className: "menu-list watch-list" }, scroll),
      el("div", { className: "menu-footer" }, button(pick(TEXT.suggest), () => gui.open("watch-suggest")), button(t("gui.done"), () => gui.back(), { className: "half" }))
    ];
  });

  // ---------- A title from a visitor ----------

  const draft = { title: "", comment: "" };
  let thanked = false;
  gui.addScreen("watch-suggest", ({ el, button }) => {
    if (thanked) {
      return [el("div", { className: "menu-ask watch-ask" },
        el("h2", { textContent: pick(TEXT.thanks) }), el("p", { className: "why", textContent: pick(TEXT.sent) }),
        el("div", { className: "menu-buttons" }, button(pick(TEXT.more), () => { thanked = false; gui.back(); gui.open("watch-suggest"); }, { className: "half" }), button(t("gui.done"), () => { thanked = false; gui.back(); }, { className: "half" })))];
    }
    const field = (tag, props) => { const node = el(tag, { className: `text-field ${tag === "textarea" ? "watch-note" : ""}`, spellcheck: true, ...props }); node.setAttribute("autocomplete", "off"); return node; };
    const title = field("input", { type: "text", maxLength: 120, value: draft.title, placeholder: pick(TEXT.title), ariaLabel: pick(TEXT.title), enterKeyHint: "next" });
    const comment = field("textarea", { maxLength: 500, rows: 3, value: draft.comment, placeholder: pick(TEXT.comment), ariaLabel: pick(TEXT.comment) });
    const problem = el("p", { className: "problem", role: "status" });
    const say = (reason) => { problem.textContent = reason ? pick(WRONG[reason] ?? WRONG.offline) : ""; };
    title.oninput = () => { draft.title = title.value; say(null); };
    comment.oninput = () => { draft.comment = comment.value; say(null); };
    title.onkeydown = (event) => { if (event.key === "Enter") { event.preventDefault(); comment.focus(); } };
    const send = button(pick(TEXT.send), () => submit(), { className: "half" });
    async function submit() {
      if (send.disabled) return;
      const text = title.value.trim();
      if (!text || text.length > 120) { say("title"); title.focus(); return; }
      send.disabled = true; send.textContent = pick(TEXT.wait);
      const answer = await call("/api/watch/suggest", { title: text, comment: comment.value.trim(), lang: settings.lang, key: who.key || undefined });
      if (gui.screen !== "watch-suggest") return;
      send.disabled = false; send.textContent = pick(TEXT.send);
      if (answer?.status === 200) {
        draft.title = draft.comment = "";
        thanked = true;
        audio.ui("click");
        gui.back(); gui.open("watch-suggest"); // the same screen, now with the thanks
        return;
      }
      say(answer?.data?.error ?? "offline");
    }
    const form = el("form", { className: "menu-ask name-ask watch-ask" },
      el("h2", { textContent: pick(TEXT.suggest) }), title, comment, problem, el("p", { className: "why", textContent: pick(TEXT.why) }),
      el("div", { className: "menu-buttons" }, send, button(t("gui.back"), () => gui.back(), { className: "half" })));
    form.onsubmit = (event) => { event.preventDefault(); submit(); };
    queueMicrotask(() => title.focus());
    return [form];
  });

  const open = () => { if (gui.screen !== "watchlist") gui.open("watchlist"); };
  game.watchlist = { open, titles: ready };
  // The other sections are read on panels; this one is a screen of its own.
  const before = game.open;
  game.open = (section, project) => (section === "watchlist" ? open() : before(section, project));
  game.commands?.add({ name: "watchlist", aliases: ["anime", "films"], help: TEXT.help, args: [], run: open });

  // ---------- The cinema ----------

  const { screen, sign, posters, lens } = CINEMA, room = new THREE.Vector3(...screen.at);
  // The board over the door, and the plaque over the ticket window beside it.
  game.signs?.write({ ...sign, pad: 0.06, lines: () => [{ text: pick(TEXT.name), size: 1.5, color: "#ffe27a", grow: true }, { text: pick(TEXT.kinds), color: "#ffffff" }] });
  game.signs?.write({ ...CINEMA.tickets, pad: 0.04, lines: () => [{ text: pick(TEXT.tickets), color: "#ffe27a" }] });
  const sized = (yaw, width, height) => (yaw % 180 ? [0.3, height, width] : [width, height, 0.3]);
  for (const { at, width, height, yaw } of [screen, sign, ...posters.map((p) => ({ ...p, width: POSTER.width, height: POSTER.height }))]) {
    interact.addTarget({ at, size: sized(yaw, width, height), reach: 14, label: () => pick(TEXT.open), use: open });
  }

  // The screen: what is on now, in the game's letters, as a projector would throw it. Drawn once the visitor comes near.
  const UNIT = 32, SCALE = 4; // letter pixels to a block, canvas pixels to a letter pixel
  const W = screen.width * UNIT, H = screen.height * UNIT;
  const canvas = Object.assign(document.createElement("canvas"), { width: W * SCALE, height: H * SCALE }), texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(screen.width, screen.height), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
  const turn = THREE.MathUtils.degToRad(screen.yaw);
  mesh.position.copy(room);
  mesh.rotation.y = -turn;
  mesh.visible = false;
  game.hang(mesh, screen.at[1]);

  // The beam of the projector, from its lens through the port of the booth to the screen: faint warm light that adds itself to
  // what is behind it, as light in dusty air does. Only the far side of the box of the beam is drawn; each of its pixels follows
  // the eye's way through the beam (cut by its six planes) and adds up the light on it, which is most on the axis of the beam and
  // none at its sides and fades from the lens to the screen. So the beam has no edges or sheets of its own: it is soft at its
  // rims and fullest where one looks along it. It trembles a little, as the lamp of a projector does.
  const beam = (() => {
    const r = 0.05, far = new THREE.Vector3(screen.at[0] + 0.03, screen.at[1], screen.at[2]), spread = new THREE.Vector2(screen.height / 2, screen.width / 2);
    const near = [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([v, h]) => new THREE.Vector3(lens[0], lens[1] + v * r, lens[2] + h * r));
    const ends = [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([v, h]) => new THREE.Vector3(far.x, far.y + v * spread.x, far.z + h * spread.y));
    const middle = [...near, ...ends].reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(8);
    const position = [], planes = [];
    // A face of four corners: wound to look out of the beam (only the far side is drawn), and its plane kept for the shader.
    const face = (a, b, c, d) => {
      const normal = new THREE.Vector3().subVectors(c, a).cross(new THREE.Vector3().subVectors(b, a)).normalize();
      if (normal.dot(new THREE.Vector3().subVectors(a, middle)) < 0) { normal.negate(); [b, d] = [d, b]; }
      for (const p of [a, c, b, a, d, c]) position.push(p.x, p.y, p.z);
      planes.push(new THREE.Vector4(normal.x, normal.y, normal.z, -normal.dot(a)));
    };
    for (let i = 0; i < 4; i += 1) { const j = (i + 1) % 4; face(near[i], ends[i], ends[j], near[j]); }
    face(...near); face(...ends);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    const cone = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      uniforms: { strength: { value: 1 }, planes: { value: planes }, lens: { value: new THREE.Vector3(...lens) }, far: { value: far }, spread: { value: spread }, r: { value: r } },
      transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        varying vec3 vAt, vEye;
        void main() {
          vAt = position; vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform float strength, r; uniform vec4 planes[6]; uniform vec3 lens, far; uniform vec2 spread;
        varying vec3 vAt, vEye;
        // The light at a point: most on the axis, none at the sides, thinner as the beam spreads and the farther from the lens.
        float light(vec3 p) {
          float t = clamp((p.x - lens.x) / (far.x - lens.x), 0.0, 1.0);
          vec2 size = mix(vec2(r), spread, t), off = (p.yz - mix(lens.yz, far.yz, t)) / size, soft = max(1.0 - off * off, 0.0);
          soft *= soft; // no step at the rims
          return soft.x * soft.y * mix(1.0, 0.25, sqrt(t)) / (size.x + size.y);
        }
        void main() {
          vec3 d = normalize(vAt - vEye);
          float enter = 0.0, leave = 1e5;
          for (int i = 0; i < 6; i++) {
            float toward = dot(planes[i].xyz, d), outside = dot(planes[i].xyz, vEye) + planes[i].w; // > 0: the eye is outside this plane
            if (abs(toward) < 1e-5) { if (outside > 0.0) discard; continue; }
            float s = -outside / toward;
            if (toward < 0.0) enter = max(enter, s); else leave = min(leave, s);
          }
          float through = leave - enter;
          if (through <= 0.0) discard;
          float sum = 0.0;
          for (int i = 0; i < 12; i++) sum += light(vEye + d * (enter + through * (float(i) + 0.5) / 12.0));
          float glow = 0.3 * strength * min(sum * through / 12.0, 2.5);
          gl_FragColor = vec4(vec3(1.0, 0.9, 0.72) * glow, 1.0);
          #include <colorspace_fragment>
        }`
    }));
    cone.visible = false;
    cone.renderOrder = 3;
    return game.hang(cone, lens[1]);
  })();
  game.onFrame?.(() => { if (beam.visible) beam.material.uniforms.strength.value = 0.9 + Math.sin(performance.now() / 47) * 0.04 + Math.sin(performance.now() / 113) * 0.06; });

  // Posters in their frames: on the front and on the wall to the lane what is being watched, in the lobby what is planned.
  // A poster's picture is used where its site lets a page paint it (CORS); else one is drawn in the game's letters. Under it a
  // band says which list it is from.
  const PX = 24; // canvas pixels to a pixel of the frame's model
  // The hosts that send CORS headers (checked in December 2026); shikimori does not, and asking it only fills the console.
  const PAINTABLE = /^https:\/\/(image\.tmdb\.org|m\.media-amazon\.com)\//;
  const frames = posters.map(({ at, yaw, now }) => {
    const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(POSTER.width * 16 * PX), height: Math.round(POSTER.height * 16 * PX) });
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(POSTER.width, POSTER.height), new THREE.MeshBasicMaterial({ map: texture, color: 0xe8e8e8, toneMapped: false }));
    plane.position.set(...at);
    plane.rotation.y = -THREE.MathUtils.degToRad(yaw);
    plane.visible = false;
    game.hang(plane, at[1]);
    return { canvas, texture, plane, now, item: null, picture: null };
  });
  const COLORS = { anime: ["#2a2350", "#6b3f8f"], series: ["#13343a", "#2f6f6a"], film: ["#3a1416", "#8a3b2a"] };
  function paint(frame) {
    const { canvas, item, picture, now } = frame, ctx = canvas.getContext("2d"), w = canvas.width, h = canvas.height, band = Math.round(h * 0.13), art = h - band, u = w / 64;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (picture) {
      const k = Math.max(w / picture.width, art / picture.height), pw = picture.width * k, ph = picture.height * k;
      ctx.drawImage(picture, (w - pw) / 2, (art - ph) / 2, pw, ph);
    } else {
      const [top, bottom] = COLORS[item.type] ?? COLORS.film, sky = ctx.createLinearGradient(0, 0, 0, art);
      sky.addColorStop(0, top); sky.addColorStop(1, bottom);
      ctx.fillStyle = sky; ctx.fillRect(0, 0, w, art);
      ctx.fillStyle = "rgba(255, 226, 122, 0.85)"; ctx.beginPath(); ctx.arc(w * 0.68, art * 0.3, w * 0.17, 0, Math.PI * 2); ctx.fill(); // a moon over hills
      ctx.fillStyle = "rgba(0, 0, 0, 0.35)"; ctx.beginPath(); ctx.moveTo(0, art * 0.62); ctx.lineTo(w * 0.3, art * 0.48); ctx.lineTo(w * 0.62, art * 0.6); ctx.lineTo(w, art * 0.5); ctx.lineTo(w, art); ctx.lineTo(0, art); ctx.fill();
      // The kind and the year at the top; the title below, as large as it fits in up to four lines.
      ctx.textBaseline = "alphabetic"; ctx.textAlign = "center";
      const words = nameOf(item).split(/\s+/), wrap = (size) => {
        ctx.font = `${8 * size * u}px Minecraft`;
        const lines = [];
        for (const word of words) { const last = lines.at(-1); if (last && ctx.measureText(`${last} ${word}`).width <= w * 0.86) lines[lines.length - 1] = `${last} ${word}`; else lines.push(word); }
        return lines;
      };
      let size = 1.6, lines = wrap(size);
      while (size > 0.7 && (lines.length > 4 || lines.some((line) => ctx.measureText(line).width > w * 0.86))) { size -= 0.1; lines = wrap(size); }
      const step = 10 * size * u, y0 = art * 0.66 + (art * 0.3 - step * lines.length) / 2 + step * 0.8;
      lines.forEach((line, i) => { ctx.fillStyle = "#000000b0"; ctx.fillText(line, w / 2 + size * u, y0 + i * step + size * u); ctx.fillStyle = "#ffffff"; ctx.fillText(line, w / 2, y0 + i * step); });
      ctx.font = `${8 * 0.8 * u}px Minecraft`; ctx.fillStyle = "#ffe27a";
      ctx.fillText([pick(TEXT.one[item.type] ?? TEXT.one.film), item.year].filter(Boolean).join(" · "), w / 2, art * 0.16);
      ctx.textAlign = "start";
    }
    ctx.fillStyle = "#141418"; ctx.fillRect(0, art, w, band);
    ctx.font = `${8 * 1.1 * u}px Minecraft`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = now ? "#ffd24a" : "#9ad0ff";
    ctx.fillText(pick(now ? TEXT.watching : TEXT.planned), w / 2, art + band / 2 + u * 0.5);
    ctx.textAlign = "start"; ctx.textBaseline = "alphabetic";
    frame.texture.needsUpdate = true;
    frame.plane.visible = true;
  }
  function hangPosters() {
    const lists = { true: items.filter((item) => item.status === "watching"), false: items.filter((item) => item.status === "planned") }, taken = { true: 0, false: 0 };
    for (const frame of frames) {
      const item = lists[frame.now][taken[frame.now]++];
      if (!item) { frame.plane.visible = false; continue; }
      if (frame.item !== item) {
        frame.item = item; frame.picture = null;
        const picture = new Image();
        picture.crossOrigin = "anonymous"; picture.referrerPolicy = "no-referrer"; picture.decoding = "async";
        picture.onload = () => { if (frame.item === item) { frame.picture = picture; paint(frame); } };
        if (PAINTABLE.test(item.poster ?? "")) picture.src = item.poster;
      }
      paint(frame);
    }
  }

  function draw() {
    if (!items) return;
    const ctx = canvas.getContext("2d"), shade = (hex) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.25).toString(16).padStart(2, "0")).join("")}`;
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.fillStyle = "#121318"; ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, W * 0.55);
    glow.addColorStop(0, "rgba(255, 236, 200, 0.13)"); glow.addColorStop(1, "rgba(255, 236, 200, 0)");
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = "alphabetic";
    // The curtain covers a block at each side: everything stays between them.
    const left = UNIT + 4, room = W - 2 * left;
    const wide = (parts, size) => { ctx.font = `${8 * size}px Minecraft`; return parts.reduce((sum, [text]) => sum + ctx.measureText(text).width, 0); };
    const fits = (parts, size = 1) => Math.min(size, size * room / wide(parts, size)); // the size at which a line fits between the curtains
    const write = (parts, y, size = 1, align = "center") => {
      size = fits(parts, size);
      const whole = wide(parts, size);
      let x = align === "center" ? (W - whole) / 2 : left;
      for (const [text, color] of parts) {
        ctx.fillStyle = shade(color); ctx.fillText(text, x + size, y + size);
        ctx.fillStyle = color; ctx.fillText(text, x, y);
        x += ctx.measureText(text).width;
      }
    };
    write([[pick(TEXT.name).toUpperCase(), "#ffd24a"]], 26, 2);
    write([[pick(TEXT.now), "#a0a0a0"]], 44);
    const now = items.filter((item) => item.status === "watching"), rows = now.length > 6 ? 5 : now.length;
    const lines = now.slice(0, rows).map((item) => {
      const more = [item.season && fill(TEXT.season, item.season), item.episode && fill(TEXT.episode, item.episode)].filter(Boolean).join(", ");
      return [[nameOf(item), "#ffffff"], ...(more ? [[` · ${more}`, "#ffff55"]] : [])];
    });
    const size = Math.max(0.75, Math.min(1, ...lines.map((parts) => fits(parts)))); // one size for all of them, unless one is far too long
    lines.forEach((parts, i) => write(parts, 60 + i * 12, size, "left"));
    if (now.length > rows) write([[fill(TEXT.andMore, now.length - rows), "#a0a0a0"]], 60 + rows * 12, 1, "left");
    const many = (id) => items.filter((item) => item.status === id).length;
    write([[fill(TEXT.totals, many("watched"), many("planned")), "#a0a0a0"]], H - 22, 0.875);
    write([[pick(isTouch ? TEXT.tap : TEXT.click), "#ffff55"]], H - 10, 0.875);
    texture.needsUpdate = true;
    mesh.visible = beam.visible = true;
    hangPosters();
  }
  let asked = false, again = 0; // after a failure: when to try again
  game.onTick(() => {
    if (asked || performance.now() < again || game.camera.position.distanceToSquared(room) > 48 ** 2) return;
    asked = true;
    Promise.all([ready(), document.fonts.load("8px Minecraft")]).then(draw, () => { asked = false; again = performance.now() + 30000; });
  });
  onChange("lang", draw);
}
