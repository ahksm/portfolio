// Builds the simple mode into a temporary folder the way work/build-site.mjs does and checks what search engines,
// AI assistants and link previews will read and what a visitor gets: the HTML is well formed, every address leads to a
// file, JSON-LD parses, the English page has no Cyrillic, every way into the game leads to a place the game knows and
// wears its pixel font, the first screen is light, robots.txt lets the AI crawlers in; and, where Playwright is found, that
// no width from 320 to 2560 px gets a page wider than the window, and that the stage over it (src/stage/) comes up, keeps
// its words inside the window and off each other, opens every address, and gives the page back to whoever wants the list.
// usage: node work/check-simple.mjs [folder]. Playwright: the package playwright-core or playwright of the project, or of
// the folder in PLAYWRIGHT; a browser of its own or the one in CHROMIUM.
import { createReadStream, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { gzipSync } from "node:zlib";
import { extname, join } from "node:path";
import { portfolio } from "../src/portfolio.js";
import { CUTS, DEEP_LINKS, FONTS, RENDERS, rootJsonLd, SITE, widthsOf, writeSimpleSite } from "./simple-site.mjs";

const out = process.argv[2] ?? mkdtempSync(join(tmpdir(), "simple-"));
const base = "/a/test";
mkdirSync(`${out}${base}/minecraft/font`, { recursive: true });
mkdirSync(`${out}/assets`, { recursive: true });
cpSync("assets/minecraft/font/minecraft.woff2", `${out}${base}/minecraft/font/minecraft.woff2`);
for (const name of ["og.jpg", "favicon.svg"]) cpSync(`assets/${name}`, `${out}/assets/${name}`);
cpSync("assets/portfolio/resume.pdf", `${out}/resume.pdf`);
cpSync("robots.txt", `${out}/robots.txt`);
cpSync("index.html", `${out}/index.html`); // the game, where every door leads
cpSync("credits.html", `${out}/credits.html`);
const files = await writeSimpleSite(out, base);
const watchlist = JSON.parse(readFileSync("data/watchlist.json", "utf8"));

const problems = [], weights = [];
const fail = (where, what) => problems.push(`${where}: ${what}`);
const read = (name) => readFileSync(`${out}/${name}`, "utf8");
const exists = (path) => {
  const file = `${out}${decodeURI(path.split(/[?#]/)[0])}`;
  return existsSync(file) && (statSync(file).isFile() || existsSync(`${file}/index.html`));
};

// ---- HTML: every element closed in order, nothing block-level inside a <p>, ids once ----
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const BLOCK = new Set(["address", "article", "aside", "div", "dl", "figure", "footer", "form", "h1", "h2", "h3", "h4", "h5", "h6", "header", "main", "nav", "ol", "p", "section", "table", "ul"]);
function wellFormed(name, html) {
  const stack = [];
  const text = html.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/g, "<$1></$1>");
  for (const [, close, tag, closed] of text.matchAll(/<(\/?)([a-zA-Z][\w-]*)[^>]*?(\/?)>/g)) {
    const lower = tag.toLowerCase();
    if (lower === "html" && !close && stack.length) fail(name, "a second <html>");
    if (close) {
      const open = stack.pop();
      if (open !== lower) { fail(name, `</${lower}> closes <${open}>`); return; }
    } else if (!VOID.has(lower) && !closed) { // the shapes of an <svg> close themselves: <path ... />
      if (BLOCK.has(lower) && stack.at(-1) === "p") fail(name, `<${lower}> inside <p>`);
      stack.push(lower);
    }
  }
  if (stack.length) fail(name, `not closed: ${stack.join(" > ")}`);
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id);
  for (const id of new Set(ids.filter((id, i) => ids.indexOf(id) !== i))) fail(name, `id "${id}" twice`);
  for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) if (!ids.includes(id)) fail(name, `#${id} leads nowhere`);
}

// Pixel means door. Walks the tags: an element of class "pix" must be a link into the game or inside one, and a link
// into the game (/ or /#tp=) must wear it, as the door in the name and the island do through their labels.
function doors(html) {
  const problems = [], stack = [];
  const text = html.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/g, "<$1></$1>");
  for (const [whole, close, tag, attributes] of text.matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*?)\/?>/g)) {
    const lower = tag.toLowerCase();
    if (close) {
      const open = stack.pop();
      if (open?.tag === "a" && open.game && !open.pix) problems.push(`a way into the game without the pixel font: ${open.whole.slice(0, 90)}`);
      continue;
    }
    if (VOID.has(lower) || whole.endsWith("/>")) continue;
    const href = /\shref="([^"]*)"/.exec(attributes)?.[1];
    const pix = /\sclass="[^"]*\bpix\b/.test(attributes);
    const game = lower === "a" && (href === "/" || href?.startsWith("/#tp="));
    if (pix) {
      const link = game ? null : stack.findLast((open) => open.tag === "a");
      if (!game && !link?.game) problems.push(`the pixel font outside a way into the game: ${whole.slice(0, 90)}`);
      if (link) link.pix = true;
    }
    stack.push({ tag: lower, game, pix, whole });
  }
  return problems;
}

