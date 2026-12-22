// The simple mode: the portfolio as one page in Russian (/simple/) and in English (/en/simple/), for people who came for
// the facts and for search engines and AI assistants, which do not play. Also /llms.txt, /llms-full.txt and /sitemap.xml.
// The page is set like a feature in a magazine: paper and ink, one accent (the vermilion of the pagoda's roof), a condensed
// display serif for names and titles, a grotesk for reading, a mono for labels. Whatever leads into the game is set in the
// game's own pixel font with a block of snowy grass, and nothing else is: pixel means a door.
// Everything comes from src/portfolio.js, the one-line ABOUT of every project in src/features/signs.js, the places of
// src/places.js, data/watchlist.json and assets/playlist.json; the pictures of the island are renders of the game in
// work/simple-pictures/, the fonts are in assets/fonts/ (OFL, see credits.html). work/build-site.mjs writes these files
// into dist/; server.js makes them on every request while one works on them.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { portfolio } from "../src/portfolio.js";
import { HOUSES, WARPS } from "../src/places.js";

export const SITE = "https://akasymov.com";
const PAGE = { ru: "/simple/", en: "/en/simple/" };
const LANGS = ["ru", "en"];
const here = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));

// signs.js needs a browser and cannot be imported in Node, so its plain objects are read from the text.
const literal = (file, name) => {
  const text = readFileSync(here(file), "utf8");
  const found = new RegExp(`^(?:export )?const ${name} = ([[{][\\s\\S]*?^[\\]}]);`, "m").exec(text)?.[1];
  if (!found) throw new Error(`simple-site: ${name} not found in ${file}`);
  return Function(`"use strict"; return (${found});`)();
};
const ABOUT = literal("src/features/signs.js", "ABOUT");
const SIGNS = literal("src/features/signs.js", "TEXT"); // "Your project" on the free house

// What search engines and link previews read; the same as before the page was redrawn.
const TEXT = {
  title: { en: "Abdurakhman Kasymov — Full-Stack Engineer", ru: "Абдурахман Касымов — Full-Stack инженер" },
  description: {
    en: "Full-stack engineer from Tashkent. I build ERP systems, SaaS, mobile apps and AI assistants. Projects, experience, stack and contacts.",
    ru: "Full-stack инженер из Ташкента. Делаю ERP, SaaS, мобильные приложения и ИИ-ассистентов. Проекты, опыт, стек и контакты."
  },
  islandAlt: { en: "A floating island of blocks with a tower, cherry trees and a glass dome", ru: "Летающий остров из блоков: башня, сакуры и стеклянный купол" }
};

// The words of the page that are not in src/portfolio.js.
const WORDS = {
  toStage: { en: "3D stage", ru: "3D-сцена" },
  stageLabel: { en: "Portfolio, 3D stage", ru: "Портфолио, 3D-сцена" },
  toStageLong: { en: "Show the portfolio as a 3D stage", ru: "Показать портфолио 3D-сценой" },
  skip: { en: "Skip to content", ru: "Перейти к содержанию" },
  sections: { en: "Sections", ru: "Разделы" },
  language: { en: "Language", ru: "Язык" },
  work: { en: "Work", ru: "Работы" },
  island: { en: "Island", ru: "Остров" },
  experience: { en: "Experience", ru: "Опыт" },
  about: { en: "About", ru: "О себе" },
  contact: { en: "Contact", ru: "Контакты" },
  game: { en: "Open the game", ru: "Открыть игру" },
  doorLabel: { en: "Open the game: this site is also an island", ru: "Открыть игру: этот сайт — ещё и остров" },
  doorAlt: { en: "The island of the game: a red pagoda, cherry trees and a glass dome", ru: "Остров из игры: красная пагода, сакуры и стеклянный купол" },
  open: { en: "Open to offers", ru: "Открыт к предложениям" }, // his own words in portfolio.about
  where: { en: "Tashkent", ru: "Ташкент" },
  now: { en: "Now: %s", ru: "Сейчас: %s" },
  write: { en: "Message on Telegram", ru: "Написать в Telegram" },
  resume: { en: "Résumé, PDF", ru: "Резюме, PDF" },
  email: { en: "Email", ru: "Почта" },
  projects: { en: { one: "%s project", other: "%s projects" }, ru: { one: "%s проект", few: "%s проекта", many: "%s проектов", other: "%s проекта" } },
  stack: { en: "Stack", ru: "Стек" },
  covers: { en: "What it covers", ru: "Что внутри" }, // for tags that are parts of the business, not technologies
  was: { en: "formerly %s", ru: "раньше %s" },
  paused: { en: "On hold", ru: "На паузе" },
  house: { en: "Its house in the game", ru: "Дом в игре" },
  houseTo: { en: "Walk the island to the house of %s", ru: "Пройтись по острову к дому %s" },
  repo: { en: "Repository", ru: "Репозиторий" },
  inRussian: { en: "Screenshot in Russian", ru: "Скриншот на русском" }, // shown on the English page only
  yoursAlt: { en: "The free house on the plaza of the island, with its sign", ru: "Свободный дом на площади острова с вывеской «Ваш проект»" },
  // The free house in the game: a tea room inside (REGIONS "yours" in src/places.js).
  yoursText: { en: "Inside it is a tea room, kept for somebody's next project. Tell me about yours.", ru: "Внутри — чайная комната, оставленная для чьего-то следующего проекта. Расскажите о своём." },
  discuss: { en: "Talk about a project", ru: "Обсудить проект" },
  islandTitle: { en: "This site is also an island", ru: "Этот сайт — ещё и остров" },
  // The facts are those of the README and of src/features/tour.js.
  islandText: {
    en: "The same portfolio as a small snowy island in the browser, in the style of Minecraft. Every part of the résumé is a place: a house for each project, a minecart that rides past every job, a hall of ores for the skills, a tower with the contacts. The villagers and the guide answer questions in the chat: an AI plays them. It works on a phone too.",
    ru: "То же портфолио, только в виде маленького заснеженного острова в браузере, в стиле Minecraft. Каждая часть резюме — место: у каждого проекта свой дом, вагонетка едет мимо всех мест работы, навыки — руды в пещере, контакты — на вершине башни. Жители и проводник отвечают на вопросы в чате: их играет ИИ. С телефона тоже можно."
  },
  places: { en: "Straight to a place", ru: "Сразу к месту" },
  pins: { en: "Places on the picture", ru: "Места на картинке" },
  years: { en: "Over four years as a developer.", ru: "Больше четырёх лет в разработке." }, // portfolio.about
  services: { en: "What I can help with", ru: "Чем могу помочь" },
  skills: { en: "Skills", ru: "Навыки" },
  after: { en: "After work", ru: "После работы" },
  watching: { en: "Watching now", ru: "Смотрю сейчас" },
  season: { en: "season %s", ru: "%s сезон" }, episode: { en: "ep. %s", ru: "%s серия" },
  wholeList: { en: { one: "The whole watchlist: %s title", other: "The whole watchlist: %s titles" }, ru: { one: "Весь вотчлист: %s тайтл", few: "Весь вотчлист: %s тайтла", many: "Весь вотчлист: %s тайтлов", other: "Весь вотчлист: %s тайтла" } },
  cinema: { en: "The cinema", ru: "Кинозал" },
  music: { en: "Playlist", ru: "Плейлист" },
  tracks: { en: { one: "%s track", other: "%s tracks" }, ru: { one: "%s трек", few: "%s трека", many: "%s треков", other: "%s трека" } },
  hours: { en: "%h h %m min", ru: "%h ч %m мин" },
  recent: { en: "Recently added", ru: "Недавно добавил" },
  cover: { en: "Cover of %s", ru: "Обложка: %s" },
  musicRoom: { en: "The music room", ru: "Музыкальная комната" },
  yandex: { en: "Yandex Music", ru: "Яндекс Музыка" },
  contactText: { en: "For work or just to say hi, message me wherever you like.", ru: "Пишите по работе или просто так, где вам удобнее." }, // as in the game's menu
  resumeShort: { en: "Résumé", ru: "Резюме" },
  copy: { en: "Copy", ru: "Скопировать" }, copied: { en: "Copied", ru: "Скопировано" },
  local: { en: "In Tashkent it is %s now", ru: "В Ташкенте сейчас %s" },
  more: { en: "Read on", ru: "Читать дальше" },
  moreLines: { en: "%s more", ru: "Ещё %s" },
  allSkills: { en: "All skills", ru: "Все навыки" },
  other: { en: "In Russian", ru: "In English" }, // the English page shows no Cyrillic
  credits: { en: "Credits", ru: "Авторы и лицензии" },
  // The clock of the island, in the words of src/features/signs.js and src/panels.js.
  newYear: { en: "New Year %s in", ru: "До Нового %s года" },
  happy: { en: "Happy New Year", ru: "С Новым годом" },
  turning: { en: "Turning %s in", ru: "До %s-летия" },
  birthday: { en: "It's my birthday today!", ru: "Сегодня у меня день рождения!" },
  days: { en: "d", ru: "дн." }
};

// What he can be hired for. Not in src/portfolio.js: read off his stack and projects, so the owner checks these lines.
export const SERVICES = {
  en: [
    "A whole web application: the backend in NestJS, Go or Laravel with PostgreSQL, the interface in Next.js, React or Vue.",
    "Internal systems for a company: ERP, CRM, warehouse, routes, client bookings, payments, built around how the team works now.",
    "Telegram bots and Mini Apps that run on the same API as the website and the app.",
    "Mobile apps for iOS and Android with React Native and Expo.",
    "AI inside a product: voice messages to text, replies to clients, an assistant in the app, image and video generation.",
    "Real-time features: chat over WebSockets, voice rooms."
  ],
  ru: [
    "Веб-приложение целиком: бэкенд на NestJS, Go или Laravel с PostgreSQL, интерфейс на Next.js, React или Vue.",
    "Внутренние системы компании: ERP, CRM, склад, маршруты, запись клиентов, оплата — под то, как команда работает сейчас.",
    "Telegram-боты и Mini Apps на одном API с сайтом и приложением.",
    "Мобильные приложения для iOS и Android на React Native и Expo.",
    "ИИ внутри продукта: расшифровка голосовых, ответы клиентам, ассистент в приложении, генерация картинок и видео.",
    "Реалтайм: чаты на WebSocket, голосовые комнаты."
  ]
};

// What each picture of a project shows, for those who cannot see it.
const ALTS = {
  sorevis: { en: "Sorevis in the game's icons: a bucket, a book, a bell, a clock, a notebook and a cake for the kinds of services, and its dashboard, Telegram bot, Mini App and apps for iOS and Android", ru: "Sorevis в иконках игры: ведро, книга, колокол, часы, блокнот и торт — виды услуг; под ними веб-кабинет, Telegram-бот, Mini App и приложения для iOS и Android" },
  ayalito: { en: "Ayalito ERP in the game's icons: the refill loop from the machine to the route, the warehouse, the label, the cartridge and the books", ru: "Ayalito ERP в иконках игры: круг пополнения от автомата к маршруту, складу, метке, картриджу и учёту" },
  invitebloom: { en: "InviteBloom: its home page with a wedding invitation headline, and a row of invitation templates for a wedding, an anniversary, a kids' party, an iftar, a graduation and a housewarming", ru: "InviteBloom: главная страница с заголовком про приглашение и ряд шаблонов приглашений на свадьбу, годовщину, детский праздник, ифтар, выпускной и новоселье" },
  genesis: { en: "Genesis from above: its people by a river among the trees", ru: "Genesis сверху: люди у реки среди деревьев" },
  anilay: { en: "Anilay on a laptop and a tablet: the home page, the player and the catalogue, with its mascot", ru: "Anilay на ноутбуке и планшете: главная, плеер и каталог, рядом талисман" },
  montix: { en: "Montix.ai: the page of AI templates and the dashboard of the platform", ru: "Montix.ai: страница ИИ-шаблонов и панель управления" },
  ironlab: { en: "IronLab: the website and the client's account with projects and invoices", ru: "IronLab: сайт и кабинет клиента с проектами и счетами" },
  smari: { en: "smari in the game's icons: a link sent to the bot comes back as a video, as audio or as a clip", ru: "smari в иконках игры: ссылка боту возвращается видео, звуком или отрезком" },
  kartext: { en: "Kartext: the landing page and the app that makes an Uzum product card from one photo", ru: "Kartext: лендинг и приложение, которое делает карточку Uzum из одного фото" }
};
// Projects whose tags name parts of the business rather than technologies.
const COVERS = ["ayalito"];

// The picture of a project in assets/portfolio/, whatever its format; null if there is none.
export const pictureSource = (slug) => ["png", "jpg", "jpeg", "webp"].map((type) => `assets/portfolio/${slug}.${type}`)
  .find((file) => existsSync(here(file))) ?? null;
// The page's own picture of a project that has no screen to show: a card of what it does, in a strong colour of its own
// (work/build-cards.mjs). The landing of Sorevis is only a headline and still wears the old name, the ERP is internal, and
// the bot is a chat.
const PICTURES = { sorevis: "sorevis-card", ayalito: "ayalito-card", smari: "smari-card" };
const fileOf = (slug) => PICTURES[slug] ?? slug;
// The English page takes <file>-en where there is one (the cards). The real screenshots of these projects have Russian
// writing big enough to read and no English version, so it says so on them.
const RUSSIAN_PICTURES = ["kartext", "ironlab"];
const shotOf = (slug, lang) => (lang === "en" && pictureSource(`${fileOf(slug)}-en`) ? `${fileOf(slug)}-en` : fileOf(slug));

// A value of portfolio.js in one language: { en, ru } or the same for both.
const of = (value, lang) => (value && typeof value === "object" && !Array.isArray(value) && lang in value ? value[lang] : value);
const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const host = (url) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
const links = (live) => [live].flat().filter(Boolean);
const paragraphs = (lines) => lines.filter((line) => line.trim());
const telegram = portfolio.links.telegram, email = portfolio.links.email.replace("mailto:", ""), github = portfolio.links.github;
const handle = (url) => url.split("/").at(-1);
const jobs = portfolio.experience.filter((job) => job.dates);
const study = portfolio.experience.filter((job) => !job.dates);
const isNow = (job) => /present/i.test(job.dates.en);
const skills = (lang) => portfolio.skills[lang].map((line) => line.split(" — "));
const two = (n) => String(n).padStart(2, "0");
const cyrillic = /[\u0400-\u04ff]/;
// For schema.org: every skill named once, in English.
const knowsAbout = [...new Set(skills("en").flatMap(([, list]) => list.split(", ")))];

