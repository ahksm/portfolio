// Greeting in the chat, the first advancements, tutorial hints and statistics.
import * as THREE from "three";
import { latestCommits } from "../github.js";
import { t } from "../lang.js";
import { progress, saveProgress, visitToday } from "../progress.js";

export function welcome(game) {
  const { gui, player, camera } = game;

  // ---------- The first minute ----------

  // The view comes first, then one thing at a time: an advancement, a hint, the next advancement.
  // The program waits while something else is on the screen, and hints that are not needed are left out.
  const besideVillager = (reach) => game.villagers?.some(({ pos }) => Math.hypot(pos.x - player.pos.x, pos.z - player.pos.z) < reach && Math.abs(pos.y - player.pos.y) < 2.5);
  // wrote: has opened the chat, where the villagers and the allay answer.
  const done = { moved: 0, turned: 0, talked: false, wrote: false, chest: false, map: false, view: new THREE.Quaternion() }; // since the visitor has come in
  const HINTS = {
    look: { toast: "mouse", followed: () => done.turned > 1.2 },
    move: { toast: "keys", followed: () => done.moved > 5 },
    follow: { toast: "allay", followed: () => done.moved > 20 || done.talked },
    talk: { toast: "emerald", followed: () => done.talked || done.wrote },
    ask: { toast: "emerald", followed: () => done.wrote || (age > 8 && !besideVillager(12)) }, // not in the program: the first time one stands by a villager
    map: { toast: "map", followed: () => done.map },
    compass: { toast: "compass", followed: () => done.chest }
  };
  // "allay": its first words, what it can do when asked.
  const FIRST = [3, "hello", 3, "allay", 2, "vibecoder", "look", "root", "move", "lgtm", "follow", "talk", "map", "compass", 15, "github"];
  const LATER = [2.5, "return", 3, "allay", 12, "github"];
  let program = [], pause = 0, shown = null, age = 0; // shown: the hint on the screen and for how long

  game.on("entered", () => {
    const joined = document.createElement("span");
    joined.className = "yellow";
    joined.textContent = t("chat.joined", t("chat.player"));
    gui.chat(joined);
    lastInput = performance.now();
    program = progress.tutorialDone ? [...LATER] : [...FIRST];
    pause = 0;
    if (shown) { gui.tutorial(null); shown = null; }
    Object.assign(done, { moved: 0, turned: 0 });
    done.view.copy(camera.quaternion);
    visitToday();
  });

  const text = (key) => (game.isTouch && t(`${key}.touch`) !== `${key}.touch` ? t(`${key}.touch`) : t(key));
  function hint(act) {
    gui.tutorial(HINTS[act].toast, text(`tutorial.${act}`), text(`tutorial.${act}.text`));
    shown = act; age = 0;
  }
  function next() {
    const act = program.shift();
    if (typeof act === "number") pause = act;
    else if (act === "hello") gui.chat(t(game.isTouch ? "chat.welcome.touch" : "chat.welcome"));
    else if (act === "allay") game.companion?.greet?.();
    else if (act === "return") { if (progress.days.length > 1) gui.award("return"); } else if (act === "github") tellCommit();
    else if (!HINTS[act]) gui.award(act, { quiet: true });
    else if (!HINTS[act].followed()) hint(act);
    if (act === "compass") { progress.tutorialDone = true; saveProgress(); }
  }
  // The first time one stands by a villager, whatever the program is at: it can be written to. Once in a browser.
  let besideFor = 0;
  function byVillager(delta) {
    if (progress.asked || done.wrote || shown === "ask" || !game.villagers) return;
    besideFor = besideVillager(4.5) && !game.games?.running && !player.vehicle ? besideFor + delta : 0;
    if (besideFor < 0.6) return;
    if (shown) program.unshift(shown); // the hint on the screen comes back after this one
    hint("ask");
    progress.asked = true;
    saveProgress();
  }
  function stage(delta) {
    if (game.games?.running) { // whoever plays is not taught anything; the hint comes back afterwards
      if (shown) { gui.tutorial(null); program.unshift(shown); shown = null; }
      pause = Math.max(pause, 6);
    } else if (shown) {
      age += delta;
      // A hint stays until it has been followed, or for half a minute.
      if (age > 30 || (age > 1.5 && HINTS[shown].followed())) { gui.tutorial(null); shown = null; pause = 1.2; }
    } else if (pause > 0) pause -= delta;
    else if (program.length && !gui.toasts && !gui.box.open && !player.vehicle) { next(); pause = Math.max(pause, 0.8); }
  }

  // What the owner has been pushing lately. The text comes from GitHub, so only as text. Not on
  // phones: there is no room to spare.
  async function tellCommit() {
    const [commit] = game.isTouch ? [] : await latestCommits(1);
    if (!commit || gui.atTitle) return;
    const { repo, message } = commit;
    gui.chat(gui.box.piece(`[GitHub: ${repo}]`, { className: "green", title: "/git log", run: () => gui.box.offer("/git log") }), ` ${message.length > 60 ? `${message.slice(0, 59)}…` : message}`);
  }

  for (const event of ["read", "touched"]) game.on(event, () => { done.talked = true; });
  game.on("talked", () => { done.wrote = true; });

  let lastInput = 0;
  for (const type of ["keydown", "pointerdown", "mousemove", "touchmove", "wheel"]) {
    window.addEventListener(type, () => { lastInput = performance.now(); }, { passive: true });
  }
  const walked = new THREE.Vector3();
  let unsaved = 0;
  game.onFrame((delta) => {
    gui.setReading(Boolean(game.reader.open));
    if (gui.screen === "compass") done.chest = true;
    if (gui.screen === "map") done.map = true;
    if (gui.box.open) done.wrote = true;
    if (!game.playing()) return;
    const step = Math.hypot(player.pos.x - walked.x, player.pos.z - walked.z);
    walked.copy(player.pos);
    progress.stats.time += delta;
    if (step < 2) { progress.stats.distance += step; done.moved += step; } // more than that was a teleport
    done.turned += camera.quaternion.angleTo(done.view);
    done.view.copy(camera.quaternion);
    if (player.flying) gui.award("fly");
    if (performance.now() - lastInput > 60000 && !player.vehicle) gui.award("idle");
    unsaved += delta;
    if (unsaved > 20) { unsaved = 0; saveProgress(); }
    if (!game.reader.open) { stage(delta); byVillager(delta); }
  });
}
