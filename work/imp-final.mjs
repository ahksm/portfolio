import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message));
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(3200);
await p.evaluate(()=>{const v=window.__voxel;v.setDay(true);const s=document.querySelector("#start-screen");if(s)s.hidden=true;const ls=document.querySelector("#loading-screen");if(ls)ls.hidden=true;v.camera.far=900;v.camera.updateProjectionMatrix();});
async function shot(name,cam,look){await p.evaluate(([cam,look])=>{const v=window.__voxel;v.camera.position.set(...cam);v.camera.lookAt(...look);v.camera.updateProjectionMatrix();},[cam,look]);await p.waitForTimeout(200);await p.screenshot({path:`work/qa/${name}.png`});}
// Well glass column from inside, looking down the stack of discs
await shot("fin-well-down",[1,52,4],[1,25,4]);
await shot("fin-well-up",[1,30,4],[1,52,4]);
// poppy/daisy cluster (centered ~ -26,47,-37) close-up to check black-border fix
await shot("fin-flowers",[-25,49,-32],[-25,47.5,-37]);
// pink stained glass window (centered -40,66,-37) connected look
await shot("fin-glass-window",[-33,66,-37],[-40,66,-37]);
console.log(JSON.stringify({errs},null,2));
await b.close();
