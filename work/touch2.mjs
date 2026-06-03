import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });

// 1) Portrait → rotate gate should be visible.
const portrait = await b.newContext({ viewport: { width: 412, height: 820 }, hasTouch: true, isMobile: true });
const pp = await portrait.newPage();
await pp.goto("http://localhost:4173", { waitUntil: "networkidle" });
await pp.waitForTimeout(1500);
const rotateShown = await pp.evaluate(()=>{ const el=document.querySelector("#rotate-screen"); return getComputedStyle(el).display !== "none"; });
await pp.screenshot({ path: "work/qa/rotate-portrait.png" });
await portrait.close();

// 2) Landscape → gate hidden; play; test PE controls.
const land = await b.newContext({ viewport: { width: 880, height: 420 }, hasTouch: true, isMobile: true });
const p = await land.newPage();
const errs=[]; p.on("pageerror",e=>errs.push("pageerror: "+e.message));
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(3500);
const rotateHidden = await p.evaluate(()=> getComputedStyle(document.querySelector("#rotate-screen")).display === "none");
await p.click("#play-button");
await p.waitForTimeout(400);
const uiVisible = await p.evaluate(()=> !document.querySelector("#touch-ui").hidden);
await p.evaluate(()=>{ window.__ft = (selector,type,x,y,id=1)=>{ const el=document.querySelector(selector); const t=new Touch({identifier:id,target:el,clientX:x,clientY:y}); el.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,touches:type==='touchend'?[]:[t],changedTouches:[t]})); }; });
// double-tap stick forward → sprint, and check it moves faster
const start = await p.evaluate(()=>{const pp=window.__voxel.player.pos;return [pp.x,pp.z];});
await p.evaluate(()=>{ const el=document.querySelector("#touch-stick"); const r=el.getBoundingClientRect(); const cx=r.left+r.width/2, cy=r.top+r.height/2;
  window.__ft("#touch-stick","touchstart",cx,cy); window.__ft("#touch-stick","touchend",cx,cy); // tap 1
  window.__ft("#touch-stick","touchstart",cx,cy); window.__ft("#touch-stick","touchmove",cx,cy-50); }); // tap 2 + hold up
await p.waitForTimeout(800);
const after = await p.evaluate(()=>{const pp=window.__voxel.player.pos;return [pp.x,pp.z];});
await p.evaluate(()=>window.__ft("#touch-stick","touchend"));
// jump button
await p.evaluate(()=>window.__ft("#touch-jump","touchstart"));
// sneak toggle
const sneakOn = await p.evaluate(()=>{ window.__ft("#touch-sneak","touchstart"); return document.querySelector("#touch-sneak").classList.contains("active"); });
// tap-to-use on look area (quick tap) → open nearest lantern
await p.evaluate(()=>{ const el=document.querySelector("#touch-look"); const r=el.getBoundingClientRect(); const cx=r.left+r.width/2, cy=r.top+r.height/2; window.__ft("#touch-look","touchstart",cx,cy,5); window.__ft("#touch-look","touchend",cx,cy,5); });
await p.waitForTimeout(400);
const holoOpen = await p.evaluate(()=> !document.querySelector("#touch-holo-nav").hidden);
await p.screenshot({ path: "work/qa/touch-landscape.png" });
const moved = Math.hypot(after[0]-start[0], after[1]-start[1]);
console.log(JSON.stringify({ portrait_gate: rotateShown, landscape_gate_hidden: rotateHidden, uiVisible, sprintMoved:+moved.toFixed(2), sneakOn, holoOpen, errs }, null, 2));
await b.close();
