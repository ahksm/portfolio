import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage();
const errs=[]; p.on("pageerror",e=>errs.push(e.message)); p.on("console",m=>{if(m.type()==="error")errs.push(m.text());});
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(1800);
const res = await p.evaluate(() => {
  const v = window.__voxel;
  const tick = () => v.physicsTick();
  const round = (n) => Math.round(n*1000)/1000;
  // 1) Gravity settle: let it fall onto the hub.
  for (let i=0;i<40;i++) tick();
  const settled = round(v.player.pos.y);
  const onGround = v.player.onGround;
  // 2) Walk forward (camera faces -z by default): press W.
  v.keys.add("KeyW");
  const z0 = v.player.pos.z;
  for (let i=0;i<20;i++) tick();
  const z1 = v.player.pos.z;
  v.keys.delete("KeyW");
  // 3) Jump apex height.
  const yBefore = v.player.pos.y;
  v.player.vel.set(0,0,0);
  // simulate a jump: set wantJump via dispatching Space keydown handled in code? expose not available; emulate:
  v.player.vel.y = 0.42; // jump impulse
  let maxY = v.player.pos.y;
  for (let i=0;i<30;i++){ tick(); maxY = Math.max(maxY, v.player.pos.y); }
  const jumpHeight = round(maxY - yBefore);
  const landed = v.player.onGround;
  return { settled, onGround, movedForward: round(z1 - z0), jumpHeight, landedAfterJump: landed, y_after: round(v.player.pos.y) };
});
console.log(JSON.stringify({ res, errs }, null, 2));
await b.close();
