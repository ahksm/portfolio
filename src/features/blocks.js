// What answers to a click and has no file of its own: doors, trapdoors and gates, levers with their lamps, the
// bell, campfires to sit by, beds to sleep in, barrels, cakes, coffee machines, and the workbenches of the game,
// each with something to say. The ores of the forge are in forge.js, note blocks and jukeboxes in noteblocks.js.
import { pick } from "../lang.js";
import { between, oneOf, wrap } from "../mobs.js";
import { BELL, BOARDS, CAMPFIRES, DOORS, MINE, TOWER } from "../places.js";
import { MOMENTS } from "./daytime.js";

const NAMES = {
  door: { en: "Door", ru: "Дверь" }, boards: { en: "Boarded Up", ru: "Заколочено" }, lever: { en: "Lever", ru: "Рычаг" }, bell: { en: "Bell", ru: "Колокол" }, campfire: { en: "Campfire", ru: "Костёр" },
  bed: { en: "Bed", ru: "Кровать" }, barrel: { en: "Barrel", ru: "Бочка" }, cake: { en: "Cake", ru: "Торт" }, coffee: { en: "Coffee Machine", ru: "Кофейный автомат" },
  contacts: { en: "Read: Contact", ru: "Подробнее: Контакты" }, job: { en: "Read: %s", ru: "Подробнее: %s" }
};
const TEXT = {
  boards: { en: "The boards are off. The project is still on pause.", ru: "Доски сняты. Проект всё равно на паузе." },
  closer: { en: "Come closer to the fire", ru: "Подойдите к огню поближе" },
  sat: { en: "You sit down by the fire. Walk on whenever you like.", ru: "Вы сели у костра. Чтобы встать, просто идите." },
  fire: {
    en: ["Warm. The deadlines are melting.", "This fire has a better uptime than most servers.", "The only healthy kind of burnout.", "Marshmallows would be nice. Or at least green tests.", "Nobody here asks for a status update."],
    ru: ["Тепло. Дедлайны тают.", "Аптайм у этого костра лучше, чем у многих серверов.", "Единственное полезное выгорание.", "Сюда бы маршмеллоу. Или хотя бы зелёные тесты.", "Здесь никто не спросит, какой статус по задаче."]
  },
  potato: { en: "The potatoes are done. Help yourself.", ru: "Картошка испеклась. Угощайтесь." },
  light: { en: ["Dark theme is on", "Light theme is on. My eyes!"], ru: ["Тёмная тема включена", "Светлая тема включена. Мои глаза!"] },
  broken: { en: "The lamp blinked and died. The project is on pause, so is the electricity.", ru: "Лампа мигнула и погасла. Проект на паузе, электричество тоже." },
  ringer: { en: "Villager on call", ru: "Дежурный житель" },
  ring: {
    en: ["Hrmm! Who is on call? The one who rang, by tradition.", "Hrmm. Production is fine. That was a drill.", "Once more and I raise the incident to P1.", "Hrmm! P1 it is. Everybody to the tree!"],
    ru: ["Хрм! Кто сегодня дежурит? По традиции тот, кто звонил.", "Хрм. Прод в порядке. Считаем, что учения.", "Ещё раз, и завожу инцидент P1.", "Хрм! Ну всё, P1. Общий сбор у ёлки!"]
  },
  // The first line is the game's own.
  day: {
    en: ["You can sleep only at night or during thunderstorms", "Too early for bed: somebody still has to review that pull request.", "Deadlines do not sleep in the daytime. Come back at night."],
    ru: ["Спать можно только ночью или во время грозы", "Рано спать: пул-реквест ещё никто не посмотрел.", "Дедлайны днём не спят. Возвращайтесь ночью."]
  },
  sleep: { en: "Sleeping through the night. The tests run by themselves.", ru: "Вы спите. Тесты тем временем бегут сами." },
  morning: { en: "Good morning! Nothing has fallen over during the night. Suspicious.", ru: "Доброе утро! За ночь ничего не упало. Подозрительно." },
  inside: { en: "In the barrel: %s", ru: "В бочке: %s" },
  empty: {
    en: ["Empty. Like the backlog, in somebody's dreams.", "Nothing but a TODO from 2019.", "Empty. The estimate said there would be fish.", "Dust and two npm packages."],
    ru: ["Пусто. Прямо как бэклог, но только в мечтах.", "Внутри один TODO из 2019 года.", "Пусто. А по оценке тут должна быть рыба.", "Пыль и два npm-пакета."]
  },
  cake: {
    en: ["One slice. The rest goes to production.", "Two slices. Still within the scope.", "Three. Scope creep.", "Four. The cake is at 43 %.", "Five. Somebody should stop this deploy.", "One slice left. Nobody dares to merge it.", "The cake is a lie now."],
    ru: ["Один кусочек. Остальное уедет в прод.", "Два кусочка. Пока в рамках оценки.", "Три. Скоуп пополз.", "Четыре. Торта осталось 43 %.", "Пять. Остановите кто-нибудь этот деплой.", "Остался один кусок. Мержить его никто не решается.", "Теперь торт — это ложь."]
  },
  coffee: {
    en: ["Espresso. Speed II for twenty seconds.", "Americano. The machine has written it off the stock at once.", "Flat white. Your commits per minute are rising."],
    ru: ["Эспрессо. Скорость II на двадцать секунд.", "Американо. Автомат уже списал его с остатков.", "Флэт уайт. Коммитов в минуту стало больше."]
  }
};
// Finds in the barrels.
const FINDS = [
  { item: "item/cookie", en: "a cookie. The third-party kind", ru: "печенье. Принять все?" },
  { item: "item/emerald", en: "an emerald. Petty cash", ru: "изумруд. Заначка жителя" },
  { item: "item/baked_potato", en: "a baked potato. It hosts itself", ru: "печёная картошка. На ней и хостимся" },
  { item: "item/name_tag", en: "a name tag: final_v2_really_final", ru: "бирка «финал_2_точно_финал»" },
  { item: "item/sweet_berries", en: "sweet berries. The fox has been looking for them", ru: "сладкие ягоды. Их искала лиса" },
  { item: "item/golden_apple", en: "a golden apple. Somebody's bonus", ru: "золотое яблоко. Чья-то премия" }
];
// Blocks that only talk: [names, label, sound, lines]. A press brings the next line.
const TALKERS = [
  [/^crafting_table$/, { en: "Crafting Table", ru: "Верстак" }, "block.barrel.open", {
    en: ["Three by three. The monolith does not fit.", "Recipe for a full-stack engineer: coffee, coffee, coffee, one stick.", "No recipe for free time was found."],
    ru: ["Три на три. Монолит сюда не влезет.", "Рецепт фулстека: кофе, кофе, ещё кофе и палка.", "Рецепт свободного времени не найден."]
  }],
  [/^(furnace|blast_furnace|smoker)$/, { en: "Furnace", ru: "Печь" }, "block.furnace.fire_crackle", {
    en: ["A release is being smelted. Two sprints left.", "It burns. A perfectly normal Monday.", "Out of coal. Throwing in old documentation."],
    ru: ["Плавится релиз. Осталось два спринта.", "Горит. Обычный понедельник.", "Уголь кончился, топим старой документацией."]
  }],
  [/^anvil$/, { en: "Anvil", ru: "Наковальня" }, "block.anvil.use", {
    en: ["Too Expensive! Repairing the legacy code costs 40 levels.", "Renaming a variable: 1 level. Finding the name: 39.", "Two branches combined. The conflicts are yours."],
    ru: ["Слишком дорого! Починить легаси стоит 40 уровней.", "Переименовать переменную: 1 уровень. Придумать имя: 39.", "Две ветки соединены. Конфликты оставьте себе."]
  }],
  [/^enchanting_table$/, { en: "Enchanting Table", ru: "Стол зачарований" }, "block.enchantment_table.use", {
    en: ["Enchanted: Readability V.", "Unbreaking III. Now it survives a deploy on Friday.", "Luck II. The flaky test passes on the second run.", "Curse of Vanishing. Goodbye, unsaved changes."],
    ru: ["Наложено: Читаемость V.", "Прочность III. Теперь переживёт и деплой в пятницу.", "Удача II. Нестабильный тест пройдёт со второго раза.", "Проклятие утраты. Прощайте, несохранённые изменения."]
  }],
  [/^ender_chest$/, { en: "Ender Chest", ru: "Эндер-сундук" }, "block.ender_chest.open", {
    en: ["The same as in all the others. That is replication.", "Cloud storage, version 1.3."],
    ru: ["Внутри то же, что и в остальных. Репликация!", "Облачное хранилище, версия 1.3."]
  }],
  [/^grindstone$/, { en: "Grindstone", ru: "Точильный камень" }, "block.grindstone.use", {
    en: ["All enchantments removed. The bugs stayed.", "Skills are sharpened here. The ores are next door."],
    ru: ["Чары сняты. Баги остались.", "Здесь точат навыки. Руда рядом."]
  }],
  [/^stonecutter$/, { en: "Stonecutter", ru: "Камнерез" }, "ui.stonecutter.take_result", {
    en: ["Cuts the scope into neat little slabs.", "One epic in, eight tickets out."],
    ru: ["Аккуратно режет скоуп на плиты.", "Кладёте один эпик, получаете восемь задач."]
  }],
  [/^loom$/, { en: "Loom", ru: "Ткацкий станок" }, "ui.loom.take_result", {
    en: ["Weaves the frontend to the backend.", "The pattern is called Observer."],
    ru: ["Ткёт фронтенд к бэкенду.", "Узор называется «Наблюдатель»."]
  }],
  [/^smithing_table$/, { en: "Smithing Table", ru: "Стол кузнеца" }, "block.smithing_table.use", {
    en: ["Junior + experience + patience = middle. Netherite is optional.", "The upgrade went through. Nobody read the changelog."],
    ru: ["Джун + опыт + терпение = мидл. Незерит по желанию.", "Обновление прошло. Список изменений никто не читал."]
  }],
  [/^cartography_table$/, { en: "Cartography Table", ru: "Стол картографа" }, "ui.cartography_table.take_result", {
    en: ["The roadmap. Beyond the third quarter there be dragons."],
    ru: ["Дорожная карта. За третьим кварталом водятся драконы."]
  }],
  [/^composter$/, { en: "Composter", ru: "Компостер" }, "block.composter.fill_success", {
    en: ["Old TODOs go in. New ones grow out of them.", "Dead code makes the best soil."],
    ru: ["Сюда складывают старые TODO. Из них растут новые.", "Мёртвый код — отличное удобрение."]
  }],
  [/^cauldron$/, { en: "Cauldron", ru: "Котёл" }, "block.anvil.hit", {
    en: ["Empty. The witch works remotely.", "Nothing is brewing here. Officially."],
    ru: ["Пусто. Ведьма на удалёнке.", "Здесь ничего не варится. Официально."]
  }],
  [/^water_cauldron$/, { en: "Cauldron", ru: "Котёл" }, "item.bucket.fill", {
    en: ["Water. For putting out production.", "One sip of the data lake."],
    ru: ["Вода. Тушить прод.", "Глоток из озера данных."]
  }],
  [/^observer$/, { en: "Observer", ru: "Наблюдатель" }, "block.lever.click", {
    en: ["Watches you work. Reports changes only.", "Monitoring is up. It has seen that."],
    ru: ["Смотрит, как вы работаете. Сообщает только об изменениях.", "Мониторинг включён. Он всё видел."]
  }],
  [/^target$/, { en: "Target", ru: "Мишень" }, "entity.arrow.hit_player", {
    en: ["The goal of the quarter. Try a snowball."],
    ru: ["Цель на квартал. Попробуйте снежком."]
  }],
  [/^globe$/, { en: "Globe", ru: "Глобус" }, "item.book.page_turn", {
    en: ["Tashkent is here. UTC+5, the Wi-Fi works.", "The world is cubic. Do not listen to anybody."],
    ru: ["Ташкент вот тут. UTC+5, вайфай есть.", "Мир кубический. Никого не слушайте."]
  }]
];
const MOVES = /_(door|trapdoor|fence_gate)$/;
const NIGHT = [12542, 23459]; // when one can sleep, as in the game
const RING = 50; // ticks the bell swings

