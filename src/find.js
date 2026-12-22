// The search of the block inventory. It understands what people really type: Russian and English at once, a word typed in the
// wrong keyboard layout ("cntrkj", "пдфыы"), Russian in Latin letters ("steklo"), English in Cyrillic ("гласс"), other forms
// of a word, slips of the finger, everyday words that are in no block's name ("чтобы сидеть", "кухня", "окно") and colours.
// It runs in the page, over src/creative.js, and asks nobody. work/check-find.mjs holds it to a list of requests.
import { BLOCKS, tabOf } from "./creative.js";

const EN = "`qwertyuiop[]asdfghjkl;'zxcvbnm,.", RU = "ёйцукенгшщзхъфывапролджэячсмитьбю";
const TO_RU = new Map([...EN].map((key, i) => [key, RU[i]])), TO_EN = new Map([...RU].map((key, i) => [key, EN[i]]));
[["~", "ё"], ["{", "х"], ["}", "ъ"], [":", "ж"], ["\"", "э"], ["<", "б"], [">", "ю"]].forEach(([key, letter]) => TO_RU.set(key, letter));
const retype = (word, keys) => [...word].map((letter) => keys.get(letter) ?? letter).join("");
const plain = (text) => `${text}`.toLowerCase().replace(/ё/g, "е");
const letters = (word) => word.replace(/[^\p{L}\d]/gu, "");

// Russian in Latin letters. One spelling can be read in several ways: "c" is ц or к, "j" is ж or й, "h" is х.
const SOUNDS = [["shch", "щ"], ["sch", "щ"], ["zh", "ж"], ["kh", "х"], ["ts", "ц"], ["ch", "ч"], ["sh", "ш"], ["yo", "е"], ["jo", "е"], ["yu", "ю"], ["ju", "ю"], ["iu", "ю"], ["ya", "я"], ["ja", "я"], ["ia", "я"], ["ye", "е"], ["iy", "ий"], ["yi", "ый"], ["yy", "ый"], ["ck", "к"], ["ee", "и"], ["oo", "у"],
  ...Object.entries({ a: "а", b: "б", v: "в", g: "г", d: "д", e: "е", z: "з", i: "и", k: "к", l: "л", m: "м", n: "н", o: "о", p: "п", r: "р", s: "с", t: "т", u: "у", f: "ф", h: "х", x: "х", w: "в", q: "к", 4: "ч", 6: "ш" })];
function inRussian(word, c, j) {
  let out = "";
  for (let i = 0; i < word.length;) {
    const [from, to] = SOUNDS.find(([sound]) => word.startsWith(sound, i)) ?? [word[i], null];
    out += to ?? (from === "c" ? c : from === "j" ? j : from === "y" ? (/[аеиоуыэюя]$/.test(out) ? "й" : "ы") : /['`’]/.test(from) ? "ь" : from);
    i += from.length;
  }
  return out;
}
const HEARD = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sh", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya" };
// English words as they are heard, and what players call things among themselves.
const SAID = Object.fromEntries(`стоун=stone вуд=wood дор=door блэк=black блек=black вайт=white рэд=red ред=red грин=green блю=blue елоу=yellow пинк=pink грей=gray лайт=light лэмп=lamp ламп=lamp глас=glass дарк=dark оак=oak варпед=warped варпд=warped
  кримсон=crimson дипслейт=deepslate коблстоун=cobblestone кобл=cobblestone булыга=cobblestone обса=obsidian обсидиан=obsidian незер=nether нижний=nether энд=end эндер=ender шалкер=shulker тнт=tnt голд=gold айрон=iron даймонд=diamond кварц=quartz квартц=quartz
  вул=wool бетон=concrete конкрит=concrete терракота=terracotta блэкстоун=blackstone брик=bricks тайл=tiles слаб=slab стейрс=stairs фенс=fence трапдор=trapdoor чест=chest сакура=cherry черри=cherry спрус=spruce берч=birch акация=acacia скалк=sculk аметист=amethyst glowstone=glowstone светокамень=glowstone глоустоун=glowstone`.split(/\s+/).map((pair) => pair.split("=")));

const ENDS = /(?:иями|ями|ами|ыми|ими|ого|его|ому|ему|иях|иям|ием|ией|ах|ях|ов|ев|ей|ой|ый|ий|ая|яя|ое|ее|ые|ие|ую|юю|ом|ем|ам|ям|ою|ею|ия|ии|ию|ы|и|а|я|о|е|у|ю|ь|й)$/;
const stem = (word) => (/[а-я]/.test(word) ? (word.length > 3 ? word.replace(ENDS, (end) => (word.length - end.length >= 3 ? "" : end)) : word) : word.length > 3 ? word.replace(/(?<=[^s])s$|(?<=sh|ch|x)es$/, "") : word);
/** How many slips lie between two words, two neighbours swapped counted as one; more than `most` is not measured. */
function slips(a, b, most) {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let before = null, last = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i]; let least = i;
    for (let j = 1; j <= b.length; j += 1) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
      least = Math.min(least, row[j]);
    }
    if (least > most) return most + 1;
    before = last; last = row;
  }
  return last[b.length];
}

