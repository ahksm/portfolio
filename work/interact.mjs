import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message)); p.on("console",m=>{if(m.type()==="error")errs.push(m.text());});
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(1600);
const res = await p.evaluate(() => {
  const v = window.__voxel;
  const key = (x,y,z)=>`${x},${y},${z}`;
  const before = { hatchClosed: v.blockMap.has(key(2,0,2)) && v.blockMap.has(key(3,0,2)) };
  v.interactables[0].activate(); // pull lever
  const afterOpen = { hatchOpen: !v.blockMap.has(key(2,0,2)) && !v.blockMap.has(key(3,0,2)) };
  v.interactables[0].activate(); // pull again -> close
  const afterClose = { hatchClosedAgain: v.blockMap.has(key(2,0,2)) };
  // treasure present?
  const treasure = ["gold_block","diamond_block","emerald_block","lapis_block"].every(t =>
    [...v.blockMap.values()].some(bk => bk.type === t));
  // portal travel: drop player into overworld portal cells then step.
  const dim0 = v.controls.getObject().position.y; // not used
  return { before, afterOpen, afterClose, treasure };
});
console.log(JSON.stringify({ res, errs }, null, 2));
await b.close();
