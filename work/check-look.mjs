// Where one looks, with a real mouse: blocks on the plot are put the way the visitor looks, and another visitor sees them
// face it. The other checks set the direction themselves, and so did not notice that the mouse turned the camera only.
//   npm start, then: node work/check-look.mjs [http://localhost:4173] [folder for pictures]
//   alone: ... check-look.mjs <address> "" alone, without a room (a built site on a plain server)
// Needs playwright-core: see work/check-together.mjs.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { BUILDS } from "../src/places.js";

const url = (process.argv[2] ?? "http://localhost:4173").replace(/\/$/, ""), out = process.argv[3], alone = process.argv[4] === "alone";
const { chromium } = createRequire(process.env.PLAYWRIGHT ? `${process.env.PLAYWRIGHT}/` : import.meta.url)("playwright-core");
if (out) mkdirSync(out, { recursive: true });
let failures = 0;
const report = (ok, what, details = "") => { if (!ok) failures += 1; console.log(`${ok ? "ok  " : "FAIL"} ${what}${details ? `: ${details}` : ""}`); };
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: (process.env.CHROMIUM_ARGS ?? "").split(" ").filter(Boolean) });
const errors = [], SLOW = { timeout: 180000 }, TAU = Math.PI * 2;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), degrees = (a) => Math.round((wrap(a) * 360) / TAU);
const WAYS = { north: 0, west: TAU / 4, south: TAU / 2, east: -TAU / 4 }; // of the camera

async function visitor(name) {
  const context = await browser.newContext({ viewport: { width: 960, height: 540 }, locale: "ru-RU" });
  if (alone) await context.route(/\/api\//, (route) => route.fulfill({ json: { builds: [], pictures: [], more: false } }));
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(`${name}: ${error.message}`));
  await page.addInitScript(() => {
    localStorage.voxelSettings = JSON.stringify({ lang: "ru", music: 0, sound: 0, snow: "off", allay: "off", time: "day" });
    localStorage.voxelProgress = JSON.stringify({ shown: ["about", "projects", "skills", "experience", "github", "contact"], tutorialDone: true });
  });
  await page.goto(url, SLOW);
  await page.locator("#play-button").click(SLOW);
  await page.waitForTimeout(1500);
  return page;
}
const picture = async (page, name) => { if (out) await page.screenshot({ path: `${out}/${name}.png` }); };
const camera = (page) => page.evaluate(() => { const { x, y } = window.__voxel.camera.rotation; return { yaw: y, pitch: x, locked: window.__voxel.controls.isLocked }; });
const hand = new Map(); // page -> where its mouse is
// Moves the mouse until the camera looks there.
async function turn(page, yaw, pitch) {
  // A picture of the other page may take the mouse away from this one: back into the game, as a visitor would.
  if (!(await camera(page)).locked) {
    await page.bringToFront();
    for (let i = 0; i < 20 && !(await camera(page)).locked; i += 1) { // the browser gives the mouse again a second or so after it was lost
      await page.evaluate(() => { const { gui, game } = window.__voxel; if (gui.screen) gui.back(); game.capturePointer(); });
      await page.waitForTimeout(400);
    }
  }
  let [x, y] = hand.get(page) ?? [480, 270];
  for (let i = 0; i < 60; i += 1) {
    const now = await camera(page), dx = -wrap(yaw - now.yaw) / 0.002, dy = -(pitch - now.pitch) / 0.002;
    if (Math.abs(dx) < 6 && Math.abs(dy) < 6) break;
    x += Math.max(-150, Math.min(150, dx)); y += Math.max(-150, Math.min(150, dy));
    await page.mouse.move(x, y);
    await page.waitForTimeout(25);
  }
  hand.set(page, [x, y]);
  await page.waitForTimeout(150);
}