// What people call things: the words, the blocks they mean, and which of those come first. A block that has the very word in its
// name still comes before them.
const inTab = (tab) => ({ test: (name) => tabOf(name) === tab });
const MEANT = [
  ["сидеть сиденье сидушка стул кресло диван скамейка лавка лавочка пуфик табуретка seat sit chair sofa couch bench stool armchair", /chair|cushion|stool|bench_(left|mid|right)$|^kotatsu/],
  ["стол столик парта прилавок стойка table desk counter bar", /^chabudai|^kotatsu|(^|_)table(_|$)|^counter|^wa_bar$|^wa_table/],
  ["спать спальня кровать постель матрас лежать лечь sleep bed bedroom mattress", /^bed_|^futon/],
  ["шкаф комод тумба тумбочка хранить хранение склад сундук ящик коробка storage store wardrobe drawer cabinet box closet cupboard", /chest$|barrel$|shulker_box|tansu|crate|_shelf|^shoe_shelf|coin_box|mine_boxes|decorated_pot|hopper$/],
  ["полка стеллаж библиотека книга книги книжный читать library book read bookcase", /shelf|bookshelf|manga|lectern|ledger|cup_book|enchanting/],
  ["свет светильник лампа освещение люстра фонарь фонарик торшер бра подсветка светится светящийся яркий light lamp lighting lantern glow glowing chandelier bright shine", /(^|_)(lantern|torch|lamp|andon|chochin|toro|glowstone|froglight|shroomlight|end_rod|candle|campfire|bulb|beacon|sconce)(_|$)|panel_light|shoji_lit|sea_pickle|jack_o|^mine_helmets|magma_block|crying_obsidian/, /lantern$|^(soul_)?torch$|lamp$|^glowstone$|^candle$|_bulb$|^wa_(andon|chochin|toro)|^chochin|^andon|froglight/],
  ["лампочка гирлянда bulb bulbs garland", /bulb|lamp$/, /^bulb_/],
  ["огонь пламя костер камин горит гореть огненный очаг печь печка плита fire flame fireplace burn stove oven hearth", /campfire|^(soul_)?fire$|^lava$|furnace|smoker|stove|torch$|magma_block|candle$/, /campfire|^(soul_)?fire$|^mine_stove$|^(blast_)?furnace$|^smoker$/],
  ["кухня кухонный готовить еда посуда кафе ресторан столовая завтрак kitchen cook cooking food cafe restaurant dishes dining", /smoker|furnace|cauldron|barrel$|^cup_(tea|wa_|popcorn|bottles)|^cup$|cake$|kagami|steamer|chabudai|counter|wa_bar|vending|stove|shelf_(cups|jars|tins)|hay_block|melon|pumpkin$|composter/],
  ["ванная ванна душ баня туалет мыться сауна онсэн bath bathroom shower toilet sauna onsen spa", /onsen|towel|bucket|cauldron|basin|^water$|ny_tub|quartz_(block|bricks|pillar|slab|stairs)|smooth_quartz|composter/],
  ["окно окна оконный витрина остекление стеклянный window glazing", /glass|window|shoji|ranma|iron_bars|koshi/],
  ["прозрачный сквозной видно transparent clear see-through", /glass|^ice$|slime_block|honey_block|(iron|copper)_bars|copper_grate|barrier/],
  ["дверь дверца калитка ворота вход проход люк door gate entrance hatch", /_door$|trapdoor$|fence_gate$|shoji_wall|^torii|noren/],
  ["лестница лесенка ступенька ступени подняться stairs ladder steps climb staircase", /_stairs$|^ladder$|scaffolding|_vines$|^vine$/, /_stairs$|^ladder$/],
  ["полублок плита половинка slab half", /_slab$|half_deck|half_carpet/],
  ["забор ограда ограждение перила решетка изгородь fence railing rail bars", /_fence(_gate|_post)?$|_wall$|_bars$|koshi|lattice|ny_fence|chain$/],
  ["крыша кровля черепица roof roofing", /(deepslate_tile|brick|dark_oak|spruce|nether_brick|warped|crimson|mangrove|cut_copper|dark_prismarine|blackstone|tuff_brick|mud_brick).*_(stairs|slab)$/],
  ["пол паркет ламинат настил плитка floor flooring parquet tile tiles", /_planks$|_mosaic$|tatami|boards|_tiles$|^polished_(andesite|granite|diorite|deepslate|tuff|blackstone)$|smooth_(stone|quartz)$|_glazed_terracotta$|_carpet$|checker/],
  ["стена стены обои фасад wall walls facade", /_planks$|bricks$|_concrete$|_terracotta$|^smooth_|shoji_wall|wa_panel|_wool$|^stripped_.*_(log|wood)$/],
  ["колонна столб балка опора pillar column post beam", /_pillar$|_log$|_stem$|^torii|basalt$|bone_block|_post$|_wall$|chain$|end_rod|lightning_rod/],
  ["ковер коврик палас половик дорожка carpet rug mat", /_carpet$|^rug_|tatami/],
  ["штора занавеска занавес тюль жалюзи curtain blinds drapes", /curtain|noren|banner|shutter|shoji/],
  ["картина рисунок постер плакат рамка портрет painting picture poster frame art", /_painting$|item_frame|scroll_|easel|_banner$|toko/],
  ["флаг знамя баннер flag banner", /banner/],
  ["ткань шерсть мягкий пушистый cloth fabric soft fluffy", /_wool|_carpet$|^cloth_|cushion/],
  ["растение растения зелень сад садовый огород клумба комнатный plant plants garden greenery", /leaves$|sapling|fern|bush|grass$|^potted_|flower|azalea|moss|bonsai|vine|tulip|petals|lily|bamboo$|dripleaf|farmland|composter/],
  ["цветок цветы цветочек букет клумба flower flowers bouquet blossom", /dandelion|poppy|orchid|allium|bluet|tulip|daisy|cornflower|lily_of|torchflower|rose|sunflower|lilac|peony|petals|wildflowers|eyeblossom|flowering|cherry_leaves|spore_blossom|pitcher|flower_pot|vase|chorus_flower|cactus_flower/],
  ["дерево деревянный бревно доска доски брус wood wooden timber lumber plank", /_(planks|log|wood|stem|hyphae)$|^stripped_|^bamboo_(block|planks|mosaic)|timber/],
  ["листва листья крона куст деревце кустик leaves foliage bush tree", /leaves$|bush$|azalea|sapling|bonsai/],
  ["гриб грибной mushroom fungus", /mushroom|fungus|nylium|wart|shroomlight/],
  ["земля почва грунт трава газон лужайка луг ground soil lawn earth dirt", /grass_block|dirt|podzol|mycelium|moss_block|mud$|farmland|rooted|clay$|short_grass|tall_grass|^savanna/],
  ["песок пустыня пляж берег beach desert sandy", /sand|cactus|dead_bush|terracotta$/],
  ["снег зима зимний лед холодный морозный winter frozen cold snowy icy", /snow|(^|_)ice$|ny_kamakura|ny_yukimi/],
  ["новогодний рождество рождественский праздник праздничный елка подарок newyear christmas xmas holiday festive party", /^ny_|^bulb_|snow|spruce_(leaves|sapling)|cake|candle$|red_wool$|gold_block/],
  ["хэллоуин хеллоуин тыква страшный жуткий ужас череп скелет halloween spooky scary skull horror creepy", /pumpkin|jack_o|cobweb|skull|_head$|soul_|sculk|wither|bone_block|nether_brick|crying_obsidian|spawner/],
  ["вода водный море океан морской подводный река пруд бассейн water sea ocean pool river pond underwater", /^water$|coral|kelp|seagrass|prismarine|sea_|sponge|lily_pad|conduit|_cauldron$|frogspawn|pool_painting|turtle_egg/],
  ["лава магма вулкан lava magma volcano", /lava|magma|basalt|obsidian$/],
  ["япония японский азия азиатский восточный самурай дзен japan japanese asian zen samurai", /^(wa|noren|scroll|torii|toro|shoji|tatami|tansu|futon|kotatsu|chabudai|byobu|onsen|andon|chochin|ny|ranma|chochin)_|^andon|^bonsai|cherry|bamboo/],
  ["чай кофе чашка кружка пить напиток tea coffee cup mug drink", /^cup$|^cup_(tea|wa_(tea|set|drip|siphon|mill|kettles))|chabudai_(tea|cups)|kotatsu_tea|vending|brewing_stand|shelf_cups/],
  ["торт пирог сладкое десерт сладости попкорн фрукты cake dessert sweet sweets fruit candy", /cake|popcorn|mikan|fruit|snacks|honey|kagami|melon$|berry/],
  ["музыка звук колонка пластинка проигрыватель пианино music sound speaker record song", /jukebox|note_block|speaker|turntable|record|bell$/],
  ["компьютер ноутбук комп монитор экран телевизор тв computer laptop pc monitor screen tv television", /^screen_(code|site|table)|projector|observer|command_block/, /^screen_/],
  ["кино кинотеатр фильм cinema movie film", /projector|camera|film|screen_(code|site)|cushion_cinema|popcorn|cloth_white/],
  ["мастерская инструмент инструменты верстак крафт ремесло работа workshop craft crafting tools work workbench", /crafting_table|smithing|fletching|cartography|loom|stonecutter|grindstone|anvil|toolbox|mine_(bench|tools)|easel|crafter$/],
  ["шахта шахтер руда пещера подземелье копать mine miner mining ore cave dungeon", /_ore$|^mine_|dripstone|deepslate|raw_|rail$|amethyst|glow_lichen|spawner|cobweb|tuff$/],
  ["поезд рельсы железная дорога вагонетка train railway minecart rails", /rail$|mine_tub/],
  ["драгоценность драгоценный сокровище богатый роскошный клад jewel treasure rich luxury gem", /^(gold|diamond|emerald|lapis|netherite|amethyst|raw_gold)_block$|gilded|gold|mine_tub_(gold|gems)|crate_gold/],
  ["механизм механизмы кнопка рычаг выключатель переключатель датчик провод электричество button switch lever mechanism sensor wire electricity", /_button$|lever|pressure_plate|redstone|repeater|comparator|observer|piston|sensor|tripwire|daylight|target$|plunger|wires/],
  ["взрыв взрывчатка динамит бомба взорвать explosive bomb dynamite explosion", /tnt|respawn_anchor|plunger|bomb_painting/],
  ["ад адский преисподняя незер hell", /nether|crimson|warped|soul_|blackstone|basalt|magma|glowstone|shroomlight/, /nether|crimson|warped/],
  ["мебель обстановка интерьер furniture interior", inTab("furniture"), /table|chair|cushion|stool|bench|tansu|shelf|futon|kotatsu|chabudai|sofa/],
  ["природа nature", inTab("nature")], ["редстоун электрика redstone", inTab("redstone")],
  ["декор украшение украшения уют уютный decor decoration cozy", /^potted_|candle$|lantern$|^cup|vase|bonsai|scroll|_painting$|banner|carpet$|^rug_|cushion|decorated_pot|item_frame|andon|chochin/],
  ["замок крепость средневековый башня castle fortress medieval tower", /stone_brick|cobblestone|deepslate_brick|iron_bars|_banner$|chain$|mossy|spruce_(planks|log)|polished_andesite/],
  ["современный модерн минимализм хайтек гладкий modern minimal minimalist sleek smooth", /_concrete$|smooth_quartz|quartz_block|smooth_stone|glass$|iron_(block|bars)|sea_lantern/],
  ["старый древний руины заброшенный замшелый мох old ancient ruins abandoned overgrown", /mossy|cracked|cobweb|vine|exposed_|weathered_|oxidized_|window_old|moss_/],
  ["кирпичи кирпичный кладка brick masonry", /bricks?(_|$)/],
  ["каменный камень скала rock stony", /stone|andesite|diorite|granite|deepslate|tuff|basalt/],
  ["металл металлический железный стальной metal metallic steel", /iron_|copper|netherite|chain$|anvil|cauldron$|gold_block/],
  ["голова маска head mask", /_head$|_skull$|carved_pumpkin|helmets/],
  ["вывеска табличка надпись указатель объявление sign board plate notice", /_sign$|scroll|screen_/],
  ["магия волшебный зачарование алтарь портал magic magical enchant altar portal wizard", /enchanting|end_portal_frame|nether_portal|beacon|conduit|amethyst|brewing|lodestone|respawn_anchor|end_rod|crying/],
  ["космос инопланетный звездный эндермен space alien galaxy star", /end_stone|purpur|chorus|sculk|obsidian|end_rod|bulb_star|warped/],
  ["животное питомец кот кошка собака пчела улей animal pet cat dog bee", /cat_banner|paw|egg$|beehive|bee_nest|scratcher|frogspawn|dried_ghast|hay_block/],
  ["обувь тапки сандалии зонт одежда shoes umbrella clothes sandals", /geta|umbrella|shoe_shelf|towels|onsen_shelf/],
  ["ваза горшок кувшин vase pot jar", /vase|pot$|^potted_|jars|decorated_pot|cauldron$/],
  ["веревка цепь трос паутина rope chain web string", /chain$|rope|cobweb|tripwire$|lead/],
  ["липкий прыгать батут слизь sticky bounce slime trampoline", /slime_block|honey_block|^bed_|sticky/]
].map(([words, test, first]) => [words.split(" "), test, first]);
// A colour is more than the names that say it.
const SHADES = [
  ["красный алый бордовый red scarlet crimson", /(^|_)red_|crimson_(planks|stem|hyphae|nylium)|^bricks$|^brick_|nether_brick|redstone_block|mangrove_planks|nether_wart_block|poppy|netherrack|^tnt$|kotatsu_wa_red/],
  ["оранжевый рыжий orange", /orange|acacia_planks|copper_block|cut_copper$|pumpkin|red_sandstone|honey|terracotta$|shroomlight|magma/],
  ["желтый золотой золотистый yellow golden gold", /yellow|gold|sandstone|^sand$|hay_block|bamboo_planks|glowstone|ochre|honeycomb|sponge|sunflower|dandelion|sulfur|end_stone/],
  ["зеленый салатовый изумрудный оливковый green lime emerald olive", /green|lime|emerald|moss_(block|carpet)|leaves$|prismarine|slime|oxidized|grass_block|melon$|verdant/],
  ["голубой бирюзовый мятный лазурный cyan aqua turquoise teal mint", /cyan|light_blue|teal|prismarine|diamond_block|warped_(planks|stem|hyphae)|oxidized|(^|_)ice$/],
  ["синий blue navy indigo", /(^|_)blue_|lapis|indigo|blue_ice|cornflower|soul_/],
  ["фиолетовый сиреневый лиловый пурпурный purple violet lilac magenta", /purple|magenta|amethyst|purpur|crying_obsidian|chorus|lilac|allium|plum|pearlescent/],
  ["розовый малиновый pink rose", /pink|cherry_(planks|leaves|log|sapling)|peony|magenta/],
  ["коричневый бурый шоколадный кофейный brown chocolate", /brown|dark_oak_planks|spruce_planks|mud_bricks|packed_mud|jungle_planks|soul_soil|podzol|ochre_/],
  ["белый светлый кремовый бежевый white light cream beige pale", /white|quartz|calcite|diorite|birch_planks|snow_block|bone_block|pale_oak_planks|iron_block|smooth_sandstone|cream|pearlescent/],
  ["серый gray grey silver", /gray|andesite|^stone|^smooth_stone|stone_brick|cobblestone|tuff|gravel|clay$|basalt/],
  ["черный темный мрачный black dark gloomy", /black|deepslate|dark_oak|obsidian|netherite|coal_block|dark_prismarine|basalt|nether_bricks$|sculk$/],
  ["разноцветный цветной радуга пестрый узор узорный colorful rainbow multicolor pattern", /glazed_terracotta|stained_glass$|_banner$|bulb_|_wool$|_mosaic/]
].map(([words, test]) => [words.split(" "), test]);
const PHRASES = [[/нов(ый|ого|ому|ым)\s+год(а|у|ом)?|new\s+year/g, "новогодний"], [/железн\S+\s+дорог\S*/g, "рельсы"], [/рабоч\S+\s+стол\S*/g, "верстак"], [/see\s+through/g, "transparent"], [/нижн\S+\s+мир\S*/g, "незер"]];
const EMPTY = new Set("для чтобы и в на с из под над за к от до по или а что чтото нибудь нечто какой какие какая какойнибудь мне мой нужен нужна нужно надо хочу найди найти дай покажи есть блок блоки блоков предмет предметы вещь вещи штука чем чего котором которое который можно было как the a an for to of in on with some something block blocks item items i want need show me find thing things that".split(" "));

