import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1100, height: 760 } });
const errs=[],nf=[]; p.on("pageerror",e=>errs.push(e.message)); p.on("console",m=>{if(m.type()==="error")errs.push(m.text());});
p.on("response",r=>{if(r.status()===404)nf.push(r.url().replace(/.*\/assets/,"assets"));});
await p.goto("http://localhost:4173",{waitUntil:"networkidle"}); await p.waitForTimeout(1800);
await p.evaluate(()=>{ document.querySelector("#start-screen").hidden=true; const v=window.__voxel; v.teleportToSection("projects"); v.camera.position.set(0,2.0,-23); v.camera.lookAt(0,1.2,-27); v.camera.updateProjectionMatrix(); });
await p.waitForTimeout(200);
await p.screenshot({ path: "work/qa/fix-lectern.png" });
// open book
await p.evaluate(()=>{ window.__voxel.interactables.find(i=>i.prompt&&i.prompt.includes("Projects")).activate(); });
await p.waitForTimeout(300);
await p.screenshot({ path: "work/qa/fix-book.png" });
console.log(JSON.stringify({ errs, nf:[...new Set(nf)] }, null, 2));
await b.close();
