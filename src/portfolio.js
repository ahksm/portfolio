// Who the owner is and what they built. Facts follow the owner's résumé.
export const portfolio = {
  owner: { en: "Abdurakhman Kasymov", ru: "Абдурахман Касымов" },
  born: "2005-01-01",
  role: { en: "Full-Stack Engineer", ru: "Full-Stack инженер" },
  focus: { en: "ERP & B2B SaaS product development", ru: "Разработка ERP и B2B SaaS" },
  tagline: {
    en: "Full-stack engineer. I turn real-world operations into software: ERP, SaaS, mobile apps and AI assistants.",
    ru: "Full-stack инженер. Превращаю живые бизнес-процессы в софт: ERP, SaaS, мобильные приложения и ИИ-ассистенты."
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
      role: { en: "Founder & product engineer", ru: "Основатель и инженер" },
      live: "https://sorevis.com",
      tags: ["NestJS 11", "PostgreSQL · PostGIS", "Prisma", "Redis · BullMQ", "React 19", "Next.js 16", "React Native · Expo", "Telegram Mini App", "Claude", "ElevenLabs"],
      blurb: {
        en: "A B2B SaaS for self-employed professionals and small service businesses: bookings, clients, money and messages in one place. One API behind a web dashboard, a Telegram bot and Mini App, and iOS and Android apps. Several AI models work together on speech, text, replies and voice: they answer clients and run an in-app assistant. My own product, from the system design and the financial model to the code. Formerly Orin, now being renamed.",
        ru: "B2B SaaS для самозанятых мастеров и небольших сервисных компаний: записи, клиенты, деньги и переписка в одном месте. Один API, а на нём веб-кабинет, Telegram-бот с Mini App и приложения для iOS и Android. Несколько ИИ-моделей вместе разбирают речь и текст, готовят ответы и озвучивают их: отвечают клиентам и помогают внутри приложения. Мой собственный продукт, от архитектуры и финансовой модели до кода. Раньше назывался Orin, сейчас идёт переименование."
      }
    },
    {
      slug: "ayalito",
      title: "Ayalito ERP",
      role: { en: "ERP product & operations lead", ru: "Руководитель продукта ERP и операций" },
      live: "https://ayalito.com", // the company: the ERP itself is internal, its picture comes from work/build-ayalito-card.py
      tags: ["ERP", "Vending fleet", "Inventory", "Routes", "QR", "Lot tracking", "Accounting"],
      blurb: {
        en: "An ERP for a coffee-vending fleet. It connects machine data with stock, routes, replenishment, service and accounting. I designed the whole replenishment flow: stock updates from the machines, route planning, warehouse picking, cartridge handoffs confirmed by QR, lot tracing, returns and maintenance calls.",
        ru: "ERP для сети кофейных автоматов. Связывает данные автоматов со складом, маршрутами, пополнением, сервисом и бухгалтерией. Я спроектировал весь путь пополнения: остатки из автоматов, планирование маршрутов, сборка на складе, передача картриджей по QR, учёт партий, возвраты и заявки на ремонт."
      }
    },
    {
      slug: "anilay",
      title: "Anilay",
      role: { en: "Backend engineer, part of the frontend", ru: "Бэкенд-инженер, частично фронтенд" },
      live: "https://anilay.com",
      tags: ["Go · Fiber", "PostgreSQL (raw SQL)", "Redis", "LiveKit", "WebSockets", "Next.js"],
      blurb: {
        en: "An anime community: discovery and watch tracking together with Discord-style chat and voice. I built the Go backend: real-time messaging from scratch (a WebSocket hub with Redis pub/sub that survives deploys), raw SQL over PostgreSQL, self-hosted LiveKit voice and a coin economy with gamification, plus part of the Next.js frontend. Team project.",
        ru: "Сообщество для любителей аниме: поиск и трекинг просмотра вместе с чатом и голосом в духе Discord. Я сделал бэкенд на Go: обмен сообщениями в реальном времени с нуля (WebSocket-хаб и Redis pub/sub, который переживает деплои), чистый SQL поверх PostgreSQL, свой голосовой сервер на LiveKit и монетную экономику с геймификацией, а ещё часть фронтенда на Next.js. Командный проект."
      }
    },
    {
      slug: "montix",
      title: "Montix",
      role: { en: "Frontend developer", ru: "Фронтенд-разработчик" },
      live: "https://montix.ai",
      tags: ["Next.js 16", "React 19", "TypeScript", "Tailwind 4", "Framer Motion", "fal.ai"],
      blurb: {
        en: "A SaaS for AI image and video generation with a templates marketplace, credits and subscriptions. I built the entire 19-route frontend: the generation studio, billing, partner program and admin panel, with a gold-on-black design system and live fal.ai integration.",
        ru: "SaaS для генерации изображений и видео с маркетплейсом шаблонов, кредитами и подписками. Я сделал весь фронтенд, 19 страниц: студию генерации, биллинг, партнёрскую программу и админку, с золото-чёрной дизайн-системой и живой интеграцией fal.ai."
      }
    },
    {
      slug: "ironlab",
      title: "IronLab",
      role: { en: "Full-stack engineer (solo)", ru: "Full-stack разработчик (соло)" },
      live: "https://ironlab.uz",
      tags: ["Next.js 14", "NestJS", "Prisma", "PostgreSQL", "aiogram", "Zoom / Meet", "Three.js"],
      blurb: {
        en: "A platform for a digital agency: marketing site, client portal, CRM and admin panel, Telegram bot and Mini App on one shared API. The chat joins web and Telegram into a single conversation, the scheduler knows time zones and creates Zoom and Meet links, and the Mini App signs people in without a password.",
        ru: "Платформа для диджитал-агентства: сайт, клиентский портал, CRM с админкой, Telegram-бот и Mini App на одном API. Чат сводит веб и Telegram в одну переписку, планировщик учитывает часовые пояса и сам создаёт ссылки Zoom и Meet, а вход в Mini App работает без пароля."
      }
    },
    {
      slug: "kartext",
      title: "Kartext",
      role: { en: "Founder & engineer (solo)", ru: "Основатель и инженер (соло)" },
      dates: { en: "Mar — Jun 2026", ru: "Март — июнь 2026" },
      paused: true,
      tags: ["Python", "Next.js 15", "Telegram Mini App", "Multimodal AI", "Uzum Pay", "PostgreSQL", "Docker · Hetzner"],
      blurb: {
        en: "An AI helper for sellers on Uzum, Uzbekistan's largest marketplace. One product photo becomes a complete listing: title, attributes, category and description, with analytics and payments on top. Built solo, including a reverse-engineered XLSM importer and Uzum Pay. Temporarily paused.",
        ru: "ИИ-помощник для продавцов на Uzum, крупнейшем маркетплейсе Узбекистана. Одно фото товара превращается в готовую карточку: заголовок, характеристики, категория и описание, а сверху аналитика и платежи. Сделал в одиночку, включая импорт XLSM через реверс-инжиниринг и Uzum Pay. Проект временно на паузе."
      }
    },
    {
      slug: "moodo",
      title: "Moodo",
      role: { en: "Full-stack developer", ru: "Full-stack разработчик" },
      live: "https://moodo.uz",
      tags: ["Marketplace", "Next.js", "Multi-vendor", "Catalog & filters", "Mobile web"],
      blurb: {
        en: "A flowers-and-gifts marketplace for Tashkent: bouquets from verified florists with one-hour delivery. A storefront with catalog filters and one-click checkout, seller onboarding, and a site that works equally well on a phone.",
        ru: "Маркетплейс цветов и подарков для Ташкента: букеты от проверенных флористов с доставкой за час. Витрина с фильтрами и заказом в один клик, подключение продавцов и сайт, которым удобно пользоваться с телефона."
      }
    }
  ],
  skills: {
    en: [
      "Languages — TypeScript, Python, Go, PHP, SQL",
      "Frontend — Next.js, React, Vue.js, Tailwind, Three.js",
      "Backend — NestJS, Go / Fiber, Node.js, Laravel, REST APIs",
      "Data — PostgreSQL, Redis, Prisma, raw SQL",
      "AI — Claude, GPT, speech, voice, vision, image and video generation",
      "Realtime — WebSockets, Redis pub/sub, LiveKit voice",
      "Infra — Docker, Hetzner, Nginx, Cloudflare R2, CI/CD",
      "Integrations — Telegram bots & Mini Apps, payments, OAuth"
    ],
    ru: [
      "Языки — TypeScript, Python, Go, PHP, SQL",
      "Фронтенд — Next.js, React, Vue.js, Tailwind, Three.js",
      "Бэкенд — NestJS, Go / Fiber, Node.js, Laravel, REST API",
      "Данные — PostgreSQL, Redis, Prisma, чистый SQL",
      "ИИ — Claude, GPT, речь, озвучка, зрение, генерация картинок и видео",
      "Реалтайм — WebSockets, Redis pub/sub, голос на LiveKit",
      "Инфра — Docker, Hetzner, Nginx, Cloudflare R2, CI/CD",
      "Интеграции — Telegram-боты и Mini Apps, платежи, OAuth"
    ]
  },
  about: {
    en: [
      "Abdurakhman Kasymov (@akasymov), full-stack engineer from Tashkent, Uzbekistan (UTC+5). 4+ years of experience.",
      "",
      "I build operations-heavy software end to end: I work out how the business runs, turn it into system workflows, and write the web and backend code myself.",
      "",
      "Right now: the ERP of a coffee-vending fleet at Ayalito, and Sorevis (formerly Orin), my own SaaS for service businesses.",
      "",
      "Languages: Uzbek (native), Russian (C2), English (B2).",
      "",
      "Open to new opportunities. Let's build something."
    ],
    ru: [
      "Абдурахман Касымов (@akasymov), full-stack инженер из Ташкента, Узбекистан (UTC+5). Опыт — больше 4 лет.",
      "",
      "Делаю от и до софт, в котором много реальных процессов: разбираюсь, как работает бизнес, превращаю это в сценарии системы и сам пишу веб и бэкенд.",
      "",
      "Сейчас: ERP для сети кофейных автоматов в Ayalito и Sorevis (бывший Orin), мой собственный SaaS для сферы услуг.",
      "",
      "Языки: узбекский (родной), русский (C2), английский (B2).",
      "",
      "Открыт к новым предложениям. Давайте сделаем что-нибудь вместе."
    ]
  },
  experience: [
    {
      company: "Ayalito", live: "https://ayalito.com", dates: { en: "Jul 2026 — Present", ru: "Июль 2026 — сейчас" },
      role: { en: "ERP Product & Operations Lead", ru: "Руководитель продукта ERP и операций" },
      bullets: {
        en: [
          "Shape the product model and operating logic of an ERP for a coffee-vending fleet.",
          "Designed the replenishment and service flow: machine stock, routes, warehouse picking, QR-verified cartridge handoffs, lot tracing, returns, maintenance.",
          "Coordinate product, engineering and operations, set priorities and advise on business processes.",
          "Work on ERP integration with vending-machine software and on accounting automation."
        ],
        ru: [
          "Отвечаю за продуктовую модель и логику работы ERP для сети кофейных автоматов.",
          "Спроектировал процесс пополнения и сервиса: остатки в автоматах, маршруты, сборка на складе, передача картриджей по QR, учёт партий, возвраты, ремонт.",
          "Координирую продукт, разработку и операции, расставляю приоритеты и консультирую по бизнес-процессам.",
          "Работаю над интеграцией ERP с ПО автоматов и автоматизацией бухгалтерии."
        ]
      }
    },
    {
      company: "Sorevis", was: "Orin", live: "https://sorevis.com", dates: { en: "Jun 2026 — Present", ru: "Июнь 2026 — сейчас" },
      role: { en: "Founder & Product Engineer", ru: "Основатель и инженер продукта" },
      bullets: {
        en: [
          "Founded a B2B SaaS for self-employed professionals and sole proprietors: product workflows and financial model.",
          "Building a connected set of products: web dashboard, Telegram bot and Mini App, iOS and Android apps.",
          "Designed multi-model AI workflows for speech, text, replies and voice: client messages and an internal assistant.",
          "Lead the product from system design through development to its next launch phase."
        ],
        ru: [
          "Основал B2B SaaS для самозанятых и индивидуальных предпринимателей: сценарии продукта и финансовая модель.",
          "Строю связанную экосистему: веб-кабинет, Telegram-бот и Mini App, приложения для iOS и Android.",
          "Спроектировал работу нескольких ИИ-моделей с речью, текстом, ответами и озвучкой: переписка с клиентами и внутренний ассистент.",
          "Веду продукт от архитектуры через разработку к следующему этапу запуска."
        ]
      }
    },
    {
      company: "Codico", live: "https://codico.io", dates: { en: "Jul 2025 — Feb 2026", ru: "Июль 2025 — февраль 2026" },
      role: { en: "Frontend Developer", ru: "Фронтенд-разработчик" },
      bullets: {
        en: [
          "Built web application interfaces and connected them to backend APIs.",
          "Improved usability, rendering performance and the way data is presented.",
          "Developed and configured WordPress sites, themes and plugins for clients."
        ],
        ru: [
          "Разрабатывал интерфейсы веб-приложения и подключал их к API бэкенда.",
          "Улучшал удобство, скорость отрисовки и подачу данных.",
          "Делал и настраивал для клиентов сайты, темы и плагины на WordPress."
        ]
      }
    },
    {
      company: "Web Themes Development", live: ["https://stylemix.net", "https://stylemixthemes.com"], dates: { en: "Oct 2023 — Apr 2025", ru: "Октябрь 2023 — апрель 2025" },
      role: { en: "Full-Stack Developer", ru: "Full-stack разработчик" },
      bullets: {
        en: [
          "Delivered and maintained WordPress sites and custom plugins for client business logic.",
          "Contributed to the company's internal products.",
          "Built backend features with Laravel and interactive interfaces with Vue.js and React.",
          "Integrated external services and APIs."
        ],
        ru: [
          "Сдавал и поддерживал сайты на WordPress и плагины под бизнес-логику клиентов.",
          "Участвовал в разработке внутренних продуктов компании.",
          "Писал бэкенд на Laravel и интерактивные интерфейсы на Vue.js и React.",
          "Подключал внешние сервисы и API."
        ]
      }
    },
    {
      company: "amoCRM", live: "https://www.amocrm.ru", dates: { en: "Aug 2023 — Sep 2023", ru: "Август — сентябрь 2023" },
      role: { en: "Backend Developer", ru: "Бэкенд-разработчик" },
      bullets: {
        en: [
          "Developed and integrated PHP backend solutions with Mezzio and Laravel.",
          "Helped deliver features, debugged code and wrote technical documentation."
        ],
        ru: [
          "Разрабатывал и внедрял бэкенд-решения на PHP с Mezzio и Laravel.",
          "Помогал выпускать новые функции, отлаживал код и писал техническую документацию."
        ]
      }
    },
    {
      company: "Mirasoft", was: "Onebuy.io", live: "https://mirasoft.io", dates: { en: "Aug 2022 — Jul 2023", ru: "Август 2022 — июль 2023" },
      role: { en: "Junior Full-Stack Developer", ru: "Младший full-stack разработчик" },
      bullets: {
        en: [
          "Worked on a web platform with Vue 3 and Laravel 9–10.",
          "Improved the interface, built APIs and client-server features."
        ],
        ru: [
          "Работал над веб-платформой на Vue 3 и Laravel 9–10.",
          "Улучшал интерфейс, делал API и клиент-серверные функции."
        ]
      }
    },
    {
      company: { en: "Education", ru: "Образование" },
      bullets: {
        en: [
          "TUIT (Tashkent University of Information Technologies): Computer Engineering / IT Service, distance program, expected 2027.",
          "PROWEB: web programming course, 2023."
        ],
        ru: [
          "ТУИТ (Ташкентский университет информационных технологий): компьютерный инжиниринг / ИТ-сервис, заочно, окончание в 2027.",
          "PROWEB: курс веб-программирования, 2023."
        ]
      }
    }
  ]
};
