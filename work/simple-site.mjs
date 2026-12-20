// The simple mode: the portfolio as one page in Russian (/simple/) and in English (/en/simple/), for people who came for
// the facts and for search engines and AI assistants, which do not play. Also /llms.txt, /llms-full.txt and /sitemap.xml.
// Everything comes from src/portfolio.js, the one-line ABOUT of every project in src/features/signs.js, the places of
// src/places.js and the advancements of src/progress.js; the pictures of the island are renders of the game in
// work/simple-pictures/. work/build-site.mjs writes these files into dist/; server.js makes them on every request while one
// works on them.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { portfolio } from "../src/portfolio.js";
import { age } from "../src/age.js";
import { HOUSES, WARPS } from "../src/places.js";

export const SITE = "https://akasymov.com";
const PAGE = { ru: "/simple/", en: "/en/simple/" };
const LANGS = ["ru", "en"];
const here = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));

// signs.js and progress.js need a browser and cannot be imported in Node, so their plain objects are read from the text.
const literal = (file, name) => {
  const text = readFileSync(here(file), "utf8");
  const found = new RegExp(`^export const ${name} = ([[{][\\s\\S]*?^[\\]}]);`, "m").exec(text)?.[1];
  if (!found) throw new Error(`simple-site: ${name} not found in ${file}`);
  return Function(`"use strict"; return (${found});`)();
};
const ABOUT = literal("src/features/signs.js", "ABOUT");
const ADVANCEMENTS = literal("src/progress.js", "ADVANCEMENTS");

