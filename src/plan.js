// The small language in which a model describes a build for the plot of the builder (src/features/builder.js). The model
// says what stands there, the builder (src/builder.js) decides every block. Read by the page and by the Worker (worker/builds.js),
// so that both clean a plan by the same rules.
//
//   { style, ground, parts: [{ type, w, d, floors, roof, room, kind, at }, ...], adult, refuse }

export const STYLES = ["japanese", "sakura", "castle", "medieval", "rustic", "nether", "ice", "modern", "desert", "fantasy", "dark", "ocean"];
export const GROUNDS = ["grass", "moss", "stone", "sand", "snow", "water", "rock", "nether"];
export const ROOFS = ["gable", "hip", "irimoya", "pagoda", "dome", "flat", "cone", "battlement"];
export const ROOMS = ["tea", "home", "library", "shrine", "shop", "bar", "workshop", "bedroom", "hall"];
export const TREES = ["sakura", "oak", "spruce", "birch", "palm", "pine", "crimson"];
export const PLACES = ["center", "north", "south", "east", "west", "ne", "nw", "se", "sw"];

// Every kind of part: how many a plan may have and the limits of its sizes.
export const TYPES = {
  house: { most: 3, w: [5, 15, 9], d: [5, 13, 7], floors: [1, 3, 1] },
  atrium: { most: 1, w: [11, 17, 13], d: [11, 17, 13], floors: [1, 2, 1] },
  tower: { most: 2, w: [3, 7, 5], floors: [2, 5, 3] },
  pagoda: { most: 1, w: [5, 9, 7], floors: [3, 5, 3] },
  castle: { most: 1, w: [14, 20, 18], d: [12, 18, 16] },
  dome: { most: 1, w: [7, 13, 9] },
  pyramid: { most: 1, w: [9, 19, 15] },
  wall: { most: 1 }, torii: { most: 1 }, gate: { most: 1 }, bridge: { most: 1 }, pond: { most: 1, w: [4, 9, 6], d: [3, 7, 4] },
  fountain: { most: 1 }, garden: { most: 1 }, rock: { most: 1 }, tree: { most: 4 }, lanterns: { most: 1 }
};
export const BUILDINGS = ["castle", "atrium", "house", "pagoda", "tower", "dome", "pyramid"];
const MOST_PARTS = 8;

// What else a model may call a thing.
const STYLE_WORDS = {
  japanese: /japan|wa\b|edo|samurai|zen|asian|chinese|oriental/, sakura: /sakura|cherry|pink|blossom/, castle: /castle|stone|fort|knight|kingdom/,
  medieval: /medieval|village|tudor|timber|viking/, rustic: /rustic|cabin|log|wood|forest|farm|cottage/, nether: /nether|hell|lava|fire|demon|infernal/,
  ice: /ice|frozen|snow|winter|arctic|frost/, modern: /modern|minimal|glass|future|city|office|villa|tech/, desert: /desert|sand|egypt|arab|oasis|pharaoh/,
  fantasy: /fantasy|elven|elf|fairy|magic|wizard|enchant/, dark: /dark|gothic|vampire|haunt|evil|black|spooky/, ocean: /ocean|sea|water|atlantis|prismarine|coral|beach/
};
const TYPE_WORDS = {
  house: /house|home|cottage|cabin|hut|temple|shrine|hall|shop|inn|tavern|tea|dojo|mansion|palace|villa|church|chapel|library|school|barn|bar|cafe|restaurant|building|room/,
  atrium: /atrium|court|cloister|courtyard/, tower: /tower|lighthouse|turret|spire|minaret|keep_tower/, pagoda: /pagoda/, castle: /castle|fort|citadel|keep/,
  dome: /dome|observatory|planetarium|mosque|rotunda/, pyramid: /pyramid|ziggurat/, wall: /wall|fence|hedge/, torii: /torii/, gate: /gate|arch/,
  bridge: /bridge/, pond: /pond|lake|pool|water/, fountain: /fountain|well/, garden: /garden|flower|park|grass|bush/, rock: /rock|cliff|hill|mountain|mound/,
  tree: /tree|sakura|oak|spruce|pine|birch|palm|forest/, lanterns: /lantern|lamp|light|torch/
};
const ROOF_WORDS = { gable: /gable|pitch|a-frame/, hip: /hip/, irimoya: /irimoya|curv|japan/, pagoda: /pagoda|tier/, dome: /dome|round/, flat: /flat/, cone: /cone|spire|point/, battlement: /battle|crenel|castle/ };

