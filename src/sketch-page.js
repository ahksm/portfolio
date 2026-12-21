// The pictures in the owner's list of builds (/admin/builds, worker/panel.js): every row has an empty box with its plan, and
// here, in his browser, the builder's own code draws it (src/sketch.js). The Worker would spend about 20 ms of CPU on a
// sculpture, twice what a request may take on Workers Free; a phone does it without a sound. The boxes are drawn one at a time
// as they come near the screen, so that a page of 50 never holds the scrolling up. Bundled by work/build-site.mjs.
import { clean } from "./plan.js";
import { sketch } from "./sketch.js";

function draw(box) {
  let svg = null;
  try { const plan = clean(JSON.parse(box.dataset.plan)); svg = plan && sketch(plan); } catch { /* said below */ }
  box.removeAttribute("data-plan");
  // The picture is made of numbers and colours only, never of a visitor's words.
  if (svg) box.innerHTML = svg;
  else { box.textContent = "Картинка не получилась"; box.classList.add("muted"); }
}

const queue = [];
let drawing = false;
function next() {
  const box = queue.shift();
  if (!box) { drawing = false; return; }
  draw(box);
  setTimeout(next, 0);
}
const near = new IntersectionObserver((seen) => {
  for (const { isIntersecting, target } of seen) if (isIntersecting) { near.unobserve(target); queue.push(target); }
  if (queue.length && !drawing) { drawing = true; setTimeout(next, 0); }
}, { rootMargin: "600px 0px" });
for (const box of document.querySelectorAll(".sketch[data-plan]")) near.observe(box);
