import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1100, height: 760 } });
const errs=[]; const notFound=[];
p.on("pageerror",e=>errs.push(e.message));
p.on("response", r => { if (r.status() === 404) notFound.push(r.url().replace(/.*\/assets/,"assets")); });
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(2000);
await p.evaluate(() => { document.querySelector("#start-screen").hidden = true; });
await p.waitForTimeout(200);
await p.screenshot({ path: "work/qa/baked-world.png" });
// front of projects lectern
await p.evaluate(() => { const v=window.__voxel; v.camera.position.set(0,1.9,-24.5); v.camera.lookAt(0,1.2,-27); v.camera.updateProjectionMatrix(); });
await p.waitForTimeout(200);
await p.screenshot({ path: "work/qa/baked-lectern.png" });
console.log(JSON.stringify({ errs, notFound: [...new Set(notFound)] }, null, 2));
await b.close();