// Whoever looks on comes first: the page opened last has the mouse. Nobody holds a mouse there, so it is told that it is being played.
const B = alone ? null : await visitor("B");
await B?.evaluate(() => Object.defineProperty(window.__voxel.controls, "isLocked", { get: () => true, set() {} }));
const A = await visitor("A");
await A.evaluate(() => window.__voxel.game.creative.start());
await A.waitForFunction(() => window.__voxel.game.creative.ready, null, SLOW);
await A.waitForTimeout(800);
const [cx, cy, cz] = BUILDS.corner, [W, , D] = BUILDS.size;
await A.evaluate((feet) => window.__voxel.game.warp(feet, 180), [cx + W / 2, cy + 0.55, cz + D / 2]); // the middle of the plot
await A.waitForTimeout(800);
report(await A.waitForFunction(() => window.__voxel.controls.isLocked, null, { timeout: 20000 }).then(() => true, () => false), "the mouse is held by the page");

// ---- Blocks ----
const LOOKING = ["oak_stairs", "oak_door", "oak_fence_gate"], TOWARDS = ["furnace", "chest", "carved_pumpkin"], BACK = { north: "south", south: "north", east: "west", west: "east" };
for (const [side, yaw] of Object.entries(WAYS)) {
  await turn(A, yaw, -0.72);
  for (const name of [...LOOKING, ...TOWARDS]) {
    const found = await A.evaluate((name) => {
      const { game, player } = window.__voxel, c = game.creative, before = new Map(), { x, y, z } = player.pos, state = (at) => game.world.stateName(game.world.stateAt(...at)) ?? "";
      const cells = []; for (let i = -5; i <= 5; i += 1) for (let j = -1; j <= 3; j += 1) for (let k = -5; k <= 5; k += 1) cells.push([Math.round(x) + i, Math.round(y) + j, Math.round(z) + k]);
      c.slots[game.slot].block = name; for (const at of cells) before.set(at.join(), state(at));
      window.__was = { cells, before };
    }, name).then(() => A.mouse.down({ button: "right" })).then(() => A.mouse.up({ button: "right" })).then(() => A.waitForTimeout(120)).then(() => A.evaluate((name) => {
      const { game } = window.__voxel, { cells, before } = window.__was, state = (at) => game.world.stateName(game.world.stateAt(...at)) ?? "";
      const put = cells.filter((at) => state(at) !== before.get(at.join()));
      const seen = put.map((at) => ({ at, name: game.world.nameAt(...at), props: game.world.propsAt(...at) }));
      window.__put = put;
      return { facing: seen.find((one) => one.name === name)?.props.facing ?? null };
    }, name));
    const want = LOOKING.includes(name) ? side : BACK[side];
    report(found.facing === want, `${name}, looking ${side}`, `${found.facing}`);
    if (name === "oak_stairs" || name === "furnace") await picture(A, `${name}-${side}`);
    await A.evaluate(() => window.__voxel.game.builder.put(window.__put.map((at) => ({ at, to: 0 }))));
    await A.waitForTimeout(60);
  }
}

// ---- Seen by another ----
if (B) {
  await A.evaluate(() => window.__voxel.game.warp([0.5, 52.55, -2.5], 0));
  await B.evaluate(() => window.__voxel.game.warp([0.5, 52.55, 1.5], 180));
  report(await B.waitForFunction(() => window.__voxel.game.multi.count >= 1, null, { timeout: 60000 }).then(() => true, () => false), "two visitors in one room");
  await A.waitForTimeout(1500);
  for (let i = 0; i < 8; i += 1) {
    const yaw = wrap((i * TAU) / 8 + 0.2), pitch = [0, -0.5, 0.4][i % 3];
    await turn(A, yaw, pitch);
    await B.waitForTimeout(1300);
    const real = await camera(A), seen = await B.evaluate(() => { const { body } = [...window.__voxel.game.multi.others.values()][0]; return { yaw: body.yaw - body.look.yaw, pitch: -body.look.pitch }; });
    report(Math.abs(wrap(real.yaw - yaw)) < 0.05 && Math.abs(wrap(seen.yaw - real.yaw)) < 0.09 && Math.abs(seen.pitch - real.pitch) < 0.09, `the head points where they look (${degrees(yaw)}°)`, `${degrees(real.yaw)}° is seen as ${degrees(seen.yaw)}°, up and down ${degrees(real.pitch)}° as ${degrees(seen.pitch)}°`);
    if (i % 2 === 0) await picture(B, `seen-${i}`);
  }
}
report(!errors.length, "no errors on the pages", errors.join("; "));
await browser.close();
process.exit(failures ? 1 : 0);
