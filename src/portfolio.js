// Who the owner is and what they built. Facts follow the owner's résumé.
export const portfolio = {
  owner: { en: "Abdurakhman Kasymov", ru: "Абдурахман Касымов" },
  born: "2005-01-05",
  role: { en: "Full-Stack Engineer", ru: "Full-Stack инженер" },
  focus: { en: "ERP, SaaS, mobile apps", ru: "ERP, SaaS, мобильные приложения" },
  tagline: {
    en: "Full-stack engineer from Tashkent. I build ERP systems, SaaS, mobile apps and AI assistants.",
    ru: "Full-stack инженер из Ташкента. Делаю ERP, SaaS, мобильные приложения и ИИ-ассистентов."
  },
  links: {
    telegram: "https://t.me/itskasy",
    email: "mailto:abdurahmankasymov0501@gmail.com",
    github: "https://github.com/ahksm",
    music: "https://music.yandex.com/playlists/lk.d1070025-f2d8-4629-8936-60511716148d" // the playlist of the music room
  },
  resume: "./assets/portfolio/resume.pdf",
  projects: [
    {
      slug: "sorevis",
      title: "Sorevis",
      was: "Orin",
      role: { en: "My own product, full-stack", ru: "Свой продукт, full-stack" },
      live: "https://sorevis.com",
      tags: ["NestJS 11", "PostgreSQL · PostGIS", "Prisma", "Redis · BullMQ", "React 19", "Next.js 16", "React Native · Expo", "Telegram Mini App", "Claude", "ElevenLabs"],
      blurb: {
        en: "A platform for working with any kind of service: home visits (a plumber, an electrician), online services (tutors, consultants), group classes, subscriptions, project work with an estimate, baked or handmade things to order. It is for the self-employed and small service businesses: their bookings, orders, clients, money and messages are all in one place. There is a web dashboard, a Telegram bot with a Mini App, and iOS and Android apps, all on one API. Several AI models understand voice messages, answer clients and help the user right in the app. I did the system design, the financial model and the code. It used to be called Orin, and I'm renaming it now.",
        ru: "Платформа для работы с любыми услугами: выезд на дом (сантехник, электрик), онлайн-услуги (репетиторы, консультанты), групповые занятия, абонементы, проектные работы со сметой, выпечка и вещи ручной работы на заказ. Она для самозанятых специалистов и небольших сервисных компаний: запись, заказы, клиенты, деньги и переписка у них в одном месте. Есть веб-кабинет, Telegram-бот с Mini App и приложения для iOS и Android, всё на одном API. Несколько ИИ-моделей понимают голосовые, отвечают клиентам и помогают специалисту прямо в приложении. Архитектуру, финансовую модель и код делал я. Раньше проект назывался Orin, сейчас переименовываю."
      }
    },
    {
      slug: "ayalito",
      title: "Ayalito ERP",
      role: { en: "Product and ERP", ru: "Продукт и ERP" },
      live: "https://ayalito.com", // the company: the ERP itself is internal, its picture comes from work/build-ayalito-card.py
      tags: { en: ["ERP", "Vending machines", "Warehouse", "Routes", "QR", "Lot tracking", "Accounting"], ru: ["ERP", "Автоматы", "Склад", "Маршруты", "QR", "Партии", "Бухгалтерия"] },
      blurb: {
        en: "An ERP for a network of coffee machines: the stock in every machine, the warehouse, routes, service and accounting in one system. I designed the whole refill process: what has run out, who goes where, what to pack at the warehouse, how cartridges are handed over by QR, and also lots, returns and repairs.",
        ru: "ERP для сети кофейных автоматов: остатки в автоматах, склад, маршруты, сервис и бухгалтерия в одной системе. Я спроектировал весь путь пополнения: что закончилось, кто и куда едет, что собрать на складе, как картриджи передают по QR, а ещё партии, возвраты и ремонт."
      }
    },
    {
      slug: "genesis",
      title: "Genesis",
      role: { en: "My own project, open source", ru: "Свой проект, открытый код" },
      live: "https://github.com/ahksm/genesis", // there is no site yet: the repository
      tags: { en: ["Rust", "TypeScript", "WebGL", "Simulation", "Learning agents"], ru: ["Rust", "TypeScript", "WebGL", "Симуляция", "Обучение агентов"] },
      ride: { // two lines for the minecart
        en: ["A simulation where people start from scratch. No language models inside.", "I write the core in Rust, the plan is the whole Earth at 1:1."],
        ru: ["Симуляция, где люди начинают с нуля. Языковых моделей внутри нет.", "Ядро пишу на Rust, в планах вся Земля в масштабе 1:1."]
      },
      blurb: {
        en: "A simulation where people start from scratch. Nobody tells them which berry is poisonous, where the water is or how to make a fire: they only know what they have seen, tried or picked up from others. They fall ill, find a partner, raise children and die, and for every death you can ask \"Why?\". There are no language models inside. I write the core in Rust, and the same seed always gives the same history, bit for bit. The plan is the whole Earth at 1:1, but that's still a long way off.",
        ru: "Симуляция, в которой люди начинают с нуля. Никто им не скажет, какая ягода ядовитая, где вода и как развести огонь: они знают только то, что сами увидели, попробовали или переняли у других. Они болеют, находят пару, растят детей и умирают, а про каждую смерть можно спросить «Почему?». Языковых моделей внутри нет. Ядро я пишу на Rust, один и тот же сид всегда даёт одну и ту же историю, бит в бит. В планах вся Земля в масштабе 1:1, но до неё ещё далеко."
      }
    },
    {
      slug: "anilay",
      title: "Anilay",
      role: { en: "Backend and a bit of frontend", ru: "Бэкенд и немного фронтенда" },
      live: "https://anilay.com",
      tags: ["Go · Fiber", "PostgreSQL (raw SQL)", "Redis", "LiveKit", "WebSockets", "Next.js"],
      blurb: {
        en: "An anime community: search, a watch list, chat and voice rooms, like in Discord. It's a team project: I wrote the Go backend and part of the Next.js frontend. I built the real-time chat from scratch, with a WebSocket hub and Redis pub/sub, and it survives deploys. I also set up our own LiveKit voice server, made the coins and rewards, and wrote the SQL without an ORM.",
        ru: "Сообщество любителей аниме: поиск, список просмотренного, чат и голосовые комнаты, как в Discord. Проект командный, я писал бэкенд на Go и часть фронтенда на Next.js. Чат в реальном времени сделал с нуля: WebSocket-хаб и Redis pub/sub, при деплоях он не отваливается. Ещё поднял свой голосовой сервер на LiveKit, сделал монеты и награды, а SQL писал без ORM."
      }
    },
    {
      slug: "montix",
      title: "Montix",
      role: { en: "Frontend", ru: "Фронтенд" },
      live: "https://montix.ai",
      tags: ["Next.js 16", "React 19", "TypeScript", "Tailwind 4", "Framer Motion", "fal.ai"],
      blurb: {
        en: "A service where AI makes images and videos. It has a template marketplace, credits and subscriptions. I worked on its frontend: the studio, payments, the partner program and the admin panel; after me a colleague carried the frontend on. The design is black and gold, and the images and videos are generated through fal.ai.",
        ru: "Сервис, где ИИ делает картинки и видео. Есть маркетплейс шаблонов, кредиты и подписки. Я работал над фронтендом: студия, оплата, партнёрская программа и админка; после меня фронтенд развивал коллега. Дизайн чёрный с золотом, генерация идёт через fal.ai."
      }
    },
    {
      slug: "ironlab",
      title: "IronLab",
      role: { en: "Full-stack, solo", ru: "Full-stack, в одиночку" },
      live: "https://ironlab.uz",
      tags: ["Next.js 14", "NestJS", "Prisma", "PostgreSQL", "aiogram", "Zoom / Meet", "Three.js"],
      blurb: {
        en: "A system for a digital agency: the site, a client portal, a CRM with an admin panel, a Telegram bot and a Mini App on one API. Messages from the site and from Telegram end up in one conversation. Calls are scheduled across time zones, and the Zoom and Meet links are created automatically. The Mini App needs no password.",
        ru: "Система для диджитал-агентства: сайт, личный кабинет клиента, CRM с админкой, Telegram-бот и Mini App на одном API. Сообщения с сайта и из Telegram попадают в одну переписку. Созвоны ставятся с учётом часовых поясов, ссылки на Zoom и Meet создаются автоматически. В Mini App заходят без пароля."
      }
    },
    {
      slug: "smari",
      title: "smari",
      role: { en: "My own Telegram bot", ru: "Свой бот в Telegram" },
      live: "https://t.me/skachayagent",
      tags: ["Python", "aiogram", "yt-dlp", "FFmpeg", "Whisper", "Telegram Bot API"],
      ride: { // two lines for the minecart
        en: ["You send a link and the bot sends back the video, the music or the photos.", "Type @skachayagent in any chat, it's free."],
        ru: ["Кидаете ссылку — бот присылает видео, музыку или фото.", "В любом чате пишете @skachayagent и ссылку, бот бесплатный."]
      },
      blurb: {
        en: "You send a link from YouTube, TikTok, Instagram, VK or hundreds of other sites, and the bot sends back the video, the music or the photos. You can add what you need after the link: \"1080\", \"audio\", \"0:05-0:12 as a gif\". It also names a song, turns voice messages into text and translates. It works in any chat: type @skachayagent and the link. The bot is free.",
        ru: "Кидаете ссылку с YouTube, TikTok, Instagram, VK и ещё сотен сайтов — бот присылает видео, музыку или фото. После ссылки можно дописать, что нужно: «1080», «музон», «0:05-0:12 гифкой». Ещё он узнаёт песню, расшифровывает голосовые и переводит. Работает в любом чате: пишете @skachayagent и ссылку. Бот бесплатный."
      }
    },
    {
      slug: "invitebloom",
      title: "InviteBloom",
      role: { en: "My own product, full-stack", ru: "Свой продукт, full-stack" },
      live: "https://invitebloom.tech",
      tags: ["Node.js 22", "TypeScript", "Fastify", "PostgreSQL · Drizzle", "Redis", "grammY", "Telegram Mini App", "Multicard", "Eskiz SMS"],
      blurb: {
        en: "Online invitations from templates, for a wedding, a birthday or any party. Guests get one shared link or a personal one with their name, and their answers come into one list. There are 60 designs (12 events in 5 styles), sign-in by an SMS code or Telegram, a bot with a Mini App, payment through Multicard and SMS to guests through Eskiz. Every invitation can be in Russian, Uzbek or English.",
        ru: "Онлайн-приглашения по шаблонам: на свадьбу, день рождения или любой праздник. Гости получают одну общую ссылку или свою, с именем, а их ответы собираются в один список. 60 дизайнов (12 событий в 5 стилях), вход по коду из SMS или через Telegram, бот с Mini App, оплата через Multicard и SMS гостям через Eskiz. Каждое приглашение на русском, узбекском или английском."
      }
    },
    {
      slug: "kartext",
      title: "Kartext",
      role: { en: "My own project, solo", ru: "Свой проект, в одиночку" },
      dates: { en: "Mar — Jun 2026", ru: "Март — июнь 2026" },
      paused: true,
      tags: ["Python", "Next.js 15", "Telegram Mini App", "Multimodal AI", "Uzum Pay", "PostgreSQL", "Docker · Hetzner"],
      blurb: {
        en: "An AI helper for sellers on Uzum, the largest marketplace in Uzbekistan. You send one photo of a product and get a finished listing: title, attributes, category and description. There is also analytics and payment through Uzum Pay. For the import I had to reverse-engineer the XLSM format myself. The project is on hold for now.",
        ru: "ИИ-помощник для продавцов на Uzum, самом большом маркетплейсе Узбекистана. Присылаете одно фото товара и получаете готовую карточку: название, характеристики, категорию и описание. Есть аналитика и оплата через Uzum Pay. Формат XLSM для импорта пришлось разбирать самому, реверс-инжинирингом. Сейчас проект на паузе."
      }
    }
  ],
  skills: {
    en: [
      "Languages — TypeScript, Python, Go, PHP, SQL",
      "Frontend — Next.js, React, Vue.js, Tailwind, Three.js",
      "Backend — NestJS, Go / Fiber, Node.js, Laravel, REST APIs",
      "Data — PostgreSQL, Redis, Prisma, raw SQL",
      "AI — Claude, GPT, speech and image recognition, text-to-speech, image and video generation",
      "Realtime — WebSockets, Redis pub/sub, LiveKit voice",
      "Infra — Docker, Hetzner, Nginx, Cloudflare R2, CI/CD",
      "Integrations — Telegram bots & Mini Apps, payments, OAuth"
    ],
    ru: [
      "Языки — TypeScript, Python, Go, PHP, SQL",
      "Фронтенд — Next.js, React, Vue.js, Tailwind, Three.js",
      "Бэкенд — NestJS, Go / Fiber, Node.js, Laravel, REST API",
      "Данные — PostgreSQL, Redis, Prisma, чистый SQL",
      "ИИ — Claude, GPT, распознавание речи и картинок, озвучка, генерация картинок и видео",
      "Реалтайм — WebSockets, Redis pub/sub, голос на LiveKit",
      "Инфра — Docker, Hetzner, Nginx, Cloudflare R2, CI/CD",
      "Интеграции — Telegram-боты и Mini Apps, платежи, OAuth"
    ]
  },
  about: {
    en: [
      "Hi, I'm Abdurakhman Kasymov (@akasymov), a full-stack engineer from Tashkent, Uzbekistan (UTC+5). I've been working as a developer for over four years.",
      "",
      "Mostly I build systems that people work in every day: warehouses, routes, bookings, money. First I figure out how they do the job now, then I write the frontend and the backend.",
      "",
      "Right now I'm working on two: the ERP for coffee machines at Ayalito, and my own SaaS for service businesses, Sorevis (formerly Orin).",
      "",
      "Languages: Uzbek (native), Russian (C2), English (B2).",
      "",
      "I'm open to offers. If you're hiring or have a project, message me."
    ],
    ru: [
      "Привет, я Абдурахман Касымов (@akasymov), full-stack инженер из Ташкента, Узбекистан (UTC+5). Работаю разработчиком больше четырёх лет.",
      "",
      "Чаще всего делаю системы, в которых люди работают каждый день: склад, маршруты, запись клиентов, деньги. Сначала разбираюсь, как они делают это сейчас, потом пишу фронтенд и бэкенд.",
      "",
      "Сейчас делаю две: ERP для кофейных автоматов в Ayalito и свой SaaS для сферы услуг, Sorevis (раньше Orin).",
      "",
      "Языки: узбекский (родной), русский (C2), английский (B2).",
      "",
      "Открыт к предложениям. Ищете разработчика или есть проект — пишите."
    ]
  },
  experience: [
    {
      company: "Ayalito", live: "https://ayalito.com", dates: { en: "Jul 2026 — Present", ru: "Июль 2026 — сейчас" },
      role: { en: "Product and ERP", ru: "Продукт и ERP" },
      bullets: {
        en: [
          "I design the ERP for a network of coffee machines: what sections it has, who does what and in what order.",
          "I laid out the whole refill and service process step by step: stock in the machines, routes, packing at the warehouse, cartridges handed over by QR, lots, returns, repairs.",
          "I talk to the developers and to the people who service the machines. Together we decide what to do first.",
          "Now I'm connecting the machines' own software to the ERP and automating the accounting."
        ],
        ru: [
          "Придумываю ERP для сети кофейных автоматов: какие в ней разделы, кто что делает и что за чем идёт.",
          "Разложил по шагам всё пополнение и сервис: остатки в автоматах, маршруты, сборка на складе, передача картриджей по QR, партии, возвраты, ремонт.",
          "Общаюсь с разработчиками и с теми, кто обслуживает автоматы. Вместе решаем, что делать первым.",
          "Сейчас подключаю к ERP софт автоматов и автоматизирую бухгалтерию."
        ]
      }
    },
    {
      company: "Sorevis", was: "Orin", live: "https://sorevis.com", dates: { en: "Jun 2026 — Present", ru: "Июнь 2026 — сейчас" },
      role: { en: "Founder, full-stack", ru: "Основатель, full-stack" },
      bullets: {
        en: [
          "A platform for the self-employed and sole proprietors who provide any kind of service. I came up with the idea, the workflows and the financial model.",
          "I'm building the web dashboard, the Telegram bot with a Mini App, and the iOS and Android apps.",
          "I designed how several AI models work together: speech, text, replies to clients, voice and an in-app assistant.",
          "Now I'm getting ready for the next launch."
        ],
        ru: [
          "Платформа для самозанятых и ИП, которые оказывают любые услуги. Идею, сценарии и финансовую модель придумал я.",
          "Делаю веб-кабинет, Telegram-бот с Mini App и приложения для iOS и Android.",
          "Продумал, как вместе работают несколько ИИ-моделей: речь, текст, ответы клиентам, озвучка и ассистент в приложении.",
          "Сейчас готовлю следующий запуск."
        ]
      }
    },
    {
      company: "Codico", live: "https://codico.io", dates: { en: "Jul 2025 — Feb 2026", ru: "Июль 2025 — февраль 2026" },
      role: { en: "Frontend Developer", ru: "Фронтенд-разработчик" },
      bullets: {
        en: [
          "Built web interfaces and connected them to the API.",
          "Made the pages render faster.",
          "Put together WordPress sites, themes and plugins for clients."
        ],
        ru: [
          "Делал интерфейсы веб-приложения и подключал их к API.",
          "Ускорял отрисовку страниц.",
          "Собирал для клиентов сайты, темы и плагины на WordPress."
        ]
      }
    },
    {
      company: "Web Themes Development", live: ["https://stylemix.net", "https://stylemixthemes.com"], dates: { en: "Oct 2023 — Apr 2025", ru: "Октябрь 2023 — апрель 2025" },
      role: { en: "Full-Stack Developer", ru: "Full-stack разработчик" },
      bullets: {
        en: [
          "Built and maintained WordPress sites and wrote custom plugins for clients.",
          "Worked on the company's internal products.",
          "Wrote the backend in Laravel and the interfaces in Vue.js and React.",
          "Connected third-party APIs."
        ],
        ru: [
          "Делал и поддерживал сайты на WordPress, писал плагины под задачи клиентов.",
          "Работал и над внутренними продуктами компании.",
          "Писал бэкенд на Laravel, а интерфейсы на Vue.js и React.",
          "Подключал сторонние API."
        ]
      }
    },
    {
      company: "amoCRM", live: "https://www.amocrm.ru", dates: { en: "Aug 2023 — Sep 2023", ru: "Август — сентябрь 2023" },
      role: { en: "Backend Developer", ru: "Бэкенд-разработчик" },
      bullets: {
        en: [
          "Wrote backend code in PHP, with Mezzio and Laravel.",
          "Fixed bugs, finished new features and wrote documentation."
        ],
        ru: [
          "Писал бэкенд на PHP: Mezzio и Laravel.",
          "Чинил баги, допиливал новые функции, писал документацию."
        ]
      }
    },
    {
      company: "Mirasoft", was: "Onebuy.io", live: "https://mirasoft.io", dates: { en: "Aug 2022 — Jul 2023", ru: "Август 2022 — июль 2023" },
      role: { en: "Junior Full-Stack Developer", ru: "Junior full-stack разработчик" },
      bullets: {
        en: [
          "Worked on a web platform built with Vue 3 and Laravel 9–10.",
          "Improved the interface and built some of the APIs."
        ],
        ru: [
          "Работал над веб-платформой на Vue 3 и Laravel 9–10.",
          "Дорабатывал интерфейс и делал часть API."
        ]
      }
    },
    {
      company: { en: "Education", ru: "Образование" },
      bullets: {
        en: [
          "TUIT, Tashkent University of Information Technologies: computer engineering / IT service, distance program, graduating in 2027.",
          "PROWEB: web programming course, 2023."
        ],
        ru: [
          "ТУИТ, Ташкентский университет информационных технологий: компьютерный инжиниринг / ИТ-сервис, заочно, заканчиваю в 2027.",
          "PROWEB: курс веб-программирования, 2023."
        ]
      }
    }
  ]
};
