// Small things everybody who played remembers: a hole straight down, a farm of three by three, a rainbow sheep,
// a button nobody should press. work/map/80-nostalgia.mjs builds them, places.MEMORIES says where they are.
// Every one answers to a click, and whatever flies apart comes back.
import { pick } from "../lang.js";
import { between } from "../mobs.js";
import { MEMORIES as M } from "../places.js";
import { mark, progress } from "../progress.js";
import { chestSkin } from "./presents.js";

const TEXT = {
  found: { en: "Memories: %n of %m", ru: "Воспоминания: %n из %m" },
  all: { en: "You remember everything. You had a happy childhood, or a very patient computer.", ru: "Вы вспомнили всё. У вас было счастливое детство или очень терпеливый компьютер." },

  holeLabel: { en: "A Hole", ru: "Яма" },
  holeSign: { en: ["Never dig", "straight down", "(I did)"], ru: ["Никогда не копай", "под себя", "(я копал)"] },
  holeLow: { en: ["We told you", "Ladder: free"], ru: ["Ну мы же", "писали"] },
  holeClick: { en: ["Rule number one. It is written in lava.", "Rule number two: never dig straight up either."], ru: ["Правило номер один. Написано лавой.", "Правило номер два: вверх под собой тоже не копай."] },

  generator: { en: "Cobblestone Generator", ru: "Генератор булыжника" },
  cobble: {
    en: ["%n. Enough for a house in, let me see, an hour.", "%n. The lava is hot, the pickaxe is blunt, life is good.", "%n. Passive income, age eleven."],
    ru: ["%n. На дом хватит примерно через час.", "%n. Лава греет, кирка тупится, жизнь прекрасна.", "%n. Первый пассивный доход в жизни."]
  },
  stack: { en: "64! A full stack. A fullstack developer, if you like.", ru: "64! Полный стак. Вот так и становятся фулстеком." },

  wheat: { en: "Wheat", ru: "Пшеница" },
  harvest: { en: ["Three of these make bread. Eight fields make breakfast.", "Planted again. Please do not jump on the beds."], ru: ["Из трёх будет хлеб. Из восьми грядок — завтрак.", "Засеяно снова. По грядкам просьба не прыгать."] },
  young: { en: "Not ripe yet. Patience, farmer.", ru: "Ещё не созрело. Терпение, фермер." },

  cake: { en: "Cake", ru: "Торт" },
  cakeSign: { en: ["This cake", "is not a lie"], ru: ["Этот тортик —", "не ложь"] },
  slices: {
    en: ["It is real. It is moist.", "Still not a lie.", "Third slice. The experiment goes well.", "The testing is over. Have another.", "Nobody is watching. Almost nobody.", "One slice left for science.", "It was not a lie. Now it is a memory."],
    ru: ["Настоящий. И сочный.", "Всё ещё не ложь.", "Третий кусок. Эксперимент идёт успешно.", "Испытания окончены, ешьте спокойно.", "Никто не смотрит. Почти никто.", "Остался один кусок. Для науки.", "Тортик не был ложью. Теперь он воспоминание."]
  },

  jeb: { en: ["Named with a name tag. The tag knew some CSS.", "Wool of the colour of the moment. The moment was short."], ru: ["Назвали биркой, а бирка знала CSS.", "Шерсть модного цвета. Мода уже сменилась."] },
  dinnerbone: { en: ["position: relative; transform: rotate(180deg).", "From down there everything else is upside down.", "Laid an egg. Gravity is thinking about it."], ru: ["transform: rotate(180deg), и никто не откатил.", "Это не она вверх ногами, это вы.", "Снесла яйцо. Гравитация думает, что с ним делать."] },
  toastName: { en: "Toast", ru: "Тост" },
  toast: { en: ["The softest toast there is. Not for breakfast.", "Somebody lost him once, so now he is in the game for good."], ru: ["Самый мягкий тост. К завтраку не подавать.", "Когда-то он потерялся, и поэтому теперь живёт в игре всегда."] },
  pig: { en: "Saddled Pig", ru: "Свинья под седлом" },
  ride: { en: ["Off we go. Where to is up to the pig.", "Steering needs a carrot on a stick. There is no carrot.", "Faster than the bus. No, it is not."], ru: ["Поехали. Куда, решает свинья.", "Рулят удочкой с морковкой. Морковку уже съели.", "Быстрее, чем на маршрутке. Нет, не быстрее."] },

  booth: { en: "Occupied", ru: "Занято" },
  boothDoor: { en: "Door", ru: "Дверь" },
  creeper: { en: "Creeper", ru: "Крипер" },
  sorry: { en: ["Ssssorry...", "Ssssomebody's in here!", "Clossse the door, pleassse."], ru: ["Ссссорри...", "Сссовсем сстыд потеряли?", "Дверь сссзади прикройте."] },

  tnt: { en: "TNT", ru: "Динамит" },
  button: { en: "Do Not Press", ru: "Не нажимать" },
  tntSign: { en: ["DO NOT", "PRESS"], ru: ["НЕ", "НАЖИМАТЬ"] },
  pressed: { en: ["Who could have resisted.", "You have four seconds to become somebody else's problem.", "It said do not press. In capitals."], ru: ["Никто бы не удержался.", "Четыре секунды, чтобы стать чужой проблемой.", "Написано же: не нажимать. Большими буквами."] },
  restored: { en: "Restored from a backup. You do have backups, right?", ru: "Восстановлено из бэкапа. У вас же есть бэкапы?" },

  chest: { en: "Chest", ru: "Сундук" },
  flesh: { en: ["Rotten Flesh x1. A night well spent.", "Still one piece of rotten flesh. The wolf did not want it either."], ru: ["Гнилая плоть, 1 шт. Ночь прошла не зря.", "Всё та же гнилая плоть. Её даже волк не взял."] },

  log: { en: "A Forgotten Log", ru: "Забытое бревно" },
  chopped: { en: ["Finally. It has been hanging there since 2011.", "And somebody puts it back every time."], ru: ["Ну наконец-то. Висело с 2011 года.", "И ведь кто-то каждый раз вешает обратно."] },

  diamond: { en: "Block of Diamond", ru: "Алмазный блок" },
  burnt: { en: ["Into the lava. Of course it fell into the lava.", "Nine diamonds. A moment of silence, please.", "First cover the lava with cobblestone. Then the diamonds. Then."], ru: ["В лаву. Конечно же, в лаву.", "Девять алмазов. Минута молчания.", "Сначала засыпать лаву булыжником, потом алмазы. Сначала. Засыпать."] },

  dirt: { en: "Suspicious Dirt", ru: "Подозрительная земля" },
  torch: { en: "The Last Torch", ru: "Последний факел" },
  night: { en: ["Somebody sat here until sunrise. Ten minutes that took an hour.", "No wood, no coal, no door. Survived anyway."], ru: ["Тут кто-то сидел до рассвета. Десять минут тянулись целый час.", "Ни дерева, ни угля, ни двери. А ночь пережил."] },
  dark: { en: "Out it goes. And behind the wall somebody groans.", ru: "Погас. И сразу за стеной кто-то застонал." },

  notchTag: { en: "Notch was here", ru: "Здесь был Нотч" },
  apple: { en: ["An apple. He always had one with him.", "Another apple. Keeps the creeper away."], ru: ["Яблоко. У него всегда было с собой.", "Ещё яблоко. Кто яблоко в день съедает, у того криперов не бывает."] },

  bed: { en: "Bed", ru: "Кровать" },
  boom: { en: ["One does not sleep on netherrack.", "Good morning! The bed is now a cloud of feathers.", "[Intentional Game Design]"], ru: ["На адском камне не спят.", "С добрым утром! Кровать теперь облако перьев.", "[Так задумано разработчиками]"] },

  disc: { en: "Put on disc 11", ru: "Поставить пластинку 11" },
  stopDisc: { en: "Take out disc 11", ru: "Достать пластинку 11" },
  playing: { en: "Now Playing: 11 (cracked)", ru: "Сейчас играет: 11 (треснутая)" },
  silence: { en: "It ends in the middle. It always did.", ru: "Обрывается на полуслове. Как всегда." },

  pillar: { en: "Dirt Pillar", ru: "Столб из земли" },
  floating: { en: ["The rest stays up. Nobody ever asked why.", "Climbed up to look for home. Forgot how to get down."], ru: ["Остальное висит. И ни у кого никаких вопросов.", "Залез посмотреть, где дом. А слезать не подумал."] }
};
// The wool of the game, in the order of its own list; jeb_ goes through it, 25 ticks for each.
const DYES = [0xe9ecec, 0xf07613, 0xbd44b3, 0x3aafd9, 0xf8c527, 0x70b919, 0xed8dac, 0x3e4447, 0x8e8e86, 0x158991, 0x792aac, 0x35399d, 0x724728, 0x546d1b, 0xa12722, 0x141519];
const WOOL = ["white_wool", "orange_wool", "magenta_wool", "light_blue_wool", "yellow_wool", "lime_wool", "pink_wool", "gray_wool", "light_gray_wool", "cyan_wool", "purple_wool", "blue_wool", "brown_wool", "green_wool", "red_wool", "black_wool"];
// What flies when a block bursts, for the kinds that stand around the dynamite.
const CRUMBS = { tnt: "block:tnt_side", cobblestone: "block:cobblestone", mossy_cobblestone: "block:mossy_cobblestone", oak_planks: "block:oak_planks", barrel: "block:barrel_side", grass_block: "block:dirt", dirt: "block:dirt", diamond_block: "block:diamond_block", oak_log: "block:oak_log", wheat: "block:wheat_stage7", notice_sign: "block:spruce_planks" };
const FUSE = 80; // ticks, as in the game
const CALM = window.matchMedia("(prefers-reduced-motion: reduce)");
const COUNT = Object.keys(M).length;

