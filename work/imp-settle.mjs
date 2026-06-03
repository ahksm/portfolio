import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 400, height: 300 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message));
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(3200);
const r = await p.evaluate(()=>{ const v=window.__voxel; const sp=v.importedInfo().spawn; const start={x:+v.player.pos.x.toFixed(2),y:+v.player.pos.y.toFixed(2),z:+v.player.pos.z.toFixed(2)}; let landed=null; for(let i=0;i<120;i++){v.physicsTick(); if(v.player.onGround&&landed===null)landed=+v.player.pos.y.toFixed(2);} return {spawnEye:sp?[+sp.x.toFixed(1),+sp.y.toFixed(1),+sp.z.toFixed(1)]:null, start, landed, finalY:+v.player.pos.y.toFixed(2), onGround:v.player.onGround, info:v.importedInfo()&&{solids:v.importedInfo().solids,shapes:v.importedInfo().shapes}}; });
console.log(JSON.stringify({errs,r},null,2));
await b.close();
