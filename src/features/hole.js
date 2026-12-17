// The hole in the plaza: forty-five blocks of falling with a title on the way, and a lake to land in.
import { pick } from "../lang.js";
import { MINE } from "../places.js";

// One pair for a fall: what one reads at once and what one reads half way down. Those who jump again get the next one.
const FALLS = [
  [{ en: ["404", "Floor not found"], ru: ["404", "Пол не найден"] }, { en: ["", "There was a sign, by the way"], ru: ["", "А табличка, между прочим, висела"] }],
  [{ en: ["404", "Floor still not found"], ru: ["404", "Пол всё ещё не найден"] }, { en: ["", "The bug reproduces every time"], ru: ["", "Баг воспроизводится стабильно"] }],
  [{ en: ["Recursion", "You are falling because you are falling"], ru: ["Рекурсия", "Вы падаете, потому что падаете"] }, { en: ["", "Stack overflow in 3, 2, 1"], ru: ["", "До переполнения стека 3, 2, 1"] }]
];
const TEXT = {
  wet: { en: "Floor found. It is wet.", ru: "Пол найден. Он мокрый." },
  hard: { en: "Floor found. With the knees.", ru: "Пол найден. Коленями." },
  up: { en: "The bubbles in the glass tube carry you back to the plaza", ru: "Обратно на площадь поднимут пузырьки в стеклянной трубе" }
};
const LAKE = 4.5; // its surface

export function hole(game) {
  const { player, gui, audio, particles } = game;
  const [a, b] = MINE.hole, inside = (v, k) => v > Math.min(a[k], b[k]) - 0.5 && v < Math.max(a[k], b[k]) + 0.5;
  let falls = 0, told = 0, top = 0, wind = null;

  const title = ([name, line], stay) => gui.title(name, line, { in: 2, stay, out: 5 });
  function end() { told = 0; wind?.stop(0.25); wind = null; }
  function found(text) {
    end();
    falls += 1;
    gui.award("hole");
    gui.title("", pick(text), { in: 0, stay: 34, out: 10 });
    window.setTimeout(() => { if (player.pos.y < 12) gui.actionBar(pick(TEXT.up)); }, 3200);
  }

  game.onTick(() => {
    const { pos, vel } = player;
    if (!told) {
      if (pos.y > 48.4 || pos.y < 40 || vel.y > -0.2 || player.flying || player.gliding || player.vehicle || !inside(pos.x, 0) || !inside(pos.z, 2)) return;
      told = 1; top = pos.y;
      wind = audio.play("elytra", { loop: true, volume: 0 });
      title(pick(FALLS[falls % FALLS.length][0]), 17);
    }
    if (player.flying || player.gliding || player.vehicle || pos.y > top + 1 || Math.hypot(pos.x - a[0], pos.z - a[2]) > 9) { end(); return; } // the wings, or /spawn
    wind?.volume(Math.min(0.8, vel.y * vel.y * 0.16));
    wind?.pitch(1 + Math.min(0.5, -vel.y * 0.15));
    if (told === 1 && pos.y < 27) { told = 2; title(pick(FALLS[falls % FALLS.length][1]), 15); }
  });
  game.on("splash", () => {
    if (!told) return;
    const { x, z } = player.pos;
    particles?.burst("splash", [x, LAKE, z], { count: 50, spread: [0.6, 0.05, 0.6], speed: 0.16, rise: 0.2 });
    particles?.burst("bubble", [x, LAKE - 1, z], { count: 30, spread: [0.5, 0.6, 0.5] });
    found(TEXT.wet);
  });
  game.on("landed", () => { if (told) found(TEXT.hard); }); // drifted to the shore
}
