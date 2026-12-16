// The game interface in HTML: title screen, menus, HUD, toasts and chat. It knows
// nothing about the 3D world; main.js passes in what the buttons should do.
import { settings, setSetting, onChange } from "./settings.js";
import { t, pick, SPLASHES } from "./lang.js";
import { ADVANCEMENTS, progress, earn } from "./progress.js";

const ITEMS = "./assets/minecraft/textures/item";
const $ = (selector) => document.querySelector(selector);

function el(tag, props = {}, ...children) {
  const { dataset, ...rest } = props;
  const node = Object.assign(document.createElement(tag), rest);
  Object.assign(node.dataset, dataset);
  node.append(...children);
  return node;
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

function itemIcon(name) {
  const icon = el("span", { className: "item" });
  icon.style.backgroundImage = `url(${ITEMS}/${name}.png)`;
  return icon;
}

// Runs fn when a setting changes, but not for the value it has at start.
function onSwitch(key, fn) {
  let started = false;
  onChange(key, (value) => { if (started) fn(value); });
  started = true;
}

/**
 * projects: the portfolio's project list.
 * play(): enter the world or go back to it. screenChanged(name): null while playing.
 * openLink(url), click(): the button sound.
 */
export function createGui({ projects, play, screenChanged, openLink, click }) {
  const title = $("#start-screen");
  const menu = $("#menu");
  let screen = "title"; // "title", a key of SCREENS, or null while playing
  const trail = []; // the screens behind this one
  let atTitle = true;

  // ---------- Screens ----------

  function show(name) {
    screen = name;
    title.hidden = name !== "title";
    menu.hidden = !SCREENS[name];
    menu.className = `menu ${name}`;
    menu.replaceChildren(...(SCREENS[name]?.() ?? []));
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
    pickSplash();
    show("title");
  }

  function button(label, onclick, { className = "", ...props } = {}) {
    return el("button", { type: "button", className: `button ${className}`, textContent: label, ...props, onclick: (event) => { click(); onclick(event); } });
  }
  const opens = (name, label, className) => button(label, () => open(name), { className });
  const heading = (text) => el("h2", { className: "menu-title", textContent: text });
  const footer = (...children) => el("div", { className: "menu-footer" }, ...children);
  const done = () => button(t("gui.done"), back, { className: "wide" });

  // A button that steps a setting through its values.
  function cycle(key, values, label) {
    const node = button(label(settings[key]), () => {
      setSetting(key, values[(values.indexOf(settings[key]) + 1) % values.length]);
      node.textContent = label(settings[key]);
    });
    return node;
  }

  function slider(key, name) {
    const text = () => `${name}: ${settings[key] ? `${Math.round(settings[key] * 100)}%` : t("options.off")}`;
    const label = el("span", { textContent: text() });
    const input = el("input", { type: "range", min: 0, max: 1, step: 0.01, value: settings[key], ariaLabel: name, onchange: click });
    input.oninput = () => { setSetting(key, Number(input.value)); label.textContent = text(); };
    return el("div", { className: "slider" }, input, label);
  }

  function row(className, label, value) {
    return el("div", { className: `row ${className}` }, el("span", { textContent: label }), value);
  }

  const SCREENS = {
    pause: () => [
      el("div", { className: "pause" },
        el("h2", { textContent: t("menu.game") }),
        button(t("menu.returnToGame"), play, { className: "wide" }),
        opens("advancements", t("gui.advancements"), "half"),
        opens("stats", t("gui.stats"), "half"),
        opens("servers", t("menu.projects"), "half"),
        opens("options", t("menu.options"), "half"),
        button(t("menu.returnToMenu"), toTitle, { className: "wide" }))
    ],

    options: () => [
      heading(t("options.title")),
      el("div", { className: "options-grid" },
        slider("music", t("options.music")),
        slider("sound", t("options.sound")),
        cycle("shaders", ["auto", "fancy", "fast", "off"], (v) => `${t("options.shaders")}: ${t(`options.shaders.${v}`)}`),
        cycle("time", ["day", "night"], (v) => `${t("options.time")}: ${t(`options.time.${v}`)}`),
        cycle("snow", [true, false], (v) => `${t("options.snow")}: ${t(v ? "options.on" : "options.off")}`),
        cycle("lang", ["en", "ru"], () => t("options.language")),
        opens("controls", t("options.controls")),
        button(t("options.credits"), () => window.open("./credits.html", "_blank", "noopener"))),
      footer(done())
    ],

    controls: () => {
      const touch = document.body.classList.contains("touch");
      const head = (name) => el("div", { className: "row" }, el("h3", { textContent: t(`controls.${name}`) }));
      const key = (action, name) => row("", t(`controls.${action}`), el("span", { className: "button key", textContent: name }));
      const rows = touch
        ? [head("movement"), key("walk", t("key.stick")), key("look", t("key.drag")), key("jump", t("key.up")), key("sneak", t("key.down")), key("sprint", t("key.stick2")),
          head("gameplay"), key("open", t("key.tap")), key("use", t("key.tapSlot")), key("pages", t("key.arrows"))]
        : [head("movement"), key("walk", "W, A, S, D"), key("look", t("key.mouse")), key("jump", t("key.space")), key("sneak", t("key.sneak")), key("sprint", t("key.sprint")),
          head("gameplay"), key("open", t("key.left")), key("slots", t("key.slots")), key("use", t("key.right")), key("pages", t("key.pages")),
          head("interface"), key("music", "M"), key("time", "T"), key("help", "H")];
      rows.push(...(touch ? [] : [row("", t("gui.advancements"), el("span", { className: "button key", textContent: "L" }))]),
        row("", t("menu.game"), el("span", { className: "button key", textContent: t(touch ? "key.pause" : "key.escape") })));
      return [heading(t(touch ? "controls.titleTouch" : "controls.title")), el("div", { className: "menu-list scroll" }, ...rows), footer(done())];
    },

    stats: () => {
      const { time, distance, jumps, falls, links } = progress.stats;
      const values = {
        time: t("stat.minutes", Math.floor(time / 60)),
        distance: distance < 1000 ? t("stat.meters", Math.round(distance)) : t("stat.kilometers", (distance / 1000).toFixed(2)),
        jumps, falls, links,
        sections: progress.sections.length,
        projects: `${progress.projects.length} / ${projects.length}`,
        advancements: `${Object.keys(progress.advancements).length} / ${ADVANCEMENTS.length}`,
        days: progress.days.length,
        bugs: t("stat.bugs.value"),
        coffee: t("stat.coffee.value")
      };
      return [
        heading(t("gui.stats")),
        el("div", { className: "menu-list scroll" }, ...Object.entries(values).map(([key, value]) => row("stat", t(`stat.${key}`), el("span", { textContent: value })))),
        footer(done())
      ];
    },

    servers: serverList,
    advancements: advancementTree
  };

  // ---------- Projects as the multiplayer server list ----------

  function serverList() {
    let chosen = null;
    const joins = () => { if (chosen?.live) { click(); openLink(chosen.live); } };
    const join = button(t("servers.join"), () => openLink(chosen.live), { disabled: true });
    const list = el("div", { className: "menu-list scroll", role: "listbox" });

    for (const project of projects) {
      const address = project.live ? project.live.replace(/^https?:\/\/|\/$/g, "") : project.paused ? t("servers.paused") : "";
      const ping = el("span", { className: "server-ping pinging" });
      const entry = el("button", { type: "button", className: "server", role: "option", ariaSelected: "false" },
        el("img", { className: "server-icon", src: `./assets/portfolio/icons/${project.slug}.webp`, alt: "" }),
        el("span", { className: "server-name", textContent: pick(project.title) }),
        el("span", { className: "server-address", textContent: address }),
        ping,
        el("span", { className: "server-motd role", textContent: pick(project.role) }),
        el("span", { className: "server-motd", textContent: project.tags.join(", ") }));
      if (project.live) entry.append(el("span", { className: "server-join" }));
      const choose = () => {
        chosen = project;
        for (const other of list.children) other.ariaSelected = String(other === entry);
        join.disabled = !project.live;
      };
      entry.onclick = (event) => {
        const again = chosen === project && event.detail === 0; // Enter on the selected entry
        choose();
        if (again || event.target.className === "server-join") joins();
      };
      entry.onfocus = () => { if (entry.matches(":focus-visible")) choose(); };
      entry.ondblclick = joins;
      entry.onkeydown = (event) => {
        const next = { ArrowDown: entry.nextElementSibling, ArrowUp: entry.previousElementSibling }[event.key];
        if (next) { event.preventDefault(); next.focus(); }
      };
      setTimeout(() => ping.classList.remove("pinging"), 500 + Math.random() * 900);
      if (!project.live) ping.classList.add("paused");
      list.append(entry);
    }
    const refresh = button(t("servers.refresh"), () => show("servers"));
    return [heading(t("servers.title")), list, footer(join, refresh, button(t("gui.back"), back))];
  }

  // ---------- Advancements ----------

  function advancementTree() {
    const view = el("div", { className: "adv-view" });
    const at = (a) => ({ x: a.x * 28 + 5, y: a.y * 27 + 2 });
    const rects = (color, grow) => ADVANCEMENTS.filter((a) => a.parent).map((a) => {
      const from = at(ADVANCEMENTS.find((p) => p.id === a.parent)), to = at(a);
      const bend = from.x + 30, y1 = from.y + 13, y2 = to.y + 13;
      const rect = (x, y, w, h) => `<rect x="${x - grow}" y="${y - grow}" width="${w + 2 * grow}" height="${h + 2 * grow}" fill="${color}"/>`;
      return rect(from.x + 15, y1, bend - from.x - 15, 1) + rect(bend, Math.min(y1, y2), 1, Math.abs(y1 - y2) + 1) + rect(bend, y2, to.x + 15 - bend, 1);
    }).join("");
    view.innerHTML = `<svg viewBox="0 0 234 113">${rects("#000", 1)}${rects("#fff", 0)}</svg>`;

    const frame = (a, tag = "span", props) =>
      el(tag, { className: `adv-node ${progress.advancements[a.id] ? "done" : ""}`, dataset: { frame: a.frame }, ...props }, itemIcon(a.icon));

    let tip = [];
    const hide = () => { tip.forEach((node) => node.remove()); tip = []; };
    const hover = (a) => {
      hide();
      const { x, y } = at(a);
      const name = pick(a.title);
      const inner = Math.max(textWidth(name) + 29, 150);
      const lines = wrap(pick(a.text), inner);
      const width = Math.max(inner, ...lines.map(textWidth)) + 8;
      const height = 32 + lines.length * 9;
      const room = window.innerWidth / guiPixel() / 2 + 117; // from the view's left edge to the window's right edge
      const left = x + width + 4 > room;
      const above = y + height > 120;
      const box = el("div", { className: "adv-box" });
      const bar = el("div", { className: "adv-box bar" });
      const label = el("p", { textContent: name });
      const text = el("p", { className: `adv-text ${a.frame === "challenge" ? "purple" : "green"}`, textContent: lines.join("\n") });
      Object.assign(box.style, { top: above ? px(26 - height) : 0, height: px(height), width: "100%" });
      Object.assign(label.style, { top: px(8), left: px(left ? 5 : 32) });
      Object.assign(text.style, { top: px(above ? 32 - height : 25), left: px(5) });
      const node = frame(a);
      node.style.left = px(left ? width - 29 : 3);
      const tipNode = el("div", { className: `adv-tip ${progress.advancements[a.id] ? "done" : ""}` }, box, bar, node, label, text);
      Object.assign(tipNode.style, { left: px(left ? x - width + 32 : x), top: px(y), width: px(width) });
      tip = [el("div", { className: "adv-shade" }), tipNode];
      view.append(...tip);
    };
    for (const a of ADVANCEMENTS) {
      const { x, y } = at(a);
      const node = frame(a, "button", { type: "button", ariaLabel: `${pick(a.title)}. ${pick(a.text)}` });
      Object.assign(node.style, { left: px(x + 3), top: px(y) });
      node.onpointerenter = node.onfocus = node.onclick = () => hover(a);
      node.onpointerleave = (event) => { if (event.pointerType === "mouse") hide(); };
      view.append(node);
    }
    view.onclick = (event) => { if (!event.target.closest("button")) hide(); };

    return [
      heading(t("gui.advancements")),
      el("div", { className: "adv-window" },
        el("div", { className: "adv-tab" }, itemIcon("filled_map")),
        view,
        el("h2", { textContent: t("gui.advancements") })),
      footer(done())
    ];
  }

  // ---------- Toasts: up to five slots in the corner, the rest wait ----------

  const shown = []; // slot -> toast or undefined
  const waiting = [];

  function nextToast() {
    const slots = Math.min(5, Math.max(2, Math.floor(window.innerHeight / guiPixel() / 32) - 3));
    while (waiting.length) {
      const slot = Array.from({ length: slots }, (_, i) => i).find((i) => !shown[i]);
      if (slot === undefined) return;
      const toast = waiting.shift();
      shown[slot] = toast;
      toast.node.style.top = px(slot * 32);
      $("#toasts").append(toast.node);
      void toast.node.offsetWidth; // start the slide from outside the screen
      toast.node.classList.add("in");
      if (toast.time) setTimeout(() => hideToast(toast), toast.time);
    }
  }

  function showToast(node, time) {
    const toast = { node, time };
    waiting.push(toast);
    nextToast();
    return toast;
  }

  function hideToast(toast) {
    if (waiting.includes(toast)) waiting.splice(waiting.indexOf(toast), 1);
    toast.node.classList.add("out");
    setTimeout(() => {
      toast.node.remove();
      if (shown.includes(toast)) shown[shown.indexOf(toast)] = undefined;
      nextToast();
    }, 600);
  }

  function award(id) {
    const a = earn(id);
    if (!a) return;
    const lines = wrap(pick(a.title), 125);
    const name = el("p", { className: "name", textContent: lines.join("\n") });
    if (lines.length > 1) name.style.top = px(15 - lines.length * 4.5);
    showToast(el("div", { className: `mc-toast ${lines.length > 1 ? "long" : ""}` },
      itemIcon(a.icon), el("p", { className: `kind ${a.frame}`, textContent: t(`toast.${a.frame}`) }), name), 5600);
    chat(t(`chat.${a.frame}`, t("chat.player")), el("span", { className: a.frame === "challenge" ? "purple" : "green", textContent: `[${pick(a.title)}]` }));
    updateXp();
    click();
  }

  // ---------- Tutorial hints, in the game's white toast ----------

  let hint = null;
  function tutorial(icon, name, text) {
    if (hint) hideToast(hint);
    hint = icon && showToast(el("div", { className: "mc-toast tutorial" },
      el("span", { className: `icon icon-${icon}` }), el("p", { className: "name", textContent: name }), el("p", { className: "text", textContent: text })));
  }

  // ---------- HUD ----------

  function chat(...parts) {
    const line = el("p", { onanimationend: () => line.remove() }, ...parts);
    const log = $("#chat");
    log.append(line);
    while (log.children.length > 8) log.firstChild.remove();
  }

  function flash(node, time) {
    let timer = 0;
    return (text) => {
      node.textContent = text;
      node.classList.toggle("visible", Boolean(text));
      clearTimeout(timer);
      timer = setTimeout(() => node.classList.remove("visible"), time);
    };
  }
  const showItemName = flash($("#item-name"), 1500);
  const actionBar = flash($("#toast"), 2000);

  function updateXp() {
    const { sections, projects: seen, advancements } = progress;
    $("#xp-level").textContent = sections.length || "";
    const share = (sections.length + seen.length + Object.keys(advancements).length) / (6 + projects.length + ADVANCEMENTS.length);
    $("#xp-fill").style.width = px(Math.min(182, Math.floor(share * 183)));
  }

  let hotbarItems = [];
  // items: [{ icon() -> item texture, label() -> name, use() }], tapped(index) on touch screens
  function buildHotbar(items, tapped) {
    hotbarItems = items;
    $("#hotbar").replaceChildren(...items.map((item, index) =>
      el("button", { type: "button", className: "slot", tabIndex: -1, onclick: () => tapped(index) }, itemIcon(item.icon()))));
    refreshHotbar();
  }
  function refreshHotbar() {
    [...$("#hotbar").children].forEach((slot, index) => {
      slot.ariaLabel = hotbarItems[index].label();
      slot.firstChild.style.backgroundImage = `url(${ITEMS}/${hotbarItems[index].icon()}.png)`;
    });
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

  $("#play-button").onclick = () => { click(); play(); };
  $("#lang-button").onclick = () => { click(); setSetting("lang", settings.lang === "en" ? "ru" : "en"); };
  $("#quit-button").onclick = () => { click(); pickSplash(); award("quit"); };
  for (const node of title.querySelectorAll("[data-screen]")) node.onclick = () => { click(); open(node.dataset.screen); };

  $("#hearts").replaceChildren(...Array.from({ length: 10 }, () => el("span", { className: "heart" })));
  $("#hunger").replaceChildren(...Array.from({ length: 10 }, () => el("span", { className: "food" })));
  updateXp();

  onChange("lang", (lang) => {
    document.documentElement.lang = lang;
    document.title = t("page.title");
    for (const node of document.querySelectorAll("[data-t]")) node.textContent = t(node.dataset.t);
    for (const node of document.querySelectorAll("[data-label]")) node.ariaLabel = t(node.dataset.label);
    $("#title-about").textContent = t("title.about");
    $("#lang-button").ariaLabel = $("#lang-button").title = t("title.language");
    pickSplash();
    refreshHotbar();
    if (SCREENS[screen]) {
      const focused = [...menu.querySelectorAll("button, input")].indexOf(document.activeElement);
      show(screen);
      menu.querySelectorAll("button, input")[focused]?.focus({ preventScroll: true });
    }
  });
  onSwitch("lang", () => award("language"));
  onSwitch("time", (time) => { refreshHotbar(); if (time === "night") award("night"); });
  onSwitch("snow", (snow) => { if (!snow) award("snow"); });
  onSwitch("shaders", (mode) => { if (mode === "fancy") award("fancy"); if (mode === "off") award("potato"); });
  document.fonts.load("8px Minecraft").then(pickSplash, () => {}); // splash widths need the font

  return {
    get screen() { return screen; },
    get atTitle() { return atTitle; },
    open, back, close, award, chat, tutorial, showItemName, actionBar, updateXp, buildHotbar, selectSlot,
    worldReady() { $("#play-button").disabled = false; }
  };
}
