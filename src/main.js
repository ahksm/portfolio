import * as THREE from "three";
import { PointerLockControls } from "../node_modules/three/examples/jsm/controls/PointerLockControls.js";
import { AudioEngine } from "./audio.js";
import { loadMinecraftFont } from "./font.js";
import { createModelBaker } from "./blockmodels.js";
import { createWorld, sortFarToNear, image } from "./world.js";
import { blockMaterial, createSky, cutoutDepthMaterial, light } from "./sky.js";
import { createPostFx } from "./postfx.js";
import { onChange, setSetting, settings } from "./settings.js";

// Bump this whenever shipping changes; check the console to confirm a fresh load.
console.log("[voxel] build 38 — lanterns raised, link buttons = label + arrow-square sized to text");

const canvas = document.querySelector("#world");
const startScreen = document.querySelector("#start-screen");
const playButton = document.querySelector("#play-button");
const helpModal = document.querySelector("#help-modal");
const closeHelp = document.querySelector("#close-help");
const bookModal = document.querySelector("#book-modal");
const bookHeading = document.querySelector("#book-heading");
const bookBody = document.querySelector("#book-body");
const bookPrev = document.querySelector("#book-prev");
const bookNext = document.querySelector("#book-next");
const bookPageNo = document.querySelector("#book-pageno");
const bookLinks = document.querySelector("#book-links");
const bookDone = document.querySelector("#book-done");
const hotbar = document.querySelector("#hotbar");
const toast = document.querySelector("#toast");
const crosshairEl = document.querySelector("#crosshair");
const tutorialEl = document.querySelector("#tutorial");
const advancementEl = document.querySelector("#advancement");

// Onboarding guideline steps. Each completes on a detected action and pops a
// Minecraft-style advancement toast. (Declared up here to avoid a TDZ — the
// keydown/travel handlers touch `tut` at runtime.)
const TUTORIAL_STEPS = [
  { id: "move", html: { en: 'Move with <span class="key">W</span><span class="key">A</span><span class="key">S</span><span class="key">D</span>', ru: 'Двигайтесь на <span class="key">W</span><span class="key">A</span><span class="key">S</span><span class="key">D</span>' }, title: "Getting Around", icon: "leather_boots" },
  { id: "look", html: { en: 'Move your <b>mouse</b> to look around', ru: 'Двигайте <b>мышью</b>, чтобы осмотреться' }, title: "Take It All In", icon: "ender_eye" },
  { id: "jump", html: { en: 'Press <span class="key">Space</span> to jump', ru: 'Нажмите <span class="key">Space</span>, чтобы прыгнуть' }, title: "Hop To It", icon: "rabbit_foot" },
  { id: "travel", html: { en: 'Look at a glowing <b>lantern</b> and click to read it', ru: 'Посмотрите на <b>фонарь</b> и нажмите, чтобы открыть' }, title: "Following the Lights", icon: "ender_eye" },
  { id: "music", html: { en: 'Press <span class="key">M</span> to toggle music', ru: 'Нажмите <span class="key">M</span> для музыки' }, title: "Feel The Beat", icon: "music_disc_13" },
  { id: "help", html: { en: 'Press <span class="key">H</span> any time for help', ru: 'Нажмите <span class="key">H</span> для помощи' }, title: "Good To Know", icon: "knowledge_book" }
];
let tutStep = -1;
let advTimer = 0;
const tut = { moveDist: 0, lastX: null, lastZ: null, lookDir: null, jumped: false, traveled: false, music: false, help: false };

// Book GUI paging state.
let bookPages = [];
let bookIndex = 0;

const WORLD_LIMIT = 12;
const PLAYER_EYE_HEIGHT = 1.62;
const PLAYER_HALF = 0.3; // half player width (0.6 wide, like Minecraft)
const PLAYER_HEIGHT = 1.8;
const MAX_BUILD_HEIGHT = 7;
const REACH = 6;
const FULL_CUBE = [[-0.5, -0.5, -0.5, 0.5, 0.5, 0.5]];

const MC_ASSETS = "./assets/minecraft";
const BLOCK_TEXTURE_BASE = `${MC_ASSETS}/textures/block`;
const ITEM_TEXTURE_BASE = `${MC_ASSETS}/textures/item`;
const GUI_TEXTURE_BASE = `${MC_ASSETS}/textures/gui`;

// Hotbar = the control bar. The right-hand slots are the controls that used to
// be corner buttons: Music, Help, Day/Night, Language. (Lanterns are the nav.)
const NAV = new Array(9).fill(null);
NAV[5] = { label: "Music", icon: "music_disc_13", action: () => toggleSound() };
NAV[6] = { label: "Help", icon: "knowledge_book", action: () => openHelp() };
NAV[7] = { label: "Day / Night", glyph: () => (isNight ? "☾" : "☀"), action: () => toggleDay() };
NAV[8] = { label: "Language", glyph: () => (lang === "en" ? "RU" : "EN"), action: () => toggleLanguage() };

// Representative block-face texture used as each hotbar slot icon.
const blockIconTexture = {
  grass: "grass_block_side.png",
  dirt: "dirt.png",
  stone: "stone.png",
  cobblestone: "cobblestone.png",
  stone_bricks: "stone_bricks.png",
  oak_planks: "oak_planks.png",
  wood: "oak_log.png",
  glass: "glass.png",
  quartz: "quartz_block_side.png",
  sandstone: "sandstone.png",
  glow: "glowstone.png",
  sea_lantern: "sea_lantern.png",
  redstone: "redstone_block.png",
  leaves: "oak_leaves.png"
};

// ---- Portfolio content (edit this to make the site yours) ----
// Biome tint colors as normalized RGB (Minecraft applies these to tintindex faces).
const rgb = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
// Brighter tint so the grayscale grass top renders to the same green as the
// baked fringe on grass_block_side (≈ #6c8e3f), so top and sides match.
const GRASS_TINT = rgb(0xbcf76d);
const FOLIAGE_TINT = rgb(0x77ab2f);

// Maps each in-game block type to its real Minecraft model (or a synthetic cube
// for fluids/portal) plus render options baked by src/blockmodels.js.
const BLOCK_MODELS = {
  grass: { model: "block/grass_block", tint: GRASS_TINT, firstElementOnly: true },
  dirt: { model: "block/dirt" },
  stone: { model: "block/stone" },
  cobblestone: { model: "block/cobblestone" },
  mossy_cobblestone: { model: "block/mossy_cobblestone" },
  stone_bricks: { model: "block/stone_bricks" },
  mossy_stone_bricks: { model: "block/mossy_stone_bricks" },
  cracked_stone_bricks: { model: "block/cracked_stone_bricks" },
  smooth_stone: { model: "block/smooth_stone" },
  sand: { model: "block/sand" },
  sandstone: { model: "block/sandstone" },
  gravel: { model: "block/gravel" },
  bricks: { model: "block/bricks" },
  plank: { model: "block/oak_planks" },
  oak_planks: { model: "block/oak_planks" },
  spruce_planks: { model: "block/spruce_planks" },
  wood: { model: "block/oak_log" },
  oak_log: { model: "block/oak_log" },
  spruce_log: { model: "block/spruce_log" },
  leaves: { model: "block/oak_leaves", tint: FOLIAGE_TINT, cutout: true },
  glass: { model: "block/glass", cutout: true },
  white_glass: { model: "block/white_stained_glass", transparent: true, opacity: 0.62 },
  lblue_glass: { model: "block/light_blue_stained_glass", transparent: true, opacity: 0.62 },
  blue_glass: { model: "block/blue_stained_glass", transparent: true, opacity: 0.62 },
  quartz: { model: "block/quartz_block" },
  bookshelf: { model: "block/bookshelf" },
  crafting_table: { model: "block/crafting_table" },
  lectern_block: { model: "block/lectern" },
  bedrock: { model: "block/bedrock" },
  glow: { model: "block/glowstone", emissive: true },
  glowstone: { model: "block/glowstone", emissive: true },
  sea_lantern: { model: "block/sea_lantern", emissive: true },
  shroomlight: { model: "block/shroomlight", emissive: true },
  lampOff: { model: "block/redstone_lamp" },
  lampOn: { model: "block/redstone_lamp", emissive: true },
  iron_block: { model: "block/iron_block" },
  gold_block: { model: "block/gold_block" },
  diamond_block: { model: "block/diamond_block" },
  emerald_block: { model: "block/emerald_block" },
  lapis_block: { model: "block/lapis_block" },
  redstone: { model: "block/redstone_block" },
  redstone_block: { model: "block/redstone_block" },
  circuit: { model: "block/redstone_block" },
  piston: { model: "block/piston", fallbackTexture: "block/piston_side" },
  lever: { model: "block/lever", fallbackTexture: "block/lever" },
  netherrack: { model: "block/netherrack" },
  nether_bricks: { model: "block/nether_bricks" },
  soul_sand: { model: "block/soul_sand" },
  soul_soil: { model: "block/soul_soil" },
  magma: { model: "block/magma_block", emissive: true, fallbackTexture: "block/magma" },
  obsidian: { model: "block/obsidian" },
  crying_obsidian: { model: "block/crying_obsidian", emissive: true },
  nether_portal: { model: "block/nether_portal_ns", transparent: true, opacity: 0.8, emissive: true, fallbackTexture: "block/nether_portal" },
  water: { cube: "block/water_still", tint: rgb(0x3f76e4), transparent: true, opacity: 0.78 },

  // ---- Japanese-style palette (sky-islands rebuild) ----
  dark_oak_planks: { model: "block/dark_oak_planks" },
  dark_oak_log: { model: "block/dark_oak_log" },
  cherry_planks: { model: "block/cherry_planks" },
  cherry_log: { model: "block/cherry_log" },
  cherry_leaves: { model: "block/cherry_leaves", cutout: true }, // already pink, no biome tint
  bamboo_planks: { model: "block/bamboo_planks" },
  red_concrete: { model: "block/red_concrete" }, // vermillion torii / shrine accents
  red_terracotta: { model: "block/red_terracotta" },
  white_concrete: { model: "block/white_concrete" }, // shoji / plaster walls
  white_terracotta: { model: "block/white_terracotta" },
  deepslate_tiles: { model: "block/deepslate_tiles" }, // dark roof tiles
  polished_andesite: { model: "block/polished_andesite" },
  andesite: { model: "block/andesite" },
  lantern: { model: "block/lantern", emissive: true, cutout: true, fallbackTexture: "block/lantern" },
  // Stairs (baked facing east/bottom; oriented at placement via rotY/flipX).
  oak_stairs: { model: "block/oak_stairs" },
  spruce_stairs: { model: "block/spruce_stairs" },
  dark_oak_stairs: { model: "block/dark_oak_stairs" },
  stone_brick_stairs: { model: "block/stone_brick_stairs" },
  deepslate_tile_stairs: { model: "block/deepslate_tile_stairs" },
  cobblestone_stairs: { model: "block/cobblestone_stairs" },
  // Slabs (bottom half; flipX for top half).
  oak_slab: { model: "block/oak_slab" },
  spruce_slab: { model: "block/spruce_slab" },
  stone_brick_slab: { model: "block/stone_brick_slab" },
  smooth_stone_slab: { model: "block/smooth_stone_slab" },
  deepslate_tile_slab: { model: "block/deepslate_tile_slab" }
};

let blockModels = {};

// Imported real Minecraft world (from work/import-world.mjs). When present, the
// overworld renders this build (instanced) instead of the procedural islands.
let importedWorld = null;        // { bounds, center, palette, blocks }
let importedBanners = null;      // [ {x,y,z,wall,facing,rotation,base,patterns} ]
let world = null;                 // merged meshes, collision and light (world.js)
let sky = null;                   // sky, clouds, snowfall (sky.js)
let glass = null;                 // the see-through mesh, re-sorted as the player moves
const worldMaterials = [];
const QUALITY = {
  fancy: { shadow: 4096, samples: 4, rays: true, pixels: 3.8e6 },
  fast: { shadow: 2048, samples: 0, rays: true, pixels: 1.5e6 },
  off: { pixels: 3.8e6 }
};
let quality = "fancy";
let pixelScale = 1;
const frames = { time: 0, count: 0, warm: false };
const rayColor = new THREE.Color();
const importedSolids = new Set();// centered "x,y,z" keys for collision
const importedShape = new Map(); // centered key -> collision boxes [x0,y0,z0,x1,y1,z1] of partial blocks
const importedObjects = [];      // instanced meshes + banner meshes (cleared on dimension swap)
let importedSpawn = null;        // THREE.Vector3 eye position

// Spirit Lanterns: clickable holographic portfolio + kitsune wisp guide.
const lanterns = [];
let hologramMesh = null;
let hologramGlow = null;
let hologramSection = null;
let hologramAnchor = null;
let hologramFade = 0;       // current opacity 0..1
let hologramTarget = 0;     // target opacity
let hologramPage = 0;       // current page within a multi-page section (projects)
let hologramLinkRects = []; // clickable link hot-zones on the panel, in canvas px
let hologramCanvasW = 1;
let hologramCanvasH = 1;
const PORTFOLIO_IMG = "./assets/portfolio"; // drop <slug>.png here for project screenshots
let spiritGuide = null;
let namePlaque = null;
let lastHoveredSection = null;
const visitedSections = new Set();
const _spiritDir = new THREE.Vector3();
const _spiritRight = new THREE.Vector3();
const _spiritTarget = new THREE.Vector3();
// Section definitions (declared up here so buildImportedWorld can use them at init).
const LANTERN_SECTIONS = [
  { id: "about", title: { en: "About Me", ru: "Обо мне" }, kanji: "私", color: 0xffc24d, icon: "apple" },
  { id: "projects", title: { en: "Projects", ru: "Проекты" }, kanji: "作", color: 0xff7a45, icon: "writable_book" },
  { id: "experience", title: { en: "Experience", ru: "Опыт работы" }, kanji: "歴", color: 0xc792ff, icon: "clock" },
  { id: "skills", title: { en: "Skills", ru: "Навыки" }, kanji: "技", color: 0x59c7ff, icon: "diamond_pickaxe" },
  { id: "contact", title: { en: "Contact", ru: "Контакты" }, kanji: "縁", color: 0x8be05a, icon: "paper" }
];

const portfolio = {
  owner: { en: "Abdurakhman Kasymov", ru: "Абдурахман Касымов" },
  role: { en: "Full-Stack Web Developer", ru: "Full-Stack веб-разработчик" },
  tagline: {
    en: "AI-first full-stack developer — I design, build, and ship production web products end to end.",
    ru: "Full-stack разработчик с упором на ИИ — проектирую, разрабатываю и запускаю веб-продукты от и до."
  },
  links: {
    telegram: "https://t.me/itskasy",
    email: "mailto:abdurahmankasymov0501@gmail.com",
    github: "https://github.com/ahksm"
  },
  resume: null, // set to "./assets/portfolio/resume.pdf" once provided
  projects: [
    {
      slug: "kartext",
      title: "Kartext",
      role: { en: "Solo founder & engineer", ru: "Основатель и инженер (соло)" },
      paused: true,
      tags: ["Python", "Next.js 15", "Telegram Mini App", "Multimodal AI", "Uzum Pay", "Postgres", "Docker · Hetzner"],
      blurb: {
        en: "An AI co-pilot for sellers on Uzum, Uzbekistan's largest marketplace. Upload one product photo and Kartext generates a complete, marketplace-valid listing — title, attributes, category, description — then layers analytics, a token economy, and payments on top. Built solo: the multimodal AI pipeline, a reverse-engineered XLSM importer, Uzum Pay integration, and full production infra.",
        ru: "AI-помощник для продавцов на Uzum — крупнейшем маркетплейсе Узбекистана. Загрузите одно фото товара, и Kartext соберёт полную, валидную карточку — заголовок, атрибуты, категорию, описание, — а сверху аналитика, токен-экономика и платежи. Сделал в одиночку: мультимодальный AI-пайплайн, реверс-инжиниринг XLSM-импортёра, интеграцию Uzum Pay и всю продакшен-инфраструктуру."
      }
    },
    {
      slug: "ironlab",
      title: "IronLab",
      role: { en: "Solo full-stack engineer", ru: "Full-stack разработчик (соло)" },
      live: "https://ironlab.uz",
      tags: ["Next.js 14", "NestJS", "Prisma", "Postgres", "aiogram", "Zoom / Meet", "Three.js"],
      blurb: {
        en: "An end-to-end digital-agency platform: marketing site, client portal, CRM/admin panel, and a Telegram bot + Mini App, all on one shared API. Omnichannel chat threads web and Telegram into a single conversation, timezone-aware scheduling auto-provisions Zoom/Meet links, and the Mini App logs in passwordlessly via signed initData.",
        ru: "Платформа для диджитал-агентства от и до: маркетинговый сайт, клиентский портал, CRM/админка и Telegram-бот + Mini App на едином API. Омниканальный чат объединяет веб и Telegram в одну переписку, планировщик с учётом часовых поясов сам создаёт ссылки Zoom/Meet, а вход в Mini App — без пароля через подписанные initData."
      }
    },
    {
      slug: "anilay",
      title: "Anilay",
      role: { en: "Backend engineer (+ partial frontend)", ru: "Бэкенд-инженер (+ частично фронтенд)" },
      live: "https://anilay.com",
      tags: ["Go · Fiber", "Postgres (raw SQL)", "Redis", "LiveKit", "WebSockets", "Next.js"],
      blurb: {
        en: "An anime community — discovery and watch-tracking fused with a Discord-style chat and voice stack. I built the Go backend: a from-scratch real-time messaging system (WebSocket hub + Redis pub/sub that survives deploys), a raw-SQL data layer over Postgres, self-hosted LiveKit voice, and a coin economy with gamification — plus part of the Next.js frontend. (Team project.)",
        ru: "Сообщество для любителей аниме — поиск и трекинг просмотра вместе с чатом и голосом в стиле Discord. Я сделал бэкенд на Go: систему реального времени с нуля (WebSocket-хаб + Redis pub/sub, переживающий деплои), слой данных на чистом SQL поверх Postgres, self-hosted голос на LiveKit и монетную экономику с геймификацией — плюс часть фронтенда на Next.js. (Командный проект.)"
      }
    },
    {
      slug: "montix",
      title: "Montix",
      role: { en: "Frontend developer", ru: "Фронтенд-разработчик" },
      live: "https://montix.ai",
      tags: ["Next.js 16", "React 19", "TypeScript", "Tailwind 4", "Framer Motion", "fal.ai"],
      blurb: {
        en: "A premium SaaS for AI image & video generation — a templates marketplace, a credit economy, and tiered subscriptions. I built the entire 19-route frontend: the generation suite, billing, partner program, and admin panel, with a custom gold-on-black design system and live fal.ai integration.",
        ru: "Премиум SaaS для генерации изображений и видео с ИИ — маркетплейс шаблонов, кредитная экономика и подписки. Я сделал весь фронтенд из 19 страниц: студию генерации, биллинг, партнёрскую программу и админку, с фирменной золото-чёрной дизайн-системой и живой интеграцией fal.ai."
      }
    },
    {
      slug: "moodo",
      title: "Moodo",
      role: { en: "Full-stack developer", ru: "Full-stack разработчик" },
      live: "https://moodo.uz",
      tags: ["Marketplace", "Next.js", "Multi-vendor", "Catalog & filters", "Mobile web"],
      blurb: {
        en: "A flowers-and-gifts marketplace for Tashkent — curated bouquets from verified florists with one-hour delivery. A rich storefront with faceted catalog filters and one-click checkout, multi-vendor seller onboarding, and a responsive web + mobile experience.",
        ru: "Маркетплейс цветов и подарков для Ташкента — авторские букеты от проверенных флористов с доставкой за час. Витрина с богатым каталогом и фасетными фильтрами, оформление в один клик, онбординг продавцов и адаптивный веб + мобайл."
      }
    }
  ],
  skills: {
    en: [
      "Languages — TypeScript, Python, Go",
      "Frontend — Next.js, React, Tailwind, Three.js",
      "Backend — NestJS, Go / Fiber, Node, REST APIs",
      "Data — PostgreSQL, Prisma, raw SQL, Redis",
      "AI — multimodal vision, generative imaging, LLM tool-use",
      "Realtime — WebSockets, Redis pub/sub, LiveKit voice",
      "Infra — Docker, Hetzner, Nginx, Cloudflare R2, CI/CD",
      "Integrations — Telegram bots & Mini Apps, payments, OAuth"
    ],
    ru: [
      "Языки — TypeScript, Python, Go",
      "Фронтенд — Next.js, React, Tailwind, Three.js",
      "Бэкенд — NestJS, Go / Fiber, Node, REST API",
      "Данные — PostgreSQL, Prisma, raw SQL, Redis",
      "ИИ — мультимодальное зрение, генерация, LLM tool-use",
      "Реалтайм — WebSockets, Redis pub/sub, голос LiveKit",
      "Инфра — Docker, Hetzner, Nginx, Cloudflare R2, CI/CD",
      "Интеграции — Telegram-боты и Mini Apps, платежи, OAuth"
    ]
  },
  about: {
    en: [
      "Abdurakhman Kasymov (@akasymov) — full-stack web developer (b. 2005), based in Tashkent, Uzbekistan (UTC+5).",
      "",
      "I build AI-first products end to end: backend, web, mobile, and the infrastructure they run on. My recent work weaves AI in directly — multimodal vision, generative imaging, and LLM tool-use inside real, shipping products.",
      "",
      "I like owning the whole stack — from reverse-engineering a marketplace importer to self-hosting real-time voice and running production ops.",
      "",
      "Languages: Uzbek (native), Russian (C2), English (B2).",
      "",
      "Open to new opportunities — let's build something."
    ],
    ru: [
      "Абдурахман Касымов (@akasymov) — full-stack веб-разработчик (2005 г.р.), Ташкент, Узбекистан (UTC+5).",
      "",
      "Создаю продукты с упором на ИИ целиком: бэкенд, веб, мобильные приложения и инфраструктуру. В последних проектах ИИ встроен напрямую — мультимодальное зрение, генерация изображений и инструментальные вызовы LLM в реальных продуктах.",
      "",
      "Люблю владеть всем стеком — от реверс-инжиниринга импортёра маркетплейса до self-hosted голоса в реальном времени и эксплуатации в продакшене.",
      "",
      "Языки: узбекский (родной), русский (C2), английский (B2).",
      "",
      "Открыт к новым возможностям — давайте создадим что-то."
    ]
  },
  experience: [
    {
      company: "Codico", dates: { en: "Jul 2025 — Feb 2026", ru: "Июль 2025 — Февраль 2026" },
      role: { en: "Frontend Developer", ru: "Frontend-разработчик" },
      bullets: {
        en: [
          "Built the client side of a web app — UI plus backend-API integration.",
          "Designed and shipped a new, more optimized and usable interface, improving UX and performance.",
          "Optimized existing UI and data-rendering logic for speed.",
          "Built and configured WordPress sites for clients (themes, plugins, custom requirements)."
        ],
        ru: [
          "Разрабатывал клиентскую часть веб-приложения: интерфейс и интеграцию с backend-API.",
          "Спроектировал и внедрил новый, более оптимизированный и удобный интерфейс, улучшив UX и производительность.",
          "Оптимизировал интерфейс и логику отображения данных для повышения скорости.",
          "Разрабатывал и настраивал сайты на WordPress: темы, плагины, пользовательские требования."
        ]
      }
    },
    {
      company: "Web Themes Development", dates: { en: "Oct 2023 — Apr 2025", ru: "Октябрь 2023 — Апрель 2025" },
      role: { en: "Full-Stack Developer", ru: "Full-stack разработчик" },
      bullets: {
        en: [
          "Built and maintained WordPress client sites with custom solutions.",
          "Created custom plugins and modules tailored to client business logic.",
          "Worked on the company's internal web products.",
          "Used Laravel on the backend and Vue.js / React for interactive UIs.",
          "Integrated and configured services and APIs for stable, scalable projects."
        ],
        ru: [
          "Разрабатывал и поддерживал клиентские сайты на WordPress с индивидуальными решениями.",
          "Создавал кастомные плагины и модули под бизнес-логику клиентов.",
          "Работал над внутренними продуктами компании.",
          "Использовал Laravel на бэкенде и Vue.js / React для интерактивных интерфейсов.",
          "Интегрировал и настраивал сервисы и API для стабильной и масштабируемой работы."
        ]
      }
    },
    {
      company: "amoCRM", live: "https://www.amocrm.ru", dates: { en: "Aug 2023 — Sep 2023", ru: "Август 2023 — Сентябрь 2023" },
      role: { en: "Backend Developer", ru: "Разработчик бэкенда" },
      bullets: {
        en: [
          "Developed and integrated backend solutions for amoCRM in PHP (Mezzio, Laravel).",
          "Worked in a dev team on new features and optimizing existing ones.",
          "Tested and debugged code for stable applications.",
          "Documented solutions and processes for the team."
        ],
        ru: [
          "Разработка и интеграция бэкенд-решений для amoCRM на PHP (Mezzio, Laravel).",
          "Работа в команде над новыми функциями и оптимизацией существующих.",
          "Тестирование и отладка кода для стабильной работы.",
          "Документирование решений и процессов для команды."
        ]
      }
    },
    {
      company: "Onebuy.io", live: "https://dev.onebuy.io", dates: { en: "Aug 2022 — Jul 2023", ru: "Август 2022 — Июль 2023" },
      role: { en: "Junior Full-Stack Web Developer", ru: "Junior Full-Stack Web разработчик" },
      bullets: {
        en: [
          "Helped build the company web platform — features and UI improvements.",
          "Built and maintained the Vue 3 frontend with interactive, usable UIs.",
          "Worked on the Laravel 9–10 backend: business logic, APIs, data handling.",
          "Helped create a unified interface/component standard for consistency.",
          "Implemented client-server logic and optimized modules for stability and performance."
        ],
        ru: [
          "Участвовал в разработке веб-платформы компании: функциональность и улучшение интерфейса.",
          "Разрабатывал и поддерживал frontend на Vue 3: интерактивные, удобные интерфейсы.",
          "Работал с backend на Laravel 9–10: бизнес-логика, API, обработка данных.",
          "Участвовал в создании унифицированного стандарта интерфейсов и компонентов.",
          "Реализовывал логику клиент-сервер; оптимизировал модули для стабильности и производительности."
        ]
      }
    },
    {
      company: { en: "Education", ru: "Образование" },
      bullets: {
        en: [
          "TUIT — Computer Engineering / IT service (distance), expected 2027.",
          "PROWEB — Web programming course (2023).",
          "School #145."
        ],
        ru: [
          "ТУИТ — Компьютерный инжиниринг / ИТ-сервис (заочно), ожидается 2027.",
          "PROWEB — Курс веб-программирования (2023).",
          "Школа №145."
        ]
      }
    }
  ]
};

