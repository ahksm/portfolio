import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1100, height: 760 } });
const errs=[],nf=[]; p.on("pageerror",e=>errs.push(e.message)); p.on("console",m=>{if(m.type()==="error")errs.push(m.text());});
p.on("response",r=>{if(r.status()===404)nf.push(r.url().replace(/.*\/(assets|src)/,"$1"));});
await p.goto("http://localhost:4173",{waitUntil:"networkidle"}); await p.waitForTimeout(1900);
await p.evaluate(()=>{ document.querySelector("#start-screen").hidden=true; });
// open book
await p.evaluate(()=>{ window.__voxel.interactables.find(i=>i.prompt&&i.prompt.includes("Projects")).activate(); });
await p.waitForTimeout(300); await p.screenshot({ path: "work/qa/r11-book.png" });
await p.evaluate(()=>{ window.__voxel.interactables.find(i=>i.prompt&&i.prompt.includes("Projects")).activate(); }); // not toggle; close via Done
await p.evaluate(()=>{ document.querySelector("#book-done").click(); });
// force DAY via T key, screenshot world (portal panes + day sky + lighting)
await p.evaluate(()=>{ window.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyT"})); });
await p.waitForTimeout(200);
await p.evaluate(()=>{ const v=window.__voxel; v.camera.position.set(0,2.2,5); v.camera.lookAt(-4,2,-5); v.camera.updateProjectionMatrix(); });
await p.waitForTimeout(150); await p.screenshot({ path: "work/qa/r11-day-portal.png" });
const bg = await p.evaluate(()=>window.__voxel.scene.background.getHexString());
console.log(JSON.stringify({ bgAfterT: bg, errs, nf:[...new Set(nf)] }, null, 2));
await b.close();
