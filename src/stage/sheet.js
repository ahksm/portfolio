// A project opened as a big sheet over the blurred stage. Left: what it is, the facts, the links; right: its pictures, which
// scroll. Every word and picture comes from the project's place in the plain page (work/simple-site.mjs), nothing is said twice.
import { el } from "./words.js";

const ICON = { close: "M4 4l8 8M12 4l-8 8", back: "M10 3 5 8l5 5", on: "M6 3l5 5-5 5" };
const icon = (name) => { const box = document.createElement("span"); box.className = "st-icon"; box.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="${ICON[name]}" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`; return box; };

// photo(slug): a picture of its house, or null; on.close(), on.go(slug)
export function makeSheet(root, { say, data, photo, on }) {
  const order = data.projects.map(({ slug }) => slug);
  const box = el("div", { className: "st-sheet", hidden: true, attrs: { role: "dialog", "aria-modal": "true", "aria-labelledby": "st-sheet-title" } });
  const veil = el("div", { className: "st-veil", hidden: true, onclick: () => on.close() });
  root.append(veil, box);
  let slug = null, back = null, asked = 0;

  function fill(id) {
    const from = document.getElementById(id), at = order.indexOf(id), find = (name) => from.querySelector(name);
    const title = find(".case-title").cloneNode(true), was = title.querySelector(".was"); was?.remove(); title.removeAttribute("id");
    const words = (name) => find(name)?.textContent.trim() ?? "";
    const stack = find(".case-stack"), stackName = stack?.querySelector(".label")?.textContent, stackText = stack ? stack.textContent.replace(stackName, "").trim() : "";
    const facts = [[say.role, words(".case-role")], [stackName, stackText], [say.was, was?.textContent]].filter(([, value]) => value);
    const links = [...from.querySelectorAll(".case-links a")].map((link) => { const copy = link.cloneNode(true); if (/^https?:/.test(copy.getAttribute("href"))) copy.target = "_blank"; copy.className = copy.classList.contains("pix") ? "st-door" : "st-link"; return copy; });
    const close = el("button", { type: "button", className: "st-round st-close", attrs: { "aria-label": say.close }, onclick: () => on.close() }, icon("close"));
    const step = (n, name, label) => el("button", { type: "button", className: "st-round", attrs: { "aria-label": label }, onclick: () => on.go(order[(at + n + order.length) % order.length]) }, icon(name));
    const left = el("div", { className: "st-sheet-text" },
      el("div", { className: "st-sheet-bar" }, close, el("p", { className: "st-sheet-count", textContent: `${at + 1} / ${order.length}` }), step(-1, "back", say.previous), step(1, "on", say.next)),
      el("h2", { id: "st-sheet-title", tabIndex: -1, textContent: title.textContent.trim() }), el("p", { className: "st-sheet-one", textContent: words(".case-one") }), el("p", { className: "st-sheet-blurb", textContent: words(".case-blurb") }),
      el("p", { className: "st-sheet-links" }, ...links),
      el("dl", {}, ...facts.map(([name, value]) => el("div", {}, el("dt", { textContent: name }), el("dd", { textContent: value })))));
    const pictures = [...from.querySelectorAll(".shot")].map((shot) => {
      const figure = el("figure", {}), img = shot.querySelector("img");
      if (img) { const copy = img.cloneNode(); copy.loading = "eager"; copy.sizes = "(max-width: 760px) 100vw, 58vw"; copy.className = ""; const seen = () => figure.classList.add("in"); copy.addEventListener("load", seen); if (copy.complete) seen(); figure.append(copy); }
      const said = [shot.querySelector("figcaption")?.textContent, shot.querySelector(".stamp")?.textContent].filter(Boolean).join(" · ");
      if (said) figure.append(el("figcaption", { textContent: said }));
      return figure;
    });
    const right = el("div", { className: "st-sheet-pictures", tabIndex: 0, attrs: { role: "group", "aria-label": say.pictures } }, ...pictures);
    for (const place of data.projects[at].places ?? []) {
      const figure = el("figure", {}, el("img", { src: place.src, width: 960, height: 640, alt: place.alt, loading: "lazy", decoding: "async" }), el("figcaption", { textContent: say.onIsland }));
      figure.classList.add("in"); right.append(figure);
    }
    box.replaceChildren(left, right);
    const turn = ++asked, door = links.find((link) => link.className === "st-door");
    photo(id)?.then((canvas) => {
      if (turn !== asked || !canvas) return;
      canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", `${title.textContent.trim()}: ${say.house}`);
      const figure = el("figure", { className: "st-photo in" }, canvas, el("figcaption", { textContent: say.house }));
      if (door) { const link = door.cloneNode(true); link.className = "st-door"; figure.append(link); }
      pictures[0]?.after(figure);
    }).catch(() => {});
  }

  // Tab stays inside while it is open.
  box.addEventListener("keydown", (event) => {
    if (event.key === "Escape") { event.stopPropagation(); on.close(); return; }
    if (event.key !== "Tab") return;
    const all = [...box.querySelectorAll("a[href], button, [tabindex='0']")].filter((node) => node.offsetParent), first = all[0], last = all.at(-1);
    if (event.shiftKey && (document.activeElement === first || document.activeElement.id === "st-sheet-title")) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });

  return {
    get open() { return slug; },
    show(id, focus) {
      if (!slug) back = focus ?? (document.activeElement === document.body ? null : document.activeElement);
      const fresh = !slug; slug = id; fill(id);
      box.hidden = veil.hidden = false; box.scrollTop = 0;
      if (fresh) { box.classList.remove("in"); veil.classList.remove("in"); void box.offsetWidth; }
      box.classList.add("in"); veil.classList.add("in");
      box.querySelector("h2").focus({ preventScroll: true });
    },
    hide() {
      if (!slug) return;
      slug = null; asked += 1; box.classList.remove("in"); veil.classList.remove("in");
      setTimeout(() => { if (!slug) { box.hidden = veil.hidden = true; box.replaceChildren(); } }, 450);
      const to = back?.isConnected ? back : null; back = null;
      if (to) to.focus({ preventScroll: true }); else document.activeElement?.blur();
    }
  };
}
