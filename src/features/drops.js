// Items on the ground as the game has them: they hop out of a block, turn, bob, and fly to whoever comes near.
//
//   game.drops.drop(what, [x, y, z], { velocity: [x, y, z], wait: ticks before it can be taken, hover, taken() })
//   what: { item: "item/diamond" } or { block: "deepslate_gold_ore" }
import * as THREE from "three";
import { between } from "../mobs.js";

const REACH = 1.9, LIFE = 20 * 40;

export function drops(game) {
  const { entities, player, audio } = game;
  if (!entities) return;
  const live = [], chest = new THREE.Vector3();

  function drop(what, [x, y, z], { velocity = [between(-0.06, 0.06), 0.2, between(-0.06, 0.06)], wait = 12, hover = false, taken } = {}) {
    const body = entities.add("prop", { feet: [x, y, z], shadow: 0.15, range: 40 });
    const put = (skin) => body.hold("", skin ? { box: { skin, size: [16, 16, 16], uv: [0, 0], faces: [16, 16, 16] }, at: [0, 22, 0], size: 0.25 } : { item: what.item, at: [0, 20, 0], size: 0.5 });
    if (what.block) entities.blockSkin(`drop:${what.block}`, { top: `block/${what.block}`, side: `block/${what.block}` }).then(put); else put();
    const one = { body, before: body.pos.clone(), pos: body.pos.clone(), vel: new THREE.Vector3(...velocity), age: 0, wait, hover, taken, phase: between(0, 6) };
    live.push(one);
    return one;
  }
  function tick(one, i) {
    const { pos, vel } = one;
    one.before.copy(pos);
    one.age += 1;
    chest.set(player.pos.x, player.pos.y + 0.7, player.pos.z);
    const far = pos.distanceTo(chest);
    if (one.age > one.wait && (far < REACH || one.hover)) { // drawn to the visitor, faster and faster
      vel.lerp(chest.sub(pos).normalize().multiplyScalar(0.55), 0.35);
      pos.add(vel);
      if (far < 0.7 || one.age > one.wait + 60) {
        audio.play("pickup", { volume: 0.5, pitch: between(1.4, 2) });
        one.taken?.();
        remove(i);
      }
      return;
    }
    if (one.hover) { pos.y += vel.y; vel.y *= 0.8; return; }
    vel.y -= 0.04;
    const ground = entities.groundTop(Math.round(pos.x), pos.y + 0.4, Math.round(pos.z), 3);
    pos.add(vel);
    if (ground !== null && pos.y <= ground) { pos.y = ground; vel.set(vel.x * 0.5, 0, vel.z * 0.5); }
    vel.multiplyScalar(0.98);
    if (one.age > LIFE) remove(i);
  }
  function remove(i) { live[i].body.remove(); live.splice(i, 1); }

  let rest = 0;
  game.onFrame((delta) => {
    if (!live.length) return;
    rest = Math.min(rest + delta * 20, 4);
    for (; rest >= 1; rest -= 1) for (let i = live.length - 1; i >= 0; i -= 1) tick(live[i], i);
    for (const { body, before, pos, age, phase } of live) {
      body.pos.lerpVectors(before, pos, rest);
      body.pos.y += Math.sin((age + rest) / 10 + phase) * 0.06 + 0.08;
      body.yaw = (age + rest) / 20 + phase;
    }
  });
  game.drops = { drop, count: () => live.length };
}
