// The simple mode: the portfolio as one plain page in Russian (/simple/) and in English (/en/simple/), for people who
// came for the facts and for search engines and AI assistants, which do not play. Also /llms.txt, /llms-full.txt and
// /sitemap.xml. Everything comes from src/portfolio.js and the one-line ABOUT of every project in src/features/signs.js.
// work/build-site.mjs writes these files into dist/; server.js makes them on every request while one works on them.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { portfolio } from "../src/portfolio.js";

export const SITE = "https://akasymov.com";
const PAGE = { ru: "/simple/", en: "/en/simple/" };
const LANGS = ["ru", "en"];

// signs.js draws on a canvas and cannot be imported in Node, so its ABOUT, a plain object, is read from the text.
const ABOUT = (() => {
  const text = readFileSync(new URL("../src/features/signs.js", import.meta.url), "utf8");
  const literal = /^export const ABOUT = (\{[\s\S]*?^\});/m.exec(text)?.[1];
  if (!literal) throw new Error("simple-site: ABOUT not found in src/features/signs.js");
  return Function(`"use strict"; return (${literal});`)();
})();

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
  about: { en: "About", ru: "О себе" },
  services: { en: "What I can help with", ru: "Чем могу помочь" },
  projects: { en: "Projects", ru: "Проекты" },
  experience: { en: "Experience", ru: "Опыт" },
  stack: { en: "Stack", ru: "Стек" },
  watchlist: { en: "Watchlist", ru: "Вотчлист" },
  contact: { en: "Contacts", ru: "Контакты" },
  contactText: { en: "For work or just to say hi, message me wherever you like.", ru: "Пишите по работе или просто так, где вам удобнее." }, // as in the game's menu
  email: { en: "Email", ru: "Почта" },
  resumeShort: { en: "Résumé", ru: "Резюме" },
  was: { en: "formerly %s", ru: "раньше %s" },
  picture: { en: "Picture of %s", ru: "Картинка проекта %s" },
  sections: { en: "Sections", ru: "Разделы" },
  language: { en: "Language", ru: "Язык" }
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
  .find((file) => existsSync(new URL(`../${file}`, import.meta.url))) ?? null;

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