const TEXT = {
  title: { en: "Abdurakhman Kasymov — Full-Stack Engineer", ru: "Абдурахман Касымов — Full-Stack инженер" },
  description: {
    en: "Full-stack engineer from Tashkent. I build ERP systems, SaaS, mobile apps and AI assistants. Projects, experience, stack and contacts.",
    ru: "Full-stack инженер из Ташкента. Делаю ERP, SaaS, мобильные приложения и ИИ-ассистентов. Проекты, опыт, стек и контакты."
  },
  where: { en: "Tashkent, UTC+5", ru: "Ташкент, UTC+5" },
  world: { en: "Open the game", ru: "Открыть игру" },
  write: { en: "Message on Telegram", ru: "Написать в Telegram" },
  resume: { en: "Résumé (PDF)", ru: "Резюме (PDF)" },
  island: { en: "This site is also an island you can walk around.", ru: "Этот сайт — ещё и остров, по которому можно погулять." },
  islandAlt: { en: "A floating island of blocks with a tower, cherry trees and a glass dome", ru: "Летающий остров из блоков: башня, сакуры и стеклянный купол" },
  heroAlt: { en: "A snowy floating island of blocks: a red pagoda, cherry trees and a glass dome", ru: "Заснеженный летающий остров из блоков: красная пагода, сакуры и стеклянный купол" },
  skip: { en: "Skip to content", ru: "Перейти к содержанию" },
  open: { en: "Open to offers", ru: "Открыт к предложениям" }, // his own words in portfolio.about
  about: { en: "About", ru: "О себе" },
  services: { en: "What I can help with", ru: "Чем могу помочь" },
  projects: { en: "Projects", ru: "Проекты" },
  experience: { en: "Experience", ru: "Опыт" },
  stack: { en: "Skills", ru: "Навыки" },
  tags: { en: "Stack", ru: "Стек" },
  islandTitle: { en: "The island", ru: "Остров" },
  // The facts are those of the README and of src/features/tour.js.
  islandText: {
    en: "The same portfolio as a small snowy island in the browser, in the style of Minecraft. Every part of the résumé is a place: a house for each project, a minecart that rides past every job, a hall of ores for the skills, a tower with the contacts. The villagers and the guide answer questions in the chat: an AI plays them. It works on a phone too.",
    ru: "То же портфолио, только в виде маленького заснеженного острова в браузере, в стиле Minecraft. Каждая часть резюме — место: у каждого проекта свой дом, вагонетка едет мимо всех мест работы, навыки — руды в пещере, контакты — на вершине башни. Жители и проводник отвечают на вопросы в чате: их играет ИИ. С телефона тоже можно."
  },
  watchlist: { en: "Watchlist", ru: "Вотчлист" },
  contact: { en: "Contacts", ru: "Контакты" },
  contactText: { en: "For work or just to say hi, message me wherever you like.", ru: "Пишите по работе или просто так, где вам удобнее." }, // as in the game's menu
  email: { en: "Email", ru: "Почта" },
  resumeShort: { en: "Résumé", ru: "Резюме" },
  was: { en: "formerly %s", ru: "раньше %s" },
  picture: { en: "Picture of %s", ru: "Картинка проекта %s" },
  inRussian: { en: "Screenshot in Russian", ru: "Скриншот на русском" }, // shown on the English page only
  sections: { en: "Sections", ru: "Разделы" },
  language: { en: "Language", ru: "Язык" },
  other: { en: "In Russian", ru: "In English" }, // the English page shows no Cyrillic
  level: { en: "Level %s", ru: "Уровень %s" }, // the age, as the game shows it
  now: { en: "Now at %s", ru: "Сейчас: %s" },
  local: { en: "%s in Tashkent now", ru: "В Ташкенте сейчас %s" },
  paused: { en: "On hold", ru: "На паузе" },
  walk: { en: "Walk the island", ru: "Пройтись по острову" },
  walkTo: { en: "Walk the island to the house of %s", ru: "Пройтись по острову к дому %s" },
  more: { en: "Read on", ru: "Читать дальше" },
  clock: { en: "The island's clock", ru: "Часы острова" },
  advancements: { en: "Advancements", ru: "Достижения" }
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

// The picture of a project in assets/portfolio/, whatever its format; null if there is none.
export const pictureSource = (slug) => ["png", "jpg", "jpeg", "webp"].map((type) => `assets/portfolio/${slug}.${type}`)
  .find((file) => existsSync(here(file))) ?? null;
// The English page takes <slug>-en where there is one (smari-en.png, from work/build-smari-card.py). The real screenshots of
// these projects have Russian writing big enough to read and no English version, so it says so on them.
const RUSSIAN_PICTURES = ["sorevis", "smari", "kartext", "ironlab"];
const shotOf = (slug, lang) => (lang === "en" && pictureSource(`${slug}-en`) ? `${slug}-en` : slug);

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
const skills = (lang) => portfolio.skills[lang].map((line) => line.split(" — "));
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
  worksFor: jobs.filter((job) => /present/i.test(job.dates.en)).map((job) => ({ "@type": "Organization", name: of(job.company, "en"), url: links(job.live)[0] }))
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
// Textures of the game, by their path under assets/minecraft/textures. The sections wear the items of the hotbar.
const ICONS = { about: "item/name_tag", services: "item/brick", projects: "item/item_frame", experience: "item/minecart", stack: "item/diamond_pickaxe", island: "item/map", watchlist: "item/painting", contact: "item/writable_book" };
// What every ore of the hall of skills gives, in the order of portfolio.skills (ORES of work/map/68-forge.mjs).
const ORE_ITEMS = ["item/diamond", "item/lapis_lazuli", "item/raw_iron", "item/raw_gold", "item/emerald", "item/redstone", "item/coal", "item/raw_copper"];
const GROUND = "block/grass_block_snow";
const XP = ["gui/sprites/hud/experience_bar_background", "gui/sprites/hud/experience_bar_progress"];
const FRAME = (frame, done) => `gui/sprites/advancements/${frame}_frame_${done ? "obtained" : "unobtained"}`;
const itemPath = (icon) => (icon.includes("/") ? icon : `item/${icon}`);

// Places of the island, each with a picture taken there in the game (work/simple-pictures/place-<id>-<lang>.webp, or
// place-<id>.webp where no writing is in sight) and a link that opens the game there (/#tp=<id>, src/features/travel.js).
// Name and text are those of WARPS in src/places.js; Genesis is a house, not a place of /tp.
const PLACES = [
  { id: "owner", icon: "item/name_tag", alt: { en: "akasymov in a Santa hat on the snowy plaza by the New Year tree", ru: "akasymov в новогодней шапке на заснеженной площади у ёлки" } },
  { id: "projects", icon: "item/item_frame", alt: { en: "The Sorevis house with its sign, a villager and a glass case", ru: "Дом Sorevis с вывеской, житель и стеклянная витрина" } },
  { id: "mine", icon: "item/minecart", alt: { en: "A station of the mine: the Ayalito sign over a small office", ru: "Станция шахты: вывеска Ayalito над маленьким офисом" } },
  { id: "forge", icon: "item/diamond_pickaxe", alt: { en: "A hall of ores with copper lamps and boards with the skills", ru: "Зал с рудами, медными лампами и досками с навыками" } },
  { id: "genesis", icon: "item/spyglass", one: true, name: "Genesis",
    text: { en: "A simulation where people start from scratch. Its small world is under the glass dome.", ru: "Симуляция, где люди начинают с нуля. Её маленький мир — под стеклянным куполом." },
    alt: { en: "A savanna with a river under a glass dome, seen from the gallery", ru: "Саванна с рекой под стеклянным куполом, вид с галереи" } },
  { id: "tower", icon: "item/writable_book", alt: { en: "The contact room at the top of the tower: boards for Telegram, email, GitHub and the résumé", ru: "Комната контактов на вершине башни: доски Telegram, почты, GitHub и резюме" } }
];
const placePicture = (place, lang) => (place.one ? `place-${place.id}` : `place-${place.id}-${lang}`);
// Where /#tp=<id> may lead: the places of /tp that are no secret, and the doors of the projects' houses.
export const DEEP_LINKS = [...WARPS.filter((warp) => !warp.secret).map(({ id }) => id), ...HOUSES.map(({ project }) => project).filter((id) => id !== "yours")];

// Every texture the page asks for; work/build-site.mjs ships them with the game's own.
export const TEXTURES = [...new Set([...Object.values(ICONS), ...ORE_ITEMS, GROUND, ...XP, ...PLACES.map(({ icon }) => icon),
  ...["task", "goal", "challenge"].flatMap((frame) => [FRAME(frame, true), FRAME(frame, false)]), ...ADVANCEMENTS.map(({ icon }) => itemPath(icon))])];
// Every render of work/simple-pictures/ and the widths the build makes of it.
// hero-*-close: the island near, 4:3, for phones and most desktops; hero-*-wide: with the sky around it, for very wide screens.
export const RENDERS = [...["day", "night"].flatMap((time) => [`hero-${time}-wide`, `hero-${time}-close`]), ...PLACES.flatMap((place) => (place.one ? [placePicture(place)] : LANGS.map((lang) => placePicture(place, lang))))];
// A phone held sideways and other low screens, where the island is a strip: the wide render shows all of it there, and
// weighs less than the near one would at that width.
const LOW = "(max-width: 1000px) and (max-height: 500px) and (orientation: landscape)";
export const widthsOf = (name) => (name.endsWith("-wide") ? [1280, 1920, 2400] : name.endsWith("-close") ? [600, 900, 1200, 1800] : [480, 720, 960]);
const PROJECT_WIDTHS = [720, 1080]; // the pictures of the projects, 3:2

// The clock of the island and the level, in the words of src/features/signs.js and src/panels.js.
const CLOCK = {
  left: { en: "New Year %s in", ru: "До Нового %s года" },
  happy: { en: "Happy New Year", ru: "С Новым годом" },
  turning: { en: "akasymov turns %s in", ru: "До %s-летия akasymov" },
  turned: { en: "akasymov is %s today", ru: "akasymov сегодня %s" },
  zone: { en: "Tashkent time, UTC+5", ru: "по Ташкенту, UTC+5" },
  birthday: { en: "It's my birthday today!", ru: "Сегодня у меня день рождения!" },
  and: { en: " and ", ru: " и " },
  years: { en: { one: "year", other: "years" }, ru: { one: "год", few: "года", many: "лет", other: "лет" } },
  days: { en: { one: "day", other: "days" }, ru: { one: "день", few: "дня", many: "дней", other: "дней" } },
  earned: { en: "%s of %n earned in this browser.", ru: "Получено в этом браузере: %s из %n." },
  first: { en: "The first one is for stepping onto the island.", ru: "Первое дают за то, что вы зашли на остров." },
  done: { en: "Earned", ru: "Получено" }
};

// Small pictures for the contact buttons, drawn in the colour of the text.
const SVG = {
  telegram: '<path d="M21.6 3.2 2.4 10.6c-1.1.4-1.1 1.6 0 1.9l4.8 1.5 1.9 5.6c.3.8 1.2 1 1.8.4l2.7-2.6 4.9 3.6c.8.5 1.8.1 2-.8l3.1-15c.2-1.2-.9-2.1-2-1.6ZM9.7 14.3l8.6-7.5-6.8 8.9-.4 3.4-1.4-4.8Z" fill="currentColor"/>',
  email: '<path d="M3 5.5h18v13H3z M3.5 6l8.5 7 8.5-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  github: '<path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1.1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.5.4.9 1.1.9 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .3" fill="currentColor"/>',
  resume: '<path d="M6 2.5h8.5L19 7v14.5H6z M14 2.5V7h5 M9 12h7 M9 15.5h7 M9 19h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>'
};
const svg = (name) => `<svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true" focusable="false">${SVG[name]}</svg>`;

// ---- The page ----
const CSS = ({ font, tex }) => `
@font-face { font-family: "Minecraft"; src: url(${font}) format("woff2"); font-display: swap; }
:root {
  color-scheme: light dark;
  --bg: #f3f6fa; --surface: #fff; --text: #172030; --muted: #566174; --line: #dce3ed; --chip: #eaf0f7; --chip-text: #2b3648;
  --accent: #b3263a; --accent-hover: #8f1a2c; --on-accent: #fff; --gold: #8a6100; --green: #2c7a1c; --veil: 243 246 250;
  --shadow: 0 1px 2px rgb(15 23 42 / .05), 0 6px 20px rgb(15 23 42 / .07); --lift: 0 2px 6px rgb(15 23 42 / .08), 0 20px 44px rgb(15 23 42 / .16);
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #0c1220; --surface: #131b2d; --text: #e6eaf2; --muted: #a0abbe; --line: #26314a; --chip: #1c2640; --chip-text: #d6ddea;
    --accent: #ff8ea5; --accent-hover: #ffb3c2; --on-accent: #26070f; --gold: #ffd24a; --green: #80ff20; --veil: 12 18 32;
    --shadow: 0 1px 2px rgb(0 0 0 / .4), 0 8px 24px rgb(0 0 0 / .3); --lift: 0 2px 6px rgb(0 0 0 / .4), 0 22px 48px rgb(0 0 0 / .55);
  }
}
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; scroll-padding-top: 76px; scroll-behavior: smooth; }
body { margin: 0; background: var(--bg); color: var(--text); font: 17px/1.65 system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; }
a { color: var(--accent); text-underline-offset: .18em; }
a:hover { color: var(--accent-hover); }
:focus-visible { outline: 3px solid var(--accent); outline-offset: 3px; }
.wrap { max-width: 1168px; margin: 0 auto; padding: 0 24px; }
.skip { position: absolute; left: 12px; top: -80px; z-index: 30; padding: 10px 14px; background: var(--surface); color: var(--text); border: 2px solid var(--text); }
.skip:focus { top: 12px; }
/* The game's font, sharp only at multiples of 8px: for the name, the headings and what the game itself shows. */
h1, h2, .mc { font-family: "Minecraft", ui-monospace, monospace; font-weight: normal; }
.ico { flex: none; display: inline-block; width: 32px; height: 32px; background: var(--i) center / contain no-repeat; image-rendering: pixelated; }
.muted { color: var(--muted); }

/* ---- The bar that stays on top ---- */
.nav { position: sticky; top: 0; z-index: 20; background: rgb(var(--veil) / .86); -webkit-backdrop-filter: saturate(1.6) blur(12px); backdrop-filter: saturate(1.6) blur(12px); border-bottom: 1px solid var(--line); }
.nav .wrap { display: flex; align-items: center; gap: 12px; height: 60px; }
.home { display: flex; align-items: center; gap: 10px; color: var(--text); text-decoration: none; font: 16px/1 "Minecraft", ui-monospace, monospace; white-space: nowrap; }
.home:hover { color: var(--text); }
.home img { display: block; image-rendering: pixelated; }
.toc { display: flex; gap: 2px; margin: 0 0 0 auto; padding: 0; list-style: none; overflow-x: auto; scrollbar-width: none; }
.toc::-webkit-scrollbar { display: none; }
/* The page's script marks the side where links are hidden, which then fades out: a word cut short looked like a mistake. */
.toc.left, .toc.right { --l: 0px; --r: 0px; -webkit-mask-image: linear-gradient(90deg, transparent, #000 var(--l), #000 calc(100% - var(--r)), transparent); mask-image: linear-gradient(90deg, transparent, #000 var(--l), #000 calc(100% - var(--r)), transparent); }
.toc.left { --l: 24px; }
.toc.right { --r: 32px; }
.toc a, .langs a { display: block; padding: 7px 11px; border-radius: 8px; color: var(--muted); text-decoration: none; font-size: 15px; white-space: nowrap; }
.toc a:hover, .langs a:hover { color: var(--text); background: var(--chip); }
.toc a[aria-current], .langs a[aria-current] { color: var(--text); background: var(--chip); font-weight: 600; }
.langs { display: flex; gap: 2px; margin: 0; padding: 0 0 0 10px; border-left: 1px solid var(--line); list-style: none; }
.langs a { padding: 7px 9px; font-weight: 600; }

/* ---- The island and who he is ---- */
/* The words on the left on the page's own colour, the island in a box beside them that starts where the words end, with a
   soft seam: words over the picture were hard to read wherever the island reached under them. --copy is the width of the
   words; it must not be called --text, the colour of the text, which the buttons inside take for their border. */
.hero { --left: max(24px, 50% - 560px); --copy: 580px; position: relative; isolation: isolate; display: flex; align-items: center; min-height: clamp(500px, 42vw, 700px); overflow: hidden; }
.hero picture { position: absolute; top: 0; right: 0; bottom: 0; left: calc(var(--left) + var(--copy) - 40px); z-index: -1; background: #b9cfe6; }
.hero .bg { display: block; width: 100%; height: 100%; object-fit: cover; object-position: 50% 45%; }
.hero picture::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, rgb(var(--veil)) 0, rgb(var(--veil) / .6) 50px, rgb(var(--veil) / 0) 170px); }
.hero-text { width: 100%; padding-block: 56px 64px; }
.hero-text > * { max-width: var(--copy); }
.kicker { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; margin: 0 0 20px; padding: 6px 12px; background: var(--surface); border: 2px solid var(--line); font-size: 15px; color: var(--muted); }
.kicker .open { display: inline-flex; align-items: center; gap: 8px; color: var(--text); font-weight: 600; }
.kicker .open::before { content: ""; width: 8px; height: 8px; background: #3bb54a; box-shadow: 0 0 0 3px rgb(59 181 74 / .25); }
h1 { font-size: 48px; line-height: 1.15; margin: 0 0 18px; }
.lead { font-size: 20px; line-height: 1.55; margin: 0 0 30px; }
.actions { display: flex; flex-wrap: wrap; gap: 12px; margin: 0; }
/* The way into the game, with what it is beside it. */
.play { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 18px; margin: 18px 0 0; font-size: 15px; line-height: 1.45; color: var(--muted); }
.play span { flex: 1 1 200px; max-width: 300px; }
/* A row of snowy grass under the picture and over the footer. */
.ground { height: 32px; background: url(${tex(GROUND)}) 0 0 / 32px 32px repeat-x; image-rendering: pixelated; }

/* ---- Buttons: solid blocks that sink a little when pressed ---- */
.button { display: inline-flex; align-items: center; justify-content: center; gap: 10px; min-height: 48px; padding: 11px 20px; border: 2px solid var(--text); background: var(--surface); color: var(--text); font-weight: 650; font-size: 16px; line-height: 1.2; text-decoration: none; cursor: pointer; box-shadow: 0 4px 0 rgb(0 0 0 / .18); transition: transform .12s ease, box-shadow .12s ease, background-color .12s ease; }
.button:hover { color: var(--text); background: var(--chip); }
.button:active { transform: translateY(3px); box-shadow: 0 1px 0 rgb(0 0 0 / .18); }
.button.main { background: var(--accent); border-color: var(--accent); color: var(--on-accent); }
.button.main:hover { background: var(--accent-hover); border-color: var(--accent-hover); color: var(--on-accent); }
/* The one that leads into the game looks like one of the game's. */
.button.world { border-color: #000; background: #727272; color: #fff; font: 16px/1.25 "Minecraft", ui-monospace, monospace; text-shadow: 2px 2px #3f3f3f; box-shadow: inset 2px 2px #a8a8a8, inset -2px -4px #4c4c4c, 0 4px 0 rgb(0 0 0 / .25); padding: 12px 22px 14px; }
.button.world:hover { background: #7e86b8; color: #fff; box-shadow: inset 2px 2px #b8c0f0, inset -2px -4px #4e5584, 0 4px 0 rgb(0 0 0 / .25); }
.button.world:active { box-shadow: inset 2px 2px #b8c0f0, inset -2px -4px #4e5584, 0 1px 0 rgb(0 0 0 / .25); }

/* ---- Sections and cards ---- */
.section { padding-top: 96px; }
h2 { display: flex; align-items: center; gap: 14px; font-size: 32px; line-height: 1.2; margin: 0 0 28px; }
h3 { line-height: 1.3; }
.card { position: relative; background: var(--surface); border: 1px solid var(--line); border-radius: 12px; box-shadow: var(--shadow); transition: transform .25s ease, box-shadow .25s ease; }
.card[data-tilt]:hover { box-shadow: var(--lift); }
@media (hover: hover) { .card[data-tilt]:hover { transform: translateY(-4px); } }

.about { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(280px, 1fr); gap: 40px; align-items: start; }
.prose p { margin: 0 0 16px; }
.prose p:first-child { font-size: 19px; }
/* The age as the game shows it: a level and its experience bar, which fills up until the next birthday. */
.stats { padding: 24px; }
.stats .level { margin: 0 0 10px; font-size: 24px; line-height: 1.2; color: var(--green); }
.xp { position: relative; height: 10px; margin: 0 0 12px; border: 0 solid transparent; border-image: url(${tex(XP[0])}) 0 4 fill / 0 8px stretch; image-rendering: pixelated; }
.xp::after { content: ""; position: absolute; inset: 0; border: 0 solid transparent; border-image: url(${tex(XP[1])}) 0 4 fill / 0 8px stretch; image-rendering: pixelated; clip-path: inset(0 calc(100% - var(--p, 0%)) 0 0); }
.stats .age { margin: 0 0 18px; font-size: 16px; line-height: 1.5; color: var(--gold); }
.facts { margin: 0; padding: 18px 0 0; border-top: 1px solid var(--line); list-style: none; font-size: 15px; }
.facts li + li { margin-top: 6px; }

.services { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; margin: 0; padding: 0; list-style: none; }
.services li { padding: 20px 22px 20px 50px; font-size: 16px; }
.services li::before { content: ""; position: absolute; left: 22px; top: 29px; width: 10px; height: 10px; background: var(--accent); box-shadow: 3px 3px 0 rgb(0 0 0 / .15); }

.projects { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; }
.project { display: flex; flex-direction: column; overflow: hidden; }
.shot { position: relative; aspect-ratio: 3 / 2; background: var(--chip); border-bottom: 1px solid var(--line); }
.shot img { display: block; width: 100%; height: 100%; object-fit: cover; }
.shot .note { position: absolute; right: 10px; bottom: 10px; padding: 3px 9px; border-radius: 6px; background: rgb(16 20 28 / .8); color: #fff; font-size: 13px; font-weight: 600; line-height: 1.4; }
.flag { position: absolute; top: 14px; left: 14px; padding: 5px 10px 6px; background: #1d1d22; color: #ffd24a; font: 16px/1.25 "Minecraft", ui-monospace, monospace; }
.project .body { display: flex; flex-direction: column; flex: 1; padding: 22px 24px 24px; }
.project .meta { margin: 0 0 4px; font-size: 14px; font-weight: 600; color: var(--muted); }
.project h3 { margin: 0 0 6px; font-size: 24px; }
.was { font-size: 15px; font-weight: normal; color: var(--muted); }
.project .one { margin: 0 0 12px; font-size: 17px; font-weight: 600; }
.project p { margin: 0 0 14px; }
/* Cut by the page's script on phones only, so that without it the whole text shows. */
.blurb:focus { outline: none; }
.blurb.cut { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 6; line-clamp: 6; overflow: hidden; }
.more { align-self: flex-start; margin: -6px 0 14px; padding: 4px 0; border: 0; background: none; color: var(--accent); font: inherit; font-size: 15px; font-weight: 600; text-decoration: underline; text-underline-offset: .18em; cursor: pointer; }
.more:hover { color: var(--accent-hover); }
.chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 18px; padding: 0; list-style: none; }
.chips li { padding: 3px 10px; border-radius: 6px; background: var(--chip); color: var(--chip-text); font-size: 14px; line-height: 1.5; }
.go { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 22px; margin: auto 0 0 !important; font-size: 15px; font-weight: 600; }
.out::after { content: " ↗"; }
.walk { display: inline-flex; align-items: center; gap: 8px; }
.walk::before { content: ""; flex: none; width: 16px; height: 16px; background: url(/assets/favicon.svg) center / contain no-repeat; }

/* The jobs along a rail, as the minecart rides past them in the game. */
.timeline { position: relative; margin: 0; padding: 0; list-style: none; }
.timeline::before { content: ""; position: absolute; left: 197px; top: 10px; bottom: 10px; width: 10px; opacity: .8;
  background: linear-gradient(90deg, #8c9099 0 2px, transparent 2px 8px, #8c9099 8px 10px), repeating-linear-gradient(180deg, #8a6440 0 4px, transparent 4px 12px); }
.timeline > li { position: relative; display: grid; grid-template-columns: 176px minmax(0, 1fr); gap: 0 64px; padding: 0 0 36px; }
.timeline > li::before { content: ""; position: absolute; left: 192px; top: 6px; width: 20px; height: 20px; background: var(--surface); border: 4px solid var(--muted); }
.timeline > li.now::before { background: var(--green); border-color: var(--green); box-shadow: 0 0 0 5px rgb(128 255 32 / .22); }
.when { margin: 0; padding-top: 3px; text-align: right; font-size: 15px; color: var(--muted); font-variant-numeric: tabular-nums; }
.now .when { color: var(--text); font-weight: 600; }
.what h3 { margin: 0; font-size: 21px; }
.what .meta { margin: 2px 0 8px; color: var(--muted); font-size: 15px; }
.what ul, .study ul { margin: 0; padding-left: 1.15em; }
.what li + li, .study li + li { margin-top: 4px; }
.study { margin-top: 8px; padding: 22px 24px; }
.study h3 { margin: 0 0 8px; font-size: 19px; }

.skills { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
.group { padding: 20px; }
.group .ico { margin-bottom: 10px; }
.group h3 { margin: 0 0 10px; font-size: 17px; }
.group .chips { margin: 0; }

/* ---- The island ---- */
.island-text { max-width: 780px; margin: 0 0 28px; font-size: 18px; }
.tiles { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; margin: 0 0 24px; padding: 0; list-style: none; }
.tile { display: flex; flex-direction: column; overflow: hidden; }
.tile img { display: block; width: 100%; height: auto; aspect-ratio: 3 / 2; object-fit: cover; background: #2a2f3a; }
.tile-text { display: flex; flex-direction: column; gap: 6px; flex: 1; padding: 16px 18px 18px; }
.tile h3 { display: flex; align-items: center; gap: 10px; margin: 0; font: 16px/1.25 "Minecraft", ui-monospace, monospace; }
.tile p { margin: 0; font-size: 15px; color: var(--muted); }
.tile .walk { margin-top: auto; padding-top: 8px; font-size: 15px; font-weight: 600; }
.tile .walk::after { content: ""; position: absolute; inset: 0; border-radius: 12px; } /* the whole card is the link */
.island-more { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.5fr); gap: 20px; align-items: start; }
/* The clock: a board of the plaza, dark in both themes as it is in the game. */
.clock { padding: 22px 24px; background: #17181d; border-color: #000; color: #fff; }
.clock h3 { margin: 0 0 14px; font: 16px/1.25 "Minecraft", ui-monospace, monospace; color: #bfc6d4; }
.clock p { margin: 0; }
.clock .digits { margin: 4px 0 16px; font-size: 32px; line-height: 1.2; color: #ffd24a; }
.clock .green { color: #80ff20; }
.clock .zone { font-size: 16px; color: #9aa4b8; }
.advs { padding: 22px 24px; }
.advs h3 { margin: 0 0 4px; font-size: 19px; }
.advs p { margin: 0; font-size: 15px; }
.adv-grid { display: flex; flex-wrap: wrap; gap: 2px; margin: 14px 0 0; padding: 0; list-style: none; }
.adv { position: relative; width: 52px; height: 52px; background: center / 100% 100% no-repeat; image-rendering: pixelated; }
/* As on the game's screen: the icon in colour, the frame says whether it is earned. */
.adv::before { content: ""; position: absolute; inset: 10px; background: var(--i) center / contain no-repeat; image-rendering: pixelated; }
${["task", "goal", "challenge"].map((frame) => `.adv.${frame} { background-image: url(${tex(FRAME(frame, false))}); }\n.adv.${frame}.done { background-image: url(${tex(FRAME(frame, true))}); }`).join("\n")}
/* The badge is a button, so that the keyboard reaches its tooltip too; its words are the tooltip's. */
.adv button { position: absolute; inset: 0; padding: 0; border: 0; background: none; color: inherit; font: inherit; cursor: help; }
/* A tooltip as the game draws one. Hidden, it is one pixel big, as screen readers still read it: a full-size invisible one
   near the edge made the whole page wider than the window. The page's script opens one already moved inside, by left: a
   change of transform alone left the page as wide as the tooltip before the move in Chrome on phones. */
.adv .tip { position: absolute; bottom: calc(100% + 6px); left: 50%; z-index: 3; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; text-align: left; pointer-events: none; }
.adv.open .tip { width: max-content; max-width: 240px; height: auto; overflow: visible; clip-path: none; white-space: normal; padding: 8px 10px; background: rgb(16 0 16 / .94); border: 2px solid #2d0a6b; color: #fff; font-size: 14px; line-height: 1.35; left: calc(50% + var(--shift, 0px)); transform: translateX(-50%); animation: tip .12s ease-out; }
@keyframes tip { from { opacity: 0; } }
.adv .tip strong { display: block; margin-bottom: 2px; font: 16px/1.25 "Minecraft", ui-monospace, monospace; }
.adv .tip span { display: block; color: #80ff20; }
.adv.challenge .tip span { color: #e08bff; }
.adv .tip em { display: block; color: #aaa; font-style: normal; }

/* ---- The watchlist: a wall of posters ---- */
.watch-filters p { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 8px; }
.watch-filters button { padding: 6px 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); color: var(--text); font: inherit; font-size: 15px; cursor: pointer; }
.watch-filters button:hover { background: var(--chip); }
.watch-filters button[aria-pressed="true"] { border-color: var(--text); background: var(--text); color: var(--bg); }
.watch-count { font-size: 15px; }
.watch { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 22px 16px; padding: 0; list-style: none; }
.watch a { display: flex; flex-direction: column; gap: 2px; color: var(--text); text-decoration: none; font-size: 15px; line-height: 1.35; hyphens: auto; }
.watch a:hover .name { text-decoration: underline; }
.watch .poster { position: relative; display: block; aspect-ratio: 2 / 3; margin-bottom: 6px; background: var(--chip); border: 1px solid var(--line); border-radius: 8px; overflow: hidden; box-shadow: var(--shadow); transition: transform .2s ease, box-shadow .2s ease; }
@media (hover: hover) { .watch a:hover .poster { transform: translateY(-3px); box-shadow: var(--lift); } }
.watch .poster img { display: block; width: 100%; height: 100%; object-fit: cover; }
.watch .poster.bare::after { content: attr(data-type); position: absolute; inset: 0; display: grid; place-items: center; color: var(--muted); font: 16px "Minecraft", ui-monospace, monospace; }
.watch .name { font-weight: 600; overflow-wrap: break-word; hyphens: auto; }
.watch .other { color: var(--muted); font-size: 14px; }
.watch .state { font-size: 14px; font-weight: 600; }
.watch .state.watching { color: #a15c00; }
.watch .state.planned { color: #276489; }
.watch .state.watched { color: var(--green); }
@media (prefers-color-scheme: dark) { .watch .state.watching { color: #f0b85a; } .watch .state.planned { color: #7cc2ec; } }
.watch-more { margin-top: 22px; }
.watch-theirs { margin-top: 28px; }
.watch-theirs ul { margin-top: 8px; }
.watch-suggest { margin-top: 28px; max-width: 560px; }
.watch-suggest h3 { margin: 0 0 10px; }
.watch-suggest label { display: grid; gap: 4px; margin-bottom: 12px; font-size: 15px; color: var(--muted); }
.watch-suggest input, .watch-suggest textarea { padding: 9px 11px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); color: var(--text); font: inherit; resize: vertical; }
.watch-suggest .muted { font-size: 15px; }
.watch-said { margin-left: 10px; font-size: 15px; }

/* ---- Contacts ---- */
.contact-text { margin: 0 0 22px; font-size: 18px; }
.contacts { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; margin: 0 0 16px; padding: 0; list-style: none; }
.contact { display: flex; flex-direction: column; gap: 16px; height: 100%; padding: 22px; color: var(--text); text-decoration: none; }
.contact:hover { color: var(--text); }
.contact svg { color: var(--accent); }
.contact strong { display: block; font-size: 19px; }
.contact .value { display: block; color: var(--muted); font-size: 15px; overflow-wrap: anywhere; }
.contact.main { background: var(--accent); border-color: var(--accent); color: var(--on-accent); }
.contact.main:hover { color: var(--on-accent); }
.contact.main svg, .contact.main .value { color: var(--on-accent); }
.local { margin: 0; font-size: 15px; }

footer { margin-top: 104px; }
.foot { display: flex; flex-wrap: wrap; align-items: center; gap: 16px 28px; padding-block: 28px 44px; color: var(--muted); font-size: 15px; }
.foot p { margin: 0; }
.foot .world { margin-left: auto; }

@media (prefers-color-scheme: dark) {
  .hero picture { background: #14213d; }
  .ground { filter: brightness(.5) saturate(.8); }
  .kicker .open::before { background: #80ff20; box-shadow: 0 0 0 3px rgb(128 255 32 / .2); }
}
@media (max-width: 1279px) {
  .hero { --copy: 440px; min-height: 500px; }
  h1 { font-size: 40px; }
  .lead { font-size: 18px; }
}
@media (max-width: 1000px) {
  /* The picture above, the words below it; the way into the game sits on the picture, so that it is in the first screen
     of the smallest phone too. */
  .hero { display: block; min-height: 0; }
  /* A phone held sideways is low: the picture leaves room for the name under it. The width is set, or the ratio would
     narrow the picture along with its height. */
  .hero picture { position: relative; display: block; left: 0; width: 100%; aspect-ratio: 16 / 10; max-height: max(150px, 100vh - 190px); max-height: max(150px, 100svh - 190px); }
  .hero picture::after { background: linear-gradient(180deg, rgb(var(--veil) / 0) 72%, rgb(var(--veil)) 100%); }
  .hero-text { position: relative; padding-block: 8px 40px; }
  .hero-text > * { max-width: 640px; }
  .play { margin-top: 14px; }
  .play .world { position: absolute; top: -68px; left: 24px; }
  .skills { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .services { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .contacts { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .about, .island-more { grid-template-columns: minmax(0, 1fr); }
  /* Room for every section in the bar of a tablet: the favicon alone leads home. */
  .home span { display: none; }
  .toc a { padding: 7px 8px; }
}
@media (max-width: 720px) {
  body { font-size: 16px; }
  .wrap { padding: 0 18px; }
  .nav .wrap { gap: 8px; height: 54px; padding-right: 10px; }
  .toc { padding: 0 8px; }
  .toc a { padding: 6px 9px; font-size: 14px; }
  .langs { padding-left: 6px; }
  .langs a { padding: 6px 7px; font-size: 14px; }
  .hero-text { padding-block: 4px 36px; }
  .play .world { left: 18px; top: -64px; }
  .kicker { margin-bottom: 14px; padding: 5px 10px; font-size: 14px; }
  h1 { font-size: 32px; margin-bottom: 12px; }
  .lead { font-size: 17px; margin-bottom: 20px; }
  .actions .button { flex: 1 1 auto; }
  .section { padding-top: 72px; }
  h2 { font-size: 24px; gap: 12px; }
  .services, .projects, .skills, .contacts { grid-template-columns: minmax(0, 1fr); }
  .project .body { padding: 18px 18px 20px; }
  .project h3 { font-size: 22px; }
  .timeline::before { left: 5px; }
  .timeline > li { grid-template-columns: minmax(0, 1fr); padding-left: 44px; }
  .timeline > li::before { left: 0; top: 2px; }
  .when { text-align: left; padding: 0 0 2px; }
  /* The places: a row to swipe through. */
  .tiles { grid-template-columns: none; grid-auto-flow: column; grid-auto-columns: 80%; overflow-x: auto; scroll-snap-type: x mandatory; margin-inline: -18px; padding: 4px 18px 12px; scroll-padding-inline: 18px; }
  .tile { scroll-snap-align: start; }
  .clock .digits { font-size: 24px; }
  .adv { width: 46px; height: 46px; }
  .adv::before { inset: 9px; }
  .watch { grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 16px 10px; }
  .contact { flex-direction: row; align-items: center; padding: 18px; }
  .foot .world { margin-left: 0; }
}
@media ${LOW} {
  .hero .bg { object-position: 50% 35%; }
}
@media (max-width: 1000px) and (max-height: 500px) {
  .kicker { margin-bottom: 12px; }
  h1 { font-size: 32px; margin-bottom: 12px; }
}
@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
  .card, .button, .watch .poster { transition: none; }
  .adv.open .tip { animation: none; }
  .card[data-tilt]:hover, .watch a:hover .poster { transform: none; }
}
@media print {
  .nav, .hero picture, .ground, .actions, .play, .walk, #island, .watch-filters, .watch-suggest, .watch-more, footer { display: none !important; }
  body { font-size: 11pt; background: #fff; color: #000; }
  .card { box-shadow: none; }
  .section { padding-top: 24px; }
  .project, .timeline > li { break-inside: avoid; }
}`;

// font, tex(path), picture(slug, width), island(name, width), resume: addresses, which differ between the source files
// (server.js) and the built site; picture() gives "" for a project without one.
function page(lang, { font, tex, picture, island, resume, date }) {
  const t = (key) => of(TEXT[key], lang);
  const c = (key) => of(CLOCK[key], lang);
  const other = lang === "ru" ? "en" : "ru";
  const url = `${SITE}${PAGE[lang]}`;
  const sections = ["about", "projects", "experience", "stack", "island", "watchlist", "contact"];
  const named = (id) => t(id === "island" ? "islandTitle" : id);
  const icon = (path) => `<span class="ico" style="--i:url(${tex(path)})" aria-hidden="true"></span>`;
  const heading = (id) => `<h2 id="${id}-title">${icon(ICONS[id])}${esc(named(id))}</h2>`;
  const set = (name) => widthsOf(name).map((width) => `${island(name, width)} ${width}w`).join(", ");
  const now = age(); // at the time of the build; the script below keeps it going
  const current = jobs.filter((job) => /present/i.test(job.dates.en)).map((job) => of(job.company, lang));

  const projectHtml = (item) => {
    const one = ABOUT[item.slug] ? of(ABOUT[item.slug], lang) : "";
    const live = item.live && !item.paused ? item.live : "";
    const house = DEEP_LINKS.includes(item.slug);
    const file = shotOf(item.slug, lang), russian = lang === "en" && file === item.slug && RUSSIAN_PICTURES.includes(item.slug);
    const alt = t("picture").replace("%s", item.title) + (russian ? ` (${t("inRussian").toLowerCase()})` : "");
    const shot = picture(file) ? `<img src="${esc(picture(file))}" srcset="${PROJECT_WIDTHS.map((width) => `${esc(picture(file, width))} ${width}w`).join(", ")}" sizes="(max-width: 720px) 100vw, (max-width: 1168px) 50vw, 560px" width="720" height="480" loading="lazy" decoding="async" alt="${esc(alt)}">${russian ? `<span class="note" aria-hidden="true">${esc(t("inRussian"))}</span>` : ""}` : "";
    return `
        <article class="card project" id="${item.slug}" data-tilt>
          <div class="shot">${shot}${item.paused ? `<span class="flag">${esc(t("paused"))}</span>` : ""}</div>
          <div class="body">
            <p class="meta">${esc([of(item.role, lang), of(item.dates, lang)].filter(Boolean).join(" · "))}</p>
            <h3>${esc(item.title)}${item.was ? ` <span class="was">${esc(t("was").replace("%s", item.was))}</span>` : ""}</h3>
            ${one ? `<p class="one">${esc(one)}</p>` : ""}
            <p class="blurb">${esc(of(item.blurb, lang))}</p>
            <ul class="chips" aria-label="${esc(t("tags"))}">${of(item.tags, lang).map((tag) => `<li>${esc(tag)}</li>`).join("")}</ul>
            <p class="go">${live ? `<a class="out" href="${esc(live)}" rel="noopener">${esc(host(live))}</a>` : ""}${house ? `<a class="walk" href="/#tp=${item.slug}" aria-label="${esc(t("walkTo").replace("%s", item.title))}">${esc(t("walk"))}</a>` : ""}</p>
          </div>
        </article>`;
  };
  const jobHtml = (job) => {
    const was = job.was ? ` <span class="was">${esc(t("was").replace("%s", job.was))}</span>` : "";
    const where = links(job.live).map((href) => `<a href="${esc(href)}" rel="noopener">${esc(host(href))}</a>`).join(", ");
    return `
          <li${/present/i.test(job.dates.en) ? ' class="now"' : ""}>
            <p class="when">${esc(of(job.dates, lang))}</p>
            <div class="what">
              <h3>${esc(of(job.company, lang))}${was}</h3>
              <p class="meta">${esc(of(job.role, lang))}${where ? ` · ${where}` : ""}</p>
              <ul>${of(job.bullets, lang).map((line) => `<li>${esc(line)}</li>`).join("")}</ul>
            </div>
          </li>`;
  };
  const placeHtml = (place) => {
    const warp = WARPS.find(({ id }) => id === place.id);
    const name = place.name ?? of(warp.name, lang), file = placePicture(place, lang);
    return `
          <li class="card tile" data-tilt>
            <img src="${esc(island(file, 720))}" srcset="${esc(set(file))}" sizes="(max-width: 720px) 80vw, (max-width: 1000px) 46vw, 360px" width="960" height="640" loading="lazy" decoding="async" alt="${esc(of(place.alt, lang))}">
            <div class="tile-text">
              <h3>${icon(place.icon)}${esc(name)}</h3>
              <p>${esc(of(place.text ?? warp.text, lang))}</p>
              <a class="walk" href="/#tp=${place.id}" aria-label="${esc(`${t("walk")}: ${name}`)}">${esc(t("walk"))}</a>
            </div>
          </li>`;
  };
  const contacts = [
    ["telegram", "Telegram", telegram, `@${handle(telegram)}`],
    ["email", t("email"), portfolio.links.email, email],
    ["github", "GitHub", github, handle(github)],
    ["resume", t("resumeShort"), resume, "PDF"]
  ];
  const graph = [
    person(lang),
    website,
    { "@type": "ProfilePage", "@id": `${url}#page`, url, name: t("title"), description: t("description"), inLanguage: lang, dateModified: date, isPartOf: { "@id": `${SITE}/#website` }, mainEntity: { "@id": `${SITE}/#person` } },
    ...portfolio.projects.map((item) => project(item, lang, picture(shotOf(item.slug, lang)) && `${SITE}${picture(shotOf(item.slug, lang))}`))
  ];
  // What the little script says and needs, in this page's language only.
  const words = { level: t("level"), local: t("local"), more: t("more"), ...Object.fromEntries(Object.keys(CLOCK).map((key) => [key, c(key)])) };
  const advancements = ADVANCEMENTS.map(({ id, frame, icon: item, title, text }) => ({ id, frame, icon: tex(itemPath(item)), title: of(title, lang), text: of(text, lang) }));
  const [dayWide, dayClose, nightWide, nightClose] = ["day-wide", "day-close", "night-wide", "night-close"].map((name) => `hero-${name}`);
  // How wide the box of the island is: the whole width when stacked, otherwise what the words leave (see .hero in CSS).
  const closeSizes = "(max-width: 1000px) 100vw, (max-width: 1279px) calc(100vw - 424px), calc(50vw + 60px)";
  const values = { WORDS: words, LANG: lang, BORN: portfolio.born, ADVANCEMENTS: advancements };
  const script = PAGE_SCRIPT.replace(/\b(WORDS|LANG|BORN|ADVANCEMENTS)\b/g, (name) => JSON.stringify(values[name]).replace(/</g, "\\u003c"));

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
  <link rel="preload" href="${font}" as="font" type="font/woff2" crossorigin>
  <meta name="theme-color" content="#f3f6fa" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#0c1220" media="(prefers-color-scheme: dark)">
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
  <style>${CSS({ font, tex })}
  </style>
</head>
<body>
  <a class="skip" href="#main">${esc(t("skip"))}</a>
  <header class="nav">
    <nav class="wrap" aria-label="${esc(t("sections"))}">
      <a class="home" href="#top"><img src="/assets/favicon.svg" width="24" height="24" alt="akasymov"><span aria-hidden="true">akasymov</span></a>
      <ul class="toc">${sections.map((id) => `<li><a href="#${id}">${esc(named(id))}</a></li>`).join("")}</ul>
      <ul class="langs" aria-label="${esc(t("language"))}">${LANGS.map((code) => `<li><a href="${PAGE[code]}" hreflang="${code}"${code === lang ? ' aria-current="page"' : ""}>${code.toUpperCase()}</a></li>`).join("")}</ul>
    </nav>
  </header>

  <main id="main">
    <section class="hero" id="top" aria-labelledby="name">
      <picture>
        <source media="${LOW} and (prefers-color-scheme: dark)" srcset="${esc(set(nightWide))}" sizes="100vw" width="2400" height="1000">
        <source media="${LOW}" srcset="${esc(set(dayWide))}" sizes="100vw" width="2400" height="1000">
        <source media="(min-width: 2200px) and (prefers-color-scheme: dark)" srcset="${esc(set(nightWide))}" sizes="calc(50vw + 60px)" width="2400" height="1000">
        <source media="(min-width: 2200px)" srcset="${esc(set(dayWide))}" sizes="calc(50vw + 60px)" width="2400" height="1000">
        <source media="(prefers-color-scheme: dark)" srcset="${esc(set(nightClose))}" sizes="${closeSizes}">
        <img class="bg" src="${esc(island(dayClose, 1200))}" srcset="${esc(set(dayClose))}" sizes="${closeSizes}" width="1200" height="900" fetchpriority="high" alt="${esc(t("heroAlt"))}">
      </picture>
      <div class="hero-text wrap">
        <p class="kicker"><span>${esc(of(portfolio.role, lang))} · ${esc(t("where"))}</span><span class="open">${esc(t("open"))}</span></p>
        <h1 id="name">${esc(of(portfolio.owner, lang))}</h1>
        <p class="lead">${esc(of(portfolio.tagline, lang))}</p>
        <p class="actions">
          <a class="button main" href="${esc(telegram)}" rel="noopener">${esc(t("write"))}</a>
          <a class="button" href="${esc(resume)}">${esc(t("resume"))}</a>
        </p>
        <p class="play"><a class="button world" href="/">${esc(t("world"))}</a><span>${esc(t("island"))}</span></p>
      </div>
    </section>
    <div class="ground" aria-hidden="true"></div>

    <section id="about" class="section wrap" aria-labelledby="about-title">
      ${heading("about")}
      <div class="about">
        <div class="prose">
          ${paragraphs(portfolio.about[lang]).map((line) => `<p>${esc(line)}</p>`).join("\n          ")}
        </div>
        <aside class="card stats">
          <p class="level mc" data-level>${esc(t("level").replace("%s", now.years))}</p>
          <div class="xp" data-xp style="--p:${(now.progress * 100).toFixed(1)}%"></div>
          <p class="age mc" data-age hidden></p>
          <ul class="facts">
            <li>${esc(t("where"))}<span data-clock-local hidden></span></li>
            <li>${esc(t("now").replace("%s", current.join(", ")))}</li>
          </ul>
        </aside>
      </div>
    </section>

    <section id="services" class="section wrap" aria-labelledby="services-title">
      ${heading("services")}
      <ul class="services">${SERVICES[lang].map((line) => `<li class="card">${esc(line)}</li>`).join("")}</ul>
    </section>

    <section id="projects" class="section wrap" aria-labelledby="projects-title">
      ${heading("projects")}
      <div class="projects">${portfolio.projects.map(projectHtml).join("")}
      </div>
    </section>

    <section id="experience" class="section wrap" aria-labelledby="experience-title">
      ${heading("experience")}
      <ol class="timeline">${jobs.map(jobHtml).join("")}
      </ol>
      ${study.map((part) => `<div class="card study">
        <h3>${esc(of(part.company, lang))}</h3>
        <ul>${of(part.bullets, lang).map((line) => `<li>${esc(line)}</li>`).join("")}</ul>
      </div>`).join("\n")}
    </section>

    <section id="stack" class="section wrap" aria-labelledby="stack-title">
      ${heading("stack")}
      <div class="skills">${skills(lang).map(([kind, list], i) => `
        <div class="card group">${icon(ORE_ITEMS[i])}<h3>${esc(kind)}</h3><ul class="chips">${list.split(", ").map((skill) => `<li>${esc(skill)}</li>`).join("")}</ul></div>`).join("")}
      </div>
    </section>

    <section id="island" class="section wrap" aria-labelledby="island-title">
      ${heading("island")}
      <p class="island-text">${esc(t("islandText"))}</p>
      <ul class="tiles">${PLACES.map(placeHtml).join("")}
      </ul>
      <div class="island-more">
        <div class="card clock" data-clock hidden>
          <h3>${esc(t("clock"))}</h3>
          <p class="mc" data-ny-label></p>
          <p class="mc digits" data-ny></p>
          <p class="mc green" data-bd-label></p>
          <p class="mc digits" data-bd></p>
          <p class="mc zone">${esc(c("zone"))}</p>
        </div>
        <div class="card advs" data-advs hidden>
          <h3>${esc(t("advancements"))}</h3>
          <p class="muted" data-advs-count></p>
          <ul class="adv-grid" data-advs-list></ul>
        </div>
      </div>
    </section>
${watchlist(lang, heading)}
    <section id="contact" class="section wrap" aria-labelledby="contact-title">
      ${heading("contact")}
      <p class="contact-text">${esc(t("contactText"))}</p>
      <ul class="contacts">${contacts.map(([kind, label, href, value], i) => `
        <li><a class="card contact${i ? "" : " main"}" href="${esc(href)}"${href.startsWith("http") ? ' rel="noopener"' : ""} data-tilt>${svg(kind)}<span><strong>${esc(label)}</strong><span class="value">${esc(value).replace("@", "<wbr>@")}</span></span></a></li>`).join("")}
      </ul>
      <p class="local muted" data-local hidden></p>
    </section>
  </main>

  <footer>
    <div class="ground" aria-hidden="true"></div>
    <div class="foot wrap">
      <p>${esc(of(portfolio.owner, lang))} · akasymov</p>
      <p><a href="${PAGE[other]}" hreflang="${other}">${esc(t("other"))}</a></p>
      <a class="button world" href="/">${esc(t("world"))}</a>
    </div>
  </footer>
  <script>${script}</script>
</body>
</html>
`;
}

// The level and the clock of the game, by Tashkent time as in src/age.js; the visitor's advancements, kept by the game in
// this browser; which section is in view; cards that lean towards the pointer. Without it the page loses only these.
const PAGE_SCRIPT = `
(() => {
  const say = WORDS, lang = LANG, born = BORN, advancements = ADVANCEMENTS;
  const $ = (selector) => document.querySelector(selector), $$ = (selector) => [...document.querySelectorAll(selector)];
  const ZONE = 5 * 3600e3, DAY = 864e5, [BY, BM, BD] = born.split("-").map(Number);
  const rules = new Intl.PluralRules(lang), many = (n, forms) => n + " " + (forms[rules.select(n)] ?? forms.other);
  const two = (n) => String(Math.floor(n)).padStart(2, "0");
  const split = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return { days: Math.floor(s / 86400), clock: [s / 3600 % 24, s / 60 % 60, s % 60].map(two).join(":") }; };
  const left = (ms) => { const { days, clock } = split(ms); return days ? many(days, say.days) + " " + clock : clock; };
  const birthday = (year) => Date.UTC(year, BM - 1, BD) - ZONE; // midnight in Tashkent
  const put = (selector, text) => { for (const node of $$(selector)) { node.hidden = false; if (node.textContent !== text) node.textContent = text; } };
  function tick() {
    const now = Date.now(), here = new Date(now + ZONE), year = here.getUTCFullYear();
    const from = now < birthday(year) ? year - 1 : year, last = birthday(from), next = birthday(from + 1), years = from - BY, today = now - last < DAY;
    const since = split(now - last), time = two(here.getUTCHours()) + ":" + two(here.getUTCMinutes());
    put("[data-level]", say.level.replace("%s", years));
    put("[data-age]", today ? say.birthday : many(years, say.years) + ", " + many(since.days, say.days) + say.and + since.clock);
    for (const bar of $$("[data-xp]")) bar.style.setProperty("--p", ((now - last) / (next - last) * 100).toFixed(2) + "%");
    put("[data-clock-local]", " · " + time);
    put("[data-local]", say.local.replace("%s", time));
    const festive = here.getUTCMonth() === 0 && here.getUTCDate() <= 14; // the first two weeks of a year are still New Year
    put("[data-ny-label]", festive ? say.happy : say.left.replace("%s", year + 1));
    put("[data-ny]", festive ? String(year) : left(Date.UTC(year + 1, 0, 1) - ZONE - now));
    put("[data-bd-label]", today ? say.turned.replace("%s", years) : say.turning.replace("%s", years + 1));
    $("[data-bd]").hidden = today;
    if (!today) put("[data-bd]", left(next - now));
    $("[data-clock]").hidden = false;
  }
  tick();
  setInterval(() => { if (!document.hidden) tick(); }, 1000);

  // The advancements earned on the island first, the others grey, as on the game's own screen. Their pictures are asked for
  // only when the section comes near.
  let got = {};
  try { got = JSON.parse(localStorage.getItem("voxelProgress"))?.advancements ?? {}; } catch {}
  const list = $("[data-advs-list]"), earned = advancements.filter(({ id }) => got[id]);
  $("[data-advs-count]").textContent = say.earned.replace("%s", earned.length).replace("%n", advancements.length) + (earned.length ? "" : " " + say.first);
  $("[data-advs]").hidden = false;
  const badges = () => {
    for (const one of [...earned, ...advancements.filter(({ id }) => !got[id])]) {
      const li = document.createElement("li"), button = document.createElement("button"), tip = document.createElement("span");
      li.className = "adv " + one.frame + (got[one.id] ? " done" : "");
      li.style.setProperty("--i", "url(" + one.icon + ")");
      button.type = "button";
      tip.className = "tip";
      for (const [tag, text] of [["strong", one.title], ["span", one.text], ...(got[one.id] ? [["em", say.done]] : [])]) {
        const part = document.createElement(tag);
        part.textContent = text;
        tip.append(part);
      }
      button.append(tip);
      li.append(button);
      list.append(li);
    }
  };
  const near = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) { near.disconnect(); badges(); } }, { rootMargin: "800px 0px" });
  near.observe(list);
  // One tooltip at a time, on hover, on focus or on a tap; it opens already moved inside the window.
  const open = (li) => {
    for (const other of list.children) if (other !== li) other.classList.remove("open");
    if (!li || li.classList.contains("open")) return;
    const tip = li.querySelector(".tip");
    tip.style.setProperty("--shift", "0px");
    li.classList.add("open");
    const box = tip.getBoundingClientRect(), room = document.documentElement.clientWidth - 8;
    tip.style.setProperty("--shift", (box.left < 8 ? 8 - box.left : box.right > room ? room - box.right : 0) + "px");
  };
  let pointer = "", wasOpen = false;
  list.addEventListener("pointerover", (event) => { if (event.pointerType === "mouse") open(event.target.closest(".adv")); });
  list.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") open(null); });
  list.addEventListener("pointerdown", (event) => { pointer = event.pointerType; wasOpen = !!event.target.closest(".adv.open"); });
  list.addEventListener("focusin", (event) => open(event.target.closest(".adv")));
  list.addEventListener("focusout", (event) => { if (!list.contains(event.relatedTarget)) open(null); });
  list.addEventListener("keydown", (event) => { if (event.key === "Escape") open(null); });
  list.addEventListener("click", (event) => {
    const li = event.target.closest(".adv");
    if (!li || (event.detail && pointer === "mouse")) return; // the mouse has hover; detail 0 is a key
    open(event.detail ? (wasOpen ? null : li) : li.classList.contains("open") ? null : li); // a second tap closes it
  });
  document.addEventListener("pointerdown", (event) => { if (!list.contains(event.target)) open(null); }); // a tap elsewhere

  // The section in view, marked in the bar; on a phone the bar scrolls to it.
  const toc = $(".toc"), marks = new Map($$(".toc a").map((a) => [a.hash.slice(1), a]));
  const seen = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      for (const a of marks.values()) a.removeAttribute("aria-current");
      const a = marks.get(entry.target.id);
      if (!a) continue;
      a.setAttribute("aria-current", "true");
      if (toc.scrollWidth > toc.clientWidth) toc.scrollTo({ left: a.offsetLeft - toc.offsetLeft - 16, behavior: "smooth" }); // both counted from the bar
    }
  }, { rootMargin: "-40% 0px -55% 0px" });
  for (const id of marks.keys()) { const section = document.getElementById(id); if (section) seen.observe(section); }
  // Where links are hidden past an edge of the bar, that edge fades out (CSS .toc.left, .toc.right).
  const edges = () => {
    toc.classList.toggle("left", toc.scrollLeft > 1);
    toc.classList.toggle("right", toc.scrollLeft + toc.clientWidth < toc.scrollWidth - 1);
  };
  toc.addEventListener("scroll", edges, { passive: true });
  addEventListener("resize", edges);
  edges();
  document.fonts?.ready.then(edges); // the name beside the bar changes its width when the game's font comes

  // On a phone a long story of a project is cut after a few lines, with a button for the rest; the text stays in the page.
  if (matchMedia("(max-width: 720px)").matches) {
    for (const text of $$(".project .blurb")) {
      text.classList.add("cut");
      if (text.scrollHeight <= text.clientHeight + 2) { text.classList.remove("cut"); continue; }
      const more = document.createElement("button");
      more.type = "button"; more.className = "more"; more.textContent = say.more;
      more.addEventListener("click", () => { text.classList.remove("cut"); more.remove(); text.tabIndex = -1; text.focus({ preventScroll: true }); }); // the focus stays where the reader is
      text.after(more);
    }
  }

  // Cards lean a little towards the pointer.
  if (matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) {
    for (const card of $$("[data-tilt]")) {
      const most = card.classList.contains("project") ? 2.5 : 5;
      card.addEventListener("pointermove", (event) => {
        const box = card.getBoundingClientRect(), x = (event.clientX - box.left) / box.width - 0.5, y = (event.clientY - box.top) / box.height - 0.5;
        card.style.transform = "perspective(900px) rotateX(" + (-y * most).toFixed(2) + "deg) rotateY(" + (x * most).toFixed(2) + "deg) translateY(-4px)";
      });
      card.addEventListener("pointerleave", () => { card.style.transform = ""; });
    }
  }

  // Whoever goes back to the game is offered it first on the title screen (src/simple-view.js); it asks every time.
  document.addEventListener("click", (event) => {
    if (event.target.closest?.('a[href="/"], a[href^="/#tp="]')) try { localStorage.setItem("voxelChoice", "game"); } catch (error) { /* private mode */ }
  });
})();
`;

// ---- The watchlist: data/watchlist.json, read on every call so that server.js shows a change at once ----
const WATCH = {
  title: { en: "Watchlist", ru: "Вотчлист" },
  intro: { en: "Anime, series and films: what I'm watching now, what's planned and what I've watched.", ru: "Аниме, сериалы и фильмы: что смотрю сейчас, что в планах и что уже посмотрел." },
  filters: { en: "Filters", ru: "Фильтры" },
  all: { en: "All", ru: "Все" }, allTypes: { en: "All types", ru: "Все типы" },
  watching: { en: "Watching", ru: "Смотрю" }, planned: { en: "Planned", ru: "В планах" }, watched: { en: "Watched", ru: "Посмотрел" },
  anime: { en: "Anime", ru: "Аниме" }, series: { en: "Series", ru: "Сериалы" }, film: { en: "Films", ru: "Фильмы" },
  one: { anime: { en: "Anime", ru: "Аниме" }, series: { en: "Series", ru: "Сериал" }, film: { en: "Film", ru: "Фильм" } },
  season: { en: "season %s", ru: "%s сезон" }, episode: { en: "episode %s", ru: "%s серия" },
  poster: { en: "Poster of %s", ru: "Постер: %s" },
  count: { en: "Showing %s of %n", ru: "Показано: %s из %n" },
  more: { en: "Show all", ru: "Показать все" },
  none: { en: "Nothing here yet.", ru: "Здесь пока ничего." },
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
const MARK = { watching: "▶️", planned: "⏰", watched: "✅" };
const titles = () => JSON.parse(readFileSync(new URL("../data/watchlist.json", import.meta.url), "utf8"));
const SHOWN = 12; // cards before "Show all": the list is long, the page is about work

// heading(id): the h2 of a section with its icon, as the page draws it.
function watchlist(lang, heading) {
  const t = (key) => of(WATCH[key], lang);
  const list = titles();
  const state = (item) => [`${MARK[item.status]} ${t(item.status)}`, [item.season && t("season").replace("%s", item.season), item.episode && t("episode").replace("%s", item.episode)].filter(Boolean).join(", ")].filter(Boolean).join(" · ");
  const card = (item) => {
    const name = lang === "ru" ? item.ru : item.en;
    return `
          <li data-status="${item.status}" data-type="${item.type}"><a href="${esc(item.link)}" rel="noopener noreferrer">
            <span class="poster" data-type="${esc(of(WATCH.one[item.type], lang))}"><img src="${esc(item.poster)}" width="150" height="225" loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="${esc(t("poster").replace("%s", name))}"></span>
            <span class="name">${esc(name)}</span>${lang === "ru" && item.en !== item.ru ? `<span class="other">${esc(item.en)}</span>` : ""}
            <span class="state ${item.status}">${esc(state(item))}</span>
            <span class="other">${esc(of(WATCH.one[item.type], lang))} · ${item.year}</span>
          </a></li>`;
  };
  const button = (kind, id, label) => `<button type="button" data-${kind}="${id}" aria-pressed="${id === "all"}">${esc(label)}</button>`;
  // What the little script says, in this page's language only.
  const words = Object.fromEntries(["count", "more", "none", "send", "wait", "ok", "wrongTitle", "wrongComment", "limit", "slow", "offline"].map((key) => [key, t(key)]));
  return `
      <section id="watchlist" class="section wrap" aria-labelledby="watchlist-title">
        ${heading("watchlist")}
        <p>${esc(t("intro"))}</p>
        <div class="watch-filters" role="group" aria-label="${esc(t("filters"))}" hidden>
          <p>${["all", "watching", "planned", "watched"].map((id) => button("status", id, id === "all" ? t("all") : `${MARK[id]} ${t(id)}`)).join("")}</p>
          <p>${["all", "anime", "series", "film"].map((id) => button("type", id, t(id === "all" ? "allTypes" : id))).join("")}</p>
        </div>
        <p class="muted watch-count" role="status">${esc(t("count").replace("%s", list.length).replace("%n", list.length))}</p>
        <ul class="watch">${list.map(card).join("")}
        </ul>
        <p class="watch-more" hidden><button type="button" class="button">${esc(t("more"))}</button></p>
        <div class="watch-theirs" hidden>
          <h3>${esc(t("theirs"))}</h3>
          <ul></ul>
        </div>
        <form class="watch-suggest" hidden>
          <h3>${esc(t("suggest"))}</h3>
          <label>${esc(t("name"))} <input name="title" maxlength="120" required autocomplete="off"></label>
          <label>${esc(t("comment"))} <textarea name="comment" maxlength="500" rows="3"></textarea></label>
          <p class="muted">${esc(t("why"))}</p>
          <p><button class="button main">${esc(t("send"))}</button> <span class="watch-said" role="status"></span></p>
        </form>
        <script>${WATCH_SCRIPT.replace("WORDS", JSON.stringify(words).replace(/</g, "\\u003c")).replace("LANG", JSON.stringify(lang))}</script>
      </section>
