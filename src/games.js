// What all mini-games share, the way the servers of our childhood did it: a scoreboard at the right, the time over
// the hotbar, three things in the hotbar (back, again, leave), a big title at the end, fireworks and the best result.
//
//   const parkour = game.games.add({
//     id: "parkour", name: { en, ru },
//     award: "parkour",               // the advancement for finishing
//     more: false,                    // true: a higher result is better; otherwise the faster one (ticks) wins
//     show: clock,                    // how a result is written
//     begin(run), tick(run), end(run, won),   // all optional; tick comes 20 times a second
//     rows: (run) => [[name, value], ...],    // lines of the scoreboard under the time
//     bar: (run) => text,             // the line over the hotbar, the time by default; null leaves it alone
//     back(run),                      // the first thing in the hotbar: to the last checkpoint, to the top
//     items: [{ icon, label(), ... }],  // more things for the hotbar, they come first
//     leash: (pos, run) => true,      // the visitor has walked away
//     enter(run),                     // takes the visitor to the start, for "start over"
//     won: { en, ru }                 // a line in the chat for the winner: %s the name, %s the result
//   })
//   const run = parkour.start(); game.games.running; game.games.best("parkour")
//   run.ticks, run.time (text), run.warp(feet, yaw, pitch), run.win(result = run.ticks), run.leave(reason)
//   run.lose(text, result): over without a victory; a result counts all the same, if it is the best so far
//   run.shared: the round with others on the island it is part of (src/features/rounds.js), or null
// The clock counts ticks of the world, so it stands still in the menus; run.hold = true stops it as well. In a round with
// others it is the one on the wall (run.shared.clock()), the same for all: a slow page makes fewer ticks a second.
// Nobody can fly while a game is on, and nothing makes anybody faster or lighter: what /effect, a villager or /give brings
// meanwhile is taken back at once (wings are there again after the game).
import { span } from "./chat.js";
import { pick, t } from "./lang.js";
import { progress, saveProgress } from "./progress.js";

const TEXT = {
  time: { en: "Time", ru: "Время" },
  best: { en: "Best", ru: "Рекорд" },
  record: { en: "New best!", ru: "Новый рекорд!" },
  previous: { en: "Your best: %s", ru: "Ваш рекорд: %s" },
  back: { en: "Back to the checkpoint", ru: "Вернуться к чекпоинту" },
  again: { en: "Start over", ru: "Начать заново" },
  leave: { en: "Leave the mini-game", ru: "Выйти из мини-игры" },
  left: { en: "You left %s.", ru: "Вы вышли из игры «%s»." },
  fast: { en: "akasymov-anticheat: %s moved too quickly!", ru: "akasymov-anticheat: %s двигается слишком быстро!" },
  fair: { en: "Effects don't work in a mini-game", ru: "В мини-игре эффекты не действуют" },
  lost: { en: "Game over", ru: "Игра окончена" }
};
const LEAP = 5; // blocks in one tick: nobody moves like that on foot
const fill = (text, ...values) => values.reduce((line, value) => line.replace("%s", value), pick(text));

// 1234 ticks -> "1:01.70"
export const clock = (ticks) => {
  const all = Math.round(ticks * 5), rest = all % 6000;
  return `${Math.floor(all / 6000)}:${String(Math.floor(rest / 100)).padStart(2, "0")}.${String(rest % 100).padStart(2, "0")}`;
};