// ---- The page ----
const CSS = (font) => `
@font-face { font-family: "Minecraft"; src: url(${font}) format("woff2"); font-display: swap; }
:root { color-scheme: light dark; --bg: #f6f4ef; --text: #1e1c19; --muted: #625d55; --line: #e0dbd1; --accent: #2c6b25; --tag: #ebe7df; }
@media (prefers-color-scheme: dark) { :root { --bg: #151412; --text: #ebe7e0; --muted: #a49e94; --line: #2f2c28; --accent: #93d27e; --tag: #24221f; } }
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; scroll-padding-top: 16px; }
body { margin: 0; background: var(--bg); color: var(--text); font: 17px/1.6 system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; }
a { color: var(--accent); text-underline-offset: 0.18em; }
a:focus-visible, .button:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
.wrap { max-width: 880px; margin: 0 auto; padding: 0 20px; }
/* The game's font is sharp only at multiples of 8px. */
h1, h2, .home { font-family: "Minecraft", ui-monospace, monospace; font-weight: normal; }
h1 { font-size: 40px; line-height: 1.2; margin: 6px 0 14px; }
h2 { font-size: 24px; line-height: 1.3; margin: 56px 0 20px; padding-bottom: 10px; border-bottom: 2px solid var(--line); }
h3 { font-size: 20px; line-height: 1.35; margin: 0; }
p, ul, dl { margin: 0 0 14px; }
ul { padding-left: 1.2em; }
h3 + ul { margin-top: 8px; }
.jobs + h3 { margin-top: 8px; }
.bar { display: flex; flex-wrap: wrap; gap: 8px 20px; align-items: center; padding: 18px 0; font-size: 15px; }
.home { font-size: 16px; color: var(--text); text-decoration: none; margin-right: auto; }
.toc, .langs { display: flex; gap: 16px; margin: 0; padding: 0; list-style: none; }
.toc a, .langs a { color: var(--muted); text-decoration: none; }
.toc a:hover, .langs a:hover { color: var(--text); text-decoration: underline; }
.langs [aria-current] { color: var(--text); font-weight: 700; }
.intro { display: grid; grid-template-columns: 1.15fr 1fr; gap: 36px; align-items: center; padding: 28px 0 8px; }
.kicker, .muted { color: var(--muted); }
.kicker { margin: 0; }
.lead { font-size: 19px; }
.actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 22px; }
.button { display: inline-block; padding: 11px 14px; border: 2px solid var(--text); color: var(--text); font-weight: 600; font-size: 16px; line-height: 1.2; text-decoration: none; }
.button:hover { background: var(--tag); }
.button.main { background: var(--text); color: var(--bg); }
/* The one button that leads back into the game looks like one of the game's. */
.button.world { border-color: #000; background: #727272; color: #fff; font: 16px/1.25 "Minecraft", ui-monospace, monospace; text-shadow: 2px 2px #3f3f3f; box-shadow: inset 2px 2px #a8a8a8, inset -2px -4px #4c4c4c; padding: 11px 18px 13px; }
.button.world:hover { background: #7e86b8; box-shadow: inset 2px 2px #b8c0f0, inset -2px -4px #4e5584; }
/* On a narrow screen the way back into the game is the first thing at the top; a wide one has it beside the picture. */
.bar .world { display: none; padding: 7px 12px 9px; }
figure { margin: 0; }
/* The preview picture has sky to spare at the sides; here the island gets the room. */
.island img { display: block; width: 100%; height: auto; aspect-ratio: 3 / 2; object-fit: cover; border: 2px solid var(--line); }
.island figcaption { display: flex; flex-wrap: wrap; gap: 12px 16px; align-items: center; justify-content: space-between; margin-top: 12px; font-size: 15px; color: var(--muted); }
.services li + li { margin-top: 6px; }
.project { display: grid; grid-template-columns: 240px 1fr; gap: 24px; padding: 22px 0; border-top: 1px solid var(--line); }
.project:first-of-type { border-top: 0; padding-top: 0; }
.project img { display: block; width: 100%; height: auto; aspect-ratio: 3 / 2; object-fit: cover; border: 1px solid var(--line); background: var(--tag); }
.project .one { font-size: 18px; margin: 2px 0 2px; }
.project .meta { font-size: 15px; color: var(--muted); margin-bottom: 10px; }
.was { font-size: 15px; font-weight: normal; color: var(--muted); }
.tags { display: flex; flex-wrap: wrap; gap: 6px; padding: 0; list-style: none; font-size: 14px; }
.tags li { padding: 2px 8px; background: var(--tag); }
.jobs { padding: 0; list-style: none; }
.jobs > li { padding: 18px 0; border-top: 1px solid var(--line); }
.jobs > li:first-child { border-top: 0; padding-top: 0; }
.jobs ul { margin-top: 8px; }
.stack, .contacts { display: grid; grid-template-columns: max-content 1fr; gap: 8px 24px; }
.stack dd, .contacts dd { margin: 0; }
.stack dt, .contacts dt { font-weight: 600; }
/* The watchlist: a wall of posters. */
.watch-filters p { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }
.watch-filters button { padding: 6px 10px; border: 1px solid var(--line); background: none; color: var(--text); font: inherit; font-size: 15px; cursor: pointer; }
.watch-filters button:hover { background: var(--tag); }
.watch-filters button[aria-pressed="true"] { border-color: var(--text); background: var(--text); color: var(--bg); }
.watch-filters button:focus-visible, .watch-suggest :focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
.watch-count { font-size: 15px; }
.watch { display: grid; grid-template-columns: repeat(auto-fill, minmax(128px, 1fr)); gap: 20px 14px; padding: 0; list-style: none; }
.watch a { display: flex; flex-direction: column; gap: 2px; color: var(--text); text-decoration: none; font-size: 15px; line-height: 1.35; hyphens: auto; }
.watch a:hover .name { text-decoration: underline; }
.watch .poster { position: relative; display: block; aspect-ratio: 2 / 3; margin-bottom: 6px; background: var(--tag); border: 1px solid var(--line); overflow: hidden; }
.watch .poster img { display: block; width: 100%; height: 100%; object-fit: cover; }
.watch .poster.bare::after { content: attr(data-type); position: absolute; inset: 0; display: grid; place-items: center; color: var(--muted); font: 16px "Minecraft", ui-monospace, monospace; }
.watch .name { font-weight: 600; overflow-wrap: break-word; hyphens: auto; }
.watch .other { color: var(--muted); font-size: 14px; }
.watch .state { font-size: 14px; font-weight: 600; }
.watch .state.watching { color: #a15c00; }
.watch .state.planned { color: #276489; }
.watch .state.watched { color: var(--accent); }
@media (prefers-color-scheme: dark) { .watch .state.watching { color: #f0b85a; } .watch .state.planned { color: #7cc2ec; } }
.watch-more { margin-top: 18px; }
.watch-more .button, .watch-suggest .button { cursor: pointer; font-family: inherit; }
.watch-theirs { margin-top: 28px; }
.watch-theirs ul { margin-top: 8px; }
.watch-suggest { margin-top: 28px; max-width: 560px; }
.watch-suggest h3 { margin-bottom: 10px; }
.watch-suggest label { display: grid; gap: 4px; margin-bottom: 12px; font-size: 15px; color: var(--muted); }
.watch-suggest input, .watch-suggest textarea { padding: 8px 10px; border: 1px solid var(--line); background: var(--bg); color: var(--text); font: inherit; resize: vertical; }
.watch-suggest .muted { font-size: 15px; }
.watch-said { margin-left: 10px; font-size: 15px; }
footer { margin: 64px 0 0; padding: 22px 0 40px; border-top: 2px solid var(--line); font-size: 15px; color: var(--muted); }
footer p { display: flex; flex-wrap: wrap; gap: 8px 20px; }
@media (max-width: 720px) {
  body { font-size: 16px; }
  h1 { font-size: 32px; }
  .toc { display: none; }
  .home { display: none; } /* the button leads to the same place */
  .bar .world { display: inline-block; order: -1; margin-right: auto; }
  .intro { grid-template-columns: 1fr; gap: 24px; padding-top: 12px; }
  .actions .button { flex: 1 1 auto; text-align: center; }
  .project { grid-template-columns: 1fr; gap: 14px; }
  .project img { max-width: 420px; }
  .stack, .contacts { grid-template-columns: 1fr; gap: 2px; }
  .stack dd, .contacts dd { margin-bottom: 10px; }
  .watch { grid-template-columns: repeat(auto-fill, minmax(100px, 1fr)); gap: 16px 10px; }
}
@media print {
  .bar, .actions, .island, .project img, footer, .watch-filters, .watch-suggest, .watch-more { display: none; }
  body { font-size: 11pt; background: #fff; color: #000; }
  h2 { margin-top: 24px; }
  .project, .jobs > li { break-inside: avoid; }
}`;

