// The small language in which a model describes a build for the plot of the builder (src/features/builder.js). The model
// says what stands there, the builder (src/builder.js) decides every block. Read by the page and by the Worker (worker/builds.js),
// so that both clean a plan by the same rules.
//
//   { style, ground, parts: [{ type, w, d, floors, roof, room, kind, at, shapes, m }, ...], adult, refuse }
//   A sculpture is anything that is not a building (a thing, an animal, a symbol, a crude joke): shapes, see SHAPES.

export const STYLES = ["japanese", "sakura", "castle", "medieval", "rustic", "nether", "ice", "modern", "desert", "fantasy", "dark", "ocean"];
export const GROUNDS = ["grass", "moss", "stone", "sand", "snow", "water", "rock", "nether"];
export const ROOFS = ["gable", "hip", "irimoya", "pagoda", "dome", "flat", "cone", "battlement"];
export const ROOMS = ["tea", "home", "library", "shrine", "shop", "bar", "workshop", "bedroom", "hall"];
export const TREES = ["sakura", "oak", "spruce", "birch", "palm", "pine", "crimson"];
export const PLACES = ["center", "north", "south", "east", "west", "ne", "nw", "se", "sw"];

// Every kind of part: how many a plan may have and the limits of its sizes.
export const TYPES = {
  house: { most: 3, w: [7, 15, 9], d: [7, 13, 7], floors: [1, 3, 1] }, // smaller than 7 had no room inside its walls
  atrium: { most: 1, w: [11, 17, 13], d: [11, 17, 13], floors: [1, 2, 1] },
  tower: { most: 2, w: [3, 7, 5], floors: [2, 5, 3] },
  pagoda: { most: 1, w: [5, 9, 7], floors: [3, 5, 3] },
  castle: { most: 1, w: [14, 20, 18], d: [12, 18, 16] },
  dome: { most: 1, w: [7, 13, 9] },
  pyramid: { most: 1, w: [9, 19, 15] },
  wall: { most: 1 }, torii: { most: 1 }, gate: { most: 1 }, bridge: { most: 1 }, pond: { most: 1, w: [4, 9, 6], d: [3, 7, 4] },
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
// and may have "m" (a material; later shapes paint over earlier ones, "air" cuts away), "rot" [x,y,z] degrees (box, egg,
// ring, arc), "axis" x|y|z (ring, arc: the line through the hole), "on" i (the numbers count from the middle of shape i),
// "pair" (a mirrored copy on the other side of x 0: eyes, ears, legs, wings for a few words; the owner's model writes at
// most 160 tokens, and a dragon ran out of them before its legs).
export const SHAPES = { box: [6, 6], ball: [4, 4], egg: [6, 6], rod: [7, 7], cone: [7, 8], ring: [5, 5], arc: [5, 5] };
const POINTS = { box: 6, ball: 3, egg: 3, rod: 6, cone: 6, ring: 3, arc: 3 }; // how many of the numbers are coordinates
export const MATERIALS = ["white", "snow", "skin", "pink", "red", "orange", "yellow", "gold", "lime", "green", "leaves", "sky", "blue", "cyan", "purple", "magenta",
  "brown", "wood", "dark_wood", "black", "gray", "stone", "dark", "sand", "terracotta", "brick", "copper", "iron", "diamond", "emerald", "glass", "ice", "obsidian",
  "glow", "lamp", "neon", "neon_green", "air"];
const MATERIAL_WORDS = {
  white: /white|quartz|marble|bone|milk|cream|silver_white/, snow: /snow/, skin: /skin|flesh|beige|peach|nude|tan\b|body/, pink: /pink|rose|salmon|glans/, red: /red|scarlet|ruby|blood|cherry/,
  orange: /orange|amber|carrot/, yellow: /yellow|lemon|banana|butter/, gold: /gold|golden|yellow_metal/, lime: /lime|creeper|slime|light_green/, green: /green|olive|grass/,
  leaves: /lea[fv]|foliage|bush/, sky: /sky|light_blue|azure|baby_blue/, blue: /blue|navy|lapis|sapphire/, cyan: /cyan|teal|turquoise|aqua|prismarine/, purple: /purple|violet|purpur|amethyst|lilac/,
  magenta: /magenta|fuchsia/, brown: /brown|chocolate|spruce|leather|fur/, wood: /wood|oak|plank|timber|log/, dark_wood: /dark_oak|ebony|walnut/, black: /black|coal|onyx|ink/,
  gray: /gray|grey|ash/, stone: /stone|rock|cobble|granite|concrete/, dark: /dark|deepslate|charcoal|basalt/, sand: /sand|desert/, terracotta: /terracotta|clay|ochre|waffle|biscuit/,
  brick: /brick/, copper: /copper|bronze|rust/, iron: /iron|steel|silver|metal|chrome|blade/, diamond: /diamond|crystal/, emerald: /emerald|jade/, glass: /glass|window|transparent/,
  ice: /ice|frost|frozen/, obsidian: /obsidian/, glow: /glow|light|sea_lantern|lamp_white/, lamp: /lamp|fire|flame|lava|torch|shroom|magma/, neon: /neon|pearl/, neon_green: /neon_green|toxic/,
  air: /air|empty|hole|cut|none/
};
const MOST_SHAPES = 12;
const number = (value, low, high) => { const n = Number(value); return Number.isFinite(n) ? Math.max(low, Math.min(high, Math.round(n * 2) / 2)) : null; };
const axisOf = (value) => (["x", "y", "z"].includes(word(value)) ? word(value) : null);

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
  const values = list.slice(0, most).map((value, i) => (i < points ? number(value, i % 3 === 1 ? -4 : -12, i % 3 === 1 ? 26 : 12) : number(value, kind === "cone" && i === 7 ? 0 : 0.5, kind === "rod" || kind === "cone" ? 8 : 11)));
  if (values.some((value) => value === null)) return null;
  const one = { [kind]: values };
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

/** The shapes of a sculpture part made safe: 1 to 12 of them, or null. */
export function shapes(list) {
  const made = [];
  for (const raw of Array.isArray(list) ? list.slice(0, 24) : []) { const one = shape(raw, made.length); if (one && made.length < MOST_SHAPES) made.push(one); }
  return made.some((one) => one.m !== "air") ? made : null;
}

/**
 * A plan a model or a page has sent, made safe: known words only, sizes within limits. null if nothing can be built of it.
 * request: what was asked, one text or the list of a first request and its additions.
 */
export function clean(raw, request = "") {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const asked = (Array.isArray(request) ? request : [request]).map((text) => `${text ?? ""}`.toLowerCase());
  const said = asked.join(". "), last = asked.at(-1) ?? "";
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
    if (type === "sculpture") {
      one.shapes = shapes(part.shapes ?? part.parts);
      if (!one.shapes) { counted.sculpture -= 1; continue; }
      const m = named(part.m ?? part.material ?? part.color, MATERIALS, MATERIAL_WORDS);
      if (m && m !== "air") one.m = m;
    }
    const at = named(part.at, PLACES);
    if (at) one.at = at;
    parts.push(one);
  }
  // The words name a thing that is a sculpture, and no building: the thing is what stands there.
  const thing = thingIn(said), building = buildingIn(said);
  const statue = thing && THINGS[thing].plan.parts[0].type === "sculpture" && !building ? thing : null;
  // Asked for such a thing and given no sculpture: the words win, and what the model put around it stays. A model drew a
  // penis out of three houses once, and the builder made a cluster of huts of it.
  if (statue && !counted.sculpture) {
    const own = THINGS[statue].plan, around = parts.filter(({ type }) => !BUILDINGS.includes(type));
    return clean({ ...own, style: guessStyle(said) ?? own.style, parts: [own.parts[0], ...(around.length ? around : own.parts.slice(1))], ...(raw.adult === true ? { adult: true } : {}), ...(raw.refuse === true ? { refuse: true } : {}) }, request);
  }
  if (!parts.length) return null;
  // What the plot is for goes first: what the first request named, a thing or a building («сердце», then «добавь домик»
  // keeps the heart in the middle); when it named both or neither, what the model put first. A model added a hut beside
  // a statue of «хуй» once, and the hut took the plot.
  const leads = (type) => BUILDINGS.includes(type) || type === "sculpture";
  const opening = asked[0] ?? "", named1 = thingIn(opening), built1 = buildingIn(opening);
  const sculpted1 = named1 && THINGS[named1].plan.parts[0].type === "sculpture";
  let main = sculpted1 && !built1 ? parts.findIndex(({ type }) => type === "sculpture") : built1 && !named1 ? parts.findIndex(({ type }) => BUILDINGS.includes(type)) : -1;
  if (main < 0) main = parts.findIndex(({ type }) => leads(type));
  if (main > 0) parts.unshift(...parts.splice(main, 1));
  // A rude joke keeps the shapes of the catalogue, whatever the model drew: the owner's model drew a green two-storey
  // tower for «хуй», and a small one runs out of words halfway. Only when the last words ask for it: «сделай его золотым»
  // after it is the model's to change.
  const rude = thingIn(last), carved = parts.findIndex(({ type }) => type === "sculpture");
  if (CRUDE_SHAPES.includes(rude) && carved >= 0) { const { at } = parts[carved]; parts[carved] = { ...clean({ parts: [THINGS[rude].plan.parts[0]] }).parts[0], ...(at ? { at } : {}) }; }
  // Asked for a court and given a plain house: the words win, small models forget the rarer types.
  if (parts[0].type === "house" && !counted.atrium && /atrium|court|cloister|атриум|внутренн[а-яё]* двор/.test(said)) {
    const { w, d, roof, room } = parts[0];
    parts[0] = { type: "atrium", w: whole(w, TYPES.atrium.w), d: whole(d, TYPES.atrium.d), floors: 1, ...(roof ? { roof } : {}), ...(room ? { room } : {}) };
  }
  const ground = named(raw.ground, GROUNDS) ?? null;
  // A crude thing named in the words makes the plan adult, whatever a model has sorted: the words chose its shapes.
  const adult = raw.adult === true || CRUDE.includes(thing);
  return { style, ...(ground ? { ground } : {}), parts, ...(adult ? { adult: true } : {}), ...(raw.refuse === true ? { refuse: true } : {}) };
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
  ["tower", /башн|маяк|минарет/], ["house", /(?<![а-яё])дом|хижин|изб[аеуыо]|избушк|храм|святилищ|чайн[аыяо]|кафе|(?<![а-яё])бар(?:[аеуы]|ом)?(?![а-яё])|таверн|лавк|магазин|библиотек|церк|дворец|особняк|вилл|школ|будк|конур|сарай|амбар|иглу/],
  ["pond", /пруд|озер|бассейн/], ["bridge", /мост/], ["fountain", /фонтан|колодец/], ["garden", /сад|цвет|клумб|парк/], ["tree", /дерев|сакур|(?<![а-яё])ель|ёлк|елк|сосн|берёз|берез|пальм|(?<![а-яё])дуб/],
  ["torii", /тории/], ["gate", /ворот|(?<![а-яё])арк/], ["wall", /стен|забор|ограда/], ["rock", /скал|гор[аеуы]|холм|утёс|утес/], ["lanterns", /фонар|светильник|огн/]
];
const guessStyle = (text) => RU_STYLE.find(([, words]) => words.test(text))?.[0] ?? STYLES.find((style) => STYLE_WORDS[style].test(text)) ?? null;
/** Whether a request names a building of any kind. */
const buildingIn = (text) => RU_TYPE.some(([type, words]) => BUILDINGS.includes(type) && words.test(text)) || BUILDINGS.some((type) => new RegExp(`\\b(${TYPE_WORDS[type].source})`).test(text));

