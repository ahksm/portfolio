// The strip at the left: a word that turns into pixels and comes out of them as the next one. Drawn on a small canvas in the
// face of the page; whoever listens to the page gets the words as text.
export function makeStrip(node, { calm }) {
  const canvas = document.createElement("canvas"), said = document.createElement("span");
  canvas.setAttribute("aria-hidden", "true"); said.className = "st-said";
  node.append(canvas, said);
  const pen = canvas.getContext("2d"), scratch = document.createElement("canvas"), small = scratch.getContext("2d");
  let words = [], n = 0, timer = 0, wide = 1, high = 1, ratio = 1, font = "", frame = 0;
  function size() {
    const style = getComputedStyle(node);
    ratio = Math.min(2, devicePixelRatio || 1);
    font = `${style.fontWeight} ${parseFloat(style.fontSize) * ratio}px ${style.fontFamily}`;
    pen.font = font; if ("letterSpacing" in pen) pen.letterSpacing = `${-0.03 * parseFloat(style.fontSize) * ratio}px`;
    wide = Math.ceil(Math.max(1, ...words.map((word) => pen.measureText(word).width)) + 4 * ratio); high = Math.ceil(parseFloat(style.fontSize) * 1.3 * ratio);
    canvas.width = scratch.width = wide; canvas.height = scratch.height = high;
    canvas.style.width = `${wide / ratio}px`; canvas.style.height = `${high / ratio}px`;
  }
  // rough: 0 is clear, 1 is nearly nothing but a few squares
  function draw(word, rough) {
    pen.clearRect(0, 0, wide, high);
    const paint = (to, k) => { to.font = font; if ("letterSpacing" in to) to.letterSpacing = pen.letterSpacing || `${-0.03 * parseFloat(font.split(" ")[1])}px`; to.fillStyle = "#fff"; to.textBaseline = "middle"; to.setTransform(k, 0, 0, k, 0, 0); to.fillText(word, 0, high / 2); to.setTransform(1, 0, 0, 1, 0, 0); };
    if (rough <= 0) { paint(pen, 1); return; }
    const cell = Math.round((2 + rough * 10) * ratio), w = Math.ceil(wide / cell), h = Math.ceil(high / cell);
    small.clearRect(0, 0, w, h); small.save(); paint(small, 1 / cell); small.restore();
    const { data } = small.getImageData(0, 0, w, h);
    pen.fillStyle = "#fff";
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if (data[(y * w + x) * 4 + 3] / 255 > 0.16 + rough * 0.5 * Math.random()) pen.fillRect(x * cell, y * cell, cell, cell);
  }
  function to(next) {
    const was = words[n] ?? ""; n = next; said.textContent = words.join(", ");
    if (calm) { draw(words[n], 0); return; }
    let step = 0; clearInterval(frame);
    frame = setInterval(() => { step += 1; if (step > 10) { clearInterval(frame); draw(words[n], 0); } else draw(step < 5 ? was : words[n], step < 5 ? step / 5 : 1 - (step - 5) / 6); }, 55);
  }
  const start = () => { clearInterval(timer); if (words.length > 1) timer = setInterval(() => { if (!document.hidden && node.offsetParent) to((n + 1) % words.length); }, 3600); };
  return {
    set(list) { words = list ?? []; n = 0; clearInterval(frame); if (!words.length) { clearInterval(timer); pen.clearRect(0, 0, wide, high); said.textContent = ""; return; } size(); to(0); start(); },
    size() { if (words.length) { size(); draw(words[n], 0); } },
    dispose() { clearInterval(timer); clearInterval(frame); }
  };
}