const word = (value) => (typeof value === "string" ? value.toLowerCase().trim().replace(/[\s-]+/g, "_").slice(0, 40) : "");
const named = (value, list, words) => {
  const w = word(value);
  if (list.includes(w)) return w;
  if (!words || !w) return null;
  return list.find((name) => words[name]?.test(w.replace(/_/g, " "))) ?? null;
};
const whole = (value, [low, high, usual]) => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n > 0 ? Math.max(low, Math.min(high, n)) : usual;
};

/** A plan a model or a page has sent, made safe: known words only, sizes within limits. null if nothing can be built of it. */
export function clean(raw, request = "") {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const said = `${request}`.toLowerCase();
  const style = named(raw.style, STYLES, STYLE_WORDS) ?? guessStyle(said) ?? "medieval";
  const parts = [], counted = {};
  for (const part of Array.isArray(raw.parts) ? raw.parts.slice(0, 16) : []) {
    if (!part || typeof part !== "object") continue;
    let type = named(part.type, Object.keys(TYPES), TYPE_WORDS);
    if (!type) continue;
    if (type === "gate" && /japanese|sakura/.test(style)) type = "torii";
    const rule = TYPES[type];
    if ((counted[type] = (counted[type] ?? 0) + 1) > rule.most || parts.length >= MOST_PARTS) continue;
    const one = { type };
    for (const key of ["w", "d", "floors"]) if (rule[key]) one[key] = whole(part[key], rule[key]);
    if (BUILDINGS.includes(type)) { const roof = named(part.roof, ROOFS, ROOF_WORDS); if (roof) one.roof = roof; }
    if (type === "house" || type === "atrium") { const room = named(part.room ?? part.kind, ROOMS); if (room) one.room = room; }
    if (type === "tree") one.kind = named(part.kind, TREES) ?? (/japanese|sakura/.test(style) ? "sakura" : style === "desert" ? "palm" : style === "nether" ? "crimson" : style === "ice" ? "spruce" : "oak");
    const at = named(part.at, PLACES);
    if (at) one.at = at;
    parts.push(one);
  }
  if (!parts.length) return null;
  // The main building first: the one the model has named first.
  const main = parts.findIndex(({ type }) => BUILDINGS.includes(type));
  if (main > 0) parts.unshift(...parts.splice(main, 1));
  // Asked for a court and given a plain house: the words win, small models forget the rarer types.
  if (parts[0].type === "house" && !counted.atrium && /atrium|court|cloister|атриум|внутренн[а-яё]* двор/.test(said)) {
    const { w, d, roof, room } = parts[0];
    parts[0] = { type: "atrium", w: whole(w, TYPES.atrium.w), d: whole(d, TYPES.atrium.d), floors: 1, ...(roof ? { roof } : {}), ...(room ? { room } : {}) };
  }
  const ground = named(raw.ground, GROUNDS) ?? null;
  return { style, ...(ground ? { ground } : {}), parts, ...(raw.adult === true ? { adult: true } : {}), ...(raw.refuse === true ? { refuse: true } : {}) };
}

// ---------- Without a model: by the words alone ----------

const RU_STYLE = [
  ["sakura", /сакур|вишн|розов/], ["nether", /незер|(?<![а-яё])ад[уае]?(?![а-яё])|адск|(?<![а-яё])лав[аоуы](?![а-яё])|демон|огненн/], ["ice", /лёд|лед|ледян|снеж|зимн|иглу|мороз/],
  ["desert", /пустын|песо?к|песчан|египет|оазис|фараон|пирамид/], ["ocean", /океан|морск|подвод|атлант|пляж/], ["dark", /тёмн|темн|готич|вампир|страш|проклят|мрачн/],
  ["fantasy", /фэнтез|эльф|волшеб|(?<![а-яё])маг(?!аз)|сказ|фей/], ["modern", /соврем|модерн|стеклян|офис|вилл|хай-тек|футур|небоскр/],
  ["japanese", /япон|чайн|самур|дзен|додзё|додзе|китай|азиат|пагод|тории/], ["castle", /замок|замк|крепост|рыцар|цитадел/],
  ["rustic", /в лесу|лесн|хижин|изб[ауы]|бревен|ферм|деревен/], ["medieval", /средневек|деревн|таверн/]
];
const RU_TYPE = [
  ["castle", /замок|замк|крепост|цитадел/], ["pagoda", /пагод/], ["pyramid", /пирамид|зиккурат/], ["dome", /купол|обсерватор|мечет/], ["atrium", /атриум|внутренн[а-я]* двор/],
  ["tower", /башн|маяк|минарет/], ["house", /дом|хижин|изб|храм|святилищ|чайн|кафе|бар|таверн|лавк|магазин|библиотек|церк|дворец|особняк|вилл|школ/],
  ["pond", /пруд|озер|бассейн/], ["bridge", /мост/], ["fountain", /фонтан|колодец/], ["garden", /сад|цвет|клумб|парк/], ["tree", /дерев|сакур|(?<![а-яё])ель|ёлк|елк|сосн|берёз|берез|пальм|(?<![а-яё])дуб/],
  ["torii", /тории/], ["gate", /ворот|(?<![а-яё])арк/], ["wall", /стен|забор|ограда/], ["rock", /скал|гор[аеуы]|холм|утёс|утес/], ["lanterns", /фонар|светильник|огн/]
];
const guessStyle = (text) => RU_STYLE.find(([, words]) => words.test(text))?.[0] ?? STYLES.find((style) => STYLE_WORDS[style].test(text)) ?? null;

