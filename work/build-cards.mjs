// Draws the cards of the three projects that have no screen to show, for the simple page and its stage:
// assets/portfolio/<slug>-card.png in Russian and <slug>-card-en.png in English. Each has a strong colour of its own, or they
// would look like one another among the screenshots, and says what the thing does in the game's icons. The game itself keeps
// sorevis.png, ayalito.png and smari.png.
// - Sorevis: the live landing has only a headline, so here are six kinds of service (a visit with a bucket, lessons, group
//   classes, subscriptions, work by an estimate, cakes to order, as in the blurb of src/portfolio.js) and the ways in.
// - Ayalito ERP is internal: how a machine is filled up again. It runs low, a route, the warehouse, a label with a code, the
//   cartridge, the books, and from the start.
// - smari: what one types to the bot and what comes back, in the words of its blurb.
// When there is a real screen that may be shown, put it in as assets/portfolio/<slug>-card.png instead.
// usage: PLAYWRIGHT=<folder with playwright-core> [CHROMIUM=<chrome>] node work/build-cards.mjs
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const here = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const data = (path, type) => `data:${type};base64,${readFileSync(here(path)).toString("base64")}`;
const tex = (name) => data(`assets/minecraft/textures/${name}.png`, "image/png");
const font = data("assets/minecraft/font/minecraft.woff2", "font/woff2");

// One unit is one pixel of a texture; the picture is 192 x 128 of them, 8 screen pixels each.
const rect = (x, y, w, h, fill) => `<i style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:${fill}"></i>`;
const text = (x, y, words, size, colour = "#fff") => `<b style="left:${x}px;top:${y}px;font-size:${size}px;line-height:${size}px;color:${colour}">${words}</b>`;
// The game colours some of its grey pictures itself: a tinted copy cut out by the picture lies on top.
const TINTS = { "item/potion": ["item/potion_overlay", "#8a4b1f"], "item/filled_map": ["item/filled_map_markings", "#5b8c32"] };
const icon = (x, y, name, k = 2) => {
  const at = `left:${x}px;top:${y}px;width:${16 * k}px;height:${16 * k}px`, tint = TINTS[name];
  return `<img src="${tex(name)}" style="${at}">` + (tint ? `<u style="${at};background:url(${tex(tint[0])}) 0 0 / 100% 100%, ${tint[1]};mask:url(${tex(tint[0])}) 0 0 / 100% 100%"></u>` : "");
};
const tile = (x, y, size, name, fill, low) => rect(x, y, size, size, low) + rect(x, y, size, size - 2, fill) + icon(x + (size - 32) / 2, y + (size - 2 - 32) / 2, name);
const ARROW = [[5, 1], [5, 2], [0, 8], [0, 9], [0, 8], [5, 2], [5, 1]], DOWN = [[2, 3], [2, 3], [2, 3], [0, 7], [1, 5], [2, 3], [3, 1]];
const arrow = (x, y, fill, back) => ARROW.map(([dx, w], i) => rect(x + (back ? 9 - dx - w : dx), y + i, w, 1, fill)).join("");
const down = (x, y, fill, up) => DOWN.map(([dx, w], i) => rect(x + dx, y + (up ? 6 - i : i), w, 1, fill)).join("");
// Stairs of a lighter tone from the lower left corner to the upper right one, so that the colour is not a dead field.
const stairs = (fill) => Array.from({ length: 12 }, (_, i) => rect(i * 16, 128 - 11 * (i + 1), 16, 11 * (i + 1), fill)).join("");