// No width from a small phone to a big screen gets a page wider than its window, in either language. Needs Playwright.
async function layout() {
  const require = createRequire(join(process.env.PLAYWRIGHT ?? process.cwd(), "noop.js"));
  let chromium = null;
  for (const name of ["playwright-core", "playwright"]) { try { ({ chromium } = require(name)); break; } catch { /* the next */ } }
  if (!chromium) { console.log("layout not checked: no Playwright (set PLAYWRIGHT to a folder that has playwright-core)"); return; }
  const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".pdf": "application/pdf" };
  const server = createServer((request, response) => {
    let file = `${out}${decodeURI(request.url.split(/[?#]/)[0])}`;
    if (existsSync(file) && statSync(file).isDirectory()) file += "index.html";
    if (!existsSync(file)) { response.writeHead(404).end(); return; }
    response.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" });
    createReadStream(file).pipe(response);
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) }).catch((error) => { console.log(`layout not checked: ${error.message.split("\n")[0]}`); return null; });
  if (browser) {
    for (const path of ["/simple/", "/en/simple/"]) {
      for (const width of [320, 360, 390, 414, 600, 768, 820, 1024, 1280, 1440, 1920, 2560]) {
        const phone = width < 1000;
        const context = await browser.newContext({ viewport: { width, height: phone ? 800 : 1000 }, isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1 });
        await context.addInitScript(() => localStorage.setItem("simpleView", "list")); // the page itself, not the stage over it
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", (error) => errors.push(error.message));
        await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort()); // pictures of other sites play no part here
        await page.goto(`http://127.0.0.1:${server.address().port}${path}`, { waitUntil: "load" });
        if (await page.evaluate(() => document.documentElement.classList.contains("on-stage") || !document.querySelector("main").offsetHeight)) fail(`${path} at ${width}px`, "the list was chosen and the page is not there");
        const wide = await page.evaluate(() => {
          const window = document.documentElement.clientWidth, offenders = [];
          for (const element of document.querySelectorAll("body *")) {
            const box = element.getBoundingClientRect();
            if (!box.width || (box.right <= window + 0.5 && box.left >= -0.5)) continue;
            let clipped = false;
            for (let parent = element.parentElement; parent && parent !== document.body; parent = parent.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(parent).overflowX)) { clipped = true; break; }
            if (!clipped) offenders.push(`${element.tagName.toLowerCase()}${element.className ? `.${String(element.className).split(" ").join(".")}` : ""}`);
          }
          return { page: Math.max(document.documentElement.scrollWidth, innerWidth), window, offenders: offenders.slice(0, 3) };
        });
        if (wide.page > wide.window + 1 || wide.offenders.length) fail(`${path} at ${width}px`, `the page is ${wide.page}px wide in a window of ${wide.window}px ${wide.offenders.join(", ")}`);
        for (const error of errors) fail(`${path} at ${width}px`, `script: ${error}`);
        await context.close();
      }
    }
    await stages(browser, `http://127.0.0.1:${server.address().port}`);
    await browser.close();
  }
  server.close();
}