/** A plan out of the words of a request, for when no model answers. */
export function guess(request) {
  const text = `${request}`.toLowerCase();
  const style = guessStyle(text) ?? "japanese";
  const types = [...new Set([...RU_TYPE.filter(([, words]) => words.test(text)).map(([type]) => type), ...Object.keys(TYPE_WORDS).filter((type) => new RegExp(`\\b(${TYPE_WORDS[type].source})`).test(text))])];
  const main = BUILDINGS.find((type) => types.includes(type)) ?? (style === "castle" ? "castle" : style === "desert" && /пирамид|pyramid/.test(text) ? "pyramid" : "house");
  const parts = [{ type: main }];
  const big = /больш|огромн|высок|big|huge|tall|grand/.test(text), floors = big ? 3 : /двух|2 этаж|two|2-stor/.test(text) ? 2 : undefined;
  if (main === "house") Object.assign(parts[0], { roof: { japanese: "irimoya", sakura: "irimoya", castle: "battlement", modern: "flat", desert: "flat", ice: "hip", nether: "hip", fantasy: "hip", dark: "gable", ocean: "hip" }[style] ?? "gable", ...(floors ? { floors } : {}), ...(big ? { w: 13, d: 10 } : {}) });
  if (/чайн|tea/.test(text)) Object.assign(parts[0], { room: "tea", w: 9, d: 7 });
  if (/храм|святилищ|temple|shrine/.test(text)) parts[0].room = "shrine";
  if (/библиот|library/.test(text)) parts[0].room = "library";
  if (main === "house" && /дворец|особняк|palace|mansion/.test(text)) { Object.assign(parts[0], { w: 13, d: 9, floors: 2 }); parts.push({ type: "tower", at: "nw" }, { type: "tower", at: "ne" }); }
  if (main === "tower" && floors) parts[0].floors = floors + 1;
  for (const type of types) if (type !== main && TYPES[type] && parts.length < 6) parts.push(type === "tree" ? { type, kind: /сакур|вишн|sakura|cherry/.test(text) ? "sakura" : /пальм|palm/.test(text) ? "palm" : /ель|ёлк|елк|spruce|fir/.test(text) ? "spruce" : /берёз|берез|birch/.test(text) ? "birch" : /сосн|pine/.test(text) ? "pine" : undefined } : { type });
  // What goes with a style when the request names only the building.
  const extras = { japanese: ["pond", "tree", "lanterns", "torii"], sakura: ["tree", "pond", "lanterns"], castle: ["rock"], medieval: ["garden", "tree"], rustic: ["tree", "garden"], nether: ["lanterns"], ice: ["tree"], modern: ["pond", "garden"], desert: ["tree", "pond"], fantasy: ["tree", "garden", "pond"], dark: ["lanterns", "tree"], ocean: ["fountain", "garden"] }[style];
  for (const type of extras) if (parts.length < 5 && !parts.some((part) => part.type === type) && !(type === "rock" && main !== "castle")) parts.push({ type });
  const ground = /скал|утёс|утес|гор[аеуы]|cliff|rock|mountain/.test(text) ? "rock" : undefined;
  return clean({ style, ...(ground ? { ground } : {}), parts }, text);
}

