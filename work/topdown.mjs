import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1100, height: 1100 } });
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(3000);
await p.evaluate(()=>{const v=window.__voxel;v.setDay(true);const s=document.querySelector("#start-screen");if(s)s.hidden=true;const ls=document.querySelector("#loading-screen");if(ls)ls.hidden=true;v.camera.far=900;v.camera.updateProjectionMatrix();});
async function shot(name,cam,look){await p.evaluate(([cam,look])=>{const v=window.__voxel;v.camera.position.set(...cam);v.camera.lookAt(...look);v.camera.updateProjectionMatrix();},[cam,look]);await p.waitForTimeout(200);await p.screenshot({path:`work/qa/${name}.png`});}
await shot("imp-top", [0, 150, 0.01], [0,0,0]);
await shot("imp-top-zoom", [0, 70, 0.01], [0,30,0]);
console.log("ok");
await b.close();
