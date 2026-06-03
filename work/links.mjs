import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message)); p.on("console",m=>{if(m.type()==="error"&&!m.text().includes("404"))errs.push(m.text());});
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(3500);
await p.evaluate(()=>{ const v=window.__voxel; v.setDay(true); const s=document.querySelector("#start-screen"); if(s)s.hidden=true; const ls=document.querySelector("#loading-screen"); if(ls)ls.hidden=true; });
// open projects hologram
await p.evaluate(()=>window.__voxel.openHologram("projects"));
await p.waitForTimeout(300);
const projLinks = await p.evaluate(()=>{ const el=document.querySelector("#holo-links"); return { hidden: el.hidden, links: [...el.querySelectorAll("a")].map(a=>({t:a.textContent, h:a.href})) }; });
// open contact
await p.evaluate(()=>window.__voxel.openHologram("contact"));
await p.waitForTimeout(300);
const contactLinks = await p.evaluate(()=>{ const el=document.querySelector("#holo-links"); return { hidden: el.hidden, links: [...el.querySelectorAll("a")].map(a=>a.textContent) }; });
const projCount = await p.evaluate(()=>window.__voxel.lanternPositions().length);
const projects = await p.evaluate(()=>window.__voxel ? undefined : undefined);
console.log(JSON.stringify({ errs, projLinks, contactLinks }, null, 2));
await b.close();
