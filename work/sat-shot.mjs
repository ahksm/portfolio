import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message)); p.on("console",m=>{if(m.type()==="error")errs.push(m.text());});
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(3200);
await p.evaluate(()=>{const v=window.__voxel;v.setDay(true);const s=document.querySelector("#start-screen");if(s)s.hidden=true;const ls=document.querySelector("#loading-screen");if(ls)ls.hidden=true;v.camera.far=900;v.camera.updateProjectionMatrix();});
async function aim(){await p.evaluate(()=>{const v=window.__voxel;v.camera.position.set(110,110,110);v.camera.lookAt(0,35,0);v.camera.updateProjectionMatrix();});}
await aim();
await p.evaluate(()=>window.__voxel.setSaturation(1.0,1.0)); await p.waitForTimeout(150); await p.screenshot({path:"work/qa/sat-off.png"});
await p.evaluate(()=>window.__voxel.setSaturation(1.32,1.03)); await p.waitForTimeout(150); await p.screenshot({path:"work/qa/sat-on.png"});
await p.evaluate(()=>window.__voxel.setSaturation(1.55,1.04)); await p.waitForTimeout(150); await p.screenshot({path:"work/qa/sat-high.png"});
console.log(JSON.stringify({errs},null,2));
await b.close();
