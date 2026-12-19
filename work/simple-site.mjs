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
  world: { en: "Open the island", ru: "Открыть мир" },
  write: { en: "Message on Telegram", ru: "Написать в Telegram" },
  resume: { en: "Résumé (PDF)", ru: "Резюме (PDF)" },
  island: { en: "This site is also an island you can walk around.", ru: "Этот сайт — ещё и остров, по которому можно погулять." },
  islandAlt: { en: "A floating island of blocks with a tower, cherry trees and a glass dome", ru: "Летающий остров из блоков: башня, сакуры и стеклянный купол" },
  about: { en: "About", ru: "О себе" },
  services: { en: "What I can help with", ru: "Чем могу помочь" },
  projects: { en: "Projects", ru: "Проекты" },
  experience: { en: "Experience", ru: "Опыт" },
  stack: { en: "Stack", ru: "Стек" },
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
footer { margin: 64px 0 0; padding: 22px 0 40px; border-top: 2px solid var(--line); font-size: 15px; color: var(--muted); }
footer p { display: flex; flex-wrap: wrap; gap: 8px 20px; }
@media (max-width: 720px) {
  body { font-size: 16px; }
  h1 { font-size: 32px; }
  .toc { display: none; }
  .intro { grid-template-columns: 1fr; gap: 24px; padding-top: 12px; }
  .actions .button { flex: 1 1 auto; text-align: center; }
  .project { grid-template-columns: 1fr; gap: 14px; }
  .project img { max-width: 420px; }
  .stack, .contacts { grid-template-columns: 1fr; gap: 2px; }
  .stack dd, .contacts dd { margin-bottom: 10px; }
}
@media print {
  .bar, .actions, .island, .project img, footer { display: none; }
  body { font-size: 11pt; background: #fff; color: #000; }
  h2 { margin-top: 24px; }
  .project, .jobs > li { break-inside: avoid; }
}`;

function page(lang, { font, picture, resume, date }) {
  const t = (key) => of(TEXT[key], lang);
  const other = lang === "ru" ? "en" : "ru";
  const url = `${SITE}${PAGE[lang]}`;
  const sections = [["about", "about"], ["projects", "projects"], ["experience", "experience"], ["stack", "stack"], ["contact", "contact"]];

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
</body>
</html>
`;
}

// ---- The watchlist: the spot is kept right before the contacts; its part of the site fills it from data/watchlist.json ----
function watchlist(lang) { // lang: for the texts it will have
  return `
      <!-- watchlist: filled from data/watchlist.json by its own part of the site -->
      <section id="watchlist" hidden></section>
`;
}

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
