// The allay as a guide: wherever the visitor arrives, on foot or by teleport, it writes in the chat in a sentence or two what
// is there (companion.says). Once a place in a visit; not in a menu, a page, a mini-game or a cart, and only
// while it is beside the visitor. The facts are those of places.js and portfolio.js, told by somebody else.
// Called by companion.js.
import { pick } from "../lang.js";
import { BUILDS, CATS, COMMITS, FORGE, HOUSES, MINE, ONSEN, OWNER, PARKOUR, PORTAL, RANGE, TNTRUN, TOWER, WARPS } from "../places.js";

const TEXT = {
  owner: { en: (tap) => `That's akasymov, he made this island. ${tap} him and he'll tell you about himself.`, ru: () => "Это akasymov, он сделал этот остров. Нажмите на него — расскажет о себе." },
  projects: { en: "Every house around the plaza is one of akasymov's projects. One is still empty, waiting for yours.", ru: "Каждый дом вокруг площади — проект akasymov. Один пока пустует, ждёт ваш." },
  mine: { en: "Hop in the minecart: it rides past every place akasymov has worked.", ru: "Садитесь в вагонетку: она провезёт мимо всех мест, где работал akasymov." },
  forge: { en: "The hall of ores: each one is a skill of akasymov's. Mine any you like.", ru: "Зал руд: каждая руда — навык akasymov. Добывайте любую, не жалко." },
  commits: { en: "A wall of ore: one block for every day on GitHub.", ru: "Стена из руды: один блок — один день на GitHub." },
  tower: { en: "The top of the tower, with akasymov's contacts. The boards on the wall open Telegram, email, GitHub and the résumé.", ru: "Вершина башни, тут контакты akasymov. Доски на стене открывают Telegram, почту, GitHub и резюме." },
  cats: { en: "The cat café. Give a cat a fish from the bowl and it'll follow you. Without the fish, it won't.", ru: "Котокафе. Дайте кошке рыбу из миски, и она пойдёт за вами. Без рыбы не пойдёт." },
  garden: { en: "The hot spring. The foxes got the best spots in the warm water.", ru: "Горячий источник. Лучшие места в тёплой воде уже заняли лисы." },
  parkour: { en: "The start of the parkour: forty jumps along the edge of the island and over the roofs to the tower, against the clock.", ru: "Старт паркура: сорок прыжков по краю острова и по крышам до башни, на время." },
  dropper: { en: "The dropper: jump down the shaft and aim for the water. Three levels, as many misses as you like.", ru: "Дроппер: прыгаете в шахту и целитесь в воду. Уровней три, промахов сколько угодно." },
  tntrun: { en: "TNT Run: the floor falls away under your feet. Whoever falls last wins.", ru: "TNT Run: пол проваливается под ногами. Побеждает тот, кто упадёт последним." },
  range: { en: "The snowball range: thirty seconds to hit the targets over the void.", ru: "Снежный тир: тридцать секунд, чтобы попасть снежками в мишени над пустотой." },
  lucky: { en: "A lucky block. There are ten around the island: break one and see what you get.", ru: "Лаки-блок. Их десять по острову: разбейте и посмотрите, что выпадет." },
  portal: { en: "The portal to 2011. Step through and the island looks like Minecraft did in 2011.", ru: "Портал в 2011-й. Зайдёте — и остров станет как Minecraft 2011 года." },
  builds: { en: "The AI builder's plot. Write at the lectern what to build, and an AI plans it and builds it right here.", ru: "Площадка ИИ-строителя. Напишите у кафедры, что построить, — ИИ придумает и построит прямо здесь." },
  // At the first house of a visit: the villager there can be asked.
  ask: { en: "You can ask the villager here about it, they answer in the chat.", ru: "О нём можно спросить жителя рядом, он отвечает в чате." }
};
// One for every house of places.HOUSES.
const HOUSE = {
  sorevis: { en: "This is Sorevis, akasymov's own product: a platform for any kind of service, from home visits to online lessons and orders.", ru: "Это Sorevis, свой продукт akasymov: платформа для любых услуг, от выезда на дом до онлайн-занятий и заказов." },
  ayalito: { en: "This is Ayalito ERP: one system for a network of coffee machines, with the warehouse, routes, service and accounting.", ru: "Это Ayalito ERP: одна система для сети кофейных автоматов, со складом, маршрутами, сервисом и бухгалтерией." },
  genesis: { en: "This is Genesis, a simulation where people start from scratch. Its people live under the dome.", ru: "Это Genesis, симуляция, где люди начинают с нуля. Её люди живут под куполом." },
  anilay: { en: "This is Anilay, an anime community with chat and voice rooms. akasymov wrote its Go backend.", ru: "Это Anilay, сообщество любителей аниме с чатом и голосовыми комнатами. akasymov писал там бэкенд на Go." },
  montix: { en: "This is Montix, a service where AI makes images and videos; akasymov worked on its frontend. Inside, at the lectern, an AI will draw a picture for you.", ru: "Это Montix, сервис, где ИИ делает картинки и видео; akasymov работал над его фронтендом. Внутри, у кафедры, ИИ нарисует картину по вашим словам." },
  ironlab: { en: "This is IronLab: the site, a CRM and a Telegram bot for a digital agency. akasymov built all of it on his own.", ru: "Это IronLab: сайт, CRM и Telegram-бот для диджитал-агентства. akasymov сделал всё в одиночку." },
  smari: { en: "This is smari, akasymov's Telegram bot: send it a link and it sends back the video, the music or the photos.", ru: "Это smari, бот akasymov в Telegram: кидаете ссылку, он присылает видео, музыку или фото." },
  kartext: { en: "This is Kartext: from one photo of a product, an AI makes a listing for Uzum. The project is on hold.", ru: "Это Kartext: по одному фото товара ИИ собирает карточку для Uzum. Проект на паузе." },
  yours: { en: "This house is free, for your project. The realtor will give you akasymov's contacts.", ru: "Этот дом свободен, он под ваш проект. Риелтор даст контакты akasymov." }
};

