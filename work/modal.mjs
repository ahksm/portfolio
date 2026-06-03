import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1000, height: 720 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message));
await p.goto("http://localhost:4173",{waitUntil:"networkidle"}); await p.waitForTimeout(2200);
await p.evaluate(()=>{ document.querySelector("#start-screen").hidden=true; window.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyT"})); window.__voxel.interactables.find(i=>i.prompt&&i.prompt.includes("Projects")).activate(); });
await p.waitForTimeout(300);
await p.click("#book-next"); await p.waitForTimeout(250); // project page (has links)
await p.screenshot({ path: "work/qa/modal-book.png" });
console.log(JSON.stringify({errs}, null, 2));
await b.close();
