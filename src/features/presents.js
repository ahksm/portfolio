// Twelve presents hidden on the island: chests in the Christmas wrapping the game itself puts on at the end of
// December. In each there is a fact about the owner or a joke; the twelfth changes the snowballs for good.
import { pick } from "../lang.js";
import { between } from "../mobs.js";
import { PRESENTS } from "../places.js";
import { mark, progress } from "../progress.js";
import { image } from "../world.js";

const TEXT = {
  present: { en: "Present", ru: "Подарок" },
  chest: { en: "Chest", ru: "Сундук" },
  empty: { en: "opened", ru: "открыт" },
  number: { en: "Presents: %n of %m", ru: "Подарки: %n из %m" },
  chests: { en: "Chests: %n of %m", ru: "Сундуки: %n из %m" },
  more: { en: "The others are hidden around the island", ru: "Остальные спрятаны по всему острову" },
  all: { en: "All twelve found!", ru: "Все двенадцать найдены!" },
  reward: { en: "Your snowballs are festive now", ru: "Ваши снежки теперь праздничные" },
  chat: { en: "All presents found! From now on your snowballs burst into hearts. Try one on akasymov.", ru: "Все подарки найдены! Теперь ваши снежки взрываются сердечками. Проверьте на akasymov." }
};
// In the order of places.PRESENTS, each goes with its hiding place. What is said about the owner stands in src/portfolio.js.
const INSIDE = [
  { item: "item/clock_00", en: "akasymov is from Tashkent, UTC+5. When Monday starts in London, in Tashkent it has been in production for five hours.", ru: "akasymov из Ташкента, это UTC+5. Когда в Лондоне начинается понедельник, в Ташкенте он уже пять часов как в проде." },
  { item: "item/name_tag", en: "Sorevis used to be called Orin. The name has changed, the API is still one for everything: web, Telegram, iOS and Android.", ru: "Раньше Sorevis назывался Orin. Имя сменилось, а API по-прежнему один на всех: веб, Telegram, iOS и Android." },
  { item: "item/cocoa_beans", en: "The ERP of the coffee machines knows what is left in every one of them. Only the one who writes it runs out of coffee.", ru: "ERP кофейных автоматов видит остатки в каждом из них. Кофе внезапно кончается только у того, кто её пишет." },
  { item: "item/writable_book", en: "The chat of Anilay was written from scratch: a WebSocket hub and Redis pub/sub. It survives a deploy in mid-sentence.", ru: "Чат в Anilay написан с нуля: WebSocket-хаб и Redis pub/sub. Переживает деплой прямо посреди фразы." },
  { item: "item/snowball", en: "A cold backup of snow. In case summer gets merged without a review.", ru: "Холодный бэкап снега. На случай, если лето смержат без ревью." },
  { item: "item/painting", en: "akasymov built the whole frontend of Montix, all 19 pages. The pile of snowballs was built by the snow golems.", ru: "Весь фронтенд Montix, все 19 страниц, сделал akasymov. А эту гору снежков налепили снеговики." },
  { item: "item/wooden_shovel", en: "A beginner builds a house of dirt. A senior engineer builds a house of dirt with CI/CD.", ru: "Новичок строит дом из земли. Опытный инженер строит дом из земли, но с CI/CD." },
  { item: "item/book", en: "akasymov speaks Uzbek, Russian and English. And TypeScript, Python, Go, PHP and SQL with those who do not listen.", ru: "akasymov говорит по-узбекски, по-русски и по-английски. А с теми, кто не слушается, — на TypeScript, Python, Go, PHP и SQL." },
  { item: "block/rail", en: "Over four years of experience. By minecart it is about a minute and a half.", ru: "Больше четырёх лет опыта. На вагонетке это около полутора минут." },
  { item: "item/iron_pickaxe", en: "The commit \"fix\" fixes a bug. The commit \"fix 2\" fixes the commit \"fix\". \"final\" is not the end either.", ru: "Коммит «fix» чинит баг. Коммит «fix 2» чинит коммит «fix». Коммит «final» — это тоже ещё не конец." },
  { item: "item/spyglass", en: "Nothing is above you but clouds. akasymov is open to new offers: the contacts are on the lectern in this very room.", ru: "Выше только облака. akasymov открыт к новым предложениям: контакты на кафедре в этой же комнате." },
  { item: "item/redstone", en: "There is no Herobrine here. He was removed in the last sprint. Probably.", ru: "Херобрина здесь нет. Его удалили ещё в прошлом спринте. Наверное." }
];

