// Things of the game one can have: what /give puts into the hotbar and the inventory, snowballs
// that fly, rockets that lift whoever glides, and creatures from /summon.
import * as THREE from "three";
import { HOUSES } from "../places.js";
import { light } from "../sky.js";

// names as in the game's files.
export const ITEMS = {
  elytra: { icon: "elytra", en: "Elytra", ru: "Элитры" },
  snowball: { icon: "snowball", en: "Snowball", ru: "Снежок" },
  firework_rocket: { icon: "firework_rocket", en: "Firework Rocket", ru: "Фейерверк" },
  cod: { icon: "cod", en: "Raw Cod", ru: "Сырая треска" },
  diamond: { icon: "diamond", en: "Diamond", ru: "Алмаз" },
  emerald: { icon: "emerald", en: "Emerald", ru: "Изумруд" },
  netherite_ingot: { icon: "netherite_ingot", en: "Netherite Ingot", ru: "Незеритовый слиток" },
  golden_apple: { icon: "golden_apple", en: "Golden Apple", ru: "Золотое яблоко" },
  cookie: { icon: "cookie", en: "Cookie", ru: "Печенье" },
  totem_of_undying: { icon: "totem_of_undying", en: "Totem of Undying", ru: "Тотем бессмертия" },
  debug_stick: { icon: "stick", en: "Debug Stick", ru: "Палочка отладки" }
};
const MOST = 10; // creatures from /summon at a time
const BALLS = 90;