function page(lang, { font, picture, resume, date }) {
  const t = (key) => of(TEXT[key], lang);
  const other = lang === "ru" ? "en" : "ru";
  const url = `${SITE}${PAGE[lang]}`;
  const sections = [["about", "about"], ["projects", "projects"], ["experience", "experience"], ["stack", "stack"], ["watchlist", "watchlist"], ["contact", "contact"]];

  const projectHtml = (item) => {
    const one = ABOUT[item.slug] ? of(ABOUT[item.slug], lang) : "";
    const live = item.live && !item.paused ? item.live : "";
    const meta = [of(item.role, lang), of(item.dates, lang)].filter(Boolean).join(" · ");
    return `
      <article class="project" id="${item.slug}">
        ${picture(item.slug) ? `<img src="${esc(picture(item.slug))}" width="720" height="480" loading="lazy" decoding="async" alt="${esc(t("picture").replace("%s", item.title))}">` : "<div></div>"}
        <div>
          <h3>${esc(item.title)}${item.was ? ` <span class="was">${esc(t("was").replace("%s", item.was))}</span>` : ""}</h3>
          ${one ? `<p class="one">${esc(one)}</p>` : ""}
          <p class="meta">${esc(meta)}${live ? ` · <a href="${esc(live)}" rel="noopener">${esc(host(live))}</a>` : ""}</p>
          <p>${esc(of(item.blurb, lang))}</p>
          <ul class="tags" aria-label="${esc(t("stack"))}">${of(item.tags, lang).map((tag) => `<li>${esc(tag)}</li>`).join("")}</ul>
        </div>
      </article>`;
  };
  const jobHtml = (job) => {
    const was = job.was ? ` <span class="was">${esc(t("was").replace("%s", job.was))}</span>` : "";
    const where = links(job.live).map((href) => `<a href="${esc(href)}" rel="noopener">${esc(host(href))}</a>`).join(", ");
    return `
        <li>
          <h3>${esc(of(job.company, lang))}${was}</h3>
          <p class="muted">${esc([of(job.role, lang), of(job.dates, lang)].filter(Boolean).join(" · "))}${where ? ` · ${where}` : ""}</p>
          <ul>${of(job.bullets, lang).map((line) => `<li>${esc(line)}</li>`).join("")}</ul>
        </li>`;
  };
  const contacts = [
    ["Telegram", telegram, `@${handle(telegram)}`],
    [t("email"), portfolio.links.email, email],
    ["GitHub", github, handle(github)],
    [t("resumeShort"), resume, "PDF"]
  ];
  const graph = [
    person(lang),
    website,
    { "@type": "ProfilePage", "@id": `${url}#page`, url, name: t("title"), description: t("description"), inLanguage: lang, dateModified: date, isPartOf: { "@id": `${SITE}/#website` }, mainEntity: { "@id": `${SITE}/#person` } },
    ...portfolio.projects.map((item) => project(item, lang, picture(item.slug) && `${SITE}${picture(item.slug)}`))
  ];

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
  <meta name="theme-color" content="#2b1d13">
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
  <style>${CSS(font)}
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <nav class="bar" aria-label="${esc(t("sections"))}">
        <a class="home" href="/">akasymov.com</a>
        <ul class="toc">${sections.map(([id, key]) => `<li><a href="#${id}">${esc(t(key))}</a></li>`).join("")}</ul>
        <ul class="langs" aria-label="${esc(t("language"))}">${LANGS.map((code) => `<li><a href="${PAGE[code]}" hreflang="${code}"${code === lang ? ' aria-current="page"' : ""}>${code.toUpperCase()}</a></li>`).join("")}</ul>
        <a class="button world" href="/">${esc(t("world"))}</a>
      </nav>
      <div class="intro">
        <div>
          <p class="kicker">${esc(of(portfolio.role, lang))} · ${esc(t("where"))}</p>
          <h1>${esc(of(portfolio.owner, lang))}</h1>
          <p class="lead">${esc(of(portfolio.tagline, lang))}</p>
          <p class="actions">
            <a class="button main" href="${esc(telegram)}" rel="noopener">${esc(t("write"))}</a>
            <a class="button" href="${esc(resume)}">${esc(t("resume"))}</a>
          </p>
        </div>
        <figure class="island">
          <a href="/" tabindex="-1"><img src="/assets/og.jpg" width="1200" height="630" fetchpriority="high" alt="${esc(t("islandAlt"))}"></a>
          <figcaption><span>${esc(t("island"))}</span> <a class="button world" href="/">${esc(t("world"))}</a></figcaption>
        </figure>
      </div>
    </header>

    <main>
      <section id="about" aria-labelledby="about-title">
        <h2 id="about-title">${esc(t("about"))}</h2>
        ${paragraphs(portfolio.about[lang]).map((line) => `<p>${esc(line)}</p>`).join("\n        ")}
      </section>

      <section id="services" aria-labelledby="services-title">
        <h2 id="services-title">${esc(t("services"))}</h2>
        <ul class="services">${SERVICES[lang].map((line) => `<li>${esc(line)}</li>`).join("")}</ul>
      </section>

      <section id="projects" aria-labelledby="projects-title">
        <h2 id="projects-title">${esc(t("projects"))}</h2>${portfolio.projects.map(projectHtml).join("")}
      </section>

      <section id="experience" aria-labelledby="experience-title">
        <h2 id="experience-title">${esc(t("experience"))}</h2>
        <ol class="jobs">${jobs.map(jobHtml).join("")}
        </ol>
        ${study.map((part) => `<h3>${esc(of(part.company, lang))}</h3>
        <ul>${of(part.bullets, lang).map((line) => `<li>${esc(line)}</li>`).join("")}</ul>`).join("\n")}
      </section>

      <section id="stack" aria-labelledby="stack-title">
        <h2 id="stack-title">${esc(t("stack"))}</h2>
        <dl class="stack">${skills(lang).map(([kind, list]) => `<dt>${esc(kind)}</dt><dd>${esc(list)}</dd>`).join("")}</dl>
      </section>
${watchlist(lang)}
      <section id="contact" aria-labelledby="contact-title">
        <h2 id="contact-title">${esc(t("contact"))}</h2>
        <p>${esc(t("contactText"))}</p>
        <dl class="contacts">${contacts.map(([kind, href, label]) => `<dt>${esc(kind)}</dt><dd><a href="${esc(href)}"${href.startsWith("http") ? ' rel="noopener"' : ""}>${esc(label)}</a></dd>`).join("")}</dl>
      </section>
    </main>

    <footer>
      <p><span>${esc(of(portfolio.owner, lang))}</span><a href="/">${esc(t("world"))}</a><a href="${PAGE[other]}" hreflang="${other}">${other.toUpperCase()}</a></p>
    </footer>
  </div>
  <script>
    // Whoever goes back to the game is offered it first on the title screen (src/simple-view.js); it asks every time.
    document.addEventListener("click", function (event) {
      if (event.target.closest && event.target.closest('a[href="/"]')) try { localStorage.setItem("voxelChoice", "game"); } catch (error) { /* private mode */ }
    });
  </script>
</body>
</html>
`;
}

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

function watchlist(lang) {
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
      <section id="watchlist" aria-labelledby="watchlist-title">
        <h2 id="watchlist-title">${esc(t("title"))}</h2>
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

// Every file of the simple mode, by its path in the site. font, picture(slug), resume: addresses, which differ
// between the source files (server.js) and the built site; picture() gives "" for a project without one.
export function simpleFiles({ font, picture, resume, date = new Date().toISOString().slice(0, 10) }) {
  const options = { font, picture, resume, date };
  return {
    "simple/index.html": page("ru", options),
    "en/simple/index.html": page("en", options),
    "llms.txt": llms(false, "/resume.pdf"),
    "llms-full.txt": llms(true, "/resume.pdf"),
    "sitemap.xml": sitemap(date)
  };
}

// For the build: small pictures of the projects (the big ones are for the game's panels), then the files.
// base: where the build has put the versioned assets, /a/<hash>.
export async function writeSimpleSite(out, base) {
  const { default: sharp } = await import("sharp");
  const picture = (slug) => (pictureSource(slug) ? `/simple/pictures/${slug}.webp` : "");
  mkdirSync(`${out}/simple/pictures`, { recursive: true });
  for (const { slug } of portfolio.projects) {
    if (picture(slug)) await sharp(pictureSource(slug)).resize({ width: 720, height: 480, fit: "cover" }).webp({ quality: 78 }).toFile(`${out}${picture(slug)}`);
  }
  const files = simpleFiles({ font: `${base}/minecraft/font/minecraft.woff2`, picture, resume: "/resume.pdf" });
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(`${out}/${name}`), { recursive: true });
    writeFileSync(`${out}/${name}`, text);
  }
  return Object.keys(files);
}