// ---- i18n: language state + helpers ----
let lang = "en";
function L(v) {
  return (v && typeof v === "object" && !Array.isArray(v) && ("en" in v || "ru" in v)) ? (v[lang] ?? v.en) : v;
}
const UI = {
  en: {
    eyebrow: "Full-Stack Web Developer · AI-first",
    summary: "Step onto a floating shrine and explore my work. A fox-fire spirit guides you between glowing lanterns — click one to read about me, my projects, my stack, and how to get in touch.",
    enter: "Enter World",
    contactIntro: "Let's build something together.",
    liveWork: "Live work:",
    flip: "scroll / ← → to flip",
    hint: '<span class="key">M</span> Music&nbsp;&nbsp;·&nbsp;&nbsp;<span class="key">H</span> Help&nbsp;&nbsp;·&nbsp;&nbsp;<span class="key">T</span> Day/Night'
  },
  ru: {
    eyebrow: "Full-Stack веб-разработчик · AI-first",
    summary: "Войдите в плавающее святилище и исследуйте мои работы. Лисий огонёк ведёт вас между светящимися фонарями — нажмите на любой, чтобы узнать обо мне, проектах, стеке и как со мной связаться.",
    enter: "Войти в мир",
    contactIntro: "Давайте создадим что-то вместе.",
    liveWork: "Живые проекты:",
    flip: "колесо / ← → листать",
    hint: '<span class="key">M</span> Музыка&nbsp;&nbsp;·&nbsp;&nbsp;<span class="key">H</span> Помощь&nbsp;&nbsp;·&nbsp;&nbsp;<span class="key">T</span> День/Ночь'
  }
};
function T(k) { return (UI[lang] && UI[lang][k]) || UI.en[k]; }

// Sky-island layout. Each section sits on its own floating island reached by a
// bridge from the central hub; a lectern there opens that section's book.
const SECTIONS = [
  { id: "projects", title: "Projects", center: [0, -30], dir: "N", theme: "projects" },
  { id: "skills", title: "Skills", center: [30, 0], dir: "E", theme: "skills" },
  { id: "about", title: "About Me", center: [0, 30], dir: "S", theme: "about" },
  { id: "contact", title: "Contact", center: [-30, 0], dir: "W", theme: "contact" }
];

const SPAWN = new THREE.Vector3(0, 2.2, 5);
const VOID_Y = -22;
const SKY_COLOR = 0x8bbcf0;
const VOID_COLOR = 0x0b1430;

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.05, 700);
camera.position.copy(SPAWN);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // the world stands still: redraw shadows only when the sun moves
renderer.info.autoReset = false;

const controls = new PointerLockControls(camera, renderer.domElement);
scene.add(controls.getObject());

// For the few ordinary meshes (lanterns); blocks have their own shader (sky.js).
const hemiLight = new THREE.HemisphereLight(0xffffff, 0xffffff, Math.PI);
const sun = new THREE.DirectionalLight(0xffffff, Math.PI);
scene.add(hemiLight, sun, sun.target);

// Day/night state.
let isNight = false;
let skyLevel = 15; // current sky light level (0-15), set per dimension/time
const litCache = new Map(); // (type|level) -> tinted material array
let cloudMaterial = null; // tinted by day/night
let cloudLayer = null; // hidden at night

// Light a block EMITS (0-15). Drives the flood-fill in computeLighting().
const BLOCK_LIGHT = {
  glow: 15, glowstone: 15, sea_lantern: 15, shroomlight: 15, lampOn: 15,
  lantern: 15, magma: 5, crying_obsidian: 7, redstone_block: 4, diamond_block: 0
};
const LIGHT_DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

// The baked stairs model is "facing east" (tall step on +X, slope to -X).
// `outward` = the direction the slope/low side faces (the eave overhang dir).
const STAIR_OUT = { W: 0, E: Math.PI, N: -Math.PI / 2, S: Math.PI / 2 };
// The direction a section building's front door faces (toward the hub).
const HUB_FACING = { N: "S", S: "N", E: "W", W: "E" };

// Banner dye colours, indexed by the value stored in 1.12 banner NBT
// (0=black ... 15=white). RGB from Minecraft's dye table.
const BANNER_DYE = [
  "#1d1d21", "#b02e26", "#5e7c16", "#835432", "#3c44aa", "#8932b8", "#169c9c", "#9d9d97",
  "#474f52", "#f38baa", "#80c71f", "#fed83d", "#3ab3da", "#c74ebd", "#f9801d", "#f9fffe"
];
// 1.12 banner pattern codes -> modern texture file names (textures/entity/banner/*).
const BANNER_PATTERN = {
  b: "base", bo: "border", bri: "bricks", mc: "circle", cre: "creeper", cr: "cross",
  cbo: "curly_border", ld: "diagonal_left", rd: "diagonal_right", lud: "diagonal_up_left",
  rud: "diagonal_up_right", flo: "flower", gra: "gradient", gru: "gradient_up",
  hh: "half_horizontal", hhb: "half_horizontal_bottom", vh: "half_vertical", vhr: "half_vertical_right",
  moj: "mojang", mr: "rhombus", sku: "skull", ss: "small_stripes",
  bl: "square_bottom_left", br: "square_bottom_right", tl: "square_top_left", tr: "square_top_right",
  sc: "straight_cross", bs: "stripe_bottom", cs: "stripe_center", dls: "stripe_downleft",
  drs: "stripe_downright", ls: "stripe_left", ms: "stripe_middle", rs: "stripe_right",
  ts: "stripe_top", bt: "triangle_bottom", tt: "triangle_top", bts: "triangles_bottom", tts: "triangles_top"
};
const bannerTexCache = new Map(); // design key -> THREE.CanvasTexture

// Decoration the player walks through.
const IMPORT_NONCOLLIDE = /(_carpet$|torch$|wall_torch$|flower|dandelion|poppy|orchid|allium|tulip|daisy|bluet|rose_bush|peony|lilac|sunflower|short_grass|^grass$|tall_grass|fern|sapling|sprout|mushroom$|^vine|lily_pad|wheat|carrots|potatoes|beetroots|_stem|sign|banner|lever|_button|_rail$|pressure_plate|cobweb|sea_pickle|flower_pot)/;

// Brightness for each light level 0..15 (Minecraft-like falloff).
const LIGHT_CURVE = [];
for (let l = 0; l <= 15; l += 1) {
  LIGHT_CURVE[l] = Math.max(0.08, Math.pow(0.86, 15 - l));
}

const cubeGeometry = new THREE.BoxGeometry(1, 1, 1);
const blockMap = new Map();
const raycastTargets = [];
// Non-block meshes (signs, lecterns, portal, clouds) so a dimension swap can clear them.
const decorations = [];
// Things the player can activate with E / right-click: { pos, range, prompt, mesh, activate }.
const interactables = [];
const animators = []; // per-frame callbacks for animated props (portal, books).
let currentDimension = "overworld";
let sprintLatch = false;  // double-tap-W sprint (so Ctrl isn't needed → no Ctrl+W tab close)
let lastForwardTap = 0;
// Touch controls (mobile): on-screen move stick + drag-look + buttons replace
// pointer-lock so phones get the same 3D experience.
const IS_TOUCH = (typeof window !== "undefined") && (("ontouchstart" in window) || (navigator.maxTouchPoints > 0) || window.matchMedia("(pointer: coarse)").matches);
let touchActive = false;
const touchMove = { x: 0, y: 0, active: false }; // strafe (x), forward (y) in -1..1
let touchSprint = false;
let touchSneak = false;
let touchYaw = 0;
let touchPitch = 0;
const portalBlocks = new Set();
// Decorative props (lecterns) that aren't blocks but should still block movement.
const solidProps = new Set();
const vault = { open: false, cells: [], exit: null };
let portalCooldown = 0;
let traveling = false;
const clock = new THREE.Clock();
const keys = new Set();
const raycaster = new THREE.Raycaster();
const centerPoint = new THREE.Vector2(0, 0);
let selectedIndex = 0;
let modalOpen = false;
// Minecraft-style character controller state (positions are the player's feet).
const player = {
  pos: new THREE.Vector3(SPAWN.x, SPAWN.y - PLAYER_EYE_HEIGHT, SPAWN.z),
  prevPos: new THREE.Vector3(SPAWN.x, SPAWN.y - PLAYER_EYE_HEIGHT, SPAWN.z),
  vel: new THREE.Vector3(),
  onGround: false,
  flying: false // double-tap jump, as in creative mode
};
let wantJump = false;
let lastJumpTap = 0;
let touchJumpHeld = false;
let physAccum = 0;
const cameraScratch = new THREE.Vector3();
let toastTimer = 0;
let itemNameTimer = 0;
let externalTextureCount = 0;

// Labels + hotbar icon tint for blocks the player can hold. Collision is no
// longer driven by this map (see NON_SOLID) so new block types don't need entries.
const blockDefs = {
  grass: { label: "Grass", icon: "#5fae39" },
  dirt: { label: "Dirt", icon: "#81522d" },
  stone: { label: "Stone", icon: "#8f928c" },
  cobblestone: { label: "Cobblestone", icon: "#828282" },
  stone_bricks: { label: "Stone Bricks", icon: "#7c7c7c" },
  oak_planks: { label: "Oak Planks", icon: "#b18045" },
  wood: { label: "Oak Log", icon: "#9b6532" },
  glass: { label: "Glass", icon: "#9fdfff" },
  quartz: { label: "Quartz", icon: "#ececdf" },
  sandstone: { label: "Sandstone", icon: "#d9cc92" },
  glow: { label: "Glowstone", icon: "#fff08a" },
  sea_lantern: { label: "Sea Lantern", icon: "#bfe6df" },
  redstone: { label: "Redstone", icon: "#d82121" },
  bedrock: { label: "Bedrock", icon: "#333333" },
  leaves: { label: "Leaves", icon: "#3d8f32" }
};

// Blocks the player passes through (no collision). The nether portal must be
// here so walking into it can trigger the dimension change.
const NON_SOLID = new Set(["nether_portal", "lever", "water", "lantern", "cherry_leaves"]);

// Maps each block type to its Minecraft sound material for dig/place audio.
const blockSoundMaterial = {
  grass: "grass",
  leaves: "grass",
  dirt: "gravel",
  sand: "gravel",
  gravel: "gravel",
  soul_sand: "gravel",
  soul_soil: "gravel",
  stone: "stone",
  cobblestone: "stone",
  mossy_cobblestone: "stone",
  stone_bricks: "stone",
  mossy_stone_bricks: "stone",
  cracked_stone_bricks: "stone",
  smooth_stone: "stone",
  sandstone: "stone",
  bricks: "stone",
  quartz: "stone",
  bedrock: "stone",
  glow: "stone",
  glowstone: "stone",
  sea_lantern: "stone",
  netherrack: "stone",
  nether_bricks: "stone",
  magma: "stone",
  obsidian: "stone",
  crying_obsidian: "stone",
  redstone: "stone",
  redstone_block: "stone",
  circuit: "stone",
  piston: "stone",
  iron_block: "stone",
  gold_block: "stone",
  diamond_block: "stone",
  emerald_block: "stone",
  lapis_block: "stone",
  lampOff: "stone",
  lampOn: "stone",
  shroomlight: "wood",
  wood: "wood",
  oak_log: "wood",
  spruce_log: "wood",
  plank: "wood",
  oak_planks: "wood",
  spruce_planks: "wood",
  bookshelf: "wood",
  crafting_table: "wood",
  lectern_block: "wood",
  glass: "glass",
  white_glass: "glass",
  lblue_glass: "glass",
  blue_glass: "glass"
};

// The build palette shown in the 9-slot hotbar.
const hotbarBlocks = ["grass", "cobblestone", "stone_bricks", "oak_planks", "wood", "glass", "quartz", "glow", "redstone"];

const loadingScreen = createLoadingScreen();
// Watchdog: never let the loading screen hang forever (finish() is idempotent).
window.setTimeout(() => loadingScreen.finish(), 15000);

const audio = new AudioEngine();
const audioReady = audio.load();

const baker = createModelBaker(THREE);
await loadImportedAssets(baker).catch((e) => { importedWorld = null; console.warn("[voxel] no imported world:", e); });
blockModels = await bakeAllBlocks(baker);
const postFx = createPostFx(renderer);
const mcFont = await loadMinecraftFont().catch(() => null);
loadingScreen.tick("Loading font");
await audioReady;
loadingScreen.tick("Loading sounds");

const selectionBox = createSelectionBox();
scene.add(selectionBox);

loadingScreen.setLabel("Building world");
renderPixelHeading(document.querySelector("#hero-title"), L(portfolio.owner), 4);
buildHotbar();
buildHud();
loadDimension("overworld");
onChange("shaders", (mode) => { pixelScale = 1; setQuality(QUALITY[mode] ? mode : IS_TOUCH ? "fast" : "fancy"); });
onChange("snow", (on) => { if (sky) sky.snow.visible = on; });
showToast(importedWorld ? "Click the floating spirit lanterns to explore — your fox-fire guide leads the way." : "Cross the bridges and read the books on each lectern.");

loadingScreen.finish();

// Dev hook for inspection / automated QA.
window.__voxel = { scene, camera, controls, blockMap, interactables, portalBlocks, loadDimension, player, physicsTick, keys, NAV, travelToNav, teleportToSection, teleportToVault, checkPortal, currentDimension: () => currentDimension,
  setDay: (day = true) => { setSetting("time", day ? "day" : "night"); applyOverworldSky(true); },
  stats: () => ({ quality, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ratio: renderer.getPixelRatio() }),
  importedInfo: () => ({ solids: importedSolids.size, shapes: importedShape.size, spawn: importedSpawn }),
  openHologram: (id) => openHologram(id),
  lanternPositions: () => lanterns.map((g) => [g.position.x, g.position.y, g.position.z, g.userData.section]),
  isSolidAt };

playButton.addEventListener("click", () => {
  startScreen.hidden = true;
  modalOpen = false;
  audio.unlock();
  audio.sfx("click");
  audio.startPlaylist("game");
  if (IS_TOUCH) {
    enterTouchMode();
  } else {
    controls.lock();
  }
  startTutorial();
  window.setTimeout(() => showAdvancement("PREMIUM PRO MAX VIBECODER", "nether_star"), 1100);
});

closeHelp.addEventListener("click", () => {
  audio.sfx("click");
  helpModal.hidden = true;
  modalOpen = false;
  if (startScreen.hidden && !touchActive) {
    controls.lock();
  }
});

bookPrev.addEventListener("click", () => turnBookPage(-1));
bookNext.addEventListener("click", () => turnBookPage(1));
bookDone.addEventListener("click", closeBook);

// ---- Control actions (now hotbar items, triggered by click or M/H/T keys) ----
function openHelp() {
  modalOpen = true;
  audio.unlock();
  audio.sfx("click");
  if (controls.isLocked) controls.unlock();
  helpModal.hidden = false;
}
function toggleSound() {
  audio.unlock();
  const muted = audio.toggleMuted();
  if (!muted && !audio.currentKind) audio.startPlaylist("game");
  if (!muted) audio.sfx("click");
}
function toggleDay() {
  if (currentDimension !== "overworld") return;
  setSetting("time", isNight ? "day" : "night");
  applyOverworldSky();
  if (!importedWorld) computeLighting();
  updateHotbarIcons();
  showToast(isNight ? (lang === "ru" ? "Ночь" : "Night") : (lang === "ru" ? "День" : "Day"));
}
function toggleLanguage() {
  lang = lang === "en" ? "ru" : "en";
  applyLanguage();
  audio.unlock();
  audio.sfx("click", { volume: 0.4 });
}

// Re-applies all UI text for the current language.
function applyLanguage() {
  updateHotbarIcons();
  const eyebrow = document.querySelector("#start-screen .eyebrow");
  const summary = document.querySelector("#start-screen .summary");
  if (eyebrow) eyebrow.textContent = T("eyebrow");
  if (summary) summary.textContent = T("summary");
  if (playButton) playButton.textContent = T("enter");
  const hero = document.querySelector("#hero-title");
  if (hero && typeof mcFont !== "undefined" && mcFont) renderPixelHeading(hero, L(portfolio.owner), 4);
  const swap = (sprite, canvas) => {
    if (!sprite) return;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.LinearFilter;
    if (sprite.material.map) sprite.material.map.dispose();
    sprite.material.map = tex; sprite.material.needsUpdate = true;
  };
  for (const g of lanterns) {
    const sec = g.userData.label && g.userData.label.userData.sec;
    if (sec) swap(g.userData.label, labelCanvas(L(sec.title)));
  }
  swap(namePlaque, namePlaque ? namePlaqueCanvas() : null);
  if (hologramSection && hologramTarget > 0) renderHologramPage();
  if (tutStep >= 0) showTutorialStep();
}
applyLanguage(); // set initial UI text + lantern/plaque labels for the default language