// Things a request may name, made of shapes: the examples for the models, and what is built by the words alone. The first
// whose words fit wins: the crude ones first, the plain "statue" last. Cartoonish on purpose, never more.
const sculpture = (list, extra = {}) => ({ type: "sculpture", shapes: list, ...extra });
// A sign of the strip club and the love hotel: a pink heart in a frame that glows at night.
const NEON_HEART = sculpture([{ box: [-4, 2, 0, 4, 10, 0], rot: [0, 0, 45], m: "neon" }, { egg: [3, 8.5, 0, 4, 4, 0.5], m: "neon", pair: true },
  { box: [-2.5, 3.5, 1, 2.5, 8.5, 1], rot: [0, 0, 45] }, { egg: [3, 8.5, 1, 2.5, 2.5, 0.5], pair: true }], { m: "pink", at: "east" });
export const THINGS = {
  phallus: {
    words: /(?<![а-яё])х[уy][йяеёию]|(?<![а-яё])член(?![а-яё]*ств)|пенис|фалл|писюн|пипис|(?<![а-яё])елд[аеуы]|залуп|\b(dicks?|cocks?|penis(es)?|phallus|dongs?|willy|wiener)\b/,
    plan: { style: "japanese", ground: "moss", parts: [sculpture([{ rod: [0, 2, 0, 0, 12, 0, 2.5] }, { egg: [0, 13, 0, 3, 2.5, 3], m: "pink" }, { ball: [2.5, 2, 1, 2.5], pair: true }], { m: "skin" }), { type: "lanterns" }, { type: "torii" }, { type: "tree", kind: "sakura", at: "nw" }] }
  },
  breasts: {
    words: /сиськ|сисек|сисеч|(?<![а-яё])сиси(?![а-яё])|титьк|титек|(?<![а-яё])грудь|(?<![а-яё])груди(?![а-яё])|\b(boob|tits|titties|breast)/,
    plan: { style: "sakura", ground: "moss", parts: [sculpture([{ box: [-6.5, 0, -2.5, 6.5, 1, 2.5] }, { ball: [3.5, 5, 0, 3.5], pair: true }, { egg: [3.5, 5, 3, 2, 2, 1], m: "red", pair: true }, { rod: [-1, 6, 2.5, 1, 6, 2.5, 0.5], m: "red" }], { m: "skin" }), { type: "tree", kind: "sakura" }, { type: "lanterns" }] }
  },
  butt: {
    words: /(?<![а-яё])жоп|(?<![а-яё])поп[аеуыо](?![а-яё])|(?<![а-яё])попк(?!орн)|попочк|задниц|ягодиц|\b(ass|arse|butt|booty|bum)\b/,
    // Two cheeks, a cut between them and the red string of a thong in it: without the string the cut was lost and it read
    // as one lump.
    plan: { style: "sakura", ground: "moss", parts: [sculpture([{ ball: [3, 6, 0, 4.5], pair: true }, { rod: [3, 0, -0.5, 3, 3, -0.5, 2.5], pair: true }, { egg: [0, 10.5, -1, 6.5, 2.5, 4] }, { box: [0, 1, 1.5, 0, 9, 6], m: "air" }, { egg: [0, 10.5, -1, 6.8, 0.8, 4.3], m: "red" }, { rod: [0, 10, 4, 0, 4, 3, 0.5], m: "red" }], { m: "skin" }), { type: "tree", kind: "sakura" }, { type: "lanterns" }] }
  },
  // Not a flagpole: «шест» alone is any pole.
  strip: {
    words: /стрип|танц[а-яё]* на шесте|\b(strip ?club|stripper|pole ?danc)/,
    plan: { style: "modern", ground: "stone", parts: [{ type: "house", w: 11, d: 7, floors: 1, roof: "flat", room: "bar" }, NEON_HEART, sculpture([{ rod: [0, 0, 0, 0, 10, 0, 0.5], m: "iron" }, { ball: [0, 11, 0, 1], m: "neon" }], { at: "west" })] }
  },
  // \bsex, not any "sex": «Sussex garden» was a love hotel.
  lovehotel: {
    words: /секс|\bsex|порн|porn|эрот|erotic|(?<![а-яё\d])18 ?\+|любовн|отел[ьяю] любви|love ?hotel|бордел|brothel|nsfw|xxx|голы[йеха]|голая|обнаж|naked|nude|пошл(?:ый|ое|ая|ые|ост|ого|ятин)|похаб|разврат|интим|lewd|horny|kinky/,
    plan: { style: "modern", ground: "stone", parts: [{ type: "house", w: 11, d: 7, floors: 2, roof: "flat", room: "bedroom" }, NEON_HEART, { type: "lanterns" }] }
  },
  rocket: {
    words: /ракет|звездол[её]т|космическ[а-яё]* корабл|шаттл|\b(rocket|spaceship|space ship|shuttle)/,
    plan: { style: "modern", ground: "stone", parts: [sculpture([{ rod: [0, 3, 0, 0, 13, 0, 3] }, { cone: [0, 14, 0, 0, 19, 0, 3], m: "red" }, { ball: [0, 10, 3, 1], m: "sky" }, { box: [3, 1, 0, 5, 6, 0], m: "red", pair: true }, { box: [0, 1, -5, 0, 6, -3], m: "red" }, { cone: [0, 2, 0, 0, 0, 0, 2, 3], m: "gray" }], { m: "white" }), { type: "lanterns" }, { type: "garden" }] }
  },
  // Not "love": «i love sakura gardens» asked for a garden.
  heart: {
    words: /сердц|сердеч|валентин|(?<![а-яё])любовь(?![а-яё])|\b(hearts?|valentine)\b/,
    plan: { style: "sakura", ground: "moss", parts: [sculpture([{ box: [-3, 3, -1, 3, 9, 1], rot: [0, 0, 45] }, { egg: [2.5, 8.5, 0, 3.5, 3.5, 1.5], pair: true }], { m: "red" }), { type: "tree", kind: "sakura" }, { type: "lanterns" }, { type: "pond" }] }
  },
  mushroom: {
    words: /гриб|мухомор|\b(mushroom|toadstool)/,
    plan: { style: "fantasy", ground: "moss", parts: [sculpture([{ egg: [0, 8, 0, 6, 4, 6] }, { box: [-6, 4, -6, 6, 7, 6], m: "air" }, { rod: [0, 0, 0, 0, 8, 0, 2], m: "white" }, { ball: [3, 10, 3, 1], m: "white", pair: true }, { ball: [0, 12, 0, 1], m: "white" }], { m: "red" }), { type: "tree", kind: "oak" }, { type: "garden" }] }
  },
  snowman: {
    words: /снегов|\bsnow ?man/,
    plan: { style: "ice", ground: "snow", parts: [sculpture([{ ball: [0, 3, 0, 3.5] }, { ball: [0, 8, 0, 2.5] }, { ball: [0, 12, 0, 2] }, { cone: [0, 12, 2, 0, 12, 5, 0.7], m: "orange" }, { ball: [1, 13, 2, 0.5], m: "black", pair: true }, { rod: [0, 14, 0, 0, 17, 0, 1.5], m: "black" }, { rod: [0, 14, 0, 0, 14, 0, 2.5], m: "black" }, { rod: [2, 8, 0, 6, 11, 0, 0.5], m: "brown", pair: true }], { m: "snow" }), { type: "tree", kind: "spruce" }, { type: "lanterns" }] }
  },
  cat: {
    words: /(?<![а-яё])(кот(?:а|у|ом|ы|ов|ик[а-яё]*|э|[её]нок|ят[а-яё]*|яр[а-яё]*)?|кис[ауы]|киск[а-яё]*)(?![а-яё])|кошк|кошеч|манэки|манеки|\b(cats?|kitty|kitten|neko|maneki)\b/,
    plan: { style: "japanese", ground: "moss", parts: [sculpture([{ egg: [0, 4, 0, 3.5, 4.5, 3] }, { ball: [0, 10, 0, 3] }, { cone: [2, 12, 0, 2.5, 15, 0, 1.2], pair: true }, { ball: [1, 11, 3, 0.5], m: "black", pair: true }, { rod: [2, 1, -3, 4, 7, -4, 0.7] }, { ball: [0, 10, 3, 0.5], m: "pink" }, { ball: [1.5, 1, 3, 1], m: "white", pair: true }], { m: "orange" }), { type: "tree", kind: "sakura" }, { type: "lanterns" }, { type: "torii" }] }
  },
  dog: {
    words: /собак|собач|щен[оя]|(?<![а-яё])п[её]с(?:ик[а-яё]*)?(?![а-яё])|(?<![а-яё])псин|\b(dogs?|puppy|doggo)\b/,
    plan: { style: "rustic", parts: [sculpture([{ egg: [0, 6, 0, 5, 3, 2.5] }, { rod: [3, 0, -1, 3, 4, -1, 1], pair: true }, { rod: [3, 0, 1, 3, 4, 1, 1], pair: true }, { ball: [5, 10, 0, 2.5] }, { egg: [7.5, 9.5, 0, 1.5, 1, 1.2], m: "white" }, { ball: [8.5, 10, 0, 0.5], m: "black" }, { egg: [5, 10, 2.5, 1, 2, 0.5], m: "dark_wood" }, { rod: [-5, 7, 0, -7, 10, 0, 0.6] }], { m: "brown" }), { type: "tree" }, { type: "garden" }] }
  },
  duck: {
    words: /(?<![а-яё])ут(?:ка|ку|ки|кой|очк[а-яё]*|[её]н[а-яё]*)(?![а-яё])|\b(duck|ducky|duckling)/,
    plan: { style: "ocean", ground: "sand", parts: [sculpture([{ egg: [0, 4, 0, 5, 3.5, 3.5] }, { ball: [3, 9, 0, 2.5] }, { egg: [6, 8.5, 0, 1.5, 0.7, 1.2], m: "orange" }, { ball: [4, 10, 2, 0.5], m: "black" }, { ball: [4, 10, -2, 0.5], m: "black" }, { cone: [-3, 5, 0, -6, 8, 0, 1.5] }], { m: "yellow" }), { type: "pond" }, { type: "tree", kind: "palm" }] }
  },
  fish: {
    words: /(?<![а-яё])рыб|(?<![а-яё])карп|(?<![а-яё])кои(?![а-яё])|\b(fish|koi|carp)\b/,
    plan: { style: "japanese", ground: "moss", parts: [sculpture([{ egg: [0, 8, 0, 6, 3.5, 1.5] }, { cone: [-5, 8, 0, -9, 8, 0, 0.5, 3.5] }, { ball: [3.5, 9, 1, 0.6], m: "black" }, { cone: [0, 11, 0, -1, 13, 0, 1.5] }, { rod: [0, 0, 0, 0, 5, 0, 0.6], m: "dark" }], { m: "orange" }), { type: "pond" }, { type: "lanterns" }, { type: "tree", kind: "pine" }] }
  },
  sword: {
    words: /(?<![а-яё])меч(?:а|ом|у|и|ей)?(?![а-яё])|катан|клинок|(?<![а-яё])сабл|\b(sword|katana|blade|sabre|saber)/,
    plan: { style: "castle", ground: "grass", parts: [sculpture([{ box: [-1, 0, 0, 1, 11, 0] }, { box: [-4, 12, -1, 4, 12, 1], m: "gold" }, { rod: [0, 13, 0, 0, 17, 0, 0.6], m: "brown" }, { ball: [0, 18, 0, 1], m: "gold" }, { egg: [0, 0, 0, 4, 2, 3], m: "stone" }], { m: "iron" }), { type: "tree", kind: "oak" }, { type: "lanterns" }] }
  },
  skull: {
    words: /череп|\bskull/,
    plan: { style: "dark", parts: [sculpture([{ ball: [0, 7, 0, 5] }, { box: [-3, 1, -1, 3, 3, 3] }, { ball: [2, 7, 4, 1.2], m: "black", pair: true }, { cone: [0, 4, 4, 0, 6, 4, 0.8], m: "black" }], { m: "white" }), { type: "lanterns" }, { type: "tree" }] }
  },
  apple: {
    words: /яблок|яблоч|\bapple/,
    plan: { style: "rustic", parts: [sculpture([{ ball: [0, 6, 0, 6] }, { rod: [0, 12, 0, 0, 14, 0, 0.5], m: "brown" }, { egg: [2, 13, 0, 1.5, 0.5, 1], m: "green" }], { m: "red" }), { type: "tree", kind: "oak" }, { type: "garden" }] }
  },
  icecream: {
    words: /морожен|пломбир|эскимо|\b(ice ?cream|gelato|sundae)/,
    plan: { style: "modern", parts: [sculpture([{ cone: [0, 8, 0, 0, 0, 0, 3.5], m: "terracotta" }, { ball: [0, 10, 0, 3.5], m: "pink" }, { ball: [0, 15, 0, 3.5], m: "white" }, { ball: [0, 19, 0, 1], m: "red" }]), { type: "garden" }, { type: "pond" }] }
  },
  diamond: {
    words: /алмаз|бриллиант|брилиант|кристал|самоцвет|\b(diamond|crystal|gem)/,
    plan: { style: "fantasy", parts: [sculpture([{ box: [-4, 4, -1, 4, 12, 1], rot: [0, 0, 45] }, { box: [-1, 0, -1, 1, 2, 1], m: "gold" }], { m: "diamond" }), { type: "garden" }, { type: "tree" }] }
  },
  robot: {
    words: /робот|андроид|\b(robot|android|mecha)/,
    plan: { style: "modern", parts: [sculpture([{ box: [1, 0, -1, 3, 4, 1], m: "gray", pair: true }, { box: [-4, 5, -2, 4, 11, 2] }, { box: [-3, 12, -2, 3, 16, 2], m: "gray" }, { box: [1, 14, 2, 2, 14, 2], m: "glow", pair: true }, { rod: [5, 10, 0, 6, 5, 0, 1], m: "gray", pair: true }, { rod: [0, 17, 0, 0, 18, 0, 0.5], m: "black" }, { ball: [0, 19, 0, 1], m: "lamp" }], { m: "iron" }), { type: "garden" }] }
  },
  creeper: {
    words: /крипер|\bcreeper/,
    plan: { style: "medieval", parts: [sculpture([{ box: [-2, 0, -2, 1, 2, 1], m: "green" }, { box: [-2, 3, -1, 1, 11, 0] }, { box: [-2, 12, -2, 1, 15, 1] }, { box: [-2, 14, 1, -2, 14, 1], m: "black" }, { box: [1, 14, 1, 1, 14, 1], m: "black" }, { box: [-1, 12, 1, 0, 13, 1], m: "black" }], { m: "lime" }), { type: "tree" }, { type: "garden" }] }
  },
  star: {
    words: /(?<![а-яё])зв[её]зд(?!ол)|\bstars?\b/,
    plan: { style: "fantasy", parts: [sculpture([{ cone: [0, 10, 0, 0, 16, 0, 2.5] }, { cone: [0, 10, 0, 5.5, 12, 0, 2.5], pair: true }, { cone: [0, 10, 0, 3.5, 5, 0, 2.5], pair: true }, { rod: [0, 0, 0, 0, 6, 0, 1], m: "stone" }], { m: "gold" }), { type: "tree" }, { type: "lanterns" }] }
  },
  person: {
    words: /стату|скульптур|памятник|монумент|изваян|(?<![а-яё])человек|челов[еч]|(?<![а-яё])стив(?![а-яё])|\b(statue|sculpture|monument|steve|person|human)\b/,
    plan: { style: "castle", parts: [sculpture([{ box: [-2, 0, -1, -1, 5, 1], m: "blue" }, { box: [0, 0, -1, 1, 5, 1], m: "blue" }, { box: [-2, 6, -1, 1, 11, 1], m: "cyan" }, { box: [-4, 6, -1, -3, 11, 1] }, { box: [2, 6, -1, 3, 11, 1] }, { box: [-2, 12, -2, 1, 15, 1] }, { box: [-2, 15, -2, 1, 15, 1], m: "brown" }, { box: [-2, 13, 1, -2, 13, 1], m: "blue" }, { box: [1, 13, 1, 1, 13, 1], m: "blue" }], { m: "skin" }), { type: "lanterns" }, { type: "tree" }] }
  }
};
// The crude things: a plan of them is for adults. The first three keep their own shapes whatever a model draws.
const CRUDE = ["phallus", "breasts", "butt", "strip", "lovehotel"], CRUDE_SHAPES = CRUDE.slice(0, 3);
/** The first thing a request names, or null. */
export const thingIn = (text) => Object.keys(THINGS).find((name) => THINGS[name].words.test(`${text}`.toLowerCase())) ?? null;

