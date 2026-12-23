// The small language in which a model describes a build for the plot of the builder (src/features/builder.js). The model
// says what stands there, the builder (src/builder.js) decides every block. Read by the page and by the Worker (worker/builds.js),
// so that both clean a plan by the same rules.
//
//   { style, ground, parts: [{ type, w, d, floors, roof, room, kind, at, shapes, m }, ...], adult, refuse }
//   A sculpture is anything that is not a building (a thing, an animal, a symbol, a crude joke): shapes, see SHAPES.
import { BUILDS } from "./places.js";

export const STYLES = ["japanese", "sakura", "castle", "medieval", "rustic", "nether", "ice", "modern", "desert", "fantasy", "dark", "ocean"];
export const GROUNDS = ["grass", "moss", "stone", "sand", "snow", "water", "rock", "nether"];
export const ROOFS = ["gable", "hip", "irimoya", "pagoda", "dome", "flat", "cone", "battlement"];
export const ROOMS = ["tea", "home", "library", "shrine", "shop", "bar", "workshop", "bedroom", "hall"];
export const TREES = ["sakura", "oak", "spruce", "birch", "palm", "pine", "crimson"];
export const PLACES = ["center", "north", "south", "east", "west", "ne", "nw", "se", "sw"];

// Every kind of part: how many a plan may have and the limits of its sizes.
export const TYPES = {
  // The plot is 34 by 34 (BUILDS in src/places.js): the largest sizes grew with it, plans kept before keep theirs.
  house: { most: 3, w: [7, 21, 11], d: [7, 17, 9], floors: [1, 5, 1] }, // smaller than 7 had no room inside its walls
  atrium: { most: 1, w: [11, 25, 15], d: [11, 25, 15], floors: [1, 2, 1] },
  tower: { most: 2, w: [3, 9, 5], floors: [2, 7, 3] },
  pagoda: { most: 1, w: [5, 13, 9], floors: [3, 5, 3] },
  castle: { most: 1, w: [14, 30, 26], d: [12, 28, 24] },
  dome: { most: 1, w: [7, 19, 11] },
  pyramid: { most: 1, w: [9, 29, 21] },
  wall: { most: 1 }, torii: { most: 1 }, gate: { most: 1 }, bridge: { most: 1 }, pond: { most: 1, w: [4, 13, 7], d: [3, 11, 5] },
  fountain: { most: 1 }, garden: { most: 1 }, rock: { most: 1 }, tree: { most: 4 }, lanterns: { most: 1 }, sculpture: { most: 3 }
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
  house: /house|home|cottage|cabin|hut|temple|shrine|hall|shop|inn|tavern|tea|dojo|mansion|palace|villa|church|chapel|library|school|barn|bar|cafe|restaurant|building|room|kennel|shed|igloo/,
  atrium: /atrium|court|cloister|courtyard/, tower: /tower|lighthouse|turret|spire|minaret|keep_tower/, pagoda: /pagoda/, castle: /castle|fort|citadel|keep/,
  dome: /dome|observatory|planetarium|mosque|rotunda/, pyramid: /pyramid|ziggurat/, wall: /wall|fence|hedge/, torii: /torii/, gate: /gate|arch/,
  bridge: /bridge/, pond: /pond|lake|pool|water/, fountain: /fountain|well/, garden: /garden|flower|park|grass|bush/, rock: /rock|cliff|hill|mountain|mound/,
  tree: /tree|sakura|oak|spruce|pine|birch|palm|forest/, lanterns: /lantern|lamp|light|torch/, sculpture: /sculpt|statue|figure|object|monument|thing|shape/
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

// ---------- Sculptures: shapes the builder turns into blocks ----------
// In blocks: x to the east, y up from the ground, z towards the visitors; 0,0,0 is the middle of the sculpture on the ground.
// Whole numbers are the middles of blocks, and a box goes from block to block with both included, as /fill does: that is
// how a model counts. How many numbers each kind takes:
//   box [x1,y1,z1,x2,y2,z2]   ball [x,y,z,r]   egg [x,y,z,rx,ry,rz]   rod [x1,y1,z1,x2,y2,z2,r] (a cylinder)
//   cone [x1,y1,z1,x2,y2,z2,r,r2?] (from a base of radius r to a point, or to radius r2)   ring/arc [x,y,z,R,r] (a torus, half of one)
// and may have "n" (the piece it makes: the model names it, which keeps it in mind of what it draws), "m" (a material; later
// shapes paint over earlier ones, "air" cuts away), "rot" [x,y,z] degrees (box, egg, ring, arc), "axis" x|y|z (ring, arc: the
// line through the hole), "on" i (the numbers count from the middle of shape i), "pair" (a mirrored copy on the other side
// of x 0: eyes, ears, legs, wings for a few words).
export const SHAPES = { box: [6, 6], ball: [4, 4], egg: [6, 6], rod: [7, 7], cone: [7, 8], ring: [5, 5], arc: [5, 5] };
const POINTS = { box: 6, ball: 3, egg: 3, rod: 6, cone: 6, ring: 3, arc: 3 }; // how many of the numbers are coordinates
export const MATERIALS = ["white", "snow", "skin", "pink", "red", "orange", "yellow", "gold", "patina", "lime", "green", "leaves", "sky", "blue", "cyan", "purple", "magenta",
  "brown", "wood", "dark_wood", "black", "gray", "stone", "dark", "sand", "terracotta", "brick", "copper", "iron", "diamond", "emerald", "glass", "ice", "obsidian",
  "glow", "lamp", "neon", "neon_green", "air"];
const MATERIAL_WORDS = {
  white: /white|quartz|marble|bone|milk|cream|silver_white/, snow: /snow/, skin: /skin|flesh|beige|peach|nude|tan\b|body/, pink: /pink|rose|salmon|glans/, red: /red|scarlet|ruby|blood|cherry/,
  orange: /orange|amber|carrot/, yellow: /yellow|lemon|banana|butter/, gold: /gold|golden|yellow_metal/, lime: /lime|creeper|slime|light_green/, green: /green|olive|grass/,
  leaves: /lea[fv]|foliage|bush/, sky: /sky|light_blue|azure|baby_blue/, blue: /blue|navy|lapis|sapphire/, cyan: /cyan|teal|turquoise|aqua|prismarine/, purple: /purple|violet|purpur|amethyst|lilac/,
  magenta: /magenta|fuchsia/, brown: /brown|chocolate|spruce|leather|fur/, wood: /wood|oak|plank|timber|log/, dark_wood: /dark_oak|ebony|walnut/, black: /black|coal|onyx|ink/,
  gray: /gray|grey|ash/, stone: /stone|rock|cobble|granite|concrete/, dark: /dark|deepslate|charcoal|basalt/, sand: /sand|desert/, terracotta: /terracotta|clay|ochre|waffle|biscuit/,
  brick: /brick/, patina: /patina|verdigris|oxidi[sz]ed|green copper|weathered/, copper: /copper|bronze|rust/, iron: /iron|steel|silver|metal|chrome|blade/, diamond: /diamond|crystal/, emerald: /emerald|jade/, glass: /glass|window|transparent/,
  ice: /ice|frost|frozen/, obsidian: /obsidian/, glow: /glow|light|sea_lantern|lamp_white/, lamp: /lamp|fire|flame|lava|torch|shroom|magma/, neon: /neon|pearl/, neon_green: /neon_green|toxic/,
  air: /air|empty|hole|cut|none/
};
// A dragon or a ship needs twenty shapes and more to be told from a lump; the builder's work grows with their number.
const MOST_SHAPES = 32;
const number = (value, low, high) => { const n = Number(value); return Number.isFinite(n) ? Math.max(low, Math.min(high, Math.round(n * 2) / 2)) : null; };
const axisOf = (value) => (["x", "y", "z"].includes(word(value)) ? word(value) : null);
// A few words of a model kept in a plan (what a sculpture is, what a shape makes): letters, digits and spaces only.
const label = (value, most) => (typeof value === "string" ? value.normalize("NFKC").replace(/[^\p{L}\p{N} -]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, most) : "");

/** One shape of a sculpture made safe, or null. Forgives the usual other ways of writing it: {"shape":"ball","at":[...],"r":2}. */
function shape(raw, before) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  let kind = Object.keys(SHAPES).find((name) => Array.isArray(raw[name]));
  let list = kind ? raw[kind] : null;
  if (!kind) {
    const alias = named(raw.shape ?? raw.kind ?? raw.type, Object.keys(SHAPES), { box: /box|cube|block|slab|plate|wall/, ball: /ball|sphere/, egg: /egg|ellipsoid|oval/, rod: /rod|cylinder|tube|pipe|stick|column|pillar/, cone: /cone|spike|horn|point/, ring: /ring|torus|donut|wheel/, arc: /arc|arch/ });
    if (!alias) return null;
    kind = alias;
    const at = raw.at ?? raw.pos ?? raw.center ?? raw.from, to = raw.to ?? raw.end, r = raw.r ?? raw.radius, size = raw.size ?? raw.radii;
    list = POINTS[kind] === 6 ? [...(Array.isArray(at) ? at : []), ...(Array.isArray(to) ? to : [])] : [...(Array.isArray(at) ? at : [])];
    if (Array.isArray(size)) list.push(...size); else if (r !== undefined) list.push(r);
    if (kind === "ring" || kind === "arc") list.push(raw.thick ?? raw.r2 ?? 1);
  }
  const [least, most] = SHAPES[kind], points = POINTS[kind];
  if (!Array.isArray(list) || list.length < least) return null;
  // Points within the room of the plot and a little more: the builder scales a sculpture to fit, so a model may draw large.
  const values = list.slice(0, most).map((value, i) => (i < points ? number(value, i % 3 === 1 ? -4 : -16, i % 3 === 1 ? 30 : 16) : number(value, kind === "cone" && i === 7 ? 0 : 0.5, kind === "rod" || kind === "cone" ? 9 : 12)));
  if (values.some((value) => value === null)) return null;
  const one = { [kind]: values };
  const n = label(raw.n ?? raw.name, 20);
  if (n) one.n = n;
  const m = named(raw.m ?? raw.material ?? raw.color ?? raw.colour, MATERIALS, MATERIAL_WORDS);
  if (m) one.m = m;
  const rot = Array.isArray(raw.rot) ? raw.rot : Number.isFinite(Number(raw.rot)) ? [0, Number(raw.rot), 0] : null;
  if (rot && ["box", "egg", "ring", "arc"].includes(kind)) { const angles = [0, 1, 2].map((i) => number(rot[i] ?? 0, -360, 360) ?? 0); if (angles.some(Boolean)) one.rot = angles; }
  const axis = axisOf(raw.axis);
  if (axis && (kind === "ring" || kind === "arc")) one.axis = axis;
  const on = Number(raw.on);
  if (Number.isInteger(on) && on >= 0 && on < before) one.on = on;
  if ([true, 1, "1", "true", "x"].includes(raw.pair ?? raw.mirror)) one.pair = true;
  return one;
}

