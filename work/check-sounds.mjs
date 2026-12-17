// Plays everything once in a real browser and reports what stayed silent.
//   node work/check-sounds.mjs [http://localhost:4173]
// Needs playwright-core: set PLAYWRIGHT to a folder that has it in node_modules, and CHROMIUM to a browser if it is not the one of playwright.
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { blockSoundOf, materialOf } from "../src/blocksounds.js";

const url = process.argv[2] ?? "http://localhost:4173";
const { chromium } = createRequire(process.env.PLAYWRIGHT ? `${process.env.PLAYWRIGHT}/` : import.meta.url)("playwright-core");
const root = new URL("..", import.meta.url);
let failures = 0;
const report = (ok, what, details = "") => { if (!ok) failures += 1; console.log(`${ok ? "ok  " : "FAIL"} ${what}${details ? `: ${details}` : ""}`); };

// ---- On paper: every block of the world has a sound, every name in the code exists ----
const list = JSON.parse(readFileSync(new URL("assets/minecraft/sounds/sounds.json", root)));
const world = JSON.parse(readFileSync(new URL("assets/imported/world.json", root)));
const blocks = [...new Set(world.palette.map(({ name }) => name))];
const unknown = blocks.filter((name) => materialOf(name) === null);
report(!unknown.length, `${blocks.length} kinds of blocks have a sound`, unknown.join(" "));
const mute = blocks.filter((name) => materialOf(name)).flatMap((name) => ["step", "dig", "break", "place"].filter((action) => !list.events[blockSoundOf(name, action)?.event]).map((action) => `${name} ${action}`));
report(!mute.length, "their steps, digging, breaking and placing exist", mute.join(", "));
const sources = [...readdirSync(new URL("src", root), { recursive: true })].filter((f) => f.endsWith(".js")).map((f) => [f, readFileSync(new URL(`src/${f}`, root), "utf8")]);
const used = new Map(); // names in calls like audio.play("teleport") and mob.say("cat_hiss")
for (const [file, code] of sources) {
  for (const [, , args] of code.matchAll(/\b(audio\.(?:play|ui)\??\.?|audio\.play\?\.|(?<!game)\.say|(?<![\w.])sound)\(([^;]*?)[);]/g)) for (const [, name] of args.matchAll(/"([a-z][a-z_.]+)"/g)) { if (name !== "true" && !name.endsWith("_")) used.set(name, file); }
}

// ---- In the browser ----
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ["--autoplay-policy=user-gesture-required", ...(process.env.CHROMIUM_ARGS ?? "").split(" ").filter(Boolean)] });
const page = await browser.newPage({ viewport: { width: 900, height: 560 } });
const errors = new Set(), missing = new Set();
page.on("pageerror", (error) => errors.add(String(error)));
let bytes = { sounds: 0, music: 0 }, requests = [];
page.on("response", async (response) => {
  if (response.status() >= 400) missing.add(`${response.status()} ${response.url()}`);
  const kind = /\/sounds\//.test(response.url()) ? "sounds" : /\/music\//.test(response.url()) ? "music" : null;
  if (!kind) return;
  requests.push(response.url().split("/").at(-1));
  bytes[kind] += (await response.body().catch(() => [])).length;
});
const size = () => `${(bytes.sounds / 1e6).toFixed(2)} MB of sounds, ${(bytes.music / 1e6).toFixed(2)} MB of music, ${requests.length} files`;
const voxel = (fn, arg) => page.evaluate(fn, arg);
await page.goto(url);
await page.waitForFunction(() => window.__voxel, null, { timeout: 180000 });
await page.waitForTimeout(3000);
console.log(`     before the first click: ${size()}`);
report(await voxel(() => !__voxel.game.audio.context), "no audio before the first click");
await page.click("#play-button");
await page.waitForTimeout(10000);
console.log(`     ten seconds after entering: ${size()}`);
report(await voxel(() => __voxel.game.audio.context?.state === "running"), "the first click starts the audio");

