import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1000, height: 720 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message)); p.on("console",m=>{if(m.type()==="error")errs.push(m.text());});
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(1600);
await p.screenshot({ path: "work/qa/panel-start.png" });
await p.click("#help-button");
await p.waitForTimeout(250);
await p.screenshot({ path: "work/qa/panel-help.png" });
// verify closeBook logic re-locks (function exists + modalOpen toggles)
const logic = await p.evaluate(() => {
  const v = window.__voxel;
  document.querySelector("#start-screen").hidden = true;
  document.querySelector("#help-modal").hidden = true;
  v.interactables[2].activate();      // open book
  const opened = !document.querySelector("#book-modal").hidden;
  document.querySelector("#book-done").click(); // close
  const closed = document.querySelector("#book-modal").hidden;
  return { opened, closed };
});
console.log(JSON.stringify({ logic, errs }, null, 2));
await b.close();