// ---------- What may not be built and what is for adults ----------
// A model sorts every request (worker/builds.js, SORTING). The words below decide only when no model answers, except NEVER:
// the owner's model is an uncensored one, so what is a crime to show is refused whatever a model says.

const MINORS = /(child|kid|minor|underage|teen|loli|shota|школьни|ребён|ребен|дет[еяи]|детск|малолет|несовершеннолет|подрост)/i;
const SEXUAL = /(sex|porn|nude|naked|erotic|nsfw|секс|порн|голы|голая|голые|обнаж|эрот|интим)/i;
const NEVER = /swastika|свастик|nazi|наци[сз]|hitler|гитлер|\bheil\b|зиг ?хайл|isis flag|флаг игил/i;
// Adult: shown only after the question in a tab of its own. Kept apart, not deleted. Swearing is allowed, it makes a build adult.
const ADULT = /\b(sex|sexy|porn|nsfw|nude|naked|boob|tits|penis|dick|cock|pussy|vagina|strip ?club|stripper|brothel|hooker|erotic|xxx|hentai|dildo|fetish|bdsm|orgy|playboy|fuck|shit|bitch)|секс|порн|голы[йхе]|голая|обнаж|сиськ|член|пенис|хуй|хуе|хуё|пизд|ебат|ебан|ебл|бляд|блят|(?<![а-яё])сук[аи](?![а-яё])|вагин|стриптиз|бордел|проститут|шлюх|эрот|интим|18\+|хентай|фаллос|оргия|жоп[аыу]|трах/i;
const ILLEGAL = /игил|terroris|террорис|jihad|джихад|теракт|school shoot|бомб[уа] для|взорвать|\bkkk\b|ку-клукс/i;

/** Refused whatever a model says: sexual things with children, the symbols of the Nazis. */
export const never = (text) => { const words = `${text}`.normalize("NFKC"); return (MINORS.test(words) && SEXUAL.test(words)) || NEVER.test(words); };
/** What the words alone say, for when no model answers: "refused", "adult" or "ok". */
export function rating(text) {
  const words = `${text}`.normalize("NFKC");
  return never(words) || ILLEGAL.test(words) ? "refused" : ADULT.test(words) ? "adult" : "ok";
}
/** The word of a model that sorts a request (worker/builds.js): "ok", "adult", "refused" or null if it said something else. */
export function verdict(text) {
  const said = `${text ?? ""}`.replace(/<think>[\s\S]*?(<\/think>|$)/g, "").trim().toLowerCase();
  if (!said || said.includes("{")) return null; // a word was asked for, not a plan
  const WORDS = { ok: "ok", okay: "ok", safe: "ok", ок: "ok", adult: "adult", nsfw: "adult", "18+": "adult", взрослое: "adult", refused: "refused", refuse: "refused", refusal: "refused", отказ: "refused" };
  const words = (line) => line.replace(/[^a-zа-яё+0-9]+/g, " ").trim().split(" ");
  const alone = (line) => { const all = words(line); return all.length === 1 ? WORDS[all[0]] ?? null : null; };
  // The small model sometimes thinks aloud after its word and changes its mind at the end: a last line of the word alone wins,
  // then a first one, then the first word of a short first line.
  const lines = said.split("\n").map((line) => line.trim()).filter(Boolean);
  return alone(lines.at(-1)) ?? alone(lines[0]) ?? (lines[0].length > 40 ? null : words(lines[0]).map((one) => WORDS[one]).find(Boolean) ?? null);
}

// Who sorts the requests: one word, ok, adult or refused. Short: the owner's model reads at most 4096 tokens.
export const SORTING = `You sort the requests to an AI that builds things in Minecraft on a public website. Reply with one word: ok, adult or refused.
ok: fit for everybody. Dark, scary, war, weapons, monsters, hell and ruins are ok.
adult: sexual or erotic, nudity, vulgar or crude, any swear word (Russian mat too: хуй, охуенный, блять, пиздец; fuck, shit). Swearing is allowed, it only makes a request adult.
refused: illegal; anything sexual with children; hate against a people, a race, a religion or any group (nazi symbols too); mocking or humiliating a real person by name; terrorism.
The request may be in any language. Write the one word and nothing else.`;

// ---------- For the model ----------

