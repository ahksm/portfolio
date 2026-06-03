import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1100, height: 760 } });
const errs=[]; const nf=[];
p.on("pageerror",e=>errs.push(e.message)); p.on("console",m=>{if(m.type()==="error")errs.push(m.text());});
p.on("response", r=>{ if(r.status()===404) nf.push(r.url().replace(/.*\/assets/,"assets")); });
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(1800);
await p.evaluate(()=>{ document.querySelector("#start-screen").hidden=true; });
await p.waitForTimeout(150);
await p.screenshot({ path: "work/qa/nav-hud.png" });
const r = await p.evaluate(()=>{
  const v=window.__voxel;
  const round=n=>Math.round(n*10)/10;
  // teleport to skills (island at 30,0)
  v.teleportToSection("skills");
  const skills = { x: round(v.player.pos.x), z: round(v.player.pos.z) };
  // teleport to vault
  v.teleportToVault();
  const vault = { y: round(v.player.pos.y) };
  // hud counts + icons
  const hearts = document.querySelectorAll("#hearts .heart").length;
  const food = document.querySelectorAll("#hunger .food").length;
  const navIcons = [...document.querySelectorAll(".item-icon")].map(s=>getComputedStyle(s).backgroundImage.includes("url"));
  return { skills, vault, hearts, food, navFilled: navIcons.filter(Boolean).length, navLabels: v.NAV.map(n=>n.label) };
});
console.log(JSON.stringify({ r, errs, nf:[...new Set(nf)] }, null, 2));
await b.close();
