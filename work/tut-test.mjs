import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message));
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.addInitScript(()=>{ try{ localStorage.removeItem("voxelTutorialDone"); }catch(e){} });
await p.waitForTimeout(3000);
// click play to start tutorial
await p.click("#play-button").catch(()=>{});
await p.waitForTimeout(400);
const step0 = await p.evaluate(()=>({ tut: document.querySelector("#tutorial")?.textContent, hidden: document.querySelector("#tutorial")?.hidden, hint: document.querySelector("#hint")?.textContent }));
// simulate moving: press W and run physics ticks
await p.evaluate(()=>{ const v=window.__voxel; v.keys.add("KeyW"); for(let i=0;i<60;i++)v.physicsTick(); });
await p.waitForTimeout(300);
const afterMove = await p.evaluate(()=>({ tut: document.querySelector("#tutorial")?.textContent, advShown: document.querySelector("#advancement")?.classList.contains("show"), advTitle: document.querySelector(".adv-title")?.textContent }));
await p.screenshot({ path: "work/qa/tut-move.png" });
console.log(JSON.stringify({errs, step0, afterMove},null,2));
await b.close();
