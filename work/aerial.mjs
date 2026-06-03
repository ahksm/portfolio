import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message));
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(1600);
const info = await p.evaluate(() => {
  const v = window.__voxel;
  // Aerial view looking straight down on the hub.
  v.camera.position.set(0, 60, 0.01);
  v.camera.lookAt(0, 0, 0);
  v.camera.updateProjectionMatrix();
  return { blocks: v.blockMap.size, interactables: v.interactables.length, portalBlocks: v.portalBlocks.size };
});
await p.waitForTimeout(300);
await p.screenshot({ path: "work/qa/aerial.png" });
// Nether check
const nether = await p.evaluate(() => {
  const v = window.__voxel;
  v.loadDimension("nether");
  v.camera.position.set(0, 55, 0.01); v.camera.lookAt(0,0,0); v.camera.updateProjectionMatrix();
  return { blocks: v.blockMap.size, portalBlocks: v.portalBlocks.size };
});
await p.waitForTimeout(300);
await p.screenshot({ path: "work/qa/aerial-nether.png" });
console.log(JSON.stringify({ info, nether, errs }, null, 2));
await b.close();
