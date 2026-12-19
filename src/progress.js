// What the visitor has done so far: statistics and advancements, kept in localStorage.
const KEY = "voxelProgress";

// frame: task | goal | challenge. x, y: place in the tree (columns, rows), parent: where its line comes from.
export const ADVANCEMENTS = [
  { id: "root", x: 0, y: 3.5, frame: "task", icon: "filled_map",
    title: { en: "Hi Everyone!", ru: "Всем привет!" },
    text: { en: "Step onto the island", ru: "Зайти на остров" } },

  { id: "vibecoder", parent: "root", x: 1, y: 0, frame: "challenge", icon: "nether_star",
    title: { en: "Vibecoder Ultra Pro Max", ru: "Вайбкодер Ультра Про Макс" },
    text: { en: "Enter a world that was vibecoded", ru: "Попасть в мир, который навайбкодили" } },
  { id: "lgtm", parent: "vibecoder", x: 2, y: 0, frame: "task", icon: "emerald",
    title: { en: "How Do I Move?", ru: "Как тут ходить?" },
    text: { en: "Figure out the controls", ru: "Разобраться с управлением" } },
  { id: "jumps", parent: "lgtm", x: 3, y: 0, frame: "goal", icon: "rabbit_foot",
    title: { en: "Bunny Hop", ru: "Распрыжка" },
    text: { en: "Jump 50 times", ru: "Прыгнуть 50 раз" } },
  { id: "void", parent: "jumps", x: 4, y: 0, frame: "task", icon: "phantom_membrane",
    title: { en: "That Was Lag!", ru: "Это лаги!" },
    text: { en: "Fall into the void", ru: "Упасть в пустоту" } },
  { id: "idle", parent: "void", x: 5, y: 0, frame: "task", icon: "cookie",
    title: { en: "BRB", ru: "Щас приду" },
    text: { en: "Do nothing for a minute", ru: "Минуту ничего не делать" } },
  { id: "return", parent: "idle", x: 6, y: 0, frame: "goal", icon: "recovery_compass_00",
    title: { en: "Long Time No See", ru: "Давно не виделись" },
    text: { en: "Come back another day", ru: "Зайти ещё раз в другой день" } },
  { id: "quit", parent: "return", x: 7, y: 0, frame: "task", icon: "barrier",
    title: { en: "Gotta Go, Mom's Calling", ru: "Всё, мама зовёт" },
    text: { en: "Press Quit Game", ru: "Нажать «Выйти из игры»" } },

  // The id is from the time of the lanterns; it stays because visitors have it saved.
  { id: "lantern", parent: "root", x: 1, y: 1, frame: "task", icon: "written_book",
    title: { en: "Who Even Reads This?", ru: "Кто это вообще читает?" },
    text: { en: "Read your first sign", ru: "Прочитать первую табличку" } },
  { id: "about", parent: "lantern", x: 2, y: 1, frame: "task", icon: "name_tag",
    title: { en: "Who's This Guy?", ru: "Ты кто такой?" },
    text: { en: "Read About Me", ru: "Прочитать «Обо мне»" } },
  { id: "experience", parent: "about", x: 3, y: 1, frame: "task", icon: "experience_bottle",
    title: { en: "What Level Are You?", ru: "Какой у тебя уровень?" },
    text: { en: "See where I've worked", ru: "Посмотреть, где я работал" } },
  { id: "skills", parent: "experience", x: 4, y: 1, frame: "task", icon: "diamond_pickaxe",
    title: { en: "A Full Stack", ru: "Полный стак" },
    text: { en: "Look through my skills", ru: "Посмотреть навыки" } },
  { id: "github", parent: "skills", x: 5, y: 1, frame: "task", icon: "command_block_minecart",
    title: { en: "One More Fix, Then Bed", ru: "Ещё один фикс, и спать" },
    text: { en: "Look through my commits", ru: "Посмотреть коммиты" } },
  { id: "everything", parent: "github", x: 6, y: 1, frame: "challenge", icon: "knowledge_book",
    title: { en: "I Have Read and Agree", ru: "Прочитал и согласен" },
    text: { en: "Read every section", ru: "Прочитать все разделы" } },

  { id: "projects", parent: "lantern", x: 2, y: 2, frame: "task", icon: "item_frame",
    title: { en: "Anybody Home?", ru: "Есть кто дома?" },
    text: { en: "Open the projects", ru: "Открыть проекты" } },
  { id: "allprojects", parent: "projects", x: 3, y: 2, frame: "goal", icon: "chest_minecart",
    title: { en: "Just Looking", ru: "Я просто посмотреть" },
    text: { en: "Look at every project", ru: "Посмотреть все проекты" } },
  { id: "link", parent: "allprojects", x: 4, y: 2, frame: "task", icon: "ender_pearl",
    title: { en: "This Isn't a Virus, Right?", ru: "Это точно не вирус?" },
    text: { en: "Follow a link", ru: "Перейти по ссылке" } },
  { id: "contact", parent: "link", x: 5, y: 2, frame: "goal", icon: "writable_book",
    title: { en: "Add Me on Skype", ru: "Добавь меня в скайпе" },
    text: { en: "Find the contacts", ru: "Найти контакты" } },
  { id: "resume", parent: "contact", x: 6, y: 2, frame: "goal", icon: "paper",
    title: { en: "We'll Call You Back", ru: "Мы вам перезвоним" },
    text: { en: "Open the résumé", ru: "Открыть резюме" } },

  { id: "ride", parent: "root", x: 1, y: 3, frame: "goal", icon: "minecart",
    title: { en: "Last Stop, Everybody Off", ru: "Конечная, выходим" },
    text: { en: "Ride the minecart past every job", ru: "Проехать в шахте мимо всех мест работы" } },
  { id: "mine", parent: "ride", x: 2, y: 3, frame: "task", icon: "iron_pickaxe",
    title: { en: "Maxed Out", ru: "Вкачал всё" },
    text: { en: "Mine all eight skills", ru: "Добыть все восемь навыков" } },
  { id: "hole", parent: "mine", x: 3, y: 3, frame: "task", icon: "iron_shovel",
    title: { en: "There Was a Sign", ru: "Табличка же висела" },
    text: { en: "Fall into the hole in the plaza", ru: "Провалиться в дыру на площади" } },
  { id: "tower", parent: "hole", x: 4, y: 3, frame: "task", icon: "spyglass",
    title: { en: "I Can See My House from Here", ru: "Отсюда мой дом видно" },
    text: { en: "Get to the top of the tower", ru: "Подняться на вершину башни" } },
  { id: "elytra", parent: "tower", x: 5, y: 3, frame: "goal", icon: "elytra",
    title: { en: "Look, No Hands!", ru: "Смотри, без рук!" },
    text: { en: "Fly with elytra", ru: "Полетать на элитрах" } },
  { id: "fireworks", parent: "elytra", x: 6, y: 3, frame: "task", icon: "firework_rocket",
    title: { en: "What Does This Button Do?", ru: "А что делает эта кнопка?" },
    text: { en: "Launch the fireworks", ru: "Запустить салют" } },

  { id: "pet", parent: "root", x: 1, y: 4, frame: "task", icon: "bone",
    title: { en: "Who's a Good Boy?", ru: "Кто тут хороший?" },
    text: { en: "Pet an animal", ru: "Погладить зверя" } },
  { id: "cats", parent: "pet", x: 2, y: 4, frame: "goal", icon: "cod",
    title: { en: "Can We Keep Him?", ru: "Можно мы его оставим?" },
    text: { en: "Pet five different cats", ru: "Погладить пять разных кошек" } },
  { id: "snowball", parent: "cats", x: 3, y: 4, frame: "task", icon: "snowball",
    title: { en: "Catch!", ru: "Лови!" },
    text: { en: "Throw a snowball", ru: "Бросить снежок" } },
  { id: "present", parent: "snowball", x: 4, y: 4, frame: "task", icon: "red_bundle",
    title: { en: "For Me?", ru: "Это мне?" },
    text: { en: "Open a present", ru: "Открыть подарок" } },
  { id: "presents", parent: "present", x: 5, y: 4, frame: "challenge", icon: "purple_bundle",
    title: { en: "I've Been Good All Year", ru: "Я хорошо себя вёл" },
    text: { en: "Open all twelve presents", ru: "Открыть все двенадцать подарков" } },
  { id: "bell", parent: "presents", x: 6, y: 4, frame: "task", icon: "bell",
    title: { en: "The Bell Doesn't Dismiss You", ru: "Звонок для учителя" },
    text: { en: "Ring the bell", ru: "Позвонить в колокол" } },
  { id: "noteblock", parent: "bell", x: 7, y: 4, frame: "task", icon: "music_disc_cat",
    title: { en: "Music School", ru: "Музыкальная школа" },
    text: { en: "Play a note block", ru: "Сыграть на нотном блоке" } },

  { id: "lucky", parent: "root", x: 1, y: 5, frame: "task", icon: "gold_nugget",
    title: { en: "Please Be Diamonds", ru: "Хоть бы алмазы" },
    text: { en: "Break a lucky block", ru: "Разбить лаки-блок" } },
  { id: "range", parent: "lucky", x: 2, y: 5, frame: "goal", icon: "bow",
    title: { en: "Trained in Counter-Strike", ru: "Натренировался в контре" },
    text: { en: "Hit some targets at the snowball range", ru: "Пострелять по мишеням в снежном тире" } },
  { id: "dropper", parent: "range", x: 3, y: 5, frame: "goal", icon: "water_bucket",
    title: { en: "Leap of Faith", ru: "Прыжок веры" },
    text: { en: "Land in the water at the bottom of the dropper", ru: "Приземлиться в воду в дроппере" } },
  { id: "tntrun", parent: "dropper", x: 4, y: 5, frame: "goal", icon: "tnt_minecart",
    title: { en: "Somebody Pushed Me!", ru: "Меня столкнули!" },
    text: { en: "Play TNT Run", ru: "Сыграть в TNT Run" } },
  { id: "parkour", parent: "tntrun", x: 5, y: 5, frame: "challenge", icon: "leather_boots",
    title: { en: "First Try", ru: "С первого раза" },
    text: { en: "Finish the parkour", ru: "Пройти паркур до конца" } },

  { id: "command", parent: "root", x: 1, y: 6, frame: "task", icon: "comparator",
    title: { en: "Can I Have OP?", ru: "Дайте админку" },
    text: { en: "Run a command in the chat", ru: "Выполнить команду в чате" } },
  { id: "nostalgia", parent: "command", x: 2, y: 6, frame: "goal", icon: "flint_and_steel",
    title: { en: "It Was Better Back Then", ru: "Раньше было лучше" },
    text: { en: "Enter the portal by the dirt hut", ru: "Войти в портал у домика из земли" } },
  { id: "herobrine", parent: "nostalgia", x: 3, y: 6, frame: "challenge", icon: "ender_eye",
    title: { en: "I Swear I Saw Herobrine", ru: "Честно, я видел Херобрина" },
    text: { en: "Light the old shrine", ru: "Зажечь старое святилище" } },
  { id: "memories", parent: "herobrine", x: 4, y: 6, frame: "challenge", icon: "clock_00",
    title: { en: "Been Playing Since Beta", ru: "Играю ещё с беты" },
    text: { en: "Find all the little scenes around the island", ru: "Найти все сценки на острове" } },

  { id: "night", parent: "root", x: 1, y: 7, frame: "task", icon: "clock_32",
    title: { en: "Dark Mode", ru: "Тёмная тема" },
    text: { en: "Switch to night", ru: "Включить ночь" } },
  { id: "snow", parent: "night", x: 2, y: 7, frame: "task", icon: "powder_snow_bucket",
    title: { en: "Winter in Tashkent", ru: "Ташкентская зима" },
    text: { en: "Turn off the snow", ru: "Выключить снег" } },
  { id: "fancy", parent: "snow", x: 3, y: 7, frame: "task", icon: "blaze_powder",
    title: { en: "But Can It Run Crysis?", ru: "А «Крайзис» потянет?" },
    text: { en: "Set the shaders to Fancy", ru: "Поставить шейдеры «Детально»" } },
  { id: "potato", parent: "fancy", x: 4, y: 7, frame: "task", icon: "baked_potato",
    title: { en: "Playing on a Potato", ru: "Играю на картошке" },
    text: { en: "Set the shaders to Fast", ru: "Поставить шейдеры «Быстро»" } },
  { id: "language", parent: "potato", x: 5, y: 7, frame: "task", icon: "globe_banner_pattern",
    title: { en: "Lost in Translation", ru: "Трудности перевода" },
    text: { en: "Switch the language", ru: "Сменить язык" } },
  { id: "fly", parent: "language", x: 6, y: 7, frame: "goal", icon: "feather",
    title: { en: "Admin, He's Flying!", ru: "Админ, он летает!" },
    text: { en: "Take off", ru: "Взлететь" } }
];

