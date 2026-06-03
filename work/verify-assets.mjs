import { chromium } from "file:///C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright@1.60.0/node_modules/playwright/index.mjs";
const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on("pageerror", e => errors.push("pageerror: " + e.message));
page.on("console", m => { if (m.type() === "error") errors.push("console: " + m.text()); });
await page.goto("http://localhost:4173", { waitUntil: "networkidle" });
await page.waitForTimeout(600);
const checks = await page.evaluate(async () => {
  const heroCanvas = document.querySelector("#hero-title canvas");
  const icons = [...document.querySelectorAll(".block-icon")].map(s => getComputedStyle(s).backgroundImage);
  const heart = getComputedStyle(document.querySelector(".heart")).backgroundImage;
  const cross = getComputedStyle(document.querySelector(".crosshair")).backgroundImage;
  let manifestOk = false, menu = 0, game = 0, sfxGroups = 0;
  try {
    const r = await fetch("./assets/minecraft/sounds/audio-manifest.json");
    const j = await r.json();
    manifestOk = r.ok; menu = j.music.menu.length; game = j.music.game.length; sfxGroups = Object.keys(j.sfx).length;
  } catch (e) {}
  return {
    heroIsCanvas: !!heroCanvas,
    heroCanvasSize: heroCanvas ? `${heroCanvas.width}x${heroCanvas.height}` : null,
    iconsWithImage: icons.filter(b => b.includes("url")).length,
    iconsTotal: icons.length,
    heartHasSprite: heart.includes("full.png"),
    crosshairHasSprite: cross.includes("crosshair.png"),
    manifestOk, menu, game, sfxGroups
  };
});
console.log(JSON.stringify({ checks, errors }, null, 2));
await browser.close();
