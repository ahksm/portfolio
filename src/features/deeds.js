// What a villager or the allay does after it has said so (the list: worker/deeds.js). game.deeds.run(who, deeds):
// who: one of the villagers, or null for the allay; deeds: [[name, word?], ...] from the answer of the AI.
// Only names that are known here do anything, whatever the answer says.
import * as THREE from "three";
import { pick } from "../lang.js";
import { settings } from "../settings.js";
import { between } from "../mobs.js";
import { ITEMS } from "./things.js";
import { WARPS } from "../places.js";

const { PI, atan2, cos, hypot, round, sin } = Math;
const GOT = { en: (what) => `+ ${what}`, ru: (what) => `+ ${what}` };
const FULL = { en: "That's enough animals for one island.", ru: "Зверей на острове уже хватает." };
const SECONDS = 60;

export function deeds(game) {
  const { player, mobs, particles, audio, gui, world } = game;
  if (!mobs) return;
  const hand = new THREE.Vector3();
  // The place in front of the visitor, where one can stand.
  function ahead(far, side = 0) {
    const a = player.yaw + side, { x, y, z } = player.pos;
    for (const r of [far, far * 0.6, 1.2]) {
      const at = mobs.floorNear(x - sin(a) * r, y, z - cos(a) * r, 3, 1);
      if (at) return at;
    }
    return [x, y, z];
  }
  const mouth = (body) => [body.pos.x, body.pos.y + body.type.box[1] * 0.75 * body.size, body.pos.z];
  const burst = (body, name, count, more) => particles.burst(name, [body.pos.x, body.pos.y + body.type.box[1] * body.size + 0.15, body.pos.z], { count, spread: 0.35, ...more });

  function gift(body, id) {
    const item = ITEMS[id];
    if (!item) return;
    const from = mouth(body), dx = player.pos.x - from[0], dz = player.pos.z - from[2], far = hypot(dx, dz) || 1, speed = Math.min(0.16, far * 0.035);
    const taken = () => { game.things.give(id); gui.actionBar(pick(GOT)(pick(item))); };
    if (far > 12 || !game.drops) { taken(); return; }
    game.drops.drop({ item: `item/${item.icon}` }, from, { velocity: [(dx / far) * speed, 0.26, (dz / far) * speed], wait: 14, taken });
  }
  function summon(kind) {
    const at = ahead(2.6, between(-0.7, 0.7)), mob = game.things.summon(kind, at);
    if (mob === "full") gui.actionBar(pick(FULL));
    else if (mob && kind === "creeper") window.setTimeout(() => mob.hiss?.(), 900);
  }
  function fireworks() {
    for (let i = 0; i < 7; i += 1) window.setTimeout(() => {
      const a = player.yaw + between(-0.9, 0.9), r = between(9, 17), x = player.pos.x - sin(a) * r, z = player.pos.z - cos(a) * r;
      game.things.rocket([x, (game.weather.ground(round(x), round(z)) ?? player.pos.y) + 1, z]);
    }, i * 420 + between(0, 200));
  }
  // Up and softly down again: nobody falls off the island because of a joke.
  let soft = 0;
  function toss(body) {
    if (player.vehicle || player.flying || game.games?.running) return;
    const { x, y, z } = player.pos;
    for (let h = 2; h < 6; h += 1) if (world.solidAt(round(x), round(y) + h, round(z))) { body.hurt = 0; burst(body, "angry", 5); return; } // a ceiling
    player.vel.y = 1.15; soft = 90;
    particles.burst("poof", [x, y + 0.2, z], { count: 18, spread: 0.4 });
    audio.play("firework_launch", { at: [x, y, z], volume: 0.7, pitch: 0.8 });
  }
  game.onTick(() => { if (soft > 0) { soft -= 1; if (player.vel.y < -0.18) player.vel.y = -0.18; if (player.onGround && soft < 80) soft = 0; } });

  function lightning() {
    const [x, y, z] = ahead(4.5, between(-0.5, 0.5));
    game.weather.strike([round(x), game.weather.ground(round(x), round(z)) ?? y, round(z)]);
  }
  const songs = () => game.songs.list[Math.floor(Math.random() * game.songs.list.length)].id;
  // To a place of WARPS: the allay flies ahead (companion.follow), or, if it is switched off or cannot fly now, a teleport.
  const known = (id) => WARPS.some((warp) => warp.id === id && !warp.secret);
  function lead(id) {
    if (!known(id)) return;
    if (game.companion && settings.allay !== "off" && !player.vehicle && !game.games?.running) game.companion.follow(id);
    else tp(id);
  }
  function tp(id) { if (known(id)) window.setTimeout(() => game.travel.to(id), 900); } // after the line has been read

  const WORLD = {
    night: () => game.time.set(13000), day: () => game.time.set(1000), sunset: () => game.time.set(12300),
    storm: () => game.weather.set("thunder"), snow: () => game.weather.set("snow"), clear: () => game.weather.set("clear"),
    fireworks, snowballs: () => game.things.rain(8),
    music: () => game.songs.play(songs()), quiet: () => { game.songs.stop(); audio.music.stop(0.6); },
    gift, summon: (_, kind) => summon(kind), dismiss: () => game.things.dismiss(),
    lead: (_, id) => lead(id), tp: (_, id) => tp(id),
    fast: () => game.powers.give("speed", SECONDS, 2), high: () => game.powers.give("jump_boost", SECONDS, 3),
    lightning, toss, banish(body) { burst(body, "spell", 12); window.setTimeout(() => game.travel.to("spawn"), 1100); },
    award: (_, title) => gui.mockAward(title.slice(0, 60)), shout: (_, words) => gui.title(words.slice(0, 40).toUpperCase(), ""),
    laugh(body, _, who) { burst(body, "note", 5); (who ?? body).say?.("villager_yes", { pitch: 1.35 }); },
    angry(body, _, who) { burst(body, "angry", 6); who?.say("villager_no"); },
    hearts: (body) => burst(body, "heart", 7),
    coffee(body) {
      burst(body, "large_smoke", 3, { speed: 0.02 });
      audio.play("block.brewing_stand.brew", { at: mouth(body) });
      window.setTimeout(() => { audio.play("entity.generic.drink", { volume: 0.7 }); game.powers.give("speed", 90, 2); gui.actionBar(settings.lang === "ru" ? "Кофе: скорость II, 1:30" : "Coffee: Speed II, 1:30"); }, 1300);
    },
    anvil(body) { for (const ms of [0, 450, 900]) window.setTimeout(() => { audio.play("block.anvil.use", { at: mouth(body), volume: 0.7 }); particles.burst("lava", [body.pos.x, body.pos.y + 1, body.pos.z], { count: 5, spread: 0.3 }); particles.burst("crit", [body.pos.x, body.pos.y + 1, body.pos.z], { count: 12, spread: 0.3 }); }, ms); },
    cast: () => game.smari?.cast(), show: () => game.stage?.change(),
    dusk: () => game.genesis?.time(0.655), dawn: () => game.genesis?.time(0.01)
  };

  const names = new Set(Object.keys(WORLD));
  game.deeds = {
    run(who, list) {
      const one = who ?? game.companion, body = who ? who.body : game.companion;
      for (const [name, word] of list) {
        if (names.has(name)) WORLD[name](body, word, who); else one.obey?.(name); // come, follow, stay, dance...: the body itself
      }
      game.emit("deed", who?.project ?? "allay", list);
    },
    /** For the next answer: [time, weather, what the one asked is doing]. */
    now: (who) => {
      const { ticks } = game.time;
      return [ticks > 12800 && ticks < 23200 ? "night" : ticks > 11600 ? "sunset" : "day", game.weather.now, (who ?? game.companion)?.doing ?? "home"];
    }
  };
}

