import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1000, height: 720 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message));
await p.goto("http://localhost:4173",{waitUntil:"networkidle"}); await p.waitForTimeout(2500);
await p.evaluate(()=>{ document.querySelector("#start-screen").hidden=true; window.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyT"})); }); // day
await p.evaluate(()=>{ const v=window.__voxel; v.camera.position.set(8,4,8); v.camera.lookAt(0,1,0); v.camera.updateProjectionMatrix(); });
await p.waitForTimeout(200); await p.screenshot({ path: "work/qa/glow-day.png" });
await p.evaluate(()=>{ window.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyT"})); }); // night
await p.waitForTimeout(250);
await p.evaluate(()=>{ const v=window.__voxel; v.camera.position.set(0,3,18); v.camera.lookAt(0,1,8); v.camera.updateProjectionMatrix(); });
await p.waitForTimeout(200); await p.screenshot({ path: "work/qa/glow-night.png" });
console.log(JSON.stringify({errs}, null, 2));
await b.close();
