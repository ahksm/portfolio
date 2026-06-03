import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1100, height: 760 } });
const reqs = {};
p.on("response", r => { const u=r.url().replace(/.*\/(assets|src|node_modules)/,"$1").split("?")[0]; const ext=u.split(".").pop(); reqs[ext]=(reqs[ext]||0)+1; });
const t0 = Date.now();
await p.goto("http://localhost:4173", { waitUntil: "domcontentloaded" });
// wait until loading screen hidden
await p.waitForFunction(() => { const e=document.querySelector("#loading-screen"); return e && (e.hidden || e.classList.contains("hidden")); }, { timeout: 30000 });
const loadMs = Date.now() - t0;
const totalReqs = Object.values(reqs).reduce((a,b)=>a+b,0);
console.log(JSON.stringify({ loadMs, totalReqs, byExt: reqs }, null, 2));
await b.close();
