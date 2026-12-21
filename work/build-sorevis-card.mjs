// Draws assets/portfolio/sorevis-card.png and sorevis-card-en.png: what Sorevis is for and where it lives, in the game's
// icons, for the simple page (the game's own panel keeps sorevis.png). The live landing has only a headline and the product
// speaks Russian and Uzbek, so the card says it in the page's language: six kinds of service (a visit with a bucket,
// lessons, group classes, subscriptions, work by an estimate, cakes to order, as in the blurb of src/portfolio.js) and the
// four ways in, all on one API.
// Drawn like work/build-ayalito-card.py and work/build-smari-card.py, but in a browser, which has the pixel font.
// usage: PLAYWRIGHT=<folder with playwright-core> [CHROMIUM=<chrome>] node work/build-sorevis-card.mjs
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const here = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const data = (path, type) => `data:${type};base64,${readFileSync(here(path)).toString("base64")}`;
const tex = (name) => data(`assets/minecraft/textures/${name}.png`, "image/png");
const font = data("assets/minecraft/font/minecraft.woff2", "font/woff2");

const WORDS = {
  en: ["dashboard", "Telegram bot", "Mini App", "iOS, Android"],
  ru: ["веб-кабинет", "Telegram-бот", "Mini App", "iOS, Android"]
};
const ICONS = ["item/water_bucket", "item/book", "item/bell", "item/clock_00", "item/writable_book", "item/cake"];

// One unit is one pixel of a texture; the picture is 192 x 128 of them, 8 screen pixels each.
const card = (lang) => {
  const rect = (x, y, w, h, fill) => `<i style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:${fill}"></i>`;
  const slot = (x, y, icon) => rect(x, y, 26, 26, "#8b8b8b") + rect(x, y, 25, 25, "#373737") + rect(x + 1, y + 1, 25, 25, "#fff") + rect(x + 1, y + 1, 24, 24, "#8b8b8b") +
    `<img src="${tex(icon)}" style="left:${x + 5}px;top:${y + 5}px">`;
  const bar = (x, y, words) => rect(x, y, 80, 17, "#000") + rect(x + 1, y + 1, 78, 15, "#2b2b2b") + `<b style="left:${x + 5}px;top:${y + 4}px">${words}</b>`;
  const [one, two, three, four] = WORDS[lang];
  return `<!doctype html><meta charset="utf-8"><style>
    @font-face { font-family: Pixel; src: url(${font}) format("woff2"); }
    html, body { margin: 0; }
    body { position: relative; width: 192px; height: 128px; overflow: hidden; background: url(${tex("block/dark_prismarine")}) 0 0 / 16px 16px; image-rendering: pixelated; }
    body::before { content: ""; position: absolute; inset: 0; background: rgb(0 0 0 / .38); }
    i, img, b { position: absolute; display: block; }
    img { width: 16px; height: 16px; image-rendering: pixelated; }
    b { font: 400 8px/8px Pixel; color: #fff; white-space: nowrap; -webkit-font-smoothing: none; }
    .title { font-size: 16px; line-height: 16px; color: #404040; }
    .site { color: #6b6b6b; }
  </style><body>
    ${rect(8, 8, 176, 112, "#000") + rect(9, 9, 174, 110, "#fff") + rect(11, 11, 172, 108, "#555") + rect(11, 11, 170, 106, "#c6c6c6")}
    <b class="title" style="left:16px;top:13px">Sorevis</b>
    <b class="site" style="right:16px;top:20px">sorevis.com</b>
    ${ICONS.map((icon, i) => slot(15 + i * 27, 36, icon)).join("")}
    ${bar(15, 71, one) + bar(97, 71, two) + bar(15, 92, three) + bar(97, 92, four)}
  </body>`;
};

const require = createRequire(join(process.env.PLAYWRIGHT ?? process.cwd(), "noop.js"));
const { chromium } = require("playwright-core");
const browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const page = await browser.newPage({ viewport: { width: 192, height: 128 }, deviceScaleFactor: 8 });
for (const [lang, name] of [["ru", "sorevis-card.png"], ["en", "sorevis-card-en.png"]]) {
  await page.setContent(card(lang));
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: here(`assets/portfolio/${name}`) });
  console.log(`assets/portfolio/${name}`);
}
await browser.close();