// No "resume" screen: leaving pointer lock (Esc) just shows the cursor; click to re-lock.
renderer.domElement.addEventListener("click", () => {
  if (!modalOpen && startScreen.hidden && !controls.isLocked && !touchActive) {
    controls.lock();
  }
});

renderer.domElement.addEventListener("contextmenu", (event) => event.preventDefault());
renderer.domElement.addEventListener("mousedown", handleMouseDown);

// Scroll the mouse wheel to switch navbar slots (like Minecraft's hotbar).
window.addEventListener("wheel", (event) => {
  if (modalOpen) return;
  const dir = Math.sign(event.deltaY);
  // While a hologram is open the wheel flips its pages (works even while reading,
  // when pointer-lock is released). Checked before the lock gate on purpose.
  if (hologramSection && hologramTarget > 0) {
    pageHologram(dir);
    return;
  }
  if (!(controls.isLocked || touchActive)) return;
  const next = (selectedIndex + dir + NAV.length) % NAV.length;
  selectSlot(next);
}, { passive: true });

window.addEventListener("keydown", (event) => {
  // Cancel the browser shortcuts we're allowed to (find, save, print, bookmark,
  // view-source, downloads…) so they don't fire mid-game. Note: Ctrl+W/T/N and
  // Ctrl+Tab are reserved by the browser and can't be cancelled by a page — which
  // is exactly why sprint is double-tap-W below instead of Ctrl.
  if ((event.ctrlKey || event.metaKey) && !event.altKey &&
      ["KeyS", "KeyD", "KeyF", "KeyG", "KeyP", "KeyU", "KeyJ"].includes(event.code)) {
    event.preventDefault();
  }
  // Double-tap W to sprint (Minecraft's default), so Ctrl is never required.
  if (event.code === "KeyW" && !event.repeat) {
    const now = performance.now();
    if (now - lastForwardTap < 280) sprintLatch = true;
    lastForwardTap = now;
  }
  // Space scrolls the page by default; suppress it while playing.
  if (event.code === "Space" && controls.isLocked) {
    event.preventDefault();
  }
  // Arrow keys flip hologram pages while one is open.
  if (hologramSection && hologramTarget > 0 && (event.code === "ArrowRight" || event.code === "ArrowLeft")) {
    pageHologram(event.code === "ArrowRight" ? 1 : -1);
    event.preventDefault();
    return;
  }

  // Esc or Enter closes the open book / help dialog.
  if (event.code === "Escape" || event.code === "Enter") {
    if (hologramSection && hologramTarget > 0) {
      event.preventDefault();
      closeHologram();
      return;
    }
    if (!bookModal.hidden) {
      event.preventDefault();
      closeBook();
      return;
    }
    if (!helpModal.hidden) {
      event.preventDefault();
      helpModal.hidden = true;
      modalOpen = false;
      if (startScreen.hidden && !touchActive) {
        controls.lock();
      }
      return;
    }
  }

  if (event.code.startsWith("Digit")) {
    const index = Number(event.code.replace("Digit", "")) - 1;
    if (index >= 0 && index < 9) {
      selectSlot(index);
    }
  }

  if (event.code === "Space") {
    wantJump = true;
    tut.jumped = true;
  }

  // Keyboard shortcuts for the hotbar controls.
  if (event.code === "KeyH") {
    openHelp();
    tut.help = true;
  }
  if (event.code === "KeyM") {
    toggleSound();
    tut.music = true;
  }
  if (event.code === "KeyT" && currentDimension === "overworld") {
    toggleDay();
  }
  if (event.code === "KeyL") {
    toggleLanguage();
  }

  keys.add(event.code);
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.code);
  if (event.code === "KeyW") {
    sprintLatch = false; // release ends the sprint, like Minecraft
  }
});

// ---------- Touch controls (mobile): move stick + drag-look + buttons ----------
function enterTouchMode() {
  touchActive = true;
  const e = new THREE.Euler().setFromQuaternion(camera.quaternion, "YXZ");
  touchYaw = e.y; touchPitch = e.x;
  camera.rotation.order = "YXZ";
  const ui = document.querySelector("#touch-ui");
  if (ui) ui.hidden = false;
}

function setTouchHoloNav(show) {
  const nav = document.querySelector("#touch-holo-nav");
  if (nav) nav.hidden = !(show && touchActive);
}

// The clickable HTML link bar that mirrors the open hologram's links.
function holoLinksFor(secId, page) {
  const out = [];
  if (secId === "projects") {
    const p = portfolio.projects[page];
    if (p && p.live) out.push({ label: "Open " + shortUrl(p.live), href: p.live });
    if (p && p.extra) out.push({ label: p.extra, href: "https://" + p.extra.replace(/^https?:\/\//, "") });
  } else if (secId === "experience") {
    const e = portfolio.experience[page];
    if (e && e.live) out.push({ label: "Open " + shortUrl(e.live), href: e.live });
  } else if (secId === "contact") {
    const L = portfolio.links || {};
    if (L.telegram) out.push({ label: "Telegram", href: L.telegram });
    if (L.email) out.push({ label: "Email", href: L.email });
    if (L.github) out.push({ label: "GitHub", href: L.github });
    if (L.linkedin) out.push({ label: "LinkedIn", href: L.linkedin });
    if (portfolio.resume) out.push({ label: "Résumé", href: portfolio.resume });
  }
  return out;
}
function showHoloLinks(secId, page) {
  const el = document.querySelector("#holo-links");
  if (!el) return;
  const links = holoLinksFor(secId, page);
  el.innerHTML = "";
  if (!links.length) { el.hidden = true; return; }
  links.forEach((l, i) => {
    const a = document.createElement("a");
    a.href = l.href; a.target = "_blank"; a.rel = "noopener noreferrer";
    a.textContent = `${i + 1}  ${l.label}`; // number = keyboard shortcut to open it
    el.append(a);
  });
  el.hidden = false;
}
function hideHoloLinks() {
  const el = document.querySelector("#holo-links");
  if (el) { el.hidden = true; el.innerHTML = ""; }
}

function initTouchControls() {
  const stick = document.querySelector("#touch-stick");
  const thumb = document.querySelector("#touch-thumb");
  const lookEl = document.querySelector("#touch-look");
  if (!stick || !lookEl) return;

  // Left move stick. Double-tapping it sprints (Minecraft PE style).
  let stickId = null, cx = 0, cy = 0, lastStickTap = 0;
  const RAD = 52;
  const updateStick = (x, y) => {
    let dx = x - cx, dy = y - cy;
    const len = Math.hypot(dx, dy) || 1;
    if (len > RAD) { dx = dx / len * RAD; dy = dy / len * RAD; }
    if (thumb) thumb.style.transform = `translate(${dx}px, ${dy}px)`;
    touchMove.x = dx / RAD; touchMove.y = -dy / RAD; touchMove.active = true;
  };
  const resetStick = () => {
    stickId = null; touchMove.x = 0; touchMove.y = 0; touchMove.active = false;
    touchSprint = false; // releasing the stick ends a sprint
    if (thumb) thumb.style.transform = "translate(0px, 0px)";
  };
  stick.addEventListener("touchstart", (ev) => {
    const t = ev.changedTouches[0]; stickId = t.identifier;
    const now = performance.now();
    if (now - lastStickTap < 300) touchSprint = true; // double-tap forward = sprint
    lastStickTap = now;
    const r = stick.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2;
    updateStick(t.clientX, t.clientY); ev.preventDefault();
  }, { passive: false });
  stick.addEventListener("touchmove", (ev) => {
    for (const t of ev.changedTouches) if (t.identifier === stickId) updateStick(t.clientX, t.clientY);
    ev.preventDefault();
  }, { passive: false });
  stick.addEventListener("touchend", (ev) => { for (const t of ev.changedTouches) if (t.identifier === stickId) resetStick(); });
  stick.addEventListener("touchcancel", resetStick);

  // Right-area drag to look; a quick tap (no drag) interacts, like MCPE tap-to-use.
  let lookId = null, lx = 0, ly = 0, lookStartX = 0, lookStartY = 0, lookStartT = 0;
  lookEl.addEventListener("touchstart", (ev) => {
    const t = ev.changedTouches[0]; lookId = t.identifier;
    lx = lookStartX = t.clientX; ly = lookStartY = t.clientY; lookStartT = performance.now();
    ev.preventDefault();
  }, { passive: false });
  lookEl.addEventListener("touchmove", (ev) => {
    for (const t of ev.changedTouches) {
      if (t.identifier !== lookId) continue;
      const dx = t.clientX - lx, dy = t.clientY - ly; lx = t.clientX; ly = t.clientY;
      touchYaw -= dx * 0.005;
      touchPitch = Math.max(-1.5, Math.min(1.5, touchPitch - dy * 0.005));
    }
    ev.preventDefault();
  }, { passive: false });
  lookEl.addEventListener("touchend", (ev) => {
    for (const t of ev.changedTouches) {
      if (t.identifier !== lookId) continue;
      const moved = Math.hypot(t.clientX - lookStartX, t.clientY - lookStartY);
      if (moved < 14 && performance.now() - lookStartT < 260) {
        activateLookTarget(true); // hologram link → lantern (nearest for touch)
      }
      lookId = null;
    }
  });

  // Buttons.
  const press = (sel, fn, toggle) => {
    const el = document.querySelector(sel);
    if (el) el.addEventListener("touchstart", (ev) => { ev.preventDefault(); ev.stopPropagation(); fn(el); }, { passive: false });
    if (el && toggle) el.addEventListener("touchend", (ev) => { ev.preventDefault(); ev.stopPropagation(); }, { passive: false });
  };
  press("#touch-jump", () => { wantJump = true; tut.jumped = true; });
  press("#touch-sneak", (el) => { touchSneak = !touchSneak; el.classList.toggle("active", touchSneak); });
  press("#touch-prev", () => pageHologram(-1));
  press("#touch-next", () => pageHologram(1));
  press("#touch-close", () => closeHologram());
}
initTouchControls();

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  fitPixels();
});

animate();

// Minecraft-style "dirt screen" loader with a progress bar driven by asset loads.
function createLoadingScreen() {
  const el = document.querySelector("#loading-screen");
  const fill = document.querySelector("#loading-bar-fill");
  const label = document.querySelector("#loading-label");
  const percent = document.querySelector("#loading-percent");
  const state = { loaded: 0, total: 1, done: false };

  function render() {
    const ratio = Math.max(0, Math.min(1, state.loaded / state.total));
    if (fill) {
      fill.style.width = `${(ratio * 100).toFixed(1)}%`;
    }
    if (percent) {
      percent.textContent = `${Math.round(ratio * 100)}%`;
    }
  }

  return {
    setTotal(total) {
      state.total = Math.max(1, total);
      render();
    },
    tick(labelText) {
      state.loaded += 1;
      if (labelText && label) {
        label.textContent = labelText;
      }
      render();
    },
    setLabel(labelText) {
      if (label) {
        label.textContent = labelText;
      }
    },
    finish() {
      if (state.done || !el) {
        return;
      }
      state.done = true;
      state.loaded = state.total;
      render();
      // Brief beat at 100% before fading, like the game handing off to the menu.
      window.setTimeout(() => {
        el.classList.add("hidden");
        window.setTimeout(() => {
          el.hidden = true;
        }, 420);
      }, 200);
    }
  };
}

// Bakes every block type's real Minecraft model into { geometry, materials }.
async function bakeAllBlocks(baker) {
  // The imported world brings its own blocks and needs only the lantern from here.
  const entries = Object.entries(BLOCK_MODELS).filter(([name]) => !importedWorld || name === "lantern");
  loadingScreen.setTotal(entries.length + 2);
  const out = {};
  await Promise.all(
    entries.map(async ([type, def]) => {
      try {
        out[type] = def.cube ? baker.bakeCube(def.cube, def) : await baker.bake(def.model, def);
      } catch {
        out[type] = baker.bakeCube("block/stone", {});
      }
      loadingScreen.tick("Loading blocks");
    })
  );
  return out;
}

// (legacy cube-material builder, no longer called — kept for reference)
async function createMaterials() {
  const textureFiles = await loadTextureManifest();
  // Each texture: logical name -> [filename, fallback color used only if missing].
  const TEXTURE_FILES = {
  grass_top: ["grass_block_top.png", "#5b8f3a"],
  grass_side: ["grass_block_side.png", "#76502e"],
  dirt: ["dirt.png", "#76502e"],
  stone: ["stone.png", "#8d9089"],
  cobblestone: ["cobblestone.png", "#828282"],
  mossy_cobblestone: ["mossy_cobblestone.png", "#6f7a5d"],
  stone_bricks: ["stone_bricks.png", "#7c7c7c"],
  mossy_stone_bricks: ["mossy_stone_bricks.png", "#6c7560"],
  cracked_stone_bricks: ["cracked_stone_bricks.png", "#767676"],
  smooth_stone: ["smooth_stone.png", "#9a9a9a"],
  sand: ["sand.png", "#dbcf9a"],
  sandstone: ["sandstone.png", "#d9cc92"],
  sandstone_top: ["sandstone_top.png", "#e0d39c"],
  sandstone_bottom: ["sandstone_bottom.png", "#cabd82"],
  gravel: ["gravel.png", "#7f7975"],
  bricks: ["bricks.png", "#97584a"],
  oak_planks: ["oak_planks.png", "#a6743a"],
  spruce_planks: ["spruce_planks.png", "#6b4f31"],
  oak_log: ["oak_log.png", "#87552b"],
  oak_log_top: ["oak_log_top.png", "#a9762f"],
  spruce_log: ["spruce_log.png", "#42301d"],
  spruce_log_top: ["spruce_log_top.png", "#6b4f31"],
  oak_leaves: ["oak_leaves.png", "#4a7a32"],
  glass: ["glass.png", "#bfe9f5"],
  white_glass: ["white_stained_glass.png", "#e8e8e8"],
  lblue_glass: ["light_blue_stained_glass.png", "#7fb3e0"],
  blue_glass: ["blue_stained_glass.png", "#3a52c0"],
  quartz_side: ["quartz_block_side.png", "#ececdf"],
  quartz_top: ["quartz_block_top.png", "#f0f0e6"],
  bookshelf: ["bookshelf.png", "#9a7142"],
  crafting_top: ["crafting_table_top.png", "#7a5230"],
  crafting_side: ["crafting_table_side.png", "#8a6034"],
  crafting_front: ["crafting_table_front.png", "#8a6034"],
  lectern_top: ["lectern_top.png", "#8a6a3a"],
  lectern_sides: ["lectern_sides.png", "#7a5a2f"],
  lectern_base: ["lectern_base.png", "#6f5128"],
  lectern_front: ["lectern_front.png", "#7a5a2f"],
  bedrock: ["bedrock.png", "#2d2d2f"],
  glowstone: ["glowstone.png", "#f0db72"],
  sea_lantern: ["sea_lantern.png", "#bfe6df"],
  shroomlight: ["shroomlight.png", "#ff9d4a"],
  redstone_lamp: ["redstone_lamp.png", "#604825"],
  redstone_lamp_on: ["redstone_lamp_on.png", "#ffc85a"],
  water: ["water_still.png", "#3a63c8"],
  iron_block: ["iron_block.png", "#d8d8d8"],
  gold_block: ["gold_block.png", "#f4cf45"],
  diamond_block: ["diamond_block.png", "#6fe4dd"],
  emerald_block: ["emerald_block.png", "#3fd06b"],
  lapis_block: ["lapis_block.png", "#27409a"],
  redstone_block: ["redstone_block.png", "#a4221d"],
  piston_side: ["piston_side.png", "#9a8a6a"],
  piston_top: ["piston_top.png", "#c9b48a"],
  lever: ["lever.png", "#8a8a8a"],
  netherrack: ["netherrack.png", "#6e2727"],
  nether_bricks: ["nether_bricks.png", "#33191c"],
  soul_sand: ["soul_sand.png", "#46342a"],
  soul_soil: ["soul_soil.png", "#4a382c"],
  magma: ["magma.png", "#8a3415"],
  obsidian: ["obsidian.png", "#160d24"],
  crying_obsidian: ["crying_obsidian.png", "#2a1146"],
  nether_portal: ["nether_portal.png", "#9a40e0"]
  };

  const names = Object.keys(TEXTURE_FILES);
  // Total loading steps: every texture plus the font and audio passes.
  loadingScreen.setTotal(names.length + 2);

  const T = {};
  await Promise.all(
    names.map(async (name) => {
      const [filename, fallback] = TEXTURE_FILES[name];
      T[name] = await loadBlockTexture(textureFiles, filename, fallback);
      loadingScreen.tick("Loading textures");
    })
  );

  const mat = (texture, options = {}) =>
    new THREE.MeshLambertMaterial({
      map: texture,
      color: new THREE.Color(options.color ?? 0xffffff),
      transparent: Boolean(options.transparent),
      opacity: options.opacity ?? 1,
      emissive: new THREE.Color(options.emissive ?? 0x000000),
      emissiveIntensity: options.emissiveIntensity ?? 0
    });

  // Face arrays follow THREE.BoxGeometry order: [+x, -x, top, bottom, +z, -z].
  const box = (top, side, bottom = side) => [side, side, top, bottom, side, side];
  const col = (side, end) => [side, side, end, end, side, side];

  // Minecraft ships grass tops and leaves as grayscale masks tinted by the
  // biome colormap at runtime. Re-create the classic plains tint here.
  const GRASS_TINT = 0x91bd59;
  const FOLIAGE_TINT = 0x77ab2f;

  return {
    // Overworld terrain / structure.
    grass: box(mat(T.grass_top, { color: GRASS_TINT }), mat(T.grass_side), mat(T.dirt)),
    dirt: mat(T.dirt),
    stone: mat(T.stone),
    cobblestone: mat(T.cobblestone),
    mossy_cobblestone: mat(T.mossy_cobblestone),
    stone_bricks: mat(T.stone_bricks),
    mossy_stone_bricks: mat(T.mossy_stone_bricks),
    cracked_stone_bricks: mat(T.cracked_stone_bricks),
    smooth_stone: mat(T.smooth_stone),
    sand: mat(T.sand),
    sandstone: box(mat(T.sandstone_top), mat(T.sandstone), mat(T.sandstone_bottom)),
    gravel: mat(T.gravel),
    bricks: mat(T.bricks),
    plank: mat(T.oak_planks),
    oak_planks: mat(T.oak_planks),
    spruce_planks: mat(T.spruce_planks),
    wood: col(mat(T.oak_log), mat(T.oak_log_top)),
    oak_log: col(mat(T.oak_log), mat(T.oak_log_top)),
    spruce_log: col(mat(T.spruce_log), mat(T.spruce_log_top)),
    leaves: mat(T.oak_leaves, { color: FOLIAGE_TINT, transparent: true }),
    glass: mat(T.glass, { transparent: true, opacity: 0.6 }),
    white_glass: mat(T.white_glass, { transparent: true, opacity: 0.5 }),
    lblue_glass: mat(T.lblue_glass, { transparent: true, opacity: 0.5 }),
    blue_glass: mat(T.blue_glass, { transparent: true, opacity: 0.55 }),
    quartz: box(mat(T.quartz_top), mat(T.quartz_side)),
    bookshelf: col(mat(T.bookshelf), mat(T.oak_planks)),
    crafting_table: [mat(T.crafting_side), mat(T.crafting_side), mat(T.crafting_top), mat(T.oak_planks), mat(T.crafting_front), mat(T.crafting_side)],
    lectern_block: [mat(T.lectern_sides), mat(T.lectern_sides), mat(T.lectern_top), mat(T.lectern_base), mat(T.lectern_front), mat(T.lectern_sides)],
    bedrock: mat(T.bedrock),

    // Light sources.
    glow: mat(T.glowstone, { emissive: 0xffdc5a, emissiveIntensity: 1.2 }),
    glowstone: mat(T.glowstone, { emissive: 0xffdc5a, emissiveIntensity: 1.2 }),
    sea_lantern: mat(T.sea_lantern, { emissive: 0x8fd6d0, emissiveIntensity: 0.85 }),
    shroomlight: mat(T.shroomlight, { emissive: 0xff8a2a, emissiveIntensity: 1.0 }),
    lampOff: mat(T.redstone_lamp),
    lampOn: mat(T.redstone_lamp_on, { emissive: 0xffb133, emissiveIntensity: 1.7 }),

    // Water (animation strip -> first frame), tinted.
    water: mat(T.water, { transparent: true, opacity: 0.74, color: 0x4a78ff }),

    // Treasure / metals.
    iron_block: mat(T.iron_block),
    gold_block: mat(T.gold_block, { emissive: 0x6a5200, emissiveIntensity: 0.16 }),
    diamond_block: mat(T.diamond_block, { emissive: 0x1d6f73, emissiveIntensity: 0.14 }),
    emerald_block: mat(T.emerald_block, { emissive: 0x0f6b2f, emissiveIntensity: 0.14 }),
    lapis_block: mat(T.lapis_block),

    // Redstone gear.
    redstone: [mat(T.redstone_block), mat(T.redstone_block), mat(T.redstone_block, { emissive: 0xaa0808, emissiveIntensity: 0.5 }), mat(T.redstone_block), mat(T.redstone_block), mat(T.redstone_block)],
    redstone_block: mat(T.redstone_block, { emissive: 0xaa0808, emissiveIntensity: 0.35 }),
    circuit: [mat(T.redstone_block), mat(T.redstone_block), mat(T.redstone_block, { emissive: 0x7b1010, emissiveIntensity: 0.25 }), mat(T.bedrock), mat(T.redstone_block), mat(T.redstone_block)],
    piston: [mat(T.piston_side), mat(T.piston_side), mat(T.piston_top), mat(T.piston_side), mat(T.piston_side), mat(T.piston_side)],

    // Nether.
    netherrack: mat(T.netherrack),
    nether_bricks: mat(T.nether_bricks),
    soul_sand: mat(T.soul_sand),
    soul_soil: mat(T.soul_soil),
    magma: mat(T.magma, { emissive: 0xd23a0a, emissiveIntensity: 0.6 }),
    obsidian: mat(T.obsidian),
    crying_obsidian: mat(T.crying_obsidian, { emissive: 0x6a2bbf, emissiveIntensity: 0.45 }),
    nether_portal: mat(T.nether_portal, { transparent: true, opacity: 0.82, emissive: 0xa020f0, emissiveIntensity: 0.95 })
  };
}

async function loadTextureManifest() {
  try {
    const response = await fetch(`${BLOCK_TEXTURE_BASE}/manifest.json`, { cache: "no-cache" });
    if (!response.ok) {
      return new Set();
    }

    const manifest = await response.json();
    return new Set(Array.isArray(manifest.files) ? manifest.files : []);
  } catch {
    return new Set();
  }
}

function applyPixelFilters(texture) {
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestMipmapNearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

async function loadBlockTexture(textureFiles, filename, fallbackColor) {
  if (!textureFiles.has(filename)) {
    return solidTexture(fallbackColor);
  }

  try {
    const response = await fetch(`${BLOCK_TEXTURE_BASE}/${filename}`);
    if (!response.ok) {
      return solidTexture(fallbackColor);
    }

    const blob = await response.blob();
    const probe = await createImageBitmap(blob);

    // Animated textures (water, lava, nether portal…) are tall vertical strips
    // of frames; render just the first frame to a square canvas.
    if (probe.height > probe.width) {
      const size = probe.width;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(probe, 0, 0, size, size, 0, 0, size, size);
      probe.close();
      externalTextureCount += 1;
      return applyPixelFilters(new THREE.CanvasTexture(canvas));
    }

    probe.close();
    // WebGL can't flipY an ImageBitmap, so pre-flip it and disable flipY,
    // otherwise textures (e.g. the grass side) render upside down.
    const bitmap = await createImageBitmap(blob, { imageOrientation: "flipY" });
    const texture = new THREE.Texture(bitmap);
    texture.flipY = false;
    texture.needsUpdate = true;
    externalTextureCount += 1;
    return applyPixelFilters(texture);
  } catch {
    return solidTexture(fallbackColor);
  }
}

function solidTexture(color) {
  const canvas = document.createElement("canvas");
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = color || "#888888";
  ctx.fillRect(0, 0, 16, 16);
  // Faint checker so untextured fallbacks still read as blocks.
  ctx.fillStyle = "rgba(0,0,0,0.08)";
  for (let y = 0; y < 16; y += 2) {
    for (let x = (y % 4 === 0 ? 0 : 2); x < 16; x += 4) {
      ctx.fillRect(x, y, 2, 2);
    }
  }
  return applyPixelFilters(new THREE.CanvasTexture(canvas));
}

function addBlock(x, y, z, type, options = {}) {
  const key = blockKey(x, y, z);
  const existing = blockMap.get(key);
  if (existing) {
    scene.remove(existing.mesh);
    removeRaycastTarget(existing.mesh);
    blockMap.delete(key);
  }

  const render = blockModels[type] || blockModels.stone;
  const mesh = new THREE.Mesh(render.geometry, render.materials);
  mesh.position.set(x, y, z);
  // Orient partial blocks (stairs/slabs/logs): rotY = yaw in radians, flipX = upside-down.
  // Geometry is centred on the cell, so rotating about the mesh origin keeps it in the cell.
  if (options.flipX) {
    mesh.rotation.x = Math.PI;
  }
  if (options.rotY) {
    mesh.rotation.y = options.rotY;
  }
  mesh.userData = {
    key,
    type,
    locked: Boolean(options.locked),
    placed: Boolean(options.placed)
  };
  scene.add(mesh);
  blockMap.set(key, { type, mesh, locked: mesh.userData.locked, placed: mesh.userData.placed });
  raycastTargets.push(mesh);
  return mesh;
}

function removeBlock(x, y, z) {
  const key = blockKey(x, y, z);
  const block = blockMap.get(key);
  if (!block || block.locked) {
    return false;
  }

  scene.remove(block.mesh);
  removeRaycastTarget(block.mesh);
  blockMap.delete(key);
  return true;
}

function removeRaycastTarget(mesh) {
  const index = raycastTargets.indexOf(mesh);
  if (index >= 0) {
    raycastTargets.splice(index, 1);
  }
}

function blockKey(x, y, z) {
  return `${x},${y},${z}`;
}

function samePosition(vector, x, y, z) {
  return vector.x === x && vector.y === y && vector.z === z;
}

// ---------- Dimensions ----------

function clearWorld() {
  for (const { mesh } of blockMap.values()) {
    scene.remove(mesh);
  }
  blockMap.clear();
  raycastTargets.length = 0;
  for (const obj of decorations) {
    scene.remove(obj);
  }
  decorations.length = 0;
  interactables.length = 0;
  animators.length = 0;
  portalBlocks.clear();
  solidProps.clear();
  litCache.clear();
  for (const obj of importedObjects) {
    scene.remove(obj);
  }
  importedObjects.length = 0;
  importedSolids.clear();
  importedShape.clear();
  lanterns.length = 0;
  spiritGuide = null;
  hologramSection = null;
  hologramTarget = 0;
  hologramFade = 0;
  if (hologramMesh) hologramMesh.visible = false;
  vault.open = false;
  vault.cells = [];
  vault.exit = null;
}

function loadDimension(name) {
  currentDimension = name;
  clearWorld();

  if (name === "nether") {
    buildNether();
    skyLevel = 4; // dim ambient "sky" in the nether
    computeLighting();
  } else if (importedWorld) {
    buildImportedWorld();
    applyOverworldSky(true);
  } else {
    buildOverworld();
    applyOverworldSky();
    computeLighting();
  }

  respawn();
}

function applyOverworldSky(instantly = false) {
  isNight = settings.time === "night";
  skyLevel = isNight ? 4 : 15;
  sky?.setNight(isNight, instantly);
}

// Lighting is now baked per-block (computeLighting); point lights are unused.
function addPointLight() {}

// A material array for a block type at a given light level (cached, tinted).
function litMatArray(type, level) {
  const key = `${type}|${level}`;
  if (litCache.has(key)) {
    return litCache.get(key);
  }
  const base = blockModels[type] || blockModels.stone;
  const brightness = LIGHT_CURVE[level];
  const arr = base.materials.map((material) => {
    const clone = material.clone();
    clone.color = new THREE.Color(brightness, brightness, brightness);
    return clone;
  });
  litCache.set(key, arr);
  return arr;
}

// Minecraft-style lighting: flood-fill block light from emitters through air,
// plus sky light into open columns, then tint every block by the light reaching it.
function computeLighting() {
  const keys = [...blockMap.keys()];
  if (keys.length === 0) {
    return;
  }
  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  const coords = new Map();
  for (const key of keys) {
    const [x, y, z] = key.split(",").map(Number);
    coords.set(key, [x, y, z]);
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }

  const solid = (x, y, z) => {
    const b = blockMap.get(`${x},${y},${z}`);
    return Boolean(b) && !NON_SOLID.has(b.type);
  };

  const airLight = new Map();
  const queue = [];
  const seed = (x, y, z, level) => {
    const k = `${x},${y},${z}`;
    if ((airLight.get(k) || 0) < level) {
      airLight.set(k, level);
      queue.push([x, y, z, level]);
    }
  };

  // Seed block light from emitters into their air neighbours.
  for (const key of keys) {
    const level = BLOCK_LIGHT[blockMap.get(key).type];
    if (!level) {
      continue;
    }
    const [x, y, z] = coords.get(key);
    for (const [dx, dy, dz] of LIGHT_DIRS) {
      if (!solid(x + dx, y + dy, z + dz)) {
        seed(x + dx, y + dy, z + dz, level - 1);
      }
    }
  }

  // Seed sky light into every open column (air above the surface).
  for (let x = minX - 1; x <= maxX + 1; x += 1) {
    for (let z = minZ - 1; z <= maxZ + 1; z += 1) {
      for (let y = maxY + 1; y >= minY - 1; y -= 1) {
        if (solid(x, y, z)) {
          break;
        }
        seed(x, y, z, skyLevel);
      }
    }
  }

  // Flood fill (BFS): light spreads through air, dropping 1 per block.
  let head = 0;
  while (head < queue.length) {
    const [x, y, z, level] = queue[head];
    head += 1;
    if (level <= 1) {
      continue;
    }
    for (const [dx, dy, dz] of LIGHT_DIRS) {
      if (!solid(x + dx, y + dy, z + dz)) {
        seed(x + dx, y + dy, z + dz, level - 1);
      }
    }
  }

  // Tint each block by the brightest light touching any of its faces.
  for (const key of keys) {
    const block = blockMap.get(key);
    const [x, y, z] = coords.get(key);
    let level = BLOCK_LIGHT[block.type] || 0;
    for (const [dx, dy, dz] of LIGHT_DIRS) {
      const al = airLight.get(`${x + dx},${y + dy},${z + dz}`) || 0;
      if (al > level) {
        level = al;
      }
    }
    block.mesh.material = litMatArray(block.type, level);
  }
}

// A soft round sprite (radial gradient) used for the sun/moon.
function makeDiscSprite(coreHex, edgeHex) {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, `#${coreHex.toString(16).padStart(6, "0")}`);
  grad.addColorStop(0.6, `#${edgeHex.toString(16).padStart(6, "0")}`);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, fog: false }));
  return sprite;
}

