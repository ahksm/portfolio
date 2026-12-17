// The cats: a café full of them, and some more all over the island.
//
// They sit, loaf, groom, stretch and sleep curled up, preferably on chests, beds and warm
// furnaces. They stare, run from whoever comes running (sneaking helps) and like to be stroked.
// A fish from the bowl makes a friend for life: that cat gets a collar, follows the visitor
// everywhere, sits down when told to and brings presents. Friends are kept in localStorage.
import * as THREE from "three";
import { pick } from "../lang.js";
import { between, oneOf } from "../mobs.js";
import { light } from "../sky.js";
import { ANIMALS, CATS, HOUSES, OWNER, SPAWN, TREE } from "../places.js";

const KEY = "voxelCats";
const COLLAR = "#b02e26";

// coat: the skin; where: "cafe" or a place on the island; says: what one hears while stroking it.
const CAST = [
  { id: "404", coat: "tabby", where: "cafe", name: { en: "404", ru: "404" }, says: { en: "Cat not found. Purring found.", ru: "Кот не найден. Мурчание найдено." } },
  { id: "null", coat: "white", where: "tree", name: { en: "Null", ru: "Null" }, says: { en: "Invisible in the snow. Checked by nobody.", ru: "На снегу не видно. Проверить, как всегда, забыли." } },
  { id: "commit", coat: "red", where: "owner", hat: true, name: { en: "Commit", ru: "Коммит" }, says: { en: "Message: \"meow\". Pushed straight to main.", ru: "Сообщение: «мяу». Запушен сразу в main." } },
  { id: "prod", coat: "persian", where: "cafe", name: { en: "Prod", ru: "Прод" }, says: { en: "Do not touch Prod on a Friday. Fine, once.", ru: "В пятницу Прод не трогаем. Ладно, один раз можно." } },
  { id: "cache", coat: "calico", where: "cafe", name: { en: "Cache", ru: "Кэш" }, says: { en: "Remembers everyone who ever had a fish.", ru: "Помнит каждого, у кого когда-то была рыба." } },
  { id: "legacy", coat: "british_shorthair", where: "cafe", name: { en: "Legacy", ru: "Легаси" }, says: { en: "Nobody knows how it works. Nobody moves it.", ru: "Никто не знает, как он работает. Поэтому не двигаем." } },
  { id: "conflict", coat: "siamese", where: "cafe", name: { en: "Merge Conflict", ru: "Мерж-конфликт" }, says: { en: "Wants to be let out and let in. Both changes accepted.", ru: "Хочет и выйти, и остаться. Приняты обе версии." } },
  { id: "dark", coat: "all_black", where: "houses", name: { en: "Dark Mode", ru: "Тёмная тема" }, says: { en: "Easy on the eyes. Hard to find at night.", ru: "Глазам приятно. Ночью попробуйте найти." } },
  { id: "feature", coat: "ragdoll", where: "cafe", name: { en: "Not a Bug", ru: "Не баг" }, says: { en: "Lying on the keyboard is a feature.", ru: "Лежать на клавиатуре — это фича." } },
  { id: "jellie", coat: "jellie", where: "spawn", name: { en: "Jellie.js", ru: "Jellie.js" }, says: { en: "Zero dependencies. One bowl.", ru: "Ноль зависимостей. Одна миска." } },
  { id: "friday", coat: "black", where: "cafe", name: { en: "Friday Deploy", ru: "Деплой в пятницу" }, says: { en: "Wears a tuxedo. Breaks vases.", ru: "Ходит в смокинге. Роняет вазы." } },
  { id: "todo", coat: "calico", kitten: true, where: "cafe", name: { en: "TODO", ru: "TODO" }, says: { en: "Will grow up later. Comment from 2019.", ru: "Вырастет потом. Комментарий от 2019 года." } },
  { id: "hotfix", coat: "red", kitten: true, where: "cafe", name: { en: "Hotfix", ru: "Хотфикс" }, says: { en: "Small, fast and nobody reviewed it.", ru: "Маленький, быстрый, ревью не проходил." } },
  { id: "undefined", coat: "black", kitten: true, where: "cafe", name: { en: "undefined", ru: "undefined" }, says: { en: "Is not a function. Is a kitten.", ru: "Не функция. Котёнок." } },
  { id: "patch", coat: "tabby", kitten: true, where: "cafe", name: { en: "v0.0.1", ru: "v0.0.1" }, says: { en: "First release. Meow is still in beta.", ru: "Первый релиз. «Мяу» пока в бете." } }
];
const TEXT = {
  bowl: { en: "A bowl of raw cod", ru: "Миска сырой трески" },
  took: { en: "You have a raw cod. Every cat on the island knows.", ru: "У вас сырая треска. Об этом уже знают все кошки острова." },
  still: { en: "One fish is enough. Offer it to a cat.", ru: "Одной рыбы хватит. Угостите кошку." },
  friend: { en: (n) => `${n} is your cat now. Or you are ${n}'s human.`, ru: (n) => `${n}: теперь это ваша кошка. Ну или вы её человек.` },
  sit: { en: (n) => `${n} sits and waits.`, ru: (n) => `${n}: сидим, ждём.` },
  up: { en: (n) => `${n} comes along.`, ru: (n) => `${n}: идём вместе.` },
  fed: { en: (n) => `${n} has eaten. ${n} says it was never fed.`, ru: (n) => `${n}: съедено. По версии кошки, её не кормили.` },
  back: { en: (n) => `${n} has been waiting for you.`, ru: (n) => `${n}: вас тут ждали.` }
};
// What a cat brings in the game, and what it thinks about that.
const GIFTS = [
  { item: "item/string", text: { en: "A string. It was a cable a minute ago.", ru: "Нитка. Минуту назад была кабелем." } },
  { item: "item/feather", text: { en: "A feather. The parrot knows nothing.", ru: "Перо. Попугай ничего не знает." } },
  { item: "item/rabbit_foot", text: { en: "A rabbit's foot. Luck for the next deploy.", ru: "Кроличья лапка. На удачу, к следующему деплою." } },
  { item: "item/phantom_membrane", text: { en: "A phantom membrane. Somebody has not slept since the release.", ru: "Мембрана фантома. Кто-то не спал с самого релиза." } },
  { item: "item/chicken", text: { en: "Raw chicken. Rate limit: one per cat.", ru: "Сырая курица. Лимит: одна на кошку." } },
  { item: "item/rotten_flesh", text: { en: "Rotten flesh. It is the thought that counts.", ru: "Гнилая плоть. Главное — внимание." } }
];
// Where they like to lie, best first. The warm ones are the game's own favourites.
const COSY = /^(furnace|blast_furnace|smoker|chest|trapped_chest|\w+_bed|\w+_carpet|\w+_wool|hay_block|barrel|cartography_table|lectern|bookshelf|\w+_slab|\w+_stairs)$/;