// The stage in a browser. window.stageForce lets it run without a graphics card, slowly.
async function stages(browser, site) {
  const open = async (path, { width = 1440, height = 900, first = false, ...more } = {}, list = false) => {
    const phone = width < 700, context = await browser.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: phone, ...more }), page = await context.newPage(), errors = [];
    page.setDefaultTimeout(120000); // without a graphics card a frame can take seconds on a busy machine; what happens is checked here, not how fast
    await context.addInitScript(([stored, seen]) => { window.stageForce = true; if (seen) sessionStorage.setItem("stageSeen", "1"); if (stored && !localStorage.getItem("simpleView")) localStorage.setItem("simpleView", stored); }, [list ? "list" : null, !first]);
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
    await page.goto(`${site}${path}`, { waitUntil: "load" });
    return { page, context, errors, up: () => page.waitForFunction(() => document.querySelector("#stage").dataset.words === "in", null).then(() => true, () => false) };
  };
  const covered = (page) => page.evaluate(() => document.documentElement.classList.contains("on-stage"));
  { // the page as it is for less motion; and is there anything here to draw the stage with
    const { page, context } = await open("/simple/", { reducedMotion: "reduce" });
    if (await covered(page) || !await page.evaluate(() => document.querySelector("main").offsetHeight)) fail("/simple/", "the stage covers the page although less motion is wanted");
    const gl = await page.evaluate(() => Boolean(document.createElement("canvas").getContext("webgl2")));
    await context.close();
    if (!gl) { console.log("stage not checked: this browser has no WebGL2"); return; }
  }
  // Runs in the page: what of the words at the edges leaves the window, lies on something else or is cut.
  const laid = () => {
    const seen = [...document.querySelectorAll(".st-mark, .st-time, .st-nav, .st-play, .st-strip, .st-items ol, .st-items .st-more, .st-foot a, .st-foot p, .st-zero, .st-next, .st-skill, .st-job, .st-contact, .st-tower, .st-blow, .st-hint")].filter((node) => node.offsetWidth && node.textContent && getComputedStyle(node).visibility !== "hidden").map((node) => [node.className || node.textContent.slice(0, 20), node.getBoundingClientRect()]), out = [];
    for (const [name, box] of seen) if (box.left < -0.5 || box.top < -0.5 || box.right > innerWidth + 0.5 || box.bottom > innerHeight + 0.5) out.push(`${name} leaves the window`);
    for (const [i, [name, a]] of seen.entries()) for (const [other, b] of seen.slice(i + 1)) if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push(`${name} lies on ${other}`);
    for (const node of document.querySelectorAll(".st-tech li, .st-large, .st-role, .st-where, .st-did li, .st-legend li, .st-acts > *, .st-strip-label")) { const range = document.createRange(); range.selectNodeContents(node); const text = range.getBoundingClientRect(), box = node.closest(".st-own, .st-strip")?.getBoundingClientRect(); if (box && node.offsetWidth && text.width && (text.right > box.right + 1.5 || text.left < box.left - 1.5)) out.push(`"${node.textContent.slice(0, 30)}" is wider than its place`); }
    const links = [...document.querySelectorAll(".st-nav a")].map((link) => [link.textContent, link.getBoundingClientRect(), link.closest("nav").getBoundingClientRect()]);
    links.forEach(([name, box, nav], i) => { if (box.height > 24 || box.right > nav.right + 0.5 || (i && box.left < links[i - 1][1].right + 3)) out.push(`"${name}" of the sections has no room`); });
    return out;
  };
  // What he did at a job, opened: all of it can be read, it lies on nothing and can be closed again.
  const opened = async (page) => {
    const button = page.locator(".st-did .st-line"), wrong = [];
    if (!await button.isVisible()) return wrong;
    await button.click(); await page.waitForTimeout(300); wrong.push(...await page.evaluate(laid));
    wrong.push(...await page.evaluate(() => {
      const box = document.querySelector(".st-did"), shut = box.querySelector(".st-line"), out = [], under = (node) => { const { left, right, top, bottom } = node.getBoundingClientRect(); return node.contains(document.elementFromPoint((left + right) / 2, (top + bottom) / 2)); };
      if (!under(shut)) out.push("cannot be closed again");
      box.scrollTop = 1e5; const last = [...box.querySelectorAll("li")].at(-1).getBoundingClientRect(), all = box.getBoundingClientRect();
      if (last.bottom > shut.getBoundingClientRect().top + 2 || all.bottom > innerHeight) out.push("its end cannot be read");
      if (box.scrollTop && !/auto|scroll/.test(getComputedStyle(box).overflowY)) out.push("does not scroll");
      return out;
    }));
    await button.click(); if (await page.evaluate(() => document.querySelector(".st-did").classList.contains("all"))) wrong.push("stays open");
    return wrong.map((what) => `the opened job: ${what}`);
  };
  for (const path of ["/simple/", "/en/simple/"]) {
    for (const [width, height] of [[320, 568], [360, 740], [430, 932], [768, 1024], [1024, 768], [1280, 720], [1440, 900], [1920, 1080], [2560, 1300], [844, 390], [667, 375], [1024, 480]]) {
      const where = `the stage of ${path} at ${width}x${height}`, { page, context, errors, up } = await open(path, { width, height });
      if (!await up()) { fail(where, `did not come up: ${errors.join(" ")}`); await context.close(); continue; }
      await page.waitForTimeout(1200);
      const wrong = await page.evaluate(laid);
      // The other sections: the same rules for the words each of them brings.
      for (const id of ["skills", "experience", "about", "contact"]) {
        if (id === "about" && await page.evaluate(() => { const root = document.querySelector("#stage"); root.scrollTop = 1e4; const slid = root.scrollTop; root.scrollTop = 0; return slid; })) wrong.push("#experience: the stage can be scrolled out of the window");
        await page.evaluate((name) => document.querySelector(`.st-nav a[href="#${name}"]`).click(), id);
        await page.waitForFunction((name) => { const { section, words } = document.querySelector("#stage").dataset; return section === name && words === "in"; }, id).catch(() => wrong.push(`#${id} does not come`));
        await page.waitForTimeout(900); wrong.push(...(await page.evaluate(laid)).map((what) => `#${id}: ${what}`));
        if (id === "experience") wrong.push(...await opened(page));
      }
      for (const problem of [...wrong, ...errors.map((error) => `script: ${error}`)]) fail(where, problem);
      await context.close();
    }
  }
  { // The very first visit, by a link to a project: the field of the loader has to be gone although a sheet lies over the stage.
    const { page, context, up } = await open("/simple/#genesis", { width: 1024, height: 700, first: true });
    if (!await up()) fail("the stage", "the loader stays behind the sheet of a link to a project");
    await page.waitForFunction(() => document.querySelector(".st-sheet:not([hidden]) h2")?.textContent === "Genesis", null).catch(() => fail("the stage", "a link to a project does not open its sheet after the loader"));
    await context.close();
  }
  { // Less motion, and the stage chosen all the same: nothing moves by itself there, but it may not come to rest half built.
    const { page, context, up } = await open("/simple/?stage", { width: 1024, height: 700, reducedMotion: "reduce" });
    await page.click(".to-stage"); if (!await up()) fail("the calm stage", "did not come up");
    await page.waitForFunction(() => { // every card and every house of the first section, whole; one house may be away altogether, where it would hide his hat
      const parts = []; let away = 0; window.stage?.stage.world.traverse(({ material }) => { const { uGone, uShow } = material?.uniforms ?? {}; if (uGone?.value >= 1) away += 1; else if (uGone || uShow) parts.push(uGone ? uGone.value <= 0.01 : uShow.value >= 0.99); });
      return parts.length > 14 && away <= 1 && parts.every(Boolean);
    }, null).catch(() => fail("the calm stage", "it rests before its cards and houses are there"));
    await context.close();
  }
  { // Whoever only turns the wheel is told after one round which section comes next, in every one of them, and gets there.
    const { page, context, up } = await open("/simple/", { width: 1024, height: 700 }), ids = ["projects", "skills", "experience", "about", "contact"];
    if (!await up()) fail("the stage", "did not come up for the round");
    else for (const [i, id] of ids.entries()) {
      const name = await page.evaluate((to) => document.querySelector(`.st-nav a[href="#${to}"]`).textContent, ids[(i + 1) % ids.length]);
      await page.evaluate(() => { for (let n = 0; n < 60; n += 1) document.querySelector(".st-canvas").dispatchEvent(new WheelEvent("wheel", { deltaY: 100, bubbles: true, cancelable: true })); });
      if (!await page.waitForFunction((next) => { const node = document.querySelector(".st-next"); return !node.hidden && node.textContent.includes(next); }, name, { timeout: 60000 }).then(() => true, () => false)) { fail(`#${id} of the stage`, "a whole round does not name the next section"); break; }
      await page.click(".st-next"); if (!await page.waitForFunction((to) => { const { section, words } = document.querySelector("#stage").dataset; return section === to && words === "in"; }, ids[(i + 1) % ids.length], { timeout: 60000 }).then(() => true, () => false)) { fail(`#${id} of the stage`, "the line of the next section does not go there"); break; }
      await page.waitForTimeout(600);
    }
    await context.close();
  }
  { // In winter with the hat and in spring without it: the name of a job in front is clear of his hand, and with the mouse left on the menu one sees his face and not the underside of his chin.
    for (const [day, width, height] of [["2026-12-22", 1024, 768], ["2026-12-22", 1440, 900], ["2026-03-20", 1024, 768], ["2026-03-20", 844, 390]]) {
      const context = await browser.newContext({ viewport: { width, height } }), page = await context.newPage(), where = `#experience of the stage at ${width}x${height} on ${day}`; page.setDefaultTimeout(120000);
      await context.addInitScript(() => { window.stageForce = true; sessionStorage.setItem("stageSeen", "1"); }); await page.clock.install({ time: new Date(`${day}T15:00:00+05:00`) }); await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
      await page.goto(`${site}/simple/?stage#experience`, { waitUntil: "load" }); await page.waitForFunction(() => window.stage && document.querySelector("#stage").dataset.words === "in").catch(() => fail(where, "did not come up"));
      await page.mouse.move(width * 0.85, height * 0.02, { steps: 3 });
      const longest = await page.evaluate(() => {
        const rows = [...document.querySelectorAll(".st-rows button")], row = rows.reduce((most, one, i) => (one.offsetWidth > rows[most].offsetWidth ? i : most), 0), { input } = window.stage.stage;
        input.touched(60000); input.bring(row, rows.length); return row;
      });
      await page.waitForFunction((row) => { const { turn } = window.stage.stage; return document.querySelectorAll(".st-rows button")[row].hasAttribute("aria-current") && Math.abs(turn.aim - turn.at) < 0.01; }, longest).catch(() => fail(where, "the longest name does not come to the front")); await page.waitForTimeout(3000);
      const { room, back } = await page.evaluate((row) => {
        const { figure, view } = window.stage.stage, unit = view.height / view.tall, rows = figure.outline(new Array(200), view), box = document.querySelectorAll(".st-rows button")[row].getBoundingClientRect(), caps = figure.uniforms.uCaps.value;
        let left = 1e9; for (let i = Math.floor((box.top + box.height * 0.2) / view.height * 200); i <= (box.bottom - box.height * 0.2) / view.height * 200; i += 1) if (rows[i]) left = Math.min(left, view.width / 2 + rows[i][0] * unit);
        return { room: (left - box.right) / unit, back: Math.atan2(caps[4].z - caps[5].z, caps[5].y - caps[4].y) * 180 / Math.PI }; // the third of his parts is the head: from the chin up
      }, longest);
      if (room < 0) fail(where, "his hand covers the name in front");
      if (back > 10) fail(where, `his head is tipped back by ${Math.round(back)} degrees with the mouse on the menu`);
      await context.close();
    }
  }
  { // The page is as long and its links land in the same place, whether one comes to it directly, from the stage, or because the stage failed.
    const measure = (page) => page.evaluate(() => ({ high: document.querySelector("#projects").offsetHeight, off: Math.round(document.querySelector("#experience").getBoundingClientRect().top) }));
    for (const size of [{ width: 390, height: 844 }, { width: 1440, height: 810 }]) {
      const seen = {}, one = async (what, path, list, before, act) => {
        const context = await browser.newContext({ viewport: size, isMobile: size.width < 700, hasTouch: size.width < 700 }), page = await context.newPage(); page.setDefaultTimeout(120000);
        await context.addInitScript((stored) => { window.stageForce = true; sessionStorage.setItem("stageSeen", "1"); if (stored) localStorage.setItem("simpleView", "list"); }, list);
        await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort()); if (before) await page.route(before, (route) => route.abort());
        await page.goto(`${site}${path}`, { waitUntil: "load" }); await act?.(page);
        await page.waitForFunction(() => !document.documentElement.classList.contains("on-stage")).catch(() => fail(what, "the page does not come back")); await page.waitForTimeout(700);
        seen[what] = await measure(page); await context.close();
      };
      await one("a direct visit", "/simple/#experience", true);
      await one(`"As a list"`, "/simple/#experience", false, null, async (page) => { await page.waitForFunction(() => document.querySelector("#stage").dataset.words === "in"); await page.click(".st-list"); });
      await one("a stage that cannot be fetched", "/simple/#experience", false, /\/stage-[^/]*\.js/);
      await one("no script of the stage", "/simple/#experience", false, /\/boot-[^/]*\.js/);
      await one("a section that cannot be fetched", "/simple/", false, /\/experience-[^/]*\.js/, async (page) => { await page.waitForFunction(() => document.querySelector("#stage").dataset.words === "in"); await page.click('.st-nav a[href="#experience"]'); });
      for (const [what, { high, off }] of Object.entries(seen)) if (Math.abs(high - seen["a direct visit"].high) > 2 || Math.abs(off - seen["a direct visit"].off) > 4 || Math.abs(off) > 120) fail(`${what} at ${size.width}px`, `the page has ${high}px of projects and #experience at ${off}px, a direct visit ${JSON.stringify(seen["a direct visit"])}`);
    }
  }
  // Addresses, keys, the sheet of a project, the way to the list and back.
  const { page, context, errors, up } = await open("/simple/#genesis", { width: 1024, height: 700 });
  const at = () => page.evaluate(() => ({ hash: location.hash, sheet: document.querySelector(".st-sheet:not([hidden]) h2")?.textContent ?? null, section: document.querySelector("#stage").dataset.section, focus: document.activeElement?.className ?? "" }));
  const expect = async (what, test) => { for (const end = Date.now() + 40000; Date.now() < end;) { if (test(await at())) return; await page.waitForTimeout(100); } fail("the stage", `${what}: ${JSON.stringify(await at())}`); };
  if (!await up()) fail("the stage", "did not come up at #genesis");
  else {
    await expect("#genesis opens its sheet", ({ sheet }) => sheet === "Genesis");
    await page.keyboard.press("ArrowRight"); await expect("the next project", ({ sheet, hash }) => sheet && sheet !== "Genesis" && hash !== "#genesis");
    await page.keyboard.press("Escape"); await expect("Esc closes the sheet", ({ sheet }) => sheet === null);
    for (const id of ["skills", "experience", "about", "contact"]) { await page.click(`.st-nav a[href="#${id}"]`); await expect(`#${id}`, ({ hash, section }) => hash === `#${id}` && section === id); await page.waitForTimeout(500); }
    await page.goBack(); await expect("back to #about", ({ section }) => section === "about");
    await page.goForward(); await expect("forward to #contact", ({ section }) => section === "contact");
    await page.click('.st-nav a[href="#projects"]'); await expect("#projects", ({ section }) => section === "projects"); await page.waitForTimeout(600);
    await page.evaluate(() => document.querySelectorAll(".st-items li button")[3].focus()); await page.keyboard.press("Enter"); await page.waitForTimeout(1500); await page.keyboard.press("Enter");
    await expect("the row pressed twice opens its project", ({ sheet, focus }) => sheet !== null && /st-|^$/.test(focus)); await page.keyboard.press("Escape"); await expect("and closes", ({ sheet }) => sheet === null);
    if (!await page.evaluate(() => document.activeElement.matches(".st-items li button:focus-visible"))) fail("the stage", "after Esc the focus is not back in the row that opened the project");
    await page.click(".st-list"); if (await covered(page) || await page.evaluate(() => localStorage.getItem("simpleView")) !== "list") fail("the stage", `"As a list" does not give the page`);
    await page.reload(); if (await covered(page)) fail("the stage", "the choice of the list is forgotten");
    await page.click(".to-stage"); if (!await up() || !await covered(page)) fail("the stage", "no way back from the list");
  }
  for (const error of errors) fail("the stage", `script: ${error}`);
  await context.close();
}

