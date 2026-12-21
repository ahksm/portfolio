// The chat of the game: what has been said, the line to type into, and the list of suggestions
// over it. Whatever is said goes on the page as text, never as HTML. The commands are in
// commands.js; they reach the chat through its three hooks: complete, send and changed.
import { tooltip } from "./tooltip.js";

const KEPT = 100; // messages, like the game
const FADE = 1000;
const ROWS = 10; // suggestions shown at once

const el = (tag, props = {}, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };
export const span = (text, className = "") => el("span", { className, textContent: text });

/**
 * root: the element of the chat. textWidth(text) in GUI pixels. touch: a phone, where the chat
 * is a screen of its own above the keyboard. labels(): { title, close, send, edit }.
 */
export function createChat({ root, textWidth, touch, labels, click }) {
  const log = el("div", { className: "chat-log" });
  log.setAttribute("role", "log");
  log.setAttribute("aria-live", "polite");
  const list = el("div", { className: "chat-suggestions", id: "chat-suggestions", hidden: true });
  list.setAttribute("role", "listbox");
  const hint = el("div", { className: "chat-hint", hidden: true });
  const mirror = el("div", { className: "chat-mirror" });
  mirror.setAttribute("aria-hidden", "true"); // the same text as in the input, but in colours
  const input = el("input", { type: "text", maxLength: 256, autocomplete: "off", spellcheck: false, enterKeyHint: "send" });
  for (const [name, value] of Object.entries({ autocapitalize: "off", autocorrect: "off", role: "combobox", "aria-controls": "chat-suggestions", "aria-autocomplete": "list", "aria-expanded": "false" })) input.setAttribute(name, value);
  const sendButton = el("button", { type: "submit", className: "chat-send" });
  const form = el("form", { className: "chat-form", hidden: true }, el("div", { className: "chat-field" }, mirror, input), ...(touch ? [sendButton] : []));
  const title = el("h2"), leave = el("button", { type: "button", className: "chat-leave button icon-button", textContent: "X" });
  const head = el("header", { className: "chat-head", hidden: true }, leave, title);
  root.replaceChildren(head, log, list, hint, form);

  const chat = {
    get open() { return !form.hidden; },
    add, clear, show, close, escape, refocus: () => input.focus({ preventScroll: true }), history: [],
    // Hooks of whoever knows the commands.
    complete: (text) => ({ pieces: [{ text, colour: "" }], list: [], hints: [], start: 0 }),
    send() {},
    changed() {}
  };

  // ---------- What has been said ----------

  // Parts are strings or elements. Lines of the server have the game's grey bar at their left edge.
  function add(...parts) {
    if (parts.every((part) => part === null || part === undefined)) return; // nothing to say
    const line = el("p", {}, ...parts), atEnd = log.scrollTop + log.clientHeight > log.scrollHeight - 4;
    if (!/^[<*]/.test(line.textContent)) line.className = "system";
    const links = touch ? line.querySelectorAll(".chat-link") : [];
    if (links.length) line.classList.add("tappable");
    // A word is small for a finger: the whole line stands for the only link in it.
    if (links.length === 1) line.onclick = (event) => { if (chat.open && event.target !== links[0]) links[0].click(); };
    log.append(line);
    if (log.children.length > KEPT) log.firstChild.remove();
    if (atEnd || !chat.open) log.scrollTop = log.scrollHeight;
    const life = touch ? 7000 : 10000;
    setTimeout(() => line.classList.add("fading"), life - FADE);
    setTimeout(() => line.classList.add("old"), life);
    return line;
  }
  function clear() { log.replaceChildren(); }

  // ---------- Opening and closing ----------

  let past = 0, draft = ""; // the place in the history; what was typed before looking there
  function show(text = "") {
    if (chat.open) return;
    root.classList.add("open");
    document.body.classList.add("chatting");
    form.hidden = false;
    head.hidden = !touch;
    title.textContent = labels().title;
    leave.ariaLabel = labels().close; sendButton.ariaLabel = labels().send; input.ariaLabel = labels().edit;
    past = chat.history.length;
    put(text);
    if (navigator.virtualKeyboard && touch) navigator.virtualKeyboard.overlaysContent = true; // its size is told also in full screen
    place();
    chat.changed(true);
    input.focus({ preventScroll: true });
    log.scrollTop = log.scrollHeight;
  }
  // again: the game goes on. Not when another screen has come instead.
  function close(again = true) {
    if (!chat.open) return;
    form.hidden = head.hidden = true;
    root.classList.remove("open");
    document.body.classList.remove("chatting");
    if (navigator.virtualKeyboard && touch) navigator.virtualKeyboard.overlaysContent = false;
    hideList(); hint.hidden = true;
    tooltip.hide();
    input.blur();
    root.style.top = root.style.height = "";
    log.scrollTop = log.scrollHeight;
    chat.changed(false, again);
  }
  function escape() { if (list.hidden) close(); else { hideList(); allowed = false; } }
  leave.onclick = () => { click(); close(); };
  sendButton.onmousedown = (event) => event.preventDefault(); // the keyboard of a phone stays for the next line

  // On a phone the chat fills what the keyboard leaves free. Low (a phone on its side): no title, the cross goes
  // into the row of the line, so that the line, the cross and the last words stay above the keys.
  function place() {
    if (!touch || !chat.open) return;
    const view = window.visualViewport, keyboard = navigator.virtualKeyboard?.boundingRect.height ?? 0;
    const height = Math.min(view?.height ?? window.innerHeight, window.innerHeight - keyboard);
    root.style.top = `${view?.offsetTop ?? 0}px`;
    root.style.height = `${height}px`;
    root.classList.toggle("low", height < 300);
    root.classList.toggle("keyboard", window.innerHeight - height > 100); // the keys cover the home bar: no room is kept for it
    log.scrollTop = log.scrollHeight;
  }
  window.visualViewport?.addEventListener("resize", place);
  window.visualViewport?.addEventListener("scroll", place);
  navigator.virtualKeyboard?.addEventListener("geometrychange", place);

  // ---------- The line to type into ----------

  function put(text, from = text.length) {
    input.value = text;
    input.setSelectionRange(from, from);
    allowed = true;
    refresh();
  }
  input.oninput = () => { allowed = true; refresh(); };
  for (const event of ["select", "keyup", "click", "scroll"]) input.addEventListener(event, () => paint());
  document.addEventListener("selectionchange", () => { if (document.activeElement === input) paint(); });

  let pieces = [];
  function paint() {
    const cursor = input.selectionStart, atEnd = cursor === input.value.length && input.selectionEnd === cursor;
    const parts = pieces.map(({ text, colour }) => span(text, colour));
    if (atEnd && ghost()) parts.push(el("i", { className: "ghost", textContent: ghost() }));
    mirror.replaceChildren(...parts);
    // The cursor: an underscore at the end of the line, a thin line inside it.
    const caret = el("b", { className: atEnd ? "caret" : "caret thin", textContent: atEnd ? "_" : "" });
    if (input.selectionEnd === cursor) { caret.style.left = `calc(${textWidth(input.value.slice(0, cursor))} * var(--dot))`; mirror.append(caret); }
    mirror.style.transform = `translateX(${-input.scrollLeft}px)`;
  }

  // ---------- Suggestions ----------

  // base: the text the suggestions belong to; they replace what stands from `start` on.
  let allowed = true, options = [], chosen = 0, base = null, applied = false;
  function refresh(asked = false) {
    const text = input.value, cursor = input.selectionStart;
    const found = chat.complete(text, cursor, asked);
    pieces = found.pieces;
    if (found.list.length && (allowed || asked)) {
      options = found.list;
      base = { text: text.slice(0, cursor), rest: text.slice(cursor), start: found.start };
      chosen = 0; applied = false;
      drawList();
    } else hideList();
    hint.hidden = !list.hidden || !allowed || !(found.hints.length || found.mistake);
    if (!hint.hidden) {
      hint.replaceChildren(...(found.hints.length ? found.hints.slice(0, 5).map((line) => el("p", { className: "gray", textContent: line })) : [el("p", { className: "red", textContent: found.mistake })]));
      hint.style.setProperty("--x", textWidth(text.slice(0, found.start ?? 0)));
    }
    paint();
  }
  function drawList() {
    list.replaceChildren(...options.map((text, i) => {
      const row = el("button", { type: "button", tabIndex: -1, textContent: text, id: `chat-suggestion-${i}` });
      row.setAttribute("role", "option");
      row.onmousemove = () => { if (chosen !== i) pickRow(i, false); };
      row.onmousedown = (event) => event.preventDefault(); // the line keeps the focus, a phone its keyboard
      row.onclick = () => { pickRow(i); apply(); chat.refocus(); if (touch) { input.value += input.value.endsWith(" ") ? "" : " "; put(input.value); } };
      return row;
    }));
    list.hidden = false;
    // Not over the right edge: then it moves to the left, as in the game.
    const px = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--px"));
    list.style.setProperty("--x", Math.max(0, Math.min(textWidth(base.text.slice(0, base.start)), (window.innerWidth - list.offsetWidth) / px - 4)));
    input.setAttribute("aria-expanded", "true");
    list.scrollTop = list.scrollLeft = 0;
    list.onscroll();
    pickRow(0);
  }
  list.onscroll = () => { list.classList.toggle("above", list.scrollTop > 1); list.classList.toggle("below", list.scrollTop + list.clientHeight < list.scrollHeight - 1); };
  function hideList() { list.hidden = true; options = []; input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); }
  function pickRow(i, scroll = true) {
    chosen = (i + options.length) % options.length;
    [...list.children].forEach((row, n) => row.setAttribute("aria-selected", String(n === chosen)));
    input.setAttribute("aria-activedescendant", `chat-suggestion-${chosen}`);
    if (scroll && options.length) {
      const row = list.children[chosen];
      if (touch) row.scrollIntoView({ block: "nearest", inline: "nearest" });
      else { const h = row.offsetHeight, first = Math.round(list.scrollTop / h); list.scrollTop = (chosen < first ? chosen : chosen >= first + ROWS ? chosen - ROWS + 1 : first) * h; }
    }
    paint();
  }
  // What the chosen suggestion would add to the line.
  function ghost() {
    if (list.hidden || applied) return "";
    const typed = base.text.slice(base.start), option = options[chosen];
    return option.toLowerCase().startsWith(typed.toLowerCase()) ? option.slice(typed.length) : "";
  }
  function apply() {
    const text = base.text.slice(0, base.start) + options[chosen];
    input.value = text + base.rest;
    input.setSelectionRange(text.length, text.length);
    applied = true;
    pieces = chat.complete(input.value, text.length).pieces;
    input.scrollLeft = input.scrollWidth;
    paint();
  }

  input.onkeydown = (event) => {
    const { key } = event;
    if (event.isComposing) return;
    if (key === "Tab") {
      event.preventDefault();
      if (list.hidden) { refresh(true); if (!list.hidden) apply(); return; }
      if (applied) pickRow(chosen + (event.shiftKey ? -1 : 1));
      apply();
    } else if (key === "ArrowUp" || key === "ArrowDown") {
      event.preventDefault();
      const step = key === "ArrowUp" ? -1 : 1;
      if (!list.hidden) { pickRow(chosen + step); if (applied) apply(); return; }
      if (past === chat.history.length) draft = input.value;
      past = Math.max(0, Math.min(chat.history.length, past + step));
      put(chat.history[past] ?? draft);
      allowed = false; hideList(); hint.hidden = true; paint();
    } else if (key === "PageUp" || key === "PageDown") {
      event.preventDefault();
      log.scrollTop += (key === "PageUp" ? -1 : 1) * log.clientHeight;
    }
  };

  form.onsubmit = (event) => {
    event.preventDefault();
    const text = input.value.trim().replace(/\s+/g, " ");
    if (touch) click();
    if (text) {
      if (chat.history.at(-1) !== text) chat.history.push(text);
      past = chat.history.length; draft = "";
    }
    // On a phone there is something to read and to tap on afterwards, so the chat may stay.
    // In a talk it stays everywhere: an empty line or Esc ends it.
    const then = text ? chat.send(text) : "", stay = then === "talk" || (then === "stay" && touch);
    put("");
    if (!stay) close();
    else if (text.startsWith("/")) input.blur(); // a list to read and tap: the keyboard goes. After words it stays for the answer, on a phone on its side as well
  };
  // The wheel and a click beside the line: the one scrolls what was said, the other changes nothing.
  root.addEventListener("wheel", (event) => {
    if (list.contains(event.target)) { if (!touch) { event.preventDefault(); list.scrollTop += Math.sign(event.deltaY) * list.firstChild.offsetHeight; } return; }
    log.scrollTop += event.deltaY;
  }, { passive: false });
  root.addEventListener("mousedown", (event) => { if (chat.open && event.target !== input && !event.target.closest("button, [tabindex]")) { event.preventDefault(); chat.refocus(); } });

  // ---------- Pieces of a message that can be clicked while the chat is open ----------

  /** run(): what a click does; title: the text of the tooltip. */
  chat.piece = (text, { className = "", run, title = "" } = {}) => {
    const node = el("span", { className: `chat-link ${className}`, textContent: text, tabIndex: 0 });
    node.setAttribute("role", "button");
    if (title) {
      node.onmousemove = (event) => tooltip.show([{ text: title, colour: "white" }], { x: event.clientX, y: event.clientY });
      node.onmouseleave = () => tooltip.hide();
      node.onfocus = () => { if (node.matches(":focus-visible")) tooltip.show([{ text: title, colour: "white" }], node); };
      node.onblur = () => tooltip.hide();
    }
    node.onclick = () => { if (!chat.open) return; tooltip.hide(); run(); };
    node.onkeydown = (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); node.onclick(); } };
    return node;
  };
  // Puts a command into the line, for pieces that offer one.
  chat.offer = (text) => { if (chat.open) { put(text); chat.refocus(); } else show(text); };
  return chat;
}
