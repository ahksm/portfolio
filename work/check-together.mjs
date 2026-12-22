// Three visitors at once in a real browser, one of them on a phone: they see each other walk, read each other, and play a
// round of TNT Run to the end while the third looks on.
//   npm start, then: node work/check-together.mjs [http://localhost:4173] [folder for pictures]
// Needs playwright-core: set PLAYWRIGHT to a folder that has it in node_modules, and CHROMIUM to a browser if it is not the one of playwright.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";

const url = (process.argv[2] ?? "http://localhost:4173").replace(/\/$/, ""), out = process.argv[3];
const { chromium } = createRequire(process.env.PLAYWRIGHT ? `${process.env.PLAYWRIGHT}/` : import.meta.url)("playwright-core");
if (out) mkdirSync(out, { recursive: true });
let failures = 0;
const report = (ok, what, details = "") => { if (!ok) failures += 1; console.log(`${ok ? "ok  " : "FAIL"} ${what}${details ? `: ${details}` : ""}`); };
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: (process.env.CHROMIUM_ARGS ?? "").split(" ").filter(Boolean) });
const errors = [];
const SLOW = { timeout: 180000 }; // three islands in one browser take their time

async function visitor(name, options) {
  const context = await browser.newContext({ ...options, locale: "ru-RU" });
  if (name) await context.addCookies([{ name: "voxelName", value: encodeURIComponent(name), url }]);
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(`${name || "guest"}: ${error.message}`));
  await page.addInitScript((who) => {
    localStorage.voxelSettings = JSON.stringify({ lang: "ru", music: 0, sound: 0, snow: "off", allay: "off" });
    localStorage.voxelProgress = JSON.stringify({ shown: ["about", "projects", "skills", "experience", "github", "contact"], tutorialDone: true });
    if (who) localStorage.voxelPlayer = JSON.stringify({ name: who });
  }, name);
  await page.goto(url);
  await page.locator("#play-button").click(SLOW);
  await page.waitForTimeout(1500);
  // Nobody holds the mouse here, so there is no pointer lock: the page is told that it is being played.
  await page.evaluate(() => { const v = window.__voxel; if (!v.player.touchActive) Object.defineProperty(v.controls, "isLocked", { get: () => true, set() {} }); });
  return page;
}
const warp = (page, feet, yaw, pitch = 0) => page.evaluate((to) => window.__voxel.game.warp(...to), [feet, yaw, pitch]);
const see = (page) => page.evaluate(() => { const { multi } = window.__voxel.game; return Object.fromEntries([...multi.others.values()].map((one) => [multi.nameOf(one.id), { x: one.body.pos.x, z: one.body.pos.z, visible: one.body.visible }])); });
const text = (page, what) => page.evaluate((where) => [...document.querySelectorAll(where)].map((node) => node.textContent), what);
const until = (page, test, arg) => page.waitForFunction(test, arg, { timeout: 60000 }).then(() => true, () => false);
const picture = async (page, name) => { if (out) await page.screenshot({ path: `${out}/${name}.png` }); };