const CARDS = {
  sorevis: (lang) => {
    const ways = { en: ["dashboard", "Telegram bot", "Mini App", "iOS, Android"], ru: ["веб-кабинет", "Telegram-бот", "Mini App", "iOS, Android"] }[lang];
    const kinds = ["item/water_bucket", "item/book", "item/bell", "item/clock_00", "item/writable_book", "item/cake"];
    return ["#0a5f3f", stairs("#0c6d49") + text(12, 9, "Sorevis", 32) +
      ways.map((words, i) => text(12, 54 + i * 17, words, 8)).join("") +
      kinds.map((name, i) => tile(85 + (i % 3) * 33, 48 + Math.floor(i / 3) * 36, 31, name, i === 5 ? "#ffb52e" : "#17a06b", i === 5 ? "#c47d0a" : "#07472f")).join("")];
  },
  ayalito: () => {
    const round = ["block/dropper_front", "item/filled_map", "block/barrel_side", "item/writable_book", "item/potion", "item/name_tag"];
    return ["#ee5f12", stairs("#f8701f") + text(12, 9, "Ayalito ERP", 24, "#2b0f02") +
      round.map((name, i) => tile([12, 78, 144][i % 3], i < 3 ? 37 : 86, 36, name, "#ffe7c7", "#a63c04")).join("") +
      arrow(58, 51, "#2b0f02") + arrow(124, 51, "#2b0f02") + down(158, 76, "#2b0f02") + arrow(124, 100, "#2b0f02", true) + arrow(58, 100, "#2b0f02", true) + down(26, 76, "#2b0f02", true)];
  },
  smari: (lang) => {
    const [name, typed] = { en: ["smari", ["link 1080", "link audio", "link 0:05-0:12"]], ru: ["смари", ["ссылка 1080", "ссылка музон", "ссылка 0:05-0:12"]] }[lang];
    const back = ["item/painting", "item/music_disc_cat", "item/clock_00"], sign = [[8, 3, 2, 5], [5, 7, 8, 1], [6, 8, 6, 1], [7, 9, 4, 1], [8, 10, 2, 1], [3, 11, 1, 3], [14, 11, 1, 3], [3, 14, 12, 1]];
    return ["#4a27c4", stairs("#5630d8") + rect(12, 11, 27, 27, "#fff") + sign.map(([x, y, w, h]) => rect(12 + x * 1.5, 11 + y * 1.5, w * 1.5, h * 1.5, "#4a27c4")).join("") +
      text(46, 9, name, 24) + text(46, 33, "@skachayagent", 8, "#d5caff") +
      typed.map((words, i) => rect(12, 51 + i * 24, 93, 17, "#fff") + rect(12, 68 + i * 24, 5, 3, "#fff") + text(16, 56 + i * 24, words, 8, "#1c0b5e") + (i === 1 ? rect(107, 82, 36, 3, "#ffb52e") : "") + arrow(i === 1 ? 141 : 107, 56 + i * 24 + 1, "#ffb52e")).join("") +
      back.map((thing, i) => tile(i === 1 ? 152 : 118, 42 + i * 24, 34, thing, i === 1 ? "#ffb52e" : "#8f6bff", i === 1 ? "#b36c00" : "#2c1286")).join("")];
  }
};

const page = ([ground, drawing]) => `<!doctype html><meta charset="utf-8"><style>
    @font-face { font-family: Pixel; src: url(${font}) format("woff2"); }
    html, body { margin: 0; }
    body { position: relative; width: 192px; height: 128px; overflow: hidden; background: ${ground}; }
    i, img, b, u { position: absolute; display: block; image-rendering: pixelated; }
    u { background-blend-mode: multiply !important; mask-mode: alpha; }
    b { font: 400 8px/8px Pixel; white-space: nowrap; -webkit-font-smoothing: none; }
  </style><body>${drawing}</body>`;

const require = createRequire(join(process.env.PLAYWRIGHT ?? process.cwd(), "noop.js"));
const { chromium } = require("playwright-core");
const browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const tab = await browser.newPage({ viewport: { width: 192, height: 128 }, deviceScaleFactor: 8 });
for (const [slug, card] of Object.entries(CARDS)) for (const [lang, end] of [["ru", ""], ["en", "-en"]]) {
  await tab.setContent(page(card(lang)));
  await tab.evaluate(() => document.fonts.ready);
  await tab.screenshot({ path: here(`assets/portfolio/${slug}-card${end}.png`) });
  console.log(`assets/portfolio/${slug}-card${end}.png`);
}
await browser.close();
