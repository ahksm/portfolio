import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
p.on("pageerror", e => errs.push("pageerror: " + e.message));
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(1800);
await p.evaluate(() => {
  const s = document.querySelector("#start-screen"); if (s) s.hidden = true;
  const ls = document.querySelector("#loading-screen"); if (ls) ls.hidden = true;
});
async function shot(name, day) {
  await p.evaluate((day) => {
    const v = window.__voxel;
    v.setDay(day);
    // First-person spawn POV: eyes at spawn, looking north through the torii.
    v.camera.position.set(0, 2.2, 5);
    v.camera.lookAt(0, 2.6, -10);
    v.camera.updateProjectionMatrix();
  }, day);
  await p.waitForTimeout(250);
  await p.screenshot({ path: `work/qa/jp3-${name}.png` });
}
await shot("spawn-day", true);
await shot("spawn-night", false);
console.log(JSON.stringify({ errs }, null, 2));
await b.close();