// The list itself, which the owner edits by hand: one title per line, known values, watching, then planned, then watched.
{
  const ORDER = ["watching", "planned", "watched"], lines = readFileSync("data/watchlist.json", "utf8").trim().split("\n");
  if (lines.length !== watchlist.length + 2) fail("data/watchlist.json", "not one title per line");
  const count = (value) => value === null || (Number.isInteger(value) && value > 0);
  watchlist.forEach((item, i) => {
    const where = `data/watchlist.json, line ${i + 2}`;
    if (!/^[a-z0-9-]+$/.test(item.id ?? "") || watchlist.findIndex((other) => other.id === item.id) !== i) fail(where, `id "${item.id}" is not unique`);
    if (!item.ru?.trim() || !item.en?.trim() || /[\u0400-\u04ff]/.test(item.en)) fail(where, "ru and en names");
    if (!["anime", "series", "film"].includes(item.type)) fail(where, `type ${item.type}`);
    if (!ORDER.includes(item.status)) fail(where, `status ${item.status}`);
    else if (i && ORDER.indexOf(item.status) < ORDER.indexOf(watchlist[i - 1].status)) fail(where, "out of order: watching, planned, watched");
    if (!count(item.season ?? null) || !count(item.episode ?? null) || !Number.isInteger(item.year)) fail(where, "season, episode or year");
    for (const key of ["link", "poster"]) if (!/^https:\/\/[^\s"<>]+$/.test(item[key] ?? "")) fail(where, `${key} is not an https address`);
  });
}

const meta = (html, key) => new RegExp(`<meta (?:name|property)="${key.replace(/[:.]/g, "\\$&")}" content="([^"]*)"`).exec(html)?.[1];
const jsonLd = (name, html) => {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  if (blocks.length !== 1) fail(name, `${blocks.length} JSON-LD blocks`);
  try { return JSON.parse(blocks[0]?.[1] ?? "null"); } catch (error) { fail(name, `JSON-LD: ${error.message}`); return null; }
};

for (const [name, lang, path] of [["simple/index.html", "ru", "/simple/"], ["en/simple/index.html", "en", "/en/simple/"]]) {
  const html = read(name);
  wellFormed(name, html);
  if (!html.startsWith("<!doctype html>")) fail(name, "no doctype");
  if (!html.includes(`<html lang="${lang}">`)) fail(name, `lang is not ${lang}`);
  const title = /<title>([^<]+)<\/title>/.exec(html)?.[1] ?? "";
  if (title.length < 20 || title.length > 70) fail(name, `title of ${title.length} characters: ${title}`);
  const description = meta(html, "description") ?? "";
  if (description.length < 70 || description.length > 170) fail(name, `description of ${description.length} characters`);
  if ((html.match(/<h1\b/g) ?? []).length !== 1) fail(name, "not exactly one h1");
  if (!html.includes(`<link rel="canonical" href="${SITE}${path}">`)) fail(name, "canonical");
  for (const code of ["ru", "en", "x-default"]) if (!html.includes(`hreflang="${code}" href="${SITE}/`)) fail(name, `hreflang ${code}`);
  for (const key of ["og:title", "og:description", "og:url", "og:image", "og:image:alt", "og:locale", "og:locale:alternate", "twitter:card"]) if (!meta(html, key)) fail(name, `no ${key}`);
  if (meta(html, "og:url") !== `${SITE}${path}`) fail(name, "og:url");
  if (meta(html, "og:locale") !== (lang === "ru" ? "ru_RU" : "en_US")) fail(name, "og:locale");
  if (!/^https:\/\/akasymov\.com\/assets\/og\.jpg$/.test(meta(html, "og:image"))) fail(name, "og:image is not absolute");
  for (const [img] of html.matchAll(/<img\b[^>]*>/g)) {
    if (!/\salt="[^"]+"/.test(img)) fail(name, `no alt: ${img.slice(0, 80)}`);
    if (!/\swidth="\d+"/.test(img) || !/\sheight="\d+"/.test(img)) fail(name, `no size: ${img.slice(0, 80)}`);
  }
  // Every address of this site leads to a file.
  for (const [, href] of html.matchAll(/(?:href|src)="(\/[^"]*)"/g)) if (!exists(href)) fail(name, `${href} is missing`);
  for (const [, href] of html.matchAll(/url\((\/[^)]+)\)/g)) if (!exists(href)) fail(name, `${href} is missing`);
  for (const [, set] of html.matchAll(/srcset="([^"]*)"/g)) for (const [href] of set.split(", ").map((part) => part.split(" "))) if (href.startsWith("/") && !exists(href)) fail(name, `${href} is missing`);
  // The watchlist, right before the contacts: every title of data/watchlist.json with its link, a poster for those watched now.
  const watch = /<section id="watchlist"[\s\S]*?<\/section>(?=\s*<section id="contact")/.exec(html)?.[0] ?? "";
  if (!watch) fail(name, "the watchlist is not right before the contacts");
  for (const item of watchlist) {
    if (!watch.includes(`href="${item.link}"`)) fail(name, `the watchlist has no ${item.id}`);
    if (item.status === "watching" && !watch.includes(`src="${item.poster}"`)) fail(name, `no poster of ${item.id}, watched now`);
  }
  if (!watch.includes('referrerpolicy="no-referrer"')) fail(name, "posters send the referrer");
  for (const [img] of html.matchAll(/<img\b[^>]*src="https:[^>]*>/g)) if (!img.includes('referrerpolicy="no-referrer"')) fail(name, `a picture of another site gets the referrer: ${img.slice(0, 80)}`);
  // The page's own scripts compile.
  for (const [, code] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) try { new Function(code); } catch (error) { fail(name, `script: ${error.message}`); }
  for (const project of portfolio.projects) if (!html.includes(`id="${project.slug}"`)) fail(name, `no project ${project.slug}`);
  // Ways into the game. The first screen has the door in the name and the button in the bar, both saying it; the footer
  // ends with one. Pixel means door: whatever wears the game's font is a link into the game or inside one, and every
  // link into the game wears it.
  const sayGame = lang === "ru" ? "Открыть игру" : "Open the game";
  const hero = /<header class="mast">[\s\S]*?<\/section>/.exec(html)?.[0] ?? "";
  if (!/<a class="door" href="\/"/.test(hero) || !hero.includes(`${sayGame}</span></a>`)) fail(name, `no "${sayGame}" in the first screen`);
  const footer = html.slice(html.indexOf("<footer"));
  if (!/<a class="gate pix" href="\/">/.test(footer)) fail(name, "no way into the game in the footer");
  for (const problem of doors(html)) fail(name, problem);
  // A walk on the island leads to a place that the game knows (src/features/travel.js).
  for (const [, id] of html.matchAll(/href="\/#tp=([^"]*)"/g)) if (!DEEP_LINKS.includes(id)) fail(name, `/#tp=${id} is no place of the game`);
  for (const [, href] of html.matchAll(/href="(\/#[^"]*)"/g)) if (!/^\/#tp=[\w-]+$/.test(href)) fail(name, `${href} is no address of the game`);
  // Headings go down one step at a time, so that a screen reader's outline has no holes.
  let level = 0;
  for (const [, tag] of html.replace(/<script\b[\s\S]*?<\/script>/g, "").matchAll(/<h([1-6])\b/g)) {
    if (+tag > level + 1) fail(name, `<h${tag}> after <h${level}>`);
    level = +tag;
  }
  // The colours of :root are set nowhere else: the hero once named its width --text, and its buttons lost their borders.
  const css = (/<style>([\s\S]*?)<\/style>/.exec(html)?.[1] ?? "").replace(/\/\*[\s\S]*?\*\//g, "");
  const blocks = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => [selector.trim(), [...body.matchAll(/(--[\w-]+)\s*:/g)].map(([, prop]) => prop)]);
  const palette = new Set(blocks.filter(([selector]) => selector === ":root").flatMap(([, props]) => props));
  if (!palette.has("--ink") || !palette.has("--paper")) fail(name, "no colours in :root");
  for (const [selector, props] of blocks) if (selector !== ":root") for (const prop of props) if (palette.has(prop)) fail(name, `"${selector}" sets ${prop}, a colour of :root`);
  // The first screen, compressed as it is sent: the page, the fonts this language can ask for (the game's pixel font too),
  // the biggest picture of the door in the name and the block of grass.
  const preload = /<link rel="preload" href="([^"]+)" as="font"/.exec(html)?.[1] ?? "";
  const door = /<a class="door"[\s\S]*?<\/a>/.exec(html)?.[0] ?? "";
  const doorPictures = [...door.matchAll(/srcset="([^"]*)"/g)].flatMap(([, set]) => set.split(", ").map((part) => part.split(" ")[0]));
  const faces = [...css.matchAll(/url\((\/[^)]+\.woff2)\)/g)].map(([, href]) => href).filter((href) => lang === "ru" || !href.includes("-cyr"));
  const grass = /--grass: url\(([^)]+)\)/.exec(css)?.[1];
  if (!preload || !doorPictures.length || !grass) fail(name, "no font, no door picture or no grass in the first screen");
  else if (!faces.includes(preload)) fail(name, `the preloaded font ${preload} is not one of the page`);
  else {
    const size = (href) => (exists(href) ? statSync(`${out}${href}`).size : 0);
    const biggest = Math.max(...doorPictures.map(size));
    const weight = gzipSync(html).length + faces.reduce((sum, href) => sum + size(href), 0) + biggest + size(grass);
    if (weight > 300 * 1024) fail(name, `the first screen weighs ${Math.round(weight / 1024)} KB`);
    weights.push(`${name} ${Math.round(weight / 1024)} KB (page ${Math.round(gzipSync(html).length / 1024)} KB gzip)`);
  }
  // The stage over the page (src/stage/). Without it the page is whole: nothing in the served HTML hides it, only a script does.
  if (/<html[^>]*class=/.test(html) || !/\.to-stage\[hidden\], \.stage-loader \{ display: none; \}/.test(css)) fail(name, "the page is hidden or the loader shown before any script has run");
  if (!/<button type="button" class="to-stage"[^>]*hidden>/.test(html)) fail(name, "no hidden button of the way to the stage");
  if (!/onerror="thePage\(\)"/.test(html) || !/window\.thePage = [\s\S]{0,80}classList\.remove\("on-stage"\)/.test(html) || !/class="stage-skip" onclick=/.test(html) || !html.includes("prefers-reduced-motion: reduce") || !html.includes("saveData")) fail(name, "the page does not come back when the stage cannot run or is not wanted");
  const stage = JSON.parse(/<script type="application\/json" id="stage-data">([\s\S]*?)<\/script>/.exec(html)?.[1] ?? "null");
  if (!stage) fail(name, "no data of the stage");
  else {
    for (const id of ["projects", "skills", "experience", "about", "contact"]) if (!html.includes(`id="${id}"`) || !stage.say.sections[id] || !(stage[id]?.text ?? stage[id])?.length) fail(name, `the stage or the page has no #${id}`);
    for (const { slug, house } of stage.projects) if (Boolean(house) !== DEEP_LINKS.includes(slug)) fail(name, `the stage is wrong about a house of ${slug} on the island`);
    for (const { slug } of [...portfolio.projects, { slug: "yours" }]) if (!stage.projects.some((item) => item.slug === slug) || !html.includes(`id="${slug}"`)) fail(name, `no ${slug} on the stage or in the page`);
    // Everything it loads: the code, the models of the houses, a card for every project. Compressed as it is sent.
    const file = (href) => { if (!exists(href)) { fail(name, `${href} is missing`); return 0; } const bytes = readFileSync(`${out}${href}`); return /\.(js|css)$/.test(href) ? gzipSync(bytes).length : bytes.length; };
    const code = readdirSync(`${out}/simple/stage`).map((item) => `/simple/stage/${item}`), models = readdirSync(`${out}${base}/stage`).map((item) => `${base}/stage/${item}`);
    const places = [...new Set(stage.projects.flatMap((item) => item.places.map(({ src }) => src)))]; for (const src of places) file(src);
    const sum = (list) => Math.round(list.reduce((all, href) => all + file(href), 0) / 1024), both = sum([...code, stage.css, ...models]) - sum([stage.css]);
    const wide = both + sum(stage.projects.map(({ card }) => card)), narrow = both + sum(stage.projects.map(({ small }) => small)), boot = html.match(/src="(\/simple\/stage\/boot-[^"]+)"/)?.[1];
    if (!boot || file(boot) > 5 * 1024) fail(name, "the boot of the stage is missing or no longer small");
    if (wide > 1200) fail(name, `the stage weighs ${wide} KB`);
    if (narrow > wide * 0.85) fail(name, `the stage on a phone weighs ${narrow} KB, hardly less than ${wide} KB`);
    weights.push(`its stage ${wide} KB, on a phone ${narrow} KB`);
  }
  // Not a letter of Cyrillic on the English page: not in the text, the alt texts, the JSON-LD or the script's words.
  if (lang === "en") {
    const cyrillic = /.{0,30}[\u0400-\u04ff].{0,30}/.exec(html);
    if (cyrillic) fail(name, `Cyrillic: ${cyrillic[0]}`);
  }
  const data = jsonLd(name, html);
  const graph = data?.["@graph"] ?? [];
  const person = graph.find((item) => item["@type"] === "Person");
  if (data?.["@context"] !== "https://schema.org") fail(name, "@context");
  if (!person?.name || !person.jobTitle || !person.url || !person.sameAs?.includes(portfolio.links.github) || !person.knowsAbout?.length) fail(name, "Person is not complete");
  if (graph.filter((item) => /CreativeWork|SoftwareSourceCode/.test(item["@type"])).length !== portfolio.projects.length) fail(name, "not every project in JSON-LD");
  if (!graph.some((item) => item["@type"] === "ProfilePage" && item.mainEntity?.["@id"] === person?.["@id"])) fail(name, "no ProfilePage of the Person");
  for (const item of graph) for (const key of ["url", "image"]) if (item[key] && !/^https:\/\//.test(item[key])) fail(name, `${item["@id"]} ${key} is not absolute`);
}

