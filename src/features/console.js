// The chat as a console: T or Enter opens it, / opens it with a slash. Commands come from
// src/commands.js. Plain words go to whoever stands nearest (talk.js); beside akasymov, or if nobody can
// answer, his character says something out of a small list, with a tag that says it is an automatic one.
import { span } from "../chat.js";
import { commandTable } from "../commands.js";
import { ERRORS, createParser, explain, fill, usage } from "../command-parser.js";
import { pick, t } from "../lang.js";

const TEXT = {
  auto: { en: "[auto-reply] ", ru: "[автоответ] " },
  whispers: { en: "%s whispers to you: ", ru: "%s шепчет вам: " },
  failed: { en: "An unexpected error occurred trying to execute that command", ru: "При выполнении команды произошла непредвиденная ошибка" },
  quiet: { en: "Slow down, please", ru: "Помедленнее, пожалуйста" }
};

// What visitors say and what they hear. The first pattern that fits wins; then one of its lines by turns.
const ANSWERS = [
  [/^\/?(kill|убить|убью)$/i, { en: ["Nope. I am in creative."], ru: ["Не-а. Я в креативе."] }],
  [/hire|job|offer|vacanc|work with|freelanc|нанять|наня|оффер|ваканс|работ[аеуы]|сотрудни|заказ/i, {
    en: ["Yes, go ahead. Type /hire, that one gets to me.", "Telegram works better: /hire. This is just a script."],
    ru: ["Да, зовите. Наберите /hire, так дойдёт до меня.", "Лучше в Telegram: /hire. Тут отвечает скрипт."] }],
  [/price|cost|how much|rate|budget|сколько|цен[аыу]|стои(т|мость)|прайс|бюджет/i, {
    en: ["Depends on the task. Tell me what you need: /hire"],
    ru: ["Зависит от задачи. Напишите, что нужно: /hire"] }],
  [/contact|telegram|e-?mail|phone|reach|контакт|телеграм|почт|связаться|написать/i, {
    en: ["Telegram, email, GitHub: /contact"],
    ru: ["Telegram, почта, GitHub: /contact"] }],
  [/resume|résumé|\bcv\b|резюме/i, { en: ["/resume opens the PDF."], ru: ["/resume откроет PDF."] }],
  [/project|portfolio|проект|портфолио|кейс/i, { en: ["The houses around the plaza, one project in each. Or type /projects."], ru: ["Дома вокруг площади, в каждом по проекту. Или /projects."] }],
  [/skill|stack|react|node|python|typescript|\bgo\b|стек|навык|умее(шь|те)|технолог/i, { en: ["It's all in the cave with the ores: /tp forge. Short version: /skills."], ru: ["Всё в пещере с рудами: /tp forge. Если коротко, то /skills."] }],
  [/who are you|your name|about you|кто ты|кто вы|как (тебя|вас) зовут|о себе/i, {
    en: ["Abdurakhman, full-stack engineer from Tashkent. His script, to be exact. More: /about"],
    ru: ["Абдурахман, full-stack инженер из Ташкента. Точнее, его скрипт. Подробнее: /about"] }],
  [/bot\b|real|script|human|chatgpt|\bai\b|бот\b|живой|настоящ|скрипт|нейросет|ии\b/i, { en: ["Just a script. The real me is in Telegram: /hire"], ru: ["Просто скрипт. Настоящий я в Telegram: /hire"] }],
  [/herobrine|херобрин/i, { en: ["He was removed. I think."], ru: ["Его удалили. Вроде бы."] }],
  [/cat|kitten|кош|кот[а-я]*\b|котик/i, { en: ["The cat café: /tp cats. There is a bowl of fish inside."], ru: ["Котокафе: /tp cats. Там миска с рыбой."] }],
  [/creeper|крипер/i, { en: ["Aw man."], ru: ["Тут один живёт. Добрый."] }],
  [/game|parkour|fun|bored|игр|паркур|скучно|поиграть/i, { en: ["Parkour, dropper, TNT run, snowball range, lucky blocks. All in the compass, last slot."], ru: ["Паркур, дроппер, TNT Run, тир, лаки-блоки. Всё в компасе, последний слот."] }],
  [/new year|christmas|с новым|новый год|рождеств|с наступающим/i, { en: ["Happy New Year! The fireworks are on top of the tower."], ru: ["С наступающим! Салют — на вершине башни."] }],
  [/how are you|what'?s up|как (дела|ты|жизнь)|чё как/i, { en: ["Good, it's snowing. You?"], ru: ["Нормально, снег идёт. А у вас?"] }],
  [/thank|спасибо|благодар|спс/i, { en: ["You're welcome. Come back sometime."], ru: ["Не за что. Заходите ещё."] }],
  [/cool|awesome|nice|great|love|wow|круто|класс|огонь|имба|вау|нрав|красив|топ\b/i, { en: ["Thanks! Good to hear."], ru: ["Спасибо! Приятно."] }],
  [/bye|see you|good night|пока\b|до свидан|спокойной/i, { en: ["Bye! Mind the hole."], ru: ["Пока! Осторожно, там дыра."] }],
  [/^(:q!?|:wq!?)$/, { en: ["Didn't work."], ru: ["Не сработало."] }],
  [/help|помощь|помоги|что (тут|здесь) делать|команд/i, { en: ["/help has the whole list."], ru: ["Весь список — в /help."] }],
  [/\b(hi|hello|hey|yo|salom|assalom)\b|привет|здрав|здоров|хай\b|добр(ый|ое) |салом|салам|ку\b/i, {
    en: ["Hi! Ask about a project, or type /help."],
    ru: ["Привет! Спросите про проекты или наберите /help."] }],
  [/./, {
    en: ["Didn't get that. Try /help", "The script has no answer for that. Message me instead: /hire"],
    ru: ["Не понял. Попробуйте /help", "На это у скрипта ответа нет. Лучше напишите мне: /hire"] }]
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
    if (recent.length > 5) fail(pick(TEXT.quiet));
    else if (game.talk.ask(text, () => reply(text))) return "talk";
    else reply(text);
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