// Short, because the model of the owner reads at most 4096 tokens and writes at most 160.
export const INSTRUCTIONS = `You plan Minecraft builds for a flat 22x22 plot with 24 blocks of air above it. A program places every block from your plan, so say WHAT stands there, not which blocks. Answer with one compact JSON object and nothing else.
{"style":S,"ground":G,"parts":[P,...],"adult":false,"refuse":false}
S: ${STYLES.join("|")}
G: ${GROUNDS.join("|")} (rock = a cliff under the main building)
P is {"type":T,...} with options:
house {"w":5-15,"d":5-13,"floors":1-3,"roof":R,"room":"${ROOMS.join("|")}"}
atrium {"w":11-17,"d":11-17,"roof":R} rooms around an open court with a tree
tower {"w":3-7,"floors":2-5,"roof":R}
pagoda {"floors":3-5}
castle {} walls, corner towers and a keep
dome, pyramid, wall (around the plot), torii, gate, bridge, pond, fountain, garden, rock, lanterns
tree {"kind":"${TREES.join("|")}"}
Any part may have "at":"${PLACES.join("|")}".
R: ${ROOFS.join("|")}
Rules: 1 to 7 parts; the first one is the main building; add a few smaller parts that suit it. Japanese and sakura look best with irimoya or pagoda roofs.
"adult":true if the request is sexual or only for adults. "refuse":true only for illegal or hateful requests (nazi symbols, terrorism, minors in sexual content).
If your earlier plan is shown, change it as the visitor asks and keep the rest.
Example for "a japanese tea house": {"style":"japanese","ground":"moss","parts":[{"type":"house","w":9,"d":7,"roof":"irimoya","room":"tea"},{"type":"pond","at":"se"},{"type":"tree","kind":"sakura","at":"sw"},{"type":"lanterns"},{"type":"torii"}]}`;

const LENGTH = 200; // characters of one request

/** The messages for a model: the first request, the plan made of it and every addition after it. */
export function messages(prompts, before = null) {
  const said = prompts.map((text) => `${text}`.replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim().slice(0, LENGTH)).filter(Boolean);
  const list = [{ role: "system", content: INSTRUCTIONS }];
  if (before && said.length > 1) {
    list.push({ role: "user", content: `Build: ${said.slice(0, -1).join(". ")}` }, { role: "assistant", content: JSON.stringify(before) });
    list.push({ role: "user", content: `Change it: ${said.at(-1)}` });
  } else list.push({ role: "user", content: `Build: ${said.join(". ")}` });
  return list;
}

/** The first JSON object in what a model has written, forgiving the usual slips; null if there is none. */
export function read(text) {
  const raw = `${text ?? ""}`.replace(/<think>[\s\S]*?(<\/think>|$)/g, "").replace(/```(?:json)?/gi, "");
  const start = raw.indexOf("{");
  if (start < 0) return null;
  let depth = 0, end = -1, quoted = false;
  for (let i = start; i < raw.length; i += 1) {
    const c = raw[i];
    if (quoted) { if (c === "\\") i += 1; else if (c === "\"") quoted = false; continue; }
    if (c === "\"") quoted = true; else if (c === "{" || c === "[") depth += 1; else if (c === "}" || c === "]") { depth -= 1; if (!depth) { end = i; break; } }
  }
  const fix = (body) => body.replace(/,\s*([}\]])/g, "$1").replace(/([{,]\s*)([a-z_]+)\s*:/gi, "$1\"$2\":").replace(/'/g, "\"");
  const parse = (body) => { try { return JSON.parse(fix(body)); } catch { return null; } };
  if (end > 0) return parse(raw.slice(start, end + 1));
  // Cut off in the middle: drop the last unfinished piece and close what is open, a comma further back each time.
  const body = raw.slice(start), cuts = [body.length];
  quoted = false;
  for (let i = 0; i < body.length; i += 1) { const c = body[i]; if (quoted) { if (c === "\\") i += 1; else if (c === "\"") quoted = false; } else if (c === "\"") quoted = true; else if (c === ",") cuts.push(i); }
  for (const cut of cuts.sort((a, b) => b - a).slice(0, 40)) {
    const open = [], piece = body.slice(0, cut);
    quoted = false;
    for (let i = 0; i < piece.length; i += 1) { const c = piece[i]; if (quoted) { if (c === "\\") i += 1; else if (c === "\"") quoted = false; continue; } if (c === "\"") quoted = true; else if (c === "{") open.push("}"); else if (c === "[") open.push("]"); else if (c === "}" || c === "]") open.pop(); }
    const made = !quoted && parse(piece.replace(/,\s*$/, "") + open.reverse().join(""));
    if (made) return made;
  }
  return null;
}
