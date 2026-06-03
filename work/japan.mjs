import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
p.on("pageerror", e => errs.push("pageerror: " + e.message));
p.on("console", m => { if (m.type() === "error") errs.push("console: " + m.text()); });
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(1800);

const info = await p.evaluate(() => {
  const v = window.__voxel;
  if (v.setDay) v.setDay(true);
  // Hide overlays WITHOUT pointer-locking (lock would let physics override the camera).
  const s = document.querySelector("#start-screen"); if (s) s.hidden = true;
  const ls = document.querySelector("#loading-screen"); if (ls) ls.hidden = true;
  return { blocks: v.blockMap.size, interactables: v.interactables.length };
});

async function shot(name, fn) {
  await p.evaluate(fn);
  await p.waitForTimeout(250);
  await p.screenshot({ path: `work/qa/jp-${name}.png` });
}

// 1) Aerial of the whole world
await shot("aerial", () => {
  const v = window.__voxel;
  v.camera.position.set(0, 46, 0.01); v.camera.lookAt(0, 0, 0); v.camera.updateProjectionMatrix();
});
// 2) Hub torii + plaza, eye level looking north toward Projects pagoda
await shot("hub-north", () => {
  const v = window.__voxel;
  v.camera.position.set(0, 4, 12); v.camera.lookAt(0, 3, -20); v.camera.updateProjectionMatrix();
});
// 3) Projects pagoda close, from the bridge
await shot("pagoda", () => {
  const v = window.__voxel;
  v.camera.position.set(0, 4, -18); v.camera.lookAt(0, 5, -32); v.camera.updateProjectionMatrix();
});
// 4) A shrine hall (skills, east island)
await shot("hall", () => {
  const v = window.__voxel;
  v.camera.position.set(18, 4, 0); v.camera.lookAt(32, 4, 0); v.camera.updateProjectionMatrix();
});
// 5) Torii close-up + stone lanterns (north entrance)
await shot("torii", () => {
  const v = window.__voxel;
  v.camera.position.set(6, 3, -22); v.camera.lookAt(0, 4, -24); v.camera.updateProjectionMatrix();
});

console.log(JSON.stringify({ info, errs }, null, 2));
await b.close();