const names = await voxel((all) => all.filter((name) => !__voxel.game.audio.has(name)), [...used.keys()]);
report(!names.length, `${used.size} names used in the code exist`, names.map((name) => `${name} (${used.get(name)})`).join(", "));

// Every recording, decoded: its loudest moment.
const files = await voxel(async () => {
  const { audio } = __voxel.game, bad = [];
  for (let n = 0; n < audio.files.length; n += 24) {
    await Promise.all(audio.files.slice(n, n + 24).map(async (file, i) => {
      const ready = await audio.buffer(n + i);
      let peak = 0;
      if (ready) for (let c = 0; c < ready.buffer.numberOfChannels; c += 1) for (const v of ready.buffer.getChannelData(c)) peak = Math.max(peak, Math.abs(v));
      if (peak < 0.004) bad.push(`${file.pack} #${n + i} ${peak.toFixed(4)}`);
    }));
  }
  return { bad, count: audio.files.length };
});
report(!files.bad.length, `${files.count} recordings decode and are not silent`, files.bad.join(", "));

// Every event, played by its name: the signal behind the voice, as it goes out.
const events = await voxel(async () => {
  const { audio } = __voxel.game, silent = [], queue = Object.keys(audio.events);
  const count = queue.length;
  async function worker() {
    for (let name = queue.shift(); name; name = queue.shift()) {
      let heard = 0;
      for (let attempt = 0; attempt < 2 && heard < 0.0005; attempt += 1) {
        const voice = audio.play(name);
        for (let i = 0; i < 20 && !voice.source && !voice.stopped; i += 1) await new Promise((r) => setTimeout(r, 10));
        if (!voice.source) continue;
        const meter = audio.context.createAnalyser(), data = new Float32Array(meter.fftSize);
        voice.gain.connect(meter);
        for (let i = 0; i < 150 && heard < 0.0005; i += 1) { await new Promise((r) => setTimeout(r, 20)); meter.getFloatTimeDomainData(data); for (const v of data) heard = Math.max(heard, Math.abs(v)); }
        voice.stop(0.01);
      }
      if (heard < 0.0005) silent.push(`${name} ${heard.toFixed(5)}`);
    }
  }
  await Promise.all(Array.from({ length: 16 }, worker));
  return { silent, count };
});
report(!events.silent.length, `${events.count} sounds are heard when played by name`, events.silent.join(", "));

// What leaves for the speakers in half a second, of the sounds and of the music.
await voxel(() => {
  window.listenTo = async (node, ms = 500) => {
    const { context } = __voxel.game.audio, meter = context.createAnalyser(), data = new Float32Array(meter.fftSize);
    node.connect(meter);
    let peak = 0;
    for (const end = performance.now() + ms; performance.now() < end;) { await new Promise((r) => setTimeout(r, 15)); meter.getFloatTimeDomainData(data); for (const v of data) peak = Math.max(peak, Math.abs(v)); }
    node.disconnect(meter);
    return peak;
  };
  window.pause = (ms) => new Promise((r) => setTimeout(r, ms));
});
const levels = await voxel(async () => {
  const { audio } = __voxel.game, { setSetting, settings } = await import(new URL("./src/settings.js", location.href)).catch(() => ({}));
  const result = {}, ring = () => audio.play("bell", { volume: 1 });
  const measure = async (name) => { ring(); result[name] = await listenTo(audio.soundGain); await pause(900); };
  await measure("normal");
  audio.setMuted(true); await pause(200); await measure("muted"); audio.setMuted(false); await pause(200);
  if (setSetting) {
    const before = settings.sound;
    setSetting("sound", 0.1); await pause(300); await measure("at 10 %");
    setSetting("sound", 0); await pause(300); await measure("at 0 %");
    setSetting("sound", before); await pause(300);
  }
  await measure("normal again");
  return result;
});
const round = (o) => Object.entries(o).map(([k, v]) => `${k} ${typeof v === "number" ? v.toFixed(4) : v}`).join(", ");
report(levels.normal > 0.02 && levels.muted < 0.0005 && !(levels["at 0 %"] > 0.0005) && !(levels["at 10 %"] > levels.normal * 0.4) && levels["normal again"] > 0.02, "mute and the volume of the sounds work", round(levels));

