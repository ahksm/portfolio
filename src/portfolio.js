// Who the owner is and what they built. Facts follow the owner's résumé.
export const portfolio = {
  owner: { en: "Abdurakhman Kasymov", ru: "Абдурахман Касымов" },
  born: "2005-01-01",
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
        en: "A SaaS for people who work with clients: the self-employed and small service businesses. Bookings, clients, money and messages in one place. A web dashboard, a Telegram bot with a Mini App, and iOS and Android apps, all on one API. Several AI models work inside: they understand voice messages, answer clients and help the professional in the app. The system design, the financial model and the code are mine. It used to be called Orin, the renaming is under way.",
        ru: "SaaS для тех, кто работает с клиентами: самозанятых мастеров и небольших сервисных компаний. Запись, клиенты, деньги и переписка в одном месте. Веб-кабинет, Telegram-бот с Mini App, приложения для iOS и Android, и всё на одном API. Внутри несколько ИИ-моделей: понимают голосовые, отвечают клиентам и помогают самому мастеру. Архитектура, финансовая модель и код — мои. Раньше проект назывался Orin, сейчас переименовываю."
      }
    },
    {
      slug: "ayalito",
      title: "Ayalito ERP",
      role: { en: "Product and ERP", ru: "Продукт и ERP" },
      live: "https://ayalito.com", // the company: the ERP itself is internal, its picture comes from work/build-ayalito-card.py
      tags: ["ERP", "Vending fleet", "Inventory", "Routes", "QR", "Lot tracking", "Accounting"],
      blurb: {
        en: "An ERP for a chain of coffee machines: what is left in every machine, the warehouse, routes, service and accounting in one system. My part is the whole way of a refill: what has run out, who goes where, what to pack at the warehouse, handing over cartridges by QR, lots, returns and repairs.",
        ru: "ERP для сети кофейных автоматов: остатки в автоматах, склад, маршруты, сервис и бухгалтерия в одной системе. Моя часть — весь путь пополнения: что закончилось, кто и куда едет, что собрать на складе, передача картриджей по QR, партии, возвраты и ремонт."
      }
    },
    {
      slug: "anilay",
      title: "Anilay",
      role: { en: "Backend and a bit of frontend", ru: "Бэкенд и немного фронтенда" },
      live: "https://anilay.com",
      tags: ["Go · Fiber", "PostgreSQL (raw SQL)", "Redis", "LiveKit", "WebSockets", "Next.js"],
      blurb: {
        en: "An anime community: search, a list of what you have watched, chat and voice rooms, as in Discord. I wrote the Go backend: the real-time chat from scratch (a WebSocket hub and Redis pub/sub, it survives deploys), SQL without an ORM, our own voice server on LiveKit, coins and rewards. And a part of the Next.js frontend. A team project.",
        ru: "Сообщество об аниме: поиск, список просмотренного, чат и голосовые комнаты, как в Discord. Я писал бэкенд на Go: чат в реальном времени с нуля (WebSocket-хаб и Redis pub/sub, переживает деплои), SQL без ORM, свой голосовой сервер на LiveKit, монеты и награды. И часть фронтенда на Next.js. Командный проект."
      }
    },
    {
      slug: "montix",
      title: "Montix",
      role: { en: "Frontend", ru: "Фронтенд" },
      live: "https://montix.ai",
      tags: ["Next.js 16", "React 19", "TypeScript", "Tailwind 4", "Framer Motion", "fal.ai"],
      blurb: {
        en: "A service where AI makes pictures and videos, with templates, credits and subscriptions. I built the whole frontend, 19 pages: the studio, payments, the partner program and the admin panel. Black and gold design, generation through fal.ai.",
        ru: "Сервис, где ИИ делает картинки и видео: шаблоны, кредиты, подписки. Я сделал весь фронтенд, 19 страниц: студию, оплату, партнёрскую программу и админку. Дизайн чёрный с золотом, генерация через fal.ai."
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
      slug: "kartext",
      title: "Kartext",
      role: { en: "My own project, solo", ru: "Свой проект, в одиночку" },
      dates: { en: "Mar — Jun 2026", ru: "Март — июнь 2026" },
      paused: true,
      tags: ["Python", "Next.js 15", "Telegram Mini App", "Multimodal AI", "Uzum Pay", "PostgreSQL", "Docker · Hetzner"],
      blurb: {
        en: "A helper for sellers on Uzum, the largest marketplace in Uzbekistan. You send a photo of the product and get a finished listing: title, attributes, category and description. There is also analytics and payment through Uzum Pay. For the XLSM import I had to reverse-engineer the format. On hold for now.",
        ru: "Помощник для продавцов на Uzum, самом большом маркетплейсе Узбекистана. Присылаешь фото товара и получаешь готовую карточку: название, характеристики, категорию и описание. Есть аналитика и оплата через Uzum Pay. Для импорта XLSM пришлось разбирать формат реверс-инжинирингом. Сейчас на паузе."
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
      "Hi, I am Abdurakhman (@akasymov), a full-stack engineer from Tashkent. I have been writing code for over four years.",
      "",
      "Mostly I build systems with real work behind them: a warehouse, routes, bookings, money. First I find out how people do it, then I write the web part and the backend.",
      "",
      "Right now it is the ERP for coffee machines at Ayalito and Sorevis, my own SaaS for service businesses. It used to be called Orin.",
      "",
      "Languages: Uzbek (native), Russian (C2), English (B2).",
      "",
      "Open to new projects. Write to me."
    ],
    ru: [
      "Привет, я Абдурахман (@akasymov), full-stack инженер из Ташкента. Пишу код больше четырёх лет.",
      "",
      "Чаще всего делаю системы, за которыми стоит живая работа: склад, маршруты, запись клиентов, деньги. Сначала разбираюсь, как это устроено у людей, потом пишу веб и бэкенд.",
      "",
      "Сейчас это ERP для кофейных автоматов в Ayalito и Sorevis, свой SaaS для сферы услуг. Раньше он назывался Orin.",
      "",
      "Языки: узбекский (родной), русский (C2), английский (B2).",
      "",
      "К новым проектам открыт. Пишите."
    ]
  },
  experience: [
    {
      company: "Ayalito", live: "https://ayalito.com", dates: { en: "Jul 2026 — Present", ru: "Июль 2026 — сейчас" },
      role: { en: "Product and ERP", ru: "Продукт и ERP" },
      bullets: {
        en: [
          "I work out how the ERP of a chain of coffee machines should run, and see it through to a working system.",
          "Laid out the whole refill and service process: stock in the machines, routes, warehouse packing, cartridges handed over by QR, lots, returns, repairs.",
          "Sit between the developers and the people who run the machines, and decide with them what comes first.",
          "Connect the ERP to the software of the machines and automate the accounting."
        ],
        ru: [
          "Придумываю, как должна работать ERP для сети кофейных автоматов, и довожу до работающей системы.",
          "Разложил по шагам всё пополнение и сервис: остатки в автоматах, маршруты, сборка на складе, передача картриджей по QR, партии, возвраты, ремонт.",
          "Связываю разработку с теми, кто обслуживает автоматы. Вместе решаем, что делать первым.",
          "Подключаю к ERP софт автоматов, автоматизирую бухгалтерию."
        ]
      }
    },
    {
      company: "Sorevis", was: "Orin", live: "https://sorevis.com", dates: { en: "Jun 2026 — Present", ru: "Июнь 2026 — сейчас" },
      role: { en: "Founder, full-stack", ru: "Основатель, full-stack" },
      bullets: {
        en: [
          "A SaaS for the self-employed and small businesses. The idea, the workflows and the financial model are mine.",
          "A web dashboard, a Telegram bot and Mini App, iOS and Android apps.",
          "AI inside: speech, text, replies to clients, voice and an assistant for the professional.",
          "Now getting the product ready for its next launch phase."
        ],
        ru: [
          "SaaS для самозанятых и ИП. Идея, сценарии и финансовая модель мои.",
          "Веб-кабинет, Telegram-бот и Mini App, приложения для iOS и Android.",
          "ИИ внутри: речь, текст, ответы клиентам, озвучка и ассистент для мастера.",
          "Сейчас готовлю продукт к следующему этапу запуска."
        ]
      }
    },
    {
      company: "Codico", live: "https://codico.io", dates: { en: "Jul 2025 — Feb 2026", ru: "Июль 2025 — февраль 2026" },
      role: { en: "Frontend Developer", ru: "Фронтенд-разработчик" },
      bullets: {
        en: [
          "Built web interfaces and connected them to the API.",
          "Made the app faster to render and easier to use.",
          "Put together WordPress sites, themes and plugins for clients."
        ],
        ru: [
          "Делал интерфейсы веб-приложения и подключал их к API.",
          "Ускорял отрисовку и делал приложение удобнее.",
          "Собирал для клиентов сайты, темы и плагины на WordPress."
        ]
      }
    },
    {
      company: "Web Themes Development", live: ["https://stylemix.net", "https://stylemixthemes.com"], dates: { en: "Oct 2023 — Apr 2025", ru: "Октябрь 2023 — апрель 2025" },
      role: { en: "Full-Stack Developer", ru: "Full-stack разработчик" },
      bullets: {
        en: [
          "Built and maintained WordPress sites and plugins for what each client needed.",
          "Helped with the company's own products.",
          "Backend in Laravel, interfaces in Vue.js and React.",
          "Connected external services and APIs."
        ],
        ru: [
          "Делал и поддерживал сайты на WordPress и плагины под задачи клиентов.",
          "Помогал с внутренними продуктами компании.",
          "Бэкенд на Laravel, интерфейсы на Vue.js и React.",
          "Подключал внешние сервисы и API."
        ]
      }
    },
    {
      company: "amoCRM", live: "https://www.amocrm.ru", dates: { en: "Aug 2023 — Sep 2023", ru: "Август — сентябрь 2023" },
      role: { en: "Backend Developer", ru: "Бэкенд-разработчик" },
      bullets: {
        en: [
          "Wrote the backend in PHP: Mezzio and Laravel.",
          "Helped ship features, fixed bugs, wrote documentation."
        ],
        ru: [
          "Писал бэкенд на PHP: Mezzio и Laravel.",
          "Помогал выпускать новые функции, чинил баги, писал документацию."
        ]
      }
    },
    {
      company: "Mirasoft", was: "Onebuy.io", live: "https://mirasoft.io", dates: { en: "Aug 2022 — Jul 2023", ru: "Август 2022 — июль 2023" },
      role: { en: "Junior Full-Stack Developer", ru: "Junior full-stack" },
      bullets: {
        en: [
          "A web platform on Vue 3 and Laravel 9–10.",
          "Worked on the interface and built the APIs."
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
          "TUIT, Tashkent University of Information Technologies: computer engineering / IT service, distance program, until 2027.",
          "PROWEB: web programming course, 2023."
        ],
        ru: [
          "ТУИТ, Ташкентский университет информационных технологий: компьютерный инжиниринг / ИТ-сервис, заочно, до 2027.",
          "PROWEB: курс веб-программирования, 2023."
        ]
      }
    }
  ]
};