// ---- schema.org ----
const person = (lang) => ({
  "@type": "Person",
  "@id": `${SITE}/#person`,
  name: portfolio.owner.en,
  alternateName: lang === "ru" ? [portfolio.owner.ru, "akasymov"] : ["akasymov"],
  jobTitle: of(portfolio.role, lang),
  description: of(portfolio.tagline, lang),
  url: `${SITE}/`,
  email: portfolio.links.email,
  sameAs: [github, telegram],
  address: { "@type": "PostalAddress", addressLocality: lang === "ru" ? "Ташкент" : "Tashkent", addressCountry: "UZ" },
  knowsLanguage: ["uz", "ru", "en"],
  knowsAbout,
  // The jobs that say "Present".
  worksFor: jobs.filter(isNow).map((job) => ({ "@type": "Organization", name: of(job.company, "en"), url: links(job.live)[0] }))
});
const website = { "@type": "WebSite", "@id": `${SITE}/#website`, url: `${SITE}/`, name: "akasymov.com", inLanguage: ["en", "ru"], author: { "@id": `${SITE}/#person` } };
// One's own projects are created by him, the others he worked on.
const project = (item, lang, picture) => {
  const repository = item.slug === "genesis";
  return {
    "@type": repository ? "SoftwareSourceCode" : "CreativeWork",
    "@id": `${SITE}/#project-${item.slug}`,
    name: item.title,
    ...(item.was ? { alternateName: item.was } : {}),
    description: of(item.blurb, lang),
    ...(item.live && !item.paused ? { url: item.live } : {}),
    ...(repository ? { codeRepository: item.live } : {}),
    ...(picture ? { image: picture } : {}),
    keywords: of(item.tags, lang).join(", "),
    [/own|solo/i.test(item.role.en) ? "creator" : "contributor"]: { "@id": `${SITE}/#person` }
  };
};
const jsonLd = (graph) => `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c")}</script>`;

// For the game's page, which is the same for both languages: who he is and the site.
export const rootJsonLd = () => jsonLd([person("en"), website]);

// ---- What the page shows of the game ----
// The mark of every door into the game: a block of snowy grass (assets/minecraft/textures).
const GROUND = "block/grass_block_snow";
// Every texture the page asks for; work/build-site.mjs ships them with the game's own.
export const TEXTURES = [GROUND, "block/snow"];

// Places to go to at once, each with a picture taken there in the game (work/simple-pictures/place-<id>-<lang>.webp, or
// place-<id>.webp where no writing can be read) and a link that opens the game there (/#tp=<id>, src/features/travel.js).
// Name and text are those of WARPS in src/places.js; Genesis is a house, not a place of /tp. The first five have a pin on
// the big picture (PINS), so the numbers there and in the list are the same; the plaza is hidden behind the trees.
const PLACES = [
  { id: "projects", alt: { en: "The Sorevis house with its sign, a villager and a glass case", ru: "Дом Sorevis с вывеской, житель и стеклянная витрина" } },
  { id: "mine", alt: { en: "A station of the mine: the Ayalito sign over a small office", ru: "Станция шахты: вывеска Ayalito над маленьким офисом" } },
  { id: "forge", alt: { en: "A hall of ores with copper lamps and boards with the skills", ru: "Зал с рудами, медными лампами и досками с навыками" } },
  { id: "tower", alt: { en: "The contact room at the top of the tower: boards for Telegram, email, GitHub and the résumé", ru: "Комната контактов на вершине башни: доски Telegram, почты, GitHub и резюме" } },
  { id: "genesis", one: true, name: "Genesis",
    text: { en: "Its small world under the glass dome: a savanna with a river and a gallery to watch it from.", ru: "Её маленький мир под стеклянным куполом: саванна с рекой и галерея, откуда смотреть." },
    alt: { en: "A savanna with a river under a glass dome, seen from the gallery", ru: "Саванна с рекой под стеклянным куполом, вид с галереи" } },
  { id: "owner", alt: { en: "akasymov in a Santa hat on the snowy plaza by the New Year tree", ru: "akasymov в новогодней шапке на заснеженной площади у ёлки" } },
  { id: "montix", one: true, alt: { en: "Inside the Montix house: pictures in frames on the walls and the lectern where one asks for a new one", ru: "В доме Montix: картины в рамах на стенах и кафедра, где просят новую" } },
  { id: "parkour", alt: { en: "The start of the parkour with its board of the best times", ru: "Старт паркура и доска лучших результатов" } }
];
const placePicture = (place, lang) => (place.one ? `place-${place.id}` : `place-${place.id}-${lang}`);
// The free house on the plaza (HOUSES "yours"), the last spread of the work. Its sign is in Russian on the picture.
const YOURS = "place-yours";
// Where /#tp=<id> may lead: the places of /tp that are no secret, and the doors of the projects' houses.
export const DEEP_LINKS = [...WARPS.filter((warp) => !warp.secret).map(({ id }) => id), ...HOUSES.map(({ project }) => project).filter((id) => id !== "yours")];

// Where places of the island are on the big picture (hero-*-wide, 2400x1000, the same camera by day and by night), with
// the number of each in the list of places under it. The mine and the hall of ores are inside the rock.
const PINS = [
  { id: "projects", x: 1080, y: 572, side: "left" },
  { id: "mine", x: 1132, y: 752, side: "left", apart: -34 }, // apart: pushed sideways on a phone, where the two would touch
  { id: "forge", x: 1222, y: 742, side: "right", apart: 34 },
  { id: "tower", x: 998, y: 318, side: "right" },
  { id: "genesis", x: 1560, y: 452, side: "right" }
];
// The part of the wide picture a phone gets (4:3, the island in the middle); the pins move with it.
const CROP = { left: 533, top: 0, width: 1334, height: 1000 };

// Every render of work/simple-pictures/ and the widths the build makes of it, and the pictures cut out of them.
// hero-*-wide: the island with the sky around it; hero-*-close: the island near, from which the door in the name is cut.
export const RENDERS = [...["day", "night"].flatMap((time) => [`hero-${time}-wide`, `hero-${time}-close`]),
  ...PLACES.flatMap((place) => (place.one ? [placePicture(place)] : LANGS.map((lang) => placePicture(place, lang)))), YOURS];
export const CUTS = Object.fromEntries(["day", "night"].flatMap((time) => [
  [`door-${time}`, { from: `hero-${time}-close`, extract: { left: 240, top: 230, width: 1380, height: 600 }, widths: [640, 960] }],
  [`isle-${time}`, { from: `hero-${time}-wide`, extract: CROP, widths: [600, 900, 1200] }]
]));
export const widthsOf = (name) => CUTS[name]?.widths ?? (name.endsWith("-wide") ? [1280, 1920, 2400] : name.endsWith("-close") ? [600, 900, 1200, 1800] : [480, 720, 960]);
const PROJECT_WIDTHS = [720, 1080, 1536]; // the pictures of the projects, 3:2
const CARD_WIDTH = 480; // the same on the cards of the stage, on a phone

// The fonts of assets/fonts/: Noto Serif Display (condensed), Geist, Geist Mono, each cut into Latin and Cyrillic, so that
// the English page never asks for the Cyrillic files.
const LATIN = "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD";
const CYRILLIC = "U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116";
const FACES = [
  ["Display", "normal", "400", "display"], ["Display", "italic", "400", "display-italic"],
  ["Text", "normal", "400 600", "geist"], ["Mono", "normal", "400", "geist-mono"]
];
export const FONTS = FACES.flatMap(([, , , file]) => [`${file}-latin`, `${file}-cyr`]);

// Small pictures, drawn in the colour of the text.
const ARROW = '<svg class="arr" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3 8h9.5M8.5 3.5 13 8l-4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
const OUTWARD = '<svg class="arr" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M4.5 11.5 11.5 4.5M5.5 4.5h6v6" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';

