import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1100, height: 760 } });
const errs=[],nf=[]; p.on("pageerror",e=>errs.push(e.message)); p.on("console",m=>{if(m.type()==="error")errs.push(m.text());});
p.on("response",r=>{if(r.status()===404)nf.push(r.url().replace(/.*\/(assets|src|node_modules)/,"$1"));});
await p.goto("http://localhost:4173",{waitUntil:"networkidle"}); await p.waitForTimeout(2300);
const t0 = await p.evaluate(()=>({night: window.__voxel ? undefined : null}));
await p.evaluate(()=>{ document.querySelector("#start-screen").hidden=true; });
// NIGHT view: look along the south bridge (lanterns at ~z 8..24) to see surroundings lit
await p.evaluate(()=>{ const v=window.__voxel; v.camera.position.set(0,3,20); v.camera.lookAt(0,1,8); v.camera.updateProjectionMatrix(); });
await p.waitForTimeout(200); await p.screenshot({ path: "work/qa/r13-night.png" });
// DAY
await p.evaluate(()=>{ window.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyT"})); });
await p.waitForTimeout(300);
await p.evaluate(()=>{ const v=window.__voxel; v.camera.position.set(0,8,16); v.camera.lookAt(0,0,-4); v.camera.updateProjectionMatrix(); });
await p.waitForTimeout(200); await p.screenshot({ path: "work/qa/r13-day.png" });
console.log(JSON.stringify({ errs, nf:[...new Set(nf)] }, null, 2));
await b.close();
