// The villagers without the AI: when nobody answers behind /api/talk (no connection, or the free answers of the day are used
// up), what the visitor wants is found by its words, so that a request still changes something in the world.
// plain(who, text, here) -> { text, deeds } as from the server, or null where the words say nothing that is known here.
// here: where the visitor is, from game.where() (where.js), for "where am I?" and "what is this?".
import { pick } from "../lang.js";
import { settings } from "../settings.js";
import { WARPS } from "../places.js";

// The words as people type them: Russian, Russian in Latin letters, Uzbek and English. The first rule that fits is taken.
// B and E: beginning and end of a word, \b knows Latin letters only.
const B = "(?<![a-zа-яёўқғҳ'])", E = "(?![a-zа-яёўқғҳ'])";
const words = (...list) => new RegExp(`${B}(?:${list.join("|")})`, "i");
const only = (list, deeds) => ({ list, deeds });
const RULES = [
  [words("не уходи", "не улетай", "не надо", "не кидай", "не танцуй", "хватит", "прекрати", "ketma"), [["stay"]]],
  [words("уйди", "уходи", "улетай", "улети", "отстань", "отвали", "исчезни", "сгинь", "проваливай", "uydi", "uletay", "uleti", "otstan", "otvali", "ket" + E, "go away", "leave me", "get lost"), [["leave"]]],
  [words("иди сюда", "лети сюда", "подойди", "вернись", "ко мне", "idi syuda", "syuda", "vernis", "podoydi", "bu ?yoqqa", "kel" + E, "come here", "come back", "come" + E), [["come"]]],
  [words("пойд[её]м", "пошли", "за мной", "со мной", "следуй", "poyd[ye]+m", "poshli", "za mnoy", "ketdik", "yur" + E, "follow", "let'?s go"), [["follow"]]],
  [words("стой", "стоять", "подожди", "жди", "оставайся", "stoy" + E, "podojdi", "to'?xta", "stay", "wait" + E), [["stay"]]],
  [words("домой", "на место", "domoy", "uyga", "go home"), [["home"]]],
  [words("танц", "потанц", "спляш", "пляш", "tants", "tanc", "raqs", "dance"), [["dance"]]],
  [words("прыг", "попрыг", "подпрыг", "prig", "pryg", "sakra", "jump"), [["jump"]]],
  [words("снежк", "снежок", "снежки", "snejk", "snezhk", "qor ?to'?p", "snowball", "snow fight"), [["snowfight"]]],
  [words("вырасти", "стань больш", "увелич", "гигант", "великан", "katta bo'?l", "giant", "grow", "be big"), [["giant"]]],
  [words("уменьш", "стань мал", "стань мелк", "kichik", "shrink", "be small", "tiny"), [["tiny"]]],
  [words("сделай ночь", "пусть будет ночь", "включи ночь", "хочу ночь", "(?<!доброй )ночь" + E, "noch" + E, "tun" + E, "night"), [["night"]]],
  [words("сделай день", "пусть будет день", "включи день", "(?<!добрый )день" + E, "утро", "светло", "den" + E, "kun" + E, "day" + E, "morning"), [["day"]]],
  [words("закат", "(?<!добрый )вечер", "zakat", "sunset", "evening"), [["sunset"]]],
  [words("гроз", "молни", "буря", "шторм", "groza", "molni", "chaqmoq", "storm", "thunder", "lightning"), [["storm"], ["lightning"]]],
  [words("убери снег", "выключи снег", "без снега", "останови снег", "ясно" + E, "stop the snow", "no snow", "clear"), [["clear"]]],
  [words("снег", "sneg", "qor" + E, "snow"), [["snow"]]],
  [words("салют", "фейерверк", "saly?ut", "feyerverk", "mushak", "firework"), [["fireworks"]]],
  [words("выключи музык", "по?тише", "тише", "тишин", "stop music", "quiet"), [["quiet"]]],
  [words("музык", "песн", "включи трек", "muz[iy]k", "qo'?shiq", "music", "song"), [["music"]]],
  [words("подкинь", "подбрось", "хочу летать", "podkin", "throw me", "toss me"), [["toss"]]],
  [words("быстр", "скорост", "ускор", "tez" + E, "speed", "faster"), [["fast"]]],
  [words("элитр", "крыль", "elitr", "elytra", "wings"), [["gift", "elytra"]]],
  [words("алмаз", "almaz", "olmos", "diamond"), [["gift", "diamond"]]],
  [words("печень", "поесть", "есть хочу", "голод", "pechen", "cookie", "hungry", "food"), [["gift", "cookie"]]],
  [words("подар", "дай что", "podar", "sovg'?a", "gift", "present", "give me"), [["gift", "golden_apple"]]],
  [words("крипер", "creeper"), [["summon", "creeper"]]],
  [words("призови кот", "хочу кот", "ещ[её] кот", "дай кот", "mushuk", "cat please", "summon a? ?cat"), [["summon", "cat"]]],
  [words("кофе", "kofe", "qahva", "coffee"), only("ayalito", [["coffee"]])],
  [words("рыб", "заброс", "улов", "клюёт", "клюет", "baliq", "fish", "cast" + E), only("smari", [["cast"]])],
  [words("сцен", "барабан", "stage", "drum"), only("anilay", [["show"]])],
  [words("кузн", "наковальн", "молот", "куй" + E, "anvil", "forge"), only("ironlab", [["anvil"]])]
];
// The places of WARPS as people call them, the first that fits; and the words that ask to be led or teleported there.
const PLACES = [
  ["dropper", words("дроп+ер", "drop+er")], ["parkour", words("паркур", "parkou?r")], ["tntrun", words("tnt", "тнт", "динамит")],
  ["range", words("тир[уеа]?" + E, "мишен", "tir" + E, "range", "target")], ["lucky", words("лаки", "lucky")], ["portal", words("портал", "2011", "старые текстур", "portal", "old textures")],
  ["commits", words("коммит", "комит", "гитхаб", "github", "commit", "kommit")], ["forge", words("кузн", "навык", "руд[аыуе]", "skill", "forge", "kuzn", "navyk")],
  ["mine", words("шахт", "вагонет", "опыт", "shaxt", "shakht", "vagonet", "mine" + E, "minecart", "cart" + E, "experience")],
  ["tower", words("башн", "контакт", "элитр", "bashn", "kontakt", "tower", "contact", "elytra")],
  ["cats", words("кош", "кот(?:ы|ам|ов|ик|окаф|ейк|ятам)", "kot(?:y|am|ov)", "koshk", "cats?" + E, "cat caf")],
  ["playlist", words("плейлист", "музыкальн\\S* комнат", "яндекс", "pleylist", "playlist", "music room", "yandex")],
  ["garden", words("источник", "онсен", "лис", "горяч", "сад[уае]?" + E, "onsen", "hot spring", "spring", "garden", "fox")],
  ["spawn", words("спавн", "спаун", "начал[оау]" + E, "spawn")],
  ["owner", words("ёлк", "елк", "akasym", "акасым", "касым", "хозя", "автор", "владел", "yolk", "tree", "owner")],
  ["montix", words("картин", "рису", "рисова", "нарису", "нарисова", "монтикс", "kartin", "risu", "risova", "montix", "pictures?", "drawing", "draw" + E, "paint")],
  ["projects", words("проект", "дом(?:а|ам|ов|ик|ики)?" + E, "площад", "proekt", "project", "houses", "plaza")]
];
// What a place is called in a line where the name of its section would sound odd ("Teleport: About Me").
const CALLED = { owner: { en: "the New Year tree", ru: "Ёлка" }, projects: { en: "the houses of the projects", ru: "Дома проектов" }, mine: { en: "the mine", ru: "Шахта" }, forge: { en: "the hall of skills", ru: "Зал навыков" }, tower: { en: "the top of the tower", ru: "Вершина башни" }, commits: { en: "the wall of commits", ru: "Стена коммитов" } };
const TP = words("тп", "тэпэ", "тепн", "телепорт", "перенеси", "перемести", "закинь меня", "отправь меня", "верни меня", "tp" + E, "tpsh", "teleport", "warp", "send me", "beam me");
const LEAD = words("отвед", "провед", "провод", "довед", "веди", "покажи дорогу", "покажи путь", "покажи,? где", "как пройти", "как дойти", "как попасть", "как добраться", "пойд[её]м", "пошли", "ид[её]м", "otvedi", "provedi", "provodi", "take me", "lead me", "guide me", "show me the way", "bring me", "walk me", "how do i get", "how to get", "let'?s go", "go to");
const WHERE = words("где я" + E, "где мы" + E, "где нахожусь", "куда я попал", "gde ya" + E, "qayerdaman", "where am i", "where are we");
const WHAT = words("что это", "это что", "что за штук", "chto eto", "bu nima", "what is (?:this|that)", "what'?s (?:this|that)");
const LINES = {
  done: {
    ru: ["Сделано. «Пожалуйста» обычно говорят до просьбы, а не после.", "Ладно. Но запомню, кто просил.", "Готово. Претензии к результату не принимаются.", "Уже. Вы бы ещё вчера попросили."],
    en: ["Done. Most people say please before, not after.", "Fine. But I'll remember who asked.", "Done. No complaints about the result.", "Already. You could have asked yesterday."]
  },
  rude: {
    ru: ["Сильно. Ругаться с жителем из кубиков и проигрывать - это надо уметь.", "Ты пришёл в чужой мир, а хамишь так, будто за него платил.", "Записал. Дата, подпись, свидетели - кошки.", "Мат засчитан, аргумента так и не увидел."],
    en: ["Strong. Swearing at a villager made of cubes, and losing.", "You're in someone else's world, talking like you paid for it.", "Noted. Date, signature, and the cats as witnesses.", "Swearing counted. Still no argument."]
  },
  place: { ru: ["Туда: /tp %s", "Это вот здесь: /tp %s"], en: ["That way: /tp %s", "Right here: /tp %s"] },
  lead: { ru: ["Летите за мной: %s.", "Показываю дорогу: %s."], en: ["Follow me: %s.", "This way: %s."] },
  shown: { ru: ["Тихоня покажет дорогу: %s."], en: ["The allay will show you the way: %s."] },
  tp: { ru: ["Переношу: %s.", "Телепорт: %s."], en: ["Sending you there: %s.", "Teleport: %s."] },
  here: { ru: ["Вы %s."], en: ["You are %s."] },
  near: { ru: ["Рядом: %s."], en: ["Near you: %s."] },
  sees: { ru: ["Перед вами: %s."], en: ["In front of you: %s."] },
  hello: { ru: ["Здравствуйте. Руками не трогать, снег не есть, вопросы задавать.", "Здравствуйте. Дома на площади, ответы у жителей, кошки сами по себе."], en: ["Hello. Don't touch, don't eat the snow, do ask.", "Hello. Houses on the plaza, answers from the villagers, the cats answer to nobody."] },
  contact: { ru: ["По работе - прямо к нему: /hire"], en: ["For work, go straight to him: /hire"] }
};
const RUDE = words("ху[йеяию]", "пошёл ты", "пошел ты", "пизд", "бля", "[её]б", "сук[аи]", "мудак", "дебил", "идиот", "тупо?й", "лох" + E, "говно", "hu[yi]", "pizd", "bly?a", "suka", "jinni", "ahmoq", "fuck", "shit", "bitch", "idiot", "stupid");
const WORK = words("заказ", "цен", "сколько сто", "вакан", "нанять", "резюме", "связаться", "контакт", "hire", "price", "contact", "job" + E);
const HELLO = words("привет", "здравств", "добр(?:ый|ое|ой)", "салам", "дарова", "хай" + E, "privet", "darova", "salom", "assalom", "hello", "hi" + E, "hey" + E);
const ANSWERS = [[["lightning"]], [["toss"]], [["turn"]], [["snowfight"]], []];

