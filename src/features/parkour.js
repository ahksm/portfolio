// The parkour from the western street over the sky to the tower: forty jumps (src/course.js), golden plates as
// checkpoints, the clock of the mini-games (src/games.js). Whoever touches anything but the course, or falls below
// it, stands on the last checkpoint at once.
import * as THREE from "three";
import { span } from "../chat.js";
import { FINISH, SECTIONS, START, STOPS } from "../course.js";
import { pick, t } from "../lang.js";
import { progress } from "../progress.js";
import { PARKOUR } from "../places.js";
import { clock } from "../games.js";

const TEXT = {
  name: { en: "Parkour", ru: "Паркур" },
  go: { en: "Golden plates save your progress", ru: "Золотые плиты сохраняют прогресс" },
  goTouch: { en: "Press forward twice to sprint", ru: "Дважды «вперёд» — и вы бежите" },
  checkpoint: { en: "Checkpoint", ru: "Чекпоинт" },
  falls: { en: "Falls", ru: "Падений" },
  finish: { en: "Finish", ru: "Финиш" },
  won: { en: "%s finished the parkour in %s!", ru: "%s проходит паркур за %s!" },
  best: { en: "Best: %s", ru: "Рекорд: %s" },
  steps: { en: "40 jumps to the tower", ru: "40 прыжков до башни" },
  // What the server says about the fifth, the tenth ... fall.
  jokes: {
    5: { en: "%s fell 5 times. It happens.", ru: "%s упал 5 раз. Бывает." },
    10: { en: "%s fell 10 times. It is slippery up there.", ru: "%s упал 10 раз. Там и правда скользко." },
    20: { en: "%s fell 20 times. Must be the lag.", ru: "%s упал 20 раз. Наверное, лаги." },
    40: { en: "%s fell 40 times. There is also /tp tower.", ru: "%s упал 40 раз. Есть ещё /tp tower." }
  }
};
const key = (x, y, z) => `${x},${y},${z}`;
const HALF = 0.29; // of the player's width, a hair inside

export function parkour(game) {
  const { player, world, gui, audio, particles, reader } = game;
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
      player.autoJump = false;
      if (onPlate()) game.face(START.yaw); // whoever has walked onto the plate sees where to jump
      gui.title(pick(TEXT.name), pick(game.isTouch ? TEXT.goTouch : TEXT.go), { in: 5, stay: 35, out: 10, color: "#ffff55" });
      audio.play("block.note_block.pling", { pitch: 1.4 });
    },
    enter(run) { run.warp([px, py - 0.5, pz], START.yaw); },
    back: (run) => back(run),
    rows: (run) => [[pick(TEXT.checkpoint), `${points.indexOf(run.save) + 1}/${points.length - 1}`], [pick(TEXT.falls), run.falls]],
    tick,
    leash: (_, run) => run.at === 0 && pos.x > px + 8,
    end() { tag(); }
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
    if (run.save === 0 && onPlate()) { run.ticks = 0; run.at = 0; return; } // the clock runs from the plate on
    const next = points[points.indexOf(run.save) + 1];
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
    gui.title("", `${n}/${points.length - 1} · ${pick(SECTIONS[n].name)}`, { in: 3, stay: 30, out: 10 });
  }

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
