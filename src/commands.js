// The commands of the console, as a table. One entry:
//   { name, aliases, help: { en, ru }, args: [...], run(values) }   or, with several forms,
//   { name, help, forms: [{ args: ["set", arg.integer("time")], run({ time }) }, ...] }
// args: plain strings are words of the command itself, the rest are the kinds of command-parser.js.
// run() may return "stay": on a phone the chat stays open then, because there is something to read or to tap.
// Others add theirs with game.commands.add({ ... }). Wording as in the game's own files where it has the string.
import { latestCommits } from "./github.js";
import { pick, t } from "./lang.js";
import { arg, fill } from "./command-parser.js";
import { MOMENTS } from "./features/daytime.js";
import { MODES } from "./features/powers.js";
import { ITEMS } from "./features/things.js";
import { PRESENTS, WARPS } from "./places.js";
import { ADVANCEMENTS, progress } from "./progress.js";
import { setSetting, settings } from "./settings.js";

const M = {
  teleported: { en: "Teleported %s to %s", ru: "%s телепортирован: %s" },
  teleportedTo: { en: "Teleported %s to %s, %s, %s", ru: "%s телепортирован в точку %s, %s, %s" },
  invalidPosition: { en: "Invalid position for teleport", ru: "Неверная позиция для перемещения" },
  noPlace: { en: "There is no place called '%s'. Try /help tp", ru: "Места «%s» на острове нет. Загляните в /help tp" },
  located: { en: "The nearest %s is at %s (%s blocks away)", ru: "Ближайшее место «%s» находится по координатам %s (в %s блоках отсюда)" },
  locatedPresent: { en: "The nearest present is at %s (%s blocks away)", ru: "Ближайший подарок ждёт по координатам %s (в %s блоках отсюда)" },
  noPresents: { en: "All presents are open. Santa has closed the ticket", ru: "Все подарки уже открыты. Дед Мороз закрыл задачу" },
  clickTeleport: { en: "Click to teleport", ru: "Нажмите для телепортации" },
  clickCopy: { en: "Click to Copy to Clipboard", ru: "Нажмите, чтобы скопировать в буфер обмена" },
  mode: { en: "Set own game mode to %s", ru: "Ваш режим игры изменён на %s" },
  modes: {
    survival: { en: "Survival Mode", ru: "Режим выживания" }, creative: { en: "Creative Mode", ru: "Творческий режим" },
    adventure: { en: "Adventure Mode", ru: "Режим приключений" }, spectator: { en: "Spectator Mode", ru: "Режим наблюдателя" }
  },
  sameMode: { en: "You are in %s already", ru: "У вас и так %s" },
  time: { en: "Set the time to %s", ru: "Установлено время: %s" },
  timeIs: { en: "The time is %s", ru: "Время: %s" },
  weather: {
    clear: { en: "Set the weather to clear", ru: "Установлена ясная погода" },
    snow: { en: "Set the weather to snow", ru: "Установлена снежная погода" },
    rain: { en: "Set the weather to rain. It is winter here, so it falls as snow", ru: "Установлена дождливая погода. Но тут зима, поэтому идёт снег" },
    thunder: { en: "Set the weather to snow & thunder", ru: "Установлена снежная гроза" }
  },
  gave: { en: "Gave %s %s to %s", ru: "Выдано %s %s игроку %s" },
  gifts: {
    elytra: { en: "Jump off something high and press jump again in the air", ru: "Прыгните откуда повыше и нажмите прыжок ещё раз в воздухе" },
    snowball: { en: "It is in the hotbar. The cats love it, the villagers less so", ru: "Он в хотбаре. Кошки в восторге, жители — не очень" },
    firework_rocket: { en: "It is in the hotbar. Pulls you along if you glide", ru: "Он в хотбаре. На элитрах ещё и ускоряет" },
    cod: { en: "Every cat on the island has just turned its head", ru: "Все кошки острова только что повернули головы" },
    diamond: { en: "Please do not spend it all on a hoe", ru: "Только не делайте из него мотыгу" },
    emerald: { en: "The villagers have raised their prices", ru: "Жители уже подняли цены" },
    netherite_ingot: { en: "Four scraps of debris and zero meetings", ru: "Четыре обломка и ни одного созвона" },
    golden_apple: { en: "An apple a day keeps the incident away", ru: "Яблоко в день — и инцидента нет" },
    cookie: { en: "No consent banner needed for this one", ru: "На этот куки соглашаться не нужно" },
    totem_of_undying: { en: "Like a backup: you will be glad you had it", ru: "Как бэкап: потом скажете спасибо" },
    debug_stick: { en: "console.log, but made of wood", ru: "console.log, только деревянный" }
  },
  summoned: { en: "Summoned new %s", ru: "Сущность «%s» создана" },
  creatures: {
    villager: { en: "Villager", ru: "Житель" }, allay: { en: "Allay", ru: "Тихоня" }, creeper: { en: "Creeper", ru: "Крипер" },
    lightning_bolt: { en: "Lightning Bolt", ru: "Молния" }, firework_rocket: { en: "Firework Rocket", ru: "Фейерверк" }
  },
  enough: { en: "Ten new creatures are enough, the fans are getting loud. /kill @e sends them home", ru: "Десяти новых существ хватит, кулеры уже шумят. /kill @e отправит их по домам" },
  cannotSummon: { en: "Unable to summon entity", ru: "Не удалось создать сущность" },
  herobrine: { en: "Herobrine has been removed. Since 2010, in every release. Suspicious, right?", ru: "Херобрин удалён. С 2010 года, в каждом обновлении. Подозрительно, да?" },
  dragon: { en: "The dragon is in the next sprint. Like last sprint, and the one before", ru: "Дракон в следующем спринте. Как и в прошлом, и в позапрошлом" },
  killedMany: { en: "Killed %s entities. Do not worry, they were only sent home", ru: "Убито %s сущностей. Без паники, их просто отпустили домой" },
  nobody: { en: "No entity was found", ru: "Сущность не найдена" },
  filled: { en: "No blocks were filled. The island is in code freeze until spring", ru: "Блоки не заполнены. На острове код-фриз до весны" },
  op: { en: "Nothing changed. akasymov is already an operator", ru: "Ничего не изменилось. akasymov уже является оператором" },
  opYou: { en: "Nothing changed. Operator rights come with an offer", ru: "Ничего не изменилось. Права оператора выдаются вместе с оффером" },
  seed: { en: "Seed: %s", ru: "Ключ генератора: %s" },
  seedNote: { en: "The seed is not found, but the island somehow is", ru: "Ключ не найден, а остров почему-то есть" },
  effect: { en: "Applied effect %s to %s", ru: "Эффект «%s» действует на игрока %s" },
  effects: {
    speed: { en: "Speed", ru: "Скорость" }, jump_boost: { en: "Jump Boost", ru: "Прыгучесть" }, slow_falling: { en: "Slow Falling", ru: "Плавное падение" },
    night_vision: { en: "Night Vision", ru: "Ночное зрение" }, glowing: { en: "Glowing", ru: "Свечение" }
  },
  effectGone: { en: "Removed every effect from %s", ru: "Все эффекты игрока %s сняты" },
  effectNone: { en: "Target has no effects to remove", ru: "У цели нет эффектов, которые можно убрать" },
  particle: { en: "Displaying particle %s", ru: "Отображена частица «%s»" },
  sound: { en: "Played sound %s to %s", ru: "Воспроизведён звук «%s» игроку %s" },
  noSound: { en: "There is no sound '%s'", ru: "Звука «%s» нет" },
  musicOn: { en: "Now Playing: music. Volume is in the options", ru: "Музыка играет. Громкость — в настройках" },
  musicOff: { en: "Stopped all 'music' sounds", ru: "Отключены все звуки от источника «музыка»" },
  advancements: { en: "%s has the following %s advancement(s):", ru: "Достижения игрока %s (%s):" },
  advancementsLeft: { en: "%s more to go. The tree is on the L key", ru: "Осталось ещё %s. Дерево открывается на L" },
  advancementsLeftTouch: { en: "%s more to go. The tree is in the pause menu", ru: "Осталось ещё %s. Дерево — в меню паузы" },
  grant: { en: "Nice try. Advancements here are earned by hand, like stars on GitHub", ru: "Хорошая попытка. Достижения тут зарабатывают руками, как звёзды на GitHub" },
  revoke: { en: "What has been earned stays earned. This is not a performance review", ru: "Что заработано, то заработано. Это не перформанс-ревью" },
  xp: { en: "%s has %s experience levels", ru: "Уровень опыта игрока %s: %s" },
  xpAdd: { en: "Experience cannot be added with a command. Try reading the sections, or working for a few years", ru: "Опыт командой не выдаётся. Читайте разделы или поработайте лет пять" },
  difficulty: { en: "The difficulty has been set to %s", ru: "Установлена сложность игры: %s" },
  difficultyIs: { en: "The difficulty is %s", ru: "Сложность игры: %s" },
  difficultySame: { en: "The difficulty did not change; it is already set to %s", ru: "Сложность не изменилась; уже выставлено значение «%s»" },
  difficulties: {
    peaceful: { en: "Peaceful", ru: "Мирная" }, easy: { en: "Easy", ru: "Лёгкая" }, normal: { en: "Normal", ru: "Нормальная" }, hard: { en: "Hard", ru: "Сложная" }
  },
  rule: { en: "Gamerule %s is now set to: %s", ru: "Установлено значение игрового правила %s: %s" },
  ruleIs: { en: "Gamerule %s is currently set to: %s", ru: "Значение игрового правила %s: %s" },
  keep: { en: "Gamerule keepInventory stays on: nobody loses experience here", ru: "Правило keepInventory остаётся включённым: опыт здесь не теряют" },
  shaders: { en: "Shaders: %s", ru: "Шейдеры: %s" },
  language: { en: "Language: English", ru: "Язык: Русский" },
  rain: { en: "Snowballs incoming. Helmets are not included", ru: "Осторожно, снежки. Каски в комплект не входят" },
  list: { en: "There are %s of a max of %s players online: %s", ru: "На сервере %s из %s игроков: %s" },
  plugins: { en: "Plugins (%s): ", ru: "Плагины (%s): " },
  ping: { en: "Pong!", ru: "Понг!" },
  rtp: { en: "The dice say: %s", ru: "Кубик выбрал: %s" },
  hire: { en: "The best command on this server. Pick a door: ", ru: "Лучшая команда на этом сервере. Куда пишем: " },
  contacts: { en: "Contacts: ", ru: "Контакты: " },
  email: { en: "Email", ru: "Почта" },
  resume: { en: "Opening the résumé", ru: "Открываю резюме" },
  noCommits: { en: "fatal: GitHub is thinking. Try again in a minute", ru: "fatal: GitHub задумался. Попробуйте через минуту" },
  blame: { en: "Everything: akasymov. The snow: December", ru: "Во всём виноват akasymov. В снеге — декабрь" },
  push: { en: "Rejected: this is the production island. And it is probably Friday", ru: "Отклонено: это боевой остров. И, скорее всего, пятница" },
  gitStatus: { en: "On branch main. Nothing to commit, working tree decorated", ru: "На ветке main. Нечего коммитить, рабочая ёлка наряжена" },
  sudo: { en: "guest is not in the sudoers file. Santa has been notified", ru: "Гостя нет в файле sudoers. Дед Мороз поставлен в известность" },
  rm: { en: "rm: cannot remove '/': the cats are sleeping on it", ru: "rm: невозможно удалить «/»: на нём спят кошки" },
  exit: { en: "There is no exit. There is a campfire, though: /spawn", ru: "Выхода нет. Зато есть костёр: /spawn" },
  vim: { en: "You are in Vim now. People have lived here for years", ru: "Вы в Vim. Некоторые живут тут годами" },
  stopping: { en: "Stopping the server", ru: "Остановка сервера" },
  said: { en: "[%s] %s", ru: "[%s] %s" },
  emote: { en: "* %s %s", ru: "* %s %s" },
  whisper: { en: "You whisper to %s: %s", ru: "Вы прошептали %s: %s" },
  helpHeader: { en: "--- Showing help page %s of %s (/help <page>) ---", ru: "--- Справка, страница %s из %s (/help <страница>) ---" },
  helpFooter: { en: "Tip: Use the <tab> key while typing a command to auto-complete it", ru: "Подсказка: клавиша <Tab> дописывает команду за вас" },
  helpFooterTouch: { en: "Tip: tap a command to put it into the line", ru: "Подсказка: коснитесь команды, и она окажется в строке" },
  helpFailed: { en: "Unknown command or insufficient permissions", ru: "Неизвестная команда или недостаточно полномочий" },
  clickCommand: { en: "Click to insert", ru: "Нажмите, чтобы вставить" }
};