const A = await visitor("Nurik_07", { viewport: { width: 1280, height: 720 } });
const B = await visitor("Sabina", { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const C = await visitor("", { viewport: { width: 640, height: 360 } });
const all = [A, B, C];

// ---- They meet ----
for (const page of all) report(await until(page, () => window.__voxel.game.multi.count === 2), "sees two others", (await text(page, ".others-count span")).join());
await Promise.all([warp(A, [0.5, 52.55, -2.5], 0), warp(B, [-0.7, 52.55, 0.8], 160), warp(C, [1.9, 52.55, 1.4], 200)]);
await A.waitForTimeout(1500);
const before = (await see(A)).Sabina;
await B.evaluate(async () => { const { keys } = window.__voxel; keys.add("KeyW"); await new Promise((done) => setTimeout(done, 1500)); keys.delete("KeyW"); });
await until(B, () => Math.hypot(window.__voxel.player.vel.x, window.__voxel.player.vel.z) < 0.002); // a slow machine takes longer to come to a stand
await A.waitForTimeout(1200);
const after = (await see(A)).Sabina, there = await B.evaluate(() => ({ x: window.__voxel.player.pos.x, z: window.__voxel.player.pos.z }));
report(Math.hypot(after.x - before.x, after.z - before.z) > 0.2, "a walk is seen by another", `${Math.hypot(after.x - before.x, after.z - before.z).toFixed(1)} blocks`);
report(Math.hypot(after.x - there.x, after.z - there.z) < 0.15, "and ends where it ended", `${Math.hypot(after.x - there.x, after.z - there.z).toFixed(2)} blocks off`);

// ---- They talk ----
await B.evaluate(() => { document.querySelector(".simple-box")?.remove(); window.__voxel.game.openChat(""); });
await B.keyboard.type("привет! <b>пойдём</b> в TNT Run?");
await B.keyboard.press("Enter");
report(await until(A, () => [...document.querySelectorAll(".chat-log p")].some((line) => line.textContent.includes("<Sabina> привет! <b>пойдём</b> в TNT Run?") && !line.querySelector("b"))), "a line reaches the others as text, not as HTML");
await picture(A, "together");
await B.keyboard.press("Escape");
await C.keyboard.down("Tab"); await C.waitForTimeout(500);
report((await text(C, ".others-rows > *")).length === 3, "Tab lists the three of them", (await text(C, ".others-rows > *")).join(", "));
await C.keyboard.up("Tab");

// ---- B calls, C joins, A only looks ----
await Promise.all([warp(A, [13, 30.5, -0.5], 268, 24), warp(B, [13, 30.5, 1], 270), warp(C, [13, 30.5, 2.5], 270)]);
await A.waitForTimeout(3000);
await B.evaluate(() => { window.__voxel.game.games.start("tntrun"); });
report(await until(C, () => !document.querySelector(".round-box").hidden), "the others are invited", (await text(C, ".round-box h2")).join());
await picture(C, "invitation");
await C.keyboard.press("KeyJ");
await until(B, () => /2/.test(document.querySelector(".round-box p")?.textContent ?? ""));
await B.locator(".round-box .button").first().tap();
const run = (page) => page.evaluate(async () => { // round and round over the floor until it gives way for good
  const v = window.__voxel, { player } = v, from = performance.now();
  while (performance.now() - from < 60000 && !(v.game.games.running?.count === 0)) await new Promise((done) => setTimeout(done, 50));
  v.keys.add("KeyW");
  while (performance.now() - from < 120000 && v.game.games.running) {
    const a = Math.atan2(player.pos.z - 1, player.pos.x - 21) + 0.6, x = 21 + Math.cos(a) * 4, z = 1 + Math.sin(a) * 4;
    player.yaw = Math.atan2(player.pos.x - x, player.pos.z - z); v.camera.rotation.set(player.pitch, player.yaw, 0, "YXZ");
    await new Promise((done) => setTimeout(done, 40));
  }
  v.keys.delete("KeyW");
});
const running = Promise.all([run(B), run(C)]);
report(await until(A, () => [...window.__voxel.game.multi.others.values()].every(({ body }) => body.visible && body.pos.x > 15)), "whoever looks on sees both on the floor");
await A.waitForTimeout(6000);
await picture(A, "round");
report(!(await A.evaluate(() => window.__voxel.game.games.running)), "and is not in the round");
await running;
for (const page of [B, C]) report(await until(page, () => document.querySelectorAll(".round-box.board .rows p").length === 2), "the board has two places", (await text(page, ".round-box .rows p")).join(", "));
await picture(B, "board");
report((await text(A, ".chat-log p")).some((line) => line.includes("TNT Run: итоги")), "and the one who looked on reads the result");
report(!errors.length, "no errors on the pages", errors.join("; "));
await browser.close();
process.exit(failures ? 1 : 0);