let made = null;
/** Every word of the names with the blocks it is in, and what every everyday word means: made at the first search, and again
 *  when the names of the game itself have come. */
function index() {
  const mark = BLOCKS[0].words + BLOCKS.at(-1).words;
  if (made?.mark === mark) return made;
  const words = new Map(), meant = new Map();
  BLOCKS.forEach((block, i) => { for (const word of new Set(block.words.split(/[^\p{L}\d]+/u))) if (word) { if (!words.has(word)) words.set(word, { word, stem: stem(word), at: [] }); words.get(word).at.push(i); } });
  const learn = (list, points) => { for (const [keys, test, first] of list) { const at = BLOCKS.flatMap(({ name }, i) => (test.test(name) ? [[i, points + (first?.test(name) ? 4 : 0)]] : [])); for (const key of keys) { const word = plain(key), root = stem(word); if (!meant.has(root)) meant.set(root, { word, stem: root, at: new Map() }); for (const [i, own] of at) meant.get(root).at.set(i, Math.max(own, meant.get(root).at.get(i) ?? 0)); } } };
  learn(SHADES, 46); learn(MEANT, 84);
  made = { mark, words: [...words.values()], meant: [...meant.values()], length: BLOCKS.map((block) => Math.min(block.ru.split(" ").length, block.en.split(" ").length)) };
  return made;
}
/** The points of every block for one written word, and how sure that is. */
function weigh(word, cost) {
  const { words, meant } = index(), points = new Map(), root = stem(word);
  let best = 0, read = word;
  const add = (at, value) => { for (const [i, own] of at) { const all = (own ?? value) - cost; if (all > (points.get(i) ?? 0)) points.set(i, all); } best = Math.max(best, value - cost); };
  const flat = (list) => list.map((i) => [i]);
  for (const one of words) {
    const value = one.word === word ? 100 : one.stem === root && root.length > 2 ? 92 : one.word.startsWith(word) ? 86 - Math.min(10, one.word.length - word.length) : root.length > 2 && one.stem.startsWith(root) ? 72 : word.length > 2 && one.word.includes(word) ? 50 : 0;
    if (value) add(flat(one.at), value);
  }
  for (const one of meant) if (one.stem === root) add(one.at, 84); else if (word.length > 3 && one.word.startsWith(word)) add([...one.at].map(([i, own]) => [i, own - 24]), 60);
  if (best + cost < 60 && word.length > 3) { // a slip of the finger: the nearest words
    const most = word.length > 7 ? 2 : 1; let near = most + 1, found = [];
    for (const one of [...words, ...meant]) {
      if (one.word.length < 4) continue;
      const far = Math.min(slips(word, one.word, most), root.length > 3 && one.stem.length > 3 ? slips(root, one.stem, most) : 9, word.length > 4 && one.word.length > word.length ? slips(word, one.word.slice(0, word.length), 1) + 0.5 : 9);
      if (far < near) { near = far; found = [one]; } else if (far === near && far <= most) found.push(one);
    }
    if (found.length && near <= most) { for (const one of found) add(one.at instanceof Map ? [...one.at].map(([i, own]) => [i, own - 38 - near * 6]) : flat(one.at), 56 - near * 8); if (best + cost < 60) read = found[0].word; }
  }
  return { points, best, read };
}
const known = new Map(); // a word that was asked before, while one goes on typing
/** The best reading of a word: as it stands, in the other keyboard layout, or in the letters of the other language. */
function understand(raw) {
  const mark = index().mark; if (known.mark !== mark || known.size > 400) { known.clear(); known.mark = mark; }
  if (known.has(raw)) return known.get(raw);
  const own = letters(raw), ways = [[own, 0]];
  if (SAID[own]) ways.push([SAID[own], 1]);
  if (/[a-z]/.test(raw)) { ways.push([letters(plain(retype(raw, TO_RU))), 3]); for (const [c, j] of [["ц", "ж"], ["к", "й"]]) ways.push([letters(inRussian(raw, c, j)), 5]); }
  if (/[а-я]/.test(raw)) ways.push([letters(retype(raw, TO_EN)), 3], [[...raw].map((letter) => HEARD[letter] ?? letter).join("").replace(/ks/g, "x"), 6]);
  let answer = { points: new Map(), best: 0, read: own };
  if (own.length < 2 && raw === own) ways.length = 1; // one letter is the beginning of a word, not a riddle
  for (const [word, cost] of ways) if (word) { const one = weigh(word, cost); if (one.best > answer.best) answer = one; if (answer.best >= 86) break; }
  known.set(raw, answer);
  return answer;
}

