// Game modes and effects of the visitor: /gamemode and /effect.
//
// The island starts like the lobby of a server: adventure mode, but with flying allowed.
// Survival keeps the feet on the ground, a spectator goes through walls.
import { light } from "../sky.js";

export const MODES = ["survival", "creative", "adventure", "spectator"];
// start(player, level) and end(player); icon: of the game.
const EFFECTS = {
  speed: { icon: "mob_effect/speed", set: (player, level) => { player.effects.speed = level; } },
  jump_boost: { icon: "mob_effect/jump_boost", set: (player, level) => { player.effects.jump = level; } },
  slow_falling: { icon: "mob_effect/slow_falling", set: (player, level) => { player.effects.slowFalling = level > 0; } },
  night_vision: { icon: "mob_effect/night_vision", set() {} },
  glowing: { icon: "mob_effect/glowing", set() {} }
};

export function powers(game) {
  const { player, touch } = game;
  const icons = document.querySelector("#effects");
  const running = new Map(); // name -> { level, until (ms), icon }
  let mode = "adventure";

  function setMode(next) {
    if (next === mode) return false;
    const before = mode;
    mode = next;
    player.canFly = next !== "survival";
    player.noclip = next === "spectator";
    document.body.dataset.mode = next;
    if (player.noclip) player.setFlying(true);
    else if (before === "spectator" || (!player.canFly && player.flying)) {
      player.setFlying(next === "creative");
      // Out of the rock a spectator was in: up to the next free place.
      const from = player.pos.y;
      while (player.stuck() && player.pos.y < from + 60) player.pos.y += 0.5;
      player.prevPos.copy(player.pos);
    }
    touch.setFlying(player.flying);
    game.emit("gamemode", next);
    return true;
  }

  function give(name, seconds, level = 1) {
    const effect = EFFECTS[name];
    clear(name);
    const icon = document.createElement("span"), picture = icon.appendChild(document.createElement("i"));
    icon.className = "effect";
    picture.style.backgroundImage = `url(./assets/minecraft/textures/${effect.icon}.png)`;
    icons.append(icon);
    running.set(name, { level, until: performance.now() + seconds * 1000, icon });
    effect.set(player, level);
  }
  function clear(name) {
    if (!name) { const any = running.size > 0; for (const each of [...running.keys()]) clear(each); return any; }
    if (!running.has(name)) return false;
    running.get(name).icon.remove();
    running.delete(name);
    EFFECTS[name].set(player, 0);
    return true;
  }

  // Glowing: the creatures shine through the night, the way a spectral arrow makes them.
  const shining = new Set();
  function shine(on) {
    const near = on ? [...(game.cats ?? []), ...(game.animals ?? []), ...(game.villagers ?? [])] : [];
    for (const { body } of near) if (!shining.has(body)) { shining.add(body); body.glow = 0.75; }
    if (!on && shining.size) { for (const body of shining) body.glow = body.type.glow ?? 0; shining.clear(); }
  }

  game.onFrame((delta) => {
    const now = performance.now();
    for (const [name, { until, icon }] of running) {
      const left = until - now;
      if (left <= 0) clear(name); else icon.style.opacity = left < 10000 ? 0.65 + 0.35 * Math.cos(left / 130) : 1; // blinks before it ends
    }
    const vision = running.has("night_vision") ? 1 : 0;
    if (light.uVision.value !== vision) light.uVision.value += Math.sign(vision - light.uVision.value) * Math.min(Math.abs(vision - light.uVision.value), delta * 2);
    if (running.has("glowing") !== shining.size > 0) shine(running.has("glowing"));
  });

  document.body.dataset.mode = mode;
  game.powers = { get mode() { return mode; }, setMode, give, clear, effects: Object.keys(EFFECTS) };
}