// ---- The page ----
const CSS = ({ font, face, tex, crack }) => `
${FACES.flatMap(([family, style, weight, file]) => [[LATIN, `${file}-latin`], [CYRILLIC, `${file}-cyr`]].map(([range, name]) =>
  `@font-face { font-family: "${family}"; font-style: ${style}; font-weight: ${weight}; font-display: swap; src: url(${face(name)}) format("woff2"); unicode-range: ${range}; }`)).join("\n")}
@font-face { font-family: "Pixel"; src: url(${font}) format("woff2"); font-display: swap; }

:root {
  color-scheme: light dark;
  --paper: #f1ede4; --paper-2: #e7e1d5; --ink: #141311; --ink-2: #5a554c; --rule: #d3ccbf; --accent: #b8301a; --on-accent: #fff;
  --game: #3f6f22; --on-game: #fff; --sky: #b9cfe6;
  --f-display: "Display", "Iowan Old Style", "Palatino Linotype", Georgia, serif;
  --f-text: "Text", system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  --f-mono: "Mono", ui-monospace, "SF Mono", Menlo, Consolas, monospace;
  --f-pixel: "Pixel", var(--f-mono);
  --grass: url(${tex(GROUND)});
  --pad: clamp(18px, 4vw, 72px); --gap: clamp(16px, 2vw, 36px); --mast: 77px;
  --ease: cubic-bezier(.2, .7, .1, 1);
}
@media (prefers-color-scheme: dark) {
  :root { --paper: #121110; --paper-2: #1d1b18; --ink: #ece7dc; --ink-2: #a39d92; --rule: #302c27; --accent: #ff6b4a; --on-accent: #1a0904; --game: #9ccc65; --on-game: #121110; --sky: #1b2a44; }
}

* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; scroll-padding-top: 20px; }
body { margin: 0; background: var(--paper); color: var(--ink); font: 17px/1.6 var(--f-text); font-kerning: normal; -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; overflow-x: clip; }
::selection { background: var(--accent); color: var(--on-accent); }
a { color: inherit; }
img { display: block; max-width: 100%; height: auto; }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
h1, h2, h3, h4 { margin: 0; font-weight: 400; }
p, ul, ol, dl, dd, figure { margin: 0; padding: 0; }
ul, ol { list-style: none; }
button { font: inherit; color: inherit; }
.wrap { width: 100%; max-width: 1920px; margin-inline: auto; padding-inline: var(--pad); }
.label { font: 12px/1.45 var(--f-mono); letter-spacing: .05em; text-transform: uppercase; color: var(--ink-2); }
.muted { color: var(--ink-2); }
.skip { position: absolute; left: 12px; top: -80px; z-index: 30; padding: 10px 14px; background: var(--ink); color: var(--paper); }
.skip:focus { top: 12px; }
.arr { width: .82em; height: .82em; flex: none; margin-left: .32em; vertical-align: -.06em; transition: transform .3s var(--ease); }
a:hover > .arr { transform: translateX(3px); }

/* Links that underline from the left. */
.u { text-decoration: none; background: linear-gradient(currentColor, currentColor) 0 100% / 100% 1px no-repeat; padding-bottom: 2px; transition: background-size .35s var(--ease), color .2s; }
.u:hover { color: var(--accent); }
@media (hover: hover) { .u { background-image: linear-gradient(var(--rule), var(--rule)), linear-gradient(currentColor, currentColor); background-size: 100% 1px, 0 1px; background-position: 0 100%, 0 100%; } .u:hover { background-size: 100% 1px, 100% 1px; } }

/* Buttons: flat, with weight. */
.btn { display: inline-flex; align-items: center; justify-content: center; min-height: 48px; padding: 11px 22px; border: 0; border-radius: 999px; font: 500 15px/1.2 var(--f-text); text-decoration: none; white-space: nowrap; cursor: pointer; transition: background-color .2s, color .2s, transform .2s var(--ease); }
.btn:active { transform: translateY(1px); }
.btn-accent { background: var(--accent); color: var(--on-accent); }
.btn-accent:hover { background: var(--ink); color: var(--paper); }
.btn-ink { background: var(--ink); color: var(--paper); }
.btn-ink:hover { background: var(--accent); color: var(--on-accent); }

/* Doors into the game: the game's pixel font (sharp at 16 and 24 px) and a block of snowy grass, nothing else wears them. */
.pix { font-family: var(--f-pixel); font-size: 16px; line-height: 1; letter-spacing: 0; font-weight: 400; -webkit-font-smoothing: none; }
.block { display: inline-block; flex: none; width: 1em; height: 1em; background: var(--grass) center / 100% 100%; image-rendering: pixelated; box-shadow: 0 0 0 1px rgb(0 0 0 / .12); }
.go { display: inline-flex; align-items: center; gap: 10px; text-decoration: none; transition: color .2s; }
.go:hover { color: var(--game); }
.go .arr { margin-left: 0; }
.gate { display: inline-flex; align-items: center; gap: 12px; min-height: 48px; padding: 12px 18px 12px 14px; border-radius: 4px; background: var(--ink); color: var(--paper); text-decoration: none; white-space: nowrap; transition: background-color .2s, color .2s, transform .2s var(--ease); }
.gate:hover { background: var(--game); color: var(--on-game); }
.gate:active { transform: translateY(1px); }
.gate.big { min-height: 64px; padding: 18px 26px 18px 20px; font-size: 24px; gap: 16px; }

/* ---- Masthead ---- */
.mast { border-bottom: 1px solid var(--ink); }
.mast .wrap { display: flex; align-items: center; gap: 28px; min-height: var(--mast); padding-block: 14px; }
.brand { font: italic 400 27px/1 var(--f-display); font-stretch: 72%; text-decoration: none; letter-spacing: -.01em; }
.mast-nav { display: flex; gap: 24px; margin-left: auto; font-size: 14px; }
.mast-nav a { color: var(--ink-2); text-decoration: none; transition: color .2s; }
.mast-nav a:hover { color: var(--ink); }
.langs { display: flex; gap: 2px; font: 12px/1 var(--f-mono); }
.langs a { display: grid; place-items: center; min-width: 36px; min-height: 40px; padding: 0 6px; color: var(--ink-2); text-decoration: none; border-radius: 4px; }
.langs a[aria-current] { color: var(--ink); background: var(--paper-2); }
.langs a:hover { color: var(--ink); }
.mast .gate { min-height: 44px; padding-block: 10px; }

/* ---- First screen: the name with the door in it, his line, the index of the work, the time ---- */
.hero { display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 4fr); grid-template-rows: auto 1fr; grid-template-areas: "main index" "status index"; column-gap: calc(var(--gap) * 2.4); min-height: min(calc(100svh - var(--mast)), 1040px); padding-block: clamp(24px, 4.5vh, 64px) clamp(24px, 4vh, 48px); }
.hero-main { grid-area: main; container-type: inline-size; }
.kicker { display: flex; flex-wrap: wrap; gap: 6px 22px; margin-bottom: clamp(16px, 3vh, 36px); }
.open { display: inline-flex; align-items: center; gap: 8px; color: var(--ink); }
.open::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: var(--accent); animation: beat 2.4s ease-out infinite; }
@keyframes beat { 0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--accent) 50%, transparent); } 70%, 100% { box-shadow: 0 0 0 7px transparent; } }
.kicker > span { white-space: nowrap; }
.time::before { content: " · "; }
/* The name as wide as its column; the second line has the door in it like a word. The door is as wide as its caption
   (16 px of pixel font: 162 px in Russian, 168 in English) and its round ends need, so where the column is narrow the
   name gets a little smaller rather than push the door onto a line of its own: the surname is 3.64em (3.51em), its gap
   .1em, the door's ends .52em, and 3% to spare. */
.name-row { font: 400 min(18cqi, calc((100cqi - 162px) / 4.4))/.86 var(--f-display); font-stretch: 72%; letter-spacing: -.028em; margin: 0 0 clamp(20px, 3.6vh, 44px) -.04em; }
.name-row:lang(en) { font-size: min(16.4cqi, calc((100cqi - 168px) / 4.25)); }
.name { display: inline; font: inherit; letter-spacing: inherit; }
.name span { display: inline-block; }
.name span:first-child { display: block; }
/* overflow: hidden keeps the bottom of the door on the line of the name, whatever is inside it. */
.door { position: relative; display: inline-block; vertical-align: baseline; height: .7em; min-width: 1.55em; padding-inline: max(20px, .26em); margin-left: .1em; border-radius: 999px; overflow: hidden; background: var(--sky); text-decoration: none; isolation: isolate; box-shadow: 0 0 0 0 var(--accent); transition: box-shadow .35s var(--ease); }
.door:lang(en) { min-width: 1.9em; }
.door picture, .door img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.door img { transform: scale(1.14); }
.door::after { content: ""; position: absolute; inset: 0; background: linear-gradient(transparent 38%, rgb(10 12 20 / .62)); }
.door-label { position: relative; z-index: 1; display: flex; height: 100%; align-items: flex-end; justify-content: center; gap: 8px; padding-bottom: 9px; color: #fff; text-shadow: 2px 2px 0 rgb(0 0 0 / .45); white-space: nowrap; }
.door:hover { box-shadow: 0 0 0 4px var(--game); }
.lead { max-width: 21em; margin-bottom: 16px; font: italic 400 clamp(23px, 2.3vw, 42px)/1.17 var(--f-display); font-stretch: 72%; letter-spacing: -.005em; }
.sub { max-width: 32em; margin-bottom: clamp(22px, 3.6vh, 40px); color: var(--ink-2); }
.cta { display: flex; flex-wrap: wrap; align-items: center; gap: 14px 28px; }
.status { grid-area: status; align-self: end; display: flex; flex-wrap: wrap; gap: 6px 28px; margin-top: clamp(28px, 5vh, 56px); padding-top: 14px; border-top: 1px solid var(--rule); }
.status [hidden] { display: none; }
.status b { font-weight: 400; color: var(--ink); }

/* The index: the work at a glance; a picture of the project hangs at the end of the row under the pointer. */
.index { grid-area: index; display: flex; flex-direction: column; padding-top: clamp(2px, .6vh, 10px); }
.index-head { display: flex; justify-content: space-between; padding-bottom: 12px; border-bottom: 1px solid var(--ink); }
.index ol { flex: 1; display: flex; flex-direction: column; }
.index li { flex: 1 1 auto; display: flex; border-bottom: 1px solid var(--rule); }
.index a { flex: 1; display: grid; grid-template-columns: 2.6em minmax(0, 1fr); align-content: center; column-gap: 8px; padding: 9px 0 10px; text-decoration: none; transition: padding .35s var(--ease); }
.ix-num { grid-row: 1 / 3; padding-top: .55em; font: 12px/1 var(--f-mono); color: var(--ink-2); transition: color .2s; }
.ix-title { font: 400 clamp(24px, 1.95vw, 36px)/1.05 var(--f-display); font-stretch: 72%; letter-spacing: -.01em; }
.ix-one { font-size: 14px; line-height: 1.4; color: var(--ink-2); }
.index .yours .ix-title { font-style: italic; }
.index .yours .ix-num { color: var(--accent); }
.index a:hover, .index a:focus-visible { padding-left: 10px; }
.index a:hover .ix-num, .index a:focus-visible .ix-num { color: var(--accent); }
.peek { position: fixed; left: 0; top: 0; z-index: 40; width: var(--w, 260px); aspect-ratio: 3 / 2; pointer-events: none; border-radius: 6px; overflow: hidden; background: var(--paper-2); box-shadow: 0 24px 50px -18px rgb(0 0 0 / .45), 0 0 0 1px rgb(0 0 0 / .08); opacity: 0; transform: translate3d(var(--x, 0), var(--y, 0), 0) scale(.9) rotate(var(--r, 0deg)); transition: opacity .2s, transform .12s linear; }
.peek.on { opacity: 1; transform: translate3d(var(--x, 0), var(--y, 0), 0) scale(1) rotate(var(--r, 0deg)); }
.peek img { width: 100%; height: 100%; object-fit: cover; }

/* ---- Section heads: big for the work and the contacts, smaller between them ---- */
.sec-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 12px var(--gap); padding-top: 16px; border-top: 1px solid var(--ink); margin-bottom: clamp(32px, 6vh, 88px); }
.sec-head h2 { margin-left: -.04em; font: 400 clamp(52px, 6.4vw, 128px)/.88 var(--f-display); font-stretch: 72%; letter-spacing: -.026em; }
.sec-head.big h2 { font-size: clamp(64px, 10.5vw, 210px); }
.sec-note { padding-bottom: .5em; }
main > section { margin-top: clamp(96px, 14vh, 184px); }
main > section.hero { margin-top: 0; }

/* ---- Work: a spread for each of the two he works on now, cards for the rest, the free house last ---- */
.cases { display: grid; gap: clamp(72px, 11vh, 140px); }
.case { display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); gap: var(--gap) calc(var(--gap) * 2); align-items: start; scroll-margin-top: 24px; }
.case.flip { grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); }
.case.flip .shot { order: 2; }
.shot { position: relative; border-radius: 6px; overflow: hidden; background: var(--paper-2); }
.shot::after { content: ""; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 1px rgb(20 19 17 / .1); pointer-events: none; }
.shot img { width: 100%; aspect-ratio: 3 / 2; object-fit: cover; }
.shot figcaption { position: absolute; left: 12px; bottom: 12px; padding: 4px 9px; border-radius: 4px; background: rgb(20 19 17 / .8); color: #fff; font: 12px/1.4 var(--f-mono); }
.stamp { position: absolute; top: 18px; right: 18px; padding: 8px 14px; border: 2px solid #fff; border-radius: 4px; color: #fff; background: rgb(184 48 26 / .88); font: 13px/1 var(--f-mono); text-transform: uppercase; letter-spacing: .1em; transform: rotate(-4deg); }
.case-text { display: grid; align-content: start; padding-top: 4px; }
.case-num { font: 12px/1 var(--f-mono); color: var(--accent); margin-bottom: 16px; }
.case-title { font: 400 clamp(46px, 5.4vw, 108px)/.9 var(--f-display); font-stretch: 72%; letter-spacing: -.025em; }
.was { display: inline-block; font: italic 400 .34em/1 var(--f-display); letter-spacing: 0; color: var(--ink-2); vertical-align: .5em; margin-left: .2em; }
.case-one { margin-top: clamp(14px, 1.2vw, 24px); font: italic 400 clamp(22px, 1.8vw, 30px)/1.2 var(--f-display); font-stretch: 72%; }
.case-role { margin-top: 14px; padding-bottom: 18px; border-bottom: 1px solid var(--rule); }
.case-blurb { margin-top: 20px; max-width: 36em; }
.case-stack { margin-top: 16px; font-size: 14px; color: var(--ink-2); max-width: 40em; }
.case-stack .label { margin-right: 8px; color: var(--ink); }
.cut { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 4; line-clamp: 4; overflow: hidden; }
.small .cut { -webkit-line-clamp: 3; line-clamp: 3; }
.case-stack[hidden] { display: none; }
.more { justify-self: start; margin-top: 6px; padding: 6px 0; border: 0; background: none; color: var(--accent); font: 500 15px/1.4 var(--f-text); cursor: pointer; }
.case-blurb:focus, .job-what:focus, .skills dl:focus { outline: none; }
.case-links { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 28px; margin-top: 22px; font-weight: 500; }
/* The others: cards, the picture over the words. */
.cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: clamp(56px, 8vh, 96px) var(--gap); align-items: start; }
.case.small { grid-template-columns: minmax(0, 1fr); gap: 20px; }
.case.small .case-num { margin-bottom: 10px; }
.case.small .case-title { font-size: clamp(38px, 3.2vw, 64px); }
.case.small .case-one { margin-top: 10px; font-size: clamp(20px, 1.5vw, 26px); }
.case.small .case-role { margin-top: 10px; padding-bottom: 14px; }
.case.small .case-blurb { margin-top: 14px; font-size: 16px; }
.case.small .case-links { margin-top: 16px; }
/* The free house: a band across the page. */
.case.free { grid-template-columns: minmax(0, 4fr) minmax(0, 8fr); align-items: center; padding-top: clamp(40px, 6vh, 72px); border-top: 1px solid var(--rule); }
.free .case-title { font-style: italic; }
.free .case-one { margin-top: .5em; }
.free .shot img { filter: saturate(.85); }

/* ---- The island: one big picture with the places on it ---- */
.isle { position: relative; height: clamp(420px, 78vh, 1000px); overflow: hidden; background: var(--sky); container-type: size; }
.stage { position: absolute; left: 50%; top: 50%; width: max(100cqw, 240cqh); aspect-ratio: 12 / 5; transform: translate(-50%, -50%); }
.isle-door { position: absolute; inset: 0; display: block; cursor: pointer; }
/* The picture is cut by its frame, and so would be a ring around the link: the frame wears it, over the picture. */
.isle-door:focus-visible { outline-offset: -6px; }
.isle::after { content: ""; position: absolute; inset: 0; z-index: 3; pointer-events: none; box-shadow: inset 0 0 0 4px var(--accent); opacity: 0; }
@supports selector(:has(a)) {
  .isle-door:focus-visible { outline: none; }
  .isle:has(.isle-door:focus-visible)::after { opacity: 1; }
}
.isle-door picture, .isle-door img { width: 100%; height: 100%; object-fit: cover; }
.isle-door img { transition: transform 1.6s var(--ease); }
.isle-door:hover img { transform: scale(1.02); }
.cursor { position: absolute; left: 0; top: 0; display: inline-flex; align-items: center; gap: 10px; padding: 12px 16px; border-radius: 4px; background: var(--ink); color: var(--paper); white-space: nowrap; pointer-events: none; opacity: 0; transform: translate3d(var(--x, 50%), var(--y, 50%), 0) translate(-50%, -150%) scale(.7); transition: opacity .2s, transform .1s linear; }
.isle-door.near .cursor { opacity: 1; transform: translate3d(var(--x, 50%), var(--y, 50%), 0) translate(-50%, -150%) scale(1); }
.pins { position: absolute; inset: 0; pointer-events: none; }
.pin { position: absolute; left: var(--x); top: var(--y); pointer-events: auto; }
.pin a { position: absolute; top: 0; display: flex; align-items: center; gap: 8px; transform: translate(-13px, -50%); text-decoration: none; }
.pin.left a { right: 0; flex-direction: row-reverse; transform: translate(13px, -50%); }
.pin-n { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; background: var(--accent); color: var(--on-accent); font: 12px/1 var(--f-mono); box-shadow: 0 0 0 3px rgb(255 255 255 / .85), 0 6px 16px rgb(0 0 0 / .3); transition: transform .25s var(--ease); }
.pin-name { padding: 7px 10px 6px; border-radius: 3px; background: rgb(241 237 228 / .94); color: #141311; white-space: nowrap; box-shadow: 0 6px 16px rgb(0 0 0 / .18); transition: background-color .2s, color .2s; }
.pin a:hover .pin-n, .pin a:focus-visible .pin-n { transform: scale(1.15); }
.pin a:hover .pin-name, .pin a:focus-visible .pin-name { background: var(--game); color: var(--on-game); }
/* The title stands in the sky of the picture on a wide screen, under it on a narrow one. */
.island { display: grid; grid-template-columns: minmax(0, 1fr); }
.isle { grid-area: 1 / 1; }
.isle-head { grid-area: 1 / 1; align-self: start; z-index: 2; padding-top: clamp(28px, 6vh, 72px); pointer-events: none; }
.isle-head h2 { max-width: min(30vw, 600px); font: 400 clamp(48px, 5.2vw, 116px)/.9 var(--f-display); font-stretch: 72%; letter-spacing: -.025em; color: #141311; }
@media (prefers-color-scheme: dark) { .isle-head h2 { color: #f3efe6; text-shadow: 0 2px 24px rgb(0 0 0 / .35); } }
.isle-body { display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); gap: var(--gap) calc(var(--gap) * 2); align-items: start; padding-top: clamp(24px, 4vh, 48px); }
.isle-copy { max-width: 38em; font-size: 18px; }
.isle-body .gate { justify-self: end; }
.places { grid-column: 1 / -1; margin-top: clamp(28px, 5vh, 64px); }
.places h3 { padding-bottom: 12px; border-bottom: 1px solid var(--ink); }
.places ol { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 28px var(--gap); padding-top: 24px; }
.places a { display: grid; gap: 12px; text-decoration: none; }
.places .ph { position: relative; display: block; border-radius: 5px; overflow: hidden; background: var(--paper-2); }
.places .ph img { width: 100%; aspect-ratio: 3 / 2; object-fit: cover; transition: transform .8s var(--ease); }
.places .ph b { position: absolute; left: 10px; top: 10px; display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; background: var(--accent); color: var(--on-accent); font: 400 12px/1 var(--f-mono); }
.places a:hover img { transform: scale(1.05); }
.pl-name { display: flex; align-items: center; gap: 10px; transition: color .2s; }
.places a:hover .pl-name { color: var(--game); }
.pl-text { font-size: 14px; line-height: 1.5; color: var(--ink-2); }

/* ---- Experience: a compact table of the years ---- */
.jobs { border-top: 1px solid var(--rule); }
.job { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 4fr) minmax(0, 5fr); gap: 10px var(--gap); padding-block: 24px 26px; border-bottom: 1px solid var(--rule); }
.job-when { padding-top: .5em; }
.job.now .job-when { color: var(--accent); }
.job-who h3 { font: 400 clamp(30px, 2.5vw, 44px)/1 var(--f-display); font-stretch: 72%; letter-spacing: -.015em; }
.job-who h3 .was { font-size: .42em; vertical-align: .35em; }
.job-who p { margin-top: 8px; color: var(--ink-2); font-size: 15px; }
.job-what { display: grid; align-content: start; gap: 6px; font-size: 15px; line-height: 1.55; }
.job-what li { position: relative; padding-left: 18px; }
.job-what li::before { content: ""; position: absolute; left: 0; top: .78em; width: 8px; height: 1px; background: var(--ink-2); }
.job-what.cut-list li:nth-child(n+3) { display: none; }
.edu { border-bottom: 0; }

/* ---- About, what I can help with, skills ---- */
.about-grid { display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); gap: var(--gap) calc(var(--gap) * 2); }
.about-text { display: grid; align-content: start; gap: 16px; max-width: 40em; }
.about-text .first { font: 400 clamp(26px, 2.4vw, 42px)/1.18 var(--f-display); font-stretch: 72%; letter-spacing: -.01em; margin-bottom: 8px; }
.services h3, .skills h3, .after h3 { padding-bottom: 12px; border-bottom: 1px solid var(--ink); }
.services ol { counter-reset: s; }
.services li { counter-increment: s; position: relative; padding: 14px 0 15px 2.6em; border-bottom: 1px solid var(--rule); font-size: 16px; line-height: 1.5; }
.services li::before { content: counter(s, decimal-leading-zero); position: absolute; left: 0; top: 18px; font: 12px/1 var(--f-mono); color: var(--accent); }
.skills { display: grid; margin-top: clamp(56px, 9vh, 110px); }
.skills dl { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); column-gap: var(--gap); }
.skills dl > div { padding: 16px 0 20px; border-bottom: 1px solid var(--rule); }
.skills dt { font: 400 26px/1.05 var(--f-display); font-stretch: 72%; margin-bottom: 8px; }
.skills dd { font-size: 15px; color: var(--ink-2); }
.skills dl.cut-list > div:nth-child(n+4) { display: none; }

/* ---- After work: watching now, the whole list, the playlist ---- */
.after-grid { display: grid; grid-template-columns: minmax(0, 8fr) minmax(0, 4fr); gap: var(--gap) calc(var(--gap) * 2); }
.after h3 { margin-bottom: 20px; }
.posters { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 12px; }
.posters a { display: grid; gap: 4px; text-decoration: none; font-size: 13px; line-height: 1.3; }
.poster { display: block; aspect-ratio: 2 / 3; margin-bottom: 6px; border-radius: 4px; overflow: hidden; background: var(--paper-2); }
.poster img { width: 100%; height: 100%; object-fit: cover; transition: transform .6s var(--ease); }
.posters a:hover img { transform: scale(1.04); }
.w-name { font-weight: 500; overflow-wrap: break-word; hyphens: auto; }
.w-meta { color: var(--ink-2); font-size: 12px; }
.whole { margin-top: 26px; border-top: 1px solid var(--rule); }
.whole summary { display: flex; align-items: center; gap: 10px; padding: 14px 0; cursor: pointer; font-weight: 500; list-style: none; }
.whole summary::-webkit-details-marker { display: none; }
.whole summary::before { content: "+"; display: inline-grid; place-items: center; width: 22px; height: 22px; border: 1px solid var(--ink); border-radius: 50%; font: 14px/1 var(--f-mono); transition: transform .3s var(--ease); }
.whole[open] summary::before { transform: rotate(45deg); }
.whole table { width: 100%; border-collapse: collapse; font-size: 14px; }
.whole td { padding: 8px 12px 8px 0; border-top: 1px solid var(--rule); vertical-align: top; }
.whole td:first-child a { text-decoration: none; font-weight: 500; }
.whole td:first-child a:hover { color: var(--accent); }
.whole td:not(:first-child) { color: var(--ink-2); white-space: nowrap; }
.whole h4 { margin: 28px 0 10px; font: 400 26px/1.1 var(--f-display); font-stretch: 72%; }
.theirs li { padding: 6px 0; border-top: 1px solid var(--rule); font-size: 14px; }
.suggest { max-width: 560px; }
.suggest label { display: grid; gap: 4px; margin-bottom: 12px; font-size: 14px; color: var(--ink-2); }
.suggest input, .suggest textarea { padding: 10px 12px; border: 1px solid var(--rule); border-radius: 6px; background: var(--paper-2); color: var(--ink); font: inherit; font-size: 16px; resize: vertical; }
.suggest .muted { margin-bottom: 14px; font-size: 14px; }
.said { margin-left: 10px; font-size: 14px; }
.after-links { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 28px; margin-top: 20px; font-weight: 500; }
/* The playlist: its newest tracks with their covers, the way the music room shows them. */
.music-text { margin-bottom: 18px; color: var(--ink-2); font-size: 15px; }
.tracks li { display: grid; grid-template-columns: 72px minmax(0, 1fr) auto; align-items: center; gap: 16px; padding: 10px 0; border-bottom: 1px solid var(--rule); }
.tracks li:first-child { padding-top: 0; }
.tracks img { width: 72px; height: 72px; border-radius: 4px; background: var(--paper-2); object-fit: cover; }
.tracks b { display: block; font: 400 25px/1.08 var(--f-display); font-stretch: 72%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tally { margin-top: 14px; }
.tracks span { display: block; font-size: 13px; color: var(--ink-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tracks time { font: 12px/1 var(--f-mono); color: var(--ink-2); }

/* ---- Contact ---- */
.contact-text { max-width: 20em; margin-bottom: clamp(26px, 5vh, 56px); font: italic 400 clamp(26px, 2.8vw, 48px)/1.15 var(--f-display); font-stretch: 72%; }
.contacts { border-top: 1px solid var(--ink); }
.contacts li { position: relative; border-bottom: 1px solid var(--rule); container-type: inline-size; }
.contacts a { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 10fr) auto; align-items: baseline; gap: var(--gap); padding: clamp(14px, 2vh, 22px) 0; text-decoration: none; transition: color .2s, padding .35s var(--ease); }
.c-value { font: 400 clamp(30px, 4.1vw, 84px)/1.02 var(--f-display); font-stretch: 72%; letter-spacing: -.02em; white-space: nowrap; }
/* The address stays on one line: as big as the room beside its label leaves, less the copy button (15.6em long). */
.c-value.long { font-size: min(clamp(30px, 4.1vw, 84px), calc(((100cqi - clamp(22px, 2.4vw, 40px) - 2 * var(--gap)) * 10 / 12 - 150px) / 15.6)); }
.contacts .arr { width: clamp(22px, 2.4vw, 40px); height: auto; aspect-ratio: 1; align-self: center; }
.contacts a:hover { color: var(--accent); padding-left: 12px; }
.contacts a:hover .label { color: var(--accent); }
.copy { position: absolute; right: calc(clamp(22px, 2.4vw, 40px) + var(--gap)); top: 50%; transform: translateY(-50%); min-height: 36px; padding: 6px 12px; border: 1px solid var(--rule); border-radius: 999px; background: var(--paper); color: var(--ink-2); font: 12px/1 var(--f-mono); text-transform: uppercase; letter-spacing: .05em; cursor: pointer; }
.copy:hover { color: var(--ink); border-color: var(--ink); }
.local { margin-top: 18px; }

/* ---- Footer ---- */
.foot { display: flex; flex-wrap: wrap; align-items: center; gap: 16px 32px; margin-top: clamp(96px, 14vh, 184px); padding-block: 28px 40px; border-top: 1px solid var(--ink); color: var(--ink-2); font-size: 15px; }
.foot .gate { margin-left: auto; }

/* ---- Motion, only where it is welcome; without the script every word and picture is there ---- */

/* ---- The stage (src/stage/): it covers the page once html.on-stage is set in the head and it has loaded; its own styles are in
   src/stage/stage.css. Until then a block of snow is broken in the ten stages of the game. ---- */
.to-stage { min-height: 40px; padding: 6px 14px; border: 1px solid var(--rule); border-radius: 999px; background: none; font: 500 14px/1 var(--f-text); white-space: nowrap; cursor: pointer; }
.to-stage:hover { border-color: var(--ink); }
.to-stage[hidden], .stage-loader { display: none; }
@media screen { /* on paper the page is the page */
html.on-stage, html.on-stage body { height: 100%; overflow: hidden; overscroll-behavior: none; background: #fafcfe; }
html.on-stage body > :not(#stage):not(.stage-loader) { display: none; }
html.on-stage .stage-loader:not([hidden]) { display: grid; place-items: center; position: fixed; inset: 0; z-index: 60; background: #0f9f5c; perspective: 1400px; }
}
.stage-skip { position: absolute; bottom: 12vh; min-height: 44px; padding: 0 18px; border: 1px solid #fff; background: none; color: #fff; font: 500 15px/1 var(--f-text); cursor: pointer; visibility: hidden; animation: skip 0s 3s forwards; } /* on a slow line: a way out, counted from the first look at the loader and not from its script */
@keyframes skip { to { visibility: visible; } }
.stage-block { --s: clamp(104px, 17vh, 168px); position: relative; width: var(--s); height: var(--s); transform-style: preserve-3d; transform: rotateX(-28deg) rotateY(45deg); }
.stage-block i { position: absolute; inset: 0; background: ${crack} 0 calc(var(--n, 0) * 100% / 9) / 100% 1000%, url(${tex("block/snow")}) 0 0 / 100% 100%, #f2fafa; background-blend-mode: multiply; image-rendering: pixelated; }
.stage-block i:nth-child(1) { transform: translateZ(calc(var(--s) / 2)); filter: brightness(.93); }
.stage-block i:nth-child(2) { transform: rotateY(-90deg) translateZ(calc(var(--s) / 2)); filter: brightness(.8); }
.stage-block i:nth-child(3) { transform: rotateX(90deg) translateZ(calc(var(--s) / 2)); }
@media (prefers-reduced-motion: no-preference) {
  html { scroll-behavior: smooth; }
  .door img { animation: drift 18s ease-in-out infinite alternate; }
  .stage-loader:is([data-at="1"], [data-at="3"], [data-at="5"], [data-at="7"], [data-at="9"]) .stage-block { animation: hit .2s steps(4); }
  .stage-loader:is([data-at="2"], [data-at="4"], [data-at="6"], [data-at="8"]) .stage-block { animation: hit-too .2s steps(4); }
  .js .name span { animation: rise 1s var(--ease) both; }
  .js .name span:nth-child(2) { animation-delay: .08s; }
  .js .door { animation: grow 1s .25s var(--ease) both; }
  .js .lead, .js .sub, .js .cta, .js .kicker, .js .status { animation: fade .9s .2s var(--ease) both; }
  .js .index li { animation: fade .8s var(--ease) both; animation-delay: calc(.3s + var(--i, 0) * 45ms); }
  .reveal-on [data-reveal] { clip-path: inset(0 0 100% 0 round 6px); transition: clip-path 1.1s var(--ease); }
  .reveal-on [data-reveal].seen { clip-path: inset(0 0 0 0 round 6px); }
  .reveal-on [data-reveal] img { transform: scale(1.08); transition: transform 1.6s var(--ease); }
  .reveal-on [data-reveal].seen img { transform: none; }
}
/* The island drifts in its window and floats a little, as it does in the game. */
@keyframes drift { 0% { transform: scale(1.14) translate(-4%, 1.5%); } 50% { transform: scale(1.18) translate(0, -1.5%); } 100% { transform: scale(1.14) translate(4%, 1.5%); } }
@keyframes hit { 25% { translate: 3px -2px; } 60% { translate: -3px 1px; } }
@keyframes hit-too { 25% { translate: -3px 1px; } 60% { translate: 2px 2px; } }
@keyframes rise { from { transform: translateY(.35em); opacity: 0; } }
@keyframes grow { from { clip-path: inset(0 100% 0 0 round 999px); opacity: 0; } }
@keyframes fade { from { transform: translateY(14px); opacity: 0; } }
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { transition-duration: .01ms !important; animation: none !important; }
}

/* ---- Tablets and phones ---- */
@media (max-width: 1199px) {
  .mast-nav { display: none; }
  .langs { margin-left: auto; }
  .places ol { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .cards { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .skills dl { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .posters { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .after-grid { grid-template-columns: minmax(0, 1fr); gap: 64px; }
  .isle-head { grid-area: auto; padding-top: clamp(28px, 4vh, 40px); }
  .isle-head h2 { max-width: none; color: var(--ink); text-shadow: none; }
}
@media (max-width: 999px) {
  .hero { grid-template-columns: minmax(0, 1fr); grid-template-rows: none; grid-template-areas: "main" "status" "index"; min-height: 0; }
  .status { margin-top: 28px; }
  .index { margin-top: 44px; }
  .case, .case.flip, .case.free { grid-template-columns: minmax(0, 1fr); }
  .case.flip .shot { order: 0; }
  .case-text { padding-top: 0; }
  .isle-body, .about-grid { grid-template-columns: minmax(0, 1fr); }
  .isle-body .gate { justify-self: start; }
  .isle { height: auto; aspect-ratio: 4 / 3; }
  .stage { width: 100cqw; aspect-ratio: 4 / 3; }
  .pin { left: var(--cx); top: var(--cy); }
  .pin-name { display: none; }
  .job { grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); }
  .job-what { grid-column: 2; }
}
/* A tablet puts a spread's picture over its words, which would leave a hole beside them, and keeps the band of the free
   house side by side. */
@media (min-width: 640px) and (max-width: 999px) {
  .case.free { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--gap) calc(var(--gap) * 1.6); }
  .case-title { font-size: 56px; }
  .case.small .case-title { font-size: 40px; }
}
@media (max-width: 639px) {
  body { font-size: 16px; }
  .mast .wrap { gap: 10px; min-height: 64px; padding-block: 10px; }
  .brand { font-size: 24px; }
  .mast .gate { min-height: 40px; padding: 8px 12px 8px 10px; gap: 8px; }
  .to-stage { padding: 6px 11px; }
  .to-stage span { display: none; }
  .langs a[aria-current] { display: none; } /* on a phone only the other language is offered */
  .hero { padding-top: 22px; }
  .name-row { font-size: 19.6cqi; margin-bottom: 22px; }
  .name-row:lang(en) { font-size: 17.6cqi; }
  .door, .door:lang(en) { display: block; width: auto; height: auto; aspect-ratio: 3 / 1; margin: .24em 0 0 .04em; }
  .door-label { position: absolute; inset: 0; height: auto; }
  .lead { font-size: 25px; }
  .cta .btn { flex: 1 1 100%; }
  .cases { gap: 64px; }
  .cards { grid-template-columns: minmax(0, 1fr); gap: 56px; }
  main > section { margin-top: 88px; }
  .sec-head { margin-bottom: 28px; }
  .case-blurb { margin-top: 16px; }
  .case-links { margin-top: 16px; }
  .case-num { margin-bottom: 10px; }
  .job { grid-template-columns: minmax(0, 1fr); padding-block: 22px 24px; }
  .job-what { grid-column: 1; }
  .places ol { grid-template-columns: minmax(0, 1fr); }
  .places a { grid-template-columns: 42% minmax(0, 1fr); grid-template-rows: auto 1fr; align-items: start; align-content: start; column-gap: 14px; row-gap: 8px; }
  .places .ph { grid-row: 1 / 3; }
  .skills dl { grid-template-columns: minmax(0, 1fr); }
  .posters { grid-template-columns: none; grid-auto-flow: column; grid-auto-columns: 38%; overflow-x: auto; scroll-snap-type: x mandatory; margin-inline: calc(var(--pad) * -1); padding-inline: var(--pad); scroll-padding-inline: var(--pad); padding-bottom: 6px; }
  .posters li { scroll-snap-align: start; }
  .whole td:nth-child(2), .whole td:nth-child(3) { display: none; }
  .whole td:not(:first-child) { white-space: normal; }
  .contacts a { grid-template-columns: minmax(0, 1fr) auto; gap: 4px 12px; }
  .contacts .label { grid-column: 1 / -1; }
  .c-value { font-size: clamp(30px, 10cqi, 48px); }
  .c-value.long { font-size: calc((100cqi - 34px) / 15.6); }
  .copy { position: static; transform: none; margin: -4px 0 16px; }
  .foot .gate { margin-left: 0; }
}

@media (max-width: 399px) {
  .gate.big { font-size: 16px; min-height: 56px; }
}
@media (max-width: 419px) { /* no room for its words beside the way to the stage; the door in the name says them right below */
  .mast .gate { padding: 8px 12px; font-size: 24px; }
  .mast .gate span:not(.block) { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
}

@media print {
  .st, .stage-loader, .to-stage, .mast-nav, .langs, .gate, .door, .isle, .peek, .btn, .suggest, .copy, .status { display: none !important; }
  body { background: #fff; color: #000; font-size: 11pt; }
  main > section { margin-top: 32px; }
  .case, .job { break-inside: avoid; }
}`;