function respawn() {
  const eye = currentDimension === "nether"
    ? new THREE.Vector3(0, 2.2, 5)
    : (importedWorld && importedSpawn ? importedSpawn : SPAWN);
  player.pos.set(eye.x, eye.y - PLAYER_EYE_HEIGHT, eye.z);
  player.prevPos.copy(player.pos);
  player.vel.set(0, 0, 0);
  player.onGround = false;
  player.flying = false;
  wantJump = false;
  physAccum = 0;
  controls.getObject().position.copy(eye);
}

// Instantly move the player so their eyes are at (x, y, z).
function teleportEye(x, y, z) {
  player.pos.set(x, y - PLAYER_EYE_HEIGHT, z);
  player.prevPos.copy(player.pos);
  player.vel.set(0, 0, 0);
  player.onGround = false;
  physAccum = 0;
  controls.getObject().position.set(x, y, z);
  audio.sfx("portal_travel", { volume: 0.45, rateMin: 1.05, rateMax: 1.15 });
}

function teleportHome() {
  if (currentDimension !== "overworld") {
    loadDimension("overworld");
  }
  const s = importedWorld && importedSpawn ? importedSpawn : SPAWN;
  teleportEye(s.x, s.y, s.z);
  showToast(importedWorld ? "Spawn." : "Spawn island.");
}

function teleportToSection(id) {
  if (currentDimension !== "overworld") {
    loadDimension("overworld");
  }
  // In the imported world, return to the spawn (the lantern ring) and open the
  // matching Spirit Lantern hologram.
  if (importedWorld) {
    teleportHome();
    openHologram(id === "projects" ? "projects" : id);
    return;
  }
  const section = SECTIONS.find((s) => s.id === id);
  if (!section) {
    return;
  }
  const [cx, cz] = section.center;
  let ex = cx;
  let ez = cz;
  if (section.dir === "N") ez = cz + 5;
  else if (section.dir === "S") ez = cz - 5;
  else if (section.dir === "E") ex = cx - 5;
  else ex = cx + 5;
  teleportEye(ex, 2.12, ez);
  showToast(`${section.title}.`);
}

function teleportToVault() {
  if (currentDimension !== "overworld") {
    loadDimension("overworld");
  }
  if (importedWorld) { // no vault in the imported world
    teleportHome();
    return;
  }
  teleportEye(0, -2.88, 1.6);
  showToast("The secret vault.");
}

function travelToNav() {
  const item = NAV[selectedIndex];
  if (item) item.action();
}

// Fade to black, swap dimension at the peak, fade back in.
function travelTo(name) {
  if (traveling) {
    return;
  }
  traveling = true;
  portalCooldown = 2.5;
  audio.sfx("portal_travel", { volume: 0.7, rateMin: 0.96, rateMax: 1.04 });
  const fade = document.querySelector("#fade");
  if (fade) {
    fade.classList.add("show");
  }
  window.setTimeout(() => {
    loadDimension(name === "nether" ? "nether" : "overworld");
    showToast(name === "nether" ? "Welcome to the Nether." : "Back in the overworld.");
    if (fade) {
      fade.classList.remove("show");
    }
    window.setTimeout(() => {
      traveling = false;
    }, 400);
  }, 420);
}

// ---------- Building blocks ----------

// A rounded floating island: grass cap at topY, tapering body that fades to a point.
function buildIsland(cx, cz, radius, palette = {}) {
  const top = palette.top || "grass";
  const body = palette.body || "dirt";
  const base = palette.base || "stone";
  const topY = palette.topY ?? 0;
  for (let dx = -radius - 1; dx <= radius + 1; dx += 1) {
    for (let dz = -radius - 1; dz <= radius + 1; dz += 1) {
      const d = Math.hypot(dx, dz);
      if (d > radius + 0.35) {
        continue;
      }
      addBlock(cx + dx, topY, cz + dz, top, { locked: true });
      const depth = Math.max(1, Math.round(radius - d) + 1);
      for (let k = 1; k <= depth; k += 1) {
        addBlock(cx + dx, topY - k, cz + dz, k >= depth ? base : body, { locked: true });
      }
    }
  }
}

// A 3-wide walkway with glass railings and lantern posts, axis-aligned.
function buildBridge(ax, az, bx, bz, type = "dark_oak_planks") {
  const dx = Math.sign(bx - ax);
  const dz = Math.sign(bz - az);
  const steps = Math.max(Math.abs(bx - ax), Math.abs(bz - az));
  for (let i = 0; i <= steps; i += 1) {
    const x = ax + dx * i;
    const z = az + dz * i;
    const post = i % 4 === 0;
    // 3-wide dark-timber deck with low log railings; lanterns on the posts.
    if (dz !== 0) {
      for (let o = -1; o <= 1; o += 1) {
        addBlock(x + o, 0, z, type, { locked: true });
      }
      if (post) {
        addBlock(x - 1, 1, z, "dark_oak_log", { locked: true });
        addBlock(x + 1, 1, z, "dark_oak_log", { locked: true });
        addBlock(x - 1, 2, z, "lantern", { locked: true });
        addBlock(x + 1, 2, z, "lantern", { locked: true });
      }
    } else {
      for (let o = -1; o <= 1; o += 1) {
        addBlock(x, 0, z + o, type, { locked: true });
      }
      if (post) {
        addBlock(x, 1, z - 1, "dark_oak_log", { locked: true });
        addBlock(x, 1, z + 1, "dark_oak_log", { locked: true });
        addBlock(x, 2, z - 1, "lantern", { locked: true });
        addBlock(x, 2, z + 1, "lantern", { locked: true });
      }
    }
  }
}

// ---------- Imported real Minecraft world ----------

// Loads the world files and builds its meshes once. No-op if the files are absent.
async function loadImportedAssets(baker) {
  const [w, b, m] = await Promise.all(["world", "banners", "models"].map((name) =>
    fetch(`./assets/imported/${name}.json`).then((r) => (r.ok ? r.json() : null))));
  if (!w?.blocks?.length) return; // keep the procedural portfolio
  baker.ingest(m || {});
  importedWorld = w;
  importedBanners = b || [];
  importedSpawn = findSpawn(w);
  const lamps = LANTERN_SECTIONS.map((_, i) => lanternSpot(i).toArray());
  const textures = `${MC_ASSETS}/textures`;
  [world, sky] = await Promise.all([
    createWorld({ data: w, baker, texturesBase: textures, lamps, collides: (name) => !IMPORT_NONCOLLIDE.test(name) }),
    createSky({ scene, sun, hemiLight, texturesBase: textures, image })
  ]);
  const depth = cutoutDepthMaterial(world.texture);
  const materials = Object.fromEntries(["solid", "cutout", "blend"].map((kind) => [kind, blockMaterial({ map: world.texture, kind })]));
  worldMaterials.push(...Object.values(materials));
  for (const part of world.parts) {
    const mesh = new THREE.Mesh(part.geometry, materials[part.kind]);
    mesh.receiveShadow = true;
    mesh.castShadow = part.kind !== "blend";
    if (part.kind === "cutout") mesh.customDepthMaterial = depth;
    if (part.kind === "blend") { glass = { mesh, centers: part.centers, eye: new THREE.Vector3(1e9, 0, 0) }; mesh.renderOrder = 1; }
    world.group.add(mesh);
  }
  world.group.add(...await buildBanners());
  sky.setHeights(world.heights);
  sky.onShadowsNeeded(aimSun);

  // Preload project screenshots if present (drop <slug>.webp|png|jpg in assets/portfolio).
  for (const p of portfolio.projects) {
    const tryLoad = ([ext, ...rest]) => ext && loadImage(`${PORTFOLIO_IMG}/${p.slug}.${ext}`)
      .then((img) => { p._img = img; })
      .catch(() => tryLoad(rest));
    tryLoad(["webp", "png", "jpg"]);
  }
}

// Spawn in the middle of the central building, on the top glass disc of its well.
function findSpawn(w) {
  const floor = w.blocks.filter(([, , , p]) => w.palette[p].name === "purple_stained_glass");
  const top = Math.max(...floor.map(([, y]) => y));
  const disc = floor.filter(([, y]) => y === top);
  const middle = (axis) => Math.round(disc.reduce((sum, b) => sum + b[axis] - w.center[axis], 0) / disc.length);
  return new THREE.Vector3(middle(0), top - w.center[1] + 0.5 + PLAYER_EYE_HEIGHT + 0.05, middle(2));
}

function buildImportedWorld() {
  importedSolids.clear();
  importedShape.clear();
  for (const key of world.solids) importedSolids.add(key);
  for (const [key, boxes] of world.shapes) importedShape.set(key, boxes);
  scene.add(world.group);
  importedObjects.push(world.group);
  buildSpiritLanterns(importedSpawn);
}

// Fits the sun's shadow camera around the whole world and redraws the shadows.
function aimSun() {
  const { lo, hi } = world.bounds;
  const middle = new THREE.Vector3(...lo).add(new THREE.Vector3(...hi)).multiplyScalar(0.5);
  sun.target.position.copy(middle);
  sun.position.copy(middle).addScaledVector(light.uSunDir.value, 120);
  const cam = sun.shadow.camera;
  cam.position.copy(sun.position);
  cam.lookAt(middle);
  cam.updateMatrixWorld();
  const box = new THREE.Box3();
  for (let i = 0; i < 8; i += 1) {
    box.expandByPoint(new THREE.Vector3(i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]).applyMatrix4(cam.matrixWorldInverse));
  }
  Object.assign(cam, { left: box.min.x, right: box.max.x, bottom: box.min.y, top: box.max.y, near: -box.max.z, far: -box.min.z });
  cam.updateProjectionMatrix();
  renderer.shadowMap.needsUpdate = true;
}

// Banners: the game's 20x40 cloth under a wooden bar, hanging flat on the wall.
// One mesh per design; the cloth sways in the shader.
async function buildBanners() {
  const YAW = { south: 0, north: Math.PI, east: Math.PI / 2, west: -Math.PI / 2 };
  const designs = new Map();
  for (const banner of importedBanners) {
    if (!banner.wall) continue;
    const key = JSON.stringify([banner.base, banner.patterns]);
    if (!designs.has(key)) designs.set(key, []);
    designs.get(key).push(banner);
  }
  const base = await image(`${MC_ASSETS}/textures/entity/banner_base.png`);
  const W = 5 / 6, TOP = 0.354, H = 5 / 3, ROWS = 8;
  return Promise.all([...designs.values()].map(async (list) => {
    const { base: dye, patterns = [] } = list[0];
    const c = document.createElement("canvas"); c.width = 20; c.height = 42; // cloth, then the bar
    const x = c.getContext("2d");
    x.drawImage(tintRegion(base, 1, 1, 20, 40, BANNER_DYE[dye]), 0, 0);
    for (const { p, c: ink } of patterns) {
      const pattern = await image(`${MC_ASSETS}/textures/entity/banner/${BANNER_PATTERN[p]}.png`).catch(() => null);
      if (pattern) x.drawImage(tintRegion(pattern, 1, 1, 20, 40, BANNER_DYE[ink]), 0, 0);
    }
    x.drawImage(base, 2, 44, 20, 2, 0, 40, 20, 2);
    const map = new THREE.CanvasTexture(c);
    map.magFilter = THREE.NearestFilter; map.minFilter = THREE.NearestFilter; map.generateMipmaps = false;
    map.colorSpace = THREE.SRGBColorSpace;

    const pos = [], normal = [], uv = [], tex = [], shade = [], index = [];
    for (const b of list) {
      const [bx, by, bz] = [b.x - importedWorld.center[0], b.y - importedWorld.center[1], b.z - importedWorld.center[2]];
      const s = Math.sin(YAW[b.facing]), k = Math.cos(YAW[b.facing]);
      const [skyLevel, lampLevel] = world.lightAt(bx, by, bz);
      const strip = (points) => { // points: [x, y, out, u, v, sway]
        const v = pos.length / 3;
        for (const [px, py, out, u, t, sway] of points) {
          pos.push(bx + px * k + out * s, by + py, bz - px * s + out * k);
          normal.push(s, 0, k); uv.push(u, 1 - t / 42); tex.push(sway * 255, 1, 4, 0); shade.push(skyLevel * 255, lampLevel * 255, 255, 220);
        }
        for (let i = 0; i + 3 < points.length; i += 2) index.push(v + i, v + i + 2, v + i + 3, v + i, v + i + 3, v + i + 1);
      };
      strip(Array.from({ length: (ROWS + 1) * 2 }, (_, i) => {
        const t = (i >> 1) / ROWS;
        return [i & 1 ? W / 2 : -W / 2, TOP - t * H, -0.354, i & 1, t * 40, t * t];
      }));
      const bar = [[-W / 2, TOP, -0.34, 0, 40, 0], [W / 2, TOP, -0.34, 1, 40, 0], [-W / 2, TOP - 1 / 12, -0.34, 0, 42, 0], [W / 2, TOP - 1 / 12, -0.34, 1, 42, 0]];
      strip(bar);
    }
    const g = new THREE.BufferGeometry();
    const set = (name, array, size, normalized) => g.setAttribute(name, new THREE.BufferAttribute(array, size, normalized));
    set("position", new Float32Array(pos), 3); set("normal", new Float32Array(normal), 3); set("uv", new Float32Array(uv), 2);
    set("aTex", new Uint16Array(tex), 4); set("aLight", new Uint8Array(shade), 4, true);
    set("aTint", new Uint8Array((pos.length / 3) * 4).fill(255), 4, true);
    g.setIndex(index);
    const mesh = new THREE.Mesh(g, blockMaterial({ map, kind: "solid", single: true }));
    worldMaterials.push(mesh.material);
    mesh.receiveShadow = mesh.castShadow = true;
    return mesh;
  }));
}

