// The dropper: three levels in a shaft inside the rock under the northern square, one after another. A portal in the room
// beside the plaza leads to it. Every level is a few pictures of
// blocks with a hole to steer through; under them is the water. Whoever hits a picture hears the old "oof" and
// starts from the top. The map leaves the shaft empty, the pictures come from game.blocks.
import * as THREE from "three";
import { LEVELS, PAINT } from "../dropper-levels.js";
import { clock } from "../games.js";
import { pick } from "../lang.js";
import { DROPPER } from "../places.js";
import { progress } from "../progress.js";

const TEXT = {
  name: { en: "Dropper", ru: "Дроппер" },
  level: { en: "Level", ru: "Уровень" },
  falls: { en: "Crashes", ru: "Падений" },
  aim: { en: "Aim for the holes, land in the water", ru: "Цельтесь в дырки, внизу вода" },
  back: { en: "Back to the top", ru: "Вернуться наверх" },
  won: { en: "%s finished the dropper in %s!", ru: "%s проходит дроппер за %s!" },
  best: { en: "Best: %s", ru: "Рекорд: %s" },
  about: { en: "Jump in, there are 3 levels", ru: "Прыгайте вниз, тут 3 уровня" },
  splat: { en: ["Missed!", "Try again!"], ru: ["Мимо!", "Ещё раз!"] }
};

const [[X0, Y0, Z0], [X1, , Z1]] = DROPPER.shaft, MIDDLE = [(X0 + X1) / 2, (Z0 + Z1) / 2];
const LEDGE = 44.9; // below it one is falling

