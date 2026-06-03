import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1000, height: 720 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message));
await p.goto("http://localhost:4173",{waitUntil:"networkidle"}); await p.waitForTimeout(2500);
await p.evaluate(()=>{ document.querySelector("#start-screen").hidden=true; window.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyT"})); });
await p.evaluate(()=>{ const v=window.__voxel; v.camera.position.set(0,9,18); v.camera.lookAt(0,0,-10); v.camera.updateProjectionMatrix(); });
await p.waitForTimeout(200); await p.screenshot({ path: "work/qa/tone-day.png" });
// nether (dark blocks)
await p.evaluate(()=>{ window.__voxel.loadDimension("nether"); const v=window.__voxel; v.camera.position.set(0,4,9); v.camera.lookAt(0,1,-3); v.camera.updateProjectionMatrix(); });
await p.waitForTimeout(200); await p.screenshot({ path: "work/qa/tone-nether.png" });
console.log(JSON.stringify({errs}, null, 2));
await b.close();
