import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
for (let i=0;i<3;i++){
  const p = await b.newPage({ viewport: { width: 1100, height: 760 } });
  const t0 = Date.now();
  await p.goto("http://localhost:4173", { waitUntil: "domcontentloaded" });
  const dcl = Date.now()-t0;
  await p.waitForFunction(() => { const e=document.querySelector("#loading-screen"); return e && (e.hidden || e.classList.contains("hidden")); }, { timeout: 30000 });
  const done = Date.now()-t0;
  const marks = await p.evaluate(() => window.__timing || null);
  console.log(`run${i}: domcontentloaded=${dcl}ms  loadingHidden=${done}ms`, marks?JSON.stringify(marks):"");
  await p.close();
}
await b.close();
