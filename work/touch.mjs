import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const ctx = await b.newContext({ viewport: { width: 412, height: 820 }, hasTouch: true, isMobile: true });
const p = await ctx.newPage();
const errs=[]; p.on("pageerror",e=>errs.push("pageerror: "+e.message));
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(3500);
// click play (enters touch mode)
await p.click("#play-button");
await p.waitForTimeout(400);
const uiVisible = await p.evaluate(()=> !document.querySelector("#touch-ui").hidden);
// helper to dispatch touch events in-page
await p.evaluate(()=>{
  window.__ft = (selector, type, x, y, id=1) => {
    const el = document.querySelector(selector);
    const r = el.getBoundingClientRect();
    const cx = x ?? (r.left + r.width/2), cy = y ?? (r.top + r.height/2);
    const t = new Touch({ identifier:id, target:el, clientX:cx, clientY:cy });
    el.dispatchEvent(new TouchEvent(type, { bubbles:true, cancelable:true, touches: type==='touchend'?[]:[t], changedTouches:[t] }));
    return [cx, cy];
  };
});
// movement: push stick UP (forward)
const pos0 = await p.evaluate(()=>{ const pp=window.__voxel.player.pos; return [pp.x,pp.y,pp.z]; });
await p.evaluate(()=>{ const el=document.querySelector("#touch-stick"); const r=el.getBoundingClientRect(); const cx=r.left+r.width/2, cy=r.top+r.height/2; window.__ft("#touch-stick","touchstart",cx,cy); window.__ft("#touch-stick","touchmove",cx,cy-50); });
await p.waitForTimeout(800);
const pos1 = await p.evaluate(()=>{ const pp=window.__voxel.player.pos; return [pp.x,pp.y,pp.z]; });
await p.evaluate(()=>window.__ft("#touch-stick","touchend"));
// look: drag on look area
const rot0 = await p.evaluate(()=>window.__voxel.camera.rotation.y);
await p.evaluate(()=>{ const el=document.querySelector("#touch-look"); const r=el.getBoundingClientRect(); const cx=r.left+r.width/2, cy=r.top+r.height/2; window.__ft("#touch-look","touchstart",cx,cy,2); window.__ft("#touch-look","touchmove",cx+80,cy,2); window.__ft("#touch-look","touchend",cx+80,cy,2); });
await p.waitForTimeout(100);
const rot1 = await p.evaluate(()=>window.__voxel.camera.rotation.y);
// use button -> open nearest lantern hologram
await p.evaluate(()=>window.__ft("#touch-use","touchstart"));
await p.waitForTimeout(400);
const holoNav = await p.evaluate(()=> !document.querySelector("#touch-holo-nav").hidden);
await p.screenshot({ path: "work/qa/touch-mobile.png" });
const moved = Math.hypot(pos1[0]-pos0[0], pos1[2]-pos0[2]);
console.log(JSON.stringify({ errs, uiVisible, moved:+moved.toFixed(2), looked:+(rot1-rot0).toFixed(3), holoNav }, null, 2));
await b.close();