function loadImage(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}
function tintRegion(img, sx, sy, sw, sh, hex) {
  const c = document.createElement("canvas"); c.width = sw; c.height = sh;
  const x = c.getContext("2d"); x.imageSmoothingEnabled = false;
  x.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  x.globalCompositeOperation = "multiply"; x.fillStyle = hex; x.fillRect(0, 0, sw, sh);
  x.globalCompositeOperation = "destination-in"; x.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  return c;
}

// ---------- Picture quality ----------

function setQuality(name) {
  quality = name;
  const q = QUALITY[name], fancy = name !== "off";
  sun.castShadow = renderer.shadowMap.enabled = fancy;
  sun.intensity = fancy ? Math.PI : 0;
  if (fancy && sun.shadow.mapSize.x !== q.shadow) {
    sun.shadow.mapSize.set(q.shadow, q.shadow);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  }
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  for (const material of [...worldMaterials, sky?.dome.material].filter(Boolean)) {
    if (fancy) { delete material.defines.VANILLA; material.defines.WAVES = ""; } else { material.defines.VANILLA = ""; delete material.defines.WAVES; }
  }
  scene.traverse((o) => { for (const m of [o.material].flat()) if (m) m.needsUpdate = true; });
  renderer.shadowMap.needsUpdate = true;
  fitPixels();
}
function fitPixels() {
  const [w, h] = [window.innerWidth, window.innerHeight];
  const limit = Math.sqrt(QUALITY[quality].pixels / (w * h));
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2, limit) * pixelScale);
  renderer.setSize(w, h);
}
// "Auto" starts from the kind of device and steps down while frames are slow.
function watchFrameRate(delta) {
  if (settings.shaders !== "auto" || document.hidden) return;
  frames.time += delta; frames.count += 1;
  if (frames.time < 4) return;
  const fps = frames.count / frames.time;
  frames.time = frames.count = 0;
  if (fps > 38 || !frames.warm) { frames.warm = true; return; }
  frames.warm = false; // let the next setting settle before judging it
  if (pixelScale > 0.75) { pixelScale -= 0.25; fitPixels(); }
  else if (quality === "fancy") setQuality("fast");
  else if (pixelScale > 0.5) { pixelScale = 0.5; fitPixels(); }
}

function drawFrame(delta) {
  sky?.update(delta);
  if (glass && glass.eye.distanceToSquared(camera.position) > 1) {
    glass.eye.copy(camera.position);
    sortFarToNear(glass.mesh.geometry, glass.centers, glass.eye);
  }
  renderer.info.reset();
  if (quality === "off" || !sky) {
    renderer.setRenderTarget(null);
    renderer.render(scene, camera);
  } else {
    const { samples, rays } = QUALITY[quality];
    postFx(scene, camera, { samples, rays, sunDir: light.uSunDir.value, rayColor: rayColor.copy(light.uSunColor.value).multiplyScalar(0.3) });
  }
  // Layer 1 (open panels) goes on top, untouched by light, fog and tone curve.
  renderer.autoClear = false;
  renderer.clearDepth();
  camera.layers.set(1);
  renderer.render(scene, camera);
  camera.layers.set(0);
  renderer.autoClear = true;
  watchFrameRate(delta);
}

// ---------- Spirit Lanterns (clickable holographic portfolio) + kitsune guide ----------

function shortUrl(u) { return (u || "").replace(/^https?:\/\//, "").replace(/^mailto:/, ""); }
function wrapText(text, n) {
  const words = (text || "").split(" ");
  const lines = [];
  let cur = "";
  for (const w of words) { if ((cur + " " + w).trim().length > n) { lines.push(cur.trim()); cur = w; } else { cur += " " + w; } }
  if (cur.trim()) lines.push(cur.trim());
  return lines;
}
function sectionLines(id) {
  if (id === "about") return [...L(portfolio.about)];
  if (id === "skills") return L(portfolio.skills).map((s) => "• " + s);
  if (id === "contact") {
    // Links render as clickable buttons (drawLinkButtons); here just the prose.
    return [T("contactIntro"), "", T("liveWork"), "  sorevis.com · ironlab.uz", "  anilay.com · montix.ai"];
  }
  return []; // projects render as cards, not text lines
}

function spriteFromCanvas(canvas, worldW) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearFilter;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false });
  const s = new THREE.Sprite(mat);
  s.scale.set(worldW, worldW * canvas.height / canvas.width, 1);
  return s;
}

function labelCanvas(text) {
  const c = document.createElement("canvas"); c.width = 256; c.height = 80;
  const x = c.getContext("2d");
  x.font = "bold 34px Monocraft, monospace"; x.textAlign = "center"; x.textBaseline = "middle";
  x.fillStyle = "rgba(0,0,0,0.55)"; x.fillText(text, 130, 44);
  x.fillStyle = "#fff7e0"; x.fillText(text, 128, 42);
  return c;
}
function makeLabelSprite(sec) {
  const s = spriteFromCanvas(labelCanvas(L(sec.title)), 1.5);
  s.userData.sec = sec;
  return s;
}

// A dark kanji painted on the lantern's paper (front decal).
function makeKanjiDecal(sec) {
  const c = document.createElement("canvas"); c.width = 64; c.height = 64;
  const x = c.getContext("2d");
  x.font = "52px serif"; x.textAlign = "center"; x.textBaseline = "middle";
  x.fillStyle = "rgba(38,20,10,0.82)"; x.fillText(sec.kanji, 32, 36);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(0.44, 0.44),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide })
  );
}

// Uses the REAL Minecraft lantern block model (fully textured + glowing), scaled
// up and wrapped in a section-coloured foxfire halo + a hanging chain & title.
function makeLanternMesh(sec) {
  const g = new THREE.Group();
  const lm = blockModels.lantern || blockModels.sea_lantern || blockModels.glow;
  const body = new THREE.Mesh(lm.geometry, lm.materials);
  body.scale.setScalar(2.3); // smaller lantern
  body.position.y = -0.05;
  // section-coloured glow behind the lantern so each reads as its own colour
  const halo = makeDiscSprite(sec.color, sec.color);
  halo.scale.setScalar(1.1);
  halo.material.blending = THREE.AdditiveBlending;
  halo.material.depthWrite = false;
  halo.material.opacity = 0.36;
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.5, 5), new THREE.MeshBasicMaterial({ color: 0x2a2118 }));
  chain.position.y = 0.66;
  const label = makeLabelSprite(sec); label.position.y = 0.98;
  g.add(halo, body, chain, label);
  g.userData.body = body;
  g.userData.halo = halo;
  g.userData.label = label;
  g.userData.sec = sec;
  return g;
}

// Places on a ring around the spawn, near eye level, clear of the pillars.
function lanternSpot(i) {
  const a = (i / LANTERN_SECTIONS.length) * Math.PI * 2 + Math.PI / 4;
  return new THREE.Vector3(importedSpawn.x + Math.cos(a) * 4.8, importedSpawn.y - 0.35, importedSpawn.z + Math.sin(a) * 4.8);
}

function buildSpiritLanterns(spawnEye) {
  lanterns.length = 0;
  visitedSections.clear();
  const cx = spawnEye.x, cz = spawnEye.z;
  const ly = spawnEye.y - 0.35; // raised so the lanterns hang nearer eye level
  const R = 4.8; // out from centre, with clearance from the shaft walls for the labels
  LANTERN_SECTIONS.forEach((sec, i) => {
    const a = (i / LANTERN_SECTIONS.length) * Math.PI * 2 + Math.PI / 4;
    const lx = cx + Math.cos(a) * R, lz = cz + Math.sin(a) * R;
    const g = makeLanternMesh(sec);
    g.position.set(lx, ly, lz);
    g.userData.baseY = ly; g.userData.phase = i * 1.5; g.userData.section = sec.id;
    scene.add(g);
    importedObjects.push(g);
    registerInteractable({ pos: new THREE.Vector3(lx, ly, lz), range: 7, mesh: g.userData.body, prompt: `read ${L(sec.title)}`, activate: () => openHologram(sec.id) });
    lanterns.push(g);
  });

  // Floating name/title plaque — a billboard at eye level on the north side of
  // the ring (open air, no beam, so it doesn't block the view or clip blocks).
  namePlaque = spriteFromCanvas(namePlaqueCanvas(), 3.6);
  namePlaque.position.set(cx, spawnEye.y, cz - 2.7);
  scene.add(namePlaque); importedObjects.push(namePlaque);

  spawnSpiritGuide(spawnEye);
}

function namePlaqueCanvas() {
  const W = 820, H = 180;
  const nc = document.createElement("canvas"); nc.width = W; nc.height = H;
  const nx = nc.getContext("2d");
  nx.textAlign = "center"; nx.textBaseline = "middle";
  const name = L(portfolio.owner);
  let fs = 56; nx.font = `bold ${fs}px Monocraft, monospace`;
  while (nx.measureText(name).width > W - 48 && fs > 22) { fs -= 2; nx.font = `bold ${fs}px Monocraft, monospace`; }
  nx.fillStyle = "rgba(0,0,0,0.55)"; nx.fillText(name, W / 2 + 2, 60);
  nx.fillStyle = "#fff7e0"; nx.fillText(name, W / 2, 58);
  nx.font = "22px Monocraft, monospace";
  nx.fillStyle = "#8fe0c8"; nx.fillText("@akasymov", W / 2, 100);
  const role = L(portfolio.role);
  let rs = 28; nx.font = `${rs}px Monocraft, monospace`;
  while (nx.measureText(role).width > W - 48 && rs > 16) { rs -= 2; nx.font = `${rs}px Monocraft, monospace`; }
  nx.fillStyle = "#ffd9a0"; nx.fillText(role, W / 2, 140);
  return nc;
}

// A small glowing kitsune-bi (fox-fire) wisp that follows the player and drifts
// toward the next un-read lantern.
function spawnSpiritGuide(spawnEye) {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 12), new THREE.MeshBasicMaterial({ color: 0xfff0b0 }));
  const halo = makeDiscSprite(0xffe1a0, 0xff7a2a); halo.scale.setScalar(0.42);
  halo.material.blending = THREE.AdditiveBlending; halo.material.depthWrite = false;
  const innerGlow = makeDiscSprite(0xffffff, 0xaee0ff); innerGlow.scale.setScalar(0.2);
  innerGlow.material.blending = THREE.AdditiveBlending; innerGlow.material.depthWrite = false;
  g.add(core, halo, innerGlow);
  g.position.copy(spawnEye);
  scene.add(g); importedObjects.push(g);
  // A comet-like foxfire tail that lags behind the head.
  const trail = [];
  for (let i = 0; i < 7; i += 1) {
    const k = 1 - i / 7;
    const m = makeDiscSprite(0xffc878, 0xff5a14);
    m.material.blending = THREE.AdditiveBlending; m.material.depthWrite = false;
    m.material.opacity = 0.42 * k;
    m.scale.setScalar(0.22 * k + 0.04);
    m.position.copy(spawnEye);
    scene.add(m); importedObjects.push(m);
    trail.push(m);
  }
  g.userData = { core, halo, trail };
  spiritGuide = g;
}

function hologramPageCount(secId) {
  if (secId === "projects") return portfolio.projects.length;
  if (secId === "experience") return portfolio.experience.length;
  return 1;
}

function roundRect(x, rx, ry, w, h, r) {
  x.beginPath();
  x.moveTo(rx + r, ry); x.arcTo(rx + w, ry, rx + w, ry + h, r); x.arcTo(rx + w, ry + h, rx, ry + h, r);
  x.arcTo(rx, ry + h, rx, ry, r); x.arcTo(rx, ry, rx + w, ry, r); x.closePath();
}

// Shared holographic chrome: teal glass, kanji watermark, scanlines, glowing
// accent frame with corner ticks, header + optional footer.
function drawHoloChrome(x, W, H, hex, title, kanji, footer) {
  x.fillStyle = "rgba(7,17,24,0.9)"; x.fillRect(0, 0, W, H);
  x.save();
  x.globalAlpha = 0.08; x.fillStyle = hex; x.font = "300px serif";
  x.textAlign = "right"; x.textBaseline = "bottom"; x.fillText(kanji, W - 8, H + 34);
  x.restore();
  x.fillStyle = "rgba(150,225,255,0.05)";
  for (let yy = 0; yy < H; yy += 4) x.fillRect(0, yy, W, 1);
  x.strokeStyle = hex; x.lineWidth = 4; x.strokeRect(7, 7, W - 14, H - 14);
  x.strokeStyle = "rgba(150,225,255,0.5)"; x.lineWidth = 1; x.strokeRect(13, 13, W - 26, H - 26);
  x.strokeStyle = hex; x.lineWidth = 3; const c = 22;
  [[16, 16, 1, 1], [W - 16, 16, -1, 1], [16, H - 16, 1, -1], [W - 16, H - 16, -1, -1]].forEach(([px, py, sx, sy]) => {
    x.beginPath(); x.moveTo(px, py + sy * c); x.lineTo(px, py); x.lineTo(px + sx * c, py); x.stroke();
  });
  x.textAlign = "left"; x.textBaseline = "top";
  x.fillStyle = hex; x.font = "bold 40px Monocraft, monospace"; x.fillText(title, 40, 28);
  x.fillStyle = hex; x.fillRect(40, 78, 210, 3);
  if (footer) {
    x.fillStyle = "rgba(190,235,255,0.85)"; x.font = "19px Monocraft, monospace"; x.textAlign = "center";
    x.fillText(footer, W / 2, H - 40); x.textAlign = "left";
  }
}

function drawTagChips(x, tags, px, py, maxX, hex) {
  x.font = "17px Monocraft, monospace"; x.textBaseline = "middle";
  let cx = px, cy = py;
  for (const tag of tags) {
    const w = x.measureText(tag).width + 22;
    if (cx + w > maxX) { cx = px; cy += 34; }
    x.fillStyle = "rgba(150,225,255,0.1)"; roundRect(x, cx, cy, w, 26, 6); x.fill();
    x.strokeStyle = hex; x.lineWidth = 1.2; roundRect(x, cx, cy, w, 26, 6); x.stroke();
    x.fillStyle = "#dff3ff"; x.fillText(tag, cx + 11, cy + 14);
    cx += w + 8;
  }
  x.textBaseline = "top";
  return cy + 38;
}

// The reserved project screenshot slot — draws the loaded image if present
// (assets/portfolio/<slug>.png), otherwise a captioned placeholder frame.
function drawScreenshotSlot(x, px, py, w, h, project, hex) {
  x.save();
  x.fillStyle = "rgba(3,10,14,0.9)"; roundRect(x, px, py, w, h, 8); x.fill();
  if (project._img) {
    // Contain-fit: show the WHOLE design, centred, with the dark slot as letterbox.
    const img = project._img, ir = img.width / img.height, br = w / h;
    let dw, dh;
    if (ir > br) { dw = w; dh = w / ir; } else { dh = h; dw = h * ir; }
    const dx = px + (w - dw) / 2, dy = py + (h - dh) / 2;
    roundRect(x, px, py, w, h, 8); x.clip();
    // Pull the brightest whites below the bloom threshold so the screenshot
    // doesn't blow out / glow on the holographic panel.
    x.filter = "brightness(0.8)";
    x.drawImage(img, dx, dy, dw, dh);
    x.filter = "none";
  } else {
    x.strokeStyle = hex; x.lineWidth = 1.5; x.setLineDash([8, 6]);
    roundRect(x, px + 2, py + 2, w - 4, h - 4, 6); x.stroke(); x.setLineDash([]);
    x.fillStyle = "rgba(190,235,255,0.6)"; x.textAlign = "center"; x.textBaseline = "middle";
    x.font = "20px Monocraft, monospace"; x.fillText("[ screenshot ]", px + w / 2, py + h / 2 - 12);
    x.font = "16px Monocraft, monospace"; x.fillStyle = "rgba(190,235,255,0.4)";
    x.fillText(shortUrl(project.live), px + w / 2, py + h / 2 + 16);
    x.textAlign = "left"; x.textBaseline = "top";
  }
  x.restore();
}

// Draws a row (or rows) of clickable link pills near the bottom of the panel and
// records their pixel hot-zones in hologramLinkRects. Returns the rows used.
const LINK_H = 38, LINK_PADL = 16, LINK_PADR = 8, LINK_SQ = 26, LINK_LBLGAP = 12, LINK_GAP = 12;
const LINK_FONT = "bold 17px Monocraft, monospace";
function linkButtonWidth(x, label) {
  x.font = LINK_FONT;
  return LINK_PADL + x.measureText(label.toUpperCase()).width + LINK_LBLGAP + LINK_SQ + LINK_PADR;
}
function linkRows(x, W, links) {
  if (!links.length) return 0;
  let rows = 1, used = 40;
  for (const l of links) {
    const w = linkButtonWidth(x, l.label);
    if (used + w > W - 40 && used > 40) { rows += 1; used = 40; }
    used += w + LINK_GAP;
  }
  return rows;
}
// Link buttons: a snug-to-text label followed by a small accent square holding an
// arrow — a clear, compact call-to-action, distinct from the outline tag chips.
function drawLinkButtons(x, startY, W, hex, links) {
  x.textBaseline = "middle";
  const h = LINK_H, sq = LINK_SQ;
  let cx = 40, cy = startY;
  for (const l of links) {
    const label = l.label.toUpperCase();
    const w = linkButtonWidth(x, l.label);
    if (cx + w > W - 40 && cx > 40) { cx = 40; cy += h + 12; }
    // body: dark glass with a glowing accent outline (width fits the text)
    x.fillStyle = "rgba(9,22,30,0.74)"; roundRect(x, cx, cy, w, h, 8); x.fill();
    x.strokeStyle = hex; x.lineWidth = 2; roundRect(x, cx, cy, w, h, 8); x.stroke();
    // label
    x.font = LINK_FONT; x.fillStyle = "#eaf6ff"; x.textAlign = "left";
    x.fillText(label, cx + LINK_PADL, cy + h / 2 + 1);
    // icon square with arrow
    const sx = cx + LINK_PADL + x.measureText(label).width + LINK_LBLGAP;
    const sy = cy + (h - sq) / 2;
    x.save(); x.shadowColor = hex; x.shadowBlur = 8;
    x.fillStyle = hex; roundRect(x, sx, sy, sq, sq, 5); x.fill();
    x.restore();
    x.fillStyle = "#06141c"; x.font = "bold 18px Monocraft, monospace"; x.textAlign = "center";
    x.fillText("→", sx + sq / 2, sy + sq / 2 + 1);
    x.textAlign = "left";
    hologramLinkRects.push({ x: cx, y: cy, w, h, href: l.href });
    cx += w + LINK_GAP;
  }
  x.textBaseline = "top";
}

// Renders one page of a section to a canvas (projects = one card per project).
function drawHologramPage(sec, page) {
  hologramLinkRects = [];
  const wide = sec.id === "projects" || sec.id === "experience";
  const W = wide ? 880 : 780;
  const hex = "#" + sec.color.toString(16).padStart(6, "0");
  const c = document.createElement("canvas");
  const x = c.getContext("2d");
  const title = L(sec.title);
  const links = holoLinksFor(sec.id, page);

  if (sec.id === "projects") {
    const p = portfolio.projects[page];
    const blurbLines = wrapText(L(p.blurb), 64);
    const shotY = 112, shotH = Math.round((W - 80) * 2 / 3);
    c.width = W;
    const rows = linkRows(x, W, links);
    const H = shotY + shotH + 84 + blurbLines.length * 27 + rows * 54 + 64;
    c.height = H;
    drawHoloChrome(x, W, H, hex, p.title, sec.kanji, `◂   ${page + 1} / ${portfolio.projects.length}   ▸      ${T("flip")}`);
    x.fillStyle = "rgba(190,235,255,0.82)"; x.font = "19px Monocraft, monospace";
    x.fillText(L(p.role), 40, 88);
    drawScreenshotSlot(x, 40, shotY, W - 80, shotH, p, hex);
    let yy = drawTagChips(x, p.tags, 40, shotY + shotH + 18, W - 40, hex);
    x.fillStyle = "#dbeefb"; x.font = "20px Monocraft, monospace"; yy += 6;
    for (const ln of blurbLines) { x.fillText(ln, 40, yy); yy += 27; }
    drawLinkButtons(x, H - rows * 54 - 50, W, hex, links);
  } else if (sec.id === "experience") {
    const e = portfolio.experience[page];
    const hasMeta = Boolean(e.role || e.dates);
    const bulletLines = [];
    for (const b of L(e.bullets)) {
      const w = wrapText(b, 64);
      w.forEach((ln, i) => bulletLines.push((i === 0 ? "•  " : "   ") + ln));
      bulletLines.push("");
    }
    const top = hasMeta ? 158 : 116;
    c.width = W;
    const rows = linkRows(x, W, links);
    const H = top + bulletLines.length * 27 + rows * 54 + 64;
    c.height = H;
    drawHoloChrome(x, W, H, hex, L(e.company), sec.kanji, `◂   ${page + 1} / ${portfolio.experience.length}   ▸      ${T("flip")}`);
    if (e.role) { x.fillStyle = "#dbeefb"; x.font = "21px Monocraft, monospace"; x.fillText(L(e.role), 40, 92); }
    if (e.dates) { x.fillStyle = "rgba(190,235,255,0.72)"; x.font = "17px Monocraft, monospace"; x.fillText(L(e.dates), 40, 122); }
    x.fillStyle = "#dbeefb"; x.font = "19px Monocraft, monospace";
    let yy = top; for (const ln of bulletLines) { x.fillText(ln, 40, yy); yy += 27; }
    if (links.length) drawLinkButtons(x, H - rows * 54 - 44, W, hex, links);
  } else {
    const raw = sectionLines(sec.id);
    const lines = [];
    for (const ln of raw) {
      if (!ln) { lines.push(""); continue; }
      for (const w of wrapText(ln, 54)) lines.push(w);
    }
    const headH = 110, lineH = 30;
    c.width = W;
    const rows = linkRows(x, W, links);
    const H = Math.max(300, headH + lines.length * lineH + rows * 54 + 44);
    c.height = H;
    drawHoloChrome(x, W, H, hex, title, sec.kanji, null);
    x.fillStyle = "#dbeefb"; x.font = "21px Monocraft, monospace";
    let yy = headH; for (const ln of lines) { x.fillText(ln, 40, yy); yy += lineH; }
    if (links.length) drawLinkButtons(x, H - rows * 54 - 14, W, hex, links);
  }
  return c;
}

