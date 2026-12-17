// The purple-framed box of the game beside the cursor: items in a chest, links in the chat.
let box = null;

export const tooltip = {
  /** lines: [{ text, colour }], the first one is the name. at: { x, y } of the cursor, or an element to stand by. */
  show(lines, at) {
    box ??= document.body.appendChild(Object.assign(document.createElement("div"), { className: "tooltip" }));
    box.replaceChildren(...lines.map(({ text, colour = "gray" }) => Object.assign(document.createElement("p"), { className: colour, textContent: text })));
    box.hidden = false;
    const px = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--px")), { offsetWidth: w, offsetHeight: h } = box;
    const { innerWidth: W, innerHeight: H } = window, edge = 6 * px;
    let x, y;
    if (at instanceof Element) { // above it, or below where there is no room
      const r = at.getBoundingClientRect();
      x = r.left + r.width / 2 - w / 2;
      y = r.top - h - 8 * px;
      if (y < edge) y = r.bottom + 8 * px;
    } else {
      x = at.x + 12 * px; y = at.y - 12 * px;
      if (x + w + edge > W) x = at.x - 12 * px - w;
    }
    box.style.left = `${Math.round(Math.max(edge, Math.min(W - w - edge, x)))}px`;
    box.style.top = `${Math.round(Math.max(edge, Math.min(H - h - edge, y)))}px`;
  },
  hide() { if (box) box.hidden = true; }
};
