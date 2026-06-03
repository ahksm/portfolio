import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage();
await p.context().clearCookies();
const errs=[],nf=[]; p.on("pageerror",e=>errs.push("pageerror: "+e.message)); p.on("console",m=>{if(m.type()==="error")errs.push("console: "+m.text());});
p.on("response",r=>{if(r.status()>=400)nf.push(r.status()+" "+r.url().replace(/.*4173/,""))});
await p.route("**/*", route => route.continue()); // bypass cache via fresh context
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(4000);
const st = await p.evaluate(() => { const e=document.querySelector("#loading-screen"); return { hidden: e?.hidden, cls:e?.className, label: document.querySelector("#loading-label")?.textContent, pct: document.querySelector("#loading-percent")?.textContent, voxel: !!window.__voxel }; });
console.log(JSON.stringify({ st, errs, http4xx:[...new Set(nf)] }, null, 2));
await b.close();