// What the head decides before anything is drawn: does this visitor get the stage (src/stage/boot.js) or the page as it is?
// The page is for crawlers, for whoever asks for less motion or less data or has a very slow line, for whoever chose the list
// last time, and for a link to a part that only the page has. If the stage does not come, the page is back after a while.
const FIRST = `(() => {
  const html = document.documentElement, line = navigator.connection; html.classList.add("js");
  // The page instead of the stage, at the part with this id or the one in the address: at its full length first (PAGE_SCRIPT
  // cuts the long texts, which it cannot while nothing of the page is shown), or the part would lie somewhere else.
  window.thePage = (at) => {
    html.classList.remove("on-stage"); const stage = document.getElementById("stage"); if (stage) stage.hidden = true; // it may still be loading
    window.pageShown?.();
    try { at ??= decodeURIComponent(location.hash.slice(1)); } catch {}
    const node = at && document.getElementById(at); if (node) node.scrollIntoView({ behavior: "instant" }); else scrollTo({ top: 0, behavior: "instant" });
  };
  let view = null; try { view = localStorage.getItem("simpleView"); } catch {}
  const less = matchMedia("(prefers-reduced-motion: reduce)").matches || line?.saveData === true || /2g/.test(line?.effectiveType ?? "");
  if (/^#(island|watchlist|services)$/.test(location.hash) || /bot|crawl|spider|slurp|lighthouse/i.test(navigator.userAgent) || !window.WebGL2RenderingContext || view === "list" || (less && view !== "stage")) return;
  html.classList.add("on-stage");
  setTimeout(() => { if (!window.stageAlive) thePage(); }, 9000);
})()`;

