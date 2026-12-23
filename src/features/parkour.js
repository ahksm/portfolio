// The parkour from the western street over the sky to the tower: forty jumps (src/course.js), golden plates as
// checkpoints, the clock of the mini-games (src/games.js). Whoever touches anything but the course, or falls below
// it, stands on the last checkpoint at once. The step to jump to glints; every plate tells the time against the run of
// the best result, and that run comes along as a ghost.
import * as THREE from "three";
import { span } from "../chat.js";
import { FINISH, SECTIONS, START, STOPS } from "../course.js";
import { pick, t } from "../lang.js";
import { progress, saveProgress } from "../progress.js";
import { PARKOUR } from "../places.js";
import { clock } from "../games.js";

const TEXT = {
  name: { en: "Parkour", ru: "Паркур" },
  go: { en: "Golden plates save your progress", ru: "Золотые плиты сохраняют прогресс" },
  goTouch: { en: "Press forward twice to sprint", ru: "Нажмите «вперёд» дважды, чтобы побежать" },
  checkpoint: { en: "Checkpoint", ru: "Чекпоинт" },
  falls: { en: "Falls", ru: "Падений" },
  finish: { en: "Finish", ru: "Финиш" },
  won: { en: "%s finished the parkour in %s!", ru: "%s проходит паркур за %s!" },
  best: { en: "Best: %s", ru: "Рекорд: %s" },
  steps: { en: "40 jumps to the tower", ru: "40 прыжков до башни" },
  // What the server says about the fifth, the tenth ... fall.
  jokes: {
    5: null,
    10: null,
    20: { en: "%s fell 20 times and blames the lag", ru: "%s упал 20 раз и говорит, что это лаги" },
    40: { en: "%s fell 40 times. You can also get to the tower with /tp tower", ru: "%s упал 40 раз. До башни можно и так: /tp tower" }
  }
};
const key = (x, y, z) => `${x},${y},${z}`;
const HALF = 0.29; // of the player's width, a hair inside
const GLINT = 5, GATE = [-21, 55, 17]; // ticks between two sparks over the next step; the middle of the gate up from the street (work/map/60-island.mjs)
// The ghost: where the player was every second tick of the best run, kept apart from the progress, which is saved often.
const GHOST = { key: "voxelParkourGhost", every: 2, most: 12000 }; // most: ten minutes in ticks, a longer run keeps no ghost
// 27 ticks -> "-1.35"; a minute or more is written as a clock.
const gap = (ticks) => `${ticks <= 0 ? "-" : "+"}${Math.abs(ticks) >= 1200 ? clock(Math.abs(ticks)) : (Math.abs(ticks) / 20).toFixed(2)}`;