`;
}

// Filters, "Show all", a poster that did not load, the visitors' titles and the form. Without it the page shows every title.
const WATCH_SCRIPT = `
(() => {
  const say = WORDS, lang = LANG, root = document.getElementById("watchlist");
  const cards = [...root.querySelectorAll(".watch > li")], count = root.querySelector(".watch-count"), more = root.querySelector(".watch-more");
  let status = "all", type = "all", all = false;
  function show() {
    const fit = cards.filter((li) => (status === "all" || li.dataset.status === status) && (type === "all" || li.dataset.type === type));
    const shown = all ? fit.length : Math.min(fit.length, ${SHOWN});
    for (const li of cards) li.hidden = true;
    fit.slice(0, shown).forEach((li) => { li.hidden = false; });
    count.textContent = fit.length ? say.count.replace("%s", shown).replace("%n", fit.length) : say.none;
    more.hidden = shown === fit.length;
  }
  root.querySelector(".watch-filters").hidden = false;
  root.querySelector(".watch-filters").addEventListener("click", (event) => {
    const pressed = event.target.closest("button");
    if (!pressed) return;
    const kind = "status" in pressed.dataset ? "status" : "type";
    if (kind === "status") status = pressed.dataset.status; else type = pressed.dataset.type;
    for (const other of root.querySelectorAll("[data-" + kind + "]")) if (other.tagName === "BUTTON") other.setAttribute("aria-pressed", String(other === pressed));
    show();
  });
  more.querySelector("button").addEventListener("click", () => { all = true; show(); });
  show();
  // A poster that did not load leaves a tile with the kind of the title.
  const bare = (img) => { img.parentNode.classList.add("bare"); img.remove(); };
  root.addEventListener("error", (event) => { if (event.target.tagName === "IMG") bare(event.target); }, true);
  for (const img of root.querySelectorAll(".poster img")) if (img.complete && !img.naturalWidth) bare(img);
  // What visitors suggested and the owner approved. The English page shows no Cyrillic.
  const cyrillic = /[\\u0400-\\u04ff]/;
  fetch("/api/watch/suggested").then((answer) => (answer.ok ? answer.json() : [])).then((rows) => {
    rows = (Array.isArray(rows) ? rows : []).filter((row) => lang === "ru" || !cyrillic.test(row.title));
    if (!rows.length) return;
    const list = root.querySelector(".watch-theirs ul");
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
  const form = root.querySelector(".watch-suggest"), said = form.querySelector(".watch-said"), send = form.querySelector("button");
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
    const error = answer?.data?.error;
    said.textContent = { title: say.wrongTitle, comment: say.wrongComment, limit: say.limit, slow: say.slow }[error] ?? say.offline;
  });
})();
`;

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
      return full ? [head, `  ${item.blurb.en}`, `  Stack: ${of(item.tags, "en").join(", ")}.`] : [head];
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
export function simpleFiles({ font, tex, picture, island, resume, date = new Date().toISOString().slice(0, 10) }) {
  const options = { font, tex, picture, island, resume, date };
  return {
    "simple/index.html": page("ru", options),
    "en/simple/index.html": page("en", options),
    "llms.txt": llms(false, "/resume.pdf"),
    "llms-full.txt": llms(true, "/resume.pdf"),
    "sitemap.xml": sitemap(date)
  };
}

// For the build: the pictures in the sizes the page asks for, then the files. base: where the build has put the versioned
// assets, /a/<hash>. The textures are there already when work/build-site.mjs calls (it ships TEXTURES); anything missing,
// as in work/check-simple.mjs, is copied from assets/minecraft/.
export async function writeSimpleSite(out, base) {
  const { default: sharp } = await import("sharp");
  const folder = "/simple/pictures";
  const picture = (slug, width = PROJECT_WIDTHS[0]) => (pictureSource(slug) ? `${folder}/${slug}${width === PROJECT_WIDTHS[0] ? "" : `-${width}`}.webp` : "");
  const island = (name, width) => `${folder}/${name}-${width}.webp`;
  const tex = (path) => `${base}/minecraft/textures/${path}.png`;
  mkdirSync(`${out}${folder}`, { recursive: true });
  for (const slug of portfolio.projects.flatMap(({ slug }) => [slug, `${slug}-en`])) {
    if (!pictureSource(slug)) continue;
    for (const width of PROJECT_WIDTHS) await sharp(here(pictureSource(slug))).resize({ width, height: width * 2 / 3, fit: "cover" }).webp({ quality: 78 }).toFile(`${out}${picture(slug, width)}`);
  }
  // The renders are webp already: a lower quality for the big hero, where the eye forgives more, keeps the first screen light.
  for (const name of RENDERS) {
    for (const width of widthsOf(name)) await sharp(here(`work/simple-pictures/${name}.webp`)).resize({ width, withoutEnlargement: true }).webp({ quality: width > 1280 ? 64 : 72 }).toFile(`${out}${island(name, width)}`);
  }
  for (const path of TEXTURES) {
    const to = `${out}${tex(path)}`;
    if (existsSync(to)) continue;
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(here(`assets/minecraft/textures/${path}.png`), to);
  }
  const files = simpleFiles({ font: `${base}/minecraft/font/minecraft.woff2`, tex, picture, island, resume: "/resume.pdf" });
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(`${out}/${name}`), { recursive: true });
    writeFileSync(`${out}/${name}`, text);
  }
  return Object.keys(files);
}
