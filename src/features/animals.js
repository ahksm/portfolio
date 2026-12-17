// The other animals of the island: foxes, wolves, rabbits, parrots, a polar bear, snow golems
// and one creeper who means well. They wander in their circle, sleep, and can be stroked.
import * as THREE from "three";
import { pick } from "../lang.js";
import { between, oneOf } from "../mobs.js";
import { ANIMALS, HOUSES, PORTAL } from "../places.js";
import { light } from "../sky.js";

// names: one after another for every animal of the kind; says: after a click.
const ABOUT = {
  fox: { names: ["Firefox", "Foxy Proxy", "git fetch"], says: { en: ["Took your session cookie. And ate it.", "Jumps into the snow head first, like we do into new frameworks.", "Runs on one thread. Very fast thread."], ru: ["Утащила вашу куку. И съела.", "Ныряет в снег с головой, как мы в новый фреймворк.", "Работает в один поток. Зато какой быстрый."] } },
  wolf: { names: ["sudo", "Watchdog", "Daemon"], says: { en: ["Good boy. Permission granted.", "Watches the process. Restarts you if you hang.", "Barks at every deprecated method."], ru: ["Хороший мальчик. Доступ разрешён.", "Следит за процессом. Зависнете — перезапустит.", "Лает на каждый deprecated-метод."] } },
  rabbit: { names: ["RabbitMQ", "Queue", "Retry", "Dead Letter"], says: { en: ["Message received. Message acknowledged.", "There was one rabbit in the queue. Now there are four.", "Will hop again in 2, 4, 8 seconds."], ru: ["Сообщение получено. Сообщение подтверждено.", "В очереди был один кролик. Теперь четыре.", "Повторит прыжок через 2, 4, 8 секунд."] } },
  parrot: { names: ["Ctrl+C", "Ctrl+V", "Stack Overflow"], says: { en: ["\"Works on my machine! Works on my machine!\"", "\"Have you tried turning it off? Krraa!\"", "\"Marked as duplicate! Marked as duplicate!\""], ru: ["«У меня работает! У меня работает!»", "«А выключить и включить пробовали? Кр-ра!»", "«Вопрос закрыт как дубликат! Дубликат!»"] } },
  polar_bear: { names: ["Cold Start"], says: { en: ["Wakes up slowly. After that, very scalable.", "You have just stroked a polar bear. Bold release strategy."], ru: ["Просыпается долго. Зато потом отлично масштабируется.", "Вы только что погладили белого медведя. Смелая стратегия релиза."] } },
  polar_bear_baby: { names: ["Warm Cache"], says: { en: ["Warm and very small."], ru: ["Тёплый и совсем маленький."] } },
  snow_golem: { names: ["Code Freeze", "Winter Intern", "Snowflake"], says: { en: ["Pumpkin off. The face has been there all along.", "Pumpkin back on. Version rolled back."], ru: ["Тыкву сняли. А лицо там было всегда.", "Тыкву вернули. Откатились на прошлую версию."] } },
  creeper: { names: ["rm -rf"], says: { en: ["Tsss... Relax, it is a dry run.", "Aw man."], ru: ["Тссс... Спокойно, это пробный запуск.", "Aw man."] } }
};
const SOUNDS = { fox: "fox_ambient", wolf: "wolf_ambient", parrot: "parrot_ambient", polar_bear: "polar_bear_ambient", polar_bear_baby: "polar_bear_ambient_baby", snow_golem: null, rabbit: "rabbit_ambient", creeper: null };
const SKINS = { rabbit: ["rabbit/white", "rabbit/white_splotched", "rabbit/brown", "rabbit/salt"], parrot: ["parrot/red_blue", "parrot/blue", "parrot/green", "parrot/yellow_blue", "parrot/grey"], wolf: ["wolf/wolf_snowy", "wolf/wolf_ashen"] };
// Who lives where if places.ANIMALS does not know the kind yet: in front of one of the houses, so many blocks aside.
const near = (project, x, z, roam = 4) => { const { feet } = HOUSES.find((h) => h.project === project).door; return { feet: [feet[0] + x, feet[1], feet[2] + z], roam }; };
const MORE = [
  { kind: "wolf", ...near("ironlab", -3, 2, 5) }, { kind: "wolf_baby", ...near("ironlab", -2, 3, 4) },
  { kind: "rabbit", ...near("montix", 4, 4) }, { kind: "rabbit", ...near("montix", 5, 5) }, { kind: "rabbit_baby", ...near("montix", 5, 4) },
  { kind: "parrot", ...near("moodo", -4, 0, 3) }, { kind: "parrot", ...near("moodo", -5, 1, 3) },
  { kind: "polar_bear", ...near("ayalito", -3, -5, 3) }, { kind: "polar_bear_baby", ...near("ayalito", -4, -4, 3) },
  { kind: "creeper", feet: PORTAL.feet, roam: 4 }
];