// The words of the stage that the page does not have.
const STAGE_WORDS = {
  sections: { projects: { en: "Projects", ru: "Проекты" }, skills: { en: "Skills", ru: "Навыки" }, experience: { en: "Experience", ru: "Опыт" }, about: { en: "About", ru: "О себе" }, contact: { en: "Contact", ru: "Контакты" } },
  sectionsLabel: { en: "Sections", ru: "Разделы" }, home: { en: "akasymov: to the projects", ru: "akasymov: к проектам" },
  city: { en: "Tashkent", ru: "Ташкент" },
  play: { en: "Play", ru: "Играть" }, playLong: { en: "Play: walk around the island", ru: "Играть: пройтись по острову" },
  // The line and the four words are those of portfolio.tagline.
  stripLabel: { en: "Full-stack engineer. I build", ru: "Full-stack инженер. Делаю" },
  strip: { en: ["ERP systems", "SaaS", "mobile apps", "AI assistants"], ru: ["ERP", "SaaS", "мобильные приложения", "ИИ-ассистентов"] },
  asList: { en: "As a list", ru: "Списком" }, asListLong: { en: "The whole portfolio as a plain page", ru: "Всё портфолио обычной страницей" },
  zero: { en: "Zero gravity", ru: "Невесомость" },
  open: { en: "Open", ru: "Открыть" }, close: { en: "Close", ru: "Закрыть" }, previous: { en: "Previous project", ru: "Предыдущий проект" }, next: { en: "Next project", ru: "Следующий проект" },
  house: { en: "its house on the island", ru: "дом на острове" }, onIsland: { en: "On the island", ru: "На острове" }, pictures: { en: "Pictures", ru: "Картинки" },
  role: { en: "Role", ru: "Роль" }, was: { en: "Name", ru: "Название" },
  after: { en: "Next", ru: "Дальше" }, first: { en: "Back to", ru: "Снова" },
  forge: { en: "The forge on the island", ru: "Кузница на острове" }, tower: { en: "The room at the top of the tower", ru: "Комната на вершине башни" }, ride: { en: "The minecart ride past these jobs", ru: "Вагонетка мимо этих мест" },
  ofOre: { en: "Deepslate with the ore of the skill in front", ru: "Глубинный сланец с рудой того навыка, что впереди" },
  copper: { en: "Copper: the older the job, the greener it gets", ru: "Медь: чем раньше работа, тем она зеленее" },
  ofEnd: { en: "End stone with the ore of the skill in front", ru: "Эндерняк с рудой того навыка, что впереди" },
  purpur: { en: "Purpur: the older the job, the more end stone in it", ru: "Пурпур: чем раньше работа, тем больше в нём эндерняка" },
  hit: { en: "Hit the ice", ru: "Ударьте по льду" }, more: { en: "%s more", ru: "Ещё %s" }, less: { en: "Less", ru: "Свернуть" },
  scroll: { en: "Scroll to read about me", ru: "Крутите колесо, там обо мне" }, swipe: { en: "Swipe up to read about me", ru: "Листайте вверх, там обо мне" },
  copy: { en: "Copy", ru: "Скопировать" }, copied: { en: "Copied", ru: "Скопировано" }
};
// Places of the island that belong to a project: its sheet shows them after its own picture.
const PLACE_OF = { sorevis: "projects", ayalito: "mine", genesis: "genesis", montix: "montix" };
// Everything the stage says, in one language: src/stage/ has no facts of its own. The long texts of the projects it reads
// from the page itself.
function stageData(lang, { css, picture, island, resume }) {
  const say = Object.fromEntries(Object.entries(STAGE_WORDS).map(([key, value]) => [key, key === "sections" ? Object.fromEntries(Object.entries(value).map(([id, name]) => [id, name[lang]])) : value[lang]]));
  const other = lang === "ru" ? "en" : "ru";
  Object.assign(say, { owner: of(portfolio.owner, lang), other: other.toUpperCase(), otherLang: other, otherPage: PAGE[other] });
  const places = (slug) => { const place = PLACES.find(({ id }) => id === PLACE_OF[slug]); return place ? [{ src: island(placePicture(place, lang), 960), alt: of(place.alt, lang) }] : []; };
  return {
    lang, css, say,
    projects: [
      ...portfolio.projects.map((item) => ({ slug: item.slug, title: item.title, card: picture(shotOf(item.slug, lang), 720), small: picture(shotOf(item.slug, lang), CARD_WIDTH), house: DEEP_LINKS.includes(item.slug), places: places(item.slug) })),
      { slug: "yours", title: of(SIGNS.yours, lang), card: island(YOURS, 720), small: island(YOURS, CARD_WIDTH), places: [] }
    ],
    skills: skills(lang).map(([name, text]) => ({ name, items: text.split(", ") })),
    // years: the big ones; a place that he left in the year he came has one
    experience: jobs.map((job) => { const [from, to] = [/\d{4}/.exec(job.dates.en)[0], job.dates.en.match(/\d{4}/g).at(-1)]; return { name: of(job.company, lang), was: job.was ? of(WORDS.was, lang).replace("%s", job.was) : "", role: of(job.role, lang), dates: of(job.dates, lang), years: isNow(job) ? `${from} — ${of(job.dates, lang).split(" — ").at(-1)}` : from === to ? from : `${from} — ${to}`, from: +from, links: links(job.live).map((href) => ({ href, text: host(href) })), bullets: of(job.bullets, lang) }; }),
    about: { name: of(portfolio.owner, lang).split(" "), text: paragraphs(portfolio.about[lang]) },
    contact: [["Telegram", telegram, `@${handle(telegram)}`], [of(WORDS.email, lang), portfolio.links.email, email], ["GitHub", github, handle(github)], [of(WORDS.resumeShort, lang), resume, "PDF"]].map(([name, href, text]) => ({ name, href, text }))
  };
}

