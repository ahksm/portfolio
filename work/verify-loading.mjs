import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on("pageerror", e => errors.push("pageerror: " + e.message));
page.on("console", m => { if (m.type() === "error") errors.push("console: " + m.text()); });
// Delay block textures so the loading screen is captured mid-progress.
await page.route("**/textures/block/*.png", async route => {
  await new Promise(r => setTimeout(r, 800));
  await route.continue();
});
await page.goto("http://localhost:4173", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(300);
const mid = await page.evaluate(() => {
  const ls = document.querySelector("#loading-screen");
  return { visible: ls && !ls.hidden && !ls.classList.contains("hidden"),
           label: document.querySelector("#loading-label")?.textContent,
           pct: document.querySelector("#loading-percent")?.textContent,
           barWidth: document.querySelector("#loading-bar-fill")?.style.width };
});
await page.screenshot({ path: "work/qa/loading.png" });
// Let it finish, enter world.
await page.waitForTimeout(2500);
const after = await page.evaluate(() => {
  const ls = document.querySelector("#loading-screen");
  return { hidden: !ls || ls.hidden };
});
await page.getByRole("button", { name: "Enter World" }).click();
await page.waitForTimeout(900);
await page.screenshot({ path: "work/qa/world-grassfix.png" });
console.log(JSON.stringify({ mid, after, errors }, null, 2));
await browser.close();
