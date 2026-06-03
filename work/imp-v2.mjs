import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message));
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(3200);
const dbg = await p.evaluate(()=>{ const v=window.__voxel; v.setDay(true); const s=document.querySelector("#start-screen");if(s)s.hidden=true;const ls=document.querySelector("#loading-screen");if(ls)ls.hidden=true; v.camera.far=900;v.camera.updateProjectionMatrix(); const sp=v.importedInfo().spawn; return sp?[+sp.x.toFixed(1),+sp.y.toFixed(1),+sp.z.toFixed(1)]:null; });
async function shot(name,cam,look){await p.evaluate(([cam,look])=>{const v=window.__voxel;v.camera.position.set(...cam);v.camera.lookAt(...look);v.camera.updateProjectionMatrix();},[cam,look]);await p.waitForTimeout(200);await p.screenshot({path:`work/qa/${name}.png`});}
// spawn POV: stand at spawn, look down at the well glass then horizontally
const sp = dbg || [1,54,4];
await shot("v2-spawn-down",[sp[0],sp[1],sp[2]],[sp[0]+0.1,sp[1]-12,sp[2]]);
await shot("v2-spawn-look",[sp[0],sp[1],sp[2]],[sp[0]+6,sp[1]-2,sp[2]+2]);
// panes: purple pane cluster centered ~ (-17,51,-22)
await shot("v2-panes",[-10,52,-22],[-17,51,-22]);
await shot("v2-panes2",[-17,53,-15],[-17,51,-22]);
console.log(JSON.stringify({errs,spawn:dbg},null,2));
await b.close();
