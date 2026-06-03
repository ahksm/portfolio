import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message)); p.on("console",m=>{if(m.type()==="error")errs.push(m.text());});
await p.goto("http://localhost:4173", { waitUntil: "networkidle" });
await p.waitForTimeout(1600);
// Identify interactables and open the projects book (index 2).
const meta = await p.evaluate(() => window.__voxel.interactables.map(i => i.prompt));
await p.evaluate(() => { document.querySelector("#start-screen").hidden = true; window.__voxel.interactables[2].activate(); });
await p.waitForTimeout(400);
const page1 = await p.evaluate(() => ({ heading: document.querySelector("#book-heading")?.textContent, pageno: document.querySelector("#book-pageno")?.textContent, hidden: document.querySelector("#book-modal").hidden }));
await p.screenshot({ path: "work/qa/book-1.png" });
// Turn the page
await p.click("#book-next");
await p.waitForTimeout(250);
const page2 = await p.evaluate(() => ({ pageno: document.querySelector("#book-pageno")?.textContent, links: [...document.querySelectorAll(".book-link")].map(a=>a.textContent) }));
await p.screenshot({ path: "work/qa/book-2.png" });
console.log(JSON.stringify({ meta, page1, page2, errs }, null, 2));
await b.close();
