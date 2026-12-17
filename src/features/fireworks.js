// Fireworks as in the game: rockets that climb on a trail of sparks, five shapes of stars, the light of a
// blast on the snow, and its sound, which arrives later from far away.
//
//   game.fireworks.launch([x, y, z], { direction, life, stars })   one rocket, straight up unless it has a direction
//   game.fireworks.burst([x, y, z], star)                          only the star
//   game.fireworks.show({ seconds, grand })                        a show over the tower; false if one is on already
//
// The rocket in the hotbar flies where the visitor looks; with wings open it pushes them instead.
import * as THREE from "three";
import { pick } from "../lang.js";
import { TOWER } from "../places.js";
import { light } from "../sky.js";
import { between, oneOf } from "../mobs.js";

const TEXT = {
  rocket: { en: "Firework Rocket", ru: "Фейерверк" },
  card: { en: "It flies where you look. Launch it while gliding on elytra to go faster.", ru: "Летит туда, куда вы смотрите. Запустите его в полёте на элитрах, и полетите быстрее." },
  hint: { en: "Click to launch", ru: "Нажмите, чтобы запустить" },
  hintTouch: { en: "Tap the sky to launch", ru: "Коснитесь неба, чтобы запустить" },
  button: { en: "Launch the fireworks", ru: "Запустить салют" },
  look: { en: "Step out onto the balcony to see the fireworks", ru: "Выходите на балкон, оттуда видно салют" },
  wait: { en: "Wait, the fireworks are still going", ru: "Подождите, салют ещё идёт" }
};

// Colours of the dyes in fireworks, the dull ones left out, in pairs that look well together.
const PAIRS = [
  [0xff4a3d, 0xffe27a], [0x41cd34, 0xf0f0f0], [0x66a9ff, 0xf0f0f0], [0xdecf2a, 0xeb8844], [0xc354cd, 0x66d3ff], [0xff7ab0, 0xffe9a8], [0x41cd34, 0xff4a3d], [0x2fd3c4, 0xdecf2a], [0x8a5cff, 0xff7ab0]
];
const SHAPES = ["ball", "large", "star", "burst", "creeper"];
const SOUND_SPEED = 40; // blocks per second; slow, so that one hears how far the sky is

