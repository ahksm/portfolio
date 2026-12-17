// Greeting in the chat, the first advancements, tutorial hints and statistics.
import * as THREE from "three";
import { latestCommits } from "../github.js";
import { t } from "../lang.js";
import { progress, saveProgress, visitToday } from "../progress.js";

export function welcome(game) {
  const { gui, player, camera } = game;
  game.on("entered", greet);

  function greet() {
    const guest = t("chat.player");
    const joined = document.createElement("span");
    joined.className = "yellow";
    joined.textContent = t("chat.joined", guest);
    gui.chat(joined);
    if (!progress.advancements.root) gui.chat(t(game.isTouch ? "chat.welcome.touch" : "chat.welcome"));
    ["vibecoder", "root", "lgtm"].forEach((id, i) => window.setTimeout(() => gui.award(id), 1500 + i * 1200));
    if (visitToday()) window.setTimeout(() => gui.award("return"), 1500);
    // What the owner has been pushing lately. Texts from GitHub, so only as text.
    if (!player.touchActive) window.setTimeout(async () => {
      for (const { repo, message } of (await latestCommits(2)).reverse()) {
        const tag = document.createElement("span");
        tag.className = "green";
        tag.textContent = `[GitHub: ${repo}] `;
        gui.chat(tag, message.length > 60 ? `${message.slice(0, 59)}…` : message);
      }
    }, 8000);
    lastInput = performance.now();
    if (!progress.tutorialDone) window.setTimeout(showTutorialStep, 600);
  }

  // Each hint stays until it has been followed, or for half a minute.
  const tutorial = { step: 0, shown: false, time: 0, moved: 0, turned: 0, talked: false, chest: false, view: new THREE.Quaternion() };
  const TUTORIAL = [
    { id: "look", toast: "mouse", done: () => tutorial.turned > 0.8 },
    { id: "move", toast: "keys", done: () => tutorial.moved > 4 },
    { id: "follow", toast: "allay", done: () => tutorial.moved > 12 || tutorial.talked },
    { id: "talk", toast: "emerald", done: () => tutorial.talked },
    { id: "compass", toast: "compass", done: () => tutorial.chest }
  ];

  function showTutorialStep() {
    const step = TUTORIAL[tutorial.step];
    if (gui.screen || tutorial.shown || progress.tutorialDone || game.games?.running) return;
    if (!step) {
      progress.tutorialDone = true;
      saveProgress();
      return;
    }
    Object.assign(tutorial, { shown: true, time: 0, moved: 0, turned: 0, talked: false, chest: false });
    const text = (key) => (game.isTouch && t(`${key}.touch`) !== `${key}.touch` ? t(`${key}.touch`) : t(key));
    gui.tutorial(step.toast, text(`tutorial.${step.id}`), text(`tutorial.${step.id}.text`));
  }

  // Whoever plays is not taught anything; the hint comes back afterwards.
  game.on("game", (_, what) => {
    if (what === "start") { if (tutorial.shown) { gui.tutorial(null); tutorial.shown = false; } } else window.setTimeout(showTutorialStep, 6000);
  });

  for (const event of ["read", "touched"]) game.on(event, () => { tutorial.talked = true; });

  let lastInput = 0;
  for (const type of ["keydown", "pointerdown", "mousemove", "touchmove", "wheel"]) {
    window.addEventListener(type, () => { lastInput = performance.now(); }, { passive: true });
  }
  const walked = new THREE.Vector3();
  let unsaved = 0;
  game.onFrame((delta) => {
    gui.setReading(Boolean(game.reader.open));
    if (gui.screen === "compass") tutorial.chest = true;
    if (!game.playing()) return;
    const step = Math.hypot(player.pos.x - walked.x, player.pos.z - walked.z);
    walked.copy(player.pos);
    progress.stats.time += delta;
    if (step < 2) { progress.stats.distance += step; tutorial.moved += step; } // more than that was a teleport
    tutorial.turned += camera.quaternion.angleTo(tutorial.view);
    tutorial.view.copy(camera.quaternion);
    if (player.flying) gui.award("fly");
    if (performance.now() - lastInput > 60000 && !player.vehicle) gui.award("idle");
    unsaved += delta;
    if (unsaved > 20) { unsaved = 0; saveProgress(); }

    if (!tutorial.shown) return;
    tutorial.time += delta;
    if (tutorial.time > 30 || (tutorial.time > 1.5 && TUTORIAL[tutorial.step].done())) {
      gui.tutorial(null);
      tutorial.shown = false;
      tutorial.step += 1;
      window.setTimeout(showTutorialStep, 1200);
    }
  });
}
