import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message)); p.on("console",m=>{if(m.type()==="error"&&!m.text().includes("404"))errs.push(m.text());});
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(4000);
const info = await p.evaluate(()=>{ const v=window.__voxel; v.setDay(true); document.querySelector("#start-screen").hidden=true; const ls=document.querySelector("#loading-screen"); if(ls)ls.hidden=true; return { lanterns: v.lanternPositions().map(l=>l[3]) }; });
async function shoot(id, file, page){
  await p.evaluate(([id,page])=>{ const v=window.__voxel; const sp=v.importedInfo().spawn; v.camera.position.set(sp.x, sp.y+0.7, sp.z+0.8); v.camera.lookAt(sp.x, sp.y, sp.z-3); v.camera.updateProjectionMatrix(); v.openHologram(id); for(let i=0;i<(page||0);i++){} }, [id,page]);
  await p.waitForTimeout(450);
  await p.screenshot({path:`work/qa/${file}.png`});
}
await shoot("about","v35-about");
await shoot("experience","v35-exp");
await shoot("projects","v35-proj");
await p.screenshot({path:"work/qa/v35-scene.png"});
console.log(JSON.stringify({errs, info},null,2));
await b.close();