// font: the game's pixel font; face(name): a font of assets/fonts/; tex(path), picture(slug, width), island(name, width),
// resume: addresses, which differ between the source files (server.js) and the built site; picture() gives "" for a
// project without one.
function page(lang, { font, face, tex, picture, island, resume, date, stage, crack }) {
  const t = (key) => of(WORDS[key], lang) ?? of(TEXT[key], lang);
  const rules = new Intl.PluralRules(lang);
  const count = (key, n) => { const forms = t(key); return (forms[rules.select(n)] ?? forms.other).replace("%s", n); };
  const other = lang === "ru" ? "en" : "ru";
  const url = `${SITE}${PAGE[lang]}`;
  const set = (name) => widthsOf(name).map((width) => `${island(name, width)} ${width}w`).join(", ");
  const projects = portfolio.projects;
  const FEATURED = 2; // the two he works on now get a spread each; the others are cards
  const block = '<span class="block" aria-hidden="true"></span>';
  const door = (text, { href = "/", cls = "gate", label = "" } = {}) => `<a class="${cls} pix" href="${esc(href)}"${label ? ` aria-label="${esc(label)}"` : ""}>${block}<span>${esc(text)}</span></a>`;
  const go = (text, href, label) => `<a class="go pix" href="${esc(href)}"${label ? ` aria-label="${esc(label)}"` : ""}>${block}${esc(text)}${ARROW}</a>`;
  const [first, ...rest] = of(portfolio.owner, lang).split(" ");
  // His own sentence about what he builds, and the next one: the third paragraph of portfolio.about.
  const [lead, ...after] = paragraphs(portfolio.about[lang])[1].split(/(?<=\.) /);
  const shot = (slug) => shotOf(slug, lang);
  const russianShot = (slug) => lang === "en" && shot(slug) === slug && RUSSIAN_PICTURES.includes(slug);
  const shotSet = (file) => PROJECT_WIDTHS.map((width) => `${esc(picture(file, width))} ${width}w`).join(", ");

  const indexRow = (item, i) => `
          <li><a href="#${item.slug}"${picture(shot(item.slug)) ? ` data-peek="${esc(picture(shot(item.slug), 720))}"` : ""}><span class="ix-num">${two(i + 1)}</span><span class="ix-title">${esc(item.title)}</span><span class="ix-one">${esc(of(ABOUT[item.slug], lang))}</span></a></li>`;

  const caseHtml = (item, i) => {
    const small = i >= FEATURED;
    const file = shot(item.slug), russian = russianShot(item.slug);
    const alt = `${of(ALTS[item.slug], lang) ?? item.title}${russian ? `. ${t("inRussian")}` : ""}`;
    const live = item.live && !item.paused ? item.live : "";
    const repo = live.startsWith("https://github.com/");
    const house = DEEP_LINKS.includes(item.slug);
    const role = [of(item.role, lang), of(item.dates, lang)].filter(Boolean).join(" · ");
    const sizes = small ? "(max-width: 639px) calc(100vw - 36px), (max-width: 1199px) 46vw, 30vw" : "(max-width: 639px) calc(100vw - 36px), (max-width: 999px) 46vw, 56vw";
    return `
        <article class="case${small ? " small" : i % 2 ? " flip" : ""}" id="${item.slug}" aria-labelledby="${item.slug}-title">
          <figure class="shot" data-reveal>
            ${picture(file) ? `<img src="${esc(picture(file, 1080))}" srcset="${shotSet(file)}" sizes="${sizes}" width="1080" height="720" loading="lazy" decoding="async" alt="${esc(alt)}">` : ""}
            ${russian ? `<figcaption>${esc(t("inRussian"))}</figcaption>` : ""}
            ${item.paused ? `<span class="stamp">${esc(t("paused"))}</span>` : ""}
          </figure>
          <div class="case-text">
            <p class="case-num" aria-hidden="true">${two(i + 1)}</p>
            <h3 class="case-title" id="${item.slug}-title">${esc(item.title)}${item.was ? ` <span class="was">${esc(t("was").replace("%s", item.was))}</span>` : ""}</h3>
            <p class="case-one">${esc(of(ABOUT[item.slug], lang))}</p>
            <p class="case-role label">${esc(role)}</p>
            <p class="case-blurb">${esc(of(item.blurb, lang))}</p>
            <p class="case-stack"><span class="label">${esc(t(COVERS.includes(item.slug) ? "covers" : "stack"))}</span> ${of(item.tags, lang).map(esc).join(", ")}</p>
            <p class="case-links">${live ? `<a class="u" href="${esc(live)}" rel="noopener">${esc(repo ? t("repo") : host(live))}${OUTWARD}</a>` : ""}${house ? go(t("house"), `/#tp=${item.slug}`, t("houseTo").replace("%s", item.title)) : ""}</p>
          </div>
        </article>`;
  };
  // The free house, a band under the cards: the picture from the game, his sign's words, the tea room inside.
  const yours = () => {
    const russian = lang === "en";
    return `
        <article class="case free" id="yours" aria-labelledby="yours-title">
          <figure class="shot" data-reveal>
            <img src="${esc(island(YOURS, 720))}" srcset="${esc(set(YOURS))}" sizes="(max-width: 639px) calc(100vw - 36px), (max-width: 999px) 46vw, 34vw" width="960" height="640" loading="lazy" decoding="async" alt="${esc(t("yoursAlt"))}${russian ? `. ${esc(t("inRussian"))}` : ""}">
            ${russian ? `<figcaption>${esc(t("inRussian"))}</figcaption>` : ""}
          </figure>
          <div class="case-text">
            <p class="case-num" aria-hidden="true">${two(projects.length + 1)}</p>
            <h3 class="case-title" id="yours-title">${esc(of(SIGNS.yours, lang))}</h3>
            <p class="case-one">${esc(of(ABOUT.yours, lang))}</p>
            <p class="case-blurb">${esc(t("yoursText"))}</p>
            <p class="case-links"><a class="btn btn-accent" href="${esc(telegram)}" rel="noopener">${esc(t("discuss"))}</a>${go(t("house"), "/#tp=projects", `${t("house")}: ${of(SIGNS.yours, lang)}`)}</p>
          </div>
        </article>`;
  };

  const placeHtml = (place, i) => {
    const warp = WARPS.find(({ id }) => id === place.id);
    const name = place.name ?? of(warp.name, lang), file = placePicture(place, lang);
    return `
          <li><a href="/#tp=${place.id}"><span class="ph"><img src="${esc(island(file, 480))}" srcset="${esc(set(file))}" sizes="(max-width: 639px) 42vw, (max-width: 1199px) 46vw, 23vw" width="960" height="640" loading="lazy" decoding="async" alt="${esc(of(place.alt, lang))}"><b aria-hidden="true">${two(i + 1)}</b></span><span class="pl-name pix">${block}${esc(name)}</span><span class="pl-text">${esc(of(place.text ?? warp.text, lang))}</span></a></li>`;
  };
  const pinHtml = (pin) => {
    const n = PLACES.findIndex(({ id }) => id === pin.id), place = PLACES[n];
    const name = place.name ?? of(WARPS.find(({ id }) => id === pin.id).name, lang);
    const pct = (value, total) => `${(value / total * 100).toFixed(2)}%`;
    return `
            <li class="pin ${pin.side}" style="--x:${pct(pin.x, 2400)};--y:${pct(pin.y, 1000)};--cx:${pct(pin.x + (pin.apart ?? 0) - CROP.left, CROP.width)};--cy:${pct(pin.y - CROP.top, CROP.height)}"><a href="/#tp=${pin.id}" aria-label="${esc(`${two(n + 1)} ${name}`)}"><span class="pin-n" aria-hidden="true">${two(n + 1)}</span><span class="pin-name pix" aria-hidden="true">${esc(name)}</span></a></li>`;
  };

  const jobHtml = (job) => {
    const where = links(job.live).map((href) => `<a class="u" href="${esc(href)}" rel="noopener">${esc(host(href))}</a>`).join(", ");
    const was = job.was ? ` <span class="was">${esc(t("was").replace("%s", job.was))}</span>` : "";
    return `
        <li class="job${isNow(job) ? " now" : ""}">
          <p class="job-when label">${esc(of(job.dates, lang))}</p>
          <div class="job-who">
            <h3>${esc(of(job.company, lang))}${was}</h3>
            <p>${esc(of(job.role, lang))}${where ? ` · ${where}` : ""}</p>
          </div>
          <ul class="job-what" data-clamp>${of(job.bullets, lang).map((line) => `<li>${esc(line)}</li>`).join("")}</ul>
        </li>`;
  };

  // After work: data/watchlist.json and assets/playlist.json, read on every call so that server.js shows a change at once.
  const list = titles(), watching = list.filter((item) => item.status === "watching");
  const titleOf = (item) => (lang === "ru" ? item.ru : item.en);
  const progress = (item) => [item.season && t("season").replace("%s", item.season), item.episode && t("episode").replace("%s", item.episode)].filter(Boolean).join(", ");
  const w = (key) => of(WATCH[key], lang);
  const poster = (item) => `
            <li><a href="${esc(item.link)}" rel="noopener noreferrer"><span class="poster"><img src="${esc(item.poster)}" width="150" height="225" loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="${esc(w("poster").replace("%s", titleOf(item)))}"></span><span class="w-name">${esc(titleOf(item))}</span><span class="w-meta">${esc([of(WATCH.one[item.type], lang), progress(item)].filter(Boolean).join(" · "))}</span></a></li>`;
  const row = (item) => `
                <tr data-status="${item.status}"><td><a href="${esc(item.link)}" rel="noopener noreferrer">${esc(titleOf(item))}</a>${lang === "ru" && item.en !== item.ru ? ` <span class="muted">${esc(item.en)}</span>` : ""}</td><td>${esc(of(WATCH.one[item.type], lang))}</td><td>${item.year}</td><td>${esc(w(item.status))}${progress(item) ? `, ${esc(progress(item))}` : ""}</td></tr>`;
  const playlist = tracks();
  // The newest four, each title once: two versions of one song look like a mistake in a list this short.
  const shown = playlist.tracks.filter((track, i, all) => (lang === "ru" || !cyrillic.test(track.title + track.artists)) && all.findIndex((other) => other.title.toLowerCase() === track.title.toLowerCase()) === i).slice(0, 4);
  const length = (ms) => `${Math.floor(ms / 60000)}:${two(Math.floor(ms / 1000) % 60)}`;
  const hours = (ms) => { const minutes = Math.round(ms / 60000); return t("hours").replace("%h", Math.floor(minutes / 60)).replace("%m", minutes % 60); };
  const track = (item) => `<li><img src="${esc(item.cover)}" width="72" height="72" loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="${esc(t("cover").replace("%s", item.title))}"><span><b>${esc(item.title)}</b><span>${esc(item.artists)}</span></span><time>${length(item.ms)}</time></li>`;

  const contacts = [
    ["Telegram", telegram, `@${handle(telegram)}`],
    [t("email"), portfolio.links.email, email, true],
    ["GitHub", github, handle(github)],
    [t("resumeShort"), resume, "PDF"]
  ];
  const graph = [
    person(lang),
    website,
    { "@type": "ProfilePage", "@id": `${url}#page`, url, name: t("title"), description: t("description"), inLanguage: lang, dateModified: date, isPartOf: { "@id": `${SITE}/#website` }, mainEntity: { "@id": `${SITE}/#person` } },
    ...portfolio.projects.map((item) => project(item, lang, picture(shotOf(item.slug, lang)) && `${SITE}${picture(shotOf(item.slug, lang))}`))
  ];
  // What the little script says and needs, in this page's language only.
  const said = Object.fromEntries(["local", "more", "moreLines", "allSkills", "copied", "newYear", "happy", "turning", "birthday", "days", "cover"].map((key) => [key, t(key)]));
  for (const key of ["send", "wait", "ok", "wrongTitle", "wrongComment", "limit", "slow", "offline"]) said[key] = w(key);
  const values = { WORDS: said, LANG: lang, BORN: portfolio.born };
  const script = PAGE_SCRIPT.replace(/\b(WORDS|LANG|BORN)\b/g, (name) => JSON.stringify(values[name]).replace(/</g, "\\u003c"));
  const [dayWide, nightWide] = ["hero-day-wide", "hero-night-wide"];
  const cut = (time) => `isle-${time}`;
  const doorSizes = "(max-width: 639px) calc(100vw - 36px), (max-width: 999px) 30vw, 22vw";

  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(t("title"))}</title>
  <meta name="description" content="${esc(t("description"))}">
  <link rel="canonical" href="${url}">
  <link rel="alternate" hreflang="ru" href="${SITE}${PAGE.ru}">
  <link rel="alternate" hreflang="en" href="${SITE}${PAGE.en}">
  <link rel="alternate" hreflang="x-default" href="${SITE}${PAGE.en}">
  <link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
  <link rel="preload" href="${face(lang === "ru" ? "display-cyr" : "display-latin")}" as="font" type="font/woff2" crossorigin>
  <meta name="theme-color" content="#f1ede4" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#121110" media="(prefers-color-scheme: dark)">
  <meta property="og:type" content="profile">
  <meta property="og:site_name" content="akasymov.com">
  <meta property="og:url" content="${url}">
  <meta property="og:title" content="${esc(t("title"))}">
  <meta property="og:description" content="${esc(t("description"))}">
  <meta property="og:image" content="${SITE}/assets/og.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${esc(t("islandAlt"))}">
  <meta property="og:locale" content="${lang === "ru" ? "ru_RU" : "en_US"}">
  <meta property="og:locale:alternate" content="${lang === "ru" ? "en_US" : "ru_RU"}">
  <meta property="profile:first_name" content="${esc(of(portfolio.owner, lang).split(" ")[0])}">
  <meta property="profile:last_name" content="${esc(of(portfolio.owner, lang).split(" ").slice(1).join(" "))}">
  <meta property="profile:username" content="akasymov">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image:alt" content="${esc(t("islandAlt"))}">
  ${jsonLd(graph)}
  <style>${CSS({ font, face, tex, crack })}
  </style>
  <script>${FIRST}</script>