const HELP_LINES = 8;

/** The commands themselves. out: { say(...parts), fail(...parts), piece(text, options), offer(text), reply(text, whisper) } of features/console.js. */
export function commandTable(game, { say, fail, piece, offer, reply }) {
  const { player, gui, portfolio, audio } = game;
  const me = () => t("chat.player");
  const tell = (key, ...args) => say(...fill(M[key], ...args));
  const players = () => ["@s", "@p", "@a", me(), "akasymov"];
  const who = (more) => arg.choice("target", players, more);
  const places = () => WARPS.filter((w) => !w.secret).map((w) => w.id);
  const shown = ({ x, y, z }) => [Math.round(x), Math.round(y + 0.5), Math.round(z)]; // as the game counts: the block the feet are in
  const real = (position) => position.map(({ relative, value }, i) => value - (i === 1 && !relative ? 0.5 : 0) + (relative ? player.pos.toArray()[i] : 0));
  const where = ([x, y, z]) => piece(`[${x}, ${y}, ${z}]`, { className: "green", title: pick(M.clickTeleport), run: () => offer(`/tp ${x} ${y} ${z}`) });

  function toPlace(id) {
    const warp = WARPS.find((w) => w.id === id);
    game.travel.to(id);
    tell("teleported", me(), pick(warp.name));
  }
  function toPoint(position) {
    const [x, y, z] = real(position);
    if (Math.hypot(x, z) > 300 || y < -20 || y > 320) { fail(...fill(M.invalidPosition)); return; }
    game.close();
    game.warp([x, y, z]);
    // Not into the rock: up to the next free place.
    for (let up = 0; player.stuck() && up < 200; up += 1) player.pos.y += 0.5;
    player.prevPos.copy(player.pos);
    audio.play("teleport");
    tell("teleportedTo", me(), ...shown(player.pos));
  }
  const place = (more) => arg.choice("place", () => [...places(), "shrine"], { error: M.noPlace, options: places, ...more });

  // Where things are, for /locate: [name, feet].
  const SPOTS = () => [
    ...WARPS.filter((w) => !w.secret).map((w) => [w.section ?? w.id, pick(w.name), w.feet]),
    ...(game.villagers ?? []).map((v) => [v.project, pick(v.title), v.pos.toArray()])
  ];
  function locate(id) {
    let name, feet, message = "located";
    if (id === "presents") {
      const left = PRESENTS.filter((_, i) => !progress.presents.includes(i)).map(({ at: [x, y, z] }) => [x, y + 0.5, z]);
      if (!left.length) { fail(...fill(M.noPresents)); return undefined; }
      const far = ([x, y, z]) => Math.hypot(x - player.pos.x, y - player.pos.y, z - player.pos.z);
      [message, feet] = ["locatedPresent", left.reduce((a, b) => (far(b) < far(a) ? b : a))];
    } else [, name, feet] = SPOTS().find(([key]) => key === id);
    const [x, y, z] = shown({ x: feet[0], y: feet[1], z: feet[2] });
    tell(message, ...(name ? [name] : []), where([x, y, z]), Math.round(Math.hypot(feet[0] - player.pos.x, feet[2] - player.pos.z)));
    return "stay";
  }

  const TICKS = { d: 24000, s: 20, t: 1, "": 1 };
  const time = { ...arg.integer("time"), options: () => Object.keys(MOMENTS), read(reader) {
    const rest = reader.text.slice(reader.at).split(" ")[0], [, number, unit] = /^(\d+(?:\.\d+)?)([dst]?)$/.exec(rest) ?? [];
    if (MOMENTS[rest] !== undefined) { reader.at += rest.length; return MOMENTS[rest]; }
    if (number === undefined) return arg.integer("time").read(reader);
    reader.at += rest.length;
    return Math.round(Number(number) * TICKS[unit]);
  } };

  // "/give @s diamond": the name in brackets, as in the game.
  function give(id, count = 1) {
    game.things.give(id, count);
    audio.play("pickup");
    tell("gave", count, piece(`[${pick(ITEMS[id])}]`, { className: id === "elytra" || id === "totem_of_undying" ? "yellow" : "aqua", title: pick(M.gifts[id]), run() {} }), me());
    say(...fill(M.gifts[id]).map((text) => piece(text, { className: "gray" })));
  }

  function summon(kind, position) {
    const [x, y, z] = position ? real(position) : ahead(2.5);
    if (kind === "herobrine") { fail(...fill(M.herobrine)); return; }
    if (kind === "ender_dragon") { fail(...fill(M.dragon)); return; }
    if (kind === "lightning_bolt") game.weather.strike([x, game.weather.ground(x, z) ?? y, z]);
    else if (kind === "firework_rocket") game.things.rocket([x, y + 1, z]);
    else {
      const mob = game.things.summon(kind, [x, y, z]);
      if (mob === "full") { fail(...fill(M.enough)); return; }
      if (!mob) { fail(...fill(M.cannotSummon)); return; }
      tell("summoned", mob.name ?? pick(M.creatures[kind] ?? kind));
      return;
    }
    tell("summoned", pick(M.creatures[kind]));
  }
  function ahead(far) { const { x, y, z } = player.pos, a = player.touchActive ? player.yaw : Math.atan2(-look().x, -look().z); return [x - Math.sin(a) * far, y, z - Math.cos(a) * far]; }
  const look = () => game.camera.getWorldDirection(game.camera.position.clone());

  let difficulty = "normal";
  const link = (label, href, className = "aqua") => piece(`[${label}]`, { className, title: href.replace(/^mailto:/, ""), run: () => gui.askLink(href) });
  const links = () => [link("Telegram", portfolio.links.telegram), " ", link(pick(M.email), portfolio.links.email, "yellow"), " ", link("GitHub", portfolio.links.github, "pink"), " ", link(t("menu.resume"), portfolio.resume, "green")];
  const read = (section, project) => { gui.close(); game.open(section, project); };
  const section = (name, id, help) => ({ name, help, run: () => read(id) });

  async function gitLog(count) {
    const commits = await latestCommits(count);
    if (!commits.length) { fail(...fill(M.noCommits)); return; }
    for (const { repo, message, date, url } of commits) {
      const day = new Date(date).toLocaleDateString(document.documentElement.lang === "ru" ? "ru-RU" : "en-GB", { day: "numeric", month: "short" });
      say(piece(`${day} `, { className: "yellow" }), piece(`${repo} `, { className: "green" }), /^https:\/\/github\.com\//.test(url ?? "") ? piece(message, { title: url, run: () => gui.askLink(url) }) : message);
    }
  }

  // ---- /help ----
  const all = () => game.commands.list.filter((c) => !c.hidden);
  function help(page) {
    const list = all(), pages = Math.ceil(list.length / HELP_LINES);
    say(piece(fill(M.helpHeader, page, pages).join(""), { className: "darkgreen" }));
    for (const command of list.slice((page - 1) * HELP_LINES, page * HELP_LINES)) {
      say(piece(`/${command.name}`, { className: "aqua", title: pick(M.clickCommand), run: () => offer(`/${command.name} `) }), piece(` — ${pick(command.help)}`, { className: "gray" }));
    }
    if (page < pages) say(piece(`/help ${page + 1}`, { className: "yellow", title: pick(M.clickCommand), run: () => offer(`/help ${page + 1}`) }));
    else say(piece(pick(game.isTouch ? M.helpFooterTouch : M.helpFooter), { className: "darkgreen" }));
    return "stay";
  }
  function helpFor(name) {
    const command = game.commands.find(name);
    if (!command) { fail(...fill(M.helpFailed)); return undefined; }
    say(piece(`/${command.name}`, { className: "aqua" }), piece(` — ${pick(command.help)}`, { className: "gray" }));
    for (const line of game.commands.usage(command)) say(piece(`/${line}`, { title: pick(M.clickCommand), run: () => offer(`/${command.name} `) }));
    if (command.name === "tp") say(piece(places().join(", "), { className: "gray" }));
    return "stay";
  }

  return [
    { name: "help", aliases: ["?"], help: { en: "this list", ru: "этот список" }, forms: [
      { args: [arg.integer("page", { min: 1, optional: true })], run: ({ page = 1 }) => help(Math.min(page, Math.ceil(all().length / HELP_LINES))) },
      { args: [arg.word("command", () => all().map((c) => c.name))], run: ({ command }) => helpFor(command.replace(/^\//, "")) }
    ] },
    // ---- About the owner ----
    section("about", "about", { en: "who built all this", ru: "кто всё это построил" }),
    section("projects", "projects", { en: "all projects", ru: "все проекты" }),
    { name: "project", help: { en: "one project", ru: "один проект" }, args: [arg.choice("name", () => portfolio.projects.map((p) => p.slug))], run: ({ name }) => read("projects", name) },
    section("skills", "skills", { en: "the whole stack", ru: "весь стек" }),
    section("experience", "experience", { en: "career, job by job", ru: "карьера по станциям" }),
    { name: "contact", aliases: ["contacts"], help: { en: "Telegram, email, GitHub", ru: "Telegram, почта, GitHub" }, run() { say(...fill(M.contacts), ...links()); if (!game.isTouch) read("contact"); return "stay"; } },
    { name: "resume", aliases: ["cv"], help: { en: "the résumé as a PDF", ru: "резюме в PDF" }, run() { tell("resume"); gui.openLink(portfolio.resume); } },
    { name: "hire", help: { en: "write to akasymov. The main command", ru: "написать akasymov. Главная команда" }, args: [arg.choice("where", ["telegram", "email"], { optional: true })],
      run({ where: to = "telegram" }) { say(...fill(M.hire), ...links().slice(0, 3)); gui.askLink(portfolio.links[to]); } },
    { name: "git", help: { en: "log, blame, status", ru: "log, blame, status" }, forms: [
      { args: ["log"], run() { gitLog(6); return "stay"; } }, { args: ["blame"], run: () => tell("blame") }, { args: ["status"], run: () => tell("gitStatus") },
      { args: ["push", arg.text("options", ["--force"], { optional: true })], run: () => fail(...fill(M.push)) }
    ] },
    // ---- Getting around ----
    { name: "tp", aliases: ["teleport", "warp"], help: { en: "to a place or to coordinates", ru: "в нужное место или по координатам" }, forms: [
      { args: [place()], run: (v) => toPlace(v.place) }, { args: [arg.position("location")], run: (v) => toPoint(v.location) },
      { args: [who(), place()], run: (v) => toPlace(v.place) }, { args: [who(), arg.position("location")], run: (v) => toPoint(v.location) }
    ] },
    { name: "spawn", aliases: ["home", "hub"], help: { en: "back to the beginning", ru: "туда, где всё началось" }, run: () => toPlace("spawn") },
    { name: "rtp", help: { en: "somewhere at random", ru: "куда-нибудь наугад" }, run() { const id = places()[Math.floor(Math.random() * places().length)]; game.travel.to(id); tell("rtp", pick(WARPS.find((w) => w.id === id).name)); } },
    { name: "locate", help: { en: "where a section, a project or a present is", ru: "где раздел, проект или ближайший подарок" }, args: [arg.choice("what", () => ["presents", ...SPOTS().map(([id]) => id)])], run: ({ what }) => locate(what) },
    // ---- The world ----
    { name: "gamemode", aliases: ["gm"], help: { en: "survival, creative, adventure or spectator", ru: "выживание, творчество, приключение, наблюдатель" }, args: [arg.choice("gamemode", MODES), who({ optional: true })],
      run({ gamemode }) { if (game.powers.setMode(gamemode)) tell("mode", pick(M.modes[gamemode])); else fail(...fill(M.sameMode, pick(M.modes[gamemode]))); } },
    { name: "time", help: { en: "day, noon, night, midnight or ticks", ru: "day, noon, night, midnight или такты" }, forms: [
      { args: ["set", time], run(v) { game.time.set(v.time); tell("time", v.time); } },
      { args: ["add", time], run(v) { game.time.add(v.time); tell("time", game.time.ticks); } },
      { args: ["query", arg.choice("what", ["daytime", "gametime", "day"])], run: ({ what }) => tell("timeIs", what === "daytime" ? game.time.ticks : what === "day" ? progress.days.length : Math.floor(progress.stats.time * 20)) }
    ] },
    { name: "weather", help: { en: "clear, snow or thunder", ru: "ясно, снег или гроза" }, args: [arg.choice("weather", ["clear", "snow", "rain", "thunder"])], run(v) { game.weather.set(v.weather === "rain" ? "snow" : v.weather); tell2(M.weather[v.weather]); } },
    { name: "give", help: { en: "elytra, snowballs, rockets and more", ru: "элитры, снежки, фейерверки и не только" }, args: [who(), arg.choice("item", Object.keys(ITEMS)), arg.integer("count", { min: 1, max: 64, optional: true })], run: ({ item, count }) => give(item, count) },
    { name: "summon", help: { en: "a creature, a rocket or lightning", ru: "существо, фейерверк или молния" }, args: [arg.choice("entity", () => [...game.things.kinds, "firework_rocket", "lightning_bolt", "ender_dragon", "herobrine"]), arg.position("pos", { optional: true })], run: ({ entity, pos }) => summon(entity, pos) },
    { name: "kill", help: { en: "respawn the honest way", ru: "честный способ вернуться на спавн" }, args: [arg.choice("targets", () => [...players(), "@e"], { optional: true })], run({ targets = "@s" }) {
      if (targets === "@e") { const n = game.things.dismiss(); if (n) tell("killedMany", n); else fail(...fill(M.nobody)); return; }
      if (targets === "akasymov") { reply("kill"); return; }
      game.die?.();
    } },
    { name: "effect", help: { en: "speed, jumps, night vision", ru: "скорость, прыжки, ночное зрение" }, forms: [
      { args: ["give", who(), arg.choice("effect", () => game.powers.effects), arg.integer("seconds", { min: 1, max: 1000000, optional: true }), arg.integer("amplifier", { min: 0, max: 10, optional: true })],
        run({ effect, seconds = 30, amplifier = 0 }) { game.powers.give(effect, seconds, amplifier + 1); tell("effect", pick(M.effects[effect]), me()); } },
      { args: ["clear", who({ optional: true })], run() { if (game.powers.clear()) tell("effectGone", me()); else fail(...fill(M.effectNone)); } }
    ] },
    { name: "particle", help: { en: "hearts, notes, totem and others", ru: "сердечки, ноты, тотем и другие" }, args: [arg.choice("name", ["heart", "angry", "note", "flame", "soul_flame", "smoke", "large_smoke", "campfire", "poof", "snow", "crit", "magic_crit", "glint", "spark", "glitter", "totem", "spell", "portal", "rune", "lava", "explosion", "petal", "firefly"]), arg.position("pos", { optional: true })],
      run({ name, pos }) { const [x, y, z] = pos ? real(pos) : ahead(2); game.particles.burst(name, [x, y + 1.2, z], { count: 24, spread: 0.6 }); tell("particle", name); } },
    { name: "playsound", help: { en: "any sound of the game", ru: "любой звук из игры" }, args: [arg.word("sound", () => Object.keys(audio.events).filter((name) => !name.startsWith("classic"))), arg.choice("source", ["master", "music", "record", "weather", "block", "hostile", "neutral", "player", "ambient", "voice", "ui"], { optional: true }), who({ optional: true })],
      run({ sound }) { if (!audio.has(sound)) { fail(...fill(M.noSound, sound)); return; } audio.prepare(sound).then(() => audio.play(sound)); tell("sound", sound, me()); } },
    { name: "music", help: { en: "play, stop or next", ru: "включить, выключить, следующая" }, args: [arg.choice("action", ["play", "stop", "next"])], run({ action }) {
      if (action === "stop") { setSetting("music", 0); tell("musicOff"); return; }
      if (settings.music === 0) setSetting("music", 0.5);
      if (audio.muted) audio.setMuted(false);
      if (action === "next") { audio.music.stop(0.6); audio.music.wait(0.8); } else audio.music.update();
      tell("musicOn");
    } },
    { name: "snowball", help: { en: "rain, if you have an umbrella", ru: "rain, если есть зонт" }, args: ["rain"], run() { game.things.rain(8); tell("rain"); } },
    { name: "fill", help: { en: "the island with blocks. Almost", ru: "залить остров блоками. Почти" }, args: [arg.text("from to block", [], { optional: true })], run: () => fail(...fill(M.filled)) },
    { name: "seed", help: { en: "the key of this world", ru: "ключ этого мира" }, run() { tell("seed", piece("[404]", { className: "green", title: pick(M.clickCopy), run: () => navigator.clipboard?.writeText("404").catch(() => {}) })); say(piece(pick(M.seedNote), { className: "gray" })); } },
    { name: "difficulty", help: { en: "peaceful, easy, normal, hard", ru: "мирная, лёгкая, нормальная, сложная" }, args: [arg.choice("difficulty", Object.keys(M.difficulties), { optional: true })], run(v) {
      if (!v.difficulty) tell("difficultyIs", pick(M.difficulties[difficulty]));
      else if (v.difficulty === difficulty) fail(...fill(M.difficultySame, pick(M.difficulties[difficulty])));
      else { difficulty = v.difficulty; tell("difficulty", pick(M.difficulties[difficulty])); }
    } },
    { name: "gamerule", help: { en: "doDaylightCycle: let the days pass", ru: "doDaylightCycle: пусть дни идут" }, forms: [
      { args: ["doDaylightCycle", arg.bool("value", { optional: true })], run({ value }) { if (value) game.time.cycle = value === "true"; tell(value ? "rule" : "ruleIs", "doDaylightCycle", String(game.time.cycle)); } },
      { args: ["doWeatherCycle", arg.bool("value", { optional: true })], run({ value }) { tell(value ? "rule" : "ruleIs", "doWeatherCycle", value ?? "false"); } },
      { args: ["keepInventory", arg.bool("value", { optional: true })], run: () => tell("keep") }
    ] },
    // ---- Talking ----
    { name: "say", help: { en: "to everybody at once", ru: "сказать сразу всем" }, args: [arg.text("message")], run: ({ message }) => tell("said", me(), message) },
    { name: "me", help: { en: "about yourself in the third person", ru: "о себе в третьем лице" }, args: [arg.text("action")], run: ({ action }) => tell("emote", me(), action) },
    { name: "msg", aliases: ["tell", "w"], help: { en: "a whisper to akasymov", ru: "шепнуть akasymov" }, args: [arg.choice("targets", ["akasymov"], { error: { en: "No player was found", ru: "Игрок не найден" } }), arg.text("message")], run({ message }) { say(piece(fill(M.whisper, "akasymov", message).join(""), { className: "gray italic" })); reply(message, true); } },
    { name: "title", help: { en: "big letters on the screen", ru: "большие буквы на весь экран" }, forms: [
      { args: [who(), arg.choice("place", ["title", "subtitle", "actionbar"]), arg.text("text")], run({ place: to, text }) {
        const words = text.replace(/^"(.*)"$/, "$1");
        if (to === "actionbar") gui.actionBar(words); else gui.title(to === "title" ? words : "", to === "subtitle" ? words : "");
      } },
      { args: [who(), "clear"], run() { gui.title(""); } }
    ] },
    { name: "list", help: { en: "who is online", ru: "кто онлайн" }, run: () => tell("list", 2, new Date().getFullYear(), `akasymov, ${me()}`) },
    // ---- Progress ----
    { name: "advancement", aliases: ["advancements"], help: { en: "list of what you have earned", ru: "список заработанного" }, forms: [
      { args: ["list"], run() {
        const got = ADVANCEMENTS.filter((a) => progress.advancements[a.id]);
        tell("advancements", me(), got.length);
        if (got.length) say(...got.flatMap((a, i) => [i ? ", " : "", piece(`[${pick(a.title)}]`, { className: a.frame === "challenge" ? "purple" : "green", title: pick(a.text), run() {} })]));
        if (got.length < ADVANCEMENTS.length) tell(game.isTouch ? "advancementsLeftTouch" : "advancementsLeft", ADVANCEMENTS.length - got.length);
        return "stay";
      } },
      { args: ["grant", arg.text("what", ["@s everything"], { optional: true })], run: () => fail(...fill(M.grant)) },
      { args: ["revoke", arg.text("what", ["@s everything"], { optional: true })], run: () => fail(...fill(M.revoke)) }
    ] },
    { name: "xp", aliases: ["experience_points"], help: { en: "your experience on this island", ru: "ваш опыт на этом острове" }, forms: [
      { args: ["query"], run: () => tell("xp", me(), progress.sections.length) }, { args: ["add", arg.text("amount", ["@s 100 levels"], { optional: true })], run: () => fail(...fill(M.xpAdd)) }
    ] },
    // ---- The server ----
    { name: "lang", help: { en: "en or ru", ru: "en или ru" }, args: [arg.choice("language", ["en", "ru"])], run({ language }) { setSetting("lang", language); tell("language"); } },
    { name: "shaders", help: { en: "fancy, fast or auto", ru: "детально, быстро или авто" }, args: [arg.choice("quality", ["fancy", "fast", "auto"])], run({ quality }) { setSetting("shaders", quality); tell("shaders", t(`options.shaders.${quality}`)); } },
    { name: "op", help: { en: "operator rights", ru: "права оператора" }, args: [arg.choice("targets", players, { optional: true })], run: ({ targets }) => fail(...fill(targets === "akasymov" ? M.op : M.opYou)) },
    { name: "plugins", aliases: ["pl"], help: { en: "what this server is made of", ru: "из чего собран сервер" }, run() {
      const { projects } = portfolio;
      tell("plugins", projects.length);
      say(...projects.flatMap((p, i) => [i ? ", " : "", piece(p.title, { className: p.paused ? "red" : "green", title: pick(p.role), run: () => read("projects", p.slug) })]));
      return "stay";
    } },
    { name: "ping", help: { en: "is anybody there", ru: "есть кто живой?" }, run: () => tell("ping") },
    { name: "stop", help: { en: "the server. Back to the title screen", ru: "остановить сервер и выйти в меню" }, run() { tell("stopping"); window.setTimeout(() => gui.toTitle(), 900); } },
    { name: "sudo", help: { en: "make me a sandwich", ru: "сделай мне бутерброд" }, args: [arg.text("command", ["make me a sandwich"], { optional: true })], run: () => fail(...fill(M.sudo)) },
    { name: "rm", help: { en: "please do not", ru: "лучше не надо" }, args: [arg.text("options", ["-rf /"], { optional: true })], run: () => fail(...fill(M.rm)) },
    { name: "exit", aliases: ["quit"], help: { en: "leave. In theory", ru: "выйти. Теоретически" }, run: () => tell("exit") },
    { name: "vim", help: { en: "the editor nobody leaves", ru: "редактор, из которого не выходят" }, run() { gui.award("quit"); tell("vim"); } }
  ];
  function tell2(text) { say(...fill(text)); }
}
