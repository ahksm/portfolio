import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 900, height: 700 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message)); p.on("console",m=>{if(m.type()==="error")errs.push(m.text());});
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(1600);
await p.evaluate(() => {
  document.querySelector("#start-screen").hidden = true;
  const v = window.__voxel;
  // Projects lectern is at (0,-27), facing +z (toward hub). Stand just in front.
  v.camera.position.set(0, 1.9, -24.5);
  v.camera.lookAt(0, 1.1, -27);
  v.camera.updateProjectionMatrix();
});
await p.waitForTimeout(300);
await p.screenshot({ path: "work/qa/lectern.png" });
console.log(JSON.stringify({ errs }, null, 2));
await b.close();
