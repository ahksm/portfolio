// What the allay says aloud, made out of what it writes in the chat. A voice reads exactly what it is given, so the text is
// prepared first: no commands, deeds, links, handles, emoji or markdown; numbers and years as words; no lists; a few short
// sentences at most. Read by the page (src/speech.js) and by the Worker (worker/speak.js), so that both make the same words
// out of a line and a line voiced once is found again. speakable(speakable(x)) is speakable(x).

const MOST = 300; // characters: what one would listen to before going on to read the chat

// The language of a line, as far as a voice is concerned: "ru", "en", or null for anything else (Uzbek, Kazakh...), which
// no voice of ours can read.
export function languageOf(text) {
  const line = String(text ?? "");
  if (/[ўқғҳәіңұүөһ]/iu.test(line)) return null;
  if ((line.match(/\p{Script=Cyrillic}/gu) ?? []).length >= 2) return "ru";
  const words = line.match(/[a-z']+/gi) ?? [];
  if (!words.length) return null;
  const common = words.filter((word) => ENGLISH.has(word.toLowerCase())).length;
  return common >= Math.max(1, words.length / 12) ? "en" : null;
}
const ENGLISH = new Set(("the a an is are was were be been you your i i'm it it's its this that these here there and or but to of in on at by for " +
  "with from as what where who how why when can will would do does not no yes me my he his him she her we our they them all one " +
  "just now go come see look get let's let hi hello hey ok okay sure thanks thank please if so up down out about like has have had " +
  "more than over very much many some any every also too only well into off under again next back there's that's he's she's").split(" "));

// How names are said. Russian voices read a Latin word letter by letter or in English, so the names that come up most are
// written as they sound.
const SAY = {
  ru: [[/@?akasymov\b/gi, "Акасымов"], [/\bSorevis\b/gi, "Соревис"], [/\bAyalito\b/gi, "Аялито"], [/\bGenesis\b/gi, "Дженезис"],
    [/\bAnilay\b/gi, "Анилэй"], [/\bMontix\b/gi, "Монтикс"], [/\bIron ?Lab\b/gi, "Айрон Лаб"], [/\bsmari\b/gi, "смари"], [/\bKartext\b/gi, "Картекст"],
    [/\bUzum\b/g, "Узум"], [/\bCodico\b/gi, "Кодико"], [/\bStylemix\b/gi, "Стайлмикс"], [/\bGit[Hh]ub\b/g, "Гитхаб"], [/\bTelegram\b/gi, "Телеграм"],
    [/\bMinecraft\b/gi, "Майнкрафт"], [/\bTNT Run\b/gi, "Ти-эн-ти ран"], [/\bYouTube\b/gi, "Ютуб"], [/\bTikTok\b/gi, "Тикток"],
    [/\bInstagram\b/gi, "Инстаграм"], [/(?<=на )Go\b/g, "Го"], [/&/g, " и "]],
  en: [[/@akasymov\b/gi, "akasymov"], [/\bIronLab\b/g, "Iron Lab"], [/\bsmari\b/g, "Smari"], [/&/g, " and "]]
};

/** The words to say for text in lang ("en" | "ru"); "" if there is nothing worth saying. */
export function speakable(text, lang = languageOf(text)) {
  if (lang !== "ru" && lang !== "en") return "";
  let line = String(text ?? "").replace(/<think>[\s\S]*?(<\/think>|$)/g, "");
  line = cutList(line);
  line = line
    .replace(/\[[^\]]*\]/g, " ") // deeds: [lead commits]
    .replace(/(^|\s)\/(tp|project|warp|go)\s+(?!(?:and|or|to|the|a|и|или)\b)[a-z][\w-]*/gi, "$1") // /tp projects
    .replace(/(^|\s)\/[a-z]+\b/gi, "$1") // /help
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, " ")
    .replace(/\b(?:t\.me|github\.com|music\.yandex\.\w+)\/\S*/gi, " ")
    .replace(/\S+@\S+\.\w+/g, " ") // e-mail
    .replace(/\b([a-z][\w-]*)\.(?:com|ru|uz|me|io|dev|org|net|app|ai)\b(?:\/[^\s,!?;:]*)?/gi, "$1") // sorevis.com: the name says enough
    .replace(/@(?!akasymov\b)\w+/gi, " ") // other handles
    .replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\uFE0F\u200D\u20E3]/gu, " ")
    .replace(/[→←↑↓⇒•·★☆♥♡✓✔✗✘©®™§¶|<>{}^~=#`]/g, " ")
    .replace(/(?<![\p{L}\d])[*_]+|[*_]+(?![\p{L}\d])/gu, " ") // **bold**, _italic_
    .replace(/[\p{Cc}\p{Cf}\s]+/gu, " ");
  for (const [find, put] of SAY[lang]) line = line.replace(find, put);
  line = lang === "ru" ? russianNumbers(line) : englishNumbers(line);
  line = line.replace(/\s*;\s*/g, ". ") // short sentences
    .replace(/\s+([.,!?…:)»])/g, "$1").replace(/([(«])\s+/g, "$1")
    .replace(/([,:])(?:\s*[,:])+/g, "$1").replace(/[,:]\s*([.!?…])/g, "$1").replace(/^[\s,.:;!?…—–-]+/, "")
    .replace(/([.!?…])(?:\s*[.,:])+/g, "$1")
    .replace(/(^|[.!?…]\s+)(\p{Ll})/gu, (all, before, letter) => before + letter.toUpperCase())
    .replace(/\s+/g, " ").trim();
  line = shorter(line);
  if (!/\p{L}{2}/u.test(line)) return "";
  line = line.replace(/[\s,:;—–-]+$/, "");
  return /[.!?…»)"]$/.test(line) ? line : `${line}.`;
}

// A list is not read: what comes before it is, without the sentence that announces it ("Here they are:").
function cutList(text) {
  const marker = /(?:^|\n|:)[ \t]*(?:[-–•*]|\d{1,2}[.)])[ \t]+(?=\S)|•/m.exec(text);
  if (!marker) return text;
  let before = text.slice(0, marker.index + (marker[0].startsWith(":") ? 1 : 0)).trimEnd();
  if (before.endsWith(":")) before = before.slice(0, Math.max(...[".", "!", "?", "…", "\n"].map((mark) => before.lastIndexOf(mark))) + 1);
  return before;
}

