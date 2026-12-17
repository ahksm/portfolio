// Lucky blocks: ten yellow blocks with a question mark. A click, a tap or a snowball opens one, and out comes
// whatever Math.random() has in mind: diamonds one cannot pick up, an anvil that nearly hits, a cat, Mum.
// What the visitor has not seen yet comes first; after a while the block is back.
//
// A surprise is play(at, tell): at is the place of the block, tell(text) says it in the chat. What it returns is
// called before the block comes back, to clear away what is left.
import { span } from "../chat.js";
import { pick } from "../lang.js";
import { between, oneOf } from "../mobs.js";
import { LUCKY } from "../places.js";
import { mark, progress } from "../progress.js";

const TEXT = {
  label: { en: "Lucky Block", ru: "Лаки-блок" },
  busy: { en: "First finish the game, then try your luck", ru: "Сначала доиграйте, потом испытывайте удачу" },
  seen: { en: "Surprises seen: %n of %m", ru: "Сюрпризов увидено: %n из %m" },
  all: { en: "You have seen everything Math.random() can do. From here on it repeats itself.", ru: "Вы видели всё, на что способен Math.random(). Дальше он повторяется." },

  diamonds: { en: "It rains diamonds!", ru: "Алмазный дождь!" },
  locked: { en: "Permission denied: these diamonds are read-only.", ru: "Отказано в доступе: алмазы только для чтения." },
  chickens: { en: "Memory leak: chickens", ru: "Утечка памяти: курицы" },
  freed: { en: "The garbage collector has come. No chicken was harmed.", ru: "Пришёл сборщик мусора. Ни одна курица не пострадала." },
  anvil: { en: "Look out above!", ru: "Осторожно, сверху!" },
  missed: { en: ["Missed. The next release will be more precise.", "Half a block to the side. You really are lucky."], ru: ["Мимо. В следующем релизе прицелимся лучше.", "На полблока в сторону. Вам и правда везёт."] },
  fireworks: { en: "Released on a Friday!", ru: "Релиз в пятницу!" },
  fireworksSay: { en: "Nothing has caught fire. Almost nothing.", ru: "Ничего не загорелось. Почти ничего." },
  cat: { en: "A cat", ru: "Кот" },
  catSay: { en: ["Just a cat. The best thing that can be in a block.", "It was in there the whole time, and both alive and asleep."], ru: ["Просто кот. Лучшее, что может лежать в блоке.", "Всё это время он был внутри: и живой, и спящий."] },
  creeper: { en: "Ssss...", ru: "Ш-ш-ш..." },
  party: { en: "Exited with code 0: confetti.", ru: "Завершился с кодом 0: конфетти." },
  well: { en: "A wishing well", ru: "Колодец желаний" },
  wish: { en: "Throw in a coin", ru: "Бросить монетку" },
  wellSay: { en: "One coin, one wish. Refunds within 14 business years.", ru: "Одна монетка — одно желание. Возврат в течение 14 рабочих лет." },
  answers: {
    en: ["Your wish has been added to the backlog.", "Wish granted: today nobody will ask when it is ready.", "Cannot reproduce happiness. Please attach a screenshot.", "Your wish is a duplicate of \"I want it to work\". Closed.", "Wish accepted. Estimate: two weeks.", "402 Payment Required. One more coin, please."],
    ru: ["Ваше желание добавлено в бэклог.", "Исполнено: сегодня никто не спросит, когда будет готово.", "Не удалось воспроизвести счастье. Приложите скриншот.", "Дубликат желания «хочу, чтобы работало». Закрыто.", "Принято. Оценка: две недели.", "402 Payment Required. Ещё одну монетку, пожалуйста."]
  },
  sign: { en: "A sign. It had something to say.", ru: "Табличка. Ей было что сказать." },
  jokes: {
    en: [["There is no", "place like", "127.0.0.1"], ["This sign", "works on", "my machine"], ["TODO:", "remove", "this block"], ["It is not", "a bug, it is", "a block"], ["sudo", "make me", "a sandwich"], ["Diggy", "diggy", "hole"], ["404", "Luck", "not found"], ["Press F5", "for a new", "joke"]],
    ru: [["Нет места", "лучше, чем", "127.0.0.1"], ["У меня", "на табличке", "работает"], ["TODO:", "убрать", "этот блок"], ["Это не баг,", "это", "лаки-блок"], ["Продам", "гараж", "(из земли)"], ["Админ,", "дай креатив", "пжлста"], ["404", "Удача", "не найдена"], ["Здесь мог", "быть ваш", "алмаз"]]
  },
  night: { en: "Dark theme", ru: "Тёмная тема" },
  nightSay: { en: "Who has switched off the sun? It will be back in a moment.", ru: "Кто выключил солнце? Сейчас вернём." },
  morning: { en: "Good morning", ru: "Доброе утро" },
  morningSay: { en: "Light theme. Sorry to your eyes, it will not be long.", ru: "Светлая тема. Глаза, простите, это ненадолго." },
  jump: { en: "Jump boost", ru: "Прыгучесть" },
  jumpSay: { en: "Twenty seconds over your own head. Mind the ceilings.", ru: "Двадцать секунд выше своей головы. Берегитесь потолков." },
  coffee: { en: "Double espresso", ru: "Двойной эспрессо" },
  coffeeSay: { en: "Twenty seconds at the speed of a hotfix.", ru: "Двадцать секунд на скорости хотфикса." },
  parrots: { en: "Party parrots", ru: "Вечеринка попугаев" },
  parrotsSay: { en: "Nobody has invited them. Nobody ever does.", ru: "Их никто не приглашал. Их никогда не приглашают." },
  tnt: { en: "Run!", ru: "Бегите!" },
  cake: { en: "Boom. Just kidding, it is a cake.", ru: "Бабах. Шутка, это торт." },
  eat: { en: "Cake", ru: "Торт" },
  eaten: { en: "Happy birthday to whoever has one today.", ru: "С днём рождения всех, у кого он сегодня." },
  restart: { en: "Server restart in %s", ru: "Перезагрузка сервера через %s" },
  joke: { en: "Just kidding", ru: "Шутка" },
  jokeSay: { en: "[Server] The admin has found this button funny since 2011.", ru: "[Сервер] Админу эта кнопка кажется смешной с 2011 года." },
  mum: { en: "Mum", ru: "Мама" },
  joined: { en: "Mum joined the game", ru: "Мама присоединилась к игре" },
  left: { en: "Mum left the game", ru: "Мама вышла из игры" },
  mumSay: {
    en: [["Dinner is ready!", "What do you mean, it cannot be paused?"], ["How long have you been sitting there?", "Five more minutes. I have heard that in 2011."], ["Have you done your homework?", "Then who wrote \"TODO\" in it?"]],
    ru: [["Ужин на столе!", "Что значит «онлайн нельзя поставить на паузу»?"], ["Сколько можно сидеть за компьютером?", "«Ещё пять минут» я слышала ещё в 2011 году."], ["Уроки сделал?", "А почему в тетради написано TODO?"]]
  },
  nothing: { en: "Nothing", ru: "Ничего" },
  nothingSay: { en: ["As always.", "undefined is not a surprise.", "The block was empty inside. It happens to all of us."], ru: ["Как всегда.", "undefined is not a surprise.", "Внутри блока пусто. Бывает со всеми."] }
};
const AWAY = 40; // seconds until the block is back
const JINGLE = [[10, 0], [10, 4], [10, 8], [10, 16], [10, 20], [10, 24], [10, 32], [13, 36], [6, 40], [8, 46], [10, 48], [11, 64], [11, 68], [11, 72], [11, 78], [11, 80], [10, 84], [10, 88], [10, 92], [13, 96], [13, 100], [11, 104], [8, 108], [6, 112]]; // semitone, tick: the old song about the sleigh