const W = Object.fromEntries(WARPS.map(({ id, feet }) => [id, feet]));
// at: where one has arrived, within far blocks of any of them (a height counts half again); id: that of the warp there too.
// section, project: what is read there; whoever has read it needs no telling.
const PLACES = [
  { id: "owner", at: [OWNER.feet, W.owner], section: "about" },
  { id: "projects", at: [W.projects], section: "projects" },
  ...HOUSES.map(({ project, villager }) => ({ id: project, at: [villager.feet], far: 5, project })), // one looks at a house from a few steps away
  { id: "mine", at: [MINE.board.feet], section: "experience" },
  { id: "forge", at: [FORGE.feet], section: "skills" },
  { id: "commits", at: [COMMITS.feet], far: 5, section: "github" },
  { id: "tower", at: [TOWER.feet], far: 5, section: "contact" },
  { id: "cats", at: [W.cats, CATS.feet] },
  { id: "garden", at: [W.garden, [ONSEN.shishi[0], 49.5, ONSEN.shishi[2]]] },
  { id: "parkour", at: [W.parkour, PARKOUR.checkpoints[0].feet], far: 3.5 },
  { id: "dropper", at: [W.dropper] },
  { id: "tntrun", at: [TNTRUN.start], far: 3 },
  { id: "range", at: [RANGE.feet] },
  { id: "lucky", at: [] }, // only by teleport: there are lucky blocks all over the island
  { id: "portal", at: [PORTAL.feet] },
  { id: "builds", at: [W.builds, BUILDS.lectern] }
];

export function tour(game) {
  const { companion, player, gui, reader, mobs } = game;
  const said = new Set(); // where it has spoken in this visit
  let first = true, near = null, stood = 0, jumped = null, clock = 0;
  const far = (place) => Math.min(...place.at.map(([x, y, z]) => Math.hypot(player.pos.x - x, (player.pos.y - y) * 1.5, player.pos.z - z)));
  const free = () => !gui.atTitle && !gui.screen && !reader.open && !game.games?.running && !player.vehicle && !player.gliding && companion.here();
  function words(place) {
    if (HOUSE[place.id]) {
      const line = pick(HOUSE[place.id]);
      if (!first || place.id === "yours") return line;
      first = false;
      return `${line} ${pick(TEXT.ask)}`;
    }
    const text = pick(TEXT[place.id]);
    return typeof text === "function" ? text(game.isTouch ? "Tap" : "Click") : text;
  }

  game.on("travelled", (warp) => { jumped = PLACES.some(({ id }) => id === warp?.id) ? { id: warp.id, at: performance.now(), from: player.pos.clone() } : null; });
  game.on("read", (section, project) => { for (const place of PLACES) if (project ? place.project === project : place.section === section) said.add(place.id); });

  game.onFrame((delta) => {
    if ((clock += delta) < 0.2) return;
    const step = clock, now = performance.now();
    clock = 0;
    // Just teleported: that place, once the blink is over, unless the visitor has gone on. What it was saying may end if it
    // is short, such as "teleporting you"; a long line is about the place left behind.
    if (jumped && (now - jumped.at > 6000 || said.has(jumped.id) || player.pos.distanceTo(jumped.from) > 6)) jumped = null;
    let best = jumped ? PLACES.find(({ id }) => id === jumped.id) : null, least = Infinity;
    if (!best) for (const place of PLACES) {
      if (said.has(place.id) || !place.at.length) continue;
      const away = far(place);
      if (away < (place.far ?? 4.5) && away < least) { best = place; least = away; }
    }
    if (best !== near) { near = best; stood = 0; }
    if (!near) return;
    // On foot it waits until the visitor stops there: whoever walks past is on the way somewhere else.
    if (jumped || (mobs?.visitor.speed ?? 0) < 2.5) stood += step;
    const ready = jumped ? now - jumped.at > 500 && (!companion.busy() || now - jumped.at > 1500) : stood > 1.2 && !companion.busy(2000);
    if (!ready || !free()) return;
    said.add(near.id);
    jumped = null;
    companion.says(words(near));
  });
}
