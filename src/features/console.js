// The chat as a console: T or Enter opens it, / opens it with a slash. Commands come from
// src/commands.js; plain words get an answer of akasymov's character out of a small list, with
// a tag that says it is an automatic one.
import { span } from "../chat.js";
import { commandTable } from "../commands.js";
import { ERRORS, createParser, explain, fill, usage } from "../command-parser.js";
import { pick, t } from "../lang.js";

const TEXT = {
  auto: { en: "[auto-reply] ", ru: "[автоответ] " },
  whispers: { en: "%s whispers to you: ", ru: "%s шепчет вам: " },
  failed: { en: "An unexpected error occurred trying to execute that command", ru: "При выполнении команды произошла непредвиденная ошибка" },
  quiet: { en: "Please do not spam. Mojang is watching", ru: "Пожалуйста, не спамьте. Mojang всё видит" }
};

// What visitors say and what they hear. The first pattern that fits wins; then one of its lines by turns.
const ANSWERS = [
  [/^\/?(kill|убить|убью)$/i, { en: ["Nice aim. I am in creative mode."], ru: ["Метко. Но я в творческом режиме."] }],
  [/hire|job|offer|vacanc|work with|freelanc|нанять|наня|оффер|ваканс|работ[аеуы]|сотрудни|заказ/i, {
    en: ["Yes, I am open to offers. Type /hire and the real me will read it.", "Type /hire: Telegram is the fastest. The real me answers there, not a script."],
    ru: ["Да, предложения рассматриваю. Наберите /hire, там прочитает уже живой я.", "Наберите /hire: быстрее всего в Telegram. Там отвечает живой человек, а не скрипт."] }],
  [/price|cost|how much|rate|budget|сколько|цен[аыу]|стои(т|мость)|прайс|бюджет/i, {
    en: ["It depends on the task, and this script is bad at maths. Describe it in Telegram: /hire", "Emeralds accepted, but let us talk first: /hire"],
    ru: ["Зависит от задачи, а скрипт в математике слаб. Опишите её в Telegram: /hire", "Изумруды тоже беру, но сначала поговорим: /hire"] }],
  [/contact|telegram|e-?mail|phone|reach|контакт|телеграм|почт|связаться|написать/i, {
    en: ["Telegram, email and GitHub are behind /contact. Nobody checks this chat but the cats."],
    ru: ["Telegram, почта и GitHub — по команде /contact. Этот чат читают только кошки."] }],
  [/resume|résumé|\bcv\b|резюме/i, { en: ["Type /resume and you get a PDF. It is even searchable."], ru: ["Наберите /resume, откроется PDF. Поиск по нему работает."] }],
  [/project|portfolio|проект|портфолио|кейс/i, { en: ["There are houses around the plaza, one for every project. Or type /projects."], ru: ["Вокруг площади стоят дома, по одному на проект. Или просто /projects."] }],
  [/skill|stack|react|node|python|typescript|\bgo\b|стек|навык|умее(шь|те)|технолог/i, { en: ["The stack is in the forge, one ore per skill. The short way is /skills."], ru: ["Стек лежит в кузнице: одна руда — один навык. Коротко: /skills."] }],
  [/who are you|your name|about you|кто ты|кто вы|как (тебя|вас) зовут|о себе/i, {
    en: ["A scripted copy of Abdurakhman Kasymov, full-stack engineer from Tashkent. The original is at /about.", "The local boss. He does not bite and drops no loot. More at /about"],
    ru: ["Я скриптовая копия Абдурахмана Касымова, full-stack инженера из Ташкента. Оригинал — в /about.", "Местный босс. Не кусается, лута не роняет. Подробнее: /about"] }],
  [/bot\b|real|script|human|chatgpt|\bai\b|бот\b|живой|настоящ|скрипт|нейросет|ии\b/i, { en: ["A script with a pickaxe. About twenty phrases, all of them honest. The human is at /hire."], ru: ["Скрипт с киркой. Фраз двадцать, зато все честные. Человек — в /hire."] }],
  [/herobrine|херобрин/i, { en: ["Herobrine? Removed. Do not look behind you, by the way."], ru: ["Херобрин? Удалён. Кстати, не оборачивайтесь."] }],
  [/cat|kitten|кош|кот[а-я]*\b|котик/i, { en: ["The café is past the plaza: /tp cats. Bring fish."], ru: ["Котокафе за площадью: /tp cats. Рыба приветствуется."] }],
  [/creeper|крипер/i, { en: ["Aw man."], ru: ["Aw man. Хотя этот мирный."] }],
  [/game|parkour|fun|bored|игр|паркур|скучно|поиграть/i, { en: ["Parkour, dropper, TNT run, lucky blocks: all in the compass in the last slot."], ru: ["Паркур, дроппер, TNT Run, лаки-блоки: всё есть в компасе, он в последнем слоте."] }],
  [/new year|christmas|с новым|новый год|рождеств|с наступающим/i, { en: ["Happy New Year! The tree is real, I placed every block myself."], ru: ["С наступающим! Ёлка настоящая, каждый блок ставил сам."] }],
  [/how are you|what'?s up|как (дела|ты|жизнь)|чё как/i, { en: ["All tests are green. And you?"], ru: ["Все тесты зелёные. А у вас?"] }],
  [/thank|спасибо|благодар|спс/i, { en: ["You are welcome. Take a snowball for the road."], ru: ["Не за что. Возьмите снежок на дорожку."] }],
  [/cool|awesome|nice|great|love|wow|круто|класс|огонь|имба|вау|нрав|красив|топ\b/i, { en: ["Thank you! Like, subscribe and ring the bell. The bell is on the plaza, by the way."], ru: ["Спасибо! Ставьте лайк и звоните в колокол. Колокол, кстати, на площади."] }],
  [/bye|see you|good night|пока\b|до свидан|спокойной/i, { en: ["See you! The bed is in the next version."], ru: ["До встречи! Кровать будет в следующей версии."] }],
  [/^(:q!?|:wq!?)$/, { en: ["This is the chat. Vim is the other way."], ru: ["Это чат. Vim в другой стороне."] }],
  [/help|помощь|помоги|что (тут|здесь) делать|команд/i, { en: ["Type /help. The list is long, some of it is even useful."], ru: ["Наберите /help. Список длинный, кое-что даже полезно."] }],
  [/\b(hi|hello|hey|yo|salom|assalom)\b|привет|здрав|здоров|хай\b|добр(ый|ое) |салом|салам|ку\b/i, {
    en: ["Hi! I am a script, but a friendly one. Ask me about projects, or type /help.", "Hello! Nice of you to drop by. /help knows everything I do not."],
    ru: ["Привет! Я скрипт, но дружелюбный. Спросите про проекты или наберите /help.", "Здравствуйте! Хорошо, что зашли. Чего не знаю я, знает /help."] }],
  [/./, {
    en: ["Deep. My script has no branch for that. Try /help", "Noted. The real me reads Telegram, though: /hire", "404: answer not found. But there is /help"],
    ru: ["Глубоко. Такой ветки в моём скрипте нет. Загляните в /help", "Записал. Но живой я читает Telegram: /hire", "404: ответ не найден. Зато есть /help"] }]
];

export function consoleCommands(game) {
  const { gui, audio } = game;
  const { box } = gui;
  const commands = new Map(), aliases = new Map();
  const find = (name) => commands.get(name.toLowerCase()) ?? commands.get(aliases.get(name.toLowerCase()));
  const parser = createParser({ find, names: () => [...commands.values()].filter((c) => !c.hidden).map((c) => c.name).sort() });

  game.commands = {
    get list() { return [...commands.values()]; },
    find,
    /** { name, aliases, help: { en, ru }, args, run } or { ..., forms: [{ args, run }] }; see src/commands.js. */
    add({ forms, args = [], run, ...command }) {
      commands.set(command.name, { ...command, forms: forms ?? [{ args, run }] });
      for (const alias of command.aliases ?? []) aliases.set(alias, command.name);
    },
    usage: ({ name, forms }) => forms.map((form) => usage(name, form)),
    /** Runs a line, with or without its slash, and says what came of it. */
    run
  };

  // ---------- What is said back ----------

  const COLOURS = { red: "red" };
  const say = (...parts) => gui.chat(...parts);
  const fail = (...parts) => say(...parts.map((part) => (part instanceof Node ? part : span(part, COLOURS.red))));
  const piece = (text, options = {}) => (options.run || options.title ? box.piece(text, options) : span(text, options.className));
  const offer = (text) => box.offer(text);

  const used = new Map(); // line by line
  let timer = 0;
  // akasymov's character answers after a moment, as if he had to take the gloves off.
  function reply(text, whisper = false) {
    const found = ANSWERS.find(([pattern]) => pattern.test(text))[1], n = used.get(found) ?? 0;
    used.set(found, n + 1);
    const line = pick(found)[n % pick(found).length];
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (gui.atTitle) return;
      // Commands inside the answer can be clicked.
      const parts = line.split(/(\/[a-z]+(?: cats)?)/).filter(Boolean).map((part) => (/^\/[a-z]/.test(part) && find(part.slice(1).split(" ")[0]) ? piece(part, { className: "aqua", title: part, run: () => offer(part) }) : part));
      if (whisper) say(...fill(TEXT.whispers, "akasymov").map((part) => span(part, "gray italic")), span(pick(TEXT.auto), "darkgray"), ...parts);
      else say("<akasymov> ", span(pick(TEXT.auto), "darkgray"), ...parts);
      game.owner?.is && audio.play("pop", { volume: 0.4 });
    }, 900 + Math.random() * 700);
  }

  function run(line) {
    const text = line.trim().replace(/^\//, "");
    const parsed = parser.parse(text);
    gui.award("command");
    if (parsed.error) {
      // The game's two red lines: what is wrong, and the place in the text.
      const at = Math.min(text.length, parsed.error.at);
      fail(parsed.error.message);
      const place = piece("", { title: `/${text}`, run: () => offer(`/${text}`) });
      place.classList.add("gray");
      place.append(`${at > 10 ? "..." : ""}${text.slice(Math.max(0, at - 10), at)}`, span(text.slice(at), "red underline"), span(pick(ERRORS.here), "red italic"));
      say(place);
      return "stay";
    }
    try { return parsed.form.run(parsed.values); } catch (error) {
      console.error(error);
      fail(pick(TEXT.failed));
      return "stay";
    }
  }

  // ---------- The line ----------

  box.complete = (text, cursor) => {
    if (!text.startsWith("/")) {
      const start = text.slice(0, cursor).lastIndexOf(" ") + 1, typed = text.slice(start, cursor).toLowerCase();
      return { pieces: [{ text, colour: "" }], list: typed.length > 1 ? ["akasymov"].filter((name) => name.startsWith(typed) && name !== typed) : [], hints: [], start };
    }
    const typed = text.slice(1, Math.max(1, cursor)), { start, list, hints, mistake } = parser.suggest(typed);
    return { pieces: [{ text: "/", colour: "gray" }, ...parser.paint(text.slice(1))], list, hints, start: start + 1, mistake: mistake && cursor === text.length ? explain(typed, mistake) : null };
  };
  let recent = [];
  box.send = (text) => {
    if (text.startsWith("/")) return run(text);
    say(`<${t("chat.player")}> ${text}`);
    const now = performance.now();
    recent = [...recent.filter((time) => now - time < 8000), now];
    if (recent.length > 5) fail(pick(TEXT.quiet)); else reply(text);
    return "stay";
  };
  for (const command of commandTable(game, { say, fail, piece, offer, reply })) game.commands.add(command);

  game.openChat = (text = "") => { if (!gui.screen && !game.reader.open) box.show(text); };
  game.on("key", (code, event) => {
    const slash = event.key === "/" || code === "NumpadDivide";
    if (!slash && code !== "KeyT" && code !== "Enter" && code !== "NumpadEnter") return;
    event.preventDefault(); // or the letter lands in the line
    game.openChat(slash ? "/" : "");
  });
}
