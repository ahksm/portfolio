import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message)); p.on("console",m=>{if(m.type()==="error")errs.push(m.text());});
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(3500);
const data = await p.evaluate(()=>{ const v=window.__voxel; v.setDay(true); const s=document.querySelector("#start-screen"); if(s)s.hidden=true; const ls=document.querySelector("#loading-screen"); if(ls)ls.hidden=true; v.camera.far=900; return { spawn:(()=>{const s=v.importedInfo().spawn;return [s.x,s.y,s.z];})(), lanterns:v.lanternPositions() }; });
const sp=data.spawn; const L=data.lanterns;
console.log(JSON.stringify({spawn:sp, lanterns:L, errs},null,2));
async function shotAt(name, cam, look){ await p.evaluate(([cam,look])=>{const v=window.__voxel;v.camera.position.set(cam[0],cam[1],cam[2]);v.camera.lookAt(look[0],look[1],look[2]);v.camera.updateProjectionMatrix();},[cam,look]); await p.waitForTimeout(200); await p.screenshot({path:`work/qa/${name}.png`}); }
// stand at spawn, look at first lantern
const l0 = L[0];
await shotAt("sp-look1",[sp[0],sp[1],sp[2]],[l0[0],l0[1],l0[2]]);
// pan to see ring: stand at spawn, look toward +x
await shotAt("sp-look2",[sp[0],sp[1],sp[2]],[sp[0]+3,sp[1]-0.3,sp[2]]);
// open projects hologram (anchors in front of current camera dir), then step back to view it
await p.evaluate(()=>{ const v=window.__voxel; v.camera.position.set(window.__voxel.importedInfo().spawn.x, window.__voxel.importedInfo().spawn.y, window.__voxel.importedInfo().spawn.z); v.camera.lookAt(v.camera.position.x, v.camera.position.y-0.2, v.camera.position.z-3); v.camera.updateProjectionMatrix(); v.openHologram("projects"); });
await p.waitForTimeout(400);
await p.screenshot({path:"work/qa/sp-holo.png"});
console.log("done");
await b.close();