// At most MOST characters, in whole sentences; one sentence longer than that ends at a comma.
function shorter(line) {
  if (line.length <= MOST) return line;
  const sentences = line.match(/[^.!?…]+[.!?…]+["»)]*\s*|[^.!?…]+$/g) ?? [line];
  let kept = "";
  for (const sentence of sentences) { if ((kept + sentence).trim().length > MOST) break; kept += sentence; }
  if (kept.trim()) return kept.trim();
  const comma = line.lastIndexOf(",", MOST);
  return comma > 60 ? `${line.slice(0, comma)}.` : "";
}

// ----- Numbers in English -----

const ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = ",,twenty,thirty,forty,fifty,sixty,seventy,eighty,ninety".split(",");
function english(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : "");
  if (n < 1000) return `${ONES[Math.floor(n / 100)]} hundred${n % 100 ? ` ${english(n % 100)}` : ""}`;
  for (const [size, name] of [[1e9, "billion"], [1e6, "million"], [1e3, "thousand"]]) {
    if (n >= size) return `${english(Math.floor(n / size))} ${name}${n % size ? ` ${english(n % size)}` : ""}`;
  }
  return String(n);
}
function englishYear(n) { // 2005: two thousand five; 2026: twenty twenty-six; 1905: nineteen oh five
  const rest = n % 100;
  if ((n >= 2000 && n < 2010) || n % 1000 === 0) return english(n);
  if (!rest) return `${english(n / 100)} hundred`;
  return `${english(Math.floor(n / 100))} ${rest < 10 ? `oh ${ONES[rest]}` : english(rest)}`;
}
const ORDINAL = { one: "first", two: "second", three: "third", five: "fifth", eight: "eighth", nine: "ninth", twelve: "twelfth" };
const englishOrdinal = (n) => english(n).replace(/(\w+)$/, (word) => ORDINAL[word] ?? (word.endsWith("y") ? `${word.slice(0, -1)}ieth` : `${word}th`));

function englishNumbers(line) {
  return line
    .replace(/(\d),(?=\d{3}\b)/g, "$1")
    .replace(/\b(\d{1,9})(st|nd|rd|th)\b/gi, (all, n) => englishOrdinal(Number(n)))
    .replace(/\b(\d+)\.(\d+)\b(?!\.\d)/g, (all, whole, part) => `${english(Number(whole))} point ${[...part].map((d) => ONES[d]).join(" ")}`)
    .replace(/\b(\d{1,9})\s?%/g, (all, n) => `${english(Number(n))} percent`)
    .replace(/(?<=\d)\s?[-–]\s?(?=\d)/g, " to ")
    .replace(/(?<![\d.:])\b(1[1-9]\d\d|20\d\d)(s?)\b(?![.:]\d)/g, (all, n, many) => (many ? `${englishYear(Number(n)).replace(/y$/, "ie")}s` : englishYear(Number(n))))
    .replace(/\+(?=\d)/g, " plus ")
    .replace(/(?<![\d.:])\b\d{1,9}\b(?![.:]\d)/g, (n) => english(Number(n)));
}

// ----- Numbers in Russian -----
// A natural voice gets Russian numbers right by itself, with the case the sentence wants; a wrong case is worse than digits.
// So only what is certain becomes words: years with a word for the case after them ("2011 года", "2011-й", "90-х"), and a
// number where the plain form is the right one: not after a preposition that wants another case, not 1 or 2 before a
// word whose gender is not known.

const RU_ONES = "ноль один два три четыре пять шесть семь восемь девять десять одиннадцать двенадцать тринадцать четырнадцать пятнадцать шестнадцать семнадцать восемнадцать девятнадцать".split(" ");
const RU_TENS = ",,двадцать,тридцать,сорок,пятьдесят,шестьдесят,семьдесят,восемьдесят,девяносто".split(",");
const RU_HUNDREDS = ",сто,двести,триста,четыреста,пятьсот,шестьсот,семьсот,восемьсот,девятьсот".split(",");
const plural = (n, [one, few, many]) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many);
function under(n, she = false) { // 0 < n < 1000
  const words = [RU_HUNDREDS[Math.floor(n / 100)]], rest = n % 100;
  if (rest >= 20) words.push(RU_TENS[Math.floor(rest / 10)]);
  const last = rest >= 20 ? rest % 10 : rest;
  if (last) words.push(she && last === 1 ? "одна" : she && last === 2 ? "две" : RU_ONES[last]);
  return words.filter(Boolean).join(" ");
}
function russian(n, gender = "he") {
  if (n === 0) return RU_ONES[0];
  const words = [];
  for (const [size, forms, she] of [[1e9, ["миллиард", "миллиарда", "миллиардов"], false], [1e6, ["миллион", "миллиона", "миллионов"], false], [1e3, ["тысяча", "тысячи", "тысяч"], true]]) {
    const count = Math.floor(n / size) % 1000;
    if (count) words.push(count === 1 && size === 1e3 ? "тысяча" : `${under(count, she)} ${plural(count, forms)}`);
  }
  if (n % 1000) words.push(gender === "it" && n % 10 === 1 && n % 100 !== 11 ? under(n % 1000).replace(/один$/, "одно") : under(n % 1000, gender === "she"));
  return words.join(" ");
}
// Ordinals: the stem of the last part, and its endings: usual (пятый), stressed (второй) or soft (третий).
const ORD_UNITS = ["", "перв", "втор", "трет", "четвёрт", "пят", "шест", "седьм", "восьм", "девят"];
const ORD_TEENS = ["десят", "одиннадцат", "двенадцат", "тринадцат", "четырнадцат", "пятнадцат", "шестнадцат", "семнадцат", "восемнадцат", "девятнадцат"];
const ORD_TENS = ["", "", "двадцат", "тридцат", "сороков", "пятидесят", "шестидесят", "семидесят", "восьмидесят", "девяност"];
const ORD_HUNDREDS = ["", "сот", "двухсот", "трёхсот", "четырёхсот", "пятисот", "шестисот", "семисот", "восьмисот", "девятисот"];
const ENDINGS = { // the case: [usual, stressed, soft]
  he: ["ый", "ой", "ий"], of: ["ого", "ого", "ьего"], in: ["ом", "ом", "ьем"], to: ["ому", "ому", "ьему"], it: ["ое", "ое", "ье"],
  they: ["ые", "ые", "ьи"], many: ["ых", "ых", "ьих"]
};
const STRESSED = ["втор", "шест", "седьм", "восьм", "сороков"];
function ordinal(n, form) { // 0 < n < 5000; null where it is not known
  const end = (stem) => stem + ENDINGS[form][stem === "трет" ? 2 : STRESSED.includes(stem) ? 1 : 0];
  const thousands = Math.floor(n / 1000), rest = n % 1000, tail = rest % 100;
  if (!rest) return thousands <= 4 ? end(`${["", "", "двух", "трёх", "четырёх"][thousands]}тысячн`) : null;
  const head = [thousands && russian(thousands * 1000), tail && rest >= 100 && RU_HUNDREDS[Math.floor(rest / 100)]].filter(Boolean).join(" ");
  const last = !tail ? end(ORD_HUNDREDS[Math.floor(rest / 100)]) : tail < 10 ? end(ORD_UNITS[tail]) : tail < 20 ? end(ORD_TEENS[tail - 10])
    : tail % 10 ? `${RU_TENS[Math.floor(tail / 10)]} ${end(ORD_UNITS[tail % 10])}` : end(ORD_TENS[Math.floor(tail / 10)]);
  return head ? `${head} ${last}` : last;
}
// Prepositions after which a number is not in its plain form.
const OBLIQUE = /(?:^|\s)(?:с|со|до|от|из|у|к|ко|по|о|об|обо|при|около|после|без|для|между|над|под|перед|среди|кроме|из-за|вроде|больше|меньше|более|менее|свыше|порядка)\s+$/i;
const SHE = /^(?:недел|минут|секунд|тысяч|строк|книг|игр|задач|компани|команд|верси|страниц|работ|вещ|руд|доск|кошк|лис|комнат|причин|мишен|ошибк|попытк|шахт|част|звезд|ноч)/i;
const IT = /^(?:мест|окн|сло|дел|предложени|приложени|очк|ведр|яйц|дерев|озер)/i;

