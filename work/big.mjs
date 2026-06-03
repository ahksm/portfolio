import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1100, height: 760 } });
const errs=[],nf=[]; p.on("pageerror",e=>errs.push(e.message)); p.on("console",m=>{if(m.type()==="error")errs.push(m.text());});
p.on("response",r=>{if(r.status()===404)nf.push(r.url().replace(/.*\/assets/,"assets"));});
await p.goto("http://localhost:4173",{waitUntil:"networkidle"}); await p.waitForTimeout(1800);
await p.evaluate(()=>{ document.querySelector("#start-screen").hidden=true; });
// physics: walk vs sprint(ctrl) vs sneak(shift) over 1s; sneak edge test
const phys = await p.evaluate(()=>{
  const v=window.__voxel; const r=n=>Math.round(n*100)/100;
  const run=(extraKey)=>{ v.keys.clear(); v.player.pos.set(0,0.6,0); v.player.prevPos.copy(v.player.pos); v.player.vel.set(0,0,0); v.keys.add("KeyW"); if(extraKey)v.keys.add(extraKey); const z0=v.player.pos.z; for(let i=0;i<20;i++)v.physicsTick(); const d=v.player.pos.z - z0; v.keys.clear(); return r(Math.abs(d)); };
  const walk=run(null), sprint=run("ControlLeft"), sneak=run("ShiftLeft");
  // sneak edge: stand at island edge, sneak forward toward void, shouldn't fall
  v.keys.clear(); v.player.pos.set(0,0.6,6.6); v.player.prevPos.copy(v.player.pos); v.player.vel.set(0,0,0); v.keys.add("KeyS"); v.keys.add("ShiftLeft");
  for(let i=0;i<30;i++)v.physicsTick(); const sneakY=r(v.player.pos.y); v.keys.clear();
  return { walk, sprint, sneak, sneakStaysUp: sneakY > -2 };
});
await p.evaluate(()=>{ window.__voxel.player.pos.set(0,2.2,5); window.__voxel.player.prevPos.copy(window.__voxel.player.pos); });
await p.waitForTimeout(100);
await p.screenshot({ path: "work/qa/big-world.png" });
await p.evaluate(()=>{ window.__voxel.interactables.find(i=>i.prompt&&i.prompt.includes("Projects")).activate(); });
await p.waitForTimeout(300);
await p.screenshot({ path: "work/qa/big-book.png" });
console.log(JSON.stringify({ phys, errs, nf:[...new Set(nf)] }, null, 2));
await b.close();
