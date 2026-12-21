// What answers to a click and has no file of its own: doors, trapdoors and gates, levers with their lamps, the
// bell, campfires to sit by, beds to sleep in, barrels, cakes, coffee machines, the popcorn machine of the cinema, and the
// workbenches of the game, each with something to say. The ores of the forge are in forge.js, note blocks and jukeboxes in noteblocks.js.
import { pick } from "../lang.js";
import { between, oneOf, wrap } from "../mobs.js";
import { BELL, BOARDS, CAMPFIRES, DOORS, MINE, TOWER, stationOf } from "../places.js";
import { MOMENTS } from "./daytime.js";

const NAMES = {
  door: { en: "Door", ru: "Дверь" }, boards: { en: "Boarded Up", ru: "Заколочено" }, lever: { en: "Lever", ru: "Рычаг" }, bell: { en: "Bell", ru: "Колокол" }, campfire: { en: "Campfire", ru: "Костёр" },
  bed: { en: "Bed", ru: "Кровать" }, barrel: { en: "Barrel", ru: "Бочка" }, cake: { en: "Cake", ru: "Торт" }, coffee: { en: "Coffee Machine", ru: "Кофейный автомат" }, popcorn: { en: "Popcorn Machine", ru: "Аппарат для попкорна" }, drum: { en: "Drum", ru: "Барабан" },
  contacts: { en: "Open Contacts", ru: "Открыть контакты" }, job: { en: "Read about %s", ru: "Подробнее: %s" }
};
const TEXT = {
  boards: { en: "The boards are off, you can go in. Kartext itself is on hold.", ru: "Доски сняты, можно войти. Сам Kartext пока на паузе." },
  closer: { en: "Come closer to the fire", ru: "Подойдите к огню поближе" },
  sat: { en: "You're sitting by the fire. To get up, just walk.", ru: "Вы сели у костра. Чтобы встать, просто идите." },
  fire: null,
  potato: { en: "The potato is done. Take it while it's hot.", ru: "Картошка испеклась. Берите, пока горячая." },
  light: { en: ["Lights off", "Lights on"], ru: ["Свет выключен", "Свет включён"] },
  broken: null,
  ringer: { en: "Sleepy villager", ru: "Сонный житель" },
  ring: {
    en: ["Hrmm! Who's ringing that bell?", "Hrmm! What, another raid?", "Hrmm... Five more minutes.", "Hrmm! All right, I'm up. Stop ringing."],
    ru: ["Хрм! Кто звонит?", "Хрм! Что, опять рейд?", "Хрм... Ещё пять минут.", "Хрм! Всё, встаю, не звоните."]
  },
  // The first line is the game's own.
  day: {
    en: ["You can sleep only at night or during thunderstorms", "Type /time set night in the chat to make it night"],
    ru: ["Спать можно только ночью или во время грозы", "Напишите в чат /time set night, и настанет ночь"]
  },
  sleep: { en: "Good night.", ru: "Спокойной ночи." },
  morning: { en: "Good morning!", ru: "Доброе утро!" },
  inside: { en: "In the barrel: %s", ru: "В бочке: %s" },
  empty: {
    en: ["Empty."],
    ru: ["Пусто."]
  },
  cake: {
    en: ["", "", "", "", "", "", ""],
    ru: ["", "", "", "", "", "", ""]
  },
  coffee: {
    en: ["Espresso: Speed II, 0:20", "Americano: Speed II, 0:20", "Flat white: Speed II, 0:20"],
    ru: ["Эспрессо: Скорость II, 0:20", "Американо: Скорость II, 0:20", "Флэт уайт: Скорость II, 0:20"]
  },
  popcorn: {
    en: ["Popcorn, still warm.", "Salted popcorn.", "Caramel popcorn."],
    ru: ["Попкорн, ещё тёплый.", "Солёный попкорн.", "Попкорн в карамели."]
  }
};
// Finds in the barrels.
const FINDS = [
  { item: "item/cookie", en: "a cookie", ru: "печенье" },
  { item: "item/emerald", en: "an emerald", ru: "изумруд" },
  { item: "item/baked_potato", en: "a baked potato", ru: "печёная картошка" },
  { item: "item/name_tag", en: "a name tag", ru: "бирка" },
  { item: "item/sweet_berries", en: "sweet berries", ru: "сладкие ягоды" },
  { item: "item/golden_apple", en: "a golden apple", ru: "золотое яблоко" }
];
// Blocks that only talk: [names, label, sound, lines]. A press brings the next line.
const TALKERS = [
  [/^crafting_table$/, { en: "Crafting Table", ru: "Верстак" }, "block.barrel.open", null],
  [/^(furnace|blast_furnace|smoker)$/, { en: "Furnace", ru: "Печь" }, "block.furnace.fire_crackle", null],
  [/^anvil$/, { en: "Anvil", ru: "Наковальня" }, "block.anvil.use", {
    en: ["Too Expensive!"],
    ru: ["Слишком дорого!"]
  }],
  [/^enchanting_table$/, { en: "Enchanting Table", ru: "Стол зачарований" }, "block.enchantment_table.use", {
    en: ["Unbreaking I again."],
    ru: ["Опять Прочность I."]
  }],
  [/^ender_chest$/, { en: "Ender Chest", ru: "Эндер-сундук" }, "block.ender_chest.open", null],
  [/^grindstone$/, { en: "Grindstone", ru: "Точильный камень" }, "block.grindstone.use", null],
  [/^stonecutter$/, { en: "Stonecutter", ru: "Камнерез" }, "ui.stonecutter.take_result", null],
  [/^loom$/, { en: "Loom", ru: "Ткацкий станок" }, "ui.loom.take_result", null],
  [/^smithing_table$/, { en: "Smithing Table", ru: "Стол кузнеца" }, "block.smithing_table.use", null],
  [/^cartography_table$/, { en: "Cartography Table", ru: "Стол картографа" }, "ui.cartography_table.take_result", null],
  [/^composter$/, { en: "Composter", ru: "Компостер" }, "block.composter.fill_success", null],
  [/^cauldron$/, { en: "Cauldron", ru: "Котёл" }, "block.anvil.hit", null],
  [/^water_cauldron$/, { en: "Cauldron", ru: "Котёл" }, "item.bucket.fill", null],
  [/^observer$/, { en: "Observer", ru: "Наблюдатель" }, "block.lever.click", null],
  [/^target$/, { en: "Target", ru: "Мишень" }, "entity.arrow.hit_player", {
    en: ["Try to hit it with a snowball."],
    ru: ["Попробуйте попасть снежком."]
  }],
  [/^globe$/, { en: "Globe", ru: "Глобус" }, "item.book.page_turn", {
    en: ["This is Tashkent, where I'm from."],
    ru: ["Вот тут Ташкент, я отсюда."]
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
  const FOUND = new RegExp(`${MOVES.source}|^(lever|redstone_lamp|barrel|cake|lectern|wa_taiko|wa_vending_\\w+|bed_\\w+)$|${TALKERS.map(([names]) => names.source).join("|")}`);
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
    asleep.hide = true; // the body is not shown lying in bed (src/features/view.js)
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

  // ---------- The big drum of the dojo ----------

  for (const { at } of all(/^wa_taiko$/)) {
    const [x, y, z] = at, [dx, dz] = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] }[world.propsAt(x, y, z)?.facing ?? "south"];
    const strike = () => {
      const head = [x + dx * 0.6, y + 0.4, z + dz * 0.6];
      audio.note("basedrum", 3, head, 1.4); audio.note("didgeridoo", 0, head, 0.35); // the skin and the hollow behind it
      particles?.burst("note", [head[0], y + 1.2, head[2]], { count: 1, spread: 0.3 });
    };
    for (const up of [0, 1]) interact.addBlock(x, y + up, z, { label: label("drum"), use: strike });
    game.on("struck", ({ name }) => { if (name === "wa_taiko") strike(); });
  }

  // ---------- The coffee machines of Ayalito, the popcorn machine of the cinema ----------

  // A column of two, as they stand in the streets of Japan: the cans behind glass above, the flap below. What they give comes
  // out of their front, whichever way they look.
  const machines = all(/^wa_vending_\w+_(top|low)$/);
  let brewing = 0;
  for (const { at: [x, y, z], name } of machines) {
    const low = name.endsWith("_low") ? y : y - 1, popcorn = name.startsWith("wa_vending_popcorn_");
    const [dx, dz] = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] }[world.propsAt(x, low, z)?.facing ?? "south"];
    const front = (ahead, up) => [x + dx * ahead, low + up, z + dz * ahead];
    interact.addBlock(x, y, z, {
      label: label(popcorn ? "popcorn" : "coffee"),
      use() {
        if (brewing > performance.now()) { audio.play("block.dispenser.fail", { at: [x, y, z] }); return; }
        brewing = performance.now() + 1500;
        audio.play("button", { at: [x, y, z] });
        if (popcorn) { // the corn pops behind the glass, and a few of it jumps out
          for (let i = 0; i < 7; i += 1) window.setTimeout(() => audio.play(i % 2 ? "block.lava.pop" : "block.bubble_column.bubble_pop", { at: front(0.4, 1.3) }), 120 + i * between(90, 160));
          particles?.burst("poof", front(0.5, 1.4), { count: 4, spread: 0.15, speed: 0.01, rise: 0.03, size: 0.5 });
          let told = false;
          const eat = () => { if (told) return; told = true; audio.play("eat"); say(TEXT.popcorn); };
          window.setTimeout(() => ["white_wool", "white_wool", "yellow_wool"].forEach((block, i) => {
            if (game.drops) game.drops.drop({ block }, front(0.7, 1.2), { velocity: [dx * 0.08 + between(-0.03, 0.03), 0.16 + i * 0.03, dz * 0.08 + between(-0.03, 0.03)], wait: 10, taken: eat }); else eat();
          }), 900);
          return;
        }
        audio.play("block.brewing_stand.brew", { at: [x, low, z] });
        particles?.burst("poof", front(0.7, 0.3), { count: 5, spread: 0.12, speed: 0.01, rise: 0.04, size: 0.6 });
        window.setTimeout(() => {
          audio.play("block.dispenser.dispense", { at: [x, low, z] });
          const serve = () => { audio.play("entity.generic.drink"); game.powers.give("speed", 20, 2); say(TEXT.coffee); };
          if (game.drops) game.drops.drop({ item: "item/cocoa_beans" }, front(0.75, -0.1), { velocity: [dx * 0.09, 0.12, dz * 0.09], wait: 10, taken: serve }); else serve();
        }, 900);
      }
    });
  }

  // ---------- Lecterns: the contacts in the tower, a job at the stations ----------

  for (const { at } of all(/^lectern$/)) {
    const station = MINE.stations.find(({ set: [a, b] }) => at[0] >= Math.min(a[0], b[0]) - 1 && at[0] <= Math.max(a[0], b[0]) + 1 && at[2] >= Math.min(a[2], b[2]) - 1 && at[2] <= Math.max(a[2], b[2]) + 1 && Math.abs(at[1] - a[1]) < 6);
    if (at.join() !== TOWER.lectern.join() && !station) continue;
    const told = station && stationOf(game.portfolio, station);
    interact.addBlock(...at, {
      label: () => (station ? pick(NAMES.job).replace("%s", pick(told.company)) : pick(NAMES.contacts)),
      use() { audio.play("page", { at }); if (told) game.open(...told.page); else game.open("contact"); }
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
  game.bell = { ring, get swinging() { return swinging > 0; } };
}