function ensureHologramMesh() {
  if (hologramMesh) return;
  hologramMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  hologramMesh.renderOrder = 999;
  hologramGlow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x6fe0ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  hologramGlow.position.z = -0.02; hologramGlow.scale.set(1.05, 1.08, 1);
  hologramMesh.add(hologramGlow);
  hologramMesh.renderOrder = 999;
  scene.add(hologramMesh);
}

function renderHologramPage() {
  const sec = LANTERN_SECTIONS.find((s) => s.id === hologramSection);
  if (!sec || !hologramMesh) return;
  const canvas = drawHologramPage(sec, hologramPage);
  hologramCanvasW = canvas.width; hologramCanvasH = canvas.height;
  if (hologramMesh.material.map) hologramMesh.material.map.dispose();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.LinearFilter;
  hologramMesh.material.map = tex; hologramMesh.material.needsUpdate = true;
  const aspect = canvas.width / canvas.height;
  const h = (sec.id === "projects" || sec.id === "experience") ? 3.0 : 2.6; // bigger project/experience panels
  hologramMesh.scale.set(h * aspect, h, 1);
}

function openHologram(id) {
  if (hologramSection === id && hologramTarget > 0) { closeHologram(); return; } // toggle
  const sec = LANTERN_SECTIONS.find((s) => s.id === id);
  if (!sec) return;
  ensureHologramMesh();
  hologramSection = id;
  hologramPage = 0;
  renderHologramPage();
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir); dir.y = 0;
  if (dir.lengthSq() < 1e-5) dir.set(0, 0, -1);
  dir.normalize();
  const camPos = controls.getObject().position;
  hologramAnchor = camPos.clone().add(dir.multiplyScalar(3.3)); hologramAnchor.y = camPos.y + 0.05;
  hologramMesh.position.copy(hologramAnchor);
  hologramMesh.visible = true;
  hologramTarget = 1; hologramFade = Math.min(hologramFade, 0.25);
  setTouchHoloNav(true);
  audio.sfx("click", { volume: 0.45, rateMin: 0.95, rateMax: 1.05 });
  tut.traveled = true; // completes the "read a lantern" tutorial step
  visitedSections.add(id);
  if (visitedSections.size === LANTERN_SECTIONS.length) showAdvancement("The Whole Story", "knowledge_book");
}

function pageHologram(dir) {
  if (!hologramSection || hologramTarget <= 0) return;
  const count = hologramPageCount(hologramSection);
  if (count <= 1) return;
  hologramPage = (hologramPage + dir + count) % count;
  renderHologramPage();
  audio.sfx("click", { volume: 0.3, rateMin: 1.2, rateMax: 1.35 });
}

function closeHologram() {
  hologramTarget = 0;
  hologramSection = null;
  setTouchHoloNav(false);
}

function updateSpirit(delta) {
  const t = clock.getElapsedTime();
  // Lanterns: gentle bob + spin; brighten the one under the crosshair.
  let hotG = null;
  if ((controls.isLocked || touchActive) && !modalOpen && lanterns.length) {
    raycaster.setFromCamera(centerPoint, camera);
    const bodies = lanterns.map((g) => g.userData.body);
    const hit = raycaster.intersectObjects(bodies, false).find((e) => e.distance <= REACH + 1.5);
    if (hit) hotG = lanterns.find((g) => g.userData.body === hit.object) || null;
  }
  // Show the hovered lantern's name on-screen (replaces the clipped 3D labels).
  const hotId = hotG ? hotG.userData.sec.id : null;
  if (hotId !== lastHoveredSection) {
    lastHoveredSection = hotId;
    if (hotG) showItemName(L(hotG.userData.sec.title));
  }
  // Crosshair cue: highlight when a lantern (or an open hologram link) is clickable.
  let clickable = !!hotG;
  if (!clickable && hologramSection && hologramTarget > 0 && hologramLinkRects.length) {
    raycaster.setFromCamera(centerPoint, camera);
    const h2 = raycaster.intersectObject(hologramMesh, false)[0];
    if (h2 && h2.uv) {
      const px = h2.uv.x * hologramCanvasW, py = (1 - h2.uv.y) * hologramCanvasH;
      clickable = hologramLinkRects.some((r) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h);
    }
  }
  if (crosshairEl) crosshairEl.classList.toggle("interact", clickable);
  for (const g of lanterns) {
    g.position.y = g.userData.baseY + Math.sin(t * 1.6 + g.userData.phase) * 0.1;
    g.rotation.y += delta * 0.5;
    const isHot = g === hotG;
    g.scale.setScalar(g.scale.x + ((isHot ? 1.22 : 1) - g.scale.x) * Math.min(1, delta * 10));
    if (g.userData.halo) g.userData.halo.material.opacity = isHot ? 0.55 : 0.36;
  }

  // Hologram: billboard to the camera + fade. Hold it perfectly steady while the
  // player is looking at it (so the screenshot/text don't blink); a faint shimmer
  // otherwise.
  if (hologramMesh && hologramMesh.visible) {
    hologramFade += (hologramTarget - hologramFade) * Math.min(1, delta * 6);
    let looking = false;
    if (hologramTarget > 0 && (controls.isLocked || touchActive)) {
      raycaster.setFromCamera(centerPoint, camera);
      looking = raycaster.intersectObject(hologramMesh, false).length > 0;
    }
    const flick = looking ? 1 : (0.985 + Math.sin(t * 6) * 0.015); // steady when read, faint shimmer otherwise
    hologramMesh.material.opacity = hologramFade * flick;
    if (hologramGlow) hologramGlow.material.opacity = hologramFade * 0.2 * flick;
    const camPos = controls.getObject().position;
    if (hologramAnchor) hologramMesh.position.set(hologramAnchor.x, hologramAnchor.y, hologramAnchor.z);
    hologramMesh.lookAt(camPos.x, hologramMesh.position.y, camPos.z);
    if (hologramTarget > 0 && hologramAnchor && camPos.distanceTo(hologramAnchor) > 7) closeHologram();
    if (hologramTarget === 0 && hologramFade < 0.02) hologramMesh.visible = false;
  }

  // Kitsune wisp: a small flickering foxfire that hovers just to the lower-right
  // of the camera and trails behind. It stays close (no drifting off across the
  // view) so it never blocks sight or wanders far.
  if (spiritGuide) {
    camera.getWorldDirection(_spiritDir); _spiritDir.y = 0;
    if (_spiritDir.lengthSq() < 1e-5) _spiritDir.set(0, 0, -1);
    _spiritDir.normalize();
    _spiritRight.set(-_spiritDir.z, 0, _spiritDir.x);
    const camPos = controls.getObject().position;
    _spiritTarget.copy(camPos).addScaledVector(_spiritDir, 1.1).addScaledVector(_spiritRight, 0.7);
    _spiritTarget.y = camPos.y - 0.6 + Math.sin(t * 2.2) * 0.1; // sits below the sightline
    spiritGuide.position.lerp(_spiritTarget, Math.min(1, delta * 3.5));
    const fl = 0.9 + Math.sin(t * 13) * 0.08 + Math.sin(t * 29) * 0.04; // candle flicker
    spiritGuide.userData.core.scale.setScalar(fl);
    spiritGuide.userData.halo.material.opacity = 0.7 * fl;
    let lead = spiritGuide.position;
    for (const mote of spiritGuide.userData.trail) {
      mote.position.lerp(lead, Math.min(1, delta * 12));
      lead = mote.position;
    }
  }
}

function buildTree(x, z, height = 3) {
  for (let h = 1; h <= height; h += 1) {
    addBlock(x, h, z, "wood", { locked: true });
  }
  for (let dx = -1; dx <= 1; dx += 1) {
    for (let dz = -1; dz <= 1; dz += 1) {
      addBlock(x + dx, height + 1, z + dz, "leaves", { locked: true });
    }
  }
  addBlock(x, height + 2, z, "leaves", { locked: true });
  addBlock(x + 1, height + 1, z + 1, "leaves", { locked: true });
}

// ---------- Japanese-style architecture helpers ----------

function stair(x, y, z, type, outward, flip = false) {
  addBlock(x, y, z, type, { locked: true, rotY: STAIR_OUT[outward], flipX: flip });
}

// A pink cherry-blossom tree (cherry_log trunk + untinted pink cherry_leaves).
function buildCherryTree(x, z, height = 4) {
  for (let h = 1; h <= height; h += 1) {
    addBlock(x, h, z, "cherry_log", { locked: true });
  }
  const top = height;
  const leaf = (dx, dy, dz) => addBlock(x + dx, top + dy, z + dz, "cherry_leaves", { locked: true });
  // broad lower ring
  for (let dx = -2; dx <= 2; dx += 1) {
    for (let dz = -2; dz <= 2; dz += 1) {
      if (Math.abs(dx) === 2 && Math.abs(dz) === 2) continue; // clip corners -> rounded
      leaf(dx, 0, dz);
    }
  }
  // upper cap
  for (let dx = -1; dx <= 1; dx += 1) {
    for (let dz = -1; dz <= 1; dz += 1) {
      leaf(dx, 1, dz);
    }
  }
  leaf(0, 2, 0);
  // a few drooping clusters
  leaf(2, -1, 0); leaf(-2, -1, 0); leaf(0, -1, 2); leaf(0, -1, -2);
}

// A vermillion torii gate. axis "x" => beam runs along X (walk through along Z).
function buildTorii(cx, cz, axis, height = 4) {
  const along = axis === "x"; // beam along X
  const post = (o) => {
    const px = along ? cx + o : cx;
    const pz = along ? cz : cz + o;
    for (let h = 1; h <= height; h += 1) addBlock(px, h, pz, "red_concrete", { locked: true });
  };
  post(-2); post(2);
  const beam = (o, y, type) => {
    const bx = along ? cx + o : cx;
    const bz = along ? cz : cz + o;
    addBlock(bx, y, bz, type, { locked: true });
  };
  // nuki (lower tie beam) between the pillars
  for (let o = -2; o <= 2; o += 1) beam(o, height - 1, "dark_oak_log");
  // shimaki + kasagi (the two top beams), overhanging the pillars by one
  for (let o = -3; o <= 3; o += 1) beam(o, height + 1, "red_concrete");
  for (let o = -3; o <= 3; o += 1) beam(o, height + 2, "deepslate_tiles");
  // gold gakuzuka plaque under the centre of the top beam
  beam(0, height, "gold_block");
  // upturned ends (stairs) on the dark kasagi for the classic flared silhouette
  if (along) {
    stair(cx - 3, height + 3, cz, "deepslate_tile_stairs", "W");
    stair(cx + 3, height + 3, cz, "deepslate_tile_stairs", "E");
  } else {
    stair(cx, height + 3, cz - 3, "deepslate_tile_stairs", "N");
    stair(cx, height + 3, cz + 3, "deepslate_tile_stairs", "S");
  }
}

// A stone lantern (tōrō): pedestal, post, glowing fire box, flared little roof.
function buildStoneLantern(x, z) {
  addBlock(x, 1, z, "polished_andesite", { locked: true });
  addBlock(x, 2, z, "andesite", { locked: true });
  addBlock(x, 3, z, "sea_lantern", { locked: true }); // fire box (emits light)
  // tiny flared roof
  stair(x + 1, 4, z, "deepslate_tile_stairs", "E");
  stair(x - 1, 4, z, "deepslate_tile_stairs", "W");
  stair(x, 4, z + 1, "deepslate_tile_stairs", "S");
  stair(x, 4, z - 1, "deepslate_tile_stairs", "N");
  addBlock(x, 4, z, "deepslate_tiles", { locked: true });
  addBlock(x, 5, z, "deepslate_tile_slab", { locked: true }); // finial
}

// A stepped, flared hip roof centred on (cx,cz). Bottom ring at radius `half`
// (overhangs the walls); steps inward & up to a ridge cap. Stairs face outward
// so the eaves slope down and out like a pagoda roof.
function hipRoof(cx, cz, half, baseY, tileType, stairType) {
  let h = half;
  let y = baseY;
  while (h >= 1) {
    for (let dx = -h; dx <= h; dx += 1) {
      for (let dz = -h; dz <= h; dz += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== h) continue; // edge ring only
        const cornerX = Math.abs(dx) === h;
        const cornerZ = Math.abs(dz) === h;
        if (cornerX && cornerZ) {
          addBlock(cx + dx, y, cz + dz, tileType, { locked: true }); // corner block
        } else if (cornerX) {
          stair(cx + dx, y, cz + dz, stairType, dx > 0 ? "E" : "W");
        } else {
          stair(cx + dx, y, cz + dz, stairType, dz > 0 ? "S" : "N");
        }
      }
    }
    h -= 1;
    y += 1;
  }
  addBlock(cx, y, cz, tileType, { locked: true }); // ridge cap
}

// Hollow square walls with corner posts, a paper-screen window band, and a
// doorway on `openDir` (one of N/S/E/W) cut through the lower two rows.
function buildWalls(cx, cz, half, y0, y1, wallType, postType, openDir) {
  for (let y = y0; y <= y1; y += 1) {
    for (let dx = -half; dx <= half; dx += 1) {
      for (let dz = -half; dz <= half; dz += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== half) continue; // wall ring only
        // doorway: centre of the front wall, lower two rows
        const door = openDir
          && y <= y0 + 1
          && ((openDir === "S" && dz === half && dx === 0)
            || (openDir === "N" && dz === -half && dx === 0)
            || (openDir === "E" && dx === half && dz === 0)
            || (openDir === "W" && dx === -half && dz === 0));
        if (door) continue;
        const corner = Math.abs(dx) === half && Math.abs(dz) === half;
        let type = corner ? postType : wallType;
        // shoji window band: middle row, non-corner -> translucent white screen
        if (!corner && y > y0 && y < y1 && (dx === 0 || dz === 0)) {
          type = "white_glass";
        }
        addBlock(cx + dx, y, cz + dz, type, { locked: true });
      }
    }
  }
}

// A single-storey shrine hall: raised stone base, plaster walls w/ shoji
// windows + dark timber posts, and a flared hip roof. Door faces `front`.
function buildHall(bx, bz, front, accent = "white_concrete") {
  for (let dx = -3; dx <= 3; dx += 1) {
    for (let dz = -3; dz <= 3; dz += 1) {
      const edge = Math.abs(dx) === 3 || Math.abs(dz) === 3;
      addBlock(bx + dx, 1, bz + dz, edge ? "stone_bricks" : "smooth_stone", { locked: true });
    }
  }
  buildWalls(bx, bz, 2, 2, 4, accent, "dark_oak_log", front);
  hipRoof(bx, bz, 3, 5, "deepslate_tiles", "deepslate_tile_stairs");
}

// A two-tier pagoda tower with stacked flared roofs and a golden finial.
function buildPagoda(bx, bz, front) {
  for (let dx = -2; dx <= 2; dx += 1) {
    for (let dz = -2; dz <= 2; dz += 1) {
      const edge = Math.abs(dx) === 2 || Math.abs(dz) === 2;
      addBlock(bx + dx, 1, bz + dz, edge ? "stone_bricks" : "polished_andesite", { locked: true });
    }
  }
  buildWalls(bx, bz, 2, 2, 4, "white_concrete", "dark_oak_log", front); // lower storey
  hipRoof(bx, bz, 3, 5, "deepslate_tiles", "deepslate_tile_stairs"); // first roof
  buildWalls(bx, bz, 1, 7, 8, "cherry_planks", "dark_oak_log"); // upper storey
  hipRoof(bx, bz, 2, 9, "deepslate_tiles", "deepslate_tile_stairs"); // crown roof
  addBlock(bx, 11, bz, "gold_block", { locked: true });
  addBlock(bx, 12, bz, "lantern", { locked: true }); // glowing sōrin finial
}

// ---------- Overworld ----------

function buildOverworld() {
  buildIsland(0, 0, 7, { top: "grass", body: "dirt", base: "stone" });
  buildHubCenter();
  buildVault();
  buildNetherPortal();

  for (const section of SECTIONS) {
    const [cx, cz] = section.center;
    buildIsland(cx, cz, 6, { top: "grass", body: "dirt", base: "stone" });
    if (section.dir === "N") buildBridge(0, -8, 0, -24);
    if (section.dir === "S") buildBridge(0, 8, 0, 24);
    if (section.dir === "E") buildBridge(8, 0, 24, 0);
    if (section.dir === "W") buildBridge(-8, 0, -24, 0);
    decorateSection(section);
  }

  buildClouds();
}

// Unit vector pointing from the hub toward a section island (also = away dir).
function awayVec(section) {
  if (section.dir === "N") return [0, -1];
  if (section.dir === "S") return [0, 1];
  if (section.dir === "E") return [1, 0];
  return [-1, 0]; // W
}

function buildHubCenter() {
  // Central shrine marker: dark-timber pillar topped by a glowing beacon.
  addBlock(0, 1, 0, "polished_andesite", { locked: true });
  addBlock(0, 2, 0, "dark_oak_log", { locked: true });
  addBlock(0, 3, 0, "sea_lantern", { locked: true });

  // A grand torii gate framing the spawn point (player spawns just south of it).
  buildTorii(0, 5, "x", 5);

  // Cherry blossoms in the four corners of the plaza.
  buildCherryTree(-5, -5, 4);
  buildCherryTree(5, 5, 4);
  buildCherryTree(-5, 5, 3);
  buildCherryTree(5, -5, 3);

  // Stone lanterns flanking each bridge mouth.
  for (const [lx, lz] of [[-2, -6], [2, -6], [-2, 6], [2, 6], [-6, -2], [-6, 2], [6, -2], [6, 2]]) {
    buildStoneLantern(lx, lz);
  }

  addSign(portfolio.owner, new THREE.Vector3(0, 5.1, 0), 4.4, "#ffffff");
  addSign(portfolio.role, new THREE.Vector3(0, 4.4, 0), 3.2, "#ffd9a0");
}

function decorateSection(section) {
  const [cx, cz] = section.center;
  const [ax, az] = awayVec(section);
  const front = HUB_FACING[section.dir];
  const spot = lecternSpot(section);

  // Main building, set back from the hub so the lectern sits in its forecourt.
  const bx = cx + ax * 2;
  const bz = cz + az * 2;
  if (section.theme === "projects") {
    buildPagoda(bx, bz, front);
  } else if (section.theme === "skills") {
    buildHall(bx, bz, front, "white_concrete");
  } else if (section.theme === "about") {
    buildHall(bx, bz, front, "cherry_planks");
  } else {
    buildHall(bx, bz, front, "bamboo_planks");
  }

  // Entrance torii where the bridge meets the island + flanking stone lanterns.
  const ex = cx - ax * 6;
  const ez = cz - az * 6;
  buildTorii(ex, ez, ax !== 0 ? "z" : "x", 4);
  if (ax !== 0) {
    buildStoneLantern(ex, ez - 2);
    buildStoneLantern(ex, ez + 2);
  } else {
    buildStoneLantern(ex - 2, ez);
    buildStoneLantern(ex + 2, ez);
  }

  // Cherry blossoms framing the forecourt (perpendicular to the approach).
  const px = az; // perpendicular axis
  const pz = ax;
  buildCherryTree(cx + px * 4 + ax, cz + pz * 4 + az, 3);
  buildCherryTree(cx - px * 4 + ax, cz - pz * 4 + az, 3);

  // Theme accents in the forecourt: a small rock/ore garden for skills, etc.
  if (section.theme === "skills") {
    const ores = ["diamond_block", "emerald_block", "lapis_block", "gold_block", "iron_block", "redstone_block"];
    [[-3, 0], [3, 0], [0, -3], [-3, 3], [3, 3]].forEach(([ox, oz], i) => {
      addBlock(cx + ox, 1, cz + oz, ores[i % ores.length], { locked: true });
    });
  }

  placeLectern(spot.x, spot.z, spot.face, section);
  // Title banner floating in the forecourt, facing the hub (between lectern & bridge).
  addSign(section.title, new THREE.Vector3(cx - ax * 4.5, 3.4, cz - az * 4.5), 3.0, "#ffd9a0");
}