/** The moves everybody has: obey() for a villager, with the visitor to go to. Returns { step(delta) -> true while it decides, obey, doing }. */
export function orders(mob, { game, home, yaw }) {
  const { mobs, particles, player } = game, { visitor } = mobs, { body } = mob;
  let order = null, left = 0, rest = 0, lost = 0, size = 1, throwing = 0, next = 0;
  const poof = () => particles.burst("poof", [mob.pos.x, mob.pos.y + 0.9, mob.pos.z], { count: 14, spread: 0.3 });
  const away = () => hypot(mob.pos.x - home[0], mob.pos.z - home[2]) > 0.8;
  const go = (to, options) => mob.go(to, { free: true, limit: 900, ...options });
  function jumpTo([x, y, z]) { poof(); mob.place(x, y, z); poof(); }
  function set(name, seconds) { order = name; left = seconds; rest = 0; lost = 0; mob.stop(); }
  const back = () => { if (away()) set("home", 60); else { order = null; mob.stop(); } };

  return {
    get doing() { return { follow: "follow", come: "stay", stay: "stay", leave: "away", home: "home" }[order] ?? (away() ? "stay" : "home"); },
    get busy() { return Boolean(order); },
    get turned() { return order === "turn"; },
    obey(name) {
      if (name === "giant" || name === "tiny" || name === "normal") { size = { giant: 2.6, tiny: 0.4, normal: 1 }[name]; poof(); return; }
      if (name === "snowfight") { throwing = 9; return; }
      if (name === "home") { back(); return; }
      const seconds = { follow: 1e9, come: 90, stay: 180, leave: 45, dance: 7, jump: 2.4, turn: 14 }[name];
      if (seconds) set(name, seconds);
    },
    step(delta) {
      if (body.size !== size) { body.size += (size - body.size) * Math.min(1, delta * 4); if (Math.abs(size - body.size) < 0.01) body.size = size; }
      if (throwing > 0) { throwing -= delta; next -= delta; if (next < 0) { next = 0.75; game.snowballs?.at(body, 1.4 * body.size); } }
      if (!order) return false;
      left -= delta; rest -= delta;
      const to = visitor.pos, far = mob.distanceTo(to);
      mob.lift = 0;
      if (order === "follow" || (order === "come" && left > 60)) {
        if (far < 2.6) { mob.stop(); lost = 0; if (order === "come") left = 60; }
        else if (rest < 0 && player.onGround) {
          rest = 0.7;
          const found = far < 26 && go(to, { near: 1.8, run: far > 7 ? 2.6 : 1.7 });
          lost = found ? 0 : lost + 1;
          if (lost > 3) { // no way on foot: with a puff, like the dogs of the game
            const at = mobs.floorNear(to.x + sin(player.yaw) * 2, to.y, to.z + cos(player.yaw) * 2, 2, 1) ?? mobs.floorNear(to.x, to.y, to.z, 3, 1);
            if (at) jumpTo(at);
            lost = 0;
          }
        }
      } else if (order === "leave") {
        if (!mob.moving && rest < 0 && far < 16) { rest = 1.2; mob.flee(to, { free: true, run: 2.2, limit: 600 }); }
      } else if (order === "home") {
        if (!away()) { order = null; mob.wantYaw = yaw; return true; }
        if (!mob.moving && rest < 0) { rest = 2; lost += 1; if (lost > 3 || !go({ x: home[0], y: home[1], z: home[2] }, { near: 0.3, run: 1.5 })) jumpTo(home); }
      } else if (order === "dance") { mob.lift = Math.abs(sin(left * 8)) * 0.22; mob.wantYaw = body.yaw + delta * 60; }
      else if (order === "jump") mob.lift = Math.abs(sin(left * 5.2)) * 0.75;
      else if (order === "turn") mob.wantYaw = atan2(mob.pos.x - to.x, mob.pos.z - to.z) + PI;
      if (left < 0) { if (order === "leave" || order === "come" || order === "stay") { if (far > 10 || order === "leave") back(); else left = 10; } else { order = null; } }
      return true;
    }
  };
}