export function animals(game) {
  const { mobs, entities, particles, player, gui } = game;
  if (!mobs) return;
  const { visitor } = mobs;
  const v = new THREE.Vector3();
  const count = {};
  const places = ANIMALS.filter(({ kind }) => kind !== "cat" && (ABOUT[kind] || /^(fox|wolf|rabbit)_baby$/.test(kind)));
  places.push(...MORE.filter(({ kind }) => !places.some((p) => p.kind === kind)));

  class Animal extends mobs.Mob {
    constructor(where) {
      const { kind } = where, family = kind.replace(/_baby$/, ""), n = count[family] = (count[family] ?? -1) + 1;
      const skin = SKINS[family]?.[n % SKINS[family].length];
      super(kind, { feet: where.feet, yaw: where.yaw ?? between(0, 360), roam: where.roam ?? 4, skin: where.skin ?? (skin && kind === "rabbit_baby" ? `${skin}_baby` : /_baby$/.test(kind) ? undefined : skin), range: 50 });
      this.family = family;
      this.about = ABOUT[kind] ?? ABOUT[family];
      this.doing = "idle"; this.left = between(1, 8); this.voice = between(5, 40); this.said = n; this.wary = 0; this.love = 0;
      const name = this.about.names[n % this.about.names.length];
      this.touchable({ label: () => name, tag: name, range: 8, shy: true, use: () => this.click() });
      this.name = name;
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
      const { pos, family } = this, lines = pick(this.about.says);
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
      game.say(this.name, line);
      gui.award("pet");
      this.love = 7; this.wary = -10;
      if (family !== "creeper") { this.stop(); this.do(family === "parrot" ? "dance" : family === "rabbit" ? "alert" : "sit", 6); }
    }
    do(what, time) { this.doing = what; this.left = time; if (!/walk|pounce/.test(what)) this.stop(); }

    live(delta) {
      const { family, pos } = this, far = this.distanceTo(visitor.pos), night = light.uNight.value > 0.5;
      this.left -= delta; this.voice -= delta; this.wary += delta; this.love -= delta;
      if (this.voice < 0) { this.voice = between(18, 60); if (far < 16 && SOUNDS[this.kind] && this.doing !== "sleep") this.say(SOUNDS[this.kind], { volume: 0.7 }); }
      const asleep = this.doing === "sleep";
      this.gaze = !asleep && far < 8 && this.doing !== "pounce" ? visitor.eyes : null;
      this.idle(delta);

      if (/^(fox|rabbit)$/.test(family) && !visitor.calm && !visitor.away && far < 6 && this.wary > 0 && this.doing !== "flee") {
        if (this.flee(visitor.pos)) { this.doing = "flee"; this.left = 4; this.wary = -3; }
      } else if (this.doing === "walk" || this.doing === "flee") { if (!this.path) this.do("idle", between(1, 5)); } else if (this.doing !== "pounce" && this.left < 0) this.next(night, far);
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
    next(night, far) {
      const { family } = this, dice = Math.random();
      const rest = { fox: "sleep", wolf: "sit", rabbit: "alert", parrot: "idle", polar_bear: "sit", snow_golem: "idle", creeper: "idle" }[family];
      if (family === "fox" && dice < 0.3 && far < 30) { this.do("stalk", 1.6); this.target = null; return; }
      if (dice < (night && /fox|wolf|bear|rabbit/.test(family) ? 0.75 : 0.35)) { this.do(night && family !== "fox" ? "sleep" : rest, between(8, night ? 40 : 18)); return; }
      if (this.stroll()) this.doing = "walk"; else this.do("idle", between(2, 5));
    }

    // ----- What only this kind does -----
    // A fox that has heard something under the snow: crouches, jumps high and dives in nose first.
    fox(delta) {
      if (this.doing === "stalk" && this.left < 0.1) {
        const a = this.body.yaw, to = mobs.floorNear(this.pos.x - Math.sin(a) * 2, this.base, this.pos.z - Math.cos(a) * 2, 1, 1);
        if (!to || Math.hypot(to[0] - this.home.x, to[2] - this.home.z) > this.roam + 1) { this.do("idle", 1); return; }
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
          game.say(this.name, pick(this.about.says)[1]);
        }
      } else { this.body.size += (1 - this.body.size) * Math.min(1, delta * 8); this.body.glow *= 0.9; }
    }
  }

  const zoo = places.map((where) => new Animal(where)).filter((a) => { if (a.lost) a.remove(); return !a.lost; });
  game.animals = zoo;
  game.rabbits = zoo.filter((a) => a.family === "rabbit");
  game.creature = (name) => zoo.find((a) => a.name === name || a.kind === name) ?? oneOf(zoo);
  // Something loud: everybody who can, runs. game.emit("bang", { x, y, z }).
  game.on("bang", (where) => { for (const a of zoo) if (/fox|rabbit|wolf/.test(a.family) && a.distanceTo(where) < 10 && a.flee(where)) a.doing = "flee"; });
}