const hidden = await voxel(async () => {
  const { audio } = __voxel.game, state = () => `${audio.context.state}/${audio.music.element?.paused ?? true}`;
  let away = false;
  Object.defineProperty(document, "hidden", { configurable: true, get: () => away });
  audio.music.playDisc("window", [audio.ears.x, audio.ears.y, audio.ears.z]);
  for (let i = 0; i < 100 && audio.music.element?.paused !== false; i += 1) await pause(50);
  const result = { playing: state() };
  away = true; document.dispatchEvent(new Event("visibilitychange")); await pause(400); result.hidden = state();
  window.dispatchEvent(new Event("pointerdown")); await pause(200); result["touched while hidden"] = state();
  away = false; document.dispatchEvent(new Event("visibilitychange")); await pause(600); result.back = state();
  return result;
});
report(hidden.playing === "running/false" && hidden.hidden === "suspended/true" && hidden["touched while hidden"] === "suspended/true" && hidden.back === "running/false", "a hidden tab is silent (context/music paused)", round(hidden));

const pieces = await voxel(async () => {
  const { audio } = __voxel.game, result = {};
  for (const id of ["window", "first-snow", "tangerines", "long-dusk", "under-stone"]) {
    audio.music.playDisc(id, [audio.ears.x, audio.ears.y, audio.ears.z]);
    for (let i = 0; i < 200 && !(audio.music.loaded?.piece.id === id && audio.music.element.currentTime > 2); i += 1) await pause(50);
    result[id] = await listenTo(audio.music.out, 1500);
  }
  audio.music.stopDisc();
  return result;
});
report(Object.values(pieces).every((peak) => peak > 0.01 && peak < 1), "every piece of music plays", round(pieces));

const slider = await voxel(async () => {
  const { setSetting, settings } = await import(new URL("./src/settings.js", location.href)).catch(() => ({}));
  if (!setSetting) return null; // the built site has no modules of its own
  const { audio } = __voxel.game, before = settings.music, result = {};
  audio.music.start("title"); audio.music.start("mine");
  for (let i = 0; i < 300 && !(audio.music.element.currentTime > 4 && audio.music.playing); i += 1) await pause(50);
  result.normal = await listenTo(audio.musicGain, 1500);
  setSetting("music", 0); await pause(700); result["at 0 %"] = await listenTo(audio.musicGain); result.paused = String(audio.music.element.paused);
  setSetting("music", before); await pause(700); result.again = await listenTo(audio.musicGain, 1500);
  return result;
});
if (slider) report(slider.normal > 0.005 && slider["at 0 %"] < 0.0005 && slider.paused === "true" && slider.again > 0.005, "the volume of the music works", round(slider));

const songs = await voxel(async () => {
  const { audio, songs } = __voxel.game, result = {};
  for (const { id, notes } of songs.list) {
    let heard = 0, late = 0, begin = 0;
    songs.play(id, [audio.ears.x, audio.ears.y, audio.ears.z + 3], (note) => { const now = performance.now(); if (!heard++) begin = now - note.tick * 100; else late = Math.max(late, Math.abs(now - begin - note.tick * 100)); });
    const peak = await listenTo(audio.soundGain, 8000);
    const due = notes.filter(({ tick }) => tick < 70).length;
    songs.stop();
    result[id] = `peak ${peak.toFixed(3)}, ${heard} notes (at least ${due} due), lights at most ${Math.round(late)} ms off`;
    if (peak < 0.01 || heard < due) result.failed = true;
  }
  result.held = audio.music.held;
  return result;
});
report(!songs.failed && !songs.held, "the note block songs play", round(songs));
report(!errors.size, "no errors on the page", [...errors].join(" | "));
console.log(`     not found: ${[...missing].join(", ") || "nothing"}`);
await browser.close();
console.log(failures ? `\n${failures} checks failed` : "\nall checks passed");
process.exitCode = failures ? 1 : 0;