export function memories(game) {
  const { interact, world, player, audio, gui, particles, entities, mobs, signs } = game;
  if (!entities || !mobs) return;
  const told = new Map();
  // The lines of a thing one after the other.
  const say = (lines, n) => {
    const list = pick(lines);
    if (!Array.isArray(list)) { gui.actionBar(list.replace("%n", n)); return; }
    const i = told.get(lines) ?? 0;
    told.set(lines, i + 1);
    gui.actionBar(list[i % list.length].replace("%n", n));
  };
  const label = (text) => () => pick(text);
  function remember(id) {
    if (!mark("memories", id)) return;
    gui.chat(pick(TEXT.found).replace("%n", progress.memories.length).replace("%m", COUNT));
    if (progress.memories.length < COUNT) return;
    gui.chat(pick(TEXT.all));
    gui.award("memories");
  }
  const burst = (kind, at, options) => particles?.burst(kind, at, options);
  // Whether the visitor stands where a block wants to be.
  const occupied = ([x, y, z]) => { const { pos } = player; return Math.abs(pos.x - x) < 0.82 && Math.abs(pos.z - z) < 0.82 && pos.y < y + 0.49 && pos.y + 1.8 > y - 0.5; };
  // With a block goes the snow on it. From the top down, so that the light gets in.
  const withSnow = (list) => list.concat(list.map(({ at: [x, y, z] }) => [x, y + 1, z]).filter((at) => world.nameAt(...at) === "snow" && !list.some((one) => one.at.join() === at.join())).map((at) => ({ at, to: world.stateAt(...at), name: "snow" })))
    .sort((a, b) => b.at[1] - a.at[1]);
  const gone = (list) => game.changeBlocks(list.map(({ at }) => ({ at, to: null })));
  // Puts blocks back, waiting for a visitor who is in the way.
  function putBack(list, then) {
    if (list.some(({ at }) => occupied(at))) { window.setTimeout(putBack, 400, list, then); return; }
    game.changeBlocks(list);
    then?.();
  }
  // Breaks a block; it is back after `back` seconds. drop: { item } or { block }, what hops out of it.
  const broken = new Set();
  function breaks(at, { drop, back = 6, options, then } = {}) {
    const key = at.join(), name = world.nameAt(...at);
    if (broken.has(key) || !name) return false;
    const lost = withSnow([{ at, to: world.stateAt(...at) }]);
    broken.add(key);
    audio.blockSound(name, "break", at);
    burst(CRUMBS[name] ?? "block:dirt", at, { count: 22, spread: 0.45 });
    gone(lost);
    if (drop) game.drops?.drop(drop, [at[0], at[1] - 0.2, at[2]], options);
    if (back) window.setTimeout(() => putBack(lost, () => { broken.delete(key); audio.blockSound(name, "place", at); then?.(); }), back * 1000);
    return true;
  }
  const board = ([x, y, z, side], lines, colors = ["#ffe27a", "#ffffff", "#b8c4d8"]) => signs?.write({
    at: [x, y + 0.33, z], width: 1, height: 0.5, off: 0.052, pad: 0.015, yaw: { south: 0, west: 90, north: 180, east: 270 }[side],
    lines: () => pick(lines).map((text, i) => ({ text, color: colors[i] }))
  });
  const readable = (sign, id, name, lines) => interact.addBlock(...sign.slice(0, 3), { label: label(name), use() { audio.play("click", { volume: 0.4, pitch: 0.8 }); say(lines); remember(id); } });

  hole(); generator(); field(); cake(); farm(); booth(); tnt(); chest(); tree(); diamond(); night(); notch(); bed(); disc(); pillar();

  // ---------- Blocks ----------

  function hole() {
    const { sign, bottom: [x, y, z] } = M.hole;
    board(sign, TEXT.holeSign, ["#ff7a5c", "#ff7a5c", "#b8c4d8"]);
    signs?.write({ at: [x, y + 1.1, z - 0.5], width: 0.9, height: 0.45, yaw: 0, pad: 0.02, lines: () => pick(TEXT.holeLow).map((text) => ({ text, color: "#ffb04a" })) });
    readable(sign, "hole", TEXT.holeLabel, TEXT.holeClick);
    // Whoever tries it out remembers it, too.
    game.on("landed", () => { const { pos } = player; if (Math.hypot(pos.x - x, pos.z - z) < 0.6 && Math.abs(pos.y - y) < 1.2) remember("hole"); });
  }

  function generator() {
    const { cobble: at, lava } = M.generator, [x, y, z] = at;
    let mined = 0, growing = false;
    interact.addBlock(...at, {
      label: label(TEXT.generator),
      use() {
        if (growing) return;
        growing = true;
        breaks(at, { drop: { block: "cobblestone" }, back: 0 });
        mined += 1;
        say(mined % 64 ? TEXT.cobble : TEXT.stack, mined);
        remember("generator");
        // The lava meets the water: a hiss, a cloud, and there is the next one.
        window.setTimeout(() => { audio.play("block.lava.extinguish", { at, volume: 0.5, pitch: 1.6 }); burst("large_smoke", [x, y + 0.6, z], { count: 8, spread: [0.4, 0.1, 0.4] }); }, 620);
        window.setTimeout(() => putBack([{ at, to: "cobblestone" }], () => { growing = false; broken.delete(at.join()); }), 700);
      }
    });
    interact.addBlock(...lava, { label: label(TEXT.generator), use() { burst("lava", [lava[0], lava[1] + 0.4, lava[2]], { count: 4 }); audio.play("lava_pop", { at: lava }); } });
  }

  function field() {
    const { from: [x0, y, z0], to: [x1, , z1], hoe: [hx, hy, hz] } = M.field;
    // The hoe is left leaning on a log, as if somebody was called to dinner.
    const tool = entities.add("prop", { feet: [hx, hy, hz], yaw: 60, shadow: 0, range: 40 });
    tool.hold("", { item: "item/iron_hoe", at: [0, 17, 0], turn: [0, 0, -0.35], size: 0.85 });
    for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) {
      const at = [x, y, z];
      if (world.nameAt(...at) !== "wheat") continue;
      let stage = 7, growth = 0;
      const grow = () => {
        stage += stage === 6 ? 1 : 2;
        game.changeBlocks([{ at, to: `wheat[age=${stage}]` }]);
        if (stage < 7) growth = window.setTimeout(grow, between(2500, 5000)); else burst("glint", at, { count: 4, spread: 0.4 });
      };
      interact.addBlock(...at, {
        label: label(TEXT.wheat),
        use() {
          if (stage < 7) { say(TEXT.young); burst("glint", at, { count: 2, spread: 0.3 }); return; }
          stage = 0;
          audio.play("block.crop.break", { at }); audio.play("item.crop.plant", { at, when: 0 });
          burst("block:wheat_stage7", at, { count: 18, spread: 0.4 });
          game.drops?.drop({ item: "item/wheat" }, [x, y - 0.3, z]);
          game.drops?.drop({ item: "item/wheat_seeds" }, [x, y - 0.3, z]);
          game.changeBlocks([{ at, to: "wheat[age=0]" }]);
          window.clearTimeout(growth); growth = window.setTimeout(grow, between(3500, 6000));
          say(TEXT.harvest); remember("field");
        }
      });
    }
  }

  function cake() {
    const { at, sign } = M.cake, fresh = world.stateAt(...at);
    let bites = 0, back = 0;
    board(sign, TEXT.cakeSign);
    const bite = () => {
      if (bites > 6) return;
      bites += 1;
      game.changeBlocks([{ at, to: bites > 6 ? null : `cake[bites=${bites}]` }]);
      audio.play(bites > 6 ? "entity.player.burp" : "eat", { at });
      burst("block:cake_side", at, { count: 8, spread: 0.2 });
      gui.actionBar(pick(TEXT.slices)[bites - 1]);
      remember("cake");
      window.clearTimeout(back);
      back = window.setTimeout(() => { bites = 0; game.changeBlocks([{ at, to: fresh }]); burst("poof", at, { count: 8, spread: 0.3 }); }, 30000);
    };
    interact.addBlock(...at, { label: label(TEXT.cake), use: bite });
    interact.addBlock(...sign.slice(0, 3), { label: label(TEXT.cake), use: bite });
  }

  function chest() {
    const { at, yaw } = M.chest, [x, y, z] = at;
    game.changeBlocks([{ at, to: "chest" }]);
    const body = entities.add("chest", { feet: [x, y - 0.5, z], yaw, range: 48 });
    body.visible = false;
    chestSkin(game, "entity/chest/normal").then((skin) => { body.skin = skin; body.visible = true; });
    let open = 0;
    interact.addBlock(x, y, z, {
      label: label(TEXT.chest),
      use() {
        if (open > 0) return;
        open = 3.2;
        audio.play("chest_open", { at });
        const meat = entities.add("prop", { feet: [x, y + 0.2, z], shadow: 0, range: 30 });
        meat.hold("", { item: "item/rotten_flesh", at: [0, 20, 0], size: 0.6 });
        let t = 0;
        meat.think = (delta) => { t += delta; meat.pos.y = y + 0.1 + Math.min(1, t * 2) * 0.5 + Math.sin(t * 3) * 0.03; meat.yaw = t * 1.6; if (t > 2.8) meat.remove(); };
        say(TEXT.flesh); remember("chest");
      }
    });
    game.onFrame((delta) => {
      if (open > 0 && (open -= delta) <= 0) audio.play("chest_close", { at });
      const want = open > 0 ? 1 : 0;
      if (body.open !== want) body.open = want > (body.open ?? 0) ? Math.min(1, (body.open ?? 0) + delta * 2) : Math.max(0, (body.open ?? 0) - delta * 2);
    });
  }

  function tree() {
    interact.addBlock(...M.tree, { reach: 6, label: label(TEXT.log), use() { if (breaks(M.tree, { drop: { item: "item/stick" }, back: 12 })) { say(TEXT.chopped); remember("tree"); } } });
  }

  function diamond() {
    const at = M.diamond, [x, y, z] = at;
    let busy = false;
    interact.addBlock(...at, {
      reach: 7, label: label(TEXT.diamond),
      use() {
        if (busy) return;
        busy = true;
        breaks(at, { back: 11, then: () => { busy = false; burst("glint", at, { count: 12, spread: 0.6 }); } });
        // Out it hops, up, over the edge, and down.
        const gem = entities.add("prop", { feet: [x, y, z], shadow: 0, range: 40 });
        gem.hold("", { item: "item/diamond", at: [0, 20, 0], size: 0.6 });
        const a = Math.atan2(player.pos.z - z, player.pos.x - x), way = { x: Math.cos(a), z: Math.sin(a) };
        let t = 0;
        gem.think = (delta) => {
          t += delta;
          gem.pos.set(x + way.x * t * 1.15, y + 0.1 + 2.4 * t - 3.1 * t * t, z + way.z * t * 1.15);
          gem.yaw = t * 5;
          if (gem.pos.y > y - 0.75) return;
          const here = gem.pos.toArray();
          gem.remove();
          audio.play("block.fire.extinguish", { at: here, pitch: 1.2 });
          burst("large_smoke", here, { count: 8, spread: 0.15 }); burst("lava", here, { count: 5, spread: 0.1 });
          say(TEXT.burnt); remember("diamond");
        };
      }
    });
  }

  function night() {
    const { dirt, torch } = M.night, [x, y, z] = torch, burning = world.stateAt(...torch);
    interact.addBlock(...dirt, { label: label(TEXT.dirt), use() { if (breaks(dirt, { drop: { block: "dirt" }, back: 14 })) { say(TEXT.night); remember("night"); } } });
    let out = false;
    interact.addBlock(...torch, {
      label: label(TEXT.torch),
      use() {
        if (out) return;
        out = true;
        game.changeBlocks([{ at: torch, to: null }]);
        audio.play("block.fire.extinguish", { at: torch, volume: 0.5, pitch: 1.4 });
        burst("smoke", [x + 0.3, y + 0.2, z], { count: 8, spread: 0.08 });
        say(TEXT.dark); remember("night");
        window.setTimeout(() => audio.play("entity.zombie.ambient", { at: [x + 5, y, z + 2], volume: 0.5, pitch: 0.8 }), 900);
        window.setTimeout(() => putBack([{ at: torch, to: burning }], () => { out = false; audio.play("flintandsteel_use", { at: torch, volume: 0.6 }); burst("flame", [x + 0.2, y + 0.2, z], { count: 5, spread: 0.06 }); }), 3600);
      }
    });
  }

  function notch() {
    const [x, y, z] = M.notch, tag = entities.add("prop", { feet: [x, y + 0.5, z], yaw: 25, shadow: 0.2, range: 40 });
    tag.hold("", { item: "item/name_tag", at: [0, 23.4, 0], turn: [Math.PI / 2, 0, 0], size: 0.7 });
    game.reader.addTag(tag.object, 0.75, TEXT.notchTag, { range: 7 });
    let rest = 0;
    interact.addTarget({
      at: [x, y, z], size: [1.05, 1.7, 1.05], offset: [0, 0.3, 0], reach: 5, label: label(TEXT.notchTag),
      use() {
        if (performance.now() < rest) return;
        rest = performance.now() + 900;
        game.drops?.drop({ item: "item/apple" }, [x, y + 0.6, z], { velocity: [between(-0.05, 0.05), 0.24, between(-0.05, 0.05)], wait: 22, taken: () => audio.play("eat") });
        audio.play("pickup", { at: M.notch, volume: 0.5, pitch: 0.8 });
        say(TEXT.apple); remember("notch");
      }
    });
  }

  function pillar() {
    const { from: [x, y0, z], to: [, y1] } = M.pillar;
    for (let y = y0; y <= y1; y += 1) interact.addBlock(x, y, z, { label: label(TEXT.pillar), use() { if (breaks([x, y, z], { drop: { block: "dirt" }, back: 8 })) { say(TEXT.floating); remember("pillar"); } } });
  }

  // ---------- Things that go off ----------

  function explosion([x, y, z], strength = 1) {
    audio.play("explode", { at: [x, y, z], volume: 0.9 * strength });
    burst("explosion", [x, y + 0.3, z], { count: Math.round(10 * strength), spread: 1.1 * strength });
    burst("flash", [x, y + 0.3, z]);
    game.emit("bang", { x, y, z });
    const { pos } = player, dx = pos.x - x, dz = pos.z - z, far = Math.hypot(dx, dz);
    if (far > 4.5 || Math.abs(pos.y - y) > 4 || player.vehicle || CALM.matches) return;
    const push = 0.34 * (1 - far / 5) * strength; // a hop, nobody flies off the island
    player.vel.x += (dx / (far || 1)) * push; player.vel.z += (dz / (far || 1)) * push; player.vel.y = Math.max(player.vel.y, 0.3 * strength);
  }

  function tnt() {
    const { at, button, sign } = M.tnt, [x, y, z] = at, idle = world.stateAt(...button);
    const text = board(sign, TEXT.tntSign, ["#ff5a4a", "#ff5a4a"]);
    const primed = entities.add("prop", { feet: [x, y - 0.5, z], shadow: 0, range: 60 });
    primed.visible = false;
    entities.blockSkin("primed tnt", { top: "block/tnt_top", side: "block/tnt_side", bottom: "block/tnt_bottom" }).then((skin) => primed.hold("", { box: { skin, size: [16, 16, 16], uv: [0, 0], faces: [16, 16, 16] }, at: [0, 16, 0] }));
    let fuse = 0;
    function press() {
      if (fuse || text?.mesh.visible === false) return;
      fuse = FUSE;
      game.changeBlocks([{ at: button, to: "stone_button[face=floor,facing=north,powered=true]" }]);
      audio.play("block.stone_button.click_on", { at: button });
      window.setTimeout(() => {
        game.changeBlocks([{ at: button, to: null }, { at, to: null }]);
        primed.visible = true;
        audio.play("fuse", { at });
      }, 250);
      say(TEXT.pressed); remember("tnt");
    }
    interact.addBlock(...button, { label: label(TEXT.button), use: press });
    interact.addBlock(...at, { label: label(TEXT.tnt), use: press });
    interact.addBlock(...sign.slice(0, 3), { label: label(TEXT.button), use() { say(TEXT.pressed); } });
    // White, black, white, and it swells at the very end.
    game.onTick(() => {
      if (!fuse) return;
      fuse -= 1;
      primed.glow = Math.floor(fuse / 5) % 2 ? 0.75 : 0;
      primed.size = fuse < 10 ? 1 + ((10 - fuse) / 10) ** 4 * 0.3 : 1;
      if (fuse % 3 === 0 && primed.visible) burst("smoke", [x, y + 0.6, z], { count: 1, spread: 0.05 });
      if (!fuse) boom();
    });
    function boom() {
      primed.visible = false; primed.glow = 0; primed.size = 1;
      let lost = [{ at, to: tntState, name: "tnt" }, { at: button, to: idle, name: "stone_button" }];
      for (let a = -3; a <= 3; a += 1) for (let b = -1; b <= 3; b += 1) for (let c = -3; c <= 3; c += 1) {
        const there = [x + a, y + b, z + c], name = world.nameAt(...there), far = Math.hypot(a, b * 1.2, c);
        if (!name || far > (b < 0 ? 2.3 : 3.1) || !/^(grass_block|dirt|cobblestone|mossy_cobblestone|oak_planks|barrel|notice_sign|short_grass|azure_bluet)$/.test(name)) continue;
        lost.push({ at: there, to: world.stateAt(...there), name });
      }
      lost = withSnow(lost);
      gone(lost);
      if (text) text.mesh.visible = false;
      explosion([x, y, z]);
      for (const { at: [a, b, c], name } of lost) {
        if (!CRUMBS[name]) continue;
        const far = Math.hypot(a - x, c - z) || 1;
        burst(CRUMBS[name], [a, b, c], { count: 12, spread: 0.4, velocity: [((a - x) / far) * 0.16, 0.22, ((c - z) / far) * 0.16], speed: 0.12 });
      }
      // And everything comes back, block by block, from the bottom up.
      lost.sort((p, q) => p.at[1] - q.at[1] || Math.random() - 0.5);
      const next = () => {
        const one = lost.shift();
        if (!one) { if (text) text.mesh.visible = true; say(TEXT.restored); return; }
        putBack([one], () => { if (one.name !== "snow") burst("poof", one.at, { count: 2, spread: 0.3 }); audio.blockSound(one.name, "place", one.at); window.setTimeout(next, 90); });
      };
      window.setTimeout(next, 2600);
    }
    const tntState = world.stateAt(...at);
  }

  function bed() {
    const halves = M.bed.map((at) => ({ at, to: world.stateAt(...at) })), [[ax, ay, az], [bx]] = M.bed, middle = [(ax + bx) / 2, ay, az];
    let away = false;
    for (const { at } of halves) interact.addBlock(...at, {
      label: label(TEXT.bed),
      use() {
        if (away) return;
        away = true;
        gone(halves);
        explosion(middle, 0.8);
        burst("item:feather", middle, { count: 60, spread: [0.9, 0.5, 0.6], speed: 0.2, rise: 0.12, size: 0.14, life: 70 });
        burst("block:red_wool", middle, { count: 24, spread: 0.6, speed: 0.16 });
        // For a minute it snows feathers.
        for (let i = 1; i < 9; i += 1) window.setTimeout(() => burst("item:feather", [middle[0], ay + 1.6, az - 1], { count: 5, spread: [1.4, 0.4, 1.2], speed: 0.02, rise: 0, size: 0.13, life: 90 }), i * 450);
        say(TEXT.boom); remember("bed");
        window.setTimeout(() => putBack(halves, () => { away = false; burst("poof", middle, { count: 12, spread: 0.6 }); audio.blockSound("red_wool", "place", middle); }), 8000);
      }
    });
  }

  // ---------- Creatures ----------

  function farm() {
    const { visitor } = mobs;
    // They stroll, they stop, they look at the visitor.
    function settle(kind, where, options, more = {}) {
      const mob = new mobs.Mob(kind, { feet: where.feet, yaw: between(0, 360), roam: where.roam, range: 50, ...options });
      let left = between(1, 5), voice = between(5, 25);
      mob.body.think = (delta) => {
        const far = mob.distanceTo(visitor.pos);
        left -= delta; voice -= delta;
        mob.gaze = far < 7 ? visitor.eyes : null;
        mob.idle(delta);
        if (!mob.path && left < 0) { left = between(3, 9); mob.stroll({ run: 0.8 }); }
        if (voice < 0) { voice = between(15, 45); if (far < 16) mob.say(more.voice, { volume: 0.6 }); }
        more.think?.(mob, delta, far);
        mob.step(delta);
      };
      return mob;
    }
    // Wool in all colours at once, one after the other.
    const rgb = DYES.map((hex) => [hex >> 16 & 255, hex >> 8 & 255, hex & 255].map((v) => (v / 255) ** 2.2));
    let time = 0;
    const jeb = settle("sheep", M.sheep, {}, {
      voice: "entity.sheep.ambient",
      think(mob, delta) {
        time += delta * 20;
        const i = Math.floor(time / 25) % rgb.length, k = (time % 25) / 25, from = rgb[i], to = rgb[(i + 1) % rgb.length];
        mob.body.dye = from.map((v, n) => v + (to[n] - v) * k);
        mob.hop = Math.max(0, (mob.hop ?? 0) - delta);
        mob.lift = mob.hop ? Math.sin((1 - mob.hop / 0.4) * Math.PI) * 0.35 : 0;
        mob.pose({ graze: !mob.path && Math.floor(time / 130) % 3 === 0 && mob.distanceTo(visitor.pos) > 3 ? 1 : 0 });
      }
    });
    jeb.hopping = false;
    jeb.touchable({
      label: () => "jeb_", tag: "jeb_", range: 8, shy: true,
      use() {
        const { x, y, z } = jeb.pos;
        jeb.stop(); jeb.hop = 0.4;
        jeb.say("entity.sheep.ambient", { pitch: between(0.9, 1.2) }); jeb.say("entity.sheep.shear", { volume: 0.6 });
        game.drops?.drop({ block: WOOL[Math.floor(time / 25) % WOOL.length] }, [x, y + 0.9, z], { wait: 20 });
        burst("heart", [x, y + 1.3, z], { count: 4 });
        say(TEXT.jeb); remember("sheep");
      }
    });

    const hen = settle("chicken", M.chicken, {}, { voice: "entity.chicken.ambient", think(mob, delta) { mob.flap = Math.max(0, (mob.flap ?? 0) - delta); mob.pose({ flap: mob.flap ? 1 : 0 }); } });
    hen.body.upsideDown = true;
    hen.touchable({
      label: () => "Dinnerbone", tag: "Dinnerbone", range: 8, shy: true, size: [0.8, 0.9],
      use() {
        const { x, y, z } = hen.pos;
        hen.stop(); hen.flap = 1.2;
        hen.say("entity.chicken.hurt", { pitch: 0.8 }); hen.say("entity.chicken.egg");
        game.drops?.drop({ item: "item/egg" }, [x, y + 0.5, z], { wait: 24 });
        burst("item:feather", [x, y + 0.5, z], { count: 5, spread: 0.3, size: 0.12, life: 50 });
        say(TEXT.dinnerbone); remember("chicken");
      }
    });

    const toast = settle("rabbit", M.rabbit, { skin: "rabbit/toast" }, { voice: "entity.rabbit.ambient" });
    toast.touchable({
      label: label(TEXT.toastName), tag: TEXT.toastName, range: 8, shy: true,
      use() {
        const { x, y, z } = toast.pos;
        toast.stop(); toast.say("entity.rabbit.ambient", { pitch: 1.2 });
        burst("heart", [x, y + 0.6, z], { count: 7, spread: 0.4 });
        say(TEXT.toast); remember("rabbit");
      }
    });

    // The pig takes riders. It does not take directions.
    let rider = null, ticks = 0, rested = false;
    const pig = settle("pig", M.pig, {}, { voice: "entity.pig.ambient", think(mob) { if (rider && !mob.path) mob.stroll({ run: 1.3 }); } });
    const seat = () => rider.seat.set(pig.pos.x, pig.pos.y + 0.42, pig.pos.z);
    pig.touchable({
      label: label(TEXT.pig),
      use() {
        pig.say("entity.pig.ambient");
        remember("pig");
        if (player.vehicle) return;
        ticks = 0; rested = false;
        const exit = player.pos.clone();
        rider = {
          seat: player.pos.clone(), locked: true,
          tick({ moving, jump, sneak }) {
            ticks += 1;
            seat();
            if (ticks % 160 === 120) say(TEXT.ride);
            if (!moving && !jump && !sneak) rested = true; else if (rested && ticks > 5) player.dismount();
          },
          exit() {
            rider = null;
            for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const place = mobs.floorNear(pig.pos.x + a, pig.pos.y, pig.pos.z + b, 1, 1); if (place) return exit.set(place[0], place[1] + 0.01, place[2]); }
            return exit;
          }
        };
        seat();
        if (game.touch.sneak) game.touch.setRiding(false);
        player.mount(rider);
        pig.say("entity.pig.saddle");
        say(TEXT.ride);
      }
    });
  }

  // Knock, knock.
  function booth() {
    const { door: [x, y, z], feet, yaw } = M.booth, parts = [[x, y, z], [x, y + 1, z]];
    signs?.write({ at: [x - 0.5, y + 2, z], width: 0.94, height: 0.5, yaw: 90, pad: 0.03, lines: () => [{ text: pick(TEXT.booth), color: "#ff7a5c" }] });
    const creeper = new mobs.Mob("creeper", { feet, yaw, fixed: true, range: 30 });
    let open = 0, hiss = 0;
    const turn = () => game.changeBlocks(parts.map((at) => ({ at, to: world.twinOf(...at) })));
    function sorry() {
      hiss = 1.1;
      creeper.say("creeper", { volume: 0.7 });
      const lines = pick(TEXT.sorry), n = told.get(TEXT.sorry) ?? 0;
      told.set(TEXT.sorry, n + 1);
      game.say(pick(TEXT.creeper), lines[n % lines.length]);
      remember("booth");
    }
    function shut() {
      if (parts.some(occupied)) { open = 0.5; return; }
      turn(); open = 0;
      audio.play("block.wooden_door.close", { at: parts[0] });
    }
    for (const at of parts) interact.addBlock(...at, {
      label: label(TEXT.boothDoor),
      use() {
        if (open > 0) { shut(); return; }
        turn(); open = 3.4;
        audio.play("block.wooden_door.open", { at });
        window.setTimeout(sorry, 350);
      }
    });
    creeper.touchable({ label: label(TEXT.creeper), size: [0.6, 1.7], use: sorry });
    creeper.body.think = (delta) => {
      if (open > 0 && (open -= delta) <= 0) shut();
      hiss = Math.max(0, hiss - delta);
      creeper.gaze = open > 0 ? mobs.visitor.eyes : null;
      creeper.body.glow = hiss && Math.floor(hiss * 9) % 2 ? 0.45 : 0;
      creeper.body.size = 1 + (hiss ? (1.1 - hiss) * 0.08 : 0);
      creeper.step(delta);
    };
  }

  // ---------- Disc 11 ----------

  // Not the recording, which is not ours to play: our own crackle, the steps, the breath, and the sudden end.
  function disc() {
    const at = M.jukebox, length = 17;
    let playing = null;
    audio.prepare("block.stone.step", "entity.player.hurt", "cave");
    function crackle() {
      const { context } = audio;
      if (!context || !audio.worldBus) return null;
      const rate = context.sampleRate, buffer = context.createBuffer(1, rate * 4, rate), data = buffer.getChannelData(0);
      let hum = 0;
      for (let i = 0; i < data.length; i += 1) { hum += (Math.random() * 2 - 1 - hum) * 0.08; data[i] = hum * 0.12; }
      // A scratch comes round with every turn, dust whenever it likes.
      for (let n = 0; n < 150; n += 1) { const start = n < 5 ? Math.floor((n * 0.78 + 0.1) * rate) : Math.floor(Math.random() * (data.length - 400)), loud = n < 5 ? 0.9 : Math.random() ** 3 * 0.7; for (let i = 0; i < 160; i += 1) data[start + i] += (Math.random() * 2 - 1) * loud * Math.exp(-i / 22); }
      const source = context.createBufferSource(), gain = context.createGain();
      source.buffer = buffer; source.loop = true; gain.gain.value = 0;
      source.connect(gain).connect(audio.worldBus);
      source.start();
      return { source, gain };
    }
    function stop(over) {
      if (!playing) return;
      const { noise, timers } = playing;
      timers.forEach((timer) => window.clearTimeout(timer));
      noise?.source.stop(); noise?.gain.disconnect();
      playing = null;
      if (!game.hush) audio.music.hold(false);
      if (over) { audio.play("item.shield.break", { at, volume: 0.4 }); say(TEXT.silence); } else audio.play("pickup", { at });
    }
    function start() {
      audio.music.stopDisc?.(); audio.music.hold(true);
      const timers = [], later = (seconds, fn) => timers.push(window.setTimeout(fn, seconds * 1000)), step = (pitch, volume) => audio.play("block.stone.step", { at, volume, pitch });
      playing = { noise: crackle(), timers, t: 0 };
      audio.play("block.wooden_button.click_on", { at, volume: 0.5 });
      // Slow steps, a stop, faster steps, running.
      for (let i = 0; i < 7; i += 1) later(1.2 + i * 0.62, () => step(0.8, 0.8));
      later(6, () => audio.play("cave", { at, volume: 0.5, pitch: 0.7 }));
      for (let i = 0; i < 5; i += 1) later(7.4 + i * 0.5, () => step(0.85, 0.9));
      for (let i = 0; i < 22; i += 1) later(10.6 + i * 0.27, () => step(0.95 + i * 0.008, 1));
      later(length, () => stop(true));
      say(TEXT.playing); remember("jukebox");
      burst("note", [at[0], at[1] + 0.8, at[2]], { count: 1 });
    }
    interact.addBlock(...at, { label: () => pick(playing ? TEXT.stopDisc : TEXT.disc), use: () => (playing ? stop(false) : start()) });
    let rest = 0;
    game.onFrame((delta) => {
      if (!playing) return;
      playing.noise?.gain.gain.setTargetAtTime(audio.place(at, 0.5, 16)[0], audio.context.currentTime, 0.1);
      if ((rest -= delta) < 0) { rest = 1; burst("note", [at[0], at[1] + 0.8, at[2]], { count: 1 }); }
    });
  }

  game.memories = { count: COUNT, get found() { return progress.memories.length; } };
}