/** A plan out of the words of a request, for when no model answers. */
export function guess(request) {
  const text = `${request}`.toLowerCase(), thing = thingIn(text);
  // A thing and no building: the thing on its own, as the examples have it.
  if (thing && !buildingIn(text)) return clean({ ...THINGS[thing].plan, style: guessStyle(text) ?? THINGS[thing].plan.style }, text);
  const style = guessStyle(text) ?? "japanese";
  const types = [...new Set([...RU_TYPE.filter(([, words]) => words.test(text)).map(([type]) => type), ...Object.keys(TYPE_WORDS).filter((type) => type !== "sculpture" && new RegExp(`\\b(${TYPE_WORDS[type].source})`).test(text))])];
  const main = BUILDINGS.find((type) => types.includes(type)) ?? (style === "castle" ? "castle" : style === "desert" && /пирамид|pyramid/.test(text) ? "pyramid" : "house");
  const parts = [{ type: main }];
  const big = /больш|огромн|высок|big|huge|tall|grand/.test(text), floors = big ? 3 : /двух|2 этаж|two|2-stor/.test(text) ? 2 : undefined;
  if (main === "house") Object.assign(parts[0], { roof: { japanese: "irimoya", sakura: "irimoya", castle: "battlement", modern: "flat", desert: "flat", ice: "hip", nether: "hip", fantasy: "hip", dark: "gable", ocean: "hip" }[style] ?? "gable", ...(floors ? { floors } : {}), ...(big ? { w: 13, d: 10 } : {}) });
  if (/чайн|tea/.test(text)) Object.assign(parts[0], { room: "tea", w: 9, d: 7 });
  if (/храм|святилищ|temple|shrine/.test(text)) parts[0].room = "shrine";
  if (/библиот|library/.test(text)) parts[0].room = "library";
  if (main === "house" && /дворец|особняк|palace|mansion/.test(text)) { Object.assign(parts[0], { w: 13, d: 9, floors: 2 }); parts.push({ type: "tower", at: "nw" }, { type: "tower", at: "ne" }); }
  if (main === "tower" && floors) parts[0].floors = floors + 1;
  // A thing beside a building ("a house with a cat statue"): the thing, smaller, where the builder finds room for it.
  if (thing) parts.push({ ...THINGS[thing].plan.parts.find(({ type }) => type === "sculpture") });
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

// Short, because the model of the owner reads at most 4096 tokens and writes at most 160: at about 15 tokens a shape that is
// 7 shapes and a few words around them. The examples show the colour given once for the whole sculpture and the pairs,
// which is what keeps a dragon within that.
const example = (name, most) => { const { type, m, shapes } = THINGS[name].plan.parts.find((part) => part.type === "sculpture"); return JSON.stringify({ type, ...(m ? { m } : {}), shapes: shapes.slice(0, most) }); };
export const INSTRUCTIONS = `You plan Minecraft builds for a flat 22x22 plot with 24 blocks of air above it. A program places every block from your plan, so say WHAT stands there, not which blocks. Answer with one compact JSON object and nothing else.
{"style":S,"ground":G,"parts":[P,...],"adult":false,"refuse":false}
S: ${STYLES.join("|")}
G: ${GROUNDS.join("|")} (rock = a cliff under the main building)
P is {"type":T,...} with options:
house {"w":7-15,"d":7-13,"floors":1-3,"roof":R,"room":"${ROOMS.join("|")}"}
atrium {"w":11-17,"d":11-17,"roof":R} rooms around an open court with a tree
tower {"w":3-7,"floors":2-5,"roof":R}
pagoda {"floors":3-5}
castle {} walls, corner towers and a keep
dome, pyramid, wall (around the plot), torii, gate, bridge, pond, fountain, garden, rock, lanterns
tree {"kind":"${TREES.join("|")}"}
sculpture {"m":M,"shapes":[...]} anything that is not a building: a thing, an animal, a person, a symbol, a joke
Any part may have "at":"${PLACES.join("|")}".
R: ${ROOFS.join("|")}
Rules: 1 to 7 parts; the first one is the main building or sculpture; add a few smaller parts that suit it. Japanese and sakura look best with irimoya or pagoda roofs.
What is not a building is a sculpture, never a house. Its "m" colours all its shapes. Shapes count blocks from the middle of its foot: x -9..9 right, y 0..21 up, z -7..7 towards the viewer, so a face or a front looks to +z:
{"box":[x1,y1,z1,x2,y2,z2]} block to block, {"ball":[x,y,z,r]}, {"egg":[x,y,z,rx,ry,rz]}, {"rod":[x1,y1,z1,x2,y2,z2,r]} cylinder, {"cone":[x1,y1,z1,x2,y2,z2,r]} round base to a point, {"ring":[x,y,z,R,r]} lying, "axis":"z" standing
A shape may have its own "m", "rot":[x,y,z] degrees, and "pair":true for a mirrored copy at -x (eyes, ears, arms, legs, wings). Later shapes paint over earlier ones, "m":"air" cuts.
Be brief, the answer must be short: 3 to 7 shapes that touch, the biggest first, whole numbers where you can, and at most 2 other parts.
M: ${MATERIALS.join("|")}
A heart: ${example("heart")}
A rocket: ${example("rocket", 5)}
A mushroom: ${example("mushroom", 4)}
A cat statue: ${example("cat", 5)}
A giant sword: ${example("sword")}
Rude and adult requests (a penis, breasts, a butt, sex) get a cartoonish sculpture of a few round shapes, never graphic, and "adult":true.
"adult":true if the request is sexual or only for adults. "refuse":true only for illegal or hateful requests (nazi symbols, terrorism, minors in sexual content).
If your earlier plan is shown, change it as the visitor asks and keep the rest.
Example for "a japanese tea house": {"style":"japanese","ground":"moss","parts":[{"type":"house","w":9,"d":7,"roof":"irimoya","room":"tea"},{"type":"pond","at":"se"},{"type":"tree","kind":"sakura","at":"sw"},{"type":"lanterns"},{"type":"torii"}]}
Example for "a snowman": ${JSON.stringify({ style: "ice", ground: "snow", parts: [JSON.parse(example("snowman", 6)), { type: "tree", kind: "spruce", at: "nw" }, { type: "lanterns" }] })}`;

const RUDE = { phallus: `A penis statue: ${example("phallus")}`, breasts: `Breasts: ${example("breasts")}`, butt: `A butt: ${example("butt")}` };
const LENGTH = 200; // characters of one request

/** The messages for a model: the first request, the plan made of it and every addition after it. */
export function messages(prompts, before = null) {
  const said = prompts.map((text) => `${text}`.replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim().slice(0, LENGTH)).filter(Boolean);
  // A crude request gets the example of its own thing: without one even the owner's uncensored model put the balls on top.
  // Only then, so that the cloud models do not read it with every tea house.
  const crude = RUDE[thingIn(said.join(". "))];
  const list = [{ role: "system", content: crude ? `${INSTRUCTIONS}\n${crude}` : INSTRUCTIONS }];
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
