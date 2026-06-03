import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message)); p.on("console",m=>{if(m.type()==="error")errs.push(m.text());});
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(3000);
const r = await p.evaluate(()=>{
  const v=window.__voxel;
  const start={...v.player.pos};
  // simulate ~2s of physics (40 ticks) to ensure the player lands & doesn't fall to the void
  for(let i=0;i<40;i++) v.physicsTick();
  return { start:[start.x?.toFixed(2),start.y?.toFixed(2),start.z?.toFixed(2)], after:[v.player.pos.x.toFixed(2),v.player.pos.y.toFixed(2),v.player.pos.z.toFixed(2)], onGround:v.player.onGround };
});
console.log(JSON.stringify({errs, physics:r},null,2));
await b.close();
