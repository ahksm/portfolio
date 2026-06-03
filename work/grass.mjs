import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1000, height: 720 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message)); p.on("console",m=>{if(m.type()==="error")errs.push(m.text());});
await p.goto("http://localhost:4173",{waitUntil:"networkidle"}); await p.waitForTimeout(2500);
await p.evaluate(()=>{ document.querySelector("#start-screen").hidden=true; window.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyT"})); });
// close-up of hub grass edge: look at the island rim so top + side show
await p.evaluate(()=>{ const v=window.__voxel; v.camera.position.set(6,2.2,9); v.camera.lookAt(0,-0.5,2); v.camera.updateProjectionMatrix(); });
await p.waitForTimeout(200); await p.screenshot({ path: "work/qa/grass-edge.png" });
// wide day view (texture sharpness at distance)
await p.evaluate(()=>{ const v=window.__voxel; v.camera.position.set(0,9,18); v.camera.lookAt(0,0,-10); v.camera.updateProjectionMatrix(); });
await p.waitForTimeout(200); await p.screenshot({ path: "work/qa/day-wide.png" });
console.log(JSON.stringify({errs}, null, 2));
await b.close();
