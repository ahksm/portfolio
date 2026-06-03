import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs=[]; p.on("pageerror",e=>errs.push("pageerror: "+e.message)); p.on("console",m=>{if(m.type()==="error")errs.push("err: "+m.text());});
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(3500);
const info = await p.evaluate(()=>{
  const v=window.__voxel; v.setDay(true);
  const s=document.querySelector("#start-screen"); if(s)s.hidden=true; const ls=document.querySelector("#loading-screen"); if(ls)ls.hidden=true;
  v.camera.far=900; v.camera.updateProjectionMatrix();
  let sprites=0; v.scene.traverse(o=>{ if(o.isSprite)sprites++; });
  const sp=v.importedInfo().spawn;
  return { sprites, spawn:[+sp.x.toFixed(1),+sp.y.toFixed(1),+sp.z.toFixed(1)] };
});
const sp = info.spawn;
async function shot(name,cam,look){await p.evaluate(([cam,look])=>{const v=window.__voxel;v.camera.position.set(cam[0],cam[1],cam[2]);v.camera.lookAt(look[0],look[1],look[2]);v.camera.updateProjectionMatrix();},[cam,look]);await p.waitForTimeout(250);await p.screenshot({path:`work/qa/${name}.png`});}
await shot("sp-ring",[sp[0]+5,sp[1]+1.5,sp[2]+5],[sp[0],sp[1],sp[2]]);
await shot("sp-ring2",[sp[0],sp[1]+0.5,sp[2]+6],[sp[0],sp[1]-0.5,sp[2]-3]);
// open a hologram by triggering nav slot for "projects" (slot index 1) then right-click via API: call travelToNav after selecting
await p.evaluate(()=>{ const v=window.__voxel; v.teleportToSection && v.teleportToSection("projects"); });
await p.waitForTimeout(400);
await p.evaluate(()=>{ const v=window.__voxel; const sp=v.importedInfo().spawn; v.camera.position.set(sp.x, sp.y, sp.z+0.1); v.camera.lookAt(sp.x, sp.y, sp.z-3); v.camera.updateProjectionMatrix(); });
await p.waitForTimeout(300);
await p.screenshot({path:"work/qa/sp-holo.png"});
console.log(JSON.stringify({errs, info},null,2));
await b.close();
