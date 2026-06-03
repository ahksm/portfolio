import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1000, height: 720 } });
await p.goto("http://localhost:4173",{waitUntil:"networkidle"}); await p.waitForTimeout(2300);
await p.evaluate(()=>{ document.querySelector("#start-screen").hidden=true; window.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyT"})); });
// look straight down at the lectern book from just above-front
await p.evaluate(()=>{ const v=window.__voxel; v.camera.position.set(0,2.55,-26.4); v.camera.lookAt(0,1.5,-27); v.camera.updateProjectionMatrix(); });
await p.waitForTimeout(200); await p.screenshot({ path: "work/qa/bk-top.png" });
await b.close();