export function cats(game) {
  const { mobs, entities, particles, player, world, gui, interact } = game;
  if (!mobs) return;
  const { visitor } = mobs;
  const at = new THREE.Vector3(), right = new THREE.Vector3(), back = new THREE.Vector3();
  const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) ?? []; } catch { return []; } })();
  const friends = new Set(saved.filter((id) => CAST.some((c) => c.id === id)));
  const stroked = new Set();
  let fish = null; // the cod in the visitor's hand

  // ---------- Places for cats ----------

  // Blocks around the café a cat would choose, found in the world itself; places.CATS.spots come first.
  const [cx, cy, cz] = CATS.feet;
  const spots = CATS.spots.map(({ feet, yaw }) => ({ feet, yaw, cat: null }));
  for (let x = cx - 8; x <= cx + 8; x += 1) for (let z = cz - 8; z <= cz + 8; z += 1) for (let y = Math.round(cy) - 1; y <= cy + 4; y += 1) {
    if (!COSY.test(world.nameAt(x, y, z) ?? "")) continue;
    const feet = mobs.standAt(x, y + 1, z) ?? mobs.standAt(x, y, z);
    if (feet !== null && !spots.some((s) => Math.hypot(s.feet[0] - x, s.feet[1] - feet, s.feet[2] - z) < 1.1)) spots.push({ feet: [x, feet, z], yaw: between(0, 360), cat: null });
  }
  const floor = () => { for (let i = 0; i < 12; i += 1) { const p = mobs.floorNear(cx + between(-4, 4), cy, cz + between(-4, 4), 1); if (p) return p; } return mobs.nearest(CATS.feet, 6) ?? CATS.feet; };

  const roamers = ANIMALS.filter(({ kind }) => kind === "cat");
  const outside = {
    tree: () => [TREE.at[0] + 3, TREE.at[1] - 0.5, TREE.at[2] + 4], owner: () => [OWNER.feet[0] + 2, OWNER.feet[1], OWNER.feet[2] + 1],
    houses: () => HOUSES[0].door.feet, spawn: () => [SPAWN.feet[0] + 2, SPAWN.feet[1], SPAWN.feet[2] - 4]
  };

  // ---------- Skins ----------

  // A cat with a collar is the same picture with the game's grey collar, dyed, on top.
  function withCollar(skin) {
    const name = `${skin}+collar`;
    if (!entities.places[name]) {
      const [, , w, h] = entities.places[skin];
      const band = document.createElement("canvas");
      band.width = w; band.height = h;
      entities.paint(name, w, h, (context, copy) => {
        copy(skin);
        const dye = band.getContext("2d"), collar = entities.places["cat/collar"];
        dye.drawImage(entities.texture.image, ...collar, 0, 0, w, h);
        dye.globalCompositeOperation = "multiply"; dye.fillStyle = COLLAR; dye.fillRect(0, 0, w, h);
        dye.globalCompositeOperation = "destination-in"; dye.drawImage(entities.texture.image, ...collar, 0, 0, w, h);
        context.drawImage(band, 0, 0);
      });
    }
    return name;
  }
  entities.paint("santa hat", 32, 16, (context) => { // the cone and the rim
    context.fillStyle = "#b8221f"; context.fillRect(0, 0, 32, 16);
    context.fillStyle = "#c92b27"; for (let i = 0; i < 40; i += 1) context.fillRect((i * 7) % 32, (i * 5) % 8, 1, 1);
    context.fillStyle = "#f3f5f8"; context.fillRect(0, 8, 32, 8);
    context.fillStyle = "#dfe5ec"; for (let i = 0; i < 24; i += 1) context.fillRect((i * 11) % 32, 8 + (i * 3) % 8, 1, 1);
  });

  // Kittens have no collar of their own in the game, so theirs is a ribbon around the neck.
  entities.paint("ribbon", 16, 8, (context) => { context.fillStyle = COLLAR; context.fillRect(0, 0, 16, 8); context.fillStyle = "#e8c33a"; context.fillRect(7, 4, 2, 2); });

  // ---------- A cat ----------

  class Cat extends mobs.Mob {
    constructor(who) {
      const inside = who.where === "cafe", walker = inside ? null : roamers.shift();
      const feet = inside ? floor() : walker?.feet ?? outside[who.where]();
      super(who.kitten ? "kitten" : "cat", { skin: `cat/${who.coat}${who.kitten ? "_baby" : ""}`, feet, yaw: between(0, 360), roam: inside ? 4.5 : walker?.roam ?? 5, range: inside ? 30 : 48 });
      this.who = who;
      this.coat = this.body.skin;
      this.body.seed = who.id.length * 1.7 + who.id.charCodeAt(0); // everyone flicks their tail in their own time
      this.friend = friends.has(who.id);
      this.ordered = false; // told to sit
      this.doing = "sit"; this.left = between(1, 6); this.spot = null; this.purr = 0; this.voice = between(4, 40); this.gift = between(50, 90); this.wary = 0; this.still = 0;
      if (who.hat && game.festive) {
        this.body.hold("head", { box: { skin: "santa hat", size: [4.6, 1.1, 4], uv: [0, 8], faces: [5, 1, 4] }, at: [0, -2.5, -0.4] });
        this.body.hold("head", { box: { skin: "santa hat", size: [3.4, 1.8, 2.8], uv: [0, 0], faces: [3, 2, 3] }, at: [0, -3.9, -0.3] });
        this.body.hold("head", { box: { skin: "santa hat", size: [2, 1.6, 1.6], uv: [0, 0], faces: [2, 2, 2] }, at: [0.6, -5.4, 0], turn: [0, 0, 0.35] });
        this.body.hold("head", { box: { skin: "santa hat", size: [1.4, 1.4, 1.4], uv: [0, 8], faces: [1, 1, 1] }, at: [1.6, -6.2, 0] });
      }
      this.touchable({ label: () => pick(who.name), tag: who.name, range: 4.5, use: () => this.click() });
      this.body.think = (delta) => { this.live(delta); this.step(delta); };
    }
    get name() { return pick(this.who.name); }
    hearts(count = 5) { particles.burst("heart", [this.pos.x, this.pos.y + 0.45, this.pos.z], { count, spread: [0.35, 0.25, 0.35] }); }
    leaveSpot() { if (this.spot) { this.spot.cat = null; this.spot = null; } }
    do(what, time) { this.doing = what; this.left = time; if (what !== "walk") this.stop(); }

    click() {
      if (fish) { this.eat(); return; }
      if (this.friend) {
        this.ordered = !this.ordered;
        this.do("sit", this.ordered ? 1e9 : 0.5);
        gui.actionBar(pick(TEXT[this.ordered ? "sit" : "up"])(this.name));
        this.say("cat_purreow");
        this.hearts(2);
        return;
      }
      // Stroking. A cat that was asleep only lifts its head.
      this.hearts();
      this.say("cat_purr", { volume: 1.4 });
      this.purr = 7;
      this.wary = -12; // trusts the hand for a while
      if (this.path) this.do("sit", between(4, 8)); else this.left = Math.max(this.left, 5);
      game.say(this.name, pick(this.who.says));
      stroked.add(this.who.id);
      gui.award("pet");
      if (stroked.size >= 5) gui.award("cats");
    }
    eat() {
      dropFish();
      this.leaveSpot();
      this.do("eat", 2.4);
      this.faceTo(player.pos);
      this.say("cat_eat");
      particles.burst("item:cod", [this.pos.x, this.pos.y + 0.25, this.pos.z], { count: 8, spread: 0.12, size: 0.7 });
      window.setTimeout(() => {
        const before = this.friend;
        this.hearts(8);
        this.say("cat_purr", { volume: 1.4 });
        this.friend = true;
        this.ordered = false;
        this.gift = between(50, 80);
        friends.add(this.who.id);
        stroked.add(this.who.id);
        save();
        game.say(this.name, pick(this.who.says));
        gui.actionBar(pick(TEXT[before ? "fed" : "friend"])(this.name));
        gui.award("pet");
        if (stroked.size >= 5) gui.award("cats");
      }, 2200);
    }

    // ----- What it wants -----
    live(delta) {
      const far = this.distanceTo(visitor.pos), night = light.uNight.value > 0.5;
      this.left -= delta; this.purr -= delta; this.voice -= delta; this.wary += delta;
      if (this.voice < 0) { this.voice = between(20, 60); if (far < 12 && !/curl/.test(this.doing)) this.say(this.purr > 0 || this.friend ? "cat_purreow" : oneOf(["cat_ambient", "cat_stray_ambient"]), { volume: 0.7 }); }
      const asleep = this.doing === "curl" && this.purr < 0;
      const collar = this.friend && !this.who.kitten, coat = collar ? withCollar(this.coat) : this.coat;
      if (this.friend && this.who.kitten) this.ribbon ??= this.body.hold("head", { box: { skin: "ribbon", size: [4.4, 1, 3], uv: [0, 0], faces: [4, 1, 3] }, at: [0, 1.1, 0.3] });
      const sleeping = `${this.coat}_asleep`;
      this.body.skin = asleep && entities.places[sleeping] ? (collar ? withCollar(sleeping) : sleeping) : coat;

      // Somebody comes running: away. Not from friends, not from fish.
      if (!this.friend && !fish && !visitor.calm && far < 4.5 && this.wary > 0 && this.doing !== "flee" && !visitor.away) {
        this.leaveSpot();
        if (this.flee(visitor.pos, { free: this.who.where !== "cafe" })) { this.doing = "flee"; this.left = 3; this.wary = -6; if (Math.random() < 0.35) this.say("cat_hiss"); }
      }
      if (this.friend && !this.ordered) this.follow(far, delta);
      else if (fish && far < 10 && this.doing !== "flee" && !this.ordered) this.beg(far);
      else if (this.doing === "walk" || this.doing === "flee") { if (!this.path) this.arrive(); } else if (this.left < 0) this.next(night);

      // Eyes: at the visitor, as cats do, for longer than is comfortable.
      const stare = far < 7 && !asleep && !/curl|groom|stretch|eat/.test(this.doing);
      this.gaze = stare && (this.doing !== "walk" || far < 4) ? visitor.eyes : null;
      if (stare && this.doing === "sit" && far < 4.5 && !this.spot) this.faceTo(visitor.pos);
      this.idle(delta);

      const run = this.path && this.run > 1.5 ? 1 : 0, p = {};
      if (!this.path) {
        if (this.doing === "groom") { p.sit = 1; p.groom = 1; } else if (/sit|loaf|curl|lie|stretch|eat/.test(this.doing)) p[this.doing] = 1;
      }
      if (this.doing === "stalk") p.stalk = 1;
      if (run) p.run = 1;
      if (this.purr > 0) p.purr = 1;
      if (this.friend && this.path && !run) p.happy = 1; // the tail straight up
      this.pose(p);
    }
    next(night) {
      const dice = Math.random();
      if (this.doing === "curl" || this.doing === "loaf") { this.do("stretch", 1.8); return; } // always, after a nap
      if (this.doing === "stretch" || dice < 0.22) { this.wander(); return; }
      if (this.spot || this.who.where !== "cafe") this.do(dice < 0.4 ? "groom" : dice < (night ? 0.95 : 0.6) ? "curl" : dice < 0.75 ? "loaf" : dice < 0.87 ? "lie" : "sit", between(8, 24));
      else if (dice < 0.5) this.do("groom", between(4, 9));
      else if (dice < 0.62) this.hunt();
      else this.wander();
    }
    // To a free cosy place, to another cat, or just somewhere.
    wander() {
      this.leaveSpot();
      const free = this.who.where === "cafe" ? spots.filter((s) => !s.cat && Math.abs(s.feet[1] - this.base) < 3.2) : [];
      if (free.length && Math.random() < 0.75) {
        const spot = oneOf(free), [x, y, z] = spot.feet;
        if (this.go({ x, y, z }, { near: 0.4, free: true })) { this.spot = spot; spot.cat = this; this.doing = "walk"; return; }
      }
      if (this.stroll()) this.doing = "walk"; else this.do("sit", between(3, 8));
    }
    // After a kitten or a rabbit: low, low, and then very fast.
    hunt() {
      const prey = [...herd, ...(game.rabbits ?? [])].filter((c) => c !== this && c.distanceTo(this.pos) < 6 && c.distanceTo(this.pos) > 1.5);
      if (!prey.length) { this.do("sit", 3); return; }
      this.prey = oneOf(prey);
      this.faceTo(this.prey.pos);
      this.do("stalk", 2);
      window.setTimeout(() => { if (this.doing === "stalk" && this.go(this.prey.pos, { run: 2.4, near: 1.1 })) { this.doing = "walk"; if (this.prey.kind === "rabbit") this.prey.flee(this.pos); } }, 1500);
    }
    arrive() {
      if (this.spot) { const [x, y, z] = this.spot.feet; if (Math.hypot(this.pos.x - x, this.base - y, this.pos.z - z) < 0.6) { this.wantYaw = mobs.facing(this.spot.yaw ?? 0); this.do(oneOf(["sit", "loaf", "curl", "curl", "lie"]), between(12, 40)); return; } this.leaveSpot(); }
      this.do(oneOf(["sit", "sit", "groom", "loaf"]), between(4, 12));
    }
    // Everybody loves you when you have fish.
    beg(far) {
      if (far > 2.6 && !this.path && this.left < 0) { this.leaveSpot(); this.left = between(0.8, 2); if (this.go(visitor.pos, { run: 1.5, near: 1.9, free: true })) this.doing = "walk"; } else if (!this.path && far <= 3.4) {
        if (this.doing !== "sit") { this.do("sit", between(1, 3)); if (Math.random() < 0.6) this.say("cat_beg_for_food", { volume: 0.7 }); }
        this.faceTo(visitor.pos);
      } else if (this.path && far < 2) this.stop();
    }
    // A friend keeps close and, as in the game, turns up beside you when left behind.
    follow(far, delta) {
      if (this.doing === "eat" && this.left > 0) return;
      this.leaveSpot();
      const up = player.flying || player.gliding || player.vehicle || visitor.away;
      if (far > 12 && !up) {
        for (let i = 0; i < 10; i += 1) {
          const p = mobs.floorNear(player.pos.x + between(-3, 3), player.pos.y, player.pos.z + between(-3, 3), 1);
          if (p && Math.hypot(p[0] - player.pos.x, p[2] - player.pos.z) > 1.2) { this.place(...p); this.home.set(...p); this.do("sit", 1); return; }
        }
      }
      this.search = (this.search ?? 0) - delta;
      if (far > 4 && far < 16 && this.search < 0 && !up) {
        this.search = 0.8;
        if (this.go(player.pos, { run: far > 8 ? 2.6 : 1.7, near: 1.8, free: true, limit: 260 })) { this.doing = "walk"; this.left = 2; }
      } else if (far < 2 && this.path) { this.stop(); this.do("sit", between(5, 12)); } else if (!this.path && this.doing === "walk") this.do("sit", between(5, 12));
      else if (!this.path && this.left < 0) this.do(this.doing === "curl" || this.doing === "loaf" ? "stretch" : oneOf(["sit", "groom", "loaf", "curl", "lie"]), this.doing === "curl" ? 1.8 : between(6, 16));
      this.home.copy(this.pos);
      // Now and then there is something in front of you.
      if (far < 8 && !up && game.playing()) this.gift -= delta;
      if (this.gift < 0 && !this.path) { this.gift = between(150, 260); bring(this); }
    }
  }

  // ---------- Presents ----------

  const presents = new Set();
  function bring(cat) {
    const { item, text } = oneOf(GIFTS);
    at.copy(player.pos).sub(cat.pos).setY(0).setLength(0.55);
    const prop = entities.add("prop", { feet: [cat.pos.x + at.x, cat.pos.y + 0.12, cat.pos.z + at.z], shadow: 0.15 });
    prop.hold("", { item, at: [0, 19, 0], size: 0.45 });
    prop.think = (delta) => { // lies and turns like every dropped item
      prop.yaw += delta * 2.2;
      prop.held[0].at[1] = 19 + Math.sin(prop.age * 0.1) * 1.6;
      if (prop.age > prop.until || player.pos.distanceTo(prop.pos) < 1.1) { if (prop.age <= prop.until) { game.audio.play?.("pickup"); gui.actionBar(pick(text)); } prop.remove(); presents.delete(prop); }
    };
    prop.until = prop.age + 20 * 90;
    presents.add(prop);
    cat.say("cat_purreow");
    cat.hearts(2);
    game.say(cat.name, pick(text));
  }

  // ---------- The fish ----------

  const bowl = new THREE.Vector3(...CATS.bowl);
  const solid = world.nameAt(...CATS.bowl);
  const dish = entities.add("prop", { feet: [bowl.x, (solid ? mobs.standAt(bowl.x, bowl.y + 1, bowl.z) : mobs.standAt(bowl.x, bowl.y, bowl.z)) ?? bowl.y - 0.5, bowl.z], shadow: 0.35 });
  entities.paint("bowl", 32, 16, (context) => {
    context.fillStyle = "#8a4b32"; context.fillRect(0, 0, 32, 16);
    context.fillStyle = "#a35c40"; for (let i = 0; i < 60; i += 1) context.fillRect((i * 13) % 32, (i * 7) % 16, 1, 1);
    context.fillStyle = "#5d3021"; context.fillRect(8, 0, 8, 8);
  });
  for (const [x, z, w, d] of [[0, -4, 9, 1], [0, 4, 9, 1], [-4, 0, 1, 7], [4, 0, 1, 7]]) dish.hold("", { box: { skin: "bowl", size: [w, 3, d], uv: [0, 0], faces: [w, 3, d] }, at: [x, 22.5, z] });
  dish.hold("", { box: { skin: "bowl", size: [8, 1, 8], uv: [0, 0], faces: [8, 1, 8] }, at: [0, 23.4, 0] });
  for (const [x, y, z, turn] of [[-1, 21.7, 0, 0.4], [1.2, 21, 0.6, 2.1], [0, 20.4, -0.8, 3.6]]) dish.hold("", { item: "item/cod", at: [x, y, z], turn: [Math.PI / 2, 0, turn], size: 0.42 });
  interact.addTarget({
    object: dish.object, size: [0.75, 0.6, 0.75], offset: [0, 0.3, 0], reach: 5, label: () => pick(TEXT.bowl),
    use() {
      if (fish) { gui.actionBar(pick(TEXT.still)); return; }
      fish = entities.add("prop", { shadow: 0 });
      fish.hold("", { item: "item/cod", at: [0, 16, 0], turn: [0.1, 0.5, 0.55], size: 0.8 });
      game.audio.play?.("pickup");
      gui.actionBar(pick(TEXT.took));
    }
  });
  function dropFish() { fish?.remove(); fish = null; }
  // The cod is held in the corner of the picture, like every item of the game.
  game.onFrame(() => {
    if (!fish) return;
    const { camera } = game, wide = Math.min(1, camera.aspect);
    fish.visible = !visitor.away && !game.reader.open;
    camera.getWorldDirection(back); right.crossVectors(back, camera.up).normalize(); at.crossVectors(right, back);
    fish.pos.copy(camera.position).addScaledVector(back, 0.95).addScaledVector(right, 0.62 * wide).addScaledVector(at, -0.86 + Math.sin(player.pos.x + player.pos.z) * 0.015);
    fish.yaw = player.yaw + 0.5;
  });

  // ---------- Everybody in ----------

  const herd = CAST.map((who) => new Cat(who)).filter((cat) => { if (cat.lost) cat.remove(); return !cat.lost; });
  for (const cat of herd) { // most of them are already comfortable when the visitor comes
    const spot = cat.who.where === "cafe" && !cat.friend && spots.find((s) => !s.cat);
    if (!spot) continue;
    spot.cat = cat; cat.spot = spot;
    cat.place(...spot.feet); cat.body.yaw = cat.wantYaw = mobs.facing(spot.yaw ?? 0);
    cat.do(oneOf(["sit", "loaf", "curl", "lie", "groom"]), between(5, 40));
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify([...friends])); } catch { /* private mode */ } }
  game.on("entered", () => {
    const friend = herd.find((c) => c.friend);
    if (friend) window.setTimeout(() => { gui.actionBar(pick(TEXT.back)(friend.name)); friend.hearts(4); friend.say("cat_purreow"); }, 4000);
  });
  // A snowball that lands near them is the best toy there is: game.emit("snowball", { x, y, z }).
  game.on("snowball", (where) => {
    for (const cat of herd) if (!cat.ordered && !cat.path && cat.distanceTo(where) < 9 && Math.random() < 0.6 && cat.go(where, { run: 2.2, near: 0.8 })) { cat.leaveSpot(); cat.doing = "walk"; }
  });
  game.cats = herd;
  game.hasFish = () => Boolean(fish);
}