/** The blocks for what somebody typed, the best first: { list, read }. `read` is how it was understood, when that is not as it
 *  was written. A word with a minus before it takes blocks away ("стекло -красный"). */
export function find(text) {
  let asked = plain(text).trim();
  for (const [phrase, word] of PHRASES) asked = asked.replace(phrase, word);
  const parts = asked.split(/\s+|(?<=\p{L})-(?=\p{L})/u).filter((part) => letters(part) || TO_RU.has(part)), out = parts.filter((part) => /^-./.test(part)).map((part) => part.slice(1)), all = parts.filter((part) => !/^-./.test(part)), full = all.filter((part) => !EMPTY.has(letters(part))), wanted = full.length ? full : all;
  if (!wanted.length && !out.length) return { list: BLOCKS, read: "" };
  const said = wanted.map((part) => understand(part)), heard = said.filter((one) => one.points.size), sum = new Map(), many = new Map();
  for (const one of heard) for (const [i, value] of one.points) { sum.set(i, (sum.get(i) ?? 0) + value); many.set(i, (many.get(i) ?? 0) + 1); }
  if (!wanted.length) BLOCKS.forEach((_, i) => { sum.set(i, 0); many.set(i, 0); });
  const most = Math.max(0, ...many.values()), { length } = index(); // all the words together, or as many as any block has
  const away = new Set(out.flatMap((part) => { const { points } = understand(part); return [...points].filter(([, value]) => value > 45).map(([i]) => i); }));
  const list = [...sum].filter(([i]) => many.get(i) === most && !away.has(i)).map(([i, value]) => [value - length[i] * 1.5, i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(([, i]) => BLOCKS[i]);
  const read = wanted.map((part, i) => (said[i].points.size ? said[i].read : letters(part))).join(" ");
  return { list, read: list.length && read !== wanted.map((part) => letters(part)).join(" ") ? read : "" };
}