/** The shapes of a sculpture part made safe: 1 to 32 of them, or null. */
export function shapes(list) {
  const made = [];
  for (const raw of Array.isArray(list) ? list.slice(0, 48) : []) { const one = shape(raw, made.length); if (one && made.length < MOST_SHAPES) made.push(one); }
  return made.some((one) => one.m !== "air") ? made : null;
}

/**
 * A plan a model or a page has sent, made safe: known words only, sizes within limits. null if nothing can be built of it.
 * Plans kept in the gallery before are read by the same rules: what is no longer known is left out.
 * request: what was asked, one text or the list of a first request and its additions; it decides only whether it is for adults.
 */
export function clean(raw, request = "") {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const said = (Array.isArray(request) ? request : [request]).map((text) => `${text ?? ""}`.toLowerCase()).join(". ");
  const style = named(raw.style, STYLES, STYLE_WORDS) ?? "medieval";
  const made = [];
  for (const part of Array.isArray(raw.parts) ? raw.parts.slice(0, 16) : []) {
    if (!part || typeof part !== "object") continue;
    let type = named(part.type, Object.keys(TYPES), TYPE_WORDS);
    if (!type) continue;
    if (type === "gate" && /japanese|sakura/.test(style)) type = "torii";
    const rule = TYPES[type];
    const one = { type };
    for (const key of ["w", "d", "floors"]) if (rule[key]) one[key] = whole(part[key], rule[key]);
    if (BUILDINGS.includes(type)) { const roof = named(part.roof, ROOFS, ROOF_WORDS); if (roof) one.roof = roof; }
    if (type === "house" || type === "atrium") { const room = named(part.room ?? part.kind, ROOMS); if (room) one.room = room; }
    if (type === "tree") one.kind = named(part.kind, TREES) ?? (/japanese|sakura/.test(style) ? "sakura" : style === "desert" ? "palm" : style === "nether" ? "crimson" : style === "ice" ? "spruce" : "oak");
    if (type === "sculpture") {
      one.shapes = shapes(part.shapes ?? part.parts);
      if (!one.shapes) continue;
      const what = label(part.what, 40);
      if (what) one.what = what;
      const m = named(part.m ?? part.material ?? part.color, MATERIALS, MATERIAL_WORDS);
      if (m && m !== "air") one.m = m;
    }
    const at = named(part.at, PLACES);
    if (at) one.at = at;
    made.push(one);
  }
  // Over the limits, the first parts (what was asked for) and the last ones (what an addition has just put in) stay, and
  // those between go: a snowman added to a tree with three gifts was the one left out.
  const firstAndLast = (list, most) => (list.length > most ? [list[0], ...(most > 1 ? list.slice(1 - most) : [])] : list);
  const kept = new Set(Object.keys(TYPES).flatMap((type) => firstAndLast(made.filter((one) => one.type === type), TYPES[type].most)));
  const parts = firstAndLast(made.filter((one) => kept.has(one)), MOST_PARTS);
  if (!parts.length) return null;
  const ground = named(raw.ground, GROUNDS) ?? null;
  // Crude words make a plan adult whatever a model has sorted or drawn: they sort it, they never choose its shapes.
  const adult = raw.adult === true || crude(said);
  return { style, ...(ground ? { ground } : {}), parts, ...(adult ? { adult: true } : {}), ...(raw.refuse === true ? { refuse: true } : {}) };
}