export function dropper(game) {
  const { player, world, gui, audio, camera, reader, blocks } = game;
  const { pos, vel } = player;
  const inShaft = (x, z) => x > X0 - 0.6 && x < X1 + 0.6 && z > Z0 - 0.6 && z < Z1 + 0.6;
  let shown = -1; // the level whose pictures hang in the shaft

  // A picture fills whatever the shaft is at its height, up to the walls.
  function hang({ y, art }) {
    const seen = new Set(), queue = [MIDDLE];
    while (queue.length) {
      const [x, z] = queue.pop(), id = `${x},${z}`;
      if (seen.has(id) || x < X0 || x > X1 || z < Z0 || z > Z1 || (world.solidAt(x, y, z) && !blocks.at(x, y, z))) continue;
      seen.add(id);
      const block = PAINT[art[z - Z0]?.[x - X0]];
      if (block) blocks.put(x, y, z, block);
      queue.push([x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]);
    }
  }
  const ours = (x, y, z) => y > Y0 && y < 46 && x >= X0 && x <= X1 && z >= Z0 && z <= Z1;
  function show(level) {
    if (level === shown) return;
    if (shown >= 0) blocks.clear(ours);
    shown = level;
    if (level >= 0) LEVELS[level].rings.forEach(hang);
  }

  const top = (run) => run.warp(DROPPER.start, 180, 50); // looking down already: the shaft is what counts
  const def = game.games.add({
    id: "dropper", name: TEXT.name, award: "dropper", won: TEXT.won, backName: TEXT.back,
    begin(run) { run.level = 0; run.falls = 0; run.splash = 0; player.air = LEVELS[0].air; show(0); }, // no title: whoever has just jumped has to see the hole
    enter(run) {
      run.hold = true;
      if (run.shared) run.warp(run.shared.place(DROPPER.start, 180), 180, 50); else top(run); // in a race, side by side
      announce(run);
    },
    back: top,
    rows: (run) => [[pick(TEXT.level), `${run.level + 1}/${LEVELS.length}`], [pick(TEXT.falls), run.falls]],
    tick,
    leash: () => Math.hypot(pos.x - MIDDLE[0], pos.z - MIDDLE[1]) > 15 || pos.y > 49.2 || pos.y < 15,
    end() { armed = false; player.air = 1; show(0); tag(); }
  });
  function announce(run) {
    gui.title(`${pick(TEXT.level)} ${run.level + 1}`, run.level ? pick(LEVELS[run.level].name) : pick(TEXT.aim), { in: 2, stay: 18, out: 6, color: "#ffff55" });
  }

  function tick(run) {
    const { fall } = LEVELS[run.level];
    if (run.splash) { // a moment to enjoy the water
      if ((run.splash -= 1)) return;
      run.level += 1;
      player.air = LEVELS[run.level].air;
      show(run.level);
      top(run);
      audio.play("teleport", { volume: 0.5 });
      announce(run);
      return;
    }
    if (pos.y > LEDGE) return;
    run.hold = false;
    if (player.inWater && pos.y < Y0 + 1) {
      audio.play("orb");
      if (run.level === LEVELS.length - 1) run.win(); else run.splash = 12;
      return;
    }
    if (player.onGround && pos.y > Y0) { crash(run); return; }
    vel.y = Math.max(vel.y, -fall);
  }
  let hurt = 0; // seconds left of the shake
  function crash(run) {
    run.falls += 1;
    top(run);
    audio.play("oof");
    hurt = 0.5;
    const lines = pick(TEXT.splat);
    gui.title("", lines[Math.floor(Math.random() * lines.length)], { in: 0, stay: 16, out: 8 });
  }

  // Jumping in starts the game.
  let armed = false;
  game.onTick(() => {
    const { running } = game.games;
    const near = Math.hypot(pos.x - MIDDLE[0], pos.z - MIDDLE[1]) < 26 && pos.y > 17;
    if (!running) {
      show(near ? 0 : -1);
      if (player.onGround && pos.y > LEDGE) armed = true; // whoever leaves in the middle of the fall does not begin anew
      if (armed && near && !player.flying && !player.gliding && !player.vehicle && !player.inWater && pos.y < LEDGE && pos.y > LEVELS[0].rings[0].y + 1.5 && inShaft(pos.x, pos.z) && vel.y < 0) def.start();
    }
  });

  // ---- The portals: whoever steps into the film is there, and has to leave it before it works again ----
  const films = [[DROPPER.gate, DROPPER.back], [DROPPER.back, DROPPER.gate]].map(([{ film: [a, b] }, { feet, yaw }]) => ({ a, b, to: { feet, yaw, pitch: 0 } }));
  const within = ({ a, b }) => pos.x > a[0] - 0.5 && pos.x < b[0] + 0.5 && pos.y > a[1] - 0.7 && pos.y < b[1] + 0.5 && Math.abs(pos.z - a[2]) < 0.8;
  let passing = false;
  game.onTick(() => {
    for (const { a, b } of films) if (Math.random() < 0.5 && Math.hypot(pos.x - a[0], pos.y - a[1], pos.z - a[2]) < 20) {
      game.particles?.burst("portal", [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[2] + (a[2] < 0 ? -1 : 1) * (0.5 + Math.random())], { count: 1, spread: [1.4, 1.2, 0.2], velocity: [0, Math.random() * 0.02, (a[2] < 0 ? 1 : -1) * 0.03] });
    }
    const film = films.find(within);
    if (!film) { passing = false; return; }
    if (passing || player.flying) return;
    passing = true;
    audio.play("block.portal.trigger", { volume: 0.7 });
    game.travel.to(film.to, () => {});
  });

  // ---- The feeling of falling: lines of wind, a wider view, the rush of air ----
  const LINES = 70, points = new Float32Array(LINES * 6), seeds = Array.from({ length: LINES }, () => [Math.random() * Math.PI * 2, 0.9 + Math.random() * 2.6, Math.random() * 9, 0.5 + Math.random()]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(points, 3));
  const wind = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
  wind.frustumCulled = false; wind.visible = false; wind.renderOrder = 4;
  game.scene.add(wind);
  let strength = 0, voice = null, travel = 0;
  game.onFrame((delta) => {
    const run = game.games.running, falling = run?.def.id === "dropper" && pos.y < LEDGE && !player.inWater && !player.onGround;
    strength += ((falling ? 1 : 0) - strength) * Math.min(1, delta * (falling ? 3 : 9));
    if (strength > 0.01) {
      if (!voice) { voice = audio.play("elytra", { loop: true, volume: 0 }); wind.visible = true; }
      game.widen(13 * strength);
      voice.volume(strength * 0.55); voice.pitch(0.9 + strength * 0.35);
      travel += delta * 26;
      wind.material.opacity = strength * 0.34;
      seeds.forEach(([angle, radius, at, length], i) => {
        const y = ((at + travel * length) % 9) - 5.5, x = camera.position.x + Math.cos(angle) * radius, z = camera.position.z + Math.sin(angle) * radius;
        points.set([x, camera.position.y + y, z, x, camera.position.y + y + 0.5 + length * 0.9, z], i * 6);
      });
      geometry.attributes.position.needsUpdate = true;
    } else if (voice) {
      game.widen(0);
      strength = 0; wind.visible = false; voice.stop(0.2); voice = null;
    }
    if (hurt > 0) { // the game tilts the head of whoever is hit
      hurt = Math.max(0, hurt - delta);
      camera.rotation.z = Math.sin((hurt / 0.5) ** 2 * Math.PI) * 0.22;
    }
  });

  // ---- The name over the way in ----
  let best = null;
  const label = (y, text, [x, , z] = DROPPER.start) => { const place = new THREE.Object3D(); place.position.set(x, y, z - 0.6); game.scene.add(place); return reader.addTag(place, 0, text, { range: 9 }); };
  function tag() {
    best?.remove();
    const time = progress.best.dropper, line = (lang) => (time === undefined ? TEXT.about[lang] : TEXT.best[lang].replace("%s", clock(time)));
    best = label(47.95, { en: line("en"), ru: line("ru") });
  }
  label(48.3, TEXT.name);
  label(48.6, TEXT.name, [1, 0, 11.6]);
  tag();
}
