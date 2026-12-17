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
    github: "https://github.com/ahksm"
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
        en: "A SaaS for people who work with clients: the self-employed and small service businesses. Bookings, clients, money and messages in one place. A web dashboard, a Telegram bot with a Mini App, and iOS and Android apps, all on one API. Several AI models work inside: they understand voice messages, answer clients and help right in the app. The system design, the financial model and the code are mine. It used to be called Orin; I'm renaming it now.",
        ru: "SaaS для тех, кто работает с клиентами: самозанятых мастеров и небольших сервисных компаний. Запись, клиенты, деньги и переписка в одном месте. Веб-кабинет, Telegram-бот с Mini App, приложения для iOS и Android, и всё на одном API. Внутри несколько ИИ-моделей: понимают голосовые, отвечают клиентам и помогают мастеру прямо в приложении. Архитектура, финансовая модель и код — мои. Раньше проект назывался Orin, сейчас переименовываю."
      }
    },
    {
      slug: "ayalito",
      title: "Ayalito ERP",
      role: { en: "Product and ERP", ru: "Продукт и ERP" },
      live: "https://ayalito.com", // the company: the ERP itself is internal, its picture comes from work/build-ayalito-card.py
      tags: { en: ["ERP", "Vending machines", "Warehouse", "Routes", "QR", "Lot tracking", "Accounting"], ru: ["ERP", "Автоматы", "Склад", "Маршруты", "QR", "Партии", "Бухгалтерия"] },
      blurb: {
        en: "An ERP for a network of coffee machines: what is left in every machine, the warehouse, routes, service and accounting in one system. I designed the whole refill process: what has run out, who goes where, what to pack at the warehouse, cartridges handed over by QR, lots, returns and repairs.",
        ru: "ERP для сети кофейных автоматов: остатки в автоматах, склад, маршруты, сервис и бухгалтерия в одной системе. Я спроектировал весь путь пополнения: что закончилось, кто и куда едет, что собрать на складе, передача картриджей по QR, партии, возвраты и ремонт."
      }
    },
    {
      slug: "genesis",
      title: "Genesis",
      role: { en: "My own project, open source", ru: "Свой проект, открытый код" },
      live: "https://github.com/ahksm/genesis", // there is no site yet: the repository
      tags: { en: ["Rust", "TypeScript", "WebGL", "Simulation", "Learning agents"], ru: ["Rust", "TypeScript", "WebGL", "Симуляция", "Обучение агентов"] },
      blurb: {
        en: "A world where people start from nothing. Nobody tells them which berry is poisonous, where the water is or how to make a fire: they only know what they have seen, tried or picked up from others. They fall ill, find a partner, raise children and die, and for every death you can ask \"Why?\". No language models in their heads. The core is in Rust and fully repeatable: the same seed gives the same history, bit for bit. The plan is the whole Earth, 1:1. Most of the road is still ahead.",
        ru: "Мир, в котором люди начинают с нуля. Никто им не скажет, какая ягода ядовитая, где вода и как развести огонь: знают они только то, что сами увидели, попробовали или переняли у других. Болеют, находят пару, растят детей, умирают, и про каждую смерть можно спросить «Почему?». Языковых моделей у них в головах нет. Ядро на Rust, всё повторяется: один сид — одна и та же история, бит в бит. План — вся Земля, 1:1. Бо́льшая часть пути ещё впереди."
      }
    },
    {
      slug: "anilay",
      title: "Anilay",
      role: { en: "Backend and a bit of frontend", ru: "Бэкенд и немного фронтенда" },
      live: "https://anilay.com",
      tags: ["Go · Fiber", "PostgreSQL (raw SQL)", "Redis", "LiveKit", "WebSockets", "Next.js"],
      blurb: {
        en: "An anime community: search, a watch list, chat and voice rooms, like in Discord. I wrote the Go backend: the real-time chat from scratch (a WebSocket hub with Redis pub/sub that survives deploys), SQL without an ORM, our own LiveKit voice server, coins and rewards. And a part of the Next.js frontend. A team project.",
        ru: "Сообщество любителей аниме: поиск, список просмотренного, чат и голосовые комнаты, как в Discord. Я писал бэкенд на Go: чат в реальном времени с нуля (WebSocket-хаб и Redis pub/sub, переживает деплои), SQL без ORM, свой голосовой сервер на LiveKit, монеты и награды. И часть фронтенда на Next.js. Командный проект."
      }
    },
    {
      slug: "montix",
      title: "Montix",
      role: { en: "Frontend", ru: "Фронтенд" },
      live: "https://montix.ai",
      tags: ["Next.js 16", "React 19", "TypeScript", "Tailwind 4", "Framer Motion", "fal.ai"],
      blurb: {
        en: "A service where AI makes images and videos, with a template marketplace, credits and subscriptions. I built the whole frontend, 19 pages: the studio, payments, the partner program and the admin panel. Black and gold design, generation through fal.ai.",
        ru: "Сервис, где ИИ делает картинки и видео: маркетплейс шаблонов, кредиты, подписки. Я сделал весь фронтенд, 19 страниц: студию, оплату, партнёрскую программу и админку. Дизайн чёрный с золотом, генерация через fal.ai."
      }
    },
    {
      slug: "ironlab",
      title: "IronLab",
      role: { en: "Full-stack, solo", ru: "Full-stack, в одиночку" },
      live: "https://ironlab.uz",
      tags: ["Next.js 14", "NestJS", "Prisma", "PostgreSQL", "aiogram", "Zoom / Meet", "Three.js"],
      blurb: {
        en: "Everything for a digital agency: the site, a client portal, a CRM with an admin panel, a Telegram bot and a Mini App on one API. Messages from the site and from Telegram end up in one conversation. Calls are planned across time zones, and the Zoom and Meet links are made automatically. The Mini App needs no password.",
        ru: "Всё для диджитал-агентства: сайт, личный кабинет клиента, CRM с админкой, Telegram-бот и Mini App на одном API. Сообщения с сайта и из Telegram попадают в одну переписку. Созвоны ставятся с учётом часовых поясов, ссылки на Zoom и Meet создаются автоматически. В Mini App вход без пароля."
      }
    },
    {
      slug: "smari",
      title: "smari",
      role: { en: "My own Telegram bot", ru: "Свой бот в Telegram" },
      live: "https://t.me/skachayagent",
      tags: ["Python", "aiogram", "yt-dlp", "FFmpeg", "Whisper", "Telegram Bot API"],
      blurb: {
        en: "A bot for every day. Send it a link from YouTube, TikTok, Instagram, VK or a few hundred other sites and it sends back the video, the music or the photos. A word after the link changes the result: \"1080\", \"audio\", \"0:05-0:12\". It also names a song, turns a voice message into text and translates. Works in any chat: @skachayagent and the link. Free.",
        ru: "Бот на каждый день. Кидаете ссылку с YouTube, TikTok, Instagram, VK и ещё сотен сайтов, он присылает видео, музыку или фото. Можно дописать после ссылки: «1080», «музон», «0:05-0:12 гифкой». Ещё узнаёт песню, расшифровывает голосовые и переводит. Работает в любом чате: @skachayagent и ссылка. Бесплатно."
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
        en: "An AI helper for sellers on Uzum, the largest marketplace in Uzbekistan. You send one photo of a product and get a finished listing: title, attributes, category and description. There is also analytics and payment through Uzum Pay. For the XLSM import I had to reverse-engineer the format. On hold for now.",
        ru: "ИИ-помощник для продавцов на Uzum, самом большом маркетплейсе Узбекистана. Присылаешь одно фото товара и получаешь готовую карточку: название, характеристики, категорию и описание. Есть аналитика и оплата через Uzum Pay. Для импорта XLSM пришлось разбирать формат реверс-инжинирингом. Сейчас на паузе."
      }
    }
  ],
  skills: {
    en: [
      "Languages — TypeScript, Python, Go, PHP, SQL",
      "Frontend — Next.js, React, Vue.js, Tailwind, Three.js",
      "Backend — NestJS, Go / Fiber, Node.js, Laravel, REST APIs",
      "Data — PostgreSQL, Redis, Prisma, raw SQL",
      "AI — Claude, GPT, speech, voice, image recognition, image and video generation",
      "Realtime — WebSockets, Redis pub/sub, LiveKit voice",
      "Infra — Docker, Hetzner, Nginx, Cloudflare R2, CI/CD",
      "Integrations — Telegram bots & Mini Apps, payments, OAuth"
    ],
    ru: [
      "Языки — TypeScript, Python, Go, PHP, SQL",
      "Фронтенд — Next.js, React, Vue.js, Tailwind, Three.js",
      "Бэкенд — NestJS, Go / Fiber, Node.js, Laravel, REST API",
      "Данные — PostgreSQL, Redis, Prisma, чистый SQL",
      "ИИ — Claude, GPT, речь, озвучка, распознавание и генерация картинок, видео",
      "Реалтайм — WebSockets, Redis pub/sub, голос на LiveKit",
      "Инфра — Docker, Hetzner, Nginx, Cloudflare R2, CI/CD",
      "Интеграции — Telegram-боты и Mini Apps, платежи, OAuth"
    ]
  },
  about: {
    en: [
      "Hi, I'm Abdurakhman Kasymov (@akasymov), a full-stack engineer from Tashkent, Uzbekistan (UTC+5). I've been working as a developer for over four years.",
      "",
      "Mostly I build systems for everyday work: warehouses, routes, bookings, money. First I figure out how people actually do the job, then I write the frontend and the backend.",
      "",
      "Right now there are two: the ERP for coffee machines at Ayalito, and my own SaaS for service businesses, Sorevis (formerly Orin).",
      "",
      "Languages: Uzbek (native), Russian (C2), English (B2).",
      "",
      "Open to offers, jobs and projects alike. Message me."
    ],
    ru: [
      "Привет, я Абдурахман Касымов (@akasymov), full-stack инженер из Ташкента, Узбекистан (UTC+5). Работаю разработчиком больше четырёх лет.",
      "",
      "Чаще всего делаю системы для обычной работы: склад, маршруты, запись клиентов, деньги. Сначала разбираюсь, как люди делают это сейчас, потом пишу веб и бэкенд.",
      "",
      "Сейчас их две: ERP для кофейных автоматов в Ayalito и свой SaaS для сферы услуг, Sorevis (раньше Orin).",
      "",
      "Языки: узбекский (родной), русский (C2), английский (B2).",
      "",
      "Открыт к предложениям: и работа, и проекты. Пишите."
    ]
  },
  experience: [
    {
      company: "Ayalito", live: "https://ayalito.com", dates: { en: "Jul 2026 — Present", ru: "Июль 2026 — сейчас" },
      role: { en: "Product and ERP", ru: "Продукт и ERP" },
      bullets: {
        en: [
          "I design the ERP for a network of coffee machines: what sections it has, who does what and in what order.",
          "Laid out the whole refill and service process: stock in the machines, routes, warehouse packing, cartridges handed over by QR, lots, returns, repairs.",
          "Talk to the developers and to the people who run the machines. Together we decide what comes first.",
          "Working on connecting the ERP to the machines' own software and on automating the accounting."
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
          "A SaaS for the self-employed and sole proprietors. The idea, the workflows and the financial model are mine.",
          "A web dashboard, a Telegram bot and Mini App, iOS and Android apps.",
          "Designed how several AI models work together: speech, text, replies to clients, voice and an in-app assistant.",
          "Getting ready for the next launch."
        ],
        ru: [
          "SaaS для самозанятых и ИП. Идея, сценарии и финансовая модель мои.",
          "Веб-кабинет, Telegram-бот и Mini App, приложения для iOS и Android.",
          "Продумал, как вместе работают несколько ИИ-моделей: речь, текст, ответы клиентам, озвучка и ассистент для мастера.",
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
          "Backend in Laravel, interfaces in Vue.js and React.",
          "Connected third-party APIs."
        ],
        ru: [
          "Делал и поддерживал сайты на WordPress, писал плагины под задачи клиентов.",
          "Работал и над внутренними продуктами компании.",
          "Бэкенд на Laravel, интерфейсы на Vue.js и React.",
          "Подключал чужие API."
        ]
      }
    },
    {
      company: "amoCRM", live: "https://www.amocrm.ru", dates: { en: "Aug 2023 — Sep 2023", ru: "Август — сентябрь 2023" },
      role: { en: "Backend Developer", ru: "Бэкенд-разработчик" },
      bullets: {
        en: [
          "Wrote backend code in PHP, with Mezzio and Laravel.",
          "Fixed bugs, finished off new features, wrote documentation."
        ],
        ru: [
          "Писал бэкенд на PHP: Mezzio и Laravel.",
          "Чинил баги, допиливал новые функции, писал документацию."
        ]
      }
    },
    {
      company: "Mirasoft", was: "Onebuy.io", live: "https://mirasoft.io", dates: { en: "Aug 2022 — Jul 2023", ru: "Август 2022 — июль 2023" },
      role: { en: "Junior Full-Stack Developer", ru: "Junior full-stack" },
      bullets: {
        en: [
          "A web platform on Vue 3 and Laravel 9–10.",
          "Improved the interface and built some of the APIs."
        ],
        ru: [
          "Веб-платформа на Vue 3 и Laravel 9–10.",
          "Дорабатывал интерфейс и делал API."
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