</head>
<body>
  <div class="stage-loader"><div class="stage-block" aria-hidden="true"><i></i><i></i><i></i></div><button type="button" class="stage-skip" onclick="stageSkipped = true; thePage()">${esc(STAGE_WORDS.asList[lang])}</button></div>
  <a class="skip" href="#main">${esc(t("skip"))}</a>
  <header class="mast"><div class="wrap">
    <a class="brand" href="#top">akasymov</a>
    <nav class="mast-nav" aria-label="${esc(t("sections"))}">
      <a href="#island">${esc(t("island"))}</a><a href="#projects">${esc(t("work"))}</a><a href="#experience">${esc(t("experience"))}</a><a href="#about">${esc(t("about"))}</a><a href="#contact">${esc(t("contact"))}</a>
    </nav>
    <ul class="langs" aria-label="${esc(t("language"))}">${LANGS.map((code) => `<li><a href="${PAGE[code]}" hreflang="${code}"${code === lang ? ' aria-current="page"' : ""}>${code.toUpperCase()}</a></li>`).join("")}</ul>
    <button type="button" class="to-stage" aria-label="${esc(t("toStageLong"))}" hidden>${esc(t("toStage")).replace(/^3D(\S*)(.*)$/, "3D<span>$1$2</span>")}</button>
    ${door(t("game"))}
  </div></header>

  <main id="main">
    <section class="hero wrap" id="top" aria-labelledby="name">
      <div class="hero-main">
        <p class="kicker label"><span class="open">${esc(t("open"))}</span><span>${esc(of(portfolio.role, lang))}</span><span>${esc(t("where"))}<span class="time" data-time hidden></span></span></p>
        <div class="name-row">
          <h1 class="name" id="name"><span>${esc(first)}</span> <span>${esc(rest.join(" "))}</span></h1><a class="door" href="/" aria-label="${esc(t("doorLabel"))}"><picture><source media="(prefers-color-scheme: dark)" srcset="${esc(set("door-night"))}" sizes="${doorSizes}"><img src="${esc(island("door-day", 640))}" srcset="${esc(set("door-day"))}" sizes="${doorSizes}" width="640" height="278" fetchpriority="high" alt="${esc(t("doorAlt"))}"></picture><span class="door-label pix" aria-hidden="true">${block}${esc(t("game"))}</span></a>
        </div>
        <p class="lead">${esc(lead)}</p>
        <p class="sub">${esc(after.join(" "))}</p>
        <p class="cta"><a class="btn btn-accent" href="${esc(telegram)}" rel="noopener">${esc(t("write"))}</a><a class="u" href="${esc(resume)}">${esc(t("resume"))}</a><a class="u" href="${esc(portfolio.links.email)}">${esc(t("email"))}</a></p>
      </div>
      <p class="status label"><span>${esc(t("now").replace("%s", jobs.filter(isNow).map((job) => of(job.company, lang)).join(", ")))}</span><span data-ny hidden></span><span data-bd hidden></span></p>
      <nav class="index" aria-labelledby="index-title">
        <h2 class="label index-head" id="index-title">${esc(t("work"))}<span>${esc(count("projects", projects.length))}</span></h2>
        <ol>${projects.map(indexRow).join("")}
          <li class="yours"><a href="#yours" data-peek="${esc(island(YOURS, 480))}"><span class="ix-num">${two(projects.length + 1)}</span><span class="ix-title">${esc(of(SIGNS.yours, lang))}</span><span class="ix-one">${esc(of(ABOUT.yours, lang))}</span></a></li>
        </ol>
      </nav>
    </section>

    <section id="island" class="island" aria-labelledby="island-title">
      <div class="isle">
        <div class="stage">
          <a class="isle-door" href="/" aria-label="${esc(t("game"))}" data-cursor>
            <picture>
              <source media="(min-width: 1000px) and (prefers-color-scheme: dark)" srcset="${esc(set(nightWide))}" sizes="max(100vw, 187vh)">
              <source media="(min-width: 1000px)" srcset="${esc(set(dayWide))}" sizes="max(100vw, 187vh)">
              <source media="(prefers-color-scheme: dark)" srcset="${esc(set(cut("night")))}" sizes="100vw">
              <img src="${esc(island(cut("day"), 900))}" srcset="${esc(set(cut("day")))}" sizes="100vw" width="1334" height="1000" loading="lazy" decoding="async" alt="${esc(t("islandAlt"))}">
            </picture>
            <span class="cursor pix" aria-hidden="true">${block}${esc(t("game"))}</span>
          </a>
          <ol class="pins" aria-label="${esc(t("pins"))}">${PINS.map(pinHtml).join("")}
          </ol>
        </div>
      </div>
      <header class="isle-head wrap"><h2 id="island-title">${esc(t("islandTitle"))}</h2></header>
      <div class="wrap">
        <div class="isle-body">
          <p class="isle-copy">${esc(t("islandText"))}</p>
          ${door(t("game"), { cls: "gate big" })}
          <div class="places">
            <h3 class="label">${esc(t("places"))}</h3>
            <ol>${PLACES.map(placeHtml).join("")}
            </ol>
          </div>
        </div>
      </div>
    </section>

    <section id="projects" aria-labelledby="projects-title">
      <div class="wrap">
        <header class="sec-head big"><h2 id="projects-title">${esc(t("work"))}</h2><p class="sec-note label">${esc(count("projects", projects.length))}</p></header>
        <div class="cases">${projects.slice(0, FEATURED).map(caseHtml).join("")}
          <div class="cards">${projects.slice(FEATURED).map((item, i) => caseHtml(item, i + FEATURED)).join("")}
          </div>${yours()}
        </div>
      </div>
    </section>

    <section id="experience" aria-labelledby="experience-title">
      <div class="wrap">
        <header class="sec-head"><h2 id="experience-title">${esc(t("experience"))}</h2><p class="sec-note label">${esc(t("years"))}</p></header>
        <ol class="jobs">${jobs.map(jobHtml).join("")}
        </ol>
        ${study.map((part) => `<div class="job edu">
          <p class="job-when label">${esc(of(part.company, lang))}</p>
          <ul class="job-what">${of(part.bullets, lang).map((line) => `<li>${esc(line)}</li>`).join("")}</ul>
        </div>`).join("\n")}
      </div>
    </section>

    <section id="about" aria-labelledby="about-title">
      <div class="wrap">
        <header class="sec-head"><h2 id="about-title">${esc(t("about"))}</h2></header>
        <div class="about-grid">
          <div class="about-text">
            ${paragraphs(portfolio.about[lang]).filter((_, i) => i !== 1).map((line, i) => `<p${i ? "" : ' class="first"'}>${esc(line)}</p>`).join("\n            ")}
          </div>
          <div class="services" id="services">
            <h3 class="label">${esc(t("services"))}</h3>
            <ol>${SERVICES[lang].map((line) => `<li>${esc(line)}</li>`).join("")}</ol>
          </div>
        </div>
        <div class="skills" id="stack">
          <h3 class="label" id="skills">${esc(t("skills"))}</h3>
          <dl data-clamp>${skills(lang).map(([kind, items]) => `<div><dt>${esc(kind)}</dt><dd>${esc(items)}</dd></div>`).join("")}</dl>
        </div>
      </div>
    </section>

    <section id="watchlist" class="after" aria-labelledby="after-title">
      <div class="wrap">
        <header class="sec-head"><h2 id="after-title">${esc(t("after"))}</h2></header>
        <div class="after-grid">
          <div class="watch">
            <h3 class="label">${esc(t("watching"))}</h3>
            <ul class="posters">${watching.map(poster).join("")}
            </ul>
            <details class="whole">
              <summary>${esc(count("wholeList", list.length))}</summary>
              <table>
                <tbody>${list.map(row).join("")}
                </tbody>
              </table>
              <div class="theirs" hidden><h4>${esc(w("theirs"))}</h4><ul></ul></div>
              <form class="suggest" hidden>
                <h4>${esc(w("suggest"))}</h4>
                <label>${esc(w("name"))} <input name="title" maxlength="120" required autocomplete="off"></label>
                <label>${esc(w("comment"))} <textarea name="comment" maxlength="500" rows="2"></textarea></label>
                <p class="muted">${esc(w("why"))}</p>
                <p><button class="btn btn-ink">${esc(w("send"))}</button> <span class="said" role="status"></span></p>
              </form>
            </details>
            <p class="after-links">${go(t("cinema"), "/#tp=cinema")}</p>
          </div>
          <div class="music">
            <h3 class="label">${esc(t("music"))}</h3>
            <p class="music-text">${esc(of(WARPS.find(({ id }) => id === "playlist").text, lang))}</p>
            ${shown.length ? `<ol class="tracks" data-tracks aria-label="${esc(t("recent"))}">${shown.map(track).join("")}</ol>` : ""}
            <p class="tally label">${esc(count("tracks", playlist.count))} · ${esc(hours(playlist.ms))}</p>
            <p class="after-links"><a class="u" href="${esc(portfolio.links.music)}" rel="noopener">${esc(t("yandex"))}${OUTWARD}</a>${go(t("musicRoom"), "/#tp=playlist")}</p>
          </div>
        </div>
      </div>
    </section>

    <section id="contact" aria-labelledby="contact-title">
      <div class="wrap">
        <header class="sec-head big"><h2 id="contact-title">${esc(t("contact"))}</h2><p class="sec-note label" data-local hidden></p></header>
        <p class="contact-text">${esc(t("contactText"))}</p>
        <ul class="contacts">${contacts.map(([label, href, value, long]) => `
          <li><a href="${esc(href)}"${href.startsWith("http") ? ' rel="noopener"' : ""}><span class="label">${esc(label)}</span><span class="c-value${long ? " long" : ""}">${esc(value)}</span>${href.startsWith("http") ? OUTWARD : ARROW}</a>${long ? `<button type="button" class="copy" data-copy="${esc(value)}" hidden>${esc(t("copy"))}</button>` : ""}</li>`).join("")}
        </ul>
      </div>
    </section>
  </main>

  <footer class="wrap"><div class="foot">
    <p>${esc(of(portfolio.owner, lang))} · akasymov</p>
    <p><a class="u" href="${PAGE[other]}" hreflang="${other}">${esc(t("other"))}</a></p>
    <p><a class="u" href="/credits.html">${esc(t("credits"))}</a></p>
    ${door(t("game"))}
  </div></footer>
  <div id="stage" class="st" role="region" aria-label="${esc(t("stageLabel"))}" hidden></div>
  <script type="application/json" id="stage-data">${JSON.stringify(stageData(lang, { css: stage.css, picture, island, resume })).replace(/</g, "\\u003c")}</script>
  <script>${script}</script>
  <script type="module" src="${esc(stage.src)}" onerror="thePage()"></script>
