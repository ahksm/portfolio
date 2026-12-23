// The words at the edges of the window: whose page it is and the time in his city, the sections, the way to the island, the
// strip at the left, the list of what turns round him, the year, the language, the way to the plain page, "Zero gravity".
// Everything that can be pressed is a link or a button, in the order of the window, so Tab goes through it as the eye does.
import { makeStrip } from "./strip.js";

const el = (tag, props = {}, ...children) => { const { data, attrs, ...rest } = props, node = Object.assign(document.createElement(tag), rest); for (const [key, value] of Object.entries(attrs ?? {})) node.setAttribute(key, value); node.append(...children.filter((child) => child != null)); return node; };
export { el };

// say: the words of this page's language (stageData in work/simple-site.mjs)
export function makeWords(root, { say, lang, sections, face, calm, on }) {
  const mark = el("canvas", { className: "st-face", width: 8, height: 8, attrs: { "aria-hidden": "true" } });
  const pen = mark.getContext("2d"), pixels = pen.createImageData(8, 8);
  for (let y = 0; y < 8; y += 1) for (let x = 0; x < 8; x += 1) for (let k = 0; k < 4; k += 1) pixels.data[(y * 8 + x) * 4 + k] = face[((8 + y) * 64 + 8 + x) * 4 + k]; // his face, out of the skin
  pen.putImageData(pixels, 0, 0);

  const time = el("b"), clock = el("p", { className: "st-time" }, `${say.city} `, time);
  const list = el("a", { className: "st-list", href: "#top", textContent: say.asList, title: say.asListLong, onclick: (event) => { event.preventDefault(); on.list(); } });
  const links = new Map(sections.map((id) => [id, el("a", { href: `#${id}`, textContent: say.sections[id], onclick: (event) => { event.preventDefault(); on.section(id); } })]));
  const owner = el("p", { className: "st-name" }), label = el("p", { className: "st-strip-label" }), strip = el("div", { className: "st-strip-word" }), changing = el("div", { className: "st-strip", hidden: true }, owner, label, strip);
  // For whoever listens: whose page it is, which section, and what has just come to the front.
  const section = el("h2", { className: "st-said" }), told = el("p", { className: "st-said", attrs: { role: "status" } });
  const items = el("ol"), more = el("button", { type: "button", className: "st-more", attrs: { "aria-expanded": "false" } }), panel = el("nav", { className: "st-items" }, more, items);
  const zero = el("button", { type: "button", className: "st-zero", attrs: { role: "switch", "aria-checked": "false" } }, el("span", { textContent: say.zero }), el("i", { attrs: { "aria-hidden": "true" } }));
  zero.addEventListener("click", () => on.zero());
  for (const [name, show] of [["pointerenter", true], ["focus", true], ["pointerleave", false], ["blur", false]]) zero.addEventListener(name, (event) => { if (!show || event.pointerType === "mouse" || (name === "focus" && zero.matches(":focus-visible"))) on.peek(show); }); // a finger has nothing to hover with

  // After a full turn it names the next section, so that nobody who only scrolls stays in the first one for ever.
  const following = el("b"), nextSays = el("span"), next = el("button", { type: "button", className: "st-next", hidden: true, onclick: () => on.next() }, nextSays, " ", following);
  const play = el("a", { className: "st-play", href: "/", attrs: { "aria-label": say.playLong } }, el("span", { className: "st-block", attrs: { "aria-hidden": "true" } }), el("span", { textContent: say.play }));
  const words = el("div", { className: "st-words" }, el("h1", { className: "st-said", textContent: say.owner }),
    el("a", { className: "st-mark", href: "#projects", attrs: { "aria-label": say.home }, onclick: (event) => { event.preventDefault(); on.section("projects"); } }, "akasymov"), clock,
    el("nav", { className: "st-nav", attrs: { "aria-label": say.sectionsLabel } }, ...links.values()), play,
    section, changing, panel, next,
    el("div", { className: "st-foot" }, el("p", { className: "st-year", textContent: `${new Date().getFullYear()} © ${say.owner}` }), list, el("a", { className: "st-lang", href: say.otherPage, hreflang: say.otherLang, lang: say.otherLang, textContent: say.other, onclick() { this.href = `${say.otherPage}${location.hash}`; } })),
    zero, told);
  root.append(mark, words);

  const run = makeStrip(strip, { calm });
  const tick = () => { const now = new Date(Date.now() + 5 * 3600e3).toISOString().slice(11, 16); if (time.textContent !== now) time.textContent = now; }; // Tashkent, UTC+5 all year
  tick(); const clockwork = setInterval(tick, 5000);

  // On a phone the list hides behind one button that says what is in front of him now.
  const open = (yes) => { more.setAttribute("aria-expanded", String(yes)); panel.classList.toggle("unfolded", yes); };
  more.addEventListener("click", () => open(more.getAttribute("aria-expanded") !== "true"));
  // Whatever is touched beside the open list only closes it.
  const beside = (event) => { if (panel.classList.contains("unfolded") && !panel.contains(event.target)) { event.stopPropagation(); open(false); } };
  root.addEventListener("pointerdown", beside, true);
  panel.addEventListener("keydown", (event) => { if (event.key === "Escape" && panel.classList.contains("unfolded")) { event.stopPropagation(); open(false); more.focus(); } });
  let rows = [], current = -1;

  let own = [];
  return {
    links, zero, more, strip: changing, list: items,
    say(text) { told.textContent = text; },
    // How far the words at the upper edge go in from both sides, in shares of the window: behind them the mist is thick.
    edges() {
      const wide = root.clientWidth || 1, from = root.getBoundingClientRect().left, [last] = [clock, words.querySelector(".st-mark")].filter((node) => node.offsetWidth), nav = words.querySelector(".st-nav");
      return root.classList.contains("thin") || !last ? [1, 0] : [(last.getBoundingClientRect().right - from) / wide, (nav.getBoundingClientRect().left - from) / wide];
    },
    // What a section says: { strip: { name, label, words }, listLabel, list: [name] }; pick(i) when a row is pressed; nodes: words of
    // its own, class st-own, that it puts in their place itself. They stand between the strip and the list, for Tab too.
    show(id, { strip: said, listLabel, list: names = [] }, pick, nodes = []) {
      for (const node of own) node.remove();
      own = nodes; panel.before(...own); next.hidden = true; root.classList.toggle("nolist", !names.length);
      for (const [key, link] of links) { if (key === id) link.setAttribute("aria-current", "true"); else link.removeAttribute("aria-current"); }
      section.textContent = say.sections[id]; changing.hidden = !said; owner.textContent = said?.name ?? ""; label.textContent = said?.label ?? ""; run.set(said?.words);
      rows = names.map((name, i) => el("button", { type: "button", onclick: () => { open(false); pick(i); } }, name));
      items.replaceChildren(...rows.map((row, i) => { const li = el("li", {}, row); li.style.setProperty("--n", i); return li; }));
      panel.hidden = !names.length; panel.setAttribute("aria-label", listLabel ?? ""); current = -1; open(false);
    },
    mark(i) {
      if (i === current || !rows[i]) return;
      rows[current]?.removeAttribute("aria-current"); current = i; rows[i].setAttribute("aria-current", "true"); more.textContent = rows[i].textContent;
    },
    after(id) { nextSays.textContent = id === sections[0] ? say.first : say.after; following.textContent = say.sections[id]; next.hidden = false; },
    weightless(yes) { zero.setAttribute("aria-checked", String(yes)); },
    row: (i) => rows[i],
    size: () => run.size(),
    dispose() { clearInterval(clockwork); root.removeEventListener("pointerdown", beside, true); run.dispose(); }
  };
}
