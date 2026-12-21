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
import { ANIMALS, CATS } from "../places.js";

const KEY = "voxelCats";
const COLLAR = "#b02e26";

// coat: the skin; where: "cafe" or a place on the island; says: what one hears while stroking it.
const CAST = [
  { id: "404", coat: "tabby", where: "cafe", name: { en: "Murzik", ru: "Мурзик" }, says: null },
  { id: "null", coat: "white", where: "tree", name: { en: "Snowy", ru: "Снежок" }, says: null },
  { id: "commit", coat: "red", where: "owner", hat: true, name: { en: "Ginger", ru: "Рыжик" }, says: null },
  { id: "prod", coat: "persian", where: "cafe", name: { en: "Peach", ru: "Персик" }, says: null },
  { id: "cache", coat: "calico", where: "cafe", name: { en: "Murka", ru: "Мурка" }, says: null },
  { id: "legacy", coat: "british_shorthair", where: "cafe", name: { en: "Marquis", ru: "Маркиз" }, says: null },
  { id: "conflict", coat: "siamese", where: "cafe", name: { en: "Sima", ru: "Сима" }, says: null },
  { id: "dark", coat: "all_black", where: "houses", name: { en: "Coal", ru: "Уголёк" }, says: null },
  { id: "feature", coat: "ragdoll", where: "cafe", name: { en: "Fluffy", ru: "Пушинка" }, says: null },
  { id: "jellie", coat: "jellie", where: "spawn", name: { en: "Jellie", ru: "Джелли" }, says: null },
  { id: "friday", coat: "black", where: "cafe", name: { en: "Midnight", ru: "Ночка" }, says: null },
  { id: "todo", coat: "calico", kitten: true, where: "cafe", name: { en: "Button", ru: "Пуговка" }, says: null },
  { id: "hotfix", coat: "red", kitten: true, where: "cafe", name: { en: "Muffin", ru: "Кекс" }, says: null },
  { id: "undefined", coat: "black", kitten: true, where: "cafe", name: { en: "Inky", ru: "Клякса" }, says: null },
  { id: "patch", coat: "tabby", kitten: true, where: "cafe", name: { en: "Dumpling", ru: "Пельмень" }, says: null }
];
const TEXT = {
  bowl: { en: "A bowl of raw cod", ru: "Миска сырой трески" },
  took: { en: "Give the cod to any cat and it will follow you.", ru: "Дайте треску любой кошке, и она пойдёт за вами." },
  still: { en: "You already have a fish. Give it to a cat.", ru: "Рыба у вас уже есть. Дайте её кошке." },
  friend: { en: (n) => `${n} follows you now. Pet the cat again and it will sit and wait.`, ru: (n) => `${n} теперь ходит за вами. Погладьте ещё раз — сядет и подождёт.` },
  sit: { en: (n) => `${n} will sit here and wait.`, ru: (n) => `${n} сидит и ждёт.` },
  up: { en: (n) => `${n} is coming with you.`, ru: (n) => `${n} идёт с вами.` },
  fed: { en: (n) => `${n} already follows you, give the fish to another cat.`, ru: (n) => `${n} и так ходит за вами, дайте рыбу другой кошке.` },
  back: { en: (n) => `${n} is waiting for you.`, ru: (n) => `${n} вас ждёт.` }
};
// What a cat brings in the game, and what it thinks about that.
const GIFTS = [
  { item: "item/string", text: null },
  { item: "item/feather", text: null },
  { item: "item/rabbit_foot", text: null },
  { item: "item/phantom_membrane", text: null },
  { item: "item/chicken", text: null },
  { item: "item/rotten_flesh", text: null }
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
  const plates = []; // the fish on the counter
  for (let x = cx - 12; x <= cx + 4; x += 1) for (let z = cz - 3; z <= cz + 5; z += 1) for (let y = Math.round(cy); y <= cy + 3; y += 1) {
    const name = world.nameAt(x, y, z) ?? "";
    if (name === "fish") plates.push([x, y, z]);
    if (!COSY.test(name)) continue;
    const feet = mobs.standAt(x, y + 1, z) ?? mobs.standAt(x, y, z);
    if (feet !== null && !spots.some((s) => Math.hypot(s.feet[0] - x, s.feet[1] - feet, s.feet[2] - z) < 1.1)) spots.push({ feet: [x, feet, z], yaw: between(0, 360), cat: null });
  }
  const floor = () => { for (let i = 0; i < 12; i += 1) { const p = mobs.floorNear(cx + between(-4, 4), cy, cz + between(-4, 4), 1); if (p) return p; } return mobs.nearest(CATS.feet, 6) ?? CATS.feet; };

  // The cats that live outside: their homes are in places.ANIMALS, their cosy places are found around them, out of the way.
  const homes = Object.fromEntries(ANIMALS.filter(({ kind }) => kind === "cat").map((home) => [home.cat, home]));
  function cosyAround([hx, hy, hz], roam) {
    const found = [];
    for (let x = Math.round(hx - roam); x <= hx + roam; x += 1) for (let z = Math.round(hz - roam); z <= hz + roam; z += 1) for (let y = Math.round(hy) - 1; y <= hy + 2; y += 1) {
      const name = world.nameAt(x, y, z) ?? "";
      if (!COSY.test(name) || /_stairs$|stones/.test(name) || Math.hypot(x - hx, z - hz) > roam) continue; // stepping stones are a way
      const feet = mobs.standAt(x, y + 1, z) ?? mobs.standAt(x, y, z);
      if (feet !== null && mobs.restful(x, feet, z, 0) > 0 && !found.some((s) => Math.hypot(s.feet[0] - x, s.feet[2] - z) < 1.1)) found.push({ feet: [x, feet, z], yaw: between(0, 360), cat: null });
    }
    return found;
  }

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
      const inside = who.where === "cafe", home = homes[who.where];
      const feet = who.feet ?? (inside ? floor() : home?.feet ?? CATS.feet);
      super(who.kitten ? "kitten" : "cat", { skin: `cat/${who.coat}${who.kitten ? "_baby" : ""}`, feet, yaw: home?.yaw ?? between(0, 360), roam: inside ? 4.5 : home?.roam ?? 5, range: inside ? 30 : 48 });
      this.who = who;
      this.spots = inside ? spots : home ? cosyAround(home.feet, this.roam + 1) : [];
      this.coat = this.body.skin;
      this.body.seed = who.id.length * 1.7 + who.id.charCodeAt(0); // everyone flicks their tail in their own time
      this.befriend(friends.has(who.id));
      this.ordered = false; // told to sit
      this.doing = "sit"; this.left = between(1, 6); this.spot = null; this.purr = 0; this.voice = between(4, 40); this.gift = between(50, 90); this.wary = 0; this.still = 0;
      if (who.hat && game.festive) {
        this.body.hold("head", { box: { skin: "santa hat", size: [4.6, 1.1, 4], uv: [0, 8], faces: [5, 1, 4] }, at: [0, -2.5, -0.4] });
        this.body.hold("head", { box: { skin: "santa hat", size: [3.4, 1.8, 2.8], uv: [0, 0], faces: [3, 2, 3] }, at: [0, -3.9, -0.3] });
        this.body.hold("head", { box: { skin: "santa hat", size: [2, 1.6, 1.6], uv: [0, 0], faces: [2, 2, 2] }, at: [0.6, -5.4, 0], turn: [0, 0, 0.35] });
        this.body.hold("head", { box: { skin: "santa hat", size: [1.4, 1.4, 1.4], uv: [0, 8], faces: [1, 1, 1] }, at: [1.6, -6.2, 0] });
      }
      this.touchable({ label: () => pick(who.name), tag: who.name, range: 7, shy: true, use: () => this.click() });
      this.body.think = (delta) => { this.live(delta); this.step(delta); };
    }
    get name() { return pick(this.who.name); }
    // A friend has to notice from anywhere that the visitor has gone.
    befriend(on) { this.friend = on; if (on) this.body.range = Infinity; }
    hearts(count = 5) { particles.burst("heart", [this.pos.x, this.pos.y + 0.45, this.pos.z], { count, spread: [0.35, 0.25, 0.35] }); }
    leaveSpot() { if (this.spot) { this.spot.cat = null; this.spot = null; } }
    do(what, time) { this.doing = what; this.left = time; if (what !== "walk") this.stop(); }

    click() {
      if (fish) { this.eat(); return; }
      if (this.friend) {
        this.ordered = !this.ordered;
        this.do("sit", this.ordered ? 1e9 : 0.5);
        gui.chat(pick(TEXT[this.ordered ? "sit" : "up"])(this.name));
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
        this.befriend(true);
        this.ordered = false;
        this.gift = between(50, 80);
        friends.add(this.who.id);
        stroked.add(this.who.id);
        save();
        gui.chat(pick(TEXT[before ? "fed" : "friend"])(this.name));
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
      else if (this.doing === "walk" || this.doing === "flee") { if (!this.path) this.arrive(); } else if (!this.ordered && this.purr <= 0 && this.doing !== "eat" && this.makeRoom(delta)) { this.leaveSpot(); this.doing = "walk"; } else if (this.left < 0) this.next(night);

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
      const outside = this.who.where !== "cafe";
      if (outside) this.cornered();
      if (outside && this.away) { if (this.homeward()) this.doing = "walk"; else this.do("sit", between(3, 6)); return; } // back from a longer walk or out of a hollow
      if (this.doing === "stretch" || dice < 0.22) { this.wander(); return; }
      // Outside a cat stays only where it is out of everybody's way (mobs.restful), else it looks for a better place.
      const settled = this.spot || (outside && mobs.restful(Math.round(this.pos.x), this.base, Math.round(this.pos.z), this.tall) >= 1);
      if (settled) this.do(dice < 0.4 ? "groom" : dice < (night ? 0.95 : 0.6) ? "curl" : dice < 0.75 ? "loaf" : dice < 0.87 ? "lie" : "sit", between(8, 24));
      else if (this.who.where !== "cafe") this.wander();
      else if (dice < 0.5) this.do("groom", between(4, 9));
      else if (dice < 0.62) this.hunt();
      else this.wander();
    }
    // To a free cosy place, one of the three with most room around them (eleven cats in one room are not one heap), or
    // somewhere in its circle; outside now and then farther.
    wander() {
      this.leaveSpot();
      const free = this.spots.filter((s) => !s.cat && Math.abs(s.feet[1] - this.base) < 3.2 && !mobs.taken(...s.feet, this, 0.2))
        .map((spot) => ({ spot, room: Math.min(mobs.space(...spot.feet, this), 4) + Math.random() })).sort((a, b) => b.room - a.room);
      if (free.length && Math.random() < (this.who.where === "cafe" ? 0.75 : 0.5)) {
        const { spot } = oneOf(free.slice(0, 3)), [x, y, z] = spot.feet;
        // Outside, only a place it can come home from inside its circle (not down into a hollow).
        if (this.go({ x, y, z }, { near: 0.4, free: true, whole: true }) && (this.who.where === "cafe" || this.wayBack())) { this.spot = spot; spot.cat = this; this.doing = "walk"; return; }
        this.stop();
      }
      if (this.stroll({ outing: this.who.where === "cafe" ? 0 : 0.1 })) this.doing = "walk"; else this.do("sit", between(3, 8));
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
      // Outside, only a short stop where it does not belong: out of its circle (on its way home) or on the ice.
      const stay = this.who.where === "cafe" || (!this.away && mobs.restful(Math.round(this.pos.x), this.base, Math.round(this.pos.z), this.tall) > 0);
      this.do(oneOf(["sit", "sit", "groom", "loaf"]), stay ? between(4, 12) : between(1, 2.5));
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
      if (prop.age > prop.until || player.pos.distanceTo(prop.pos) < 1.1) { if (prop.age <= prop.until) { game.audio.play?.("pickup"); particles.burst("glint", prop.pos, { count: 5, spread: 0.3 }); } prop.remove(); presents.delete(prop); }
    };
    prop.until = prop.age + 20 * 90;
    presents.add(prop);
    cat.say("cat_purreow");
    cat.hearts(2);
    game.say(cat.name, pick(text));
  }

  // ---------- The fish ----------

  const fishing = {
    label: () => pick(TEXT.bowl),
    use() {
      if (fish) { gui.chat(pick(TEXT.still)); return; }
      fish = entities.add("prop", { shadow: 0 });
      fish.hold("", { item: "item/cod", at: [0, 16, 0], turn: [0.1, 0.5, 0.55], size: 0.8 });
      game.audio.play?.("pickup");
      gui.chat(pick(TEXT.took));
    }
  };
  for (const at of [CATS.bowl, ...plates]) interact.addBlock(...at, fishing);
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
  // Most of them are already comfortable when the visitor comes, each on the free place farthest from the others.
  const apart = (s) => Math.min(9, ...spots.filter((t) => t.cat).map((t) => Math.hypot(t.feet[0] - s.feet[0], (t.feet[1] - s.feet[1]) * 1.5, t.feet[2] - s.feet[2])));
  for (const cat of herd) {
    if (cat.who.where !== "cafe" || cat.friend) continue;
    const spot = spots.filter((s) => !s.cat).map((s) => ({ s, room: apart(s) + Math.random() * 0.5 })).sort((a, b) => b.room - a.room)[0]?.s;
    if (!spot) continue;
    spot.cat = cat; cat.spot = spot;
    cat.place(...spot.feet); cat.body.yaw = cat.wantYaw = mobs.facing(spot.yaw ?? 0);
    cat.do(oneOf(["sit", "loaf", "curl", "lie", "groom"]), between(5, 40));
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify([...friends])); } catch { /* private mode */ } }
  game.on("entered", () => {
    const friend = herd.find((c) => c.friend);
    if (friend) window.setTimeout(() => { gui.chat(pick(TEXT.back)(friend.name)); friend.hearts(4); friend.say("cat_purreow"); }, 4000);
  });
  // A snowball that lands near them is the best toy there is: game.emit("snowball", { x, y, z }).
  game.on("snowball", (where) => {
    for (const cat of herd) if (!cat.ordered && !cat.path && cat.distanceTo(where) < 9 && Math.random() < 0.6 && cat.go(where, { run: 2.2, near: 0.8 })) { cat.leaveSpot(); cat.doing = "walk"; }
  });
  game.cats = herd;
  game.hasFish = () => Boolean(fish);
  game.giveFish = () => fishing.use();
  // One more cat: { feet, kitten, coat }. It is called like one of the others, with a number.
  game.addCat = ({ feet, kitten = false }) => {
    const like = CAST[Math.floor(Math.random() * CAST.length)], n = herd.length - CAST.length + 2;
    const cat = new Cat({ ...like, id: `${like.id}${n}`, kitten, feet, where: "summoned", hat: false, name: { en: `${like.name.en} v${n}`, ru: `${like.name.ru} v${n}` } });
    if (cat.lost) { cat.remove(); return null; }
    herd.push(cat);
    return cat;
  };
}