export function blocks(game) {
  const { interact, world, player, audio, gui, camera, particles, entities, touch } = game;
  const said = new Map(); // how far each of the lists has been told
  const next = (lines) => { const n = said.get(lines) ?? 0; said.set(lines, n + 1); const list = pick(lines); return list[n % list.length]; };
  const say = (lines) => gui.actionBar(Array.isArray(pick(lines)) ? next(lines) : pick(lines));
  const label = (name) => () => pick(NAMES[name]);

  // Everything the list below is about, by name, from one walk through the world.
  const FOUND = new RegExp(`${MOVES.source}|^(lever|redstone_lamp|barrel|cake|lectern|dispenser|dropper|bed_\\w+)$|${TALKERS.map(([names]) => names.source).join("|")}`);
  const found = world.find(FOUND).map(({ x, y, z, name }) => ({ at: [x, y, z], name }));
  const all = (names) => found.filter(({ name }) => names.test(name));

  // ---------- Views: the camera turns to what one has sat down to ----------

  let wanted = null; // { yaw, pitch, left }
  function lookAt([x, y, z], from = player.pos) {
    const dx = x - from.x, dy = y - from.y - 1.62, dz = z - from.z;
    wanted = { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), left: 0.6 };
  }
  game.onFrame((delta) => {
    if (!wanted) return;
    const ease = Math.min(1, delta * 9), by = player.touchActive ? player : { yaw: camera.rotation.y, pitch: camera.rotation.x };
    const yaw = by.yaw + wrap(wanted.yaw - by.yaw) * ease, pitch = by.pitch + (wanted.pitch - by.pitch) * ease;
    if (player.touchActive) { player.yaw = yaw; player.pitch = pitch; }
    camera.rotation.set(pitch, yaw, 0, "YXZ");
    if ((wanted.left -= delta) <= 0 || !player.vehicle) wanted = null;
  });
  // Somewhere to sit or lie: a step, a jump or a crouch gets up again at the place one came from.
  function settle(x, y, z, onTick) {
    const exit = player.pos.clone(), seat = exit.clone().set(x, y, z);
    if (touch.sneak) touch.setRiding(false); // a finger has latched it
    let ticks = 0, rested = false; // whoever still holds a key down has to let go first
    const vehicle = {
      seat, locked: true, exit: () => exit,
      tick({ moving, jump, sneak }) {
        ticks += 1;
        if (!moving && !jump && !sneak) rested = true; else if (rested && ticks > 5) { player.dismount(); return; }
        onTick(ticks);
      }
    };
    player.mount(vehicle);
    return vehicle;
  }

  // ---------- Doors, trapdoors, gates ----------

  // A door must not close on the visitor: then it stays as it was.
  function move(change, back) { change(); if (player.stuck()) { back(); return false; } return true; }
  for (const { id, at, ids, sound } of DOORS) {
    const set = (state) => () => ids.forEach((half) => game.setBlock(half, state));
    const use = () => {
      const open = world.dynamic.get(id).state === "open", [now, then] = open ? ["closed", "open"] : ["open", "closed"];
      if (move(set(now), set(then))) audio.play(`block.${sound}.${open ? "close" : "open"}`, { at });
    };
    for (const up of [0, 1]) interact.addBlock(at[0], at[1] + up, at[2], { label: label("door"), use });
  }
  for (const { at, name } of all(MOVES)) {
    const [x, y, z] = at;
    if (world.twinOf(x, y, z) === undefined) continue; // iron needs redstone
    const isDoor = name.endsWith("_door"), kind = isDoor ? "wooden_door" : name.endsWith("_trapdoor") ? "wooden_trapdoor" : "fence_gate";
    interact.addBlock(x, y, z, {
      label: isDoor ? label("door") : undefined,
      use() {
        const { open, half } = world.propsAt(x, y, z), parts = isDoor ? [at, [x, y + (half === "lower" ? 1 : -1), z]] : [at];
        const list = parts.filter((part) => world.twinOf(...part) !== undefined), before = list.map((part) => ({ at: part, to: world.stateAt(...part) }));
        if (move(() => game.changeBlocks(list.map((part) => ({ at: part, to: world.twinOf(...part) }))), () => game.changeBlocks(before))) audio.play(`block.${kind}.${open === "true" ? "close" : "open"}`, { at });
      }
    });
  }

  // The boards over the closed shop come off in one go, and somebody nails them back later.
  const nailed = BOARDS.map((at) => ({ at, to: world.stateAt(...at) })), wood = world.nameAt(...BOARDS[0]);
  const nail = () => {
    if (move(() => game.changeBlocks(nailed), () => game.changeBlocks(nailed.map(({ at }) => ({ at, to: null }))))) audio.blockSound(wood, "place", BOARDS[0]);
    else window.setTimeout(nail, 5000);
  };
  for (const at of BOARDS) interact.addBlock(...at, {
    label: label("boards"),
    use() {
      game.changeBlocks(nailed.map((board) => ({ at: board.at, to: null })));
      for (const [x, y, z] of BOARDS) { audio.blockSound(wood, "break", { x, y, z }); particles?.burst(`block:${wood}`, [x, y, z + 0.3], { count: 20, spread: [0.45, 0.45, 0.1] }); }
      say(TEXT.boards);
      window.setTimeout(nail, 60000);
    }
  });

  // ---------- Levers and lamps ----------

  const lamps = all(/^redstone_lamp$/).map(({ at }) => ({ at, lit: world.propsAt(...at).lit === "true" }));
  for (const { at } of all(/^lever$/)) {
    const [x, y, z] = at, { facing, powered } = world.propsAt(x, y, z), mine = lamps.filter((lamp) => Math.hypot(lamp.at[0] - x, lamp.at[1] - y, lamp.at[2] - z) < 10);
    const dead = powered === "true" && mine.every(({ lit }) => !lit); // the shop that cannot pay its bills
    let on = powered === "true";
    const light = (lit) => mine.map((lamp) => ({ at: lamp.at, to: `redstone_lamp[lit=${lit}]` }));
    interact.addBlock(x, y, z, {
      label: label("lever"),
      use() {
        on = !on;
        game.changeBlocks([{ at, to: `lever[face=wall,facing=${facing},powered=${on}]` }, ...(dead ? [] : light(on))]);
        audio.play("lever", { at, pitch: on ? 1 : 0.83 });
        if (!dead) { gui.actionBar(pick(TEXT.light)[on ? 1 : 0]); return; }
        if (!on) return;
        [[true, 0], [false, 90], [true, 260], [false, 330], [true, 520], [false, 900]].forEach(([lit, wait]) => window.setTimeout(() => game.changeBlocks(light(lit)), wait));
        window.setTimeout(() => { audio.play("fizz", { at: mine[0].at, volume: 0.6 }); particles?.burst("smoke", mine[0].at, { count: 12, spread: 0.5 }); say(TEXT.broken); }, 900);
      }
    });
  }

  // ---------- The bell ----------

  const bell = BELL.at, whole = world.stateAt(...bell);
  let swinging = 0, rung = 0, body = null, quiet = 0;
  // Its body is a piece of the block; while it swings it is a thing of its own, hanging from the beam.
  if (entities) Promise.all(["block/bell_side", "block/bell_top", "block/bell_bottom"].map((path) => entities.picture(path))).then(() => {
    entities.paint("bell body", 32, 32, (context) => {
      const sheet = entities.texture.image, from = (path, sx, sy, w, h, x, y) => { const [px, py] = entities.places[path]; context.drawImage(sheet, px + sx, py + sy, w, h, x, y, w, h); };
      for (const [size, high, at, side, top] of [[6, 7, 0, [1, 0], 1], [8, 2, 13, [0, 7], 0]]) {
        from("block/bell_top", top, top, size, size, size, at); from("block/bell_bottom", top, top, size, size, size * 2, at);
        for (let k = 0; k < 4; k += 1) from("block/bell_side", ...side, size, high, size * k, at + size);
      }
    });
    body = entities.add("prop", { feet: [bell[0], bell[1] - 0.5, bell[2]], yaw: 180, shadow: 0, range: 48 });
    body.visible = false;
    body.parts = [[[6, 7, 6], [0, 0], 3.5], [[8, 2, 8], [0, 13], 8]].map(([size, uv, down]) => Object.assign(body.hold("", { box: { skin: "bell body", size, uv } }), { down }));
  }, () => {});
  function swing(angle) {
    for (const part of body.parts) { part.at[1] = 24 - 13 + part.down * Math.cos(angle); part.at[2] = part.down * Math.sin(angle); part.turn[0] = angle; }
  }
  function ring() {
    audio.play("bell", { at: bell });
    gui.award("bell");
    if (body && !swinging) game.changeBlocks([{ at: bell, to: "bell_frame" }]);
    swinging = RING;
    if (body) { swing(0); body.visible = true; }
    if (quiet > 0) return;
    quiet = 60;
    rung += 1;
    if (rung % 2) game.say(pick(TEXT.ringer), next(TEXT.ring));
    (game.villagers ?? []).find(({ pos }) => Math.hypot(pos.x - bell[0], pos.z - bell[2]) < 12)?.say("villager_ambient", { volume: 0.6 });
  }
  interact.addBlock(...bell, { reach: 6, label: label("bell"), use: ring });
  game.on("struck", ({ name }) => { if (name === "bell" || name === "bell_frame") ring(); });
  game.onFrame((delta) => {
    quiet -= delta * 20;
    if (!swinging) return;
    swinging = Math.max(0, swinging - delta * 20);
    const t = RING - swinging;
    if (body) swing(Math.sin(t / Math.PI) / (4 + t / 3)); // the game's formula
    if (!swinging && body) { body.visible = false; game.changeBlocks([{ at: bell, to: whole }]); }
  });

  // ---------- Campfires ----------

  for (const fire of CAMPFIRES) {
    const [x, y, z] = fire;
    interact.addBlock(x, y, z, {
      label: label("campfire"),
      use() {
        const { pos } = player;
        if (player.vehicle) return;
        if (!player.onGround || Math.hypot(pos.x - x, pos.z - z) > 4.4 || Math.abs(pos.y - y) > 1.6) { say(TEXT.closer); return; }
        lookAt([x, y + 0.5, z], settle(pos.x, pos.y - 0.55, pos.z, (ticks) => {
          if (ticks % 110 === 95) say(TEXT.fire);
          if (ticks % 420 === 400) { // whoever stays gets something out of it
            game.drops?.drop({ item: "item/baked_potato" }, [x, y + 0.3, z], { velocity: [(pos.x - x) * 0.04, 0.22, (pos.z - z) * 0.04], taken: () => audio.play("eat") });
            say(TEXT.potato);
          }
        }).seat);
        audio.play("campfire", { at: fire });
        particles?.burst("lava", [x, y + 0.2, z], { count: 5, spread: 0.2 });
        say(TEXT.sat);
      }
    });
  }

  // ---------- Beds ----------

  const dark = document.createElement("div");
  dark.className = "sleep";
  document.querySelector("#hud").prepend(dark);
  let asleep = null;
  const canSleep = () => game.weather.now === "thunder" || (game.time.ticks >= NIGHT[0] && game.time.ticks <= NIGHT[1]);
  function sleep([x, y, z]) {
    if (player.vehicle) return;
    if (!canSleep()) { say(TEXT.day); return; }
    dark.classList.add("on");
    say(TEXT.sleep);
    // With the head on the pillow, looking over the blanket at the ceiling.
    const [dx, dz] = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] }[world.propsAt(x, y, z).facing], foot = world.nameAt(x, y, z).endsWith("_foot") ? 1 : 0;
    const hx = x + dx * foot, hz = z + dz * foot;
    asleep = settle(hx, y + 0.35 - 1.62, hz, (ticks) => {
      if (ticks < 70) return;
      if (game.weather.now === "thunder") game.weather.set("snow");
      game.time.set(MOMENTS.day);
      player.dismount();
      say(TEXT.morning);
      audio.play("orb");
    });
    lookAt([hx - dx * 3, y + 2, hz - dz * 3], asleep.seat);
  }
  game.on("dismounted", (vehicle) => { if (vehicle === asleep) { asleep = null; dark.classList.remove("on"); } });
  for (const { at } of all(/^bed_/)) interact.addBlock(...at, { label: label("bed"), use: () => sleep(at) });

  // ---------- Barrels ----------

  for (const { at } of all(/^barrel$/)) {
    const [x, y, z] = at, closed = world.stateAt(x, y, z), { facing } = world.propsAt(x, y, z);
    let open = false, full = Math.random() < 0.4;
    interact.addBlock(x, y, z, {
      label: label("barrel"),
      use() {
        if (open) return;
        open = true;
        game.changeBlocks([{ at, to: `barrel[facing=${facing},open=true]` }]);
        audio.play("block.barrel.open", { at });
        window.setTimeout(() => { open = false; game.changeBlocks([{ at, to: closed }]); audio.play("block.barrel.close", { at }); }, 1400);
        if (!full || !game.drops) { say(TEXT.empty); return; }
        full = false; // one find in each, and not in all of them
        const find = oneOf(FINDS), out = { up: [0, 1, 0], down: [0, -1, 0], north: [0, 0, -1], south: [0, 0, 1], west: [-1, 0, 0], east: [1, 0, 0] }[facing];
        game.drops.drop({ item: find.item }, [x + out[0] * 0.6, y + out[1] * 0.4, z + out[2] * 0.6], { velocity: [out[0] * 0.1, 0.16, out[2] * 0.1], wait: 16 });
        gui.actionBar(pick(TEXT.inside).replace("%s", pick(find)));
      }
    });
  }

  // ---------- Cakes ----------

  for (const { at } of all(/^cake$/)) {
    const [x, y, z] = at, fresh = world.stateAt(x, y, z);
    let bites = 0, back = 0;
    interact.addBlock(x, y, z, {
      label: label("cake"),
      use() {
        if (bites > 6) return;
        bites += 1;
        game.changeBlocks([{ at, to: bites > 6 ? null : `cake[bites=${bites}]` }]);
        audio.play(bites > 6 ? "entity.player.burp" : "eat", { at });
        particles?.burst("block:cake_side", [x, y, z], { count: 8, spread: 0.2 });
        gui.actionBar(pick(TEXT.cake)[bites - 1]);
        window.clearTimeout(back);
        back = window.setTimeout(() => { bites = 0; game.changeBlocks([{ at, to: fresh }]); particles?.burst("poof", at, { count: 8, spread: 0.3 }); }, 45000);
      }
    });
  }

  // ---------- The coffee machines of Ayalito ----------

  // A column of two: the dispenser with the buttons and the dropper with the cup.
  const machines = all(/^(dispenser|dropper)$/).filter(({ at: [x, y, z], name }) => world.nameAt(x, y + (name === "dropper" ? 1 : -1), z) === (name === "dropper" ? "dispenser" : "dropper") && y > 49);
  let brewing = 0;
  for (const { at: [x, y, z], name } of machines) {
    const low = name === "dropper" ? y : y - 1;
    interact.addBlock(x, y, z, {
      label: label("coffee"),
      use() {
        if (brewing > performance.now()) { audio.play("block.dispenser.fail", { at: [x, y, z] }); return; }
        brewing = performance.now() + 1500;
        audio.play("button", { at: [x, y, z] });
        audio.play("block.brewing_stand.brew", { at: [x, low, z] });
        particles?.burst("poof", [x, low + 0.3, z + 0.7], { count: 5, spread: 0.12, speed: 0.01, rise: 0.04, size: 0.6 });
        window.setTimeout(() => {
          audio.play("block.dispenser.dispense", { at: [x, low, z] });
          const serve = () => { audio.play("entity.generic.drink"); game.powers.give("speed", 20, 2); say(TEXT.coffee); };
          if (game.drops) game.drops.drop({ item: "item/cocoa_beans" }, [x, low - 0.1, z + 0.75], { velocity: [0, 0.12, 0.09], wait: 10, taken: serve }); else serve();
        }, 900);
      }
    });
  }

  // ---------- Lecterns: the contacts in the tower, a job at the stations ----------

  for (const { at } of all(/^lectern$/)) {
    const station = MINE.stations.find(({ set: [a, b] }) => at[0] >= Math.min(a[0], b[0]) - 1 && at[0] <= Math.max(a[0], b[0]) + 1 && at[2] >= Math.min(a[2], b[2]) - 1 && at[2] <= Math.max(a[2], b[2]) + 1 && Math.abs(at[1] - a[1]) < 6);
    if (at.join() !== TOWER.lectern.join() && !station) continue;
    const company = station && game.portfolio.experience[station.job].company;
    interact.addBlock(...at, {
      label: () => (station ? pick(NAMES.job).replace("%s", pick(company)) : pick(NAMES.contacts)),
      use() { audio.play("page", { at }); if (station) game.open("experience", `job-${station.job}`); else game.open("contact"); }
    });
  }

  // ---------- The ones that only talk ----------

  for (const [names, name, sound, lines] of TALKERS) {
    for (const { at } of all(names)) {
      interact.addBlock(...at, {
        label: () => pick(name),
        use() {
          const [x, y, z] = at;
          audio.play(sound, { at, pitch: between(0.95, 1.05) });
          if (names.test("enchanting_table")) particles?.burst("rune", [x, y + 1, z], { count: 24, spread: [0.7, 0.5, 0.7], speed: 0.05 });
          if (names.test("furnace")) particles?.burst("flame", [x, y, z], { count: 4, spread: 0.55 });
          if (names.test("anvil")) particles?.burst("crit", [x, y + 0.6, z], { count: 8, spread: 0.2 });
          if (names.test("water_cauldron")) particles?.burst("splash", [x, y + 0.45, z], { count: 12, spread: 0.25 });
          if (names.test("composter")) particles?.burst("glint", [x, y + 0.6, z], { count: 8, spread: 0.35 });
          say(lines);
        }
      });
    }
  }
  game.blocks = { ring, get swinging() { return swinging > 0; } };
}
