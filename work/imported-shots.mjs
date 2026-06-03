import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
p.on("pageerror", e => errs.push("pageerror: " + e.message));
p.on("console", m => { const t = m.text(); if (t.includes("imported world") || m.type() === "error") errs.push(m.type() + ": " + t); });
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(3000);
const info = await p.evaluate(() => {
  const v = window.__voxel;
  if (v.setDay) v.setDay(true);
  const s = document.querySelector("#start-screen"); if (s) s.hidden = true;
  const ls = document.querySelector("#loading-screen"); if (ls) ls.hidden = true;
  v.camera.far = 800; v.camera.updateProjectionMatrix();
  return { blocks: v.blockMap.size, scene: v.scene.children.length };
});
async function shot(name, cam, look) {
  await p.evaluate(([cam, look]) => {
    const v = window.__voxel;
    v.camera.position.set(cam[0], cam[1], cam[2]);
    v.camera.lookAt(look[0], look[1], look[2]);
    v.camera.updateProjectionMatrix();
  }, [cam, look]);
  await p.waitForTimeout(250);
  await p.screenshot({ path: `work/qa/imp-${name}.png` });
}
await shot("aerial", [0, 170, 1], [0, 30, 0]);
await shot("obl-high", [110, 110, 110], [0, 35, 0]);
await shot("obl-low", [70, 45, 70], [0, 30, 0]);
await shot("side", [0, 40, 120], [0, 30, 0]);
await shot("ground", [30, 12, 30], [-5, 14, -5]);
console.log(JSON.stringify({ info, errs }, null, 2));
await b.close();
