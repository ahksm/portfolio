import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message)); p.on("console",m=>{const t=m.text();if(t.includes("glass colours"))errs.push(t);if(m.type()==="error")errs.push("ERR:"+t);});
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(3000);
await p.evaluate(()=>{const v=window.__voxel;v.setDay(true);const s=document.querySelector("#start-screen");if(s)s.hidden=true;const ls=document.querySelector("#loading-screen");if(ls)ls.hidden=true;v.camera.far=900;v.camera.updateProjectionMatrix();});
async function shot(name,cam,look){await p.evaluate(([cam,look])=>{const v=window.__voxel;v.camera.position.set(...cam);v.camera.lookAt(...look);v.camera.updateProjectionMatrix();},[cam,look]);await p.waitForTimeout(200);await p.screenshot({path:`work/qa/${name}.png`});}
// the well centre is world (-72,-10) -> centered (1, *, 4). Glass discs y(centered)=21..55.
await shot("imp-well-side",[1,40,30],[1,38,4]);   // look at the glass column from the side
await shot("imp-well-down",[1,60,4.5],[1,30,4]);  // look down the well
await shot("imp-overview",[110,110,110],[0,35,0]);// whole build still good
// physics: stand the player on a slab/stair area & on flat, ensure stable; also walk-through flowers tested via collide flag
const phys = await p.evaluate(()=>{ const v=window.__voxel; const start={x:v.player.pos.x,y:v.player.pos.y,z:v.player.pos.z}; for(let i=0;i<40;i++)v.physicsTick(); return {start,after:{x:+v.player.pos.x.toFixed(2),y:+v.player.pos.y.toFixed(2),z:+v.player.pos.z.toFixed(2)},onGround:v.player.onGround, importedSolids: v.importedSolidsSize? v.importedSolidsSize():undefined}; });
console.log(JSON.stringify({errs,phys},null,2));
await b.close();