</body>
</html>
`;
}

// The little that moves. Without it the page loses only these: the time and the two countdowns, the picture of a project
// under the pointer, the long texts cut short, the pictures opening as they come, the label over the island, the copy
// button, the newest tracks of the playlist and the watchlist's form.
const PAGE_SCRIPT = `
(() => {
  const say = WORDS, lang = LANG, born = BORN;
  const $ = (selector, root = document) => root.querySelector(selector), $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const phone = matchMedia("(max-width: 639px)").matches;

  // The time in Tashkent (UTC+5 all year), and how long until New Year and his birthday, by the same clock.
  const ZONE = 5 * 3600e3, DAY = 864e5, [BY, BM, BD] = born.split("-").map(Number);
  const two = (n) => String(Math.floor(n)).padStart(2, "0");
  const left = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 86400) + " " + say.days + " " + [s / 3600 % 24, s / 60 % 60, s % 60].map(two).join(":"); };
  const birthday = (year) => Date.UTC(year, BM - 1, BD) - ZONE;
  const put = (node, html) => { if (!node) return; node.hidden = false; if (node.innerHTML !== html) node.innerHTML = html; };
  function tick() {
    const now = Date.now(), here = new Date(now + ZONE), year = here.getUTCFullYear(), time = two(here.getUTCHours()) + ":" + two(here.getUTCMinutes());
    for (const node of $$("[data-time]")) put(node, time);
    put($("[data-local]"), say.local.replace("%s", time));
    const festive = here.getUTCMonth() === 0 && here.getUTCDate() <= 14; // the first two weeks of a year are still New Year
    put($("[data-ny]"), festive ? "<b>" + say.happy + "</b>" : say.newYear.replace("%s", year + 1) + " <b>" + left(Date.UTC(year + 1, 0, 1) - ZONE - now) + "</b>");
    const from = now < birthday(year) ? year - 1 : year, next = birthday(from + 1);
    put($("[data-bd]"), now - birthday(from) < DAY ? "<b>" + say.birthday + "</b>" : say.turning.replace("%s", from + 1 - BY) + " <b>" + left(next - now) + "</b>");
  }
  tick();
  setInterval(() => { if (!document.hidden) tick(); }, 1000);

  $$(".index li").forEach((li, i) => li.style.setProperty("--i", i));

  // A picture of the project hangs at the end of the row under the pointer, inside the index: never over the name.
  const index = $(".index");
  if (index && fine && !calm && matchMedia("(min-width: 1200px)").matches) {
    const peek = document.createElement("div"), img = document.createElement("img");
    peek.className = "peek"; peek.setAttribute("aria-hidden", "true");
    img.alt = ""; img.decoding = "async";
    document.body.append(peek); // the picture goes in with its first address
    let y = 0, shown = 0, frame = 0, row = null;
    const move = () => {
      const column = index.getBoundingClientRect(), width = Math.min(240, Math.max(160, column.width * 0.4)); // beside the words of the row
      peek.style.setProperty("--w", width + "px");
      const box = row.getBoundingClientRect(), height = width / 1.5;
      shown += (y - shown) * 0.18;
      peek.style.setProperty("--x", column.right - width + "px");
      const middle = box.top + box.height / 2 + (shown - (box.top + box.height / 2)) * 0.35;
      peek.style.setProperty("--y", Math.max(12, Math.min(innerHeight - height - 12, middle - height / 2)) + "px");
      peek.style.setProperty("--r", Math.max(-4, Math.min(4, (y - shown) * 0.08)).toFixed(2) + "deg");
      frame = Math.abs(y - shown) > 0.3 ? requestAnimationFrame(move) : 0;
    };
    index.addEventListener("pointermove", (event) => {
      const a = event.target.closest("a[data-peek]");
      if (!a) { peek.classList.remove("on"); return; }
      if (!peek.classList.contains("on")) shown = event.clientY;
      y = event.clientY; row = a;
      if (img.getAttribute("src") !== a.dataset.peek) img.src = a.dataset.peek;
      if (!img.isConnected) peek.append(img);
      peek.classList.add("on");
      if (!frame) frame = requestAnimationFrame(move);
    });
    index.addEventListener("pointerleave", () => peek.classList.remove("on"));
    addEventListener("scroll", () => peek.classList.remove("on"), { passive: true });
    index.addEventListener("pointerenter", () => { for (const a of $$("a[data-peek]", index)) new Image().src = a.dataset.peek; }, { once: true });
  }

  // The long parts are cut, with a button for the rest; every word stays in the page. The words of a project at every
  // width (a line of what it is is above them), the jobs and the skills on a phone.
  const button = (text, after, open) => {
    const more = document.createElement("button");
    more.type = "button"; more.className = "more"; more.textContent = text;
    more.addEventListener("click", () => { open(); more.remove(); after.tabIndex = -1; after.focus({ preventScroll: true }); });
    after.after(more);
  };
  // What is not shown has no height: under the stage this waits until the page is (window.thePage in the head).
  window.pageShown = () => {
    window.pageShown = null;
    for (const text of $$(".case-blurb")) {
      const stack = text.nextElementSibling;
      if (!stack?.classList.contains("case-stack")) continue;
      text.classList.add("cut");
      if (text.scrollHeight <= text.clientHeight + 2) { text.classList.remove("cut"); continue; }
      stack.hidden = true; // the stack comes with the rest of the text
      button(say.more, text, () => { text.classList.remove("cut"); stack.hidden = false; });
    }
  };
  if (!document.documentElement.classList.contains("on-stage")) window.pageShown();
  if (phone) {
    for (const list of $$(".job-what[data-clamp]")) {
      const hidden = list.children.length - 2;
      if (hidden < 1) continue;
      list.classList.add("cut-list");
      button(say.moreLines.replace("%s", hidden), list, () => list.classList.remove("cut-list"));
    }
    for (const list of $$(".skills dl[data-clamp]")) {
      list.classList.add("cut-list");
      button(say.allSkills, list, () => list.classList.remove("cut-list"));
    }
  }

  // The pictures of the work open as they come into view.
  if (!calm && "IntersectionObserver" in window) {
    document.documentElement.classList.add("reveal-on");
    const seen = new IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting) { entry.target.classList.add("seen"); seen.unobserve(entry.target); }
    }, { rootMargin: "0px 0px -10% 0px" });
    for (const node of $$("[data-reveal]")) seen.observe(node);
  }

  // Over the island a label follows the pointer: the whole picture is the door.
  const pic = $("[data-cursor]");
  if (pic && fine && !calm) {
    const label = $(".cursor", pic);
    pic.addEventListener("pointermove", (event) => {
      const box = pic.getBoundingClientRect();
      label.style.setProperty("--x", event.clientX - box.left + "px");
      label.style.setProperty("--y", event.clientY - box.top + "px");
      pic.classList.add("near");
    });
    pic.addEventListener("pointerleave", () => pic.classList.remove("near"));
  }

  // The address, copied for whoever writes from another app.
  for (const button of $$("[data-copy]")) {
    if (!navigator.clipboard) continue;
    button.hidden = false;
    const text = button.textContent;
    button.addEventListener("click", () => navigator.clipboard.writeText(button.dataset.copy).then(() => {
      button.textContent = say.copied;
      setTimeout(() => { button.textContent = text; }, 1600);
    }, () => {}));
  }

  // Whoever goes into the game is offered it first on its title screen next time (src/simple-view.js).
  document.addEventListener("click", (event) => {
    if (event.target.closest?.('a[href="/"], a[href^="/#tp="]')) try { localStorage.setItem("voxelChoice", "game"); } catch { /* private mode */ }
  });

  // The newest tracks of the playlist, as the music room has them now (worker/playlist.js); the page has those of the build.
  const tracks = $("[data-tracks]"), clean = (row) => lang === "ru" || !/[\\u0400-\\u04ff]/.test(row.title + row.artists);
  if (tracks) fetch("/api/playlist").then((answer) => (answer.ok ? answer.json() : null)).then((list) => {
    const rows = (list?.tracks ?? []).filter((row) => row && row.title && clean(row)).filter((row, i, all) => all.findIndex((other) => other.title.toLowerCase() === row.title.toLowerCase()) === i).slice(0, 4);
    if (rows.length < 4) return;
    const length = (ms) => Math.floor(ms / 60000) + ":" + two(ms / 1000 % 60);
    tracks.replaceChildren(...rows.map((row) => {
      const li = document.createElement("li"), img = document.createElement("img"), text = document.createElement("span"), name = document.createElement("b"), who = document.createElement("span"), time = document.createElement("time");
      Object.assign(img, { src: row.cover, width: 72, height: 72, loading: "lazy", alt: say.cover.replace("%s", row.title), referrerPolicy: "no-referrer" });
      name.textContent = row.title; who.textContent = row.artists; time.textContent = length(row.ms);
      text.append(name, who); li.append(img, text, time);
      return li;
    }));
  }).catch(() => {});

  // The watchlist: what visitors suggested and the owner approved, and the form (worker/watch.js answers both).
  const root = $("#watchlist"), cyrillic = /[\\u0400-\\u04ff]/;
  fetch("/api/watch/suggested").then((answer) => (answer.ok ? answer.json() : [])).then((rows) => {
    rows = (Array.isArray(rows) ? rows : []).filter((row) => lang === "ru" || !cyrillic.test(row.title));
    if (!rows.length) return;
    const list = $(".theirs ul", root);
    for (const row of rows) {
      const li = document.createElement("li"), name = document.createElement("strong");
      name.textContent = row.title;
      li.append(name);
      if (row.comment && (lang === "ru" || !cyrillic.test(row.comment))) li.append(" — " + row.comment);
      if (row.nick) { const nick = document.createElement("span"); nick.className = "muted"; nick.textContent = " · " + row.nick; li.append(nick); }
      list.append(li);
    }
    list.parentNode.hidden = false;
  }).catch(() => {});
  const form = $(".suggest", root), said = $(".said", form), send = $("button", form);
  form.hidden = false;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const title = form.elements.title.value.trim(); // form.title is the form's own title
    if (!title) { said.textContent = say.wrongTitle; return; }
    send.disabled = true; send.textContent = say.wait; said.textContent = "";
    let answer = null;
    try {
      const reply = await fetch("/api/watch/suggest", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, comment: form.elements.comment.value.trim(), lang }) });
      answer = { status: reply.status, data: await reply.json() };
    } catch {}
    send.disabled = false; send.textContent = say.send;
    if (answer?.status === 200) { form.reset(); said.textContent = say.ok; return; }
    said.textContent = { title: say.wrongTitle, comment: say.wrongComment, limit: say.limit, slow: say.slow }[answer?.data?.error] ?? say.offline;
  });
})();
`;

// ---- The watchlist (data/watchlist.json) and the playlist (assets/playlist.json), read on every call ----
const WATCH = {
  watching: { en: "Watching", ru: "Смотрю" }, planned: { en: "Planned", ru: "В планах" }, watched: { en: "Watched", ru: "Посмотрел" },
  one: { anime: { en: "Anime", ru: "Аниме" }, series: { en: "Series", ru: "Сериал" }, film: { en: "Film", ru: "Фильм" } },
  poster: { en: "Poster of %s", ru: "Постер: %s" },
  theirs: { en: "Suggested by visitors", ru: "Советуют посетители" },
  suggest: { en: "Suggest a title", ru: "Предложить тайтл" },
  name: { en: "Title", ru: "Название" }, comment: { en: "Comment, if you like", ru: "Комментарий, если хотите" },
  why: { en: "Suggestions come to me first. One shows up here only after I approve it.", ru: "Предложения сначала приходят мне. Здесь предложение появится, только если я его одобрю." },
  send: { en: "Send", ru: "Отправить" }, wait: { en: "One moment...", ru: "Секунду..." },
  // The answers of POST /api/watch/suggest (worker/watch.js), as in the game.
  ok: { en: "Thanks! I've got your suggestion.", ru: "Спасибо! Я получил ваше предложение." },
  wrongTitle: { en: "A title is needed: up to 120 characters, no links.", ru: "Нужно название: до 120 знаков, без ссылок." },
  wrongComment: { en: "The comment: up to 500 characters, no links.", ru: "Комментарий: до 500 знаков, без ссылок." },
  limit: { en: "That's enough suggestions for today. Try tomorrow.", ru: "На сегодня предложений достаточно. Попробуйте завтра." },
  slow: { en: "Too many tries, wait a minute.", ru: "Слишком часто, подождите минуту." },
  offline: { en: "The server is not answering. Try again later.", ru: "Сервер не отвечает. Попробуйте позже." }
};
const titles = () => JSON.parse(readFileSync(new URL("../data/watchlist.json", import.meta.url), "utf8"));
const tracks = () => {
  try { const list = JSON.parse(readFileSync(new URL("../assets/playlist.json", import.meta.url), "utf8")); return { count: list.count ?? list.tracks.length, ms: list.ms ?? 0, tracks: list.tracks ?? [] }; }
  catch { return { count: 0, ms: 0, tracks: [] }; }
};

// ---- For AI assistants: llms.txt (short) and llms-full.txt (everything), in English, as llmstxt.org describes ----
function llms(full, resume) {
  const lines = [
    `# ${portfolio.owner.en} — ${portfolio.role.en}`,
    "",
    `> ${portfolio.tagline.en}`,
    "",
    `This is the portfolio site of ${portfolio.owner.en} (akasymov; in Russian ${portfolio.owner.ru}), Tashkent, Uzbekistan (UTC+5). Below are his own words from the site, the kind of work he can be hired for, his projects and his jobs.`,
    "",
    ...paragraphs(portfolio.about.en).flatMap((line) => [line, ""]),
    "## Work he can be hired for",
    "",
    ...SERVICES.en.map((line) => `- ${line}`),
    "",
    "## Projects",
    "",
    ...portfolio.projects.flatMap((item) => {
      const name = item.live && !item.paused ? `[${item.title}](${item.live})` : item.title;
      const one = ABOUT[item.slug] ? `: ${of(ABOUT[item.slug], "en")}` : "";
      const head = `- ${name}${item.was ? ` (formerly ${item.was})` : ""}${one}. ${item.role.en}${item.dates ? `, ${item.dates.en}` : ""}.`;
      return full ? [head, `  ${item.blurb.en}`, `  ${COVERS.includes(item.slug) ? "What it covers" : "Stack"}: ${of(item.tags, "en").join(", ")}.`] : [head];
    }),
    "",
    "## Experience",
    "",
    ...jobs.flatMap((job) => {
      const head = `- ${of(job.company, "en")}${job.was ? ` (formerly ${job.was})` : ""}, ${job.role.en}, ${job.dates.en}. ${links(job.live).join(", ")}`;
      return full ? [head, ...job.bullets.en.map((line) => `  - ${line}`)] : [head];
    }),
    ...study.flatMap((part) => ["", `## ${of(part.company, "en")}`, "", ...part.bullets.en.map((line) => `- ${line}`)]),
    "",
    "## Stack",
    "",
    ...skills("en").map(([kind, list]) => `- ${kind}: ${list}`),
    "",
    "## Contact",
    "",
    `- Telegram: ${telegram} (@${handle(telegram)})`,
    `- Email: ${email}`,
    `- GitHub: ${github}`,
    `- Résumé (PDF): ${SITE}${resume}`,
    "",
    "## Pages",
    "",
    `- [Simple page, English](${SITE}${PAGE.en}): projects, experience, stack and contacts on one page, without the game`,
    `- [Simple page, Russian](${SITE}${PAGE.ru}): the same in Russian`,
    `- [The island](${SITE}/): the same portfolio as an island in the style of Minecraft that one walks around in the browser`,
    ...(full ? [] : ["", "## Optional", "", `- [Everything in full](${SITE}/llms-full.txt): every project description and every job with details`])
  ];
  return `${lines.join("\n")}\n`;
}

function sitemap(date) {
  const alternates = LANGS.map((code) => `\n    <xhtml:link rel="alternate" hreflang="${code}" href="${SITE}${PAGE[code]}"/>`).join("") +
    `\n    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}${PAGE.en}"/>`;
  const url = (path, extra = "") => `  <url>\n    <loc>${SITE}${path}</loc>\n    <lastmod>${date}</lastmod>${extra}\n  </url>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${[url("/"), url(PAGE.ru, alternates), url(PAGE.en, alternates), url("/resume.pdf")].join("\n")}
</urlset>
`;
}

// Every file of the simple mode, by its path in the site. The addresses differ between the source files (server.js) and
// the built site: see page().
export function simpleFiles({ font, face, tex, picture, island, resume, stage, crack, date = new Date().toISOString().slice(0, 10) }) {
  const options = { font, face, tex, picture, island, resume, date, stage, crack };
  return {
    "simple/index.html": page("ru", options),
    "en/simple/index.html": page("en", options),
    "llms.txt": llms(false, "/resume.pdf"),
    "llms-full.txt": llms(true, "/resume.pdf"),
    "sitemap.xml": sitemap(date)
  };
}

// The code of the stage (src/stage/), bundled with three.js and cut into pieces: boot is a few kilobytes and comes with the
// page, the rest only when the stage runs, a section when it is opened. models: where assets/stage/ is served.
export async function stageCode(models = "/assets/stage") {
  const { build } = await import("esbuild"), { createHash } = await import("node:crypto");
  const address = { name: "address", setup(made) { made.onLoad({ filter: /src\/stage\/models\.js$/ }, ({ path }) => ({ contents: readFileSync(path, "utf8").replace('"/assets/stage"', JSON.stringify(models)), loader: "js" })); } };
  const { outputFiles } = await build({
    bundle: true, splitting: true, format: "esm", minify: true, target: "es2022", legalComments: "eof", write: false, plugins: [address],
    entryPoints: [here("src/stage/boot.js")], outdir: here("simple/stage"), entryNames: "[name]-[hash]", chunkNames: "[name]-[hash]"
  });
  const files = Object.fromEntries(outputFiles.map(({ path, text }) => [`/simple/stage/${path.split(/[\\/]/).at(-1)}`, text]));
  const styles = readFileSync(here("src/stage/stage.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s*\n\s*/g, "\n");
  const css = `/simple/stage/stage-${createHash("sha256").update(styles).digest("hex").slice(0, 8)}.css`;
  return { src: Object.keys(files).find((name) => /\/boot-/.test(name)), css, files: { ...files, [css]: styles } };
}
// The ten stages in which a block breaks, one under the other, small enough to stand in the page.
export async function cracks() {
  const { default: sharp } = await import("sharp");
  const stages = Array.from({ length: 10 }, (_, i) => ({ input: here(`assets/minecraft/textures/block/destroy_stage_${i}.png`), left: 0, top: i * 16 }));
  const sheet = await sharp({ create: { width: 16, height: 160, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(stages).png({ compressionLevel: 9, palette: true }).toBuffer();
  return `url(data:image/png;base64,${sheet.toString("base64")})`;
}

// For the build: the pictures in the sizes the page asks for, then the files. base: where the build has put the versioned
// assets, /a/<hash>. The textures and the fonts are there already when work/build-site.mjs calls (it ships TEXTURES and
// assets/fonts/); anything missing, as in work/check-simple.mjs, is copied from assets/.
export async function writeSimpleSite(out, base) {
  const { default: sharp } = await import("sharp");
  const folder = "/simple/pictures";
  const picture = (slug, width = PROJECT_WIDTHS[0]) => (pictureSource(slug) ? `${folder}/${slug}${width === PROJECT_WIDTHS[0] ? "" : `-${width}`}.webp` : "");
  const island = (name, width) => `${folder}/${name}-${width}.webp`;
  const tex = (path) => `${base}/minecraft/textures/${path}.png`;
  const face = (name) => `${base}/fonts/${name}.woff2`;
  mkdirSync(`${out}${folder}`, { recursive: true });
  for (const file of portfolio.projects.flatMap(({ slug }) => [fileOf(slug), `${fileOf(slug)}-en`])) {
    if (!pictureSource(file)) continue;
    for (const width of [CARD_WIDTH, ...PROJECT_WIDTHS]) {
      await sharp(here(pictureSource(file))).resize({ width, height: width * 2 / 3, fit: "cover" }).webp({ quality: width > 1080 ? 74 : 78 }).toFile(`${out}${picture(file, width)}`);
    }
  }
  // The renders are webp already: a lower quality for the big ones, where the eye forgives more.
  for (const name of RENDERS) {
    for (const width of widthsOf(name)) await sharp(here(`work/simple-pictures/${name}.webp`)).resize({ width, withoutEnlargement: true }).webp({ quality: width > 1280 ? 64 : 72 }).toFile(`${out}${island(name, width)}`);
  }
  for (const [name, { from, extract }] of Object.entries(CUTS)) {
    for (const width of widthsOf(name)) await sharp(here(`work/simple-pictures/${from}.webp`)).extract(extract).resize({ width }).webp({ quality: 70 }).toFile(`${out}${island(name, width)}`);
  }
  const models = existsSync(here("assets/stage")) ? readdirSync(here("assets/stage")) : [];
  for (const [to, from] of [...models.map((name) => [`${out}${base}/stage/${name}`, here(`assets/stage/${name}`)]), ...TEXTURES.map((path) => [`${out}${tex(path)}`, here(`assets/minecraft/textures/${path}.png`)]), ...FONTS.map((name) => [`${out}${face(name)}`, here(`assets/fonts/${name}.woff2`)])]) {
    if (existsSync(to)) continue;
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(from, to);
  }
  const { files: code, ...stage } = await stageCode(`${base}/stage`);
  mkdirSync(`${out}/simple/stage`, { recursive: true });
  for (const [name, text] of Object.entries(code)) writeFileSync(`${out}${name}`, text);
  const files = simpleFiles({ font: `${base}/minecraft/font/minecraft.woff2`, face, tex, picture, island, resume: "/resume.pdf", stage, crack: await cracks() });
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(`${out}/${name}`), { recursive: true });
    writeFileSync(`${out}/${name}`, text);
  }
  return Object.keys(files);
}