export function presents(game) {
  const { entities, particles, audio, interact, gui, player, world } = game;
  if (!entities) return;
  const wrapped = game.festive, MOST = PRESENTS.length;
  const skin = chestSkin(game, wrapped ? "entity/chest/christmas" : "entity/chest/normal");
  skin.then((name) => { for (const { body } of chests) { body.skin = name; body.visible = true; } });

  const free = PRESENTS.filter(({ at }) => !world.solidAt(...at));
  game.changeBlocks(free.map(({ at }) => ({ at, to: "chest" })));
  const chests = PRESENTS.map(({ at: [x, y, z], yaw }, i) => {
    const body = entities.add("chest", { feet: [x, y - 0.5, z], yaw, range: 48 });
    body.visible = false; // until its wrapping is there
    body.open = 0;
    const chest = { body, at: [x, y, z], i, wants: 0, shut: 0, next: between(0, 4) };
    interact.addBlock(x, y, z, { label: () => `${pick(wrapped ? TEXT.present : TEXT.chest)}${progress.presents.includes(i) ? ` (${pick(TEXT.empty)})` : ""}`, use: () => open(chest) });
    return chest;
  });
  const left = () => MOST - progress.presents.length;
  if (left() <= 0) game.party = true;

  function open(chest) {
    const { at: [x, y, z], i } = chest, inside = INSIDE[i];
    if (chest.wants) { read(i); return; }
    chest.wants = 1; chest.shut = 5.5;
    audio.play("chest_open", { at: chest.at, pitch: between(0.9, 1) });
    const first = mark("presents", i);
    particles.burst("glitter", [x, y + 0.3, z], { count: first ? 26 : 8, spread: 0.25, speed: 0.12, rise: 0.12, color: 0xffd24a, life: 30 });
    if (first) {
      particles.burst("totem", [x, y + 0.3, z], { count: 24, rise: 0.25, speed: 0.25 });
      audio.play("orb", { at: chest.at, volume: 1.4 });
      [7, 11, 14, 19].forEach((n, k) => audio.note("bell", n, [x, y, z], 0.7, (audio.context?.currentTime ?? 0) + 0.15 + k * 0.11));
    }
    game.drops?.drop({ item: inside.item }, [x, y - 0.1, z], { velocity: [0, 0.2, 0], hover: true, wait: 46 });
    window.setTimeout(() => read(i), 350);
    gui.award("present");
    if (first && left() === 0) window.setTimeout(everything, 2600);
  }
  function read(i) {
    const found = progress.presents.length;
    gui.card(pick(wrapped ? TEXT.number : TEXT.chests).replace("%n", found).replace("%m", MOST), pick(INSIDE[i]), pick(left() ? TEXT.more : TEXT.reward), 11000);
  }
  function everything() {
    game.party = true;
    gui.hideCard();
    gui.award("presents");
    gui.title(pick(TEXT.all), pick(TEXT.reward), { stay: 90, color: "#ffd24a" });
    gui.chat(pick(TEXT.chat));
    audio.ui("challenge");
    particles.burst("totem", [player.pos.x, player.pos.y + 1, player.pos.z], { count: 90 });
    game.fireworks?.show({ seconds: 14 });
    gui.refreshHotbar?.();
  }

  game.onFrame((delta) => {
    for (const chest of chests) {
      const { body } = chest;
      if (chest.wants && (chest.shut -= delta) < 0) { chest.wants = 0; audio.play("chest_close", { at: chest.at, pitch: between(0.9, 1) }); }
      const step = delta * 2; // the lid needs half a second
      body.open = chest.wants ? Math.min(1, body.open + step) : Math.max(0, body.open - step);
      // What has not been found yet gives itself away from close by.
      if (progress.presents.includes(chest.i) || body.distance > 14) continue;
      if ((chest.next -= delta) > 0) continue;
      chest.next = between(0.5, 1.6);
      const [x, y, z] = chest.at;
      particles.burst("glint", [x, y + 0.2, z], { count: 1, spread: [0.55, 0.45, 0.55], color: 0xffe27a });
    }
  });
  game.presents = { chests, open, get found() { return progress.presents.length; }, most: MOST };
}

// The game keeps the sheets of chests upside down, the creatures of the site have theirs the right way up.
// Paints such a sheet once more and promises the name of the skin.
export async function chestSkin({ entities, textures }, source) {
  const skin = `${source}:up`, sheet = await image(`${textures}/${source}.png`);
  entities.paint(skin, 64, 64, (context) => {
    const take = (x, y, w, h, tx, ty, flip = false) => {
      context.save();
      context.translate(tx, ty + (flip ? h : 0)); context.scale(1, flip ? -1 : 1);
      context.drawImage(sheet, x, y, w, h, 0, 0, w, h);
      context.restore();
    };
    for (const [u, v, w, h] of [[0, 0, 14, 5], [0, 19, 14, 10]]) { // the lid and what is below it
      take(u + w * 2, v, w, w, u + w, v); take(u + w, v, w, w, u + w * 2, v);
      take(u, v + w, w * 4, h, u, v + w, true);
    }
    take(0, 0, 6, 5, 0, 0); // the lock
  });
  return skin;
}
