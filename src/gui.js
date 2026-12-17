// The game interface in HTML: title screen, menus, HUD, toasts and chat. It knows
// nothing about the 3D world; main.js passes in what the buttons should do.
import { settings, setSetting, onChange } from "./settings.js";
import { t, pick, SPLASHES } from "./lang.js";
import { ADVANCEMENTS, progress, earn, mark } from "./progress.js";

const texture = (name) => `url(./assets/minecraft/textures/${name.includes("/") ? name : `item/${name}`}.png)`;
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
export function createGui({ portfolio, sections, play, showProject, screenChanged, sound }) {
  const { projects } = portfolio;
  const click = () => sound("click");
  const title = $("#start-screen");
  const menu = $("#menu");
  let screen = "title"; // "title", a key of SCREENS, or null while playing
  const trail = []; // the screens behind this one
  let atTitle = true;

  // ---------- Screens ----------

  function show(name) {
    screen = name;
    $("#card").classList.remove("visible");
    title.hidden = name !== "title";
    menu.hidden = !SCREENS[name];
    menu.dataset.screen = name;
    menu.replaceChildren(...(SCREENS[name]?.() ?? []));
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
    $("#chat").replaceChildren();
    pickSplash();
    show("title");
  }

  function button(label, onclick, { className = "", ...props } = {}) {
    return el("button", { type: "button", className: `button ${className}`, textContent: label, ...props, onclick: (event) => { click(); onclick(event); } });
  }
  const opens = (name, label, className) => button(label, () => open(name), { className });
  const resume = (className) => button(t("menu.resume"), () => openLink(portfolio.resume), { className });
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
      el("div", { className: "pause-menu" },
        el("h2", { textContent: t("menu.game") }),
        button(t("menu.returnToGame"), play, { className: "wide" }),
        opens("advancements", t("gui.advancements"), "half"),
        opens("stats", t("gui.stats"), "half"),
        opens("servers", t("menu.projects"), "half"),
        resume("half"),
        opens("options", t("menu.options"), "half"),
        opens("controls", t("options.controls"), "half"),
        button(t("menu.returnToMenu"), toTitle, { className: "wide" }))
    ],

    options: () => [
      heading(t("options.title")),
      el("div", { className: "options-grid scroll" },
        slider("music", t("options.music")),
        slider("sound", t("options.sound")),
        cycle("shaders", ["auto", "fancy", "fast"], (v) => `${t("options.shaders")}: ${t(`options.shaders.${v}`)}`),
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
      const keyCap = (name) => el("span", { className: "button key", textContent: name });
      const key = (action, name) => row("", t(`controls.${action}`), keyCap(name));
      const rows = touch
        ? [head("movement"), key("walk", t("key.dpad")), key("sprint", t("key.dpad2")), key("look", t("key.drag")), key("jump", t("key.jump")), key("fly", t("key.jump2")), key("sneak", t("key.sneakTouch")),
          head("gameplay"), key("open", t("key.tap")), key("use", t("key.tapSlot")), key("pages", t("key.arrows")),
          head("interface"), key("sound", t("key.note")), row("", t("menu.game"), keyCap(t("key.pause")))]
        : [head("movement"), key("walk", "W, A, S, D"), key("sprint", t("key.sprint")), key("look", t("key.mouse")), key("jump", t("key.space")), key("fly", t("key.fly")), key("sneak", t("key.sneak")),
          head("gameplay"), key("open", t("key.left")), key("slots", t("key.slots")), key("use", t("key.right")), key("pages", t("key.pages")),
          head("interface"), key("sound", "M"), key("time", "T"), row("", t("gui.advancements"), keyCap("L")), key("help", "H"), row("", t("menu.game"), keyCap(t("key.escape")))];
      return [heading(t(touch ? "controls.titleTouch" : "controls.title")), el("div", { className: "menu-list scroll" }, ...rows), footer(done())];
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
    const join = () => openLink(chosen.live);
    const details = () => showProject(projects.indexOf(chosen));
    const joinButton = button(t("servers.join"), join, { disabled: true });
    const detailsButton = button(t("servers.details"), details, { disabled: true, className: "half" });
    const list = el("div", { className: "menu-list scroll", role: "listbox", ariaLabel: t("menu.projects") });

    for (const project of projects) {
      const { live, paused, slug, was } = project;
      const status = live ? live.replace(/^https?:\/\/|\/$/g, "") : t(`servers.${paused ? "paused" : slug === "ayalito" ? "internal" : "archive"}`);
      const ping = el("span", { className: `server-ping pinging ${live ? "" : "unreachable"}` });
      const entry = el("button", { type: "button", className: "server", role: "option", ariaSelected: "false" },
        el("img", { className: "server-icon", src: `./assets/gui/icons/${slug}.webp`, alt: "" }),
        el("span", { className: "server-name", textContent: pick(project.title) }, ...(was ? [el("span", { textContent: ` ${t("servers.was", was)}` })] : [])),
        el("span", { className: "server-address", textContent: status }),
        ping,
        el("span", { className: "server-motd role", textContent: pick(project.role) }),
        el("span", { className: "server-motd", textContent: project.tags.join(", ") }));
      if (live) entry.append(el("span", { className: "server-join" }));
      const choose = () => {
        chosen = project;
        for (const other of list.children) other.ariaSelected = String(other === entry);
        joinButton.disabled = !live;
        detailsButton.disabled = false;
      };
      const enter = () => { click(); (live ? join : details)(); };
      entry.onclick = (event) => {
        const again = chosen === project && event.detail === 0; // Enter on the selected entry
        choose();
        if (again || event.target.className === "server-join") enter();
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
    return [heading(t("servers.title")), list, footer(joinButton, detailsButton, button(t("gui.back"), back, { className: "half" }))];
  }

  // ---------- Advancements ----------

  function advancementTree() {
    const tree = el("div", { className: "adv-tree" });
    const view = el("div", { className: "adv-view" }, tree);
    const frameWindow = el("div", { className: "adv-window" },
      el("div", { className: "adv-tab" }, itemIcon("filled_map")), view, el("div", { className: "adv-frame" }),
      el("h2", { textContent: t("gui.advancements") }));
    const at = (a) => ({ x: a.x * 28 + 5, y: a.y * 27 + 2 });
    const rects = (color, grow) => ADVANCEMENTS.filter((a) => a.parent).map((a) => {
      const from = at(ADVANCEMENTS.find((p) => p.id === a.parent)), to = at(a);
      const bend = from.x + 30, y1 = from.y + 13, y2 = to.y + 13;
      const rect = (x, y, w, h) => `<rect x="${x - grow}" y="${y - grow}" width="${w + 2 * grow}" height="${h + 2 * grow}" fill="${color}"/>`;
      return rect(from.x + 15, y1, bend - from.x - 15, 1) + rect(bend, Math.min(y1, y2), 1, Math.abs(y1 - y2) + 1) + rect(bend, y2, to.x + 15 - bend, 1);
    }).join("");
    tree.innerHTML = `<svg viewBox="0 0 234 113">${rects("#000", 1)}${rects("#fff", 0)}</svg>`;

    const frame = (a, tag = "span", props) =>
      el(tag, { className: `adv-node ${progress.advancements[a.id] ? "done" : ""}`, dataset: { frame: a.frame }, ...props }, itemIcon(a.icon));

    let tip = [];
    const hide = () => { tip.forEach((node) => node.remove()); tip = []; };
    const hover = (a) => {
      hide();
      const name = pick(a.title);
      const inner = Math.max(textWidth(name) + 29, 140);
      const lines = wrap(pick(a.text), inner);
      const width = Math.max(inner, ...lines.map(textWidth)) + 8;
      const height = 32 + lines.length * 9;
      const scale = guiPixel();
      // Places relative to the window. Its tree starts at 9, 18.
      const windowWidth = frameWindow.clientWidth / scale;
      const margin = (window.innerWidth / scale - windowWidth) / 2 - 2; // room beside the window
      let x = at(a).x + 9 - view.scrollLeft / scale;
      const y = at(a).y + 18;
      const left = x + width > windowWidth + margin && x + 32 - width >= -margin;
      const over = left ? 0 : x + width - windowWidth - margin;
      if (over > 0) { view.scrollLeft += over * scale; x = at(a).x + 9 - view.scrollLeft / scale; } // a narrow phone: move the tree instead
      const above = y + height > 138;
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
      frameWindow.append(...tip);
    };
    for (const a of ADVANCEMENTS) {
      const { x, y } = at(a);
      const node = frame(a, "button", { type: "button", ariaLabel: `${pick(a.title)}. ${pick(a.text)}` });
      Object.assign(node.style, { left: px(x + 3), top: px(y) });
      node.onpointerenter = (event) => { if (event.pointerType === "mouse") hover(a); };
      node.onfocus = node.onclick = () => hover(a);
      node.onpointerleave = (event) => { if (event.pointerType === "mouse") hide(); };
      tree.append(node);
    }
    view.onpointerdown = (event) => { if (!event.target.closest("button")) hide(); };
    view.ontouchmove = hide;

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
    const slots = isTouch() ? 2 : Math.min(5, Math.max(2, Math.floor(window.innerHeight / guiPixel() / 32) - 3));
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

  function award(id) {
    const a = earn(id);
    if (!a) return;
    const lines = wrap(pick(a.title), 125);
    const name = el("p", { className: "name", textContent: lines.join("\n") });
    if (lines.length > 1) name.style.top = px(15 - lines.length * 4.5);
    showToast(el("div", { className: `mc-toast ${lines.length > 1 ? "long" : ""}` },
      itemIcon(a.icon), el("p", { className: `kind ${a.frame}`, textContent: t(`toast.${a.frame}`) }), name), 5600, a.frame === "challenge" ? "challenge" : "toast");
    if (!atTitle && !isTouch()) { // a phone has no room to say it twice
      const [before, after] = t(`chat.${a.frame}`, t("chat.player")).split("%s");
      chat(before, el("span", { className: a.frame === "challenge" ? "purple" : "green", textContent: `[${pick(a.title)}]` }), after);
    }
    updateXp();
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

  function chat(...parts) {
    const line = el("p", { onanimationend: () => line.remove() }, ...parts);
    const log = $("#chat");
    log.append(line);
    const room = isTouch() ? 4 : 8;
    while (log.children.length > room) log.firstChild.remove();
  }

  function flash(node, time) {
    let timer = 0;
    return (text, stay = false) => {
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
    const node = $("#big-title"), room = window.innerWidth / guiPixel() - 12;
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

  function updateXp() {
    const level = sections.filter((id) => progress.sections.includes(id)).length;
    const seen = projects.filter(({ slug }) => progress.projects.includes(slug)).length;
    const share = (level + seen + Object.keys(progress.advancements).length) / (sections.length + projects.length + ADVANCEMENTS.length);
    $("#xp-level").textContent = level || "";
    $("#xp-fill").style.width = px(Math.min(182, Math.floor(share * 183)));
  }

  let hotbarItems = [];
  // items: [{ icon: item texture or a function that returns it, label() -> name, use() }]
  // tapped(index) runs on touch screens, where there is no selected slot to use.
  function buildHotbar(items, tapped) {
    hotbarItems = items;
    $("#hotbar").replaceChildren(...items.map((item, index) =>
      el("button", { type: "button", className: "slot", tabIndex: -1, onclick: () => tapped(index) }, el("span", { className: "item" }))));
    refreshHotbar();
  }
  function refreshHotbar() {
    [...$("#hotbar").children].forEach((slot, index) => {
      slot.ariaLabel = hotbarItems[index].label();
      const { icon } = hotbarItems[index];
      slot.firstChild.style.backgroundImage = texture(typeof icon === "function" ? icon() : icon);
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

  const playButton = $("#play-button");
  playButton.onclick = () => { click(); play(); };
  function worldState(text) {
    playButton.dataset.t = text;
    playButton.textContent = t(text);
    playButton.disabled = false;
  }
  $("#lang-button").onclick = () => { click(); setSetting("lang", settings.lang === "en" ? "ru" : "en"); };
  $("#resume-button").href = portfolio.resume;
  $("#resume-button").onclick = () => { click(); linkOpened(portfolio.resume); };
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
    $("#title-about").textContent = pick(portfolio.tagline);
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
  onSwitch("shaders", (mode) => { if (mode === "fancy") award("fancy"); if (mode === "fast") award("potato"); });
  document.fonts.load("8px Minecraft").then(pickSplash, () => {}); // splash widths need the font

  return {
    get screen() { return screen; },
    get atTitle() { return atTitle; },
    open, back, close, award, pageRead, openLink, linkOpened, setReading, chat, tutorial, showItemName, actionBar, title: bigTitle,
    buildHotbar, refreshHotbar, selectSlot, card, hideCard,
    get cardShown() { return cardNode.classList.contains("visible"); },
    worldReady() { worldState("menu.singleplayer"); },
    worldFailed() { worldState("title.failed"); playButton.onclick = () => window.location.reload(); }
  };
}