// How to get each one, written from what the code checks; shown under the meaning when one points at it.
// The secret ones (quit, herobrine, memories) only hint at where to look.
export const HINTS = {
  root: { en: "Comes by itself in your first minute here.", ru: "Придёт само в первую минуту на острове." },
  vibecoder: { en: "Comes by itself as soon as you enter the world.", ru: "Придёт само, как только вы войдёте в мир." },
  lgtm: { en: "On your first visit, look around and take a few steps.", ru: "В первый заход осмотритесь и пройдите пару шагов." },
  jumps: { en: "50 jumps over all your visits: Space, or the jump button on a phone.", ru: "50 прыжков за все заходы: пробел или кнопка прыжка на телефоне." },
  void: { en: "Fall off the edge of the island, past the rock.", ru: "Упадите с края острова вниз, мимо скалы." },
  idle: { en: "Stay in the world for a minute without pressing anything.", ru: "Побудьте в мире минуту, ничего не нажимая." },
  return: { en: "Come back on another day. The date counts, not the hours.", ru: "Зайдите ещё раз в другой день. Считается дата, а не часы." },
  quit: { en: "Try to leave, then change your mind.", ru: "Попробуйте уйти и передумайте." },
  lantern: { en: "Open any section: a hotbar slot or a board on the island.", ru: "Откройте любой раздел: слот хотбара или табличку на острове." },
  about: { en: "Hotbar slot 1, or talk to akasymov on the plaza.", ru: "Слот 1 хотбара или разговор с akasymov на площади." },
  experience: { en: "Hotbar slot 3, or the boards in the mine.", ru: "Слот 3 хотбара или таблички в шахте." },
  skills: { en: "Hotbar slot 4, or the hall of ores in the cave.", ru: "Слот 4 хотбара или зал руд в пещере." },
  github: { en: "The wall of ore in the mine. The compass takes you there.", ru: "Стена из руды в шахте, туда ведёт компас." },
  everything: { en: "Open all six: About Me, Projects, Experience, Skills, Contact and Commits.", ru: "Откройте все шесть: «Обо мне», «Проекты», «Опыт работы», «Навыки», «Контакты» и «Коммиты»." },
  projects: { en: "Hotbar slot 2, or the sign of any house on the plaza.", ru: "Слот 2 хотбара или табличка любого дома на площади." },
  allprojects: { en: "Turn through every page of Projects.", ru: "Пролистайте все страницы «Проектов»." },
  link: { en: "Open any link: a project's site, GitHub or Telegram.", ru: "Откройте любую ссылку: сайт проекта, GitHub или Telegram." },
  contact: { en: "Hotbar slot 5, or the room at the top of the tower.", ru: "Слот 5 хотбара или комната на вершине башни." },
  resume: { en: "The Résumé button in the menu, or its board in the tower room.", ru: "Кнопка «Резюме» в меню или доска в комнате на башне." },
  ride: { en: "Ride the minecart in the mine all the way to the last stop.", ru: "Проедьте на вагонетке в шахте до конечной." },
  mine: { en: "Mine all eight ores in the hall of skills, hotbar slot 4.", ru: "Добудьте все восемь руд в зале навыков, слот 4 хотбара." },
  hole: { en: "Step into the hole in the plaza.", ru: "Шагните в дыру на площади." },
  tower: { en: "Climb the tower, or teleport with hotbar slot 5.", ru: "Поднимитесь на башню или телепортируйтесь слотом 5." },
  elytra: { en: "Take the elytra from the stand on the tower, jump off and fly 60 blocks.", ru: "Возьмите элитры со стойки на башне, прыгните и пролетите 60 блоков." },
  fireworks: { en: "Press the button on the table on the tower, or use the rocket from the hotbar.", ru: "Нажмите кнопку на столе на башне или используйте фейерверк из хотбара." },
  pet: { en: "Click or tap a cat or any other animal.", ru: "Нажмите на кошку или любое другое животное." },
  cats: { en: "Pet five different cats in one visit. They live in the Cat Café.", ru: "За один заход погладьте пять разных кошек. Они живут в котокафе." },
  snowball: { en: "Take the snowball from the hotbar and throw it.", ru: "Возьмите снежок в хотбаре и бросьте." },
  present: { en: "Open one of the twelve presents hidden around the island; out of season they are chests.", ru: "Откройте один из двенадцати подарков на острове; не в праздники это сундуки." },
  presents: { en: "Open all twelve. Statistics shows how many are left.", ru: "Откройте все двенадцать. Сколько осталось, видно в статистике." },
  bell: { en: "Find the bell and click it.", ru: "Найдите колокол и нажмите на него." },
  noteblock: { en: "Click any note block.", ru: "Нажмите на любой нотный блок." },
  lucky: { en: "Break any of the ten lucky blocks around the island.", ru: "Разбейте любой из десяти лаки-блоков на острове." },
  range: { en: "Hit at least one target at the Snowball Range. It is in the compass.", ru: "Попадите хотя бы в одну мишень в снежном тире. Он есть в компасе." },
  dropper: { en: "Get through all three levels of the Dropper.", ru: "Пройдите все три уровня дроппера." },
  tntrun: { en: "Play TNT Run to the end without leaving.", ru: "Сыграйте в TNT Run до конца, не выходя." },
  parkour: { en: "Reach the finish of the parkour. The start is in the compass.", ru: "Дойдите до финиша паркура. Старт есть в компасе." },
  command: { en: "Type any command in the chat, /help for one.", ru: "Введите в чате любую команду, например /help." },
  nostalgia: { en: "Walk through the portal by the dirt hut. It is in the compass.", ru: "Пройдите через портал у домика из земли. Он есть в компасе." },
  herobrine: { en: "Deep under the island there is a place where a fire once burned.", ru: "Глубоко под островом есть место, где когда-то горел огонь." },
  memories: { en: "Small scenes from the game's past hide in corners of the island.", ru: "По закоулкам острова спрятаны сценки из прошлого игры." },
  night: { en: "Options, then Time: Night.", ru: "Настройки, затем «Время: Ночь»." },
  snow: { en: "Turn the snow off in the pause menu.", ru: "Выключите снег в меню паузы." },
  fancy: { en: "Options, then Shaders: Fancy.", ru: "Настройки, затем «Шейдеры: Детально»." },
  potato: { en: "Options, then Shaders: Fast.", ru: "Настройки, затем «Шейдеры: Быстро»." },
  language: { en: "Switch the language in Options or on the title screen.", ru: "Смените язык в настройках или на титульном экране." },
  fly: { en: "Press Space twice quickly; on a phone, the jump button twice.", ru: "Дважды быстро нажмите пробел, на телефоне — кнопку прыжка." }
};

