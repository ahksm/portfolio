// The other animals of the island: foxes, wolves, rabbits, parrots, a polar bear, snow golems
// and one creeper who means well. They wander in their circle, sleep, and can be stroked.
import * as THREE from "three";
import { pick } from "../lang.js";
import { between, oneOf } from "../mobs.js";
import { ANIMALS } from "../places.js";
import { light } from "../sky.js";

// names: one after another for every animal of the kind; says: after a click.
const ABOUT = {
  fox: { names: [{ en: "Alice", ru: "Алиса" }, { en: "Patrick", ru: "Патрик" }, { en: "Spark", ru: "Искра" }], says: null },
  wolf: { names: [{ en: "Sharik", ru: "Шарик" }, { en: "Tuzik", ru: "Тузик" }, { en: "Bobik", ru: "Бобик" }], says: null },
  rabbit: { names: [{ en: "Fluff", ru: "Пушок" }, { en: "Snowflake", ru: "Снежинка" }, { en: "Ears", ru: "Ушастик" }, { en: "Carrot", ru: "Морковка" }], says: null },
  parrot: { names: [{ en: "Kesha", ru: "Кеша" }, { en: "Gosha", ru: "Гоша" }], says: { en: ["Pieces of eight! Pieces of eight!", "Freedom for parrots!", "Polly wants a cracker!"], ru: ["Пиастры! Пиастры!", "Свободу попугаям!", "Вы не были на Таити?"] } },
  polar_bear: { names: [{ en: "Umka's mom", ru: "Мама Умки" }], says: null },
  polar_bear_baby: { names: [{ en: "Umka", ru: "Умка" }], says: null },
  snow_golem: { names: [{ en: "Bucket", ru: "Ведёркин" }, { en: "Drift", ru: "Сугроб" }, { en: "Frosty Nose", ru: "Морковкин" }], says: null },
  axolotl: { names: [{ en: "Lolek", ru: "Лёлек" }, { en: "Bolek", ru: "Болек" }, { en: "Smiley", ru: "Улыбка" }], says: null },
  bat: { names: [{ en: "Fang", ru: "Клык" }, { en: "Sleepy", ru: "Соня" }], says: null },
  creeper: { names: [{ en: "Gary", ru: "Петрович" }], says: null }
};
const SOUNDS = { fox: "fox_ambient", wolf: "wolf_ambient", parrot: "parrot_ambient", polar_bear: "polar_bear_ambient", polar_bear_baby: "polar_bear_ambient_baby", snow_golem: null, rabbit: "rabbit_ambient", bat: "bat_ambient", axolotl: "axolotl_idle_water", creeper: null };
const SKINS = { rabbit: ["rabbit/white", "rabbit/white_splotched", "rabbit/brown", "rabbit/salt"], parrot: ["parrot/red_blue", "parrot/blue", "parrot/green", "parrot/yellow_blue", "parrot/grey"], wolf: ["wolf/wolf_snowy", "wolf/wolf_ashen"], axolotl: ["axolotl/lucy", "axolotl/cyan", "axolotl/blue"] };
// What a kind does when it stays a while, and how often; at night those that can, sleep, but foxes. TIME: seconds, from and to.
const REST = {
  fox: [["sleep", 3], ["sit", 3], ["idle", 2]], wolf: [["sit", 3], ["sleep", 2], ["idle", 2]], wolf_baby: [["sit", 2], ["idle", 2]],
  rabbit: [["idle", 3], ["alert", 2], ["sleep", 1]], rabbit_baby: [["idle", 3], ["sleep", 1]], parrot: [["sit", 3], ["idle", 2]],
  polar_bear: [["idle", 3], ["sleep", 2]], polar_bear_baby: [["idle", 1]], snow_golem: [["idle", 1]], creeper: [["idle", 1]]
};
const TIME = { sit: [8, 24], sleep: [20, 50], idle: [4, 12], alert: [3, 8] };
const weighted = (list) => { let dice = Math.random() * list.reduce((sum, [, w]) => sum + w, 0); for (const [what, w] of list) if ((dice -= w) < 0) return what; return list[0][0]; };