let turn = 0;
const next = (list) => list[(turn += 1) % list.length];

export function plain(who, text, here = null) {
  const said = text.toLowerCase(), ru = settings.lang === "ru";
  const line = (name, value) => next(LINES[name][ru ? "ru" : "en"]).replace("%s", value);
  // "Take me to...", "teleport me to...": before the rules, where "пошли" alone means "come along".
  const asked = PLACES.find(([, test]) => test.test(said))?.[0], warp = asked && WARPS.find(({ id }) => id === asked), name = warp && (CALLED[warp.id] ?? warp.name)[ru ? "ru" : "en"];
  if (warp && TP.test(said)) return { text: line("tp", name), deeds: [["tp", warp.id]] };
  if (warp && LEAD.test(said)) return { text: line(who === "allay" ? "lead" : settings.allay === "off" ? "tp" : "shown", name), deeds: [["lead", warp.id]] };
  if (here?.at && WHERE.test(said)) return { text: [line("here", here.at), here.near?.[0] && line("near", here.near[0].replace(/ \([^)]*\)$/, ""))].filter(Boolean).join(" "), deeds: [] };
  if (here?.sees && WHAT.test(said) && said.length < 40) return { text: line("sees", here.sees), deeds: [] };
  for (const [words_, deeds] of RULES) {
    if (!words_.test(said) || (deeds.list && deeds.list !== who)) continue;
    if (who === "allay" && deeds[0]?.[0] === "home") return { text: line("done"), deeds: [["leave"]] };
    return { text: line("done"), deeds: deeds.deeds ?? deeds };
  }
  const place = warp ?? WARPS.find(({ id, name }) => [id, name.en, name.ru].some((word) => word && word.length > 3 && said.includes(word.toLowerCase().slice(0, Math.max(4, word.length - 1)))));
  if (place) return { text: line("place", place.id), deeds: [] };
  if (WORK.test(said)) return { text: line("contact"), deeds: [] };
  if (RUDE.test(said)) return { text: line("rude"), deeds: next(ANSWERS) };
  if (HELLO.test(said)) return { text: line("hello"), deeds: [] };
  return null;
}