const today = new Date().toLocaleDateString("sv"); // local YYYY-MM-DD

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; }
}

const saved = load();
export const progress = {
  advancements: saved.advancements ?? {}, // id -> date
  sections: saved.sections ?? [],
  shown: saved.shown ?? [], // sections the allay has led to, read or not
  projects: saved.projects ?? [],
  days: saved.days ?? [],
  presents: saved.presents ?? [], // numbers of the opened ones
  memories: saved.memories ?? [], // keys of places.MEMORIES
  lucky: saved.lucky ?? [], // what has come out of the lucky blocks so far
  tutorialDone: saved.tutorialDone ?? false,
  asked: saved.asked ?? false, // has been told that the villagers can be written to
  best: saved.best ?? {}, // mini-game -> the best result (src/games.js)
  splits: saved.splits ?? {}, // mini-game -> the clock at each checkpoint in the run of the best result
  stats: { time: 0, distance: 0, jumps: 0, falls: 0, links: 0, ...saved.stats }
};

export function saveProgress() {
  try { localStorage.setItem(KEY, JSON.stringify(progress)); } catch { /* private mode */ }
}
window.addEventListener("pagehide", saveProgress);

// Adds a value to one of the lists; true if it was not there yet.
export function mark(list, value) {
  if (progress[list].includes(value)) return false;
  progress[list].push(value);
  saveProgress();
  return true;
}

// Gives an advancement; returns it the first time, undefined afterwards.
export function earn(id) {
  const advancement = ADVANCEMENTS.find((a) => a.id === id);
  if (!advancement || progress.advancements[id]) return undefined;
  progress.advancements[id] = today;
  saveProgress();
  return advancement;
}

// Counts today as a visit; true if there was one on an earlier day.
export function visitToday() {
  mark("days", today);
  return progress.days.length > 1;
}
