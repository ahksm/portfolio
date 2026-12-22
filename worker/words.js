// The words of a line in the island's chat (worker/room.js), one at a time. The lists are those of the nicknames
// (worker/nick.js), but a nickname is a word or two and a chat is sentences: a root that is bad anywhere in a name
// ("ёб", "хую", "порн") would hit "учёбу", "плохую" and "спорный" here. So a root counts at the beginning of a word, the
// Russian ones also behind the prefixes they take. Tried on every form of the words of a Russian and an English
// dictionary: work/check-room.mjs keeps the ordinary ones that were hit once.
import { ANYWHERE, WHOLE, readings, stricter } from "./nick.js";
import { SWEARS } from "./talk.js";

// Words of the lists that are nothing bad to say in a chat: threats in a game, laughter, mild insults, a Japanese word.
const FINE = new Set(["убью", "kkk", "член", "suki", "debil", "дебил", "naked", "nude", "nudes", "horny", "sexual", "анал"]);
// Ordinary words that begin like one of the roots.
const ORDINARY = /^(?:хохлом|хохлат|хохлов|хохол(?:ок|к)|жидоват|нигери|секст|сексаг|сучко[вр]|бля[хшм]|аблят|ебург|котаку|ebitda|niggl|niggard|poorn|milford|shit(?:a|ake)$)/;
const PREFIX = "(?:за|на|по|от[ъь]?|об[ъь]?|под[ъь]?|пере|при|про|раз[ъь]?|рас|вы|до|у|о|а|ни|не|с[ъь]|в[ъь]|из[ъь]?|долб[оая]|мозго)";
const MAT = new RegExp(`пизд|^${PREFIX}{0,2}(?:ху(?:[йеияю]|л[еи]$)|писд|пезд|еб|бля[дт]|сра(?:ть|л|н|ч)|сса(?:ть|л|н)|г[оа]вн|дроч|жоп|хер(?:$|[ау]$|н[яюеи]|ов|ач))|^кут[оа]к$`);
// The same in Latin letters, as many write here, and what the lists have only at the beginning of a word.
const TRANSLIT = /^(?:na|za|po|ni|pere|pri|ra[sz]|ot|do|v[yi]|u|o|a)?(?:(?:h|x|kh)u(?:[yj](?!g)|ev|il)|pi[zs]d|[yj]?eb(?:a[lnt]|i[st]|uch|lan)|bl[yi]a|dolb[aoy]+[yj]?[eo]b)|^(?:bull|horse|dip|holy)shit|^dalbay[oe]/;
const CASE = "(?:а|у|е|ы|и|ом|ем|ов|ей|ам|ами|ах)?";
const SLURS = new RegExp(`^(?:жид|хач(?!у$)|нигер|пидр|педик|кацап|зиг(?=.))${CASE}$|^pid[oa]r|^1488$`);
// Letters of other alphabets that look like ours.
const ALIKE = { і: "и", ї: "и", є: "е", ү: "у", ұ: "у", ҳ: "х", қ: "к", ў: "у", ӯ: "у", υ: "у", χ: "х", ο: "о", α: "а", ρ: "р", ε: "е", κ: "к", "@": "а", $: "с", "ʻ": "", "ʼ": "" };

const starts = (word, list) => list.some((root) => word.startsWith(root));
const listed = (word, rated) => starts(word, ANYWHERE[rated]) || WHOLE[rated].some((one) => {
  const root = one.replace("*", "");
  return !FINE.has(root) && (one.endsWith("*") ? word.startsWith(root) : word === root);
});

/** What one word of a sentence is: "ok", "adult" (stars instead of it) or "refused" (the line is not handed on). */
export function word(text) {
  const parts = String(text).split(/[^\p{L}\p{M}\p{N}'’ʻʼ@$]+/u).filter(Boolean); // "иди-нахуй": each part, and all of them together
  return [String(text), ...(parts.length > 1 ? parts : [])].map(rate).reduce(stricter);
}
function rate(text) {
  const plain = [...String(text).normalize("NFKC").toLowerCase().replace(/['’](?:re|s|ll|ve|t|d|m)$/, "")].map((c) => ALIKE[c] ?? c).join("").normalize("NFKD").replace(/и\u0306/g, "й").replace(/е\u0308/g, "е").replace(/[^\p{L}\p{N}]/gu, "");
  if (!plain) return "ok";
  const all = new Set([plain, ...readings(plain).map(({ joined }) => joined)]);
  for (const one of [...all]) all.add(one.replace(/(.)\1+/gu, "$1")); // "хуууй"
  if ([...all].some((one) => ORDINARY.test(one))) return "ok";
  let rated = "ok";
  for (const one of all) {
    if (listed(one, "refused") || SLURS.test(one)) return "refused";
    if (listed(one, "adult") || MAT.test(one) || TRANSLIT.test(one) || SWEARS.test(one)) rated = "adult";
  }
  return rated;
}

/** The letters of a word written apart ("х у й", "п. и. д. о. р") pulled together again where they make a word that is not let through. */
export const pull = (line) => line.replace(/(?<![\p{L}\p{N}])(?:[\p{L}\p{N}][\s._*,-]{1,2}){2,}[\p{L}\p{N}](?![\p{L}\p{N}])/gu, (apart) => { const whole = apart.replace(/[^\p{L}\p{N}]/gu, ""); return word(whole) === "ok" ? apart : whole; });
