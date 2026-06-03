import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message));
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(3500);
await p.evaluate(()=>{ const v=window.__voxel; v.setDay(true); const s=document.querySelector("#start-screen"); if(s)s.hidden=true; const ls=document.querySelector("#loading-screen"); if(ls)ls.hidden=true; v.camera.far=900; });
async function openAndShoot(id, file){
  await p.evaluate((id)=>{ const v=window.__voxel; const sp=v.importedInfo().spawn; v.camera.position.set(sp.x, sp.y, sp.z); v.camera.lookAt(sp.x, sp.y-0.1, sp.z-3); v.camera.updateProjectionMatrix(); v.openHologram(id); }, id);
  await p.waitForTimeout(500);
  // step back to view the panel (it anchored ~2.7 ahead, i.e. toward -z)
  await p.evaluate(()=>{ const v=window.__voxel; const sp=v.importedInfo().spawn; v.camera.position.set(sp.x, sp.y, sp.z+0.4); v.camera.lookAt(sp.x, sp.y-0.1, sp.z-3); v.camera.updateProjectionMatrix(); });
  await p.waitForTimeout(300);
  await p.screenshot({path:`work/qa/${file}.png`});
}
await openAndShoot("about","holo-about");
await openAndShoot("projects","holo-proj1");
// page to project 2
await p.evaluate(()=>window.__voxel && document.dispatchEvent(new Event("x")));
await p.evaluate(()=>{ window.dispatchEvent(new WheelEvent("wheel",{deltaY:120})); });
await p.waitForTimeout(300);
await p.screenshot({path:"work/qa/holo-proj2.png"});
console.log(JSON.stringify({errs},null,2));
await b.close();
