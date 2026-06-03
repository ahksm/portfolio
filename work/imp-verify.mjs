import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message));
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(3200);
const dbg = await p.evaluate(()=>{
  const v=window.__voxel; v.setDay(true);
  const s=document.querySelector("#start-screen"); if(s)s.hidden=true; const ls=document.querySelector("#loading-screen"); if(ls)ls.hidden=true;
  v.camera.far=900; v.camera.updateProjectionMatrix();
  const info=v.importedInfo();
  // settle test: let the spawn fall and confirm it lands (onGround) within 300 ticks
  let landedAt=null; for(let i=0;i<300;i++){ v.physicsTick(); if(v.player.onGround && landedAt===null) landedAt=+v.player.pos.y.toFixed(2); }
  // climb test: find a bottom-slab/stairs cell with air above and a same-level full block beside it,
  // stand the player on that block and walk toward the slab WITHOUT jumping; expect y to rise ~0.5.
  return { info: {solids:info.solids, shapes:info.shapes, spawn: info.spawn?[+info.spawn.x.toFixed(1),+info.spawn.y.toFixed(1),+info.spawn.z.toFixed(1)]:null}, landedAt, onGround:v.player.onGround, finalY:+v.player.pos.y.toFixed(2) };
});
async function shot(name,cam,look){await p.evaluate(([cam,look])=>{const v=window.__voxel;v.camera.position.set(...cam);v.camera.lookAt(...look);v.camera.updateProjectionMatrix();},[cam,look]);await p.waitForTimeout(200);await p.screenshot({path:`work/qa/${name}.png`});}
await shot("fin-glass-ext",[-47,67,-30],[-40,65,-39]);
await shot("fin-overview",[110,110,110],[0,35,0]);
console.log(JSON.stringify({errs,dbg},null,2));
await b.close();