export function games(game) {
  const { player, gui, audio } = game;
  const defs = new Map();
  let run = null;
  const last = { x: 0, y: 0, z: 0 };
  const here = () => { last.x = player.pos.x; last.y = player.pos.y; last.z = player.pos.z; };

  // how: { shared } for a round with others (src/features/rounds.js), { solo } past the question whether to open one.
  function start(def, how = {}) {
    if (!how.shared && !how.solo && game.games.gate?.(def)) return null; // others are near: a lobby opens first
    if (run) stop(false);
    if (player.vehicle) player.dismount();
    const { powers } = game;
    if (powers && /^(creative|spectator)$/.test(powers.mode)) powers.setMode("adventure");
    powers?.clear();
    player.setFlying(false);
    const elytra = player.hasElytra;
    player.canFly = player.hasElytra = false;
    run = {
      def, ticks: 0, hold: false, elytra, result: null, shared: how.shared ?? null,
      get time() { return clock(run?.ticks ?? 0); },
      warp(feet, yaw, pitch) { game.warp(feet, yaw, pitch); here(); },
      win: (result) => finish(result), lose, leave: (reason) => leave(reason)
    };
    here();
    const extras = how.shared ? [] : game.games.extras?.(def) ?? []; // "Call everybody", while others are on the island
    const things = [
      ...(def.items ?? []), ...extras,
      def.back && { icon: "ender_pearl", instant: true, label: () => pick(def.backName ?? TEXT.back), use: () => def.back(run) },
      { icon: "clock_00", instant: true, label: () => pick(TEXT.again), use: () => again() },
      { icon: "barrier", instant: true, label: () => pick(TEXT.leave), use: () => leave() }
    ];
    const slots = Array(9).fill(undefined), own = (def.items?.length ?? 0) + extras.length;
    things.filter(Boolean).forEach((thing, i) => { slots[i < own ? i : (own ? 6 : 3) + i - own] = thing; });
    game.lendHotbar(slots, 0);
    def.begin?.(run);
    board();
    game.emit("game", def.id, "start");
    return run;
  }
  function again() { const { def } = run; enter(def, { solo: true }); } // alone: "Call everybody" is in the hotbar for the others

  // From the very start, wherever the visitor is.
  function enter(def, how = {}) {
    if (!how.shared && !how.solo && game.games.gate?.(def)) return null;
    stop(false); start(def, { ...how, solo: true }); def.enter?.(run); return run;
  }

  // Puts everything back as it was before.
  function stop(won) {
    if (!run) return;
    const ended = run;
    run = null;
    gui.sidebar(null);
    gui.actionBar("");
    game.lendHotbar(null);
    player.canFly = !/^survival$/.test(game.powers?.mode ?? "");
    player.hasElytra = ended.elytra || player.hasElytra;
    player.autoJump = true;
    ended.def.end?.(ended, won);
    game.emit("game", ended.def.id, won ? "win" : "end");
  }
  // Writes the result down if it is the best so far.
  function keep({ def }, result) {
    const before = progress.best[def.id], record = before === undefined || (def.more ? result > before : result < before);
    if (record) { progress.best[def.id] = result; saveProgress(); }
    game.emit("result", def.id, result);
    return { record, before };
  }
  function finish(result = run.ticks) {
    const { def } = run, show = def.show ?? clock, { record, before } = keep(run, result);
    run.result = result;
    stop(true);
    gui.title(show(result), record ? pick(TEXT.record) : fill(TEXT.previous, show(before)), { in: 4, stay: 60, out: 15, color: "#ffaa00" });
    audio.play("levelup");
    celebrate();
    if (def.award) gui.award(def.award);
    if (def.won) gui.chat(span(fill(def.won, t("chat.player"), show(result)), "gold"));
  }
  // Three rockets around the winner, from a balcony out in the open in front of the eyes; under the ground only sparks.
  function celebrate() {
    const { x, y, z } = player.pos, { x: lx, z: lz } = game.camera.getWorldDirection(game.camera.position.clone()), ahead = Math.atan2(lz, lx);
    const spots = [];
    for (const turn of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, 3.1]) for (const far of [5, 8, 11, 14]) {
      const at = [x + Math.cos(ahead + turn) * far, y + 1, z + Math.sin(ahead + turn) * far];
      if (game.world.lightAt(...at)[0] < 0.95 || game.world.solidAt(...at.map(Math.round))) continue;
      spots.push(at);
      break;
    }
    game.particles?.burst("totem", [x, y + 1, z], { count: 40 });
    if (game.fireworks) spots.slice(0, 3).forEach((at, i) => window.setTimeout(() => game.fireworks.launch(at, { life: 14 + i * 4 }), 150 + i * 350));
  }
  function lose(text, result) {
    const { def } = run, { time } = run;
    if (result !== undefined) { if (keep(run, result).record) gui.chat(span(`${pick(TEXT.record)} ${(def.show ?? clock)(result)}`, "gold")); if (def.award) gui.award(def.award); }
    stop(false);
    gui.title(pick(def.lost ?? TEXT.lost), text ?? time, { in: 2, stay: 40, out: 10, color: "#ff5555" });
  }
  function leave(reason) {
    if (!run) return;
    const { def } = run;
    stop(false);
    gui.chat(span(reason ?? fill(TEXT.left, pick(def.name)), reason ? "red" : "gray"));
  }

  function board() {
    const { def } = run, best = progress.best[def.id], show = def.show ?? clock, first = game.scores?.top(def.id)[0];
    const rows = [...(def.noClock ? [] : [[pick(TEXT.time), clock(run.ticks)]]), ...(def.rows?.(run) ?? []), ...(best === undefined ? [] : [[pick(TEXT.best), show(best)]]), ...(first ? [[`1. ${first[0]}`, show(first[1])]] : [])];
    gui.sidebar(pick(def.name).toUpperCase(), rows);
    const text = def.bar ? def.bar(run) : clock(run.ticks);
    if (text !== null) gui.actionBar(text, true);
  }

  game.onTick(() => {
    if (!run) return;
    const { pos } = player;
    if (player.vehicle) { leave(); return; }
    if (Math.hypot(pos.x - last.x, pos.y - last.y, pos.z - last.z) > LEAP) { leave(fill(TEXT.fast, t("chat.player"))); return; } // /tp, /kill, the void
    here();
    const { speed, jump, slowFalling } = player.effects;
    if (speed || jump || slowFalling) { game.powers?.clear(); gui.chat(span(pick(TEXT.fair), "gray")); }
    if (player.hasElytra) { run.elytra = true; player.hasElytra = false; }
    if (!run.hold) run.ticks = run.shared ? run.shared.clock() : run.ticks + 1;
    const now = run;
    run.def.tick?.(run);
    if (run !== now) return;
    if (run.def.leash?.(pos, run)) { leave(); return; }
    if (run.shared || run.ticks % 2 === 0) board(); // a clock on the wall may never come by an even number
  });
  game.on("travelled", () => leave());
  game.on("gamemode", () => { if (run) { const mode = game.powers.mode; leave(); player.canFly = mode !== "survival"; } });
  game.on("left", () => stop(false));
  gui.pauseButtons(() => (run ? [[pick(TEXT.leave), () => leave()]] : []));

  game.games = {
    add(def) { def.show ??= clock; defs.set(def.id, def); return { start: () => start(def) }; },
    start: (id, how) => enter(defs.get(id), how),
    leave, best: (id) => progress.best[id], def: (id) => defs.get(id),
    get running() { return run; }
  };
}