export function things(game) {
  const { scene, player, camera, entities, particles, interact, audio, mobs, world } = game;

  // ---------- Snowballs ----------

  const texture = new THREE.TextureLoader().load(`${game.textures}/item/snowball.png`);
  Object.assign(texture, { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter, generateMipmaps: false, colorSpace: THREE.SRGBColorSpace });
  const material = new THREE.SpriteMaterial({ map: texture, alphaTest: 0.5 });
  const flying = [], spare = [], step = new THREE.Vector3();
  function throwSnowball({ from, velocity, quiet = false }) {
    if (flying.length >= BALLS) return;
    const sprite = spare.pop() ?? new THREE.Sprite(material);
    sprite.scale.setScalar(0.28);
    flying.push({ sprite, pos: from.clone(), before: from.clone(), vel: velocity.clone(), age: 0 });
    sprite.position.copy(from);
    scene.add(sprite);
    if (!quiet) audio.play("snowball", { at: from.toArray() });
  }
  // Out of the hand, at the speed and with the small spread of the game.
  function throwFromHand() {
    const velocity = camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(1.5);
    velocity.x += (Math.random() - 0.5) * 0.02; velocity.y += (Math.random() - 0.5) * 0.02; velocity.z += (Math.random() - 0.5) * 0.02;
    throwSnowball({ from: camera.position.clone().addScaledVector(velocity, 0.15).setY(camera.position.y - 0.1), velocity: velocity.add(player.vehicle ? step.set(0, 0, 0) : player.vel) });
  }
  const creatures = () => [...(game.cats ?? []), ...(game.animals ?? []), ...(game.villagers ?? [])];
  function land(ball, at, mob) {
    particles.burst("item:snowball", at, { count: 8, spread: 0.05 });
    particles.burst("snow", at, { count: 4, spread: 0.1 });
    ball.done = true;
    game.emit("snowball", at, mob);
    if (mob) { mob.body.hurt = 1; particles.burst(mob.friend === undefined ? "angry" : "heart", [mob.pos.x, mob.pos.y + 0.9, mob.pos.z], { count: 2 }); }
  }
  function moveBalls() {
    for (const ball of flying) {
      const { pos, vel, before } = ball;
      before.copy(pos);
      const length = vel.length();
      const block = length > 1e-3 && interact.blockAlong(pos, step.copy(vel).divideScalar(length), length);
      const solid = block && world.solidAt(block.x, block.y, block.z) ? block : null;
      pos.add(vel);
      const mob = creatures().find((m) => m.body.visible && Math.hypot(m.pos.x - pos.x, m.pos.z - pos.z) < m.body.type.box[0] * m.body.size * 0.5 + 0.25 && pos.y > m.pos.y - 0.1 && pos.y < m.pos.y + m.body.type.box[1] * m.body.size + 0.2);
      if (mob) land(ball, pos, mob); else if (solid) { pos.copy(solid.point); land(ball, pos); }
      vel.multiplyScalar(0.99); vel.y -= 0.03;
      if (pos.y < -30 || (ball.age += 1) > 400) ball.done = true;
    }
    for (let i = flying.length - 1; i >= 0; i -= 1) if (flying[i].done) { const { sprite } = flying[i]; sprite.removeFromParent(); spare.push(sprite); flying.splice(i, 1); }
  }
  // For /snowball rain: so many per second around the visitor, from 14 blocks above, or out of
  // the ceiling where there is one.
  let rain = 0, due = 0;
  const up = new THREE.Vector3(0, 1, 0);
  function above(x, z) {
    const eyes = new THREE.Vector3(x, player.pos.y + 1.6, z), roof = interact.blockAlong(eyes, up, 14);
    return eyes.setY(roof ? Math.max(eyes.y, roof.point.y - 0.3) : eyes.y + 11 + Math.random() * 3);
  }

  // ---------- Rockets ----------

  let boosting = 0;
  const COLOURS = [[0xff4040, 0xffd040], [0x40c0ff, 0xffffff], [0x60e060, 0xffffff], [0xff60c0, 0xa040ff], [0xffb000, 0xff3030]];
  function rocket(at) {
    if (game.fireworks?.launch) { game.fireworks.launch(at); return; }
    const colors = COLOURS[Math.floor(Math.random() * COLOURS.length)], shape = ["ball", "large", "star", "burst", "creeper"][Math.floor(Math.random() * 5)];
    audio.play("firework_launch", { at });
    rockets.push({ at: [...at], left: 20 + Math.random() * 8, speed: 0.4, colors, shape });
  }
  const rockets = [];
  function moveRockets() {
    for (const r of rockets) {
      r.speed *= 1.04; r.at[1] += r.speed; r.left -= 1;
      particles.burst("spark", r.at, { count: 2, speed: 0.04, life: 10, size: 0.6 });
      if (r.left > 0) continue;
      particles.firework(r.at, { shape: r.shape, colors: r.colors, fades: [0xffffff], trail: true, twinkle: Math.random() < 0.4 });
      audio.play("firework_blast", { at: r.at });
      audio.play("firework_twinkle", { at: r.at });
    }
    for (let i = rockets.length - 1; i >= 0; i -= 1) if (rockets[i].left <= 0) rockets.splice(i, 1);
  }
  // As in the game: a rocket in the hand of somebody who glides pulls them along.
  function useRocket() {
    if (player.gliding) { boosting = 24; audio.play("firework_launch", { at: player.pos.toArray(), volume: 0.6 }); return; }
    const hit = interact.blockAlong(camera.position, camera.getWorldDirection(step), 5), at = hit ? hit.point.toArray() : camera.position.clone().addScaledVector(step, 3).toArray();
    rocket(at);
  }

  game.onTick(() => {
    moveBalls(); moveRockets();
    if (boosting > 0) { boosting = player.gliding ? boosting - 1 : 0; player.boost(); particles.burst("spark", player.pos, { count: 2, speed: 0.04, life: 8, size: 0.5 }); }
    if (rain > 0) {
      rain -= 1; due += 1.4;
      for (; due >= 1; due -= 1) throwSnowball({ from: above(player.pos.x + (Math.random() - 0.5) * 18, player.pos.z + (Math.random() - 0.5) * 18), velocity: new THREE.Vector3((Math.random() - 0.5) * 0.2, -0.25, (Math.random() - 0.5) * 0.2), quiet: true });
    }
  });
  game.onFrame(() => {
    for (const { sprite, pos, before } of flying) sprite.position.lerpVectors(before, pos, player.between);
    if (flying.length) material.color.setScalar(1 - 0.55 * light.uNight.value);
  });

  // ---------- The inventory ----------

  const pocket = []; // what /give has brought: { id, count }, shown in the chest screen of the compass
  // Things that do something go into the hotbar.
  const USABLE = {
    snowball: { icon: "snowball", hold: true, use: throwFromHand },
    firework_rocket: { icon: "firework_rocket", hold: true, use: useRocket }
  };
  function give(id, count = 1) {
    const usable = USABLE[id];
    if (id === "elytra") player.hasElytra = true;
    if (id === "cod" && game.giveFish && !game.hasFish?.()) game.giveFish();
    if (usable && game.hotbar.some((item) => item?.icon === usable.icon)) return;
    if (usable && game.addToHotbar({ ...usable, label: () => ITEMS[id][document.documentElement.lang] ?? ITEMS[id].en })) return;
    const same = pocket.find((item) => item.id === id);
    if (same) same.count = Math.min(64, same.count + count); else if (pocket.length < 27) pocket.push({ id, count });
  }

  // ---------- Creatures ----------

  const summoned = [];
  const KINDS = ["cat", "kitten", "fox", "wolf", "rabbit", "parrot", "polar_bear", "snow_golem", "creeper", "axolotl", "bat", "allay", "villager"];
  // Returns the creature, "full" when there are enough of them, or null where nobody can stand.
  function summon(kind, feet) {
    if (!entities || !mobs) return null;
    if (summoned.length >= MOST) return "full";
    let mob;
    if (kind === "cat" || kind === "kitten") mob = game.addCat?.({ feet, kitten: kind === "kitten" });
    else if (kind === "villager" || kind === "allay") {
      const skins = HOUSES.map(({ project }, i) => game.villagers?.[i]?.body.skin ?? project);
      mob = new mobs.Mob(kind, { feet, yaw: Math.random() * 360, roam: 5, fixed: kind === "allay", skin: kind === "villager" ? skins[summoned.length % skins.length] : undefined });
      if (mob.lost) { mob.remove(); return null; }
      let left = 2;
      mob.body.think = (delta) => {
        left -= delta;
        if (kind === "allay") { mob.base = feet[1] + 1.1; mob.lift = Math.sin(mob.body.age * 0.08) * 0.12; mob.gaze = mobs.visitor.eyes; mob.faceTo(mobs.visitor.pos); } else if (left < 0 && !mob.path) { left = 3 + Math.random() * 6; mob.stroll(); }
        mob.idle(delta); mob.step(delta);
      };
    } else mob = game.addAnimal?.({ kind, feet, yaw: Math.random() * 360, roam: 6 });
    if (!mob) return null;
    summoned.push(mob);
    particles.burst("poof", [mob.pos.x, mob.pos.y + 0.5, mob.pos.z], { count: 16 });
    return mob;
  }
  // /kill @e: only those who were summoned; the islanders stay.
  function dismiss() {
    const count = summoned.length;
    for (const mob of summoned.splice(0)) {
      particles.burst("poof", [mob.pos.x, mob.pos.y + 0.5, mob.pos.z], { count: 18 });
      mob.remove();
      for (const herd of [game.cats, game.animals]) { const i = herd?.indexOf(mob) ?? -1; if (i >= 0) herd.splice(i, 1); }
    }
    return count;
  }

  game.things = { give, pocket, throwSnowball, throwFromHand, rocket, rain(seconds) { rain = seconds * 20; }, summon, dismiss, kinds: KINDS };
}