function russianNumbers(line) {
  return line
    .replace(/(\d)[ \u00a0](?=\d{3}\b)/g, "$1")
    .replace(/\+(?=\d)/g, " плюс ")
    // Years and ordinals whose case is written after them.
    .replace(/(^|\s)((?:к|ко|по)\s+)?(\d{1,4})(?:-(й|го|ого|м|ом|х|е|ое)|\s+(год|года|году|годах|годов|годы))(?!\p{L})/giu, (all, space, before = "", n, suffix, year) => {
      const word = (suffix ?? year).toLowerCase();
      const form = { й: "he", го: "of", ого: "of", м: "in", ом: "in", х: "many", е: "they", ое: "it", год: "he", года: "of", годах: "many", годов: "many", годы: "they" }[word]
        ?? (/^(?:к|ко|по)\s+$/i.test(before) ? "to" : "in"); // году
      const words = Number(n) > 0 && Number(n) < 5000 ? ordinal(Number(n), form) : null;
      return words ? `${space}${before}${words}${year ? ` ${year}` : ""}` : all;
    })
    // Plain numbers, where the plain form is surely right.
    .replace(/(?<![\d.,:\p{L}-])(\d{1,9})(?![\d.,:]?\d|-?\p{L})(\s*)(\S*)/gu, (all, n, space, next, at, whole) => {
      const value = Number(n), before = whole.slice(0, at);
      if (OBLIQUE.test(before) || (/(?:^|\s)(?:в|на|о)\s+$/i.test(before) && /(?:ах|ях|ом|ем)\p{P}*$/u.test(next))) return all;
      if (next.startsWith("%")) return `${russian(value)} ${plural(value, ["процент", "процента", "процентов"])}${next.slice(1)}`;
      const unsure = (value % 10 === 1 || value % 10 === 2) && value % 100 !== 11 && value % 100 !== 12;
      const gender = SHE.test(next) ? "she" : IT.test(next) ? "it" : "he";
      if (unsure && gender === "he" && /^\p{L}/u.test(next)) return all;
      return `${russian(value, gender)}${space}${next}`;
    });
}