// Where a section's lectern sits (just inside the island, facing the hub).
function lecternSpot(section) {
  const [cx, cz] = section.center;
  if (section.dir === "N") return { x: cx, z: cz + 3, face: 0 };
  if (section.dir === "S") return { x: cx, z: cz - 3, face: Math.PI };
  if (section.dir === "E") return { x: cx - 3, z: cz, face: -Math.PI / 2 };
  return { x: cx + 3, z: cz, face: Math.PI / 2 };
}

// Places the real Minecraft lectern with an open book resting on its slanted
// top, makes the block solid, and wires it to open the section's book GUI.
function placeLectern(x, z, face, section) {
  const group = new THREE.Group();
  const render = blockModels.lectern_block;
  group.add(new THREE.Mesh(render.geometry, render.materials));

  const book = createLecternBook();
  book.position.set(0, 0.6, 0.02);
  book.rotation.x = -0.42; // lie flat on the lectern's slanted reading surface
  group.add(book);

  group.position.set(x, 1, z);
  group.rotation.y = face;
  scene.add(group);
  decorations.push(group);
  solidProps.add(blockKey(x, 1, z)); // make the lectern a solid obstacle

  registerInteractable({
    pos: new THREE.Vector3(x, 1, z),
    range: 3,
    mesh: group,
    prompt: `read the ${section.title} book`,
    activate: () => openBook(section)
  });
}

// Loads a single block/item texture for a standalone mesh (nearest-filtered).
function loadPixelTexture(path) {
  const texture = new THREE.TextureLoader().load(`${MC_ASSETS}/textures/${path}.png`);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// A lever as a static cobblestone base + a handle that pivots (flips) on use.
// The real Minecraft lever block model (cobblestone base + wooden handle).
function createLeverMesh() {
  const render = blockModels.lever;
  return new THREE.Mesh(render.geometry, render.materials);
}

// Maps a PlaneGeometry's UVs to a rectangle of the 64x32 book atlas (top-left
// origin in atlas pixels; texture is flipY so atlas row 0 -> v=1).
function setAtlasUV(geo, ax, ay, aw, ah) {
  const u0 = ax / 64;
  const u1 = (ax + aw) / 64;
  const v0 = 1 - (ay + ah) / 32;
  const v1 = 1 - ay / 32;
  const uv = geo.attributes.uv;
  uv.setXY(0, u0, v1); // top-left vertex
  uv.setXY(1, u1, v1); // top-right
  uv.setXY(2, u0, v0); // bottom-left
  uv.setXY(3, u1, v0); // bottom-right
  uv.needsUpdate = true;
}

// Crops the 64x32 book atlas to a region (sampled on every face of a box).
function croppedBookTex(ax, ay, aw, ah) {
  const tex = loadPixelTexture("entity/enchanting_table_book");
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.offset.set(ax / 64, 1 - (ay + ah) / 32);
  tex.repeat.set(aw / 64, ah / 32);
  return tex;
}

// A 3D open book (real volume): two leather covers + a stacked page block per
// side, hinged into a V, textured from the enchanting_table_book atlas.
function createLecternBook() {
  const s = 0.07; // world units per texture pixel (fills the lectern top)
  const coverMat = new THREE.MeshLambertMaterial({ map: croppedBookTex(0, 0, 6, 10) });
  const pageMat = new THREE.MeshLambertMaterial({ map: croppedBookTex(0, 10, 5, 8) });
  const spineMat = new THREE.MeshLambertMaterial({ map: croppedBookTex(12, 0, 2, 10) });
  const coverT = 0.04;
  const pageT = 0.06;

  const half = (dir) => {
    const g = new THREE.Group();
    const cover = new THREE.Mesh(new THREE.BoxGeometry(6 * s, coverT, 10 * s), coverMat);
    cover.position.set(dir * 3 * s, 0, 0);
    const pages = new THREE.Mesh(new THREE.BoxGeometry(5 * s, pageT, 8.4 * s), pageMat);
    pages.position.set(dir * 2.8 * s, (coverT + pageT) / 2, 0);
    g.add(cover, pages);
    g.rotation.z = -dir * 0.16; // open into a shallow V (hinged at the spine)
    return g;
  };

  const group = new THREE.Group();
  const spine = new THREE.Mesh(new THREE.BoxGeometry(2 * s, coverT + 0.01, 10 * s), spineMat);
  group.add(half(1), half(-1), spine);
  return group;
}

// ---------- Nether portal (overworld) ----------

// A standing nether portal whose interior is walkable straight in from ground
// level: obsidian threshold at y0, 2x3 portal interior at y1..3, frame around.
function buildPortal(px, pz, label) {
  for (let dx = -1; dx <= 2; dx += 1) {
    addBlock(px + dx, 0, pz, "obsidian", { locked: true }); // threshold (flush with ground)
    addBlock(px + dx, 4, pz, "obsidian", { locked: true }); // lintel
  }
  for (let dy = 1; dy <= 3; dy += 1) {
    addBlock(px - 1, dy, pz, "obsidian", { locked: true });
    addBlock(px + 2, dy, pz, "obsidian", { locked: true });
  }
  // The portal is 6 individual thin 2D panes (one per interior cell), centered.
  const portalTex = blockModels.nether_portal?.materials?.[0]?.map || null;
  const panes = [];
  for (let dx = 0; dx <= 1; dx += 1) {
    for (let dy = 1; dy <= 3; dy += 1) {
      const pane = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({
          map: portalTex,
          color: portalTex ? 0xffffff : 0xa45cff,
          transparent: true,
          opacity: 0.82,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      pane.position.set(px + dx, dy, pz);
      scene.add(pane);
      decorations.push(pane);
      panes.push(pane);
      portalBlocks.add(blockKey(px + dx, dy, pz));
    }
  }
  animators.push((t) => {
    const o = 0.66 + Math.sin(t * 3) * 0.16;
    for (const pane of panes) {
      pane.material.opacity = o;
    }
  });
}

function buildNetherPortal() {
  buildPortal(-4, -5, "Nether Portal");
}

// ---------- Secret vault + redstone door (overworld) ----------

function buildVault() {
  // A sealed treasure room inside the hub body (7x7 footprint, 3 tall). Reached
  // by the lever (the "redstone door") or the navbar Vault item.
  const floorY = -5;
  const ceilY = -1;
  for (let x = -3; x <= 3; x += 1) {
    for (let z = -3; z <= 3; z += 1) {
      addBlock(x, floorY, z, "stone_bricks", { locked: true });
      addBlock(x, ceilY, z, "stone_bricks", { locked: true });
      const wall = Math.abs(x) === 3 || Math.abs(z) === 3;
      for (let y = floorY + 1; y <= ceilY - 1; y += 1) {
        const existing = blockMap.get(blockKey(x, y, z));
        if (existing) {
          scene.remove(existing.mesh);
          removeRaycastTarget(existing.mesh);
          blockMap.delete(blockKey(x, y, z));
        }
        if (wall) {
          addBlock(x, y, z, x % 2 === 0 && y === -3 ? "glow" : "stone_bricks", { locked: true });
        }
      }
    }
  }

  // Ceiling lights.
  for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2], [0, 0]]) {
    addBlock(x, ceilY, z, "sea_lantern", { locked: true });
  }

  // Treasure displayed along the back wall (z = -2), centre kept clear.
  const treasure = ["gold_block", "diamond_block", "emerald_block", "lapis_block", "iron_block"];
  treasure.forEach((type, index) => {
    const x = index - 2; // -2..2
    addBlock(x, -4, -2, type, { locked: true });
    addBlock(x, -3, -2, type, { locked: true });
  });
  addBlock(0, -2, -2, "diamond_block", { locked: true });
  addPointLight(0, -3, 0, 0xbfe6ff, 1.0, 12); // light up the vault room

  // Carve a 1-wide shaft from the surface down into the vault, covered by an
  // iron hatch (the "redstone door") that the lever slides open.
  const hx = 2;
  const hz = 2;
  for (const cy of [0, -1]) {
    const existing = blockMap.get(blockKey(hx, cy, hz));
    if (existing) {
      scene.remove(existing.mesh);
      removeRaycastTarget(existing.mesh);
      blockMap.delete(blockKey(hx, cy, hz));
    }
  }
  const hatch = new THREE.Mesh(blockModels.iron_block.geometry, blockModels.iron_block.materials);
  hatch.position.set(hx, 0, hz);
  scene.add(hatch);
  decorations.push(hatch);
  vault.hatch = hatch;
  vault.hatchKey = blockKey(hx, 0, hz);
  solidProps.add(vault.hatchKey); // closed hatch is solid/walkable

  // The lever on a cobblestone pedestal beside the hatch.
  addBlock(3, 1, 2, "cobblestone", { locked: true });
  const lever = createLeverMesh();
  lever.position.set(3, 2, 2); // baked model's base rests on the pedestal top (y=1.5)
  scene.add(lever);
  decorations.push(lever);
  vault.lever = lever;
  registerInteractable({
    pos: new THREE.Vector3(3, 2, 2),
    range: 3,
    mesh: lever,
    prompt: "pull the lever",
    activate: () => toggleHatch()
  });

  // Climb-out interactable inside the vault.
  registerInteractable({
    pos: new THREE.Vector3(2, -4.5, 2),
    range: 3.5,
    mesh: null,
    prompt: "leave the vault",
    activate: () => teleportHome()
  });
}

// Slides the iron hatch open (player drops in) or shut, with sound.
function toggleHatch() {
  vault.open = !vault.open;
  // Flip the lever like Minecraft: rotate the model 180° about Y. The base is
  // symmetric so only the handle appears to switch sides.
  if (vault.lever) {
    vault.lever.rotation.y += Math.PI;
  }
  audio.sfx("lever", { volume: 1.0, rateMin: 0.95, rateMax: 1.05 });
  if (vault.open) {
    window.setTimeout(() => audio.sfx("piston_out", { volume: 0.6 }), 120);
    solidProps.delete(vault.hatchKey); // open -> passable, drop in
    vault.hatch.visible = true;
    tweenMeshY(vault.hatch, 0, -0.96, 0.5, () => {
      vault.hatch.visible = false;
    });
    showToast("The hatch grinds open — drop into the vault!");
  } else {
    audio.sfx("piston_in", { volume: 0.7 });
    vault.hatch.visible = true;
    solidProps.add(vault.hatchKey);
    tweenMeshY(vault.hatch, vault.hatch.position.y, 0, 0.5);
    showToast("The hatch seals shut.");
  }
}

// Tweens a mesh's Y over `dur` seconds via the per-frame animators list.
function tweenMeshY(mesh, fromY, toY, dur, onDone) {
  let start = null;
  const fn = (t) => {
    if (start === null) {
      start = t;
    }
    const e = Math.min(1, (t - start) / dur);
    mesh.position.y = fromY + (toY - fromY) * e;
    if (e >= 1 && !fn.done) {
      fn.done = true;
      if (onDone) {
        onDone();
      }
    }
  };
  animators.push(fn);
}

// ---------- Nether dimension ----------

function buildNether() {
  buildIsland(0, 0, 8, { top: "netherrack", body: "netherrack", base: "nether_bricks" });
  // Soul-sand patch and magma glow.
  for (let dx = -2; dx <= 2; dx += 1) {
    for (let dz = 3; dz <= 6; dz += 1) {
      addBlock(dx, 0, dz, (dx + dz) % 2 === 0 ? "soul_sand" : "soul_soil", { locked: true });
    }
  }
  addBlock(0, 0, -4, "magma", { locked: true });
  addBlock(1, 0, -4, "magma", { locked: true });
  addBlock(-1, 0, -4, "magma", { locked: true });

  // A nether-brick ruin with a glowstone-lit reward on top.
  for (let h = 1; h <= 4; h += 1) {
    addBlock(-5, h, -2, "nether_bricks", { locked: true });
    addBlock(5, h, -2, "nether_bricks", { locked: true });
  }
  addBlock(-5, 5, -2, "shroomlight", { locked: true });
  addBlock(5, 5, -2, "shroomlight", { locked: true });
  addBlock(0, 1, -3, "nether_bricks", { locked: true });
  addBlock(0, 2, -3, "glowstone", { locked: true });
  addBlock(0, 3, -3, "diamond_block", { locked: true });
  addSign("You found the hidden cache!", new THREE.Vector3(0, 4.4, -3), 4.6, "#7ff0ff");

  // Return portal (interior 0..1 in x, walkable from ground at z=7).
  buildPortal(0, 7, "Return Portal");
  buildTorchGlow();
}

function buildTorchGlow() {
  // Scattered glowstone studs so the nether island reads as lit.
  for (const [x, z] of [[-6, 4], [6, 4], [-3, -6], [4, -6]]) {
    addBlock(x, 0, z, "glowstone", { locked: true });
  }
}

// Minecraft's flat cloud layer using the real clouds.png, slowly drifting.
function buildClouds() {
  const tex = loadPixelTexture("environment/clouds");
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.6, 1.6); // very few big puffs with wide blue gaps
  // A thin slab (not a flat plane) gives the clouds volume; alphaTest cuts the
  // gaps so the sky shows between puffs. fog:true fades the far edges into the
  // sky so there's no hard horizon crop.
  cloudMaterial = new THREE.MeshLambertMaterial({ map: tex, color: 0xf4f8ff, transparent: true, alphaTest: 0.7, side: THREE.DoubleSide, fog: true });
  cloudLayer = new THREE.Mesh(new THREE.BoxGeometry(900, 4, 900), cloudMaterial);
  cloudLayer.position.set(0, 58, 0);
  scene.add(cloudLayer);
  decorations.push(cloudLayer);
  animators.push((t) => {
    tex.offset.x = (t * 0.003) % 1;
  });
}

// Signs are intentionally disabled to keep the world uncluttered; navigation is
// handled by the navbar. Kept as a no-op so callers don't need changing.
function addSign() {
  return null;
}

function registerInteractable(obj) {
  const index = interactables.length;
  interactables.push(obj);
  if (obj.mesh) {
    obj.mesh.userData.interactIndex = index;
  }
  return index;
}

function nearestInteractable() {
  const position = controls.getObject().position;
  let best = null;
  let bestDistance = Infinity;
  for (const item of interactables) {
    const distance = position.distanceTo(item.pos);
    if (distance <= item.range && distance < bestDistance) {
      bestDistance = distance;
      best = item;
    }
  }
  return best;
}

function getInteractableHit() {
  raycaster.setFromCamera(centerPoint, camera);
  const meshes = interactables.map((item) => item.mesh).filter(Boolean);
  const hits = raycaster.intersectObjects(meshes, true);
  const hit = hits.find((entry) => entry.distance <= REACH);
  if (!hit) {
    return null;
  }
  let node = hit.object;
  while (node) {
    if (node.userData && typeof node.userData.interactIndex === "number") {
      return interactables[node.userData.interactIndex];
    }
    node = node.parent;
  }
  return null;
}

function buildProjectPortals() {
  for (const project of portfolio.projects) {
    project.active = false;
    project.lamps = [];
    project.portalParts = [];
    projectById.set(project.id, project);

    const { x, y, z } = project.origin;
    for (let dx = -1; dx <= 1; dx += 1) {
      addBlock(x + dx, y, z, "stone", { locked: true, projectId: project.id });
    }

    addBlock(x - 1, y + 1, z, "bedrock", { locked: true, projectId: project.id });
    addBlock(x + 1, y + 1, z, "bedrock", { locked: true, projectId: project.id });
    addBlock(x - 1, y + 2, z, "bedrock", { locked: true, projectId: project.id });
    addBlock(x + 1, y + 2, z, "bedrock", { locked: true, projectId: project.id });
    addBlock(x - 1, y + 3, z, "bedrock", { locked: true, projectId: project.id });
    addBlock(x, y + 3, z, "bedrock", { locked: true, projectId: project.id });
    addBlock(x + 1, y + 3, z, "bedrock", { locked: true, projectId: project.id });

    const lamp = addBlock(x, y + 2, z, "lampOff", { locked: true, projectId: project.id });
    project.lamps.push(lamp);

    const beam = createPortalBeam(project);
    beam.position.set(x, y + 1.65, z + 0.02);
    beam.visible = false;
    scene.add(beam);
    project.beam = beam;

    addBlock(project.slot.x, project.slot.y, project.slot.z, "circuit", { locked: true, projectId: project.id });
    addBlock(project.slot.x, project.slot.y - 1, project.slot.z, "glow", { locked: true, projectId: project.id });

    addRedstoneTrail(project.slot, new THREE.Vector3(x, y, z));
    addTextSprite(project.short, new THREE.Vector3(x, y + 4.05, z), 2.15, "#fff7b5");
  }
}

function createPortalBeam(project) {
  const geometry = new THREE.BoxGeometry(1.55, 2.65, 0.12);
  const material = new THREE.MeshBasicMaterial({
    color: project.color,
    transparent: true,
    opacity: 0.58,
    depthWrite: false
  });
  const beam = new THREE.Mesh(geometry, material);
  beam.userData.projectId = project.id;
  return beam;
}

function addRedstoneTrail(from, to) {
  const stepX = Math.sign(to.x - from.x);
  const stepZ = Math.sign(to.z - from.z);
  let x = from.x;
  let z = from.z;

  while (x !== to.x) {
    x += stepX;
    if (!blockMap.has(blockKey(x, 1, z))) {
      addBlock(x, 1, z, "redstone", { locked: true });
    }
  }

  while (z !== to.z) {
    z += stepZ;
    if (!blockMap.has(blockKey(x, 1, z))) {
      addBlock(x, 1, z, "redstone", { locked: true });
    }
  }
}

function buildWelcomeSign() {
  const signGroup = new THREE.Group();
  signGroup.position.set(-4.5, 1.55, 9.2);
  signGroup.rotation.y = Math.PI / 5;

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(3.5, 1.2, 0.18),
    materials.plank
  );
  board.castShadow = true;
  signGroup.add(board);

  const post = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 1.5, 0.24),
    materials.wood
  );
  post.position.y = -1.05;
  post.castShadow = true;
  signGroup.add(post);

  scene.add(signGroup);
  addTextSprite(`${portfolio.owner} - ${portfolio.role}`, new THREE.Vector3(-4.5, 1.73, 8.98), 3.1, "#fff7b5", Math.PI / 5);
}

function addTextSprite(text, position, width, color = "#ffffff", rotationY = 0) {
  const textCanvas = document.createElement("canvas");
  textCanvas.width = 512;
  textCanvas.height = 128;
  const context = textCanvas.getContext("2d");
  context.imageSmoothingEnabled = false;
  context.fillStyle = "rgba(24, 16, 9, 0.82)";
  context.fillRect(0, 0, textCanvas.width, textCanvas.height);
  context.strokeStyle = "#6a4a24";
  context.lineWidth = 10;
  context.strokeRect(5, 5, textCanvas.width - 10, textCanvas.height - 10);

  if (mcFont) {
    // Render with the real Minecraft glyph atlas, scaled to fit the sign.
    const margin = 28;
    const baseWidth = mcFont.measure(text) || 1;
    const scale = Math.max(1, Math.floor((textCanvas.width - margin * 2) / baseWidth));
    const drawnWidth = mcFont.measure(text) * scale;
    const x = (textCanvas.width - drawnWidth) / 2;
    const y = (textCanvas.height - 8 * scale) / 2;
    mcFont.drawText(context, text, x + scale, y + scale, scale, "#272727");
    mcFont.drawText(context, text, x, y, scale, color);
  } else {
    context.fillStyle = color;
    context.font = "700 34px Courier New, monospace";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(text, textCanvas.width / 2, textCanvas.height / 2, textCanvas.width - 32);
  }

  const texture = new THREE.CanvasTexture(textCanvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;

  const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
  const sprite = new THREE.Sprite(material);
  sprite.position.copy(position);
  sprite.scale.set(width, width / 4, 1);
  sprite.material.rotation = rotationY;
  scene.add(sprite);
  return sprite;
}

// Replaces an element's text with a canvas drawn in the Minecraft bitmap font.
// Falls back to leaving the plain text in place if the atlas failed to load.
function renderPixelHeading(element, text, scale = 6, { color = "#ffffff", shadow = "#3f3f3f" } = {}) {
  if (!element) {
    return;
  }
  element.textContent = text;
  if (!mcFont) {
    return;
  }
  const { canvas } = mcFont.createTextCanvas(text, { scale, color, shadow });
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", text);
  canvas.classList.add("pixel-heading");
  element.textContent = "";
  element.append(canvas);
}

function createSelectionBox() {
  const edges = new THREE.EdgesGeometry(cubeGeometry);
  const material = new THREE.LineBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.9
  });
  const lines = new THREE.LineSegments(edges, material);
  lines.scale.setScalar(1.015);
  lines.visible = false;
  return lines;
}

// Fills the heart and hunger rows shown above the hotbar (cosmetic, full bars).
// ---------- Onboarding tutorial + advancements ----------

function startTutorial() {
  let done = false;
  try { done = localStorage.getItem("voxelTutorialDone") === "1"; } catch { /* */ }
  if (done) { if (tutorialEl) tutorialEl.hidden = true; return; }
  tut.moveDist = 0; tut.lastX = null; tut.lookDir = null;
  tut.jumped = false; tut.traveled = false; tut.music = false; tut.help = false;
  tutStep = 0;
  showTutorialStep();
}

function showTutorialStep() {
  while (touchActive && ["move", "look", "jump", "music", "help"].includes(TUTORIAL_STEPS[tutStep]?.id)) tutStep += 1;
  const s = TUTORIAL_STEPS[tutStep];
  if (!s || !tutorialEl) { if (tutorialEl) tutorialEl.hidden = true; return; }
  tut.lookDir = null; // recapture for the look step
  tutorialEl.innerHTML = L(s.html);
  tutorialEl.hidden = false;
}

function completeTutorialStep() {
  const s = TUTORIAL_STEPS[tutStep];
  if (s) showAdvancement(s.title, s.icon);
  tutStep += 1;
  if (tutStep >= TUTORIAL_STEPS.length) {
    tutStep = -1;
    if (tutorialEl) tutorialEl.hidden = true;
    try { localStorage.setItem("voxelTutorialDone", "1"); } catch { /* */ }
  } else {
    showTutorialStep();
  }
}