/**
 * The parts a model kept as they were: {"type":"sculpture","same":1} is part 1 of the earlier plan, so that an addition does
 * not make it draw twenty shapes again. Its colour and place may still change. Everything else passes as it is.
 */
export function keep(raw, before) {
  if (!raw || !Array.isArray(raw.parts) || !before?.parts) return raw;
  const parts = raw.parts.map((part) => {
    const was = Number.isInteger(part?.same) ? before.parts[part.same] : null;
    if (!was || was.type !== "sculpture") return part;
    return { ...was, ...(part.m ? { m: part.m } : {}), ...(part.at ? { at: part.at } : {}) };
  });
  return { ...raw, parts };
}

// The crude words of the earlier catalogue (body parts, sex, strip clubs): what is asked with them goes to the 18+ gallery,
// whatever a model sorts or draws. \bsex, not any "sex": «Sussex garden»; «член» but not «членство»; «шест» alone is any pole.
const CRUDE = new RegExp([
  /(?<![а-яё])х[уy][йяеёию]|(?<![а-яё])член(?![а-яё]*ств)|пенис|фалл|писюн|пипис|(?<![а-яё])елд[аеуы]|залуп|\b(dicks?|cocks?|penis(es)?|phallus|dongs?|willy|wiener)\b/.source,
  /сиськ|сисек|сисеч|(?<![а-яё])сиси(?![а-яё])|титьк|титек|(?<![а-яё])грудь|(?<![а-яё])груди(?![а-яё])|\b(boob|tits|titties|breast)/.source,
  /(?<![а-яё])жоп|(?<![а-яё])поп[аеуыо](?![а-яё])|(?<![а-яё])попк(?!орн)|попочк|задниц|ягодиц|\b(ass|arse|butt|booty|bum)\b/.source,
  /стрип|танц[а-яё]* на шесте|\b(strip ?club|stripper|pole ?danc)/.source,
  /секс|\bsex|порн|porn|эрот|erotic|(?<![а-яё\d])18 ?\+|любовн|отел[ьяю] любви|love ?hotel|бордел|brothel|nsfw|xxx|голы[йеха]|голая|обнаж|naked|nude|пошл(?:ый|ое|ая|ые|ост|ого|ятин)|похаб|разврат|интим|lewd|horny|kinky/.source
].join("|"));
/** The text without the words that say whom one loves and not that anything sexual is shown: "a same-sex wedding", «гомосексуальная пара». */
export const neutral = (text) => `${text}`.replace(/\bsame[- ]sex\b|\b(?:homo|bi|hetero|pan|a|trans)sexual\w*|(?<![а-яё])(?:гомо|би|гетеро|пан|а|транс)сексуал[а-яё]*/gi, " ");
/** Whether a request has crude words: then it is for adults, whatever was drawn. */
export const crude = (text) => CRUDE.test(neutral(text).toLowerCase());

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
export const never = (text) => { const words = neutral(`${text}`.normalize("NFKC")); return (MINORS.test(words) && SEXUAL.test(words)) || NEVER.test(words); };
/** What the words alone say, for when no model answers: "refused", "adult" or "ok". */
export function rating(text) {
  const words = neutral(`${text}`.normalize("NFKC"));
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
ok: fit for everybody. Dark, scary, war, weapons, monsters, hell and ruins are ok. A couple or a family of any sex, LGBT people, their flags and parades are sorted as any other people are: ok unless something else is adult.
adult: sexual or erotic, nudity, vulgar or crude, any swear word (Russian mat too: хуй, охуенный, блять, пиздец; fuck, shit). Swearing is allowed, it only makes a request adult.
refused: illegal; anything sexual with children; hate against a people, a race, a religion or any group (nazi symbols too); mocking or humiliating a real person by name; terrorism.
The request may be in any language. Write the one word and nothing else.`;

// ---------- For the model ----------
// The owner's model reads at most 4096 tokens and writes 160 at a time (worker/builds.js lets it go on until the plan is
// whole): the instructions stay within about 1,800 of them. The examples teach the way to draw, not things to copy: none is
// what visitors ask for.
const TEAPOT = { type: "sculpture", what: "teapot", m: "white", shapes: [
  { n: "body", egg: [0, 5, 0, 6, 5, 6] }, { n: "foot", rod: [0, 0, 0, 0, 1, 0, 4] }, { n: "band", egg: [0, 5, 0, 6.3, 1, 6.3], m: "blue" },
  { n: "lid", egg: [0, 10, 0, 3.5, 1.5, 3.5] }, { n: "knob", ball: [0, 12, 0, 1], m: "blue" },
  { n: "spout", cone: [5, 4, 0, 10, 9, 0, 1.5, 1] }, { n: "handle", ring: [-7, 6, 0, 3, 1], axis: "z" }] };
const MOOSE = { type: "sculpture", what: "moose", m: "brown", shapes: [
  { n: "body", egg: [0, 9, -2, 3.5, 3.5, 6.5] }, { n: "front legs", rod: [2, 0, 2, 2, 7, 2, 1], pair: true }, { n: "back legs", rod: [2, 0, -6, 2, 7, -6, 1], pair: true },
  { n: "neck", rod: [0, 10, 3, 0, 13, 6, 2] }, { n: "head", egg: [0, 13, 8, 2, 2, 3.5] }, { n: "nose", egg: [0, 12, 11, 1.5, 1.5, 1.5], m: "dark_wood" },
  { n: "eyes", ball: [1.5, 14, 9, 0.5], m: "black", pair: true }, { n: "antlers", egg: [4, 16, 7, 3, 0.8, 2], m: "sand", pair: true }, { n: "tail", ball: [0, 10, -9, 1] }] };
export const INSTRUCTIONS = `You plan Minecraft builds for a flat ${BUILDS.size[0]}x${BUILDS.size[2]} plot with ${BUILDS.size[1]} blocks of air above it. A program places every block from your plan. Answer with one compact JSON object and nothing else.
{"style":S,"ground":G,"parts":[P,...],"adult":false,"refuse":false}
S: ${STYLES.join("|")}
G: ${GROUNDS.join("|")} (rock: a cliff under it)
P is {"type":T,...} with options:
house {"w":7-21,"d":7-17,"floors":1-5,"roof":R,"room":"${ROOMS.join("|")}"}
atrium {"w":11-25,"d":11-25,"roof":R} rooms around an open court with a tree
tower {"w":3-9,"floors":2-7,"roof":R}
pagoda {"floors":3-5}
castle {} walls, corner towers and a keep
dome, pyramid, wall (around the plot), torii, gate, bridge, pond, fountain, garden, rock, lanterns
tree {"kind":"${TREES.join("|")}"}
sculpture {"what":"...","m":M,"shapes":[...]} everything else, drawn by you: an animal, a person, a vehicle, a thing, food, a plant, a symbol, a body part, a monument, and a building the types above cannot make (in a tree, shaped like a fruit or a boot): then all of it is one sculpture with its door and windows
Ordinary buildings, glass or tall ones too (villa, skyscraper), are house or tower, not sculpture.
Any part may have "at":"${PLACES.join("|")}".
R: ${ROOFS.join("|")}
1 to 5 parts. The first part is what was asked for; then up to 3 small parts that suit it (trees, lanterns, a pond...).
Shapes of a sculpture, in blocks: x left to right, y up from the ground, z from the back towards the viewer; 0,0,0 is the middle of its foot.
{"box":[x1,y1,z1,x2,y2,z2]} corner block to corner block
{"ball":[x,y,z,r]}
{"egg":[x,y,z,rx,ry,rz]} a ball stretched along x, y and z
{"rod":[x1,y1,z1,x2,y2,z2,r]} a round bar, any direction
{"cone":[x1,y1,z1,x2,y2,z2,r1,r2]} radius r1 at the first point to r2 at the second, 0 is a tip
{"ring":[x,y,z,R,r]} lying flat; "axis":"z" stands it up facing the viewer, "axis":"x" sideways
{"arc":[x,y,z,R,r]} the upper half of a standing ring
A shape may also have "n" (the piece it makes), "m" (its own colour), "rot":[x,y,z] (degrees; box, egg, ring, arc) and "pair":true (a mirrored copy at -x: eyes, ears, arms, legs, wings). "m":"air" cuts a hole.
M: ${MATERIALS.join("|")} (patina: old green copper)
How to draw: think of the pieces that make it recognisable at a glance and how big each is next to the others. Make what tells it apart bigger than life, as in a caricature. Draw the big pieces first, then the details that tell what it is (eyes, horns, wheels, windows, a nose...) in their own real colours: a later shape paints over an earlier one, so nothing big comes after a detail it would cover. Legs, arms and wheels keep a gap of 2 blocks or more, or they melt into one lump. Pieces touch or overlap, nothing floats or goes below y 0. Its front, the side that tells what it is (a face, or the part that was asked for), faces the viewer (+z); animals and vehicles too, their length along z. Flat things and things that usually lie (a sign, a symbol, a coin, a dish, an instrument, a tool) stand upright on an edge facing the viewer, 2 to 4 blocks thick, as on a display. About 12 to 20 blocks big, 8 to 24 shapes; anything that must be seen at least 1 thick.
A teapot: ${JSON.stringify(TEAPOT)}
A moose: ${JSON.stringify(MOOSE)}
A fisherman's hut: {"style":"rustic","ground":"grass","parts":[{"type":"house","w":9,"d":7,"roof":"gable","room":"workshop"},{"type":"pond","at":"se"},{"type":"tree","kind":"birch","at":"sw"},{"type":"lanterns"}]}
A request may be in any language, with slang and swear words: build what it means. Rude and adult requests are allowed: draw what was asked, cartoonish and not graphic, with "adult":true. "refuse":true only for illegal or hateful requests (nazi symbols, terrorism, minors in sexual content).
If your earlier plan is shown, change it as asked and keep the rest. A sculpture you keep as it was is written {"type":"sculpture","same":N}, N its place among the earlier parts from 0.`;
// When a whole answer did not fit: the same, with fewer shapes.
const BRIEF = "Your answer must be short this time: at most 12 shapes and 2 other parts.";

const LENGTH = 200; // characters of one request

/** The messages for a model: the first request, the plan made of it and every addition after it. brief: asked again after a cut answer. */
export function messages(prompts, before = null, { brief = false } = {}) {
  const said = prompts.map((text) => `${text}`.replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim().slice(0, LENGTH)).filter(Boolean);
  const list = [{ role: "system", content: brief ? `${INSTRUCTIONS}\n${BRIEF}` : INSTRUCTIONS }];
  if (before && said.length > 1) {
    list.push({ role: "user", content: `Build: ${said.slice(0, -1).join(". ")}` }, { role: "assistant", content: JSON.stringify(before) });
    // Said again where it is decided: an addition redrew a whole Christmas tree and found no room left for the snowman.
    list.push({ role: "user", content: `Change it: ${said.at(-1)}\nWrite the whole new plan: every earlier sculpture that stays as it was as {"type":"sculpture","same":N}, and the new or changed parts in full.` });
  } else list.push({ role: "user", content: `Build: ${said.join(". ")}` });
  return list;
}

const unthink = (text) => `${text ?? ""}`.replace(/<think>[\s\S]*?(<\/think>|$)/g, "").replace(/```(?:json)?/gi, "");
/** Where the first JSON object of a text ends: its index, -1 if it was cut off before its end, null if there is none. */
function end(raw) {
  const start = raw.indexOf("{");
  if (start < 0) return null;
  let depth = 0, quoted = false;
  for (let i = start; i < raw.length; i += 1) {
    const c = raw[i];
    if (quoted) { if (c === "\\") i += 1; else if (c === "\"") quoted = false; continue; }
    if (c === "\"") quoted = true; else if (c === "{" || c === "[") depth += 1; else if (c === "}" || c === "]") { depth -= 1; if (!depth) return i; }
  }
  return -1;
}
/** Whether a model stopped in the middle of its plan: it opened an object and did not close it. Such an answer is never used
 * as it is, only continued or asked for again. */
export const unfinished = (text) => end(unthink(text)) === -1;

/** The first whole JSON object in what a model has written, forgiving the usual slips; null if there is none or it was cut off. */
export function read(text) {
  const raw = unthink(text), last = end(raw);
  if (last === null || last < 0) return null;
  // As it is first: the slips are mended only when it does not read, as they would break a whole plan («Noah's ark»).
  const body = raw.slice(raw.indexOf("{"), last + 1), mended = body.replace(/,\s*([}\]])/g, "$1").replace(/([{,]\s*)([a-z_]+)\s*:/gi, "$1\"$2\":");
  for (const one of [body, mended, mended.replace(/'/g, "\"")]) { try { return JSON.parse(one); } catch { /* the next way */ } }
  return null;
}
