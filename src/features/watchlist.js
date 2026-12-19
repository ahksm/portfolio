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
  click: { en: "Click to open the whole list", ru: "Нажмите, чтобы открыть весь список" }, tap: { en: "Tap to open the whole list", ru: "Коснитесь, чтобы открыть весь список" }
};
const WRONG = {
  title: { en: "A title is needed: up to 120 characters, no links", ru: "Нужно название: до 120 знаков, без ссылок" },
  comment: { en: "The comment: up to 500 characters, no links", ru: "Комментарий: до 500 знаков, без ссылок" },
  limit: { en: "That's enough suggestions for today. Try tomorrow.", ru: "На сегодня предложений достаточно. Попробуйте завтра." },
  slow: { en: "Too many tries, wait a minute", ru: "Слишком часто, подождите минуту" },
  offline: { en: "The server is not answering", ru: "Сервер не отвечает" }
};
const STATUSES = ["watching", "planned", "watched"], TYPES = ["anime", "series", "film"];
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

  const { screen, sign } = CINEMA, room = new THREE.Vector3(...screen.at);
  // The board over the door.
  game.signs?.write({ ...sign, pad: 0.06, lines: () => [{ text: pick(TEXT.name), size: 1.5, color: "#ffe27a", grow: true }, { text: pick(TEXT.kinds), color: "#ffffff" }] });
  const sized = (yaw, width, height) => (yaw % 180 ? [0.3, height, width] : [width, height, 0.3]);
  for (const { at, width, height, yaw } of [screen, sign]) interact.addTarget({ at, size: sized(yaw, width, height), reach: 14, label: () => pick(TEXT.open), use: open });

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
    mesh.visible = true;
  }
  let asked = false, again = 0; // after a failure: when to try again
  game.onTick(() => {
    if (asked || performance.now() < again || game.camera.position.distanceToSquared(room) > 48 ** 2) return;
    asked = true;
    Promise.all([ready(), document.fonts.load("8px Minecraft")]).then(draw, () => { asked = false; again = performance.now() + 30000; });
  });
  onChange("lang", draw);
}