function showAdvancement(title, icon) {
  if (!advancementEl) return;
  advancementEl.querySelector(".adv-icon").style.backgroundImage = `url(${ITEM_TEXTURE_BASE}/${icon}.png)`;
  advancementEl.querySelector(".adv-title").textContent = title;
  advancementEl.hidden = false;
  void advancementEl.offsetWidth; // reflow so the slide-in transition plays
  advancementEl.classList.add("show");
  advTimer = 4.5;
  audio.sfx("click", { volume: 0.5, rateMin: 1.25, rateMax: 1.35 });
  window.setTimeout(() => audio.sfx("click", { volume: 0.45, rateMin: 1.7, rateMax: 1.8 }), 90);
}

const tutLookDir = new THREE.Vector3();
function updateTutorial(delta) {
  if (advTimer > 0) { advTimer -= delta; if (advTimer <= 0 && advancementEl) advancementEl.classList.remove("show"); }
  if (tutStep < 0 || modalOpen || !(controls.isLocked || touchActive)) return;
  const s = TUTORIAL_STEPS[tutStep];
  if (!s) return;
  let ok = false;
  if (s.id === "move") {
    const p = controls.getObject().position;
    if (tut.lastX !== null) tut.moveDist += Math.hypot(p.x - tut.lastX, p.z - tut.lastZ);
    tut.lastX = p.x; tut.lastZ = p.z;
    ok = tut.moveDist > 4;
  } else if (s.id === "look") {
    camera.getWorldDirection(tutLookDir);
    if (!tut.lookDir) { tut.lookDir = tutLookDir.clone(); } else { ok = tut.lookDir.angleTo(tutLookDir) > 0.45; }
  } else if (s.id === "jump") { ok = tut.jumped; }
  else if (s.id === "travel") { ok = tut.traveled; }
  else if (s.id === "music") { ok = tut.music; }
  else if (s.id === "help") { ok = tut.help; }
  if (ok) completeTutorialStep();
}

function buildHud() {
  const hearts = document.querySelector("#hearts");
  const hunger = document.querySelector("#hunger");
  if (hearts) {
    hearts.innerHTML = Array.from({ length: 10 }, () => '<span class="heart"></span>').join("");
  }
  if (hunger) {
    hunger.innerHTML = Array.from({ length: 10 }, () => '<span class="food"></span>').join("");
  }
}

function slotInner(nav, index) {
  let content = "";
  if (nav && nav.glyph) content = `<span class="slot-glyph">${nav.glyph()}</span>`;
  else if (nav && nav.icon) content = `<span class="item-icon" style="background-image:url(${ITEM_TEXTURE_BASE}/${nav.icon}.png)"></span>`;
  return content + `<span class="slot-number">${index + 1}</span>`;
}

function buildHotbar() {
  hotbar.innerHTML = "";
  const SLOTS = 9; // the real hotbar strip has 9 cells
  for (let index = 0; index < SLOTS; index += 1) {
    const slot = document.createElement("button");
    slot.className = "slot";
    slot.type = "button";
    slot.dataset.index = String(index);
    const nav = NAV[index];
    if (nav) slot.setAttribute("aria-label", nav.label);
    slot.innerHTML = slotInner(nav, index);
    slot.addEventListener("click", () => {
      selectSlot(index);
      if (nav) nav.action();
    });
    hotbar.append(slot);
  }
  updateHotbar();
}

// Refreshes the dynamic control glyphs (day/night, language, music-muted state).
function updateHotbarIcons() {
  [...hotbar.children].forEach((child, index) => {
    const nav = NAV[index];
    if (nav && nav.glyph) {
      const g = child.querySelector(".slot-glyph");
      if (g) g.textContent = nav.glyph();
    }
  });
}

function updateHotbar() {
  [...hotbar.children].forEach((child, index) => {
    child.classList.toggle("active", index === selectedIndex);
  });
}

function selectSlot(index) {
  selectedIndex = index;
  updateHotbar();
  const nav = NAV[index];
  showItemName(nav ? nav.label : "");
  audio.sfx("click", { volume: 0.35, rateMin: 1.1, rateMax: 1.3 });
}

// Minecraft shows the held item's name above the hotbar, fading out.
function showItemName(label) {
  const el = document.querySelector("#item-name");
  if (!el) {
    return;
  }
  el.innerHTML = "";
  if (!label) {
    el.classList.remove("visible");
    return;
  }
  if (mcFont) {
    const { canvas } = mcFont.createTextCanvas(label, { scale: 3, color: "#ffffff", shadow: "#3f3f3f" });
    canvas.classList.add("pixel-heading");
    el.append(canvas);
  } else {
    el.textContent = label;
  }
  el.classList.add("visible");
  window.clearTimeout(itemNameTimer);
  itemNameTimer = window.setTimeout(() => el.classList.remove("visible"), 1800);
}

function handleMouseDown(event) {
  if (!(controls.isLocked || touchActive) || modalOpen) {
    return;
  }
  // A hologram link or a lantern under the crosshair takes priority (either button).
  if (hologramSection && hologramTarget > 0 && tryHologramLinkClick()) return;
  const item = getInteractableHit();
  if (item) { item.activate(); return; }
  // Otherwise right-click "uses" the selected hotbar item (Music/Help/Day/Language).
  if (event.button === 2) travelToNav();
}

// Click a hologram link if one is under the crosshair; otherwise open the aimed
// lantern (or, for touch, the nearest one).
function activateLookTarget(useNearest) {
  if (hologramSection && hologramTarget > 0 && tryHologramLinkClick()) return;
  const item = getInteractableHit() || (useNearest ? nearestInteractable() : null);
  if (item) item.activate();
}

function tryHologramLinkClick() {
  if (!hologramMesh || !hologramLinkRects.length) return false;
  raycaster.setFromCamera(centerPoint, camera);
  const hit = raycaster.intersectObject(hologramMesh, false)[0];
  if (!hit || !hit.uv) return false;
  const px = hit.uv.x * hologramCanvasW;
  const py = (1 - hit.uv.y) * hologramCanvasH;
  for (const r of hologramLinkRects) {
    if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) {
      window.open(r.href, "_blank", "noopener");
      audio.sfx("click", { volume: 0.4 });
      return true;
    }
  }
  return false;
}

function getTarget() {
  raycaster.setFromCamera(centerPoint, camera);
  const intersections = raycaster.intersectObjects(raycastTargets, false);
  return intersections.find((hit) => hit.distance <= REACH);
}

function mineBlock() {
  const hit = getTarget();
  if (!hit) {
    return;
  }

  const { x, y, z } = hit.object.position;
  const block = blockMap.get(blockKey(x, y, z));
  const material = blockSoundMaterial[block?.type] ?? "stone";
  if (!removeBlock(x, y, z)) {
    showToast("That block is part of the world structure.");
  } else {
    audio.blockSound(material, "break");
  }
}

function placeBlock() {
  const hit = getTarget();
  if (!hit) {
    return;
  }

  const target = hit.object;
  const selectedType = hotbarBlocks[selectedIndex];
  const normal = hit.face.normal.clone().transformDirection(target.matrixWorld).round();
  const placePosition = target.position.clone().add(normal);
  placePosition.set(Math.round(placePosition.x), Math.round(placePosition.y), Math.round(placePosition.z));

  if (!canPlaceAt(placePosition)) {
    showToast("Can't build there.");
    return;
  }

  addBlock(placePosition.x, placePosition.y, placePosition.z, selectedType, { placed: true });
  audio.blockSound(blockSoundMaterial[selectedType] ?? "stone", "place");
}

function canPlaceAt(position) {
  if (position.y <= VOID_Y + 1 || position.y > 40) {
    return false;
  }

  if (blockMap.has(blockKey(position.x, position.y, position.z))) {
    return false;
  }

  const playerPosition = controls.getObject().position;
  const playerBlock = new THREE.Vector3(
    Math.round(playerPosition.x),
    Math.round(playerPosition.y - PLAYER_EYE_HEIGHT + 0.5),
    Math.round(playerPosition.z)
  );
  return !samePosition(playerBlock, position.x, position.y, position.z);
}

// ---------- Book GUI (portfolio content) ----------

function buildBookPages(section) {
  const pages = [];
  if (section.theme === "projects") {
    pages.push({ heading: "Projects", lines: ["A few things I've built.", "", "Turn the page to browse ▶"] });
    for (const project of portfolio.projects) {
      pages.push({
        heading: project.title,
        lines: [project.blurb, "", project.tags.join("  ·  ")],
        links: [
          { label: "Live", href: project.live },
          { label: "Code", href: project.code }
        ]
      });
    }
  } else if (section.theme === "skills") {
    pages.push({ heading: "Skills", lines: ["What I work with:", "", ...portfolio.skills.map((skill) => `• ${skill}`)] });
  } else if (section.theme === "about") {
    pages.push({ heading: "About Me", lines: portfolio.about });
  } else if (section.theme === "contact") {
    pages.push({
      heading: "Contact",
      lines: ["Let's build something.", ""],
      links: [
        { label: "Email", href: portfolio.links.email },
        { label: "GitHub", href: portfolio.links.github },
        { label: "LinkedIn", href: portfolio.links.linkedin },
        { label: "Resume", href: portfolio.links.resume }
      ]
    });
  }
  return pages;
}

function openBook(section) {
  bookPages = buildBookPages(section);
  bookIndex = 0;
  modalOpen = true;
  controls.unlock();
  audio.sfx("click");
  renderBookPage();
  bookModal.hidden = false;
}

function renderBookPage() {
  const page = bookPages[bookIndex];
  if (!page) {
    return;
  }
  renderPixelHeading(bookHeading, page.heading, 3, { color: "#412a12", shadow: "" });
  bookBody.innerHTML = "";
  if (bookLinks) {
    bookLinks.innerHTML = "";
  }
  for (const line of page.lines ?? []) {
    const paragraph = document.createElement("p");
    paragraph.textContent = line || " ";
    bookBody.append(paragraph);
  }
  if (page.links) {
    const linkRow = document.createElement("div");
    linkRow.className = "book-links";
    for (const link of page.links) {
      const anchor = document.createElement("a");
      anchor.className = "book-link";
      anchor.textContent = link.label;
      anchor.href = link.href;
      anchor.target = "_blank";
      anchor.rel = "noreferrer";
      bookLinks.append(anchor);
    }
    bookBody.append(linkRow);
  }
  bookPageNo.textContent = `${bookIndex + 1} / ${bookPages.length}`;
  bookPrev.disabled = bookIndex === 0;
  bookNext.disabled = bookIndex >= bookPages.length - 1;
}

function turnBookPage(delta) {
  const next = bookIndex + delta;
  if (next < 0 || next >= bookPages.length) {
    return;
  }
  bookIndex = next;
  audio.sfx("click", { volume: 0.5, rateMin: 1.1, rateMax: 1.3 });
  renderBookPage();
}

function closeBook() {
  bookModal.hidden = true;
  modalOpen = false;
  audio.sfx("click");
  // Re-capture the pointer so the player can move again.
  if (startScreen.hidden && !touchActive) {
    controls.lock();
  }
}

const TICK = 1 / 20; // Minecraft runs physics at 20 ticks per second.
const MAX_TICKS_PER_FRAME = 5;

function updateMovement(delta) {
  if (!(controls.isLocked || touchActive) || modalOpen) {
    return;
  }
  if (touchActive) {
    camera.rotation.set(touchPitch, touchYaw, 0, "YXZ"); // drag-look orientation
  }

  // Step the simulation on a fixed Minecraft tick, independent of framerate.
  physAccum += delta;
  let ticks = 0;
  while (physAccum >= TICK && ticks < MAX_TICKS_PER_FRAME) {
    physicsTick();
    physAccum -= TICK;
    ticks += 1;
  }

  // Interpolate the camera between the last two ticks so 20 TPS physics renders
  // smoothly at the display's framerate (Minecraft does the same with partial ticks).
  const alpha = Math.min(1, physAccum / TICK);
  cameraScratch.lerpVectors(player.prevPos, player.pos, alpha);
  controls.getObject().position.set(cameraScratch.x, cameraScratch.y + PLAYER_EYE_HEIGHT, cameraScratch.z);

  if (player.pos.y < VOID_Y) {
    respawn();
    showToast("You fell into the void!");
    audio.sfx("portal_travel", { volume: 0.5 });
    return;
  }

  checkPortal(delta);
}

// One Minecraft physics tick, using the game's documented movement constants:
// gravity 0.08, vertical drag 0.98, jump impulse 0.42, ground slipperiness 0.6.
function physicsTick() {
  player.prevPos.copy(player.pos); // remember tick-start position for render interpolation
  const vel = player.vel;
  const onGround = player.onGround;

  let forwardInput = Number(keys.has("KeyW")) - Number(keys.has("KeyS"));
  let strafeInput = Number(keys.has("KeyD")) - Number(keys.has("KeyA"));
  if (touchMove.active) { forwardInput = touchMove.y; strafeInput = touchMove.x; } // on-screen stick
  const sprint = sprintLatch || touchSprint || keys.has("ControlLeft") || keys.has("ControlRight");
  const sneak = touchSneak || keys.has("ShiftLeft") || keys.has("ShiftRight");

  // Movement basis from where the camera looks (flattened to the ground plane).
  const look = new THREE.Vector3();
  camera.getWorldDirection(look);
  look.y = 0;
  if (look.lengthSq() < 1e-6) {
    look.set(0, 0, -1);
  }
  look.normalize();
  const rightX = -look.z;
  const rightZ = look.x;

  let dirX = look.x * forwardInput + rightX * strafeInput;
  let dirZ = look.z * forwardInput + rightZ * strafeInput;
  const len = Math.hypot(dirX, dirZ);
  if (len > 1e-5) {
    dirX /= len;
    dirZ /= len;
  }

  // Minecraft friction + acceleration model.
  const friction = onGround ? 0.91 * 0.6 : 0.91;
  const speedMult = sneak ? 0.3 : sprint ? 1.3 : 1.0;
  const accel = onGround
    ? 0.1 * speedMult * (0.16277136 / (friction * friction * friction))
    : 0.02 * speedMult;

  if (player.flying) {
    const speed = sprint ? 1.1 : 0.55;
    const up = Number(keys.has("Space") || touchJumpHeld) - Number(sneak);
    vel.set(vel.x * 0.75 + dirX * speed * 0.25, vel.y * 0.6 + up * 0.38 * 0.4, vel.z * 0.75 + dirZ * speed * 0.25);
    wantJump = false;
    player.onGround = false;
    if (sweepAxis("y", vel.y)) { if (vel.y < 0) player.flying = false; vel.y = 0; }
    for (const axis of ["x", "z"]) if (sweepAxis(axis, vel[axis])) vel[axis] = 0;
    return;
  }

  // Keep jumping while the key is held, as the game does.
  if ((wantJump || keys.has("Space") || touchJumpHeld) && onGround) {
    vel.y = 0.42;
    if (sprint && len > 1e-5) {
      vel.x += dirX * 0.2;
      vel.z += dirZ * 0.2;
    }
  }
  wantJump = false;

  vel.x += dirX * accel;
  vel.z += dirZ * accel;

  // Per-axis collision with a 0.6-block step-up.
  const wasOnGround = onGround;
  player.onGround = false;
  if (sweepAxis("y", vel.y)) {
    if (vel.y < 0) {
      player.onGround = true;
    }
    vel.y = 0;
  }
  // Sneaking keeps you from walking off the edge of a block.
  const stick = sneak && wasOnGround;
  moveHorizontal("x", vel.x, stick);
  moveHorizontal("z", vel.z, stick);

  // Gravity + drag applied for the next tick.
  vel.y = (vel.y - 0.08) * 0.98;
  vel.x *= friction;
  vel.z *= friction;
  if (Math.abs(vel.x) < 1e-4) vel.x = 0;
  if (Math.abs(vel.z) < 1e-4) vel.z = 0;
}

// Two quick jump presses switch flying on and off.
function tapJump() {
  const now = performance.now();
  if (now - lastJumpTap < 300) { player.flying = !player.flying; player.vel.y = 0; lastJumpTap = 0; } else lastJumpTap = now;
}
window.addEventListener("keydown", (event) => {
  if (event.code === "Space" && !event.repeat && controls.isLocked && !modalOpen) tapJump();
});
document.querySelector("#touch-jump")?.addEventListener("touchstart", () => { touchJumpHeld = true; tapJump(); }, { passive: true });
for (const end of ["touchend", "touchcancel"]) document.querySelector("#touch-jump")?.addEventListener(end, () => { touchJumpHeld = false; });

function playerCollides() {
  const p = player.pos;
  return collidesAABB(
    p.x - PLAYER_HALF, p.y, p.z - PLAYER_HALF,
    p.x + PLAYER_HALF, p.y + PLAYER_HEIGHT, p.z + PLAYER_HALF
  );
}

// Moves the player along one horizontal axis; `stick` (sneaking) cancels the
// move if it would leave the player with no ground beneath their feet.
function moveHorizontal(axis, amount, stick) {
  const prev = player.pos[axis];
  if (sweepAxis(axis, amount) && !stepUp(axis, amount)) {
    player.vel[axis] = 0;
  }
  if (stick && !hasGroundBelow()) {
    player.pos[axis] = prev;
    player.vel[axis] = 0;
  }
}

function hasGroundBelow() {
  const p = player.pos;
  return collidesAABB(
    p.x - PLAYER_HALF, p.y - 0.2, p.z - PLAYER_HALF,
    p.x + PLAYER_HALF, p.y - 0.02, p.z + PLAYER_HALF
  );
}

// True if any solid block overlaps the given box. Blocks are unit cubes centred on
// integers; partial blocks bring their own boxes, and fences reach into the cell above.
function collidesAABB(minX, minY, minZ, maxX, maxY, maxZ) {
  for (let cx = Math.round(minX); cx <= Math.round(maxX); cx += 1) {
    for (let cy = Math.round(minY) - 1; cy <= Math.round(maxY); cy += 1) {
      for (let cz = Math.round(minZ); cz <= Math.round(maxZ); cz += 1) {
        if (!isSolidAt(cx, cy, cz)) continue;
        for (const [x0, y0, z0, x1, y1, z1] of importedShape.get(`${cx},${cy},${cz}`) ?? FULL_CUBE) {
          if (minX < cx + x1 && maxX > cx + x0 && minY < cy + y1 && maxY > cy + y0 && minZ < cz + z1 && maxZ > cz + z0) return true;
        }
      }
    }
  }
  return false;
}

// Sub-steps a move along one axis, stopping just before a block. Returns true if blocked.
function sweepAxis(axis, amount) {
  if (amount === 0) {
    return false;
  }
  const sign = Math.sign(amount);
  let remaining = Math.abs(amount);
  while (remaining > 1e-4) {
    const move = Math.min(0.1, remaining) * sign;
    player.pos[axis] += move;
    if (playerCollides()) {
      player.pos[axis] -= move;
      // Close the remaining gap, or the player hovers up to a tenth of a block away.
      for (let part = move / 2; Math.abs(part) > 5e-4; part /= 2) {
        player.pos[axis] += part;
        if (playerCollides()) player.pos[axis] -= part;
      }
      return true;
    }
    remaining -= Math.abs(move);
  }
  return false;
}

// Lets the player walk up ledges up to 0.6 blocks tall.
function stepUp(axis, amount) {
  if (!player.onGround) {
    return false;
  }
  const savedY = player.pos.y;
  player.pos.y += 0.6;
  if (playerCollides() || sweepAxis(axis, amount)) {
    player.pos.y = savedY;
    return false;
  }
  return true;
}

// Trigger a dimension change when the player stands inside portal blocks.
function checkPortal(delta) {
  if (portalCooldown > 0) {
    portalCooldown -= delta;
    return;
  }
  if (traveling || portalBlocks.size === 0) {
    return;
  }
  const bx = Math.round(player.pos.x);
  const bz = Math.round(player.pos.z);
  const feet = Math.round(player.pos.y + 0.5);
  if (portalBlocks.has(blockKey(bx, feet, bz)) || portalBlocks.has(blockKey(bx, feet + 1, bz))) {
    travelTo(currentDimension === "overworld" ? "nether" : "overworld");
  }
}

function isSolidAt(x, y, z) {
  const key = blockKey(x, y, z);
  if (solidProps.has(key)) {
    return true;
  }
  if (importedSolids.has(key)) {
    return true;
  }
  const block = blockMap.get(key);
  return Boolean(block) && !NON_SOLID.has(block.type);
}

function updateSelection() {
  if (!(controls.isLocked || touchActive) || modalOpen) {
    selectionBox.visible = false;
    return;
  }

  const hit = getTarget();
  if (!hit) {
    selectionBox.visible = false;
    return;
  }

  selectionBox.position.copy(hit.object.position);
  selectionBox.visible = true;
}

function updateAnimations(delta) {
  const t = performance.now() * 0.001;
  for (const fn of animators) {
    fn(t, delta);
  }
  // Gently pulse the portal's opacity for a bit of life.
  const portal = blockModels.nether_portal;
  if (portal && portal.materials[0]) {
    portal.materials[0].opacity = 0.66 + Math.sin(t * 3) * 0.16;
  }
}

// The persistent hint bar is owned by applyLanguage(); lantern names are shown
// on hover (see updateSpirit). No "Press E" prompt.
function updateInteractPrompt() {}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.classList.remove("visible");
  }, 2800);
}

function animate() {
  const delta = Math.min(clock.getDelta(), 0.05);
  updateMovement(delta);
  updateSelection();
  updateAnimations(delta);
  updateInteractPrompt();
  updateTutorial(delta);
  updateSpirit(delta);
  drawFrame(delta);
  requestAnimationFrame(animate);
}
