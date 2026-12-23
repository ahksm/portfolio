// TNT Run cannot be cheated by standing still somewhere, and an honest run is not cut short: the real page in a browser.
//   npm start, then: node work/check-tntrun.mjs [http://localhost:4173]
// Needs playwright-core: see work/check-together.mjs.
import { createRequire } from "node:module";

const url = (process.argv[2] ?? "http://localhost:4173").replace(/\/$/, "");
const { chromium } = createRequire(process.env.PLAYWRIGHT ? `${process.env.PLAYWRIGHT}/` : import.meta.url)("playwright-core");
let failures = 0;
const report = (ok, what, details = "") => { if (!ok) failures += 1; console.log(`${ok ? "ok  " : "FAIL"} ${what}${details ? `: ${details}` : ""}`); };
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: (process.env.CHROMIUM_ARGS ?? "").split(" ").filter(Boolean) });
const context = await browser.newContext({ viewport: { width: 640, height: 360 }, locale: "ru-RU" }), page = await context.newPage(), errors = [], SLOW = { timeout: 180000 };
await context.route(/\/api\//, (route) => route.fulfill({ status: 404, json: {} })); // alone
page.on("pageerror", (error) => errors.push(error.message));
await page.addInitScript(() => {
  localStorage.voxelSettings = JSON.stringify({ lang: "ru", music: 0, sound: 0, snow: "off", allay: "off", shaders: "fast" });
  localStorage.voxelProgress = JSON.stringify({ shown: ["about", "projects", "skills", "experience", "github", "contact"], tutorialDone: true });
});
await page.goto(url, SLOW);
await page.locator("#play-button").click(SLOW);
await page.waitForTimeout(1500);
await page.evaluate(() => {
  const v = window.__voxel, { game, player, keys } = v;
  Object.defineProperty(v.controls, "isLocked", { get: () => true, set() {} }); // nobody holds the mouse here
  const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
  let mode = null; game.onTick(() => mode?.()); // mode: what the cheat does in every tick
  /** Plays a run: way(run) once it goes, then waits. -> { result, ran: ticks when way() was done, off: whether the page has said that only the floors count } */
  window.play = async (way, { each = null, most = 30000 } = {}) => {
    let result = null; const heard = (id, value) => { result = value; };
    game.on("result", heard);
    game.games.start("tntrun", { solo: true });
    const run = game.games.running, lines = document.querySelectorAll(".chat-log p").length;
    while (run.count > 0) await sleep(20);
    const start = performance.now();
    await way(run); const ran = run.ticks;
    mode = each ? () => { if (game.games.running === run && !run.splash) each(run); } : null;
    while (game.games.running === run && performance.now() - start < most) await sleep(20);
    mode = null; keys.clear();
    const ended = game.games.running !== run; if (!ended) game.games.leave();
    await sleep(300);
    return { ended, result, ran, last: run.fresh, ticks: run.ticks, off: [...document.querySelectorAll(".chat-log p")].slice(-6).some((line) => /Считается только пол арены/.test(line.textContent)) && (window.said = (window.said ?? 0) + 1) > 0 };
  };
  window.clearChat = () => { document.querySelector(".chat-log").replaceChildren(); };
  /** Runs round and round, as somebody does who plays well; jumps: with double jumps on the way. */
  window.circle = async (run, { ticks = Infinity, jumps = false } = {}) => {
    keys.add("KeyW");
    let n = 0;
    while (game.games.running === run && run.ticks < ticks && !run.splash) {
      const a = Math.atan2(player.pos.z - 1, player.pos.x - 21) + 0.6, r = 4.5 - (run.ticks % 240) / 80, x = 21 + Math.cos(a) * r, z = 1 + Math.sin(a) * r;
      player.yaw = Math.atan2(player.pos.x - x, player.pos.z - z); v.camera.rotation.set(player.pitch, player.yaw, 0, "YXZ");
      if (jumps && (n += 1) % 25 === 0) { if (player.onGround) player.wantJump = true; else player.airJump?.(); }
      await sleep(30);
    }
    keys.delete("KeyW");
  };
});
const seconds = (ticks) => `${(ticks / 20).toFixed(1)} s`;

// ---- Honest runs count in full ----
for (const jumps of [false, true, true]) {
  await page.evaluate(() => window.clearChat());
  const run = await page.evaluate((jumps) => window.play((run) => window.circle(run, { jumps }), { most: 240000 }), jumps);
  report(run.ended && !run.off && run.result === run.ticks && run.result - run.last < 80, `an honest run${jumps ? " with double jumps" : ""} counts to the water`, `${seconds(run.result ?? 0)}, last block at ${seconds(run.last)}`);
}

// ---- What carries without being the floor ends it ----
const spots = { "a ledge in the cave": [20, 22.5, -11], "another, further down": [15, 21.5, -12], "the top of a beam": [20, 21.5, 8], "a floor of planks at the side": [9, 27.5, -8] };
for (const [name, feet] of Object.entries(spots)) {
  await page.evaluate(() => window.clearChat());
  const run = await page.evaluate((feet) => window.play(async (run) => { await window.circle(run, { ticks: 40 }); run.warp(feet, 0, 0); }), feet);
  report(run.ended && run.off && run.result === run.last && run.result <= run.ran, name, `ran ${seconds(run.ran)}, counted ${seconds(run.result ?? 0)}`);
}
{
  await page.evaluate(() => window.clearChat());
  const run = await page.evaluate(() => window.play(async (run) => { await window.circle(run, { ticks: 40 }); }, { each: () => { const { player } = window.__voxel; player.vel.set(0, 0.0784, 0); player.pos.y = Math.max(player.pos.y, 27); } }));
  report(run.ended && run.off && run.result === run.last, "hanging in the air", `ran ${seconds(run.ran)}, counted ${seconds(run.result ?? 0)}`);
}
{
  const found = await page.evaluate(async () => {
    const { game, player } = window.__voxel, seen = {};
    await window.play(async (run) => {
      game.powers.give("slow_falling", 1000, 1); game.powers.give("jump_boost", 1000, 5); game.things.give("elytra");
      await new Promise((done) => setTimeout(done, 400));
      Object.assign(seen, { ...player.effects, wings: player.hasElytra, flying: player.canFly }); await window.circle(run);
    });
    return { ...seen, after: player.hasElytra };
  });
  report(!found.speed && !found.jump && !found.slowFalling && !found.wings && !found.flying, "effects and wings are taken back in a game", JSON.stringify(found));
  report(found.after, "the wings are there again after it");
}
report(!errors.length, "no errors on the page", errors.join("; "));
await browser.close();
process.exit(failures ? 1 : 0);
