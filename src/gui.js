// The game interface in HTML: title screen, menus, HUD, toasts and chat. It knows
// nothing about the 3D world; main.js passes in what the buttons should do.
import { adult, setAdult } from "./adult.js";
import { createChat, span } from "./chat.js";
import { settings, setSetting, onChange } from "./settings.js";
import { audible } from "./speech.js";
import { tooltip } from "./tooltip.js";
import { onTap } from "./touch.js";
import { t, pick, SPLASHES } from "./lang.js";
import { PRESENTS } from "./places.js";
import { simplePage, chose, lastChoice } from "./simple-view.js";
import { ADVANCEMENTS, HINTS, progress, earn, mark } from "./progress.js";

// look: other pictures of items, by path (src/features/nostalgia.js).
export const look = { of: null };
const texture = (name) => {
  const path = name.includes("/") ? name : `item/${name}`;
  return look.of?.(path) ?? `url(./assets/minecraft/textures/${path}.png)`;
};
const $ = (selector) => document.querySelector(selector);

function el(tag, props = {}, ...children) {
  const { dataset, ...rest } = props;
  const node = Object.assign(document.createElement(tag), rest);
  Object.assign(node.dataset, dataset);
  node.append(...children);
  return node;
}

// A label that is wider than its button slides to and fro, as in the game.
function scrollLabels(root) {
  for (const button of root.querySelectorAll(".button:not(.icon-button)")) {
    button.querySelector(".sliding")?.replaceWith(button.textContent);
    const over = (textWidth(button.textContent) - 1) * guiPixel() - button.clientWidth;
    if (button.children.length || over < 1) continue;
    const text = el("span", { className: "sliding", textContent: button.textContent });
    text.style.setProperty("--over", `${-over}px`);
    text.style.animationDuration = `${Math.max(3, over / guiPixel() / 2)}s`;
    button.replaceChildren(text);
  }
}

const px = (n) => `calc(var(--px) * ${n})`;
const guiPixel = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--px"));

// Text width in GUI pixels.
const ruler = document.createElement("canvas").getContext("2d");
function textWidth(text) {
  ruler.font = "8px Minecraft";
  return Math.round(ruler.measureText(text).width);
}

function wrap(text, width) {
  const lines = [""];
  for (const word of text.split(" ")) {
    const longer = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
    if (lines.at(-1) && textWidth(longer) > width) lines.push(word);
    else lines[lines.length - 1] = longer;
  }
  return lines;
}

// "2026-12-18" -> "18 December 2026", in the language of the page.
function madeOn(day) {
  const [y, m, d] = String(day).split("-").map(Number), date = new Date(y, m - 1, d);
  // Russian adds " г." after the year; the tooltip is narrow, so it goes.
  return Number.isNaN(date.getTime()) ? String(day) : date.toLocaleDateString(settings.lang === "ru" ? "ru-RU" : "en-GB", { day: "numeric", month: "long", year: "numeric" }).replace(/\s*г\.$/, "");
}

function itemIcon(name) {
  const icon = el("span", { className: "item" });
  icon.style.backgroundImage = texture(name);
  return icon;
}

// Runs fn when a setting changes, but not for the value it has at start.
function onSwitch(key, fn) {
  let started = false;
  onChange(key, (value) => { if (started) fn(value); });
  started = true;
}

/**
 * sections: ids of the portfolio sections. play(): enter the world or go back to it.
 * showProject(index): show a project in the world. screenChanged(name): null while playing.
 * sound(name): "click", "toast", "toast_out" or "challenge".
 */