// Every render of the island is there, in every size the page asks for, and every piece cut out of one; every font.
for (const name of [...RENDERS, ...Object.keys(CUTS)]) {
  const source = CUTS[name]?.from ?? name;
  if (!existsSync(`work/simple-pictures/${source}.webp`)) fail("work/simple-pictures", `${source}.webp is missing`);
  for (const width of widthsOf(name)) if (!existsSync(`${out}/simple/pictures/${name}-${width}.webp`)) fail("simple/pictures", `${name}-${width}.webp was not made`);
}
for (const name of FONTS) if (!existsSync(`assets/fonts/${name}.woff2`)) fail("assets/fonts", `${name}.woff2 is missing`);
// The fonts' licences are named where the site names its authors.
const credits = readFileSync("credits.html", "utf8");
for (const lang of ["en", "ru"]) if (!/6g-studio\.com[\s\S]{0,200}Evan Fasquelle/.test(new RegExp(`<main lang="${lang}"[\\s\\S]*?</main>`).exec(credits)?.[0] ?? "")) fail("credits.html", `the ${lang} part does not name whose idea the stage is`);
for (const [font, file] of [["Noto Serif Display", "NotoSerifDisplay-OFL.txt"], ["Geist", "Geist-OFL.txt"]]) {
  if (!credits.includes(font) || !credits.includes(`/assets/licenses/${file}`) || !existsSync(`assets/licenses/${file}`)) fail("credits.html", `no licence of ${font}`);
}

