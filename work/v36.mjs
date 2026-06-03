import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message)); p.on("console",m=>{if(m.type()==="error"&&!m.text().includes("404"))errs.push(m.text());});
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(4000);
await p.evaluate(()=>{ const v=window.__voxel; v.setDay(true); document.querySelector("#start-screen").hidden=true; const ls=document.querySelector("#loading-screen"); if(ls)ls.hidden=true; });
const hb = await p.evaluate(()=> [...document.querySelectorAll("#hotbar .slot")].map(s=>({n:s.querySelector(".slot-number")?.textContent, glyph:s.querySelector(".slot-glyph")?.textContent, icon: !!s.querySelector(".item-icon")})));
// view spawn ring (lanterns + titles)
await p.evaluate(()=>{ const v=window.__voxel; const sp=v.importedInfo().spawn; v.camera.position.set(sp.x, sp.y, sp.z); v.camera.lookAt(sp.x+3, sp.y-0.4, sp.z+3); v.camera.updateProjectionMatrix(); });
await p.waitForTimeout(200); await p.screenshot({path:"work/qa/v36-ring.png"});
// project hologram
await p.evaluate(()=>{ const v=window.__voxel; const sp=v.importedInfo().spawn; v.camera.position.set(sp.x, sp.y+0.6, sp.z+0.8); v.camera.lookAt(sp.x, sp.y, sp.z-3); v.camera.updateProjectionMatrix(); v.openHologram("projects"); });
await p.waitForTimeout(500); await p.screenshot({path:"work/qa/v36-proj.png"});
console.log(JSON.stringify({errs, hotbar:hb},null,2));
await b.close();