export function createGui({ portfolio, sections, play, showProject, screenChanged, fullScreen, sound, onLink }) {
  const { projects } = portfolio;
  const click = () => sound("click");
  const title = $("#start-screen");
  const menu = $("#menu");
  let screen = "title"; // "title", a key of SCREENS, or null while playing
  const trail = []; // the screens behind this one
  let atTitle = true;
  let nick = () => []; // the button with the visitor's name for the options
  let extras = () => []; // more buttons for the pause menu: [[label, run], ...]
  let trip = null; // takes the visitor to the contact room on the tower
  let leaving = null; // what a screen of somebody else's wants to know when it goes
  const box = createChat({
    root: $("#chat"), textWidth, touch: document.body.classList.contains("touch"), click,
    labels: () => ({ title: t("chat.title"), close: t("gui.back"), send: t("chat.send"), edit: t("chat.edit") })
  });

  // ---------- Screens ----------

  function show(name) {
    leaving?.(); leaving = null;
    screen = name;
    tooltip.hide();
    if (name) box.close(false);
    // Whoever walks through a menu with the Tab key stays in it.
    $("#hud").inert = $("#chat").inert = name !== null;
    $("#card").classList.remove("visible");
    title.hidden = name !== "title";
    menu.hidden = !SCREENS[name];
    menu.dataset.screen = name;
    menu.replaceChildren(...(SCREENS[name]?.() ?? []));
    document.body.classList.toggle("in-menu", !menu.hidden);
    scrollLabels(menu);
    // A pause menu taller than the window (a row more for a game or for the simple mode) closes up as in low windows.
    menu.classList.remove("tight");
    const grid = menu.querySelector(".pause-menu");
    if (grid && (grid.scrollHeight > grid.clientHeight + 1 || grid.getBoundingClientRect().bottom > window.innerHeight)) menu.classList.add("tight");
    $("#toasts").hidden = name !== null; // they would cover the buttons
    if (!name) nextToast();
    if (!menu.hidden) {
      menu.tabIndex = -1;
      menu.focus();
      menu.setAttribute("aria-label", menu.querySelector("h2")?.textContent ?? "");
    }
    screenChanged(name);
  }

  function open(name) {
    if (screen) trail.push(screen);
    show(name);
  }

  function back() {
    if (trail.length) show(trail.pop());
    else play();
  }

  function close() {
    trail.length = 0;
    atTitle = false;
    $("#hud").hidden = false;
    show(null);
  }

  function toTitle() {
    trail.length = 0;
    atTitle = true;
    $("#hud").hidden = true;
    box.clear();
    pickSplash();
    show("title");
    scrollLabels(title);
  }

  function button(label, onclick, { className = "", ...props } = {}) {
    return el("button", { type: "button", className: `button ${className}`, textContent: label, ...props, onclick: (event) => { click(); onclick(event); } });
  }
  const opens = (name, label, className) => button(label, () => open(name), { className });
  // Links as the game opens them: first it shows the address and asks.
  let asked = "";
  function askLink(href) { asked = href; open("link"); }
  const resume = (className) => button(t("menu.resume"), () => openLink(portfolio.resume), { className });
  // The simple view: the portfolio as a plain page in the game's language (src/simple-view.js), in this tab.
  const leave = () => { click(); chose("simple"); linkOpened(simplePage()); };
  const simple = (className) => el("a", { className: `button ${className}`, href: simplePage(), textContent: t("title.simple"), onclick: leave });
  const heading = (text) => el("h2", { className: "menu-title", textContent: text });
  const listBox = (props, ...rows) => el("div", { className: "menu-list" }, el("div", { className: "scroll", ...props }, ...rows));
  const footer = (...children) => el("div", { className: "menu-footer" }, ...children);
  const done = () => button(t("gui.done"), back, { className: "wide" });

  // The music on and off in one tap; how loud it is stays in the options.
  let volume = settings.music || 0.5;
  function musicButton() {
    const label = () => `${t("options.music")}: ${t(settings.music > 0 ? "options.on" : "options.off")}`;
    const node = button(label(), () => {
      if (settings.music > 0) volume = settings.music;
      setSetting("music", settings.music > 0 ? 0 : volume);
      node.textContent = label();
    }, { className: "half" });
    return node;
  }

  // A button that steps a setting through its values.
  function cycle(key, values, label, className = "") {
    const node = button(label(settings[key]), () => {
      setSetting(key, values[(values.indexOf(settings[key]) + 1) % values.length]);
      node.textContent = label(settings[key]);
    }, { className });
    return node;
  }
  const allayButton = (className) => cycle("allay", ["on", "off"], (v) => `${t("options.allay")}: ${t(`options.${v}`)}`, className);
  // What visitors made for adults (src/adult.js): switched on only through the question, switched off at once.
  let adultThen = null;
  function askAdult(then) { adultThen = then; open("adult"); }
  function adultButton() {
    const label = () => `${t("options.adult")}: ${t(adult() ? "options.on" : "options.off")}`;
    const node = button(label(), () => { if (adult()) { setAdult(false); node.textContent = label(); } else askAdult(null); });
    return node;
  }
  const snowButton = (className) => cycle("snow", ["light", "heavy", "off"], (v) => `${t("options.snow")}: ${t(v === "off" ? "options.off" : `options.snow.${v}`)}`, className);

  // A phone is put into full screen by the first touch, where that is possible at all.
  let fullNode = null;
  const fullName = () => `${t("options.fullscreen")}: ${t(document.fullscreenElement ? "options.on" : "options.off")}`;
  function fullScreenButton() {
    if (document.body.classList.contains("touch") || !document.documentElement.requestFullscreen) return "";
    return fullNode = button(fullName(), fullScreen);
  }
  const fullScreenChanged = () => { if (fullNode?.isConnected) fullNode.textContent = fullName(); };

  function slider(key, name) {
    const text = () => `${name}: ${settings[key] ? `${Math.round(settings[key] * 100)}%` : t("options.off")}`;
    const label = el("span", { textContent: text() });
    const input = el("input", { type: "range", min: 0, max: 1, step: 0.01, value: settings[key], ariaLabel: name, onchange: click });
    input.oninput = () => { setSetting(key, Number(input.value)); label.textContent = text(); };
    // An iPhone moves the handle only if the finger has hit the handle itself. The handle is 8 borders wide.
    input.onpointerdown = input.onpointermove = (event) => {
      if (event.pointerType !== "touch") return;
      const box = input.getBoundingClientRect(), half = input.clientLeft * 4;
      input.value = (event.clientX - box.left - half) / (box.width - 2 * half);
      input.oninput();
    };
    return el("div", { className: "slider" }, input, label);
  }

  function row(className, label, value) {
    return el("div", { className: `row ${className}` }, el("span", { textContent: label }), value);
  }

  const SCREENS = {
    pause: () => [
      el("div", { className: "pause-menu" },
        el("h2", { textContent: t("menu.game") }),
        button(t("menu.returnToGame"), play, { className: "wide" }),
        ...extras().map(([label, run]) => button(label, () => { play(); run(); }, { className: "wide" })),
        opens("advancements", t("gui.advancements"), "half"),
        opens("records", t("gui.records"), "half"),
        opens("stats", t("gui.stats"), "half"),
        opens("servers", t("menu.projects"), "half"),
        resume("half"),
        opens("options", t("menu.options"), "half"),
        simple("wide"),
        opens("contact", t("menu.offers"), "half"), // where the game has "Open to LAN"
        musicButton(),
        snowButton("half"),
        allayButton("half"),
        button(t("menu.returnToMenu"), toTitle, { className: "wide" }))
    ],

    // The contacts in the shape of the game's "Server Links".
    contact: () => {
      const { telegram, email, github } = portfolio.links;
      return [
        heading(t("contact.title")),
        el("div", { className: "menu-links scroll" },
          el("p", { textContent: t("contact.text") }),
          ...[[`Telegram: @${telegram.split("/").at(-1)}`, telegram], [email.replace("mailto:", ""), email], [`GitHub: ${github.split("/").at(-1)}`, github], [t("contact.resume"), portfolio.resume]]
            .map(([label, href]) => button(label, () => openLink(href), { className: "wide" })),
          // The same contacts stand on the boards of a room at the top of the tower; from the world one can go there.
          el("p", { className: "contact-room", textContent: t("contact.tower") })),
        trip && !atTitle ? footer(button(t("contact.go"), () => { play(); trip(); }, { className: "half" }), button(t("gui.done"), back, { className: "half" })) : footer(done())
      ];
    },


    quit: () => [el("div", { className: "menu-ask" },
      el("h2", { textContent: t("quit.ask") }),
      el("p", { className: "address", textContent: t("quit.text") }),
      el("div", { className: "menu-buttons" }, button(t("quit.stay"), () => { back(); pickSplash(); award("quit"); }, { className: "third" }), opens("contact", t("menu.offers"), "third")))],

    link: () => {
      const href = asked, address = href.startsWith(".") ? new URL(href, window.location.href).href : href.replace("mailto:", "");
      const copy = button(t("link.copy"), () => { navigator.clipboard?.writeText(address).then(() => { copy.textContent = t("link.copied"); }, () => {}); }, { className: "third" });
      return [el("div", { className: "menu-ask" },
        el("h2", { textContent: t("link.ask") }),
        el("p", { className: "address", textContent: address }),
        el("p", { className: "warning", textContent: t("link.warning") }),
        el("div", { className: "menu-buttons" }, button(t("link.open"), () => { back(); openLink(href); }, { className: "third" }), copy, button(t("gui.cancel"), back, { className: "third" })))];
    },

    // Asked before anything made for adults is shown; a no is kept too, the options can change either.
    adult: () => [el("div", { className: "menu-ask" },
      el("h2", { textContent: t("adult.ask") }),
      el("p", { className: "address adult-text", textContent: t("adult.text") }),
      el("div", { className: "menu-buttons" },
        button(t("adult.yes"), () => { const then = adultThen; adultThen = null; setAdult(true); back(); then?.(); }, { className: "half" }),
        button(t("adult.no"), () => { adultThen = null; setAdult(false); back(); }, { className: "half" })))],

    // After /kill. The big letters everybody has seen too often.
    death: () => [el("div", { className: "menu-death" },
      el("h2", { textContent: t("death.title") }),
      el("p", { textContent: t("death.kill", t("chat.player")) }),
      el("p", {}, `${t("death.score")}: `, span(String(Object.keys(progress.advancements).length), "yellow")),
      button(t("death.respawn"), play, { className: "wide" }),
      button(t("death.title_screen"), toTitle, { className: "wide" }))],

    options: () => [
      heading(t("options.title")),
      el("div", { className: "options-grid scroll" },
        slider("music", t("options.music")),
        slider("sound", t("options.sound")),
        cycle("shaders", ["auto", "fancy", "fast"], (v) => `${t("options.shaders")}: ${t(`options.shaders.${v}`)}`),
        cycle("time", ["day", "night"], (v) => `${t("options.time")}: ${t(`options.time.${v}`)}`),
        snowButton(),
        allayButton(),
        // Without a good voice it stays silent rather than robotic (src/speech.js), and the button says so.
        cycle("voice", ["on", "off"], (v) => `${t("options.voice")}: ${t(v === "on" && !audible(settings.lang) ? "options.voice.none" : `options.${v}`)}`),
        adultButton(),
        ...nick().map(([label, run]) => button(label, run)),
        cycle("lang", ["en", "ru"], () => t("options.language")),
        opens("controls", t("options.controls")),
        fullScreenButton(),
        button(t("options.credits"), () => window.open("./credits.html", "_blank", "noopener"))),
      footer(done())
    ],

    controls: () => {
      const touch = document.body.classList.contains("touch");
      const head = (name) => el("div", { className: "row" }, el("h3", { textContent: t(`controls.${name}`) }));
      const keyCap = (name) => el("span", { className: "button key", textContent: name });
      const key = (action, name) => row("", t(`controls.${action}`), keyCap(name));
      const rows = touch
        ? [head("movement"), key("walk", t("key.dpad")), key("sprint", t("key.dpad2")), key("look", t("key.drag")), key("jump", t("key.jump")), key("fly", t("key.jump2")), key("sneak", t("key.sneakTouch")),
          head("gameplay"), key("open", t("key.tap")), key("slots", t("key.tapSlot")), key("use", t("key.useTouch")), key("pages", t("key.pagesTouch")),
          head("interface"), key("travel", t("key.more")), key("map", t("key.mapTouch")), key("chat", t("key.chatTouch")), row("", t("menu.game"), keyCap(t("key.pause")))]
        : [head("movement"), key("walk", "W, A, S, D"), key("sprint", t("key.sprint")), key("look", t("key.mouse")), key("jump", t("key.space")), key("fly", t("key.fly")), key("sneak", t("key.sneak")),
          head("gameplay"), key("open", t("key.left")), key("slots", t("key.slots")), key("use", t("key.right")), key("pages", t("key.pages")),
          head("interface"), key("travel", "E"), key("chat", "T"), key("command", "/"), row("", t("gui.advancements"), keyCap("L")), row("", t("options.fullscreen"), keyCap("F11")), key("map", "M"), key("sound", "N"), key("help", "H"), row("", t("menu.game"), keyCap(t("key.escape")))];
      return [heading(t(touch ? "controls.titleTouch" : "controls.title")), listBox({}, ...rows), footer(done())];
    },

    stats: () => {
      const { time, distance, jumps, falls, links } = progress.stats;
      const values = {
        time: t("stat.minutes", Math.floor(time / 60)),
        distance: distance < 1000 ? t("stat.meters", Math.round(distance)) : t("stat.kilometers", (distance / 1000).toFixed(2)),
        jumps, falls, links,
        sections: `${progress.sections.length} / ${sections.length}`,
        projects: `${progress.projects.length} / ${projects.length}`,
        advancements: `${Object.keys(progress.advancements).length} / ${ADVANCEMENTS.length}`,
        presents: `${progress.presents.length} / ${PRESENTS.length}`,
        days: progress.days.length
      };
      return [
        heading(t("gui.stats")),
        listBox({}, ...Object.entries(values).map(([key, value]) => row("stat", t(`stat.${key}`), el("span", { textContent: value })))),
        footer(done())
      ];
    },

    servers: serverList,
    advancements: advancementTree
  };

  // ---------- Projects as the multiplayer server list ----------

  function serverList() {
    let chosen = null;
    const join = () => openLink(chosen.live);
    const details = () => showProject(projects.indexOf(chosen));
    const joinButton = button(t("servers.join"), join, { disabled: true });
    const detailsButton = button(t("servers.details"), details, { disabled: true, className: "half" });
    const whole = listBox({ role: "listbox", ariaLabel: t("menu.projects") }), list = whole.firstChild;

    for (const project of projects) {
      const { live, paused, slug, was } = project;
      const status = live ? live.replace(/^https?:\/\/|\/$/g, "") : t(paused ? "servers.paused" : "servers.archive");
      const ping = el("span", { className: `server-ping pinging ${live ? "" : "unreachable"}` });
      const entry = el("button", { type: "button", className: "server", role: "option", ariaSelected: "false" },
        el("img", { className: "server-icon", src: `./assets/gui/icons/${slug}.webp`, alt: "" }),
        el("span", { className: "server-name", textContent: pick(project.title) }, ...(was ? [el("span", { textContent: ` ${t("servers.was", was)}` })] : [])),
        el("span", { className: "server-address", textContent: status }),
        ping,
        el("span", { className: "server-motd role", textContent: pick(project.role) }),
        el("span", { className: "server-motd", textContent: pick(project.tags).join(", ") }));
      if (live) entry.append(el("span", { className: "server-join" }));
      const choose = () => {
        chosen = project;
        for (const other of list.children) other.ariaSelected = String(other === entry);
        joinButton.disabled = !live;
        detailsButton.disabled = document.body.classList.contains("no-world"); // they are shown in the world
      };
      const enter = () => { click(); (live ? join : details)(); };
      entry.onclick = (event) => {
        const again = chosen === project && event.detail === 0; // Enter on the selected entry
        choose();
        if (again || (event.target.className === "server-join" && event.pointerType !== "touch")) enter(); // a finger chooses first, it cannot see the arrow before
      };
      entry.onfocus = () => { if (entry.matches(":focus-visible")) choose(); };
      entry.ondblclick = (event) => { if (event.target.className !== "server-join") enter(); };
      entry.onkeydown = (event) => {
        const next = { ArrowDown: entry.nextElementSibling, ArrowUp: entry.previousElementSibling }[event.key];
        if (next) { event.preventDefault(); next.focus(); }
      };
      setTimeout(() => ping.classList.remove("pinging"), 500 + Math.random() * 900);
      list.append(entry);
    }
    return [heading(t("servers.title")), whole, footer(joinButton, detailsButton, button(t("gui.back"), back, { className: "half" }))];
  }

  // ---------- Advancements ----------

  // Like the game's: a window into a larger picture that can be dragged in every direction.
  let pan = null; // where it was left, in GUI pixels
  function advancementTree() {
    const tree = el("div", { className: "adv-tree" });
    const view = el("div", { className: "adv-view" }, tree);
    const frameWindow = el("div", { className: "adv-window" },
      el("div", { className: "adv-tab" }, itemIcon("filled_map")), view, el("div", { className: "adv-frame" }),
      el("h2", { textContent: t("gui.advancements") }));
    const at = (a) => ({ x: a.x * 28 + 5, y: a.y * 27 + 2 });
    const right = Math.max(...ADVANCEMENTS.map((a) => at(a).x)) + 32, bottom = Math.max(...ADVANCEMENTS.map((a) => at(a).y)) + 28;
    const rects = (color, grow) => ADVANCEMENTS.filter((a) => a.parent).map((a) => {
      const from = at(ADVANCEMENTS.find((p) => p.id === a.parent)), to = at(a);
      const bend = from.x + 30, y1 = from.y + 13, y2 = to.y + 13;
      const rect = (x, y, w, h) => `<rect x="${x - grow}" y="${y - grow}" width="${w + 2 * grow}" height="${h + 2 * grow}" fill="${color}"/>`;
      return rect(from.x + 15, y1, bend - from.x - 15, 1) + rect(bend, Math.min(y1, y2), 1, Math.abs(y1 - y2) + 1) + rect(bend, y2, to.x + 15 - bend, 1);
    }).join("");
    tree.innerHTML = `<svg viewBox="0 0 ${right} ${bottom}">${rects("#000", 1)}${rects("#fff", 0)}</svg>`; // numbers only
    tree.style.width = px(right); tree.style.height = px(bottom);

    const size = () => ({ w: view.clientWidth / guiPixel(), h: view.clientHeight / guiPixel() });
    function move(x, y) {
      const { w, h } = size(), hold = (value, room, whole) => (whole <= room ? (room - whole) / 2 : Math.max(room - whole, Math.min(0, value)));
      pan = { x: hold(x, w, right), y: hold(y, h, bottom) };
      tree.style.transform = `translate(${px(Math.round(pan.x))}, ${px(Math.round(pan.y))})`;
      view.style.backgroundPosition = `${px(Math.round(pan.x) % 16)} ${px(Math.round(pan.y) % 16)}`;
    }

    const frame = (a, tag = "span", props) =>
      el(tag, { className: `adv-node ${progress.advancements[a.id] ? "done" : ""}`, dataset: { frame: a.frame }, ...props }, itemIcon(a.icon));

    let tip = [];
    const hide = () => { tip.forEach((node) => node.remove()); tip = []; };
    const hover = (a) => {
      hide();
      if (!pan) settle(); // the mouse may be there before the first frame
      const name = pick(a.title);
      const inner = Math.max(textWidth(name) + 29, 150);
      const lines = wrap(pick(a.text), inner);
      // Under the meaning: how to get it, or when it was got.
      const more = wrap(progress.advancements[a.id] ? t("adv.done", madeOn(progress.advancements[a.id])) : pick(HINTS[a.id]) ?? "", inner).filter(Boolean);
      const width = Math.max(inner, ...[...lines, ...more].map(textWidth)) + 8;
      const height = 32 + lines.length * 9 + (more.length ? 3 + more.length * 9 : 0);
      const scale = guiPixel();
      // With the keyboard one comes to nodes that are out of sight.
      const { w, h } = size(), place = at(a);
      move(Math.min(Math.max(pan.x, -place.x), w - place.x - 30), Math.min(Math.max(pan.y, -place.y), h - place.y - 26));
      // Places relative to the window. Its view starts at 9, 18.
      const windowWidth = frameWindow.clientWidth / scale;
      const margin = (window.innerWidth / scale - windowWidth) / 2 - 2; // room beside the window
      let x = place.x + 9 + Math.round(pan.x);
      const y = place.y + 18 + Math.round(pan.y);
      const left = x + width > windowWidth + margin && x + 32 - width >= -margin;
      const over = left ? 0 : x + width - windowWidth - margin;
      if (over > 0) { move(pan.x - over, pan.y); x = Math.min(x, windowWidth + margin - width); } // a narrow phone: move the tree instead
      const above = y + height > 138;
      const titleBox = el("div", { className: "adv-box" });
      const bar = el("div", { className: "adv-box bar" });
      const label = el("p", { textContent: name });
      const text = el("p", { className: `adv-text ${a.frame === "challenge" ? "purple" : "green"}`, textContent: lines.join("\n") });
      Object.assign(titleBox.style, { top: above ? px(26 - height) : 0, height: px(height), width: "100%" });
      Object.assign(label.style, { top: px(8), left: px(left ? 5 : 32) });
      Object.assign(text.style, { top: px(above ? 32 - height : 25), left: px(5) });
      const hint = el("p", { className: "adv-text gray", textContent: more.join("\n") });
      Object.assign(hint.style, { top: px((above ? 32 - height : 25) + lines.length * 9 + 3), left: px(5) });
      const node = frame(a);
      node.style.left = px(left ? width - 29 : 3);
      const tipNode = el("div", { className: `adv-tip ${progress.advancements[a.id] ? "done" : ""}` }, titleBox, bar, node, label, text, hint);
      Object.assign(tipNode.style, { left: px(left ? x - width + 32 : x), top: px(y), width: px(width) });
      tip = [el("div", { className: "adv-shade" }), tipNode];
      frameWindow.append(...tip);
    };
    for (const a of ADVANCEMENTS) {
      const { x, y } = at(a);
      const node = frame(a, "button", { type: "button", ariaLabel: `${pick(a.title)}. ${pick(a.text)}. ${progress.advancements[a.id] ? t("adv.done", madeOn(progress.advancements[a.id])) : pick(HINTS[a.id]) ?? ""}` });
      Object.assign(node.style, { left: px(x + 3), top: px(y) });
      node.onpointerenter = (event) => { if (event.pointerType === "mouse" && !drag) hover(a); };
      node.onfocus = () => { if (node.matches(":focus-visible")) hover(a); };
      node.onclick = () => { if (!dragged) hover(a); };
      node.onpointerleave = (event) => { if (event.pointerType === "mouse") hide(); };
      tree.append(node);
    }

    let drag = null, dragged = false;
    view.onpointerdown = (event) => { drag = { id: event.pointerId, x: event.clientX, y: event.clientY, from: pan }; dragged = false; if (!event.target.closest("button")) hide(); };
    view.onpointermove = (event) => {
      if (drag?.id !== event.pointerId) return;
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y, scale = guiPixel();
      if (!dragged && Math.hypot(dx, dy) < 6) return;
      if (!dragged) { dragged = true; view.setPointerCapture(drag.id); hide(); }
      move(drag.from.x + dx / scale, drag.from.y + dy / scale);
    };
    view.onpointerup = view.onpointercancel = () => { drag = null; };
    view.onwheel = (event) => { event.preventDefault(); hide(); move(pan.x - Math.sign(event.deltaX) * 16, pan.y - Math.sign(event.deltaY) * 16); };
    // Starts in the middle, as in the game; on a phone with the root at the left edge.
    function settle() { const { w, h } = size(); if (pan) move(pan.x, pan.y); else move(right - w > 40 ? 0 : (w - right) / 2, (h - bottom) / 2); }
    requestAnimationFrame(settle);

    return [heading(t("gui.advancements")), frameWindow, footer(done())];
  }

  // ---------- Toasts: up to five slots in the corner, the rest wait ----------

  const shown = []; // slot -> toast or undefined
  const waiting = [];

  // Toasts wait while a menu or a panel is open.
  let reading = false;
  const isTouch = () => document.body.classList.contains("touch");
  function setReading(on) {
    if (reading === on) return;
    reading = on;
    document.body.classList.toggle("reading", on);
    nextToast();
  }

  function nextToast() {
    if (screen || reading) return;
    const slots = isTouch() ? (window.innerHeight > window.innerWidth ? 1 : 2) : Math.min(5, Math.max(2, Math.floor(window.innerHeight / guiPixel() / 32) - 3));
    while (waiting.length) {
      const slot = Array.from({ length: slots }, (_, i) => i).find((i) => !shown[i]);
      if (slot === undefined) return;
      const toast = waiting.shift();
      shown[slot] = toast;
      toast.node.style.top = px(slot * 32);
      $("#toasts").append(toast.node);
      void toast.node.offsetWidth; // start the slide from outside the screen
      toast.node.classList.add("in");
      sound("toast");
      if (toast.sound !== "toast") sound(toast.sound);
      if (toast.time) setTimeout(() => hideToast(toast), toast.time);
    }
  }

  function showToast(node, time, name = "toast") {
    const toast = { node, time, sound: name };
    waiting.push(toast);
    nextToast();
    return toast;
  }

  function hideToast(toast) {
    if (waiting.includes(toast)) waiting.splice(waiting.indexOf(toast), 1);
    toast.node.classList.add("out");
    sound("toast_out");
    setTimeout(() => {
      toast.node.remove();
      if (shown.includes(toast)) shown[shown.indexOf(toast)] = undefined;
      nextToast();
    }, 600);
  }

  // quiet: not in the chat as well.
  function award(id, { quiet = false } = {}) {
    const a = earn(id);
    if (!a) return;
    if (hint && isTouch() && window.innerHeight > window.innerWidth) tutorial(null); // there is room for one only
    const lines = wrap(pick(a.title), 125);
    const name = el("p", { className: "name", textContent: lines.join("\n") });
    if (lines.length > 1) name.style.top = px(15 - lines.length * 4.5);
    showToast(el("div", { className: `mc-toast ${lines.length > 1 ? "long" : ""}` },
      itemIcon(a.icon), el("p", { className: `kind ${a.frame}`, textContent: t(look.of ? "toast.old" : `toast.${a.frame}`) }), name), 5600, a.frame === "challenge" ? "challenge" : "toast");
    if (!atTitle && !quiet && !isTouch()) { // a phone has no room to say it twice
      const [before, after] = t(`chat.${a.frame}`, t("chat.player")).split("%s");
      box.add(before, box.piece(`[${pick(a.title)}]`, { className: a.frame === "challenge" ? "purple" : "green", title: pick(a.text), run() {} }), after);
    }
    updateXp();
  }

  // One that nobody has written: what a villager hands out in the chat. It is not counted.
  function mockAward(title) {
    const lines = wrap(title, 125), name = el("p", { className: "name", textContent: lines.join("\n") });
    if (lines.length > 1) name.style.top = px(15 - lines.length * 4.5);
    showToast(el("div", { className: `mc-toast ${lines.length > 1 ? "long" : ""}` }, itemIcon("emerald"), el("p", { className: "kind challenge", textContent: t("toast.challenge") }), name), 5600, "challenge");
  }

  // ---------- What the visitor has seen ----------

  // A page of a section's panel was opened; project is its slug if the page shows one.
  function pageRead(section, project) {
    mark("sections", section);
    award("lantern");
    award(section); // every section has an advancement of the same name
    if (project) mark("projects", project);
    if (projects.every(({ slug }) => progress.projects.includes(slug))) award("allprojects");
    if (sections.every((id) => progress.sections.includes(id))) award("everything");
    updateXp();
  }

  function linkOpened(href) {
    progress.stats.links += 1;
    if (href === portfolio.resume) award("resume");
    award("link");
    onLink?.(href);
  }

  function openLink(href) {
    const tab = href.startsWith("mailto:") ? null : window.open(href, "_blank");
    if (tab) tab.opener = null;
    else window.location.href = href; // mail, or a blocked new tab
    linkOpened(href);
  }

  // ---------- Tutorial hints, in the game's white toast ----------

  let hint = null;
  function tutorial(icon, name, text) {
    if (hint) hideToast(hint);
    hint = icon && showToast(el("div", { className: "mc-toast tutorial" },
      el("span", { className: `icon icon-${icon}` }), el("p", { className: "name", textContent: name }), el("p", { className: "text", textContent: text })));
  }

  // ---------- HUD ----------

  function flash(node, time) {
    let timer = 0;
    return (text, stay = false) => {
      if (text === null || text === undefined) return; // a thing that has nothing to say
      if (text) node.textContent = text;
      node.classList.toggle("visible", Boolean(text));
      clearTimeout(timer);
      if (!stay) timer = setTimeout(() => node.classList.remove("visible"), time);
    };
  }
  const showItemName = flash($("#item-name"), 1500);

  // What a slot of the hotbar is for, in the game's tooltip above it.
  const cardNode = $("#card");
  let cardTimer = 0;
  function card(name, text, hint, time = 5000) {
    showItemName("");
    cardNode.replaceChildren(el("p", { className: "name", textContent: name }), el("p", { textContent: text }), el("p", { className: "hint", textContent: hint }));
    cardNode.classList.add("visible");
    clearTimeout(cardTimer);
    cardTimer = setTimeout(hideCard, time);
  }
  function hideCard() { clearTimeout(cardTimer); cardNode.classList.remove("visible"); }
  const actionBar = flash($("#toast"), 2000);

  // The big letters of the game's /title. Times in ticks: how long it comes, stays and goes. color: of the title.
  const [titleText, subtitleText] = $("#big-title").children;
  let titleTimers = [];
  function bigTitle(text, subtitle = "", { in: rise = 10, stay = 70, out = 20, color = "" } = {}) {
    titleTimers.forEach(clearTimeout);
    const node = $("#big-title"), room = window.innerWidth / guiPixel() - (isTouch() && window.innerWidth > window.innerHeight ? 196 : 12); // between the pad and the scoreboard
    titleText.textContent = text; subtitleText.textContent = subtitle;
    titleText.style.color = color;
    // Four and two times the size of other text, less where the screen is too narrow.
    const size = Math.max(1, Math.min(4, room / Math.max(1, textWidth(text)))), small = Math.max(1, Math.min(2, size, room / Math.max(1, textWidth(subtitle))));
    node.style.setProperty("--big", size.toFixed(3)); node.style.setProperty("--small", small.toFixed(3));
    const show = (opacity, ticks) => { node.style.transitionDuration = `${ticks * 50}ms`; node.style.opacity = opacity; };
    show(0, 0);
    void node.offsetWidth; // start from nothing
    show(text || subtitle ? 1 : 0, rise);
    titleTimers = [setTimeout(() => show(0, out), (rise + stay) * 50)];
  }

  // The scoreboard at the right side as servers have it: white names, yellow numbers, the address below.
  // rows: [[name, value], ...], an empty row is a gap; null puts it away.
  const side = $("#sidebar");
  function sidebar(heading, rows = []) {
    side.classList.toggle("visible", Boolean(heading));
    if (!heading) return;
    if (side.dataset.shape !== `${heading}|${rows.map(([name]) => name).join("|")}`) {
      side.dataset.shape = `${heading}|${rows.map(([name]) => name).join("|")}`;
      side.replaceChildren(el("h2", { textContent: heading }), ...[[], ...rows, []].map(([name = ""]) => el("p", {}, el("span", { textContent: name }), el("b", {}))), el("p", { className: "address", textContent: "akasymov.com" }));
    }
    const values = side.querySelectorAll("b");
    rows.forEach(([, value = ""], i) => { const node = values[i + 1]; if (node.textContent !== String(value)) node.textContent = value; });
  }

  function updateXp() {
    const level = sections.filter((id) => progress.sections.includes(id)).length;
    const seen = projects.filter(({ slug }) => progress.projects.includes(slug)).length;
    const share = (level + seen + Object.keys(progress.advancements).length) / (sections.length + projects.length + ADVANCEMENTS.length);
    $("#xp-level").textContent = level || "";
    $("#xp-fill").style.width = px(Math.min(182, Math.floor(share * 183)));
  }

  let hotbarItems = [];
  // items: [{ icon: item texture or a function that returns it, label() -> name, use() }], undefined for an empty slot
  // tapped(index) runs on touch screens, where there is no selected slot to use.
  function buildHotbar(items, tapped) {
    hotbarItems = items;
    $("#hotbar").replaceChildren(...items.map((item, index) => {
      const slot = el("button", { type: "button", className: `slot ${item?.className ?? ""}`, tabIndex: -1 }, el("span", { className: "item" }));
      onTap(slot, () => tapped(index));
      return slot;
    }));
    refreshHotbar();
  }
  function refreshHotbar(only) { // one slot or all of them
    [...$("#hotbar").children].forEach((slot, index) => {
      if (only !== undefined && only !== index) return;
      const item = hotbarItems[index], icon = typeof item?.icon === "function" ? item.icon() : item?.icon;
      slot.classList.toggle("empty", !item);
      slot.classList.toggle("seen", Boolean(item?.seen?.())); // a section that has been read
      slot.ariaLabel = item?.label() ?? "";
      slot.firstChild.style.backgroundImage = icon ? texture(icon) : "";
      item?.paint?.(slot.firstChild); // one that draws itself
    });
    $("#hotbar").style.setProperty("--cells", isTouch() ? hotbarItems.filter(Boolean).length : hotbarItems.length); // a small screen has no room for empty cells
  }
  function selectSlot(index) {
    [...$("#hotbar").children].forEach((slot, i) => slot.classList.toggle("active", i === index));
  }

  // ---------- Title screen ----------

  function pickSplash() {
    const list = SPLASHES[settings.lang];
    const text = list[Math.floor(Math.random() * list.length)];
    const splash = $("#splash");
    splash.textContent = text;
    splash.style.setProperty("--fit", Math.min(1, 100 / (textWidth(text) + 32)).toFixed(3));
  }

  const playButton = $("#play-button");
  playButton.onclick = () => { click(); chose("game"); play(); };
  // The two answers to the first question; the one taken last time comes first, the other is still a tap away. Moved in
  // the page rather than by CSS, so that Tab goes in the order one sees.
  if (lastChoice() === "simple") $("#title-choice").prepend($("#simple-button").parentNode);
  function worldState(text) {
    playButton.dataset.t = text;
    playButton.textContent = t(text);
    playButton.disabled = false;
  }
  $("#lang-button").onclick = () => { click(); setSetting("lang", settings.lang === "en" ? "ru" : "en"); };
  $("#resume-button").href = portfolio.resume;
  $("#resume-button").onclick = () => { click(); linkOpened(portfolio.resume); };
  $("#quit-button").onclick = () => { click(); open("quit"); };
  $("#simple-button").onclick = leave;
  // What the play and the simple button give is written under them; the list of projects says it when pointed at.
  {
    const node = title.querySelector('[data-screen="servers"]'), say = (text) => { $("#title-about").textContent = text; };
    node.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") say(t("title.servers")); });
    node.addEventListener("focus", () => { if (node.matches(":focus-visible")) say(t("title.servers")); });
    for (const type of ["pointerleave", "blur", "click"]) node.addEventListener(type, () => say(pick(portfolio.tagline)));
  }
  for (const node of title.querySelectorAll("[data-screen]")) node.onclick = () => { click(); open(node.dataset.screen); };

  $("#hearts").replaceChildren(...Array.from({ length: 10 }, () => el("span", { className: "heart" })));
  $("#hunger").replaceChildren(...Array.from({ length: 10 }, () => el("span", { className: "food" })));
  updateXp();

  onChange("lang", (lang) => {
    document.documentElement.lang = lang;
    document.title = t("page.title");
    for (const node of document.querySelectorAll("[data-t]")) node.textContent = t(node.dataset.t);
    for (const node of document.querySelectorAll("[data-label]")) node.ariaLabel = t(node.dataset.label);
    for (const node of document.querySelectorAll(".simple-link")) { node.href = simplePage(); node.hreflang = lang === "ru" ? "ru" : "en"; }
    $("#title-about").textContent = pick(portfolio.tagline);
    if (!title.hidden) document.fonts.ready.then(() => scrollLabels(title));
    pickSplash();
    refreshHotbar();
    if (SCREENS[screen]) {
      const focused = [...menu.querySelectorAll("button, input")].indexOf(document.activeElement);
      show(screen);
      menu.querySelectorAll("button, input")[focused]?.focus({ preventScroll: true });
    }
  });
  // A phone that is turned: what has been measured for the old width is laid out again.
  let width = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth === width) return;
    width = window.innerWidth;
    if (!SCREENS[screen]) { scrollLabels(title); return; }
    const at = menu.querySelector(".scroll")?.scrollTop ?? 0;
    show(screen);
    const list = menu.querySelector(".scroll"); if (list) list.scrollTop = at;
  });
  onSwitch("lang", () => award("language"));
  onSwitch("time", (time) => { refreshHotbar(); if (time === "night") award("night"); });
  onSwitch("snow", (snow) => { if (snow === "off") award("snow"); });
  onSwitch("shaders", (mode) => { if (mode === "fancy") award("fancy"); if (mode === "fast") award("potato"); });
  document.fonts.load("8px Minecraft").then(pickSplash, () => {}); // splash widths need the font

  return {
    get screen() { return screen; },
    get atTitle() { return atTitle; },
    open, back, close, toTitle, award, mockAward, pageRead, openLink, askLink, linkOpened, setReading, fullScreenChanged, tutorial, box, chat: box.add,
    // A screen of a feature: build() returns its elements, left() runs when it goes.
    addScreen(name, build, left) { SCREENS[name] = () => { if (left) leaving = left; return build({ button, el, texture }); }; },
    pauseButtons(fn) { extras = fn; },
    contactTrip(fn) { trip = fn; },
    nameButton(fn) { nick = () => [fn()]; },
    askAdult, // (then): the question of src/adult.js; then() runs after a yes
    showItemName, actionBar, title: bigTitle, sidebar,
    buildHotbar, refreshHotbar, selectSlot, card, hideCard,
    get toasts() { return shown.filter(Boolean).length + waiting.length; },
    get cardShown() { return cardNode.classList.contains("visible"); },
    worldReady() { worldState("title.play"); },
    worldFailed() {
      worldState("title.failed");
      document.body.classList.add("no-world");
      playButton.onclick = () => window.location.reload();
      window.onkeydown = (event) => { if (event.key === "Escape" && screen !== "title") back(); }; // main.js has not come to its keys
    }
  };
}