export function parkour(game) {
  const { player, world, gui, audio, particles, reader, entities } = game;
  const { pos } = player;
  const owner = new Map(STOPS.flatMap(({ cells }, i) => cells.map((cell) => [key(...cell), i])));
  const points = STOPS.flatMap((stop, i) => (stop.checkpoint || stop.finish ? [i] : [])); // the stops with a plate
  const top = ([x, y, z]) => { const boxes = world.boxesAt(x, y, z); return y + (boxes ? Math.max(...boxes.map((b) => b[4])) : 0.5); };
  const heights = STOPS.map(({ cells }) => Math.min(...cells.map(top)));
  const [px, py, pz] = START.plate, onPlate = () => Math.round(pos.x) === px && Math.round(pos.z) === pz && Math.abs(pos.y - py + 0.5) < 0.3;

  const def = game.games.add({
    id: "parkour", name: TEXT.name, award: "parkour", won: TEXT.won,
    begin(run) {
      run.save = run.at = run.falls = 0; // stops: the last plate, the furthest one touched
      run.splits = []; run.frames = []; // the clock at every plate; where the player was, for the ghost
      ghost.start();
      player.autoJump = false;
      if (onPlate()) game.face(START.yaw); // whoever has walked onto the plate sees where to jump
      gui.title(pick(TEXT.name), pick(game.isTouch ? TEXT.goTouch : TEXT.go), { in: 5, stay: 35, out: 10, color: "#ffff55" });
      audio.play("block.note_block.pling", { pitch: 1.4 });
    },
    // In a race with others each has a place of their own beside the plate (src/features/rounds.js).
    enter(run) { const feet = [px, py - 0.5, pz]; run.warp(run.shared?.place(feet, START.yaw, (x) => x >= px - 1) ?? feet, START.yaw); },
    back: (run) => back(run),
    rows: (run) => [[pick(TEXT.checkpoint), `${points.indexOf(run.save) + 1}/${points.length - 1}`], [pick(TEXT.falls), run.falls]],
    tick,
    leash: (_, run) => run.at === 0 && pos.x > px + 8,
    end(run, won) {
      tag();
      ghost.stop();
      if (!won || progress.best.parkour !== run.result) return; // only the run of the best result is kept
      progress.splits.parkour = run.splits;
      saveProgress();
      try { localStorage.setItem(GHOST.key, JSON.stringify(run.frames.length * GHOST.every < GHOST.most ? run.frames : [])); } catch { /* private mode, or full */ }
    }
  });

  function back(run) {
    const spot = PARKOUR.checkpoints[points.indexOf(run.save) + 1];
    run.at = run.save;
    run.warp(spot.feet, spot.yaw);
  }
  function fall(run) {
    run.falls += 1;
    back(run);
    audio.play("oof", { volume: 0.55 });
    const joke = TEXT.jokes[run.falls];
    if (joke) gui.chat(span(pick(joke).replace("%s", t("chat.player")), "gray"));
  }
  // The stops under the feet; null if there is only something that does not belong to the course.
  function under() {
    let found = -1, other = false;
    for (const dx of [0, HALF, -HALF]) for (const dz of [0, HALF, -HALF]) {
      const x = Math.round(pos.x + dx), y = Math.round(pos.y - 0.51), z = Math.round(pos.z + dz);
      if (!world.solidAt(x, y, z)) continue;
      const stop = owner.get(key(x, y, z));
      if (stop === undefined) other = true; else found = Math.max(found, stop);
    }
    return found >= 0 ? found : other ? null : undefined;
  }

  function tick(run) {
    if (run.save === 0 && onPlate() && !run.shared) { run.ticks = 0; run.at = 0; run.frames.length = 0; record(run); return; } // the clock runs from the plate on, in a race from the go
    record(run);
    const next = points[points.indexOf(run.save) + 1];
    if ((run.beat = ((run.beat ?? 0) + 1) % GLINT) === 0) glint(run.at + 1);
    if (player.onGround) {
      const stop = under();
      if (stop === null) { if (run.at > 0 || pos.x < px - 1.2) fall(run); return; } // around the start one may walk
      if (stop === undefined) return;
      if (stop < run.save || stop > next) { fall(run); return; }
      run.at = Math.max(run.at, stop);
      if (stop === next) reach(run, stop);
      return;
    }
    if (run.at === 0 && pos.x > px + 0.5) return; // down the stairs again: that is no fall
    const low = Math.min(heights[run.at], heights[Math.min(run.at + 1, next)]);
    if (pos.y < low - PARKOUR.fall) fall(run);
  }
  function reach(run, stop) {
    if (STOPS[stop].finish) { run.win(); return; }
    run.save = run.at = stop;
    const [x, y, z] = STOPS[stop].checkpoint, n = points.indexOf(stop) + 1;
    audio.play("block.stone_pressure_plate.click_on", { at: [x, y + 1, z] });
    audio.play("levelup", { volume: 0.6, pitch: 1 + n * 0.06 });
    particles.burst("totem", [x, y + 1, z], { count: 26 });
    // The split: big and green when ahead of the best run, red when behind; nothing to compare with before a best result.
    run.splits[n - 1] = run.ticks;
    const before = progress.splits.parkour?.[n - 1], diff = before === undefined ? null : run.ticks - before;
    gui.title(diff === null ? "" : gap(diff), `${n}/${points.length - 1} · ${pick(SECTIONS[n].name)} · ${clock(run.ticks)}`, { in: 3, stay: 30, out: 10, color: diff === null ? "" : diff <= 0 ? "#55ff55" : "#ff5555" });
  }

  // ---- Sparks over the step to jump to, and over the plate at the start for whoever comes near ----
  const plateTop = ([x, y, z]) => [x, y - 0.5 + 0.1, z];
  function glint(stop) {
    const { cells, checkpoint, finish } = STOPS[stop] ?? {};
    if (!cells) return;
    const spots = checkpoint ? [plateTop([checkpoint[0], checkpoint[1] + 1, checkpoint[2]])] : finish ? [plateTop(FINISH.plate)] : cells.map(([x, y, z]) => [x, top([x, y, z]) + 0.1, z]);
    for (const at of spots) particles.burst("glitter", at, { count: spots.length > 1 ? 1 : 2, spread: [0.3, 0.05, 0.3], speed: 0.01, rise: 0.02, life: 26, color: [1, 0.8, 0.35] });
  }
  let idle = 0;
  game.onTick(() => {
    if (game.games.running || (idle = (idle + 1) % 10)) return;
    if (Math.hypot(pos.x - px, pos.z - pz) < 24 && Math.abs(pos.y - py) < 10) particles.burst("glitter", plateTop(START.plate), { count: 3, spread: [0.35, 0.05, 0.35], speed: 0.01, rise: 0.03, life: 30, color: [1, 0.8, 0.35] });
    // From the street below the plate is out of sight behind the gate at the top of the stairs: the gate glints too.
    if (pos.y < py - 2 && Math.hypot(pos.x - GATE[0], pos.z - GATE[2]) < 28) particles.burst("glitter", GATE, { count: 4, spread: [0.2, 1, 1.4], speed: 0.01, rise: 0.02, life: 30, color: [1, 0.8, 0.35] });
  });

  // ---- The ghost of the best run ----
  function record(run) {
    const n = Math.floor(run.ticks / GHOST.every);
    if (run.frames.length * GHOST.every >= GHOST.most) return;
    while (run.frames.length <= n) run.frames.push([pos.x, pos.y, pos.z, player.yaw].map((v) => Math.round(v * 100) / 100)); // the clock of a race may skip some
  }
  const ghost = (() => {
    let body = null, frames = null, seen = 0;
    const load = () => { try { const list = JSON.parse(localStorage.getItem(GHOST.key)); return Array.isArray(list) && list.length > 1 ? list : null; } catch { return null; } };
    game.onTick(() => { seen = performance.now(); });
    game.onFrame((delta) => {
      const run = game.games.running;
      if (!body || !frames || run?.def.id !== "parkour") return;
      // Between two ticks the clock is moved on by the time since the last one, so that the ghost glides.
      const ticks = run.ticks + Math.min(1, (performance.now() - seen) / 50), k = ticks / GHOST.every, i = Math.floor(k);
      const a = frames[Math.min(i, frames.length - 1)], b = frames[Math.min(i + 1, frames.length - 1)] ?? a;
      if (!a) return;
      const f = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) > 2 ? 0 : k - i; // no gliding across a fall
      const x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, z = a[2] + (b[2] - a[2]) * f;
      const moved = Math.hypot(x - body.pos.x, z - body.pos.z);
      body.pos.set(x, y, z);
      body.yaw = a[3] + Math.atan2(Math.sin(b[3] - a[3]), Math.cos(b[3] - a[3])) * f;
      body.walk.speed += (Math.min(1, moved / Math.max(delta, 1e-3) / 5) - body.walk.speed) * Math.min(1, delta * 10);
      body.walk.at += moved * 4;
      body.visible = Math.hypot(x - pos.x, y - pos.y, z - pos.z) > 1.2 && i < frames.length + 20; // not inside the player; gone two seconds after its finish
    });
    return {
      start() {
        frames = load();
        if (!frames || !entities) return;
        body ??= entities.add("ghost", { feet: frames[0].slice(0, 3), tint: [0.85, 0.95, 1.15, 0.5], range: 64 });
        body.visible = true;
      },
      stop() { if (body) body.visible = false; frames = null; }
    };
  })();

  // Stepping on the plate at the start is enough.
  let was = false;
  game.onTick(() => {
    const on = !player.flying && !player.vehicle && onPlate();
    if (on && !was && !game.games.running) def.start();
    was = on;
  });

  // ---- Words in the air: over the start with the best time, over every plate ----
  const label = ([x, y, z], text, range) => {
    const place = new THREE.Object3D();
    place.position.set(x, y, z);
    game.scene.add(place);
    return reader.addTag(place, 0, text, { range });
  };
  let best = null;
  function tag() {
    best?.remove();
    const time = progress.best.parkour, line = (lang) => (time === undefined ? TEXT.steps[lang] : TEXT.best[lang].replace("%s", clock(time)));
    best = label([px, py + 1.55, pz], { en: line("en"), ru: line("ru") }, 14);
  }
  label([px, py + 1.9, pz], TEXT.name, 14);
  tag();
  SECTIONS.forEach(({ checkpoint }, i) => { if (checkpoint) { const [x, y, z] = checkpoint; label([x, y + 2.6, z], { en: `${TEXT.checkpoint.en} ${i + 1}`, ru: `${TEXT.checkpoint.ru} ${i + 1}` }, 9); } });
  const [fx, fy, fz] = FINISH.plate;
  label([fx, fy + 2, fz], TEXT.finish, 16);
}
