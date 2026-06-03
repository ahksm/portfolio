import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage();
const errs=[]; p.on("pageerror",e=>errs.push(e.message));
await p.goto("http://localhost:4173",{waitUntil:"networkidle"}); await p.waitForTimeout(1800);
const phys = await p.evaluate(()=>{
  const v=window.__voxel; const r=n=>Math.round(n*100)/100;
  // (0,0.6,12) sits on the south bridge to About; walking along +z (KeyS) is clear at x=0.
  const run=(extra)=>{ v.keys.clear(); v.player.pos.set(0,0.6,12); v.player.prevPos.copy(v.player.pos); v.player.vel.set(0,0,0); v.player.onGround=true; v.keys.add("KeyS"); if(extra)v.keys.add(extra); const z0=v.player.pos.z; for(let i=0;i<20;i++)v.physicsTick(); const d=Math.abs(v.player.pos.z-z0); v.keys.clear(); return r(d); };
  const walk=run(null), sprint=run("ControlLeft"), sneak=run("ShiftLeft");
  // sneak edge: at the About island's far edge (z~35), sneak toward the void (+z); should not fall.
  v.keys.clear(); v.player.pos.set(0,0.6,34); v.player.prevPos.copy(v.player.pos); v.player.vel.set(0,0,0); v.player.onGround=true; v.keys.add("KeyS"); v.keys.add("ShiftLeft");
  for(let i=0;i<40;i++)v.physicsTick(); const sneakY=r(v.player.pos.y);
  v.keys.clear();
  return { walk, sprint, sneak, sneakDidNotFall: sneakY > -2 };
});
console.log(JSON.stringify({ phys, errs }, null, 2));
await b.close();