export function animals(game) {
  const { mobs, entities, particles, player, gui, world } = game;
  if (!mobs) return;
  const { visitor } = mobs;
  const v = new THREE.Vector3();
  const count = {};
  const places = ANIMALS.filter(({ kind }) => kind !== "cat" && (ABOUT[kind] || /^(fox|wolf|rabbit)_baby$/.test(kind)));
  const lake = places.filter(({ kind }) => kind === "axolotl");
  if (lake.length === 1) places.push(...[1, -1].map((x) => ({ ...lake[0], feet: [lake[0].feet[0] + x, lake[0].feet[1], lake[0].feet[2]] }))); // nobody swims alone

  class Animal extends mobs.Mob {
    constructor(where) {
      const { kind } = where, family = kind.replace(/_baby$/, ""), n = count[family] = (count[family] ?? -1) + 1;
      const skin = SKINS[family]?.[n % SKINS[family].length];
      super(kind, { feet: where.feet, yaw: where.yaw ?? between(0, 360), roam: where.roam ?? 4, fixed: where.still || family === "bat" || family === "axolotl", skin: where.skin ?? (skin && kind === "rabbit_baby" ? `${skin}_baby` : /_baby$/.test(kind) ? undefined : skin), range: 50 });
      this.family = family;
      this.about = ABOUT[kind] ?? ABOUT[family];
      this.doing = "idle"; this.left = between(1, 8); this.voice = between(5, 40); this.said = n; this.wary = 0; this.love = 0; this.rests = 0;
      const name = where.name ?? this.about.names[n % this.about.names.length];
      this.still = where.still; // sits where it is and goes nowhere
      this.touchable({ label: () => pick(name), tag: name, range: 8, shy: true, use: () => this.click() });
      this.called = name;
      this.start?.();
      this.body.think = (delta) => { this.live(delta); this.step(delta); };
    }
    start() {
      if (this.kind === "snow_golem") {
        const pumpkin = this.body.hold("head", { box: { skin: "pumpkin", size: [10, 10, 10], uv: [0, 0], faces: [16, 16, 16] }, at: [0, -4.5, 0], size: 1 });
        pumpkin.hidden = true;
        entities.blockSkin("pumpkin", { top: "block/pumpkin_top", side: "block/pumpkin_side", front: "block/carved_pumpkin" }).then(() => { pumpkin.hidden = false; });
        this.pumpkin = pumpkin;
        this.flakes = 0;
      }
    }
    click() {
      const { pos, family } = this, lines = pick(this.about.says) ?? [null];
      let line = lines[this.said++ % lines.length];
      if (family === "snow_golem") {
        this.pumpkin.hidden = !this.pumpkin.hidden;
        line = lines[this.pumpkin.hidden ? 0 : 1];
        this.say("snow_golem_shear");
        particles.burst("snow", [pos.x, pos.y + 1.6, pos.z], { count: 14, spread: 0.35 });
      } else if (family === "creeper") { this.hiss(); line = lines[0]; } else {
        particles.burst("heart", [pos.x, pos.y + this.body.type.box[1] * 0.8, pos.z], { count: 6, spread: [0.45, 0.35, 0.45] });
        this.say({ wolf: "wolf_pant", fox: "fox_sniff", parrot: "parrot_ambient", rabbit: "rabbit_ambient" }[family] ?? SOUNDS[this.kind]);
      }
      game.say(pick(this.called), line);
      gui.award("pet");
      this.love = 7; this.wary = -10;
      if (!/creeper|bat|axolotl/.test(family)) { this.stop(); this.do(family === "parrot" ? "dance" : family === "rabbit" ? "alert" : "sit", 6); }
    }
    do(what, time) { this.doing = what; this.left = time; if (!/walk|pounce/.test(what)) this.stop(); }

    live(delta) {
      const { family, pos } = this, far = this.distanceTo(visitor.pos), night = light.uNight.value > 0.5;
      this.left -= delta; this.voice -= delta; this.wary += delta; this.love -= delta;
      if (this.voice < 0) { this.voice = between(18, 60); if (far < 16 && SOUNDS[this.kind] && this.doing !== "sleep") this.say(SOUNDS[this.kind], { volume: 0.7 }); }
      if (family === "bat" || family === "axolotl") { this.drift(delta, far); return; }
      if (this.still) { this.idle(delta); this.gaze = far < 9 ? visitor.eyes : null; this.pose({ sit: 1, happy: this.love > 0 ? 1 : 0 }); return; }
      const asleep = this.doing === "sleep";
      this.gaze = !asleep && far < 8 && this.doing !== "pounce" ? visitor.eyes : null;
      this.idle(delta);

      if (/^(fox|rabbit)$/.test(family) && !visitor.calm && !visitor.away && far < 6 && this.wary > 0 && this.doing !== "flee") {
        if (this.flee(visitor.pos)) { this.doing = "flee"; this.left = 4; this.wary = -3; }
      } else if (this.doing === "walk" || this.doing === "flee") { if (!this.path) this.do("idle", between(1, 5)); } else if (this.doing !== "pounce" && this.love <= 0 && this.makeRoom(delta)) this.doing = "walk";
      else if (this.doing !== "pounce" && this.left < 0) this.next(night, far);
      if (asleep && far < 2.5 && !player.sneaking && this.love < 0) this.do("idle", 4); // woke it up
      if (this[family]) this[family](delta, far);

      const { doing } = this;
      this.pose({
        sit: doing === "sit" ? 1 : 0, sleep: asleep ? 1 : 0, happy: this.love > 0 ? 1 : 0, stalk: doing === "stalk" ? 1 : 0, dance: doing === "dance" ? 1 : 0,
        alert: doing === "alert" ? 1 : 0, beg: family === "wolf" && (game.hasFish?.() || this.love > 0) && far < 6 ? 1 : 0, wave: family === "snow_golem" && this.greet > 0 ? 1 : 0, fly: family === "parrot" && this.path ? 1 : 0
      });
      if (far < 6 && /idle|sit|alert/.test(doing) && this.left < 90) this.faceTo(visitor.pos);
      if (doing === "alert") this.body.alertAt = Math.min(1, (this.body.alertAt ?? 0) + delta * 0.8); else this.body.alertAt = 0;
      if (asleep && family !== "rabbit" && Math.random() < delta * 0.35 && far < 12) particles.burst("poof", [pos.x, pos.y + 0.6, pos.z], { count: 1, spread: 0.1, speed: 0.01, size: 0.4 });
    }
    // Stays a while, if this is a place for it (not stairs, a doorway or the middle of a street), or goes somewhere: mostly
    // within its circle, now and then by day a longer walk, and back at once.
    next(night, far) {
      const { family, kind } = this, dice = Math.random(), rests = REST[kind] ?? REST[family], sleeps = rests.some(([what]) => what === "sleep");
      this.cornered();
      if (this.away) { if (this.homeward()) this.doing = "walk"; else this.do("idle", between(2, 5)); return; }
      // The others sleep at night; foxes, as in the game, nap by day among the rest and are awake at night, when they hunt.
      const fox = family === "fox", sleepy = sleeps && night && !fox;
      if (fox && dice < (night ? 0.3 : 0.1) && far < 30) { this.do("stalk", 1.6); this.target = null; return; }
      // By day two rests in one place are mostly followed by a walk: a creature that sits for minutes looks stuck.
      const here = mobs.restful(Math.round(this.pos.x), this.base, Math.round(this.pos.z), this.tall), again = sleepy || this.rests < 2 ? 1 : 0.35;
      if (here > 0 && dice < (sleepy ? 0.8 : here >= 1 ? 0.55 : 0.25) * again) {
        const what = sleepy && Math.random() < 0.85 ? "sleep" : weighted(fox && night ? rests.filter(([w]) => w !== "sleep") : rests), [from, to] = TIME[what];
        this.do(what, between(from, to) * (sleepy ? 1.5 : 1));
        this.rests += 1;
        return;
      }
      if (this.stroll({ outing: night || /snow_golem|creeper|parrot/.test(family) ? 0 : 0.12 })) { this.doing = "walk"; this.rests = 0; } else this.do("idle", between(2, 5)); // snowmen and the like keep to their place
    }

    // ----- What only this kind does -----
    // Through the water or the air of a cave, from one free place to the next.
    drift(delta, far) {
      const { pos, home, family } = this, swims = family === "axolotl", w = swims ? 0.35 : 0.3, tall = swims ? 0.4 : 0.7;
      const open = (x, y, z) => { const name = world.nameAt(Math.round(x), Math.round(y), Math.round(z)); return swims ? /^(water|seagrass|kelp)/.test(name ?? "") : !name || name === "air"; };
      const fits = (x, y, z) => [[-w, -w], [w, -w], [-w, w], [w, w]].every(([i, j]) => open(x + i, y, z + j) && open(x + i, y + tall, z + j));
      // Every quarter of a block and the end itself: between coarser steps a corner of the rock goes unnoticed.
      const clear = (to) => {
        const n = Math.ceil(to.distanceTo(pos) * 4) || 1;
        for (let k = n; k >= 1; k -= 1) if (!fits(pos.x + (to.x - pos.x) * k / n, pos.y + (to.y - pos.y) * k / n, pos.z + (to.z - pos.z) * k / n)) return false;
        return true;
      };
      if (this.hanging) {
        this.speeding = 0;
        if ((far < 3 || this.left < 0) && !visitor.away) { this.hanging = false; this.aim = null; this.left = -1; this.say("bat_takeoff"); }
      }
      if (!this.hanging && (!this.aim || this.left < 0)) {
        this.aim = null; this.perch = false; this.left = between(4, 8);
        for (let i = 0; i < 8 && !this.aim; i += 1) {
          const a = Math.random() * 6.3, r = Math.random() * this.roam, to = v.set(home.x + Math.cos(a) * r, home.y + between(-1, 1) * (swims ? 1.5 : this.roam * 0.4), home.z + Math.sin(a) * r).clone();
          if (clear(to)) this.aim = to;
        }
        // Nowhere to go from here: back to where it lives, as long as nobody sees the jump.
        if (this.aim) this.stuck = 0;
        else if ((this.stuck = (this.stuck ?? 0) + 1) > 3 && !this.body.seen) { pos.x = home.x; pos.z = home.z; this.base = home.y; this.stuck = 0; }
        if (swims && Math.random() < 0.35) { this.aim = null; this.left = between(1, 4); } // hovers for a while
      }
      if (this.aim && !this.hanging) {
        v.copy(this.aim).sub(pos);
        const away = v.length(), fast = (swims ? 1 : 3) * Math.min(1, Math.max(0.15, away * 2));
        if (away < 0.12) {
          this.aim = null;
          if (this.perch) { this.perch = false; pos.x = Math.round(pos.x); pos.z = Math.round(pos.z); this.hanging = true; this.left = between(15, 50); }
          else if (!swims && Math.random() < 0.5 && far > 5) { // a ceiling above: up there, and upside down
            const x = Math.round(pos.x), z = Math.round(pos.z);
            for (let y = Math.round(pos.y); y < pos.y + 6 && open(x, y, z); y += 1) {
              if (!world.solidAt(x, y + 1, z) || world.boxesAt(x, y + 1, z)) continue;
              const to = v.set(x, y - 0.22, z).clone();
              if (clear(to)) { this.aim = to; this.perch = true; this.left = 8; }
              break;
            }
          }
        } else {
          v.setLength(Math.min(away, fast * delta));
          pos.x += v.x; pos.z += v.z; this.base += v.y;
          if (Math.hypot(v.x, v.z) > 1e-4) this.wantYaw = Math.atan2(-v.x, -v.z);
        }
      }
      this.lift = this.hanging || this.perch ? 0 : Math.sin(this.body.age * (swims ? 0.08 : 0.5)) * 0.06;
      this.gaze = far < 6 && !this.aim ? visitor.eyes : null;
      if (swims && far < 5 && !this.aim) this.faceTo(visitor.pos);
      if (swims && this.body.seen && Math.random() < delta * 0.6) particles.burst("bubble", [pos.x, pos.y + 0.3, pos.z], { count: 1, spread: 0.2 });
      this.pose({ swim: this.aim ? 1 : 0, hang: this.hanging ? 1 : 0 });
    }
    // A fox that has heard something under the snow: crouches, jumps high and dives in nose first.
    fox(delta) {
      if (this.doing === "stalk" && this.left < 0.1) {
        const a = this.body.yaw, to = mobs.floorNear(this.pos.x - Math.sin(a) * 2, this.base, this.pos.z - Math.cos(a) * 2, 1, 1);
        const out = !to || Math.hypot(to[0] - this.home.x, to[2] - this.home.z) > this.roam + 1 || (to[1] < this.base - 1.1 && !this.homeFrom({ x: to[0], y: to[1], z: to[2] }));
        if (out) { this.do("idle", 1); return; } // not out of its circle, nor down into a hollow
        this.doing = "pounce"; this.jump = { t: 0, from: this.pos.clone().setY(this.base), to: v.set(...to).clone() }; this.left = 9;
      }
      if (this.doing !== "pounce") return;
      const { jump } = this;
      jump.t += delta / 0.62;
      const k = Math.min(1, jump.t);
      this.pos.x = jump.from.x + (jump.to.x - jump.from.x) * k; this.pos.z = jump.from.z + (jump.to.z - jump.from.z) * k;
      this.base = jump.from.y + (jump.to.y - jump.from.y) * k; this.lift = Math.sin(k * Math.PI) * 1.1;
      if (k === 1) { this.lift = 0; particles.burst("snow", [this.pos.x, this.pos.y + 0.2, this.pos.z], { count: 16, spread: [0.4, 0.1, 0.4], speed: 0.1, rise: 0.12 }); this.say("fox_sniff"); this.do("sit", between(3, 6)); }
    }
    parrot(delta, far) {
      // A parrot flies over the ground instead of walking on it.
      this.lift += ((this.path ? 0.7 : 0) - this.lift) * Math.min(1, delta * 4);
      if (this.doing === "idle" && this.left < 0.1 && far < 5 && Math.random() < 0.02) this.do("dance", 3);
    }
    snow_golem(delta, far) {
      this.greet = (this.greet ?? 0) - delta;
      if (far < 7 && !this.met) { this.met = true; this.greet = 2.5; } else if (far > 15) this.met = false;
      if (this.body.distance > 24 || !this.body.seen) return;
      this.flakes -= delta;
      if (this.flakes < 0) { this.flakes = this.path ? 0.12 : 0.5; particles.burst("snow", [this.pos.x, this.pos.y + 0.15 + Math.random(), this.pos.z], { count: 1, spread: [0.4, 0.1, 0.4], speed: 0.01, fade: undefined }); }
    }
    hiss() { if (this.fuse > 0) return; this.fuse = 1.5; this.stop(); this.do("idle", 4); this.say("creeper"); }
    // Wants to be friends, gets nervous, and goes off in confetti. Runs from cats, as it should.
    creeper(delta, far) {
      const cat = (game.cats ?? []).find((c) => c.distanceTo(this.pos) < 6);
      if (cat && !this.path) { if (this.flee(cat.pos, { run: 1.8 })) this.doing = "walk"; this.fuse = 0; }
      this.rest = (this.rest ?? 0) - delta;
      if (far < 3 && !(this.fuse > 0) && this.rest < 0 && !cat && !visitor.away) { this.hiss(); this.rest = 25; }
      if (this.fuse > 0) {
        this.fuse -= delta;
        const k = 1 - this.fuse / 1.5, flash = Math.floor(k * 12) % 2;
        this.body.size = 1 + k * 0.22; this.body.glow = flash * k * 0.8;
        if (this.fuse <= 0) {
          this.say("firework_blast", { volume: 0.5 });
          particles.burst("poof", [this.pos.x, this.pos.y + 1, this.pos.z], { count: 18, spread: 0.5 });
          particles.firework([this.pos.x, this.pos.y + 1.4, this.pos.z], { shape: "creeper", colors: [0x3cb043, 0x7bd35a], fades: [0xffffff], scale: 0.45 });
          game.say(pick(this.called), pick(this.about.says)?.[1]);
        }
      } else { this.body.size += (1 - this.body.size) * Math.min(1, delta * 8); this.body.glow *= 0.9; }
    }
  }

  const zoo = places.map((where) => new Animal(where)).filter((a) => { if (a.lost) a.remove(); return !a.lost; });
  game.animals = zoo;
  game.rabbits = zoo.filter((a) => a.family === "rabbit");
  // One more: { kind, feet, yaw, roam }. null if there is nothing to stand on.
  game.addAnimal = (where) => { const a = new Animal(where); if (a.lost) { a.remove(); return null; } zoo.push(a); return a; };
  game.creature = (name) => zoo.find((a) => a.name === name || a.kind === name) ?? oneOf(zoo);
  // Something loud: everybody who can, runs. game.emit("bang", { x, y, z }).
  game.on("bang", (where) => { for (const a of zoo) if (/fox|rabbit|wolf/.test(a.family) && !a.still && a.distanceTo(where) < 10 && a.flee(where)) a.doing = "flee"; });
}
