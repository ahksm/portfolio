import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1000, height: 720 } });
const errs=[],nf=[]; p.on("pageerror",e=>errs.push(e.message)); p.on("console",m=>{if(m.type()==="error")errs.push(m.text());});
p.on("response",r=>{if(r.status()===404)nf.push(r.url().replace(/.*\/(assets|src|node_modules)/,"$1"));});
await p.goto("http://localhost:4173",{waitUntil:"networkidle"}); await p.waitForTimeout(2300);
await p.evaluate(()=>{ document.querySelector("#start-screen").hidden=true; });
// NIGHT: stars + clouds backdrop, look up
await p.evaluate(()=>{ const v=window.__voxel; v.camera.position.set(0,3,6); v.camera.lookAt(0,18,-20); v.camera.updateProjectionMatrix(); });
await p.waitForTimeout(200); await p.screenshot({ path: "work/qa/r14-night-sky.png" });
// DAY clouds
await p.evaluate(()=>{ window.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyT"})); });
await p.waitForTimeout(300);
await p.evaluate(()=>{ const v=window.__voxel; v.camera.position.set(0,3,6); v.camera.lookAt(0,40,-30); v.camera.updateProjectionMatrix(); });
await p.waitForTimeout(200); await p.screenshot({ path: "work/qa/r14-day-clouds.png" });
// lectern book closeup (day)
await p.evaluate(()=>{ const v=window.__voxel; v.camera.position.set(0,1.95,-25.6); v.camera.lookAt(0,1.4,-27); v.camera.updateProjectionMatrix(); });
await p.waitForTimeout(150); await p.screenshot({ path: "work/qa/r14-book.png" });
// lever closeup
await p.evaluate(()=>{ const v=window.__voxel; v.camera.position.set(4.4,2.2,3.2); v.camera.lookAt(3,1.7,2); v.camera.updateProjectionMatrix(); });
await p.waitForTimeout(150); await p.screenshot({ path: "work/qa/r14-lever.png" });
console.log(JSON.stringify({ errs, nf:[...new Set(nf)] }, null, 2));
await b.close();
