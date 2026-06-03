import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
p.on("pageerror", e => errs.push("pageerror: " + e.message));
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(1800);
await p.evaluate(() => {
  const v = window.__voxel; if (v.setDay) v.setDay(true);
  const s = document.querySelector("#start-screen"); if (s) s.hidden = true;
  const ls = document.querySelector("#loading-screen"); if (ls) ls.hidden = true;
});
async function shot(name, cam, look) {
  await p.evaluate(([cam, look]) => {
    const v = window.__voxel;
    v.camera.position.set(cam[0], cam[1], cam[2]);
    v.camera.lookAt(look[0], look[1], look[2]);
    v.camera.updateProjectionMatrix();
  }, [cam, look]);
  await p.waitForTimeout(200);
  await p.screenshot({ path: `work/qa/jp2-${name}.png` });
}
// Pagoda (projects, north island center ~ (0,-30)) from SE above
await shot("pagoda-obl", [13, 11, -19], [0, 5, -32]);
// Skills hall (east island center (30,0)) from NE above, torii is to the west so not in view
await shot("hall-obl", [40, 9, -10], [30, 4, 0]);
// Hub from high oblique
await shot("hub-obl", [16, 16, 18], [0, 4, 0]);
console.log(JSON.stringify({ errs }, null, 2));
await b.close();