try { JSON.parse(/>([\s\S]*)<\/script>/.exec(rootJsonLd())[1]); } catch (error) { fail("index.html", `JSON-LD: ${error.message}`); }

// ---- llms.txt, sitemap.xml, robots.txt ----
for (const name of ["llms.txt", "llms-full.txt"]) {
  const text = read(name);
  if (!/^# .+\n\n> .+/.test(text)) fail(name, "does not start with a title and a summary");
  for (const [, href] of text.matchAll(/\]\(([^)]+)\)/g)) if (!/^https:\/\//.test(href)) fail(name, `${href} is not absolute`);
  for (const [, path] of text.matchAll(/https:\/\/akasymov\.com(\/[^\s)]*)/g)) if (!exists(path)) fail(name, `${path} is missing`);
}
const sitemap = read("sitemap.xml");
if (!sitemap.startsWith('<?xml version="1.0" encoding="UTF-8"?>')) fail("sitemap.xml", "no XML declaration");
for (const [, path] of sitemap.matchAll(/<loc>https:\/\/akasymov\.com(\/[^<]*)<\/loc>/g)) if (path !== "/" && !exists(path)) fail("sitemap.xml", `${path} is missing`);
if ((sitemap.match(/<url>/g) ?? []).length !== (sitemap.match(/<\/url>/g) ?? []).length) fail("sitemap.xml", "<url> not closed");
const robots = read("robots.txt");
for (const bot of ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-User", "Claude-SearchBot", "PerplexityBot", "Perplexity-User", "Google-Extended", "Applebot-Extended"]) {
  const group = new RegExp(`User-agent: ${bot}\\n(?:User-agent: .+\\n)*((?:(?:Allow|Disallow): .*\\n)+)`).exec(robots)?.[1] ?? "";
  if (!group.includes("Allow: /\n") || /Disallow: \/\n/.test(group)) fail("robots.txt", `${bot} is not let in`);
}
if (!robots.includes(`Sitemap: ${SITE}/sitemap.xml`)) fail("robots.txt", "no Sitemap");

await layout();
console.log(`${files.length} files in ${out}`);
console.log(`first screen: ${weights.join(", ")}`);
if (!process.argv[2]) rmSync(out, { recursive: true, force: true });
if (problems.length) { console.log(problems.join("\n")); process.exit(1); }
console.log("the simple mode is fine");
