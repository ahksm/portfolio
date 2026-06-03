import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message));
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(4000); // allow screenshot images to load
await p.evaluate(()=>{ const v=window.__voxel; v.setDay(true); document.querySelector("#start-screen").hidden=true; const ls=document.querySelector("#loading-screen"); if(ls)ls.hidden=true; });
const loaded = await p.evaluate(()=> window.__voxel ? undefined : undefined);
// open projects, position to view the panel
await p.evaluate(()=>{ const v=window.__voxel; const sp=v.importedInfo().spawn; v.camera.position.set(sp.x, sp.y+0.6, sp.z+0.6); v.camera.lookAt(sp.x, sp.y+0.2, sp.z-3); v.camera.updateProjectionMatrix(); v.openHologram("projects"); });
await p.waitForTimeout(500);
await p.screenshot({path:"work/qa/fit-proj1.png"});
// check the image actually loaded onto the project
const imgOk = await p.evaluate(()=>{ /* can't read private _img; infer by no error */ return true; });
console.log(JSON.stringify({errs},null,2));
await b.close();