export function lucky(game) {
  const { player, world, blocks, audio, particles, gui, interact, entities, mobs, drops } = game;
  if (!entities || !drops) return;
  const { pos } = player;
  const later = (seconds, what) => window.setTimeout(what, seconds * 1000);
  const said = (text) => oneOf(pick(text));
  const poof = (x, y, z, count = 10) => particles.burst("poof", [x, y + 0.5, z], { count, spread: 0.4 });
  // How far up it is open, at most `most` blocks.
  const open = (x, y, z, most) => { let up = 0; while (up < most && !world.solidAt(Math.round(x), Math.round(y) + up + 1, Math.round(z))) up += 1; return up; };
  // The side of the block the visitor stands on: where a sign has to face.
  const towards = ([x, , z]) => { const dx = pos.x - x, dz = pos.z - z; return Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? "east" : "west") : dz > 0 ? "south" : "north"; };

  // ---- Creatures that come for a while ----
  const guests = new Set();
  function guest(kind, options, seconds, think) {
    const mob = new mobs.Mob(kind, options);
    if (mob.lost) { mob.remove(); return null; }
    guests.add(mob);
    mob.body.think = (delta) => { think(mob, delta); mob.step(delta); };
    mob.leave = () => { if (!guests.delete(mob)) return; poof(mob.pos.x, mob.pos.y, mob.pos.z); mob.remove(); };
    later(seconds, mob.leave);
    return mob;
  }

  // ---- The surprises ----
  const SURPRISES = {
    diamonds([x, y, z], tell) {
      title(TEXT.diamonds);
      const rain = [], high = y + Math.max(1.5, open(x, y, z, 8) - 0.5);
      let told = false;
      for (let i = 0; i < 26; i += 1) later(i * 0.09, () => {
        const a = Math.random() * 6.3, r = Math.sqrt(Math.random()) * 3.2;
        rain.push(drops.drop({ item: "item/diamond" }, [x + Math.cos(a) * r, high, z + Math.sin(a) * r], { velocity: [0, 0, 0], wait: Infinity }));
        if (i % 3 === 0) audio.play("block.amethyst_block.chime", { at: [x, y, z], volume: 0.5, pitch: between(0.9, 1.6) });
      });
      // Whoever reaches for one sees it hop away.
      const shy = window.setInterval(() => {
        if (!game.playing()) return;
        for (const one of rain) {
          const dx = one.pos.x - pos.x, dz = one.pos.z - pos.z, far = Math.hypot(dx, dz);
          if (far > 1.5 || Math.abs(one.pos.y - pos.y) > 1.6 || one.vel.y > 0.05) continue;
          one.vel.set((dx / (far || 1)) * 0.3, 0.26, (dz / (far || 1)) * 0.3);
          audio.play("pop", { at: one.pos, volume: 0.4, pitch: 0.6 });
          if (!told && one.age > 15) { told = true; tell(pick(TEXT.locked)); }
        }
      }, 60);
      later(22, () => { window.clearInterval(shy); for (const one of rain) { poof(one.pos.x, one.pos.y - 0.3, one.pos.z, 2); one.age = Infinity; } });
    },
    chickens([x, y, z], tell) {
      title(TEXT.chickens);
      for (let i = 0; i < 9; i += 1) later(i * 0.25, () => {
        const a = i * 2.4, feet = mobs.floorNear(x + Math.cos(a) * (1.2 + i * 0.25), y, z + Math.sin(a) * (1.2 + i * 0.25), 2, 0) ?? mobs.nearest([x, y, z], 2);
        if (!feet) return;
        const ground = feet[1], high = Math.min(6, open(feet[0], ground, feet[2], 6));
        let fall = high, rest = 0, voice = between(0.5, 4);
        const chicken = guest("chicken", { feet, yaw: between(0, 360), roam: 4 }, 16 + i * 0.35, (mob, delta) => {
          // They do not fall, they flutter.
          if (fall > 0) { fall = Math.max(0, fall - delta * 2.6); mob.lift = fall; mob.pose({ flap: 1 }); if (!fall) mob.pose({}); return; }
          if (!mob.moving && (rest -= delta) < 0) { rest = between(0.3, 1.6); mob.stroll({ run: between(1, 1.9) }); }
          if ((voice -= delta) < 0) { voice = between(2, 6); mob.say("chicken_ambient", { volume: 0.7 }); }
        });
        if (chicken) { chicken.lift = high; chicken.pos.y = ground + high; chicken.say("chicken_ambient"); }
      });
      later(19.2, () => { if (!game.gui.atTitle) tell(pick(TEXT.freed)); });
    },
    anvil([x, y, z], tell) {
      title(TEXT.anvil);
      // Beside the visitor, never on top of them, and where they see it if there is room.
      const ahead = game.camera.getWorldDirection(game.camera.position.clone()), view = Math.atan2(ahead.z, ahead.x);
      let spot = null;
      for (const turn of [0.5, -0.5, 0.9, -0.9, 0, 1.4, -1.4, 2, -2, 2.6, 3.1]) for (const far of [2.4, 1.8]) {
        const found = spot ? null : mobs.floorNear(pos.x + Math.cos(view + turn) * far, pos.y, pos.z + Math.sin(view + turn) * far, 1, 1);
        if (found && Math.hypot(found[0] - pos.x, found[2] - pos.z) > 1.2 && !(found[0] === x && found[2] === z)) spot = found;
      }
      if (!spot) spot = [x, y - 0.5, z];
      const cell = [spot[0], Math.round(spot[1] + 0.5), spot[2]], high = Math.max(2, open(...cell, 16)), falling = blocks.float("anvil[facing=north]", [cell[0], cell[1] + high, cell[2]]);
      let speed = 0;
      const stop = game.onFrame((delta) => {
        if (!game.playing()) return;
        speed += 22 * Math.min(delta, 0.1);
        const to = falling.at[1] - speed * Math.min(delta, 0.1);
        if (to > cell[1]) { falling.move(cell[0], to, cell[2]); return; }
        stop();
        falling.remove();
        if (!world.solidAt(...cell) && !(Math.abs(pos.x - cell[0]) < 0.8 && Math.abs(pos.z - cell[2]) < 0.8)) { blocks.put(...cell, "anvil[facing=north]"); later(14, () => { if (blocks.at(...cell)?.startsWith("anvil")) { blocks.remove(...cell); poof(...cell); } }); }
        audio.play("anvil", { at: cell, volume: 1.6 });
        particles.burst(world.nameAt(...cell) === "snow" ? "item:snowball" : "block:stone", [cell[0], cell[1] - 0.4, cell[2]], { count: 24, spread: 0.5, speed: 0.1 });
        game.emit("bang", { x: cell[0], y: cell[1], z: cell[2] });
        later(0.6, () => tell(said(TEXT.missed)));
      });
    },
    fireworks([x, y, z], tell) {
      title(TEXT.fireworks);
      const sky = open(x, y, z, 14) > 12;
      for (let i = 0; i < 7; i += 1) later(i * 0.45, () => {
        if (sky) game.fireworks?.launch([x + between(-0.4, 0.4), y, z + between(-0.4, 0.4)], { lean: [between(-0.06, 0.06), between(-0.06, 0.06)], life: between(13, 22) });
        else { particles.firework([x + between(-1.5, 1.5), y + between(0.6, 1.6), z + between(-1.5, 1.5)], { shape: "ball", colors: [oneOf([0xff5a4d, 0xffe27a, 0x7ee36b, 0x66a9ff])], scale: 0.35 }); audio.play("firework_blast", { at: [x, y, z], volume: 0.5 }); }
      });
      later(3.6, () => tell(pick(TEXT.fireworksSay)));
    },
    cat([x, y, z], tell) {
      title(TEXT.cat);
      const cat = game.addCat?.({ feet: [x, y - 0.5, z], kitten: Math.random() < 0.4 });
      poof(x, y - 0.5, z);
      particles.burst("heart", [x, y + 0.4, z], { count: 7, spread: 0.5 });
      audio.play("cat_purreow", { at: [x, y, z] });
      later(0.8, () => tell(said(TEXT.catSay)));
      if (cat) { cats += 1; cat.faceTo(pos); }
    },
    creeper([x, y, z], tell) {
      title(TEXT.creeper);
      const base = { fuse: 0, gone: false };
      guest("creeper", { feet: [x, y - 0.5, z], roam: 5 }, 12, (mob, delta) => {
        if (base.gone) return;
        mob.gaze = mobs.visitor.eyes;
        base.fuse += delta;
        if (base.fuse < 1.2) { mob.faceTo(pos); return; }
        if (!base.hissed) { base.hissed = true; mob.say("creeper"); }
        const k = Math.min(1, (base.fuse - 1.2) / 1.5);
        mob.body.size = 1 + k * 0.25; mob.body.glow = (Math.floor(k * 12) % 2) * k * 0.8;
        if (k < 1) return;
        base.gone = true;
        const at = [mob.pos.x, mob.pos.y + 1, mob.pos.z];
        audio.play("explosion", { at, volume: 0.35, pitch: 1.5 });
        particles.burst("confetti", at, { count: 160, spread: 0.5, speed: 0.22, rise: 0.12 });
        particles.firework([at[0], at[1] + 0.5, at[2]], { shape: "creeper", colors: [0x3cb043, 0x7bd35a], fades: [0xffffff], scale: 0.5 });
        game.emit("bang", { x: at[0], y: at[1], z: at[2] });
        later(0, mob.leave);
        later(0.5, () => tell(pick(TEXT.party)));
      });
    },
    well([x, y, z], tell) {
      title(TEXT.well);
      blocks.put(x, y, z, "wishing_well");
      poof(x, y, z);
      tell(pick(TEXT.wellSay));
      let last = -1, busy = false;
      const release = interact.addBlock(x, y, z, { label: () => pick(TEXT.wish), use() {
        if (busy) return;
        busy = true;
        game.emit("swing");
        drops.drop({ item: "item/gold_nugget" }, [x, y + 0.9, z], { velocity: [0, 0.16, 0], wait: Infinity }).age = 800 - 14; // gone as soon as it is under water
        later(0.65, () => { audio.play("splash", { at: [x, y, z], volume: 0.5, pitch: 1.4 }); particles.burst("splash", [x, y + 0.1, z], { count: 14, spread: 0.2 }); });
        later(1.3, () => {
          const answers = pick(TEXT.answers);
          last = (last < 0 ? Math.floor(Math.random() * answers.length) : last + 1) % answers.length;
          game.say(pick(TEXT.well), answers[last]);
          audio.play("orb", { volume: 0.7 });
          busy = false;
        });
      } });
      return () => { release(); blocks.remove(x, y, z); poof(x, y, z); };
    },
    sign([x, y, z], tell) {
      const facing = towards([x, y, z]), yaw = { south: 0, west: 90, north: 180, east: 270 }[facing], n = Math.floor(Math.random() * TEXT.jokes.en.length);
      blocks.put(x, y, z, `notice_sign[facing=${facing}]`);
      const board = game.signs?.write({ at: [x, y + 0.33, z], width: 1, height: 0.5, yaw, off: 0.052, pad: 0.015, lines: () => pick(TEXT.jokes)[n].map((text) => ({ text })) });
      audio.blockSound("oak_planks", "place", [x, y, z]);
      tell(pick(TEXT.sign));
      return () => { board?.remove(); blocks.remove(x, y, z); poof(x, y - 0.5, z); };
    },
    night(at, tell) {
      const { time } = game, before = time.ticks, dark = before > 12500 && before < 23500, mine = dark ? 6000 : 18000;
      title(dark ? TEXT.morning : TEXT.night);
      time.set(mine);
      audio.play(dark ? "bell" : "cave", { volume: 0.7 });
      tell(pick(dark ? TEXT.morningSay : TEXT.nightSay));
      later(12, () => { if (time.ticks === mine) time.set(before); }); // not if somebody has set the clock meanwhile
    },
    jump(at, tell) {
      title(TEXT.jump);
      game.powers.give("jump_boost", 20, 4);
      particles.burst("spell", [pos.x, pos.y + 0.6, pos.z], { count: 26, spread: 0.5, color: [0.5, 1, 0.3] });
      audio.play("levelup", { volume: 0.6, pitch: 1.3 });
      tell(pick(TEXT.jumpSay));
    },
    coffee(at, tell) {
      title(TEXT.coffee);
      game.powers.give("speed", 20, 4);
      particles.burst("spell", [pos.x, pos.y + 0.6, pos.z], { count: 26, spread: 0.5, color: [0.5, 0.75, 1] });
      audio.play("entity.generic.drink", { volume: 0.8 });
      tell(pick(TEXT.coffeeSay));
    },
    parrots([x, y, z], tell) {
      title(TEXT.parrots);
      tell(pick(TEXT.parrotsSay));
      ["blue", "green", "red_blue", "yellow_blue", "grey"].forEach((colour, i) => {
        const a = i * 1.257;
        guest("parrot", { skin: `parrot/${colour}`, feet: [x + Math.cos(a) * 1.6, y - 0.5, z + Math.sin(a) * 1.6], roam: 1 }, 13 + i * 0.2, (mob) => { mob.faceTo(pos); mob.pose({ dance: 1 }); });
        poof(x + Math.cos(a) * 1.6, y - 0.5, z + Math.sin(a) * 1.6, 4);
      });
      const from = (audio.context?.currentTime ?? 0) + 0.4;
      for (const round of [0, 1]) for (const [semitone, tick] of JINGLE) {
        const when = from + (tick + round * 128) * 0.048;
        audio.note("bit", semitone, [x, y, z], 0.45, when);
        if (tick % 16 === 0) audio.note("basedrum", 12, [x, y, z], 0.5, when);
      }
      const notes = window.setInterval(() => particles.burst("note", [x + between(-1.8, 1.8), y + between(0.4, 1.2), z + between(-1.8, 1.8)], { count: 1, color: [Math.random(), Math.random(), Math.random()] }), 260);
      later(12.5, () => window.clearInterval(notes));
    },
    tnt([x, y, z], tell) {
      title(TEXT.tnt);
      blocks.put(x, y, z, "tnt");
      audio.play("fuse", { at: [x, y, z] });
      const smoke = window.setInterval(() => particles.burst("smoke", [x, y + 0.6, z], { count: 2, spread: 0.1 }), 90);
      let release = null, bites = 0;
      later(2.6, () => {
        window.clearInterval(smoke);
        blocks.put(x, y, z, "party_cake");
        audio.play("pop", { at: [x, y, z], volume: 1, pitch: 0.5 });
        poof(x, y - 0.4, z, 16);
        particles.burst("confetti", [x, y + 0.5, z], { count: 70, spread: 0.3, speed: 0.16, rise: 0.12 });
        tell(pick(TEXT.cake));
        release = interact.addBlock(x, y, z, { label: () => pick(TEXT.eat), use() {
          audio.play("eat", { at: [x, y, z] });
          particles.burst("block:cake_top", [x, y, z], { count: 8, spread: 0.2 });
          if (!bites) game.say(pick(TEXT.label), pick(TEXT.eaten));
          bites += 1;
          if (bites < 7) blocks.put(x, y, z, `cake[bites=${bites}]`); else { release(); blocks.remove(x, y, z); }
        } });
      });
      return () => { release?.(); if (blocks.remove(x, y, z)) poof(x, y, z); };
    },
    restart() {
      [3, 2, 1].forEach((n, i) => later(i, () => { gui.title("", pick(TEXT.restart).replace("%s", n), { in: 0, stay: 18, out: 3 }); gui.chat(span(`[${pick({ en: "Server", ru: "Сервер" })}] ${pick(TEXT.restart).replace("%s", n)}`, "red")); audio.note("bass", 12 - i, undefined, 0.8); }));
      later(3.2, () => { title(TEXT.joke); gui.chat(span(pick(TEXT.jokeSay), "gray")); audio.play("villager_yes", { volume: 0.8 }); });
    },
    mum() {
      const lines = said(TEXT.mumSay);
      gui.chat(span(pick(TEXT.joined), "yellow"));
      later(1.6, () => { game.say(pick(TEXT.mum), lines[0]); audio.play("block.wooden_door.open", { volume: 0.6 }); });
      later(5, () => game.say(pick(TEXT.mum), lines[1]));
      later(8, () => { gui.chat(span(pick(TEXT.left), "yellow")); audio.play("block.wooden_door.close", { volume: 0.6 }); });
    },
    nothing(at, tell) {
      title(TEXT.nothing);
      const now = audio.context?.currentTime ?? 0;
      [8, 7, 6, 5].forEach((n, i) => audio.note("didgeridoo", n + 4, undefined, 0.7, now + 0.2 + i * 0.32));
      later(1, () => tell(said(TEXT.nothingSay)));
    }
  };
  const NAMES = Object.keys(SURPRISES);
  let cats = 0; // that have come out so far
  function title(text) { gui.title("", pick(text), { in: 2, stay: 34, out: 10 }); }

  // ---- Which one ----
  let queue = [], opened = 0;
  function next() {
    if (!queue.length) {
      const shuffled = NAMES.map((name) => [Math.random(), name]).sort(([a], [b]) => a - b).map(([, name]) => name);
      const seen = new Set(progress.lucky);
      queue = [...shuffled.filter((name) => !seen.has(name)), ...shuffled.filter((name) => seen.has(name))];
    }
    const fits = (name) => !(name === "cat" && cats >= 4) && !(opened < 2 && /nothing|mum|restart/.test(name)) && !(name === "night" && game.time?.cycle);
    const i = Math.max(0, queue.findIndex(fits));
    return queue.splice(i, 1)[0];
  }

  // ---- The blocks ----
  const places = LUCKY.map((at) => ({ at, state: world.stateAt(...at), until: 0, tidy: null, release: null }));
  const offer = (one) => { one.release = interact.addBlock(...one.at, { label: () => pick(TEXT.label), use: () => hit(one) }); };
  function hit(one, name) {
    if (one.until) return;
    if (game.games.running) { gui.actionBar(pick(TEXT.busy), true); return; }
    const { at } = one, what = name ?? next();
    opened += 1;
    one.until = performance.now() + AWAY * 1000;
    one.release();
    game.changeBlocks([{ at, to: null }]);
    audio.blockSound("gold_block", "break", at);
    audio.play("orb", { at, volume: 0.8, pitch: 0.7 });
    particles.burst("block:gold_block", at, { count: 40, spread: 0.45, speed: 0.1 });
    particles.burst("glitter", at, { count: 18, spread: 0.3, speed: 0.12, color: 0xffd24a, life: 26 });
    one.tidy = SURPRISES[what](at, (text) => game.say(pick(TEXT.label), text)) ?? null;
    gui.award("lucky");
    if (mark("lucky", what)) later(6, () => {
      const n = NAMES.filter((each) => progress.lucky.includes(each)).length;
      gui.chat(span(pick(n === NAMES.length ? TEXT.all : TEXT.seen).replace("%n", n).replace("%m", NAMES.length), "gold"));
    });
  }
  function back(one) {
    const { at } = one;
    one.tidy?.(); one.tidy = null;
    game.changeBlocks([{ at, to: one.state }]);
    if (player.stuck()) { game.changeBlocks([{ at, to: null }]); one.until = performance.now() + 2500; return; } // somebody stands in its place
    one.until = 0;
    // A cat that has made itself comfortable there moves over.
    for (const cat of game.cats ?? []) if (Math.hypot(cat.pos.x - at[0], cat.pos.y - at[1] + 0.5, cat.pos.z - at[2]) < 0.95) { const free = mobs.nearest([at[0], at[1] - 0.5, at[2]], 2); if (free) cat.place(...free); }
    poof(at[0], at[1] - 0.5, at[2], 8);
    audio.play("pop", { at, volume: 0.6 });
    offer(one);
  }
  places.forEach(offer);
  game.on("struck", ({ block, by }) => { if (block && !by) { const one = places.find(({ at }) => at.every((v, i) => v === block[i])); if (one) hit(one); } });

  let glint = 0;
  game.onTick(() => {
    const now = performance.now();
    for (const one of places) if (one.until && now > one.until) back(one);
    if ((glint -= 1) > 0) return;
    glint = 12;
    for (const { at: [x, y, z], until } of places) if (!until && Math.hypot(pos.x - x, pos.y - y, pos.z - z) < 14) particles.burst("glint", [x, y, z], { count: 1, spread: 0.7, color: [1, 0.85, 0.3] });
  });
  // again() brings one back at once; for the checks.
  game.lucky = { names: NAMES, again: (i) => { if (places[i].until) back(places[i]); }, open: (i, name) => hit(places[i], name), closed: (i) => !places[i].until };
}
