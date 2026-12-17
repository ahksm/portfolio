// What the visitor has done so far: statistics and advancements, kept in localStorage.
const KEY = "voxelProgress";

// frame: task | goal | challenge. x, y: place in the tree (columns, rows), parent: where its line comes from.
export const ADVANCEMENTS = [
  { id: "root", x: 0, y: 1.5, frame: "task", icon: "filled_map",
    title: { en: "Hello, World!", ru: "Привет, мир!" },
    text: { en: "Enter the world. It loaded, so production is fine", ru: "Войти в мир. Раз он загрузился, прод жив" } },

  { id: "vibecoder", parent: "root", x: 1, y: 0, frame: "challenge", icon: "nether_star",
    title: { en: "Vibecoder Ultra Pro Max", ru: "Вайбкодер Ультра Про Макс" },
    text: { en: "Enter a portfolio made of 10% code and 90% \"now make it prettier\"", ru: "Войти в портфолио, где 10 % кода и 90 % «сделай красивее»" } },
  { id: "lgtm", parent: "vibecoder", x: 2, y: 0, frame: "task", icon: "emerald",
    title: { en: "LGTM", ru: "LGTM" },
    text: { en: "Accept all changes without opening the diff", ru: "Принять все изменения, не открывая дифф" } },
  { id: "jumps", parent: "lgtm", x: 3, y: 0, frame: "goal", icon: "rabbit_foot",
    title: { en: "Load Testing", ru: "Нагрузочный тест" },
    text: { en: "Jump 50 times. The floor handled the traffic", ru: "Прыгнуть 50 раз. Пол выдержал нагрузку" } },
  { id: "void", parent: "jumps", x: 4, y: 0, frame: "task", icon: "elytra",
    title: { en: "NullPointerException", ru: "NullPointerException" },
    text: { en: "Fall into the void. Stack trace attached", ru: "Упасть в пустоту. Стектрейс прилагается" } },
  { id: "idle", parent: "void", x: 5, y: 0, frame: "task", icon: "cookie",
    title: { en: "Waiting for CI", ru: "Жду сборку" },
    text: { en: "Do nothing for a minute. It's not a break, it's the pipeline", ru: "Минуту ничего не делать. Это не перекур, это пайплайн" } },
  { id: "return", parent: "idle", x: 6, y: 0, frame: "goal", icon: "recovery_compass_00",
    title: { en: "Returning User", ru: "Вернувшийся юзер" },
    text: { en: "Come back on another day. Retention has doubled", ru: "Зайти в другой день. Удержание выросло вдвое" } },
  { id: "quit", parent: "return", x: 7, y: 0, frame: "task", icon: "barrier",
    title: { en: "How Do I Exit Vim?", ru: "Как выйти из Vim?" },
    text: { en: "Press Quit Game. Nothing happened, as expected", ru: "Нажать «Выйти из игры». Ничего не произошло, всё по плану" } },

  { id: "lantern", parent: "root", x: 1, y: 1, frame: "task", icon: "lantern",
    title: { en: "Read the Docs", ru: "Читайте документацию" },
    text: { en: "Open your first lantern. So somebody does read them", ru: "Открыть первый фонарь. Значит, её всё-таки читают" } },
  { id: "about", parent: "lantern", x: 2, y: 1, frame: "task", icon: "name_tag",
    title: { en: "git blame", ru: "git blame" },
    text: { en: "Read About Me and find out who wrote all this", ru: "Прочитать «Обо мне» и узнать, кто всё это написал" } },
  { id: "experience", parent: "about", x: 3, y: 1, frame: "task", icon: "experience_bottle",
    title: { en: "Legacy Code", ru: "Легаси" },
    text: { en: "Look through the work history. Refactoring not required", ru: "Изучить опыт работы. Рефакторинг не требуется" } },
  { id: "skills", parent: "experience", x: 4, y: 1, frame: "task", icon: "diamond_pickaxe",
    title: { en: "A Full Stack of 64", ru: "Фулл-стак, 64 штуки" },
    text: { en: "Look through the skills. They all fit in one slot", ru: "Посмотреть навыки. Все поместились в один слот" } },
  { id: "github", parent: "skills", x: 5, y: 1, frame: "task", icon: "command_block_minecart",
    title: { en: "git log --oneline", ru: "git log --oneline" },
    text: { en: "Read the commit history. Some messages aren't even \"fix\"", ru: "Почитать историю коммитов. Там не только «fix»" } },
  { id: "everything", parent: "github", x: 6, y: 1, frame: "challenge", icon: "knowledge_book",
    title: { en: "100% Coverage", ru: "Покрытие 100 %" },
    text: { en: "Read every section. All by hand, no mocks", ru: "Прочитать все разделы. Вручную и без моков" } },

  { id: "projects", parent: "lantern", x: 2, y: 2, frame: "task", icon: "item_frame",
    title: { en: "Works on My Machine", ru: "У меня работает" },
    text: { en: "Open the projects. They work on other machines too", ru: "Открыть проекты. На чужих машинах они тоже работают" } },
  { id: "allprojects", parent: "projects", x: 3, y: 2, frame: "goal", icon: "chest_minecart",
    title: { en: "Product Owner", ru: "Владелец продукта" },
    text: { en: "View every project without creating a single ticket", ru: "Посмотреть все проекты и не завести ни одной задачи" } },
  { id: "link", parent: "allprojects", x: 4, y: 2, frame: "task", icon: "ender_pearl",
    title: { en: "Deployed to Prod", ru: "Выкатили в прод" },
    text: { en: "Follow a link. It opened, so the deploy went well", ru: "Перейти по ссылке. Открылась, значит, деплой удался" } },
  { id: "contact", parent: "link", x: 5, y: 2, frame: "goal", icon: "writable_book",
    title: { en: "Pull Request", ru: "Пул-реквест" },
    text: { en: "Find the contacts. One message away from a merge", ru: "Найти контакты. До мержа осталось одно сообщение" } },
  { id: "resume", parent: "contact", x: 6, y: 2, frame: "goal", icon: "paper",
    title: { en: "Approved by HR", ru: "Одобрено HR" },
    text: { en: "Open the résumé. Nobody even had to ask for a PDF", ru: "Открыть резюме. И никому не пришлось просить PDF" } },

  { id: "night", parent: "root", x: 1, y: 3, frame: "task", icon: "clock_32",
    title: { en: "Dark Theme", ru: "Тёмная тема" },
    text: { en: "Switch on the night. Your eyes say thank you", ru: "Включить ночь. Глаза говорят спасибо" } },
  { id: "snow", parent: "night", x: 2, y: 3, frame: "task", icon: "snowball",
    title: { en: "Feature Flag: Winter", ru: "Фичефлаг «Зима»" },
    text: { en: "Switch the snow off in the middle of winter", ru: "Выключить снег посреди зимы" } },
  { id: "fancy", parent: "snow", x: 3, y: 3, frame: "task", icon: "blaze_powder",
    title: { en: "But Can It Run Crysis?", ru: "А «Крайзис» потянет?" },
    text: { en: "Set shaders to Fancy. The fans approve loudly", ru: "Поставить шейдеры «Детально». Кулеры громко одобряют" } },
  { id: "potato", parent: "fancy", x: 4, y: 3, frame: "task", icon: "baked_potato",
    title: { en: "Potato Mode", ru: "Режим картошки" },
    text: { en: "Set shaders to Fast. The frame rate says thank you", ru: "Поставить шейдеры «Быстро». FPS передаёт спасибо" } },
  { id: "language", parent: "potato", x: 5, y: 3, frame: "task", icon: "globe_banner_pattern",
    title: { en: "Lost in Translation", ru: "Трудности перевода" },
    text: { en: "Switch the language and look for untranslated strings", ru: "Сменить язык и поискать непереведённые строки" } },
  { id: "fly", parent: "language", x: 6, y: 3, frame: "goal", icon: "firework_rocket",
    title: { en: "Cloud Migration", ru: "Переезд в облако" },
    text: { en: "Take off. No surprise bill at the end of the month", ru: "Взлететь. И никакого счёта за облако в конце месяца" } }
];

const today = new Date().toLocaleDateString("sv"); // local YYYY-MM-DD

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; }
}

const saved = load();
export const progress = {
  advancements: saved.advancements ?? {}, // id -> date
  sections: saved.sections ?? [],
  projects: saved.projects ?? [],
  days: saved.days ?? [],
  presents: saved.presents ?? [], // numbers of the opened ones
  tutorialDone: saved.tutorialDone ?? false,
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