export function fireworks(game) {
  const { particles, audio, player, camera, interact, gui, world, entities } = game;
  if (!particles) return;
  entities.picture("item/firework_rocket");
  const full = game.isTouch ? 0.5 : 1; // the share of sparks that a phone gets
  const list = (at) => (Array.isArray(at) ? at : [at.x, at.y, at.z]);
  const far = ([x, y, z]) => Math.hypot(x - camera.position.x, y - camera.position.y, z - camera.position.z);

  // ---- Stars ----
  const random = (shape = oneOf(SHAPES)) => {
    const [a, b] = oneOf(PAIRS), green = shape === "creeper";
    return { shape, colors: green ? [0x41cd34] : Math.random() < 0.5 ? [a, b] : [a], fades: Math.random() < 0.6 ? [b] : undefined, trail: Math.random() < 0.22, twinkle: Math.random() < 0.35 };
  };
  const glare = new THREE.Color(), tint = new THREE.Color();
  function burst(at, star = random()) {
    at = list(at);
    const distance = far(at), big = star.shape === "large", late = (audio.context?.currentTime ?? 0) + distance / SOUND_SPEED;
    particles.firework(at, { dense: full, ...star });
    if (light.uCave.value < 0.5) glare.add(tint.set(star.colors[0]).multiplyScalar(Math.min(0.55, (big ? 16 : 9) / (distance + 12))));
    audio.play(`entity.firework_rocket.${big ? "large_" : ""}blast${distance > 24 ? "_far" : ""}`, { at, volume: 2.4, when: late });
    if (star.twinkle) audio.play(`entity.firework_rocket.twinkle${distance > 24 ? "_far" : ""}`, { at, volume: 2, when: late + 0.9 });
    if (distance < 20) game.emit("bang", { x: at[0], y: at[1], z: at[2] });
  }

  // ---- Rockets ----
  const rockets = [], spare = [];
  function launch(at, { direction = null, lean = null, speed = 1.35, life = between(24, 34), stars = [random()], quiet = false } = {}) {
    const [x, y, z] = list(at), rocket = spare.pop() ?? { pos: new THREE.Vector3(), before: new THREE.Vector3(), vel: new THREE.Vector3() };
    rocket.pos.set(x, y, z); rocket.before.copy(rocket.pos);
    if (direction) rocket.vel.copy(direction).multiplyScalar(speed); else rocket.vel.set(between(-0.004, 0.004) + (lean?.[0] ?? 0), 0.08, between(-0.004, 0.004) + (lean?.[1] ?? 0));
    Object.assign(rocket, { age: 0, life, stars, free: !direction, picture: entities.places["item/firework_rocket"] ? particles.spawn("thrown", [x, y, z], { place: entities.places["item/firework_rocket"], glow: 0.4 }) : null });
    rockets.push(rocket);
    if (!quiet) audio.play("firework_launch", { at: [x, y, z], volume: 1.6 });
    return rocket;
  }
  function spark({ x, y, z }, vy = 0) {
    const p = particles.spawn("spark", [x + between(-0.05, 0.05), y, z + between(-0.05, 0.05)], { color: [1, 0.88, 0.62], speed: 0.03, life: game.isTouch ? 14 : 26, size: 0.8, glow: 1.6 });
    if (p) p.vy += vy;
  }
  function end(i, blast) {
    const [rocket] = rockets.splice(i, 1);
    if (rocket.picture) rocket.picture.life = 0;
    rocket.picture = null;
    spare.push(rocket);
    if (blast) for (const star of rocket.stars) burst(rocket.pos, star);
  }

  let show = null;
  const clouds = game.sky.clouds[0].material.uniforms.uY, cloudsAt = clouds.value;
  // The world of the game goes on 20 times a second, also while somebody reads.
  let rest = 0;
  function tick() {
    for (let i = rockets.length - 1; i >= 0; i -= 1) {
      const rocket = rockets[i], { pos, vel } = rocket;
      rocket.before.copy(pos);
      if (rocket.free) { vel.x *= 1.15; vel.z *= 1.15; vel.y += 0.04; }
      pos.add(vel);
      rocket.age += 1;
      if (far([pos.x, pos.y, pos.z]) < 90) spark(rocket.before, rocket.free ? -vel.y * 0.4 : 0);
      if (rocket.age > 2 && world.solidAt(Math.round(pos.x), Math.round(pos.y), Math.round(pos.z))) { pos.copy(rocket.before); end(i, true); } else if (rocket.age >= rocket.life) end(i, true);
    }
    if (show) showTick();
  }
  game.onFrame((delta) => {
    rest = Math.min(rest + delta * 20, 4);
    for (; rest >= 1; rest -= 1) tick();
    for (const { picture, before, pos } of rockets) if (picture) { picture.x = before.x + (pos.x - before.x) * rest; picture.y = before.y + (pos.y - before.y) * rest; picture.z = before.z + (pos.z - before.z) * rest; }
    // The clouds make room for a show.
    const want = cloudsAt + (show ? 34 : 0);
    if (Math.abs(clouds.value - want) > 0.05) clouds.value += (want - clouds.value) * Math.min(1, delta * (show ? 1.6 : 0.5));
    const flash = light.uFlash.value;
    if (glare.r + glare.g + glare.b + flash.r + flash.g + flash.b > 0.002) {
      flash.lerp(glare, Math.min(1, delta * 30));
      glare.multiplyScalar(Math.exp(-delta * 5));
    } else if (flash.r) { flash.setRGB(0, 0, 0); glare.setRGB(0, 0, 0); }
  });

  // ---- The show ----
  function start({ seconds = 20, grand = false } = {}) {
    if (show) return false;
    show = { tick: 0, length: seconds * 20, next: 0, grand, step: 0 };
    return true;
  }
  const from = (i) => TOWER.rockets[i % TOWER.rockets.length];
  // Out over the plaza and below the clouds, where one sees it from the balcony and from the ground.
  const towards = (at) => [(at[0] - 4) * 0.011 + between(-0.06, 0.06), -between(0.1, 0.24)];
  const HUGE = 1.9; // a show has stars of a size that a single rocket does not
  const star = (shape) => ({ ...random(shape), scale: HUGE });
  function showTick() {
    const { tick: now, length, step, grand } = show, left = length - now;
    show.tick += 1;
    if (left <= 0) { show = null; return; }
    if (now < show.next) return;
    show.step += 1;
    const finale = left < 70, high = () => between(17, 23);
    if (finale) { // everything at once
      for (let i = 0; i < 3; i += 1) launch(from(i), { lean: towards(from(i)), life: high(), stars: [star(i === step % 3 ? "large" : "star")], quiet: i > 0 });
      show.next = now + (grand ? 11 : 15);
    } else if (step % 5 === 3) { // a row of the same stars, one after another
      const same = star(oneOf(["ball", "star", "creeper"]));
      TOWER.rockets.forEach((at, i) => launch(at, { lean: [(at[0] - 4) * 0.018, -0.17], life: 20 + i * 3, stars: [same], quiet: i > 0 }));
      show.next = now + 26;
    } else {
      launch(from(step), { lean: towards(from(step)), life: high(), stars: step % 4 === 2 ? [star("large"), star("burst")] : [star(oneOf(["ball", "large", "burst", "star"]))] });
      show.next = now + (grand ? 8 : between(10, 16));
    }
  }

  // The button on the table in the tower, pressed for a second like one of stone.
  const [bx, by, bz] = TOWER.button, pressed = (on) => game.changeBlocks([{ at: TOWER.button, to: `polished_blackstone_button[face=floor,facing=north,powered=${on}]` }]);
  let down = false;
  interact.addBlock(bx, by, bz, {
    label: () => pick(TEXT.button),
    use() {
      if (down) return;
      down = true;
      pressed(true);
      audio.play("button", { at: TOWER.button });
      window.setTimeout(() => { pressed(false); down = false; audio.play("button", { at: TOWER.button, pitch: 0.9, volume: 0.7 }); }, 1000);
      if (!start()) { gui.actionBar(pick(TEXT.wait)); return; }
      gui.actionBar(pick(TEXT.look));
      gui.award("fireworks");
    }
  });

  // ---- The rocket in the hotbar ----
  const look = new THREE.Vector3(), start3 = new THREE.Vector3();
  let boosting = 0, cooldown = 0;
  game.onTick(() => {
    cooldown -= 1;
    if (boosting <= 0) return;
    boosting -= 1;
    if (!player.gliding) { boosting = 0; return; }
    player.boost();
    spark(start3.set(player.pos.x, player.pos.y + 0.4, player.pos.z), -0.1);
  });
  (game.items ??= []).push({
    id: "rocket", icon: "firework_rocket", hold: true, label: () => pick(TEXT.rocket),
    card: () => ({ text: pick(TEXT.card), hint: pick(game.isTouch ? TEXT.hintTouch : TEXT.hint) }),
    use(aim) {
      if (cooldown > 0) return;
      cooldown = 5;
      gui.hideCard();
      gui.award("fireworks");
      if (player.gliding) { boosting = 22; audio.play("firework_launch", { volume: 1 }); return; }
      const ahead = interact.hit(aim).block;
      if (ahead && ahead.distance < 5 && ahead.normal[1] > 0) { launch(ahead.point, { life: between(20, 26), stars: [{ ...random(), scale: 1.35 }] }); return; } // put on the ground it rises by itself
      if (aim) look.set(aim.x, aim.y, 0.5).unproject(camera).sub(camera.position).normalize(); else camera.getWorldDirection(look);
      start3.copy(camera.position).addScaledVector(look, 0.6); start3.y -= 0.25;
      launch(start3, { direction: look, life: between(13, 17), stars: [{ ...random(), scale: 1.35 }] });
    }
  });

  game.fireworks = { launch, burst, random, show: start, get on() { return Boolean(show); }, count: () => rockets.length };
}
