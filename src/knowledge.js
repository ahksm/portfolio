// What the villagers may know about akasymov, his work and this island: short cards a villager can retell, each with the
// public source it comes from (work/npc-eval/facts.md lists them all, grouped, with what the sources do not say).
// pick(question, history, here, n) gives the core cards (who he is, what this island is) and the n cards whose keys fit the
// talk best: words and Russian stems, no network, so it runs in the Worker, in Node and in a browser alike.
//
// A card: { id, kind, topic, keys, text: { en, ru }, src, asOf?, side?, lead? }
//   kind: core (always given), person, contact, work, skills, project, side (a public repository the portfolio does not
//   list, also marked side: true: his part in it is unknown), taste (watchlist, playlist), island (places and things of
//   the site), fun.
//   topic: a project or company has its name here (sorevis, codico...): once the talk names one, the others step back.
//   lead: true marks the main card of a project, the one that comes first when it is named.
//   keys: words in ru/en/uz that should bring the card up. "word*" is a prefix of a word as written ("кош*" finds кошка,
//   кошек); "two words" needs both somewhere in the talk, and each of them can be a "word*" too; any other word is
//   compared by its stem.
//   text: {age} {next} (his age now and at the next birthday) and {ageRu} {nextRu} ("21 год") are filled in by pick().
//   asOf: the day a card that follows a changing list (watchlist, playlist, GitHub) was last checked against it.
// Never put here what is not public, or anything about servers, infrastructure, keys, where any model runs, unreleased or
// switched-off features, or private people.

const SOREVIS = ["sorevis", "соревис", "сорвис", "соревиз", "orin", "орин", "орина"];
const AYALITO = ["ayalito", "аялито", "айалито", "ayalitto"];
const GENESIS = ["genesis", "генезис", "дженезис", "genezis"];
const ANILAY = ["anilay", "анилей", "анилай", "anilei", "anilai"];
const MONTIX = ["montix", "монтикс", "монтекс"];
const IRONLAB = ["ironlab", "iron lab", "айронлаб", "иронлаб", "айрон"];
const SMARI = ["smari", "смари", "skachayagent", "скачай*", "skachay*"];
const KARTEXT = ["kartext", "картекст", "kartekst", "uzum", "узум"];
const STACK = ["стек", "stack", "сделан*", "написан*", "технолог*", "made with", "built with", "tech", "texnologiya*", "фреймворк*", "framework", "на чем", "ishlatil*", "qilingan"];
const WORK = ["работа*", "работал*", "работает", "опыт", "experience", "job", "worked", "career", "карьер*", "ish", "ishla*", "tajriba*", "компани*", "company", "kompaniya*"];
const PROJECT = ["проект*", "project", "loyiha*", "proyekt*", "портфолио", "portfolio"];
const ISLAND = ["остров*", "island", "orol*", "сайт", "site", "website", "sayt"];

export const CARDS = [
  // ---------------- core: always given ----------------
  { id: "core-who", kind: "core", topic: "person", src: "src/portfolio.js",
    keys: ["кто он", "who is he", "akasymov", "акасымов", "абдурахман", "abdurakhman", "касымов", "kasymov", "хозяин", "owner", "kim"],
    text: { en: "akasymov is Abdurakhman Kasymov (in Russian Абдурахман Касымов), a {age}-year-old full-stack engineer from Tashkent, Uzbekistan. He builds ERP systems, SaaS, mobile apps and AI assistants, and this island is his portfolio.",
      ru: "akasymov — это Абдурахман Касымов, full-stack инженер из Ташкента, ему {ageRu}. Делает ERP, SaaS, мобильные приложения и ИИ-ассистентов, а этот остров — его портфолио." } },
  { id: "core-island", kind: "core", topic: "island", src: "README.md; work/simple-site.mjs (islandText)",
    keys: [...ISLAND, "что это за место", "what is this place"],
    text: { en: "This site is akasymov's portfolio as a small snowy Minecraft-style island, a Japanese village in winter: a house for each project, a minecart past every job, a hall of ores for the skills, a tower with the contacts. The villagers and the allay are played by an AI and can get things wrong.",
      ru: "Этот сайт — портфолио akasymov в виде маленького заснеженного острова в стиле Minecraft, японской деревни зимой: у каждого проекта свой дом, вагонетка едет мимо мест работы, навыки — руды в пещере, контакты — на башне. Жителей и Тихоню играет ИИ, они могут ошибаться." } },

  // ---------------- who he is ----------------
  { id: "person-age", kind: "person", topic: "person", src: "src/portfolio.js (born); src/features/signs.js, birthday.js",
    keys: ["возраст", "лет", "сколько ему", "how old", "age", "birthday", "день рождения", "днюх*", "родил*", "born", "yosh*", "tugilgan*", "январ*", "january", "торт", "cake"],
    text: { en: "He was born on 5 January 2005, so he is {age}; on 5 January he turns {next}. The clock by the winter square counts down to New Year and to his birthday, and on the day a cake with candles stands beside him on the plaza.",
      ru: "Он родился 5 января 2005 года, ему {ageRu}, а 5 января исполнится {nextRu}. Часы у зимней площади считают дни до Нового года и до его дня рождения, а в сам день рядом с ним на площади стоит торт со свечами." } },
  { id: "person-tashkent", kind: "person", topic: "person", src: "src/portfolio.js; src/features/presents.js; src/features/owner.js",
    keys: ["ташкент*", "tashkent", "toshkent*", "откуда", "where is he from", "where does he live", "где живет", "узбекистан*", "uzbekistan", "ozbekiston*", "utc", "часовой пояс", "time zone", "qayerdan"],
    text: { en: "He lives in Tashkent, Uzbekistan, so the island's clock runs on Tashkent time, UTC+5. He says Tashkent never gets this much snow, so he made his own.",
      ru: "Он живёт в Ташкенте, поэтому часы острова идут по ташкентскому времени, UTC+5. Говорит, в Ташкенте столько снега не бывает, вот и сделал свой." } },
  { id: "person-languages", kind: "person", topic: "person", src: "src/portfolio.js (about); resume.pdf",
    keys: ["язык*", "languages", "speak", "english", "английск*", "узбекск*", "uzbek", "ozbek*", "русск*", "russian", "gapir*", "на каких языках", "сколько языков", "til", "tillar*"],
    text: { en: "He speaks Uzbek (native), Russian (C2) and English (B2).",
      ru: "Он говорит по-узбекски (родной), по-русски (C2) и по-английски (B2)." } },
  { id: "person-years", kind: "person", topic: "person", src: "src/portfolio.js (about, experience)",
    keys: ["сколько лет работает", "стаж", "how long", "years of experience", "опыт работы", "начинал*", "first job", "первая работа", "junior", "джун*", "necha yil"],
    text: { en: "He has worked as a developer for over four years; his first job, junior full-stack at Mirasoft, began in August 2022.",
      ru: "Разработчиком он работает больше четырёх лет; первая работа — junior full-stack в Mirasoft, с августа 2022 года." } },
  { id: "person-approach", kind: "person", topic: "person", src: "src/portfolio.js (about)",
    keys: ["чем занимается", "what he builds", "подход", "approach", "как работает", "how does he work", "nima qiladi", "систем*", "systems", "чем он занимается", "what does he do for a living", "о нем", "about him", "what does he do", "do for work", "do for a living"],
    text: { en: "Mostly he builds systems people work in every day: warehouses, routes, bookings, money. First he figures out how they do the job now, then he writes the frontend and the backend.",
      ru: "Чаще всего он делает системы, в которых люди работают каждый день: склад, маршруты, запись клиентов, деньги. Сначала разбирается, как они делают это сейчас, потом пишет фронтенд и бэкенд." } },
  { id: "person-now", kind: "person", topic: "person", src: "src/portfolio.js (about); resume.pdf",
    keys: ["currently", "right now", "working on", "hozir", "текущ*", "над чем он работает", "чем он занят", "what is he working on", "о нем", "about him", "tell me about him", "u haqida"],
    text: { en: "Right now he works on two things: the ERP for coffee machines at Ayalito, and his own platform for service businesses, Sorevis (formerly Orin).",
      ru: "Сейчас он занят двумя делами: ERP для кофейных автоматов в Ayalito и свой продукт для сферы услуг, Sorevis (раньше Orin)." } },
  { id: "person-open", kind: "person", topic: "contact", src: "src/portfolio.js (about); worker/people.js; src/features/console.js",
    keys: ["нанять", "найм", "hire", "hiring", "ваканс*", "vacancy", "оффер*", "offer", "заказ*", "freelance", "фриланс*", "сотруднич*", "цена", "стоимость", "сколько стоит", "price", "rate", "budget", "бюджет", "ishga", "narx*", "yollash*", "cost", "how much", "сколько возьмет", "nech pul"],
    text: { en: "He is open to offers, jobs and projects alike. Prices, deadlines and whether he takes a job only he can say: /hire writes to him in Telegram.",
      ru: "Он открыт к предложениям: и к работе, и к проектам. Цену, сроки и возьмётся ли он — скажет только он сам: /hire пишет ему в Telegram." } },
  { id: "person-headline", kind: "person", topic: "person", src: "resume.pdf (profile)",
    keys: ["резюме", "resume", "cv", "rezyume", "rezume", "профиль", "profile", "b2b", "product", "продукт*", "кто он по профессии", "profession", "профессия", "kasb*"],
    text: { en: "His résumé calls him a full-stack engineer for ERP and B2B SaaS product development: hands-on web and backend work combined with product ownership, turning business processes into system workflows.",
      ru: "В резюме он — full-stack инженер по разработке ERP и B2B SaaS: сам пишет веб и бэкенд и при этом ведёт продукт, превращая бизнес-процессы в понятную систему." } },
  { id: "person-education", kind: "person", topic: "person", src: "src/portfolio.js (experience: Education); resume.pdf",
    keys: ["учеба", "учится", "учился", "образован*", "education", "университет*", "university", "вуз", "tuit", "туит", "диплом*", "degree", "proweb", "провеб", "курс*", "course", "универ*", "oqi*", "talaba", "universitet*", "студент*", "student", "study", "where does he study", "college", "школ*", "school", "maktab*"],
    text: { en: "He studies at TUIT, the Tashkent University of Information Technologies: computer engineering / IT service, a distance program, graduating in 2027. In 2023 he took the PROWEB web programming course.",
      ru: "Он учится в ТУИТ, Ташкентском университете информационных технологий: компьютерный инжиниринг / ИТ-сервис, заочно, заканчивает в 2027-м. В 2023 году прошёл курс веб-программирования PROWEB." } },
  { id: "person-handles", kind: "person", topic: "contact", src: "src/portfolio.js (links, about)",
    keys: ["username", "handle", "аккаунт*", "account", "ahksm", "itskasy", "как найти", "find him", "юзернейм", "его ник", "his nickname"],
    text: { en: "Online he is akasymov (this site, akasymov.com), ahksm on GitHub and @itskasy on Telegram.",
      ru: "В сети он akasymov (этот сайт, akasymov.com), ahksm на GitHub и @itskasy в Telegram." } },
  { id: "projects-list", kind: "project", topic: "projects", src: "src/portfolio.js (projects)",
    keys: ["проекты", "projects", "сколько проектов", "how many projects", "список проектов", "list of projects", "все проекты", "all projects", "loyihalar*", "какие проекты", "which projects", "что он сделал", "what has he built", "what did he make"],
    text: { en: "His eight projects, one house each: Sorevis, Ayalito ERP, Genesis, Anilay, Montix, IronLab, smari and Kartext (on hold). Sorevis, Genesis, smari and Kartext are his own; Ayalito ERP is his job, Anilay a team project, Montix his frontend work and IronLab a system he built alone for an agency.",
      ru: "У него восемь проектов, у каждого свой дом: Sorevis, Ayalito ERP, Genesis, Anilay, Montix, IronLab, smari и Kartext (на паузе). Свои — Sorevis, Genesis, smari и Kartext; Ayalito ERP — его работа, Anilay — командный проект, в Montix он делал фронтенд, а IronLab в одиночку собрал для агентства." } },

  // ---------------- contacts ----------------
  { id: "contact-telegram", kind: "contact", topic: "contact", src: "src/portfolio.js (links); src/features/console.js",
    keys: ["telegram", "телеграм*", "тг", "tg", "write to him", "message him", "связаться", "contact", "контакт*", "aloqa*", "boglan*", "yozish", "itskasy", "написать ему", "написать акасымову"],
    text: { en: "The quickest way to reach him is Telegram, @itskasy (t.me/itskasy); /hire opens it.",
      ru: "Быстрее всего с ним связаться в Telegram: @itskasy (t.me/itskasy), /hire откроет чат." } },
  { id: "contact-all", kind: "contact", topic: "contact", src: "src/portfolio.js (links); src/places.js (TOWER); src/features/tour.js",
    keys: ["почта", "почту", "email", "e-mail", "мейл", "gmail", "pochta", "github", "гитхаб*", "контакт*", "contacts", "kontakt*"],
    text: { en: "His email is abdurahmankasymov0501@gmail.com and his GitHub is github.com/ahksm; /contact shows them all. On the island the contacts are at the top of the tower: the boards on the wall open Telegram, email, GitHub and the résumé.",
      ru: "Почта — abdurahmankasymov0501@gmail.com, GitHub — github.com/ahksm, всё вместе — /contact. На острове контакты на вершине башни: доски на стене открывают Telegram, почту, GitHub и резюме." } },
  { id: "contact-resume", kind: "contact", topic: "contact", src: "README.md; resume.pdf",
    keys: ["резюме", "resume", "cv", "pdf", "rezyume", "rezume", "сиви"],
    text: { en: "/resume opens his résumé, a two-page PDF in English (akasymov.com/resume.pdf).",
      ru: "/resume откроет его резюме: две страницы PDF на английском (akasymov.com/resume.pdf)." } },
  { id: "contact-simple", kind: "contact", topic: "island", src: "README.md (simple mode); work/simple-site.mjs",
    keys: ["без игры", "simple", "простой режим", "простая версия", "обычный сайт", "normal site", "without the game", "оддий", "oddiy"],
    text: { en: "Whoever wants the portfolio without the game can open the simple page: akasymov.com/simple/ in Russian, akasymov.com/en/simple/ in English.",
      ru: "Кому нужно портфолио без игры — есть простая страница: akasymov.com/simple/ по-русски и akasymov.com/en/simple/ по-английски." } },
  { id: "contact-nophone", kind: "contact", topic: "contact", src: "src/portfolio.js (links: Telegram, email, GitHub only)",
    keys: ["телефон", "номер", "номер телефона", "phone number", "his phone", "позвонить", "call him", "raqam*", "telefon*", "адрес", "address", "где найти его лично", "meet him"],
    text: { en: "The site gives no phone number and no address: only Telegram (@itskasy), email and GitHub.",
      ru: "Телефона и адреса на сайте нет: только Telegram (@itskasy), почта и GitHub." } },

  // ---------------- work history ----------------
  { id: "job-ayalito", kind: "work", topic: "ayalito", src: "src/portfolio.js (experience); resume.pdf",
    keys: [...AYALITO, ...WORK, "кофе*", "coffee", "kofe", "qahva*", "erp"],
    text: { en: "Since July 2026 he has worked at Ayalito (ayalito.com), a network of coffee machines in Tashkent, on product and the ERP: he designs what sections it has, who does what and in what order.",
      ru: "С июля 2026 года он работает в Ayalito (ayalito.com), сети кофейных автоматов в Ташкенте: продукт и ERP. Придумывает, какие в ERP разделы, кто что делает и что за чем идёт." } },
  { id: "job-ayalito-detail", kind: "work", topic: "ayalito", src: "src/portfolio.js (experience); resume.pdf",
    keys: [...AYALITO, "пополнен*", "refill", "склад*", "warehouse", "бухгалтер*", "accounting", "картридж*", "cartridge", "должность", "title", "position", "lavozim*"],
    text: { en: "At Ayalito he laid out the whole refill and service process and talks to the developers and to the people who service the machines; now he is connecting the machines' own software to the ERP and automating the accounting. On his résumé the title is ERP Product & Operations Lead.",
      ru: "В Ayalito он разложил по шагам всё пополнение и сервис и общается с разработчиками и с теми, кто обслуживает автоматы; сейчас подключает к ERP софт самих автоматов и автоматизирует бухгалтерию. В резюме должность — ERP Product & Operations Lead." } },
  { id: "job-sorevis", kind: "work", topic: "sorevis", src: "src/portfolio.js (experience); resume.pdf",
    keys: [...SOREVIS, ...WORK, "основатель", "founder", "стартап*", "startup", "asoschi*"],
    text: { en: "Since June 2026 he has been the founder of Sorevis (formerly Orin): he came up with the idea, the workflows and the financial model, and builds the web dashboard, the Telegram bot with a Mini App and the iOS and Android apps. Now he is getting it ready for the next launch.",
      ru: "С июня 2026 года он основатель Sorevis (раньше Orin): сам придумал идею, сценарии и финансовую модель, делает веб-кабинет, Telegram-бот с Mini App и приложения для iOS и Android. Сейчас готовит следующий запуск." } },
  { id: "job-codico", kind: "work", topic: "codico", src: "src/portfolio.js (experience); resume.pdf",
    keys: ["codico", "кодико", "codiko", ...WORK, "фронтенд*", "frontend", "wordpress", "вордпресс*"],
    text: { en: "From July 2025 to February 2026 he was a frontend developer at Codico (codico.io): he built web interfaces and connected them to the API, made pages render faster, and put together WordPress sites, themes and plugins for clients.",
      ru: "С июля 2025 по февраль 2026 года он был фронтенд-разработчиком в Codico (codico.io): делал интерфейсы и подключал их к API, ускорял отрисовку страниц, собирал для клиентов сайты, темы и плагины на WordPress." } },
  { id: "job-codico-company", kind: "work", topic: "codico", src: "codico.io (home page, December 2026)", asOf: "2026-12-20",
    keys: ["codico", "кодико", "codiko", "такси", "taxi", "трансфер*", "transfer"],
    text: { en: "Codico's own site sells dispatch software for airport transfer and taxi companies; the portfolio does not say which of its products he worked on.",
      ru: "Сама Codico, судя по её сайту, делает диспетчерский софт для компаний трансферов и такси; над каким именно продуктом работал он, в портфолио не сказано." } },
  { id: "job-webthemes", kind: "work", topic: "webthemes", src: "src/portfolio.js (experience); resume.pdf",
    keys: ["web themes", "webthemes", "stylemix", "стайлмикс*", "вебтемс", "веб темс", ...WORK, "laravel", "ларавел*", "vue", "вью", "wordpress", "вордпресс*", "плагин*", "plugin"],
    text: { en: "From October 2023 to April 2025 he was a full-stack developer at Web Themes Development (stylemix.net, stylemixthemes.com): WordPress sites and custom plugins for clients, the company's internal products, the backend in Laravel and interfaces in Vue.js and React. At about a year and a half, it is his longest job so far.",
      ru: "С октября 2023 по апрель 2025 года он был full-stack разработчиком в Web Themes Development (stylemix.net, stylemixthemes.com): сайты и плагины на WordPress для клиентов, внутренние продукты компании, бэкенд на Laravel, интерфейсы на Vue.js и React. Полтора года — пока самая долгая его работа." } },
  { id: "job-amocrm", kind: "work", topic: "amocrm", src: "src/portfolio.js (experience); resume.pdf",
    keys: ["amocrm", "amo crm", "амоцрм", "амо срм", "амо*", ...WORK, "бэкенд*", "backend", "php", "пхп", "mezzio"],
    text: { en: "In August and September 2023 he was a backend developer at amoCRM: PHP with Mezzio and Laravel, bug fixes, new features and documentation.",
      ru: "В августе и сентябре 2023 года он был бэкенд-разработчиком в amoCRM: PHP на Mezzio и Laravel, чинил баги, допиливал функции, писал документацию." } },
  { id: "job-mirasoft", kind: "work", topic: "mirasoft", src: "src/portfolio.js (experience); resume.pdf",
    keys: ["mirasoft", "мирасофт*", "onebuy", "уанбай", "ванбай", ...WORK, "first job", "первая работа", "junior", "джун*"],
    text: { en: "His first job: junior full-stack developer at Mirasoft (formerly Onebuy.io, mirasoft.io) from August 2022 to July 2023, on a web platform with Vue 3 and Laravel 9–10: interface improvements and some of the APIs.",
      ru: "Первая работа — junior full-stack разработчик в Mirasoft (раньше Onebuy.io, mirasoft.io), с августа 2022 по июль 2023 года: веб-платформа на Vue 3 и Laravel 9–10, доработки интерфейса и часть API." } },
  { id: "job-mirasoft-company", kind: "work", topic: "mirasoft", src: "mirasoft.io (home page, December 2026)", asOf: "2026-12-20",
    keys: ["mirasoft", "мирасофт*", "onebuy", "дистрибуц*", "distribution"],
    text: { en: "Mirasoft's site today offers a cloud system for distribution, warehouses and sales: agents' orders, delivery, client debts and production.",
      ru: "Mirasoft, судя по её сайту, сейчас делает облачную систему для дистрибуции, склада и продаж: заказы агентов, доставка, долги клиентов, производство." } },
  { id: "job-timeline", kind: "work", topic: "work", src: "src/portfolio.js (experience)",
    keys: [...WORK, "где работал", "where did he work", "места работы", "по порядку", "timeline", "qayerda ishla*", "кем работал"],
    text: { en: "His jobs in order: Mirasoft (2022–2023), amoCRM (2023), Web Themes Development (2023–2025), Codico (2025–2026), then his own Sorevis (since June 2026) and Ayalito (since July 2026).",
      ru: "Его работы по порядку: Mirasoft (2022–2023), amoCRM (2023), Web Themes Development (2023–2025), Codico (2025–2026), потом свой Sorevis (с июня 2026) и Ayalito (с июля 2026)." } },
  { id: "job-ride", kind: "island", topic: "mine", src: "src/places.js (MINE.stations); src/features/minecart.js; src/features/presents.js",
    keys: ["вагонетк*", "minecart", "cart", "станци*", "station", "поезд*", "ride", "прокат*", "trolley", "vagon*", "/tp mine"],
    text: { en: "The minecart in the mine rides past his jobs oldest first: his studies, Mirasoft, amoCRM, Web Themes Development, Codico, Sorevis, Ayalito, and then two projects of his own, smari and Genesis, on the way up. The whole ride takes about a minute and a half: /tp mine.",
      ru: "Вагонетка в шахте едет мимо его работ, начиная со старых: учёба, Mirasoft, amoCRM, Web Themes Development, Codico, Sorevis, Ayalito, а на подъёме — два его собственных проекта, smari и Genesis. Вся поездка — около полутора минут: /tp mine." } },

  // ---------------- skills ----------------
  { id: "skills-languages", kind: "skills", topic: "skills", src: "src/portfolio.js (skills); resume.pdf",
    keys: ["навык*", "skill", "умеет", "can he", "языки программирования", "programming", "typescript", "тайпскрипт*", "python", "питон*", "golang", "php", "sql", "konikma*", "dasturlash*", "на чем пишет", "what does he code in", "на go", "in go", "go backend"],
    text: { en: "His programming languages: TypeScript, Python, Go, PHP and SQL.",
      ru: "Языки программирования: TypeScript, Python, Go, PHP и SQL." } },
  { id: "skills-frontend", kind: "skills", topic: "skills", src: "src/portfolio.js (skills); README.md",
    keys: ["фронтенд*", "frontend", "front-end", "фронт", "react", "реакт*", "nextjs", "некст*", "vue", "вью", "tailwind", "three", "threejs", "три жс", "верстк*", "ui", "next js", "next.js"],
    text: { en: "Frontend: Next.js, React, Vue.js, Tailwind and Three.js; this island itself is written in Three.js with plain ES modules, no framework.",
      ru: "Фронтенд: Next.js, React, Vue.js, Tailwind и Three.js; сам этот остров написан на Three.js, на чистых ES-модулях, без фреймворка." } },
  { id: "skills-backend", kind: "skills", topic: "skills", src: "src/portfolio.js (skills)",
    keys: ["бэкенд*", "бекенд*", "backend", "back-end", "бэк", "nestjs", "nest", "нест*", "node", "нода", "laravel", "ларавел*", "fiber", "api", "апи", "postgres*", "постгрес*", "redis", "редис*", "prisma", "призм*", "база данных", "database", "sql"],
    text: { en: "Backend: NestJS, Go with Fiber, Node.js, Laravel and REST APIs; data in PostgreSQL, Redis, Prisma and raw SQL.",
      ru: "Бэкенд: NestJS, Go на Fiber, Node.js, Laravel, REST API; данные — PostgreSQL, Redis, Prisma и чистый SQL." } },
  { id: "skills-ai", kind: "skills", topic: "skills", src: "src/portfolio.js (skills); resume.pdf",
    keys: ["ии", "ai", "нейросет*", "neural", "claude", "клод*", "gpt", "чатгпт", "chatgpt", "промпт*", "prompt", "распознаван*", "recognition", "озвучк*", "speech", "llm", "suniy intellekt", "генерац*", "generation"],
    text: { en: "AI: Claude, GPT, speech and image recognition, text-to-speech, image and video generation; his résumé adds multi-model orchestration, prompt design and AI-assisted development.",
      ru: "ИИ: Claude, GPT, распознавание речи и картинок, озвучка, генерация картинок и видео; в резюме ещё связка нескольких моделей, промпт-дизайн и разработка с ИИ." } },
  { id: "skills-realtime-infra", kind: "skills", topic: "skills", src: "src/portfolio.js (skills)",
    keys: ["реалтайм*", "realtime", "real-time", "websocket*", "вебсокет*", "livekit", "лайвкит*", "docker", "докер*", "nginx", "ci/cd", "ci", "девопс*", "devops", "интеграц*", "integration", "oauth", "платеж*", "payments", "telegram bot", "mini app", "мини апп*", "миниапп*"],
    text: { en: "Real time: WebSockets, Redis pub/sub, LiveKit voice. Infra: Docker, Hetzner, Nginx, Cloudflare R2, CI/CD. Integrations: Telegram bots and Mini Apps, payments, OAuth.",
      ru: "Реалтайм: WebSockets, Redis pub/sub, голос на LiveKit. Инфра: Docker, Hetzner, Nginx, Cloudflare R2, CI/CD. Интеграции: Telegram-боты и Mini Apps, платежи, OAuth." } },
  { id: "skills-mobile", kind: "skills", topic: "skills", src: "work/simple-site.mjs (SERVICES); github.com/ahksm (profile README)",
    keys: ["мобильн*", "mobile", "приложени*", "app", "ios", "android", "андроид*", "айос", "react native", "expo", "экспо", "swift", "свифт*", "ilova*"],
    text: { en: "Mobile: apps for iOS and Android with React Native and Expo; his GitHub profile also names Swift, and Vite and WebGL for the web.",
      ru: "Мобильная разработка: приложения для iOS и Android на React Native и Expo; в профиле GitHub он называет ещё Swift, а для веба — Vite и WebGL." } },
  { id: "skills-forge", kind: "island", topic: "forge", src: "src/features/forge.js; src/places.js (WARPS forge)",
    keys: ["кузниц*", "forge", "руд*", "ore", "зал навыков", "hall of skills", "добыва*", "mine an ore", "кирк*", "pickaxe", "/tp forge"],
    text: { en: "In the hall of skills in the cave there are eight ores, one for every group of his skills: hold the button to mine one and it shows that group; all eight give 'A full stack!'. A mined ore grows back in a minute. /tp forge.",
      ru: "В зале навыков в пещере восемь руд, по одной на каждую группу его навыков: держите кнопку, чтобы добыть, и откроется эта группа; все восемь — «Полный стак!». Добытая руда вырастает через минуту. /tp forge." } },
  { id: "services-1", kind: "skills", topic: "services", src: "work/simple-site.mjs (SERVICES)",
    keys: ["что может сделать", "чем может помочь", "what can he build", "what can he do", "услуг*", "services", "заказать", "order", "веб-приложени*", "web app", "crm", "срм", "erp", "ерп", "nima qila oladi"],
    text: { en: "What he can be hired for: a whole web application (the backend in NestJS, Go or Laravel with PostgreSQL, the interface in Next.js, React or Vue), and internal systems for a company: ERP, CRM, warehouse, routes, client bookings, payments, built around how the team works now.",
      ru: "Для чего его можно нанять: веб-приложение целиком (бэкенд на NestJS, Go или Laravel с PostgreSQL, интерфейс на Next.js, React или Vue) и внутренние системы компании: ERP, CRM, склад, маршруты, запись клиентов, оплата — под то, как команда работает сейчас." } },
  { id: "services-2", kind: "skills", topic: "services", src: "work/simple-site.mjs (SERVICES)",
    keys: ["что может сделать", "чем может помочь", "what can he build", "услуг*", "services", "бот*", "bot", "мини апп*", "mini app", "мобильн*", "mobile", "голосов*", "voice", "чат-бот*"],
    text: { en: "Also Telegram bots and Mini Apps on the same API as the site and the app, iOS and Android apps with React Native and Expo, AI inside a product (voice messages to text, replies to clients, an assistant in the app, image and video generation), and real-time chats and voice rooms.",
      ru: "А ещё Telegram-боты и Mini Apps на одном API с сайтом и приложением, приложения для iOS и Android на React Native и Expo, ИИ внутри продукта (расшифровка голосовых, ответы клиентам, ассистент в приложении, генерация картинок и видео) и чаты с голосовыми комнатами в реальном времени." } },

  // ---------------- Sorevis ----------------
  { id: "sorevis-what", kind: "project", lead: true, topic: "sorevis", src: "src/portfolio.js (projects: sorevis)",
    keys: [...SOREVIS, ...PROJECT, "услуг*", "services", "сантехник*", "plumber", "репетитор*", "tutor", "xizmat*"],
    text: { en: "Sorevis is akasymov's own product: a platform for any kind of service, from home visits (a plumber, an electrician) and online services (tutors, consultants) to group classes, subscriptions, project work with an estimate, and baked or handmade things to order.",
      ru: "Sorevis — его собственный продукт: платформа для любых услуг, от выезда на дом (сантехник, электрик) и онлайн-услуг (репетиторы, консультанты) до групповых занятий, абонементов, проектных работ со сметой и выпечки или вещей ручной работы на заказ." } },
  { id: "sorevis-for", kind: "project", topic: "sorevis", src: "src/portfolio.js (projects: sorevis; experience); sorevis.com/about",
    keys: [...SOREVIS, "для кого", "who is it for", "самозанят*", "self-employed", "мастер*", "salon", "салон*", "кабинет*", "dashboard", "приложени*", "app", "mini app"],
    text: { en: "Sorevis is for the self-employed and small service businesses: bookings, orders, clients, money and messages in one place. There is a web dashboard and a Telegram bot with a Mini App, and iOS and Android apps are being built, all on one API.",
      ru: "Sorevis — для самозанятых и небольших сервисных компаний: запись, заказы, клиенты, деньги и переписка в одном месте. Есть веб-кабинет и Telegram-бот с Mini App, приложения для iOS и Android в работе, всё на одном API." } },
  { id: "sorevis-ai", kind: "project", topic: "sorevis", src: "sorevis.com/ai (December 2026); src/portfolio.js (experience)", asOf: "2026-12-20",
    keys: [...SOREVIS, "ии", "ai", "ассистент*", "assistant", "голос*", "voice", "нейросет*", "yordamchi"],
    text: { en: "Sorevis has a voice assistant in the Mini App: it books, reschedules, finds clients and counts the takings, answers in the language you speak (Russian, Uzbek or English) and asks before it changes anything. akasymov designed how several AI models work together in it.",
      ru: "В Sorevis есть голосовой ассистент в мини-приложении: записывает, переносит, ищет клиентов и считает выручку, отвечает на языке, на котором с ним говорят (русский, узбекский или английский), и спрашивает подтверждение перед изменениями. Как в нём работают вместе несколько ИИ-моделей, продумал akasymov." } },
  { id: "sorevis-role", kind: "project", topic: "sorevis", src: "src/portfolio.js (projects: sorevis); resume.pdf",
    keys: [...SOREVIS, "его роль", "his role", "his part", "что он делал", "что делал", "архитектур*", "architecture", "финансов*", "financial"],
    text: { en: "In Sorevis he did the system design, the financial model and the code himself; on his résumé he is its Founder & Product Engineer.",
      ru: "В Sorevis архитектуру, финансовую модель и код он делал сам; в резюме он основатель и продуктовый инженер проекта." } },
  { id: "sorevis-name", kind: "project", topic: "sorevis", src: "src/features/presents.js; src/portfolio.js; sorevis.com/about",
    keys: [...SOREVIS, "название", "назван*", "переимен*", "rename", "что значит", "what does it mean", "означает", "meaning", "имя проекта"],
    text: { en: "Sorevis used to be called Orin, and he is renaming it now, so the old name still turns up here and there. sorevis.com says the name means 'place': a place in the specialist's schedule and a place where it is easy to book.",
      ru: "Раньше Sorevis назывался Orin, сейчас он его переименовывает, так что старое имя кое-где ещё попадается. На sorevis.com сказано, что название значит «место»: место в расписании мастера и место, где удобно записаться." } },
  { id: "sorevis-site", kind: "project", topic: "sorevis", src: "sorevis.com (home page, December 2026)", asOf: "2026-12-20",
    keys: [...SOREVIS, "запис*", "booking", "бронь", "брони*", "напоминан*", "reminder", "календар*", "calendar", "что умеет", "features", "функци*", "qr"],
    text: { en: "What sorevis.com offers today: online booking around the clock, reminders in Telegram 24 hours, 2 hours and 10 minutes before, a card for every client, cash and shifts, and a booking page with a QR code; double bookings cannot happen. In Russian and Uzbek.",
      ru: "Что есть на sorevis.com сейчас: онлайн-запись круглые сутки, напоминания в Telegram за 24 часа, 2 часа и 10 минут, карточка каждого клиента, касса и смены, страница записи с QR-кодом; двойная запись невозможна. На русском и узбекском." } },
  { id: "sorevis-terms", kind: "project", topic: "sorevis", src: "sorevis.com, sorevis.com/about (December 2026)", asOf: "2026-12-20",
    keys: [...SOREVIS, "комисси*", "commission", "бесплатн*", "free", "тариф*", "pricing", "запуск*", "launch", "подписк*", "subscription", "sorevis pro"],
    text: { en: "Sorevis takes 0% commission for clients the specialist found themselves and never holds their money; the first month of Sorevis Pro is free, no card needed. It is launching in Tashkent district by district and category by category.",
      ru: "Sorevis не берёт комиссию за клиентов, которых мастер нашёл сам, и не держит его деньги; первый месяц Sorevis Pro бесплатно, карта не нужна. Запускается в Ташкенте постепенно, по районам и категориям." } },
  { id: "sorevis-formats", kind: "project", topic: "sorevis", src: "sorevis.com/format (December 2026); src/portfolio.js", asOf: "2026-12-20",
    keys: [...SOREVIS, "формат*", "format", "выезд*", "visit", "онлайн", "online", "групп*", "group", "смет*", "estimate", "заказ к дате", "made to order"],
    text: { en: "Sorevis is built for six ways of working: the client comes to you, you go to the client, an online video meeting, a group at one time, a project with an estimate and stages, and an order made by a date; one service can run in several formats in one dashboard. On sorevis.com 'the client comes to you' is the format marked as working now.",
      ru: "Sorevis рассчитан на шесть форматов работы: клиент приходит к вам, вы едете к клиенту, онлайн-встреча по видео, группа в одно время, проект со сметой и этапами и заказ к дате; одна услуга может идти в нескольких форматах в одном кабинете. На sorevis.com «клиент приходит к вам» отмечен как работающий уже сейчас." } },
  { id: "sorevis-stack", kind: "project", topic: "sorevis", src: "src/portfolio.js (projects: sorevis, tags)",
    keys: [...SOREVIS, ...STACK],
    text: { en: "Sorevis is made with NestJS 11, PostgreSQL with PostGIS, Prisma, Redis and BullMQ, React 19, Next.js 16, React Native with Expo, a Telegram Mini App, Claude and ElevenLabs.",
      ru: "Sorevis сделан на NestJS 11, PostgreSQL с PostGIS, Prisma, Redis и BullMQ, React 19, Next.js 16, React Native с Expo, Telegram Mini App, Claude и ElevenLabs." } },
  { id: "sorevis-house", kind: "island", topic: "sorevis", src: "src/places.js (REGIONS); worker/people.js; src/features/stands.js",
    keys: [...SOREVIS, "дом sorevis", "парикмахер*", "barber*", "сантехник*", "plumber"],
    text: { en: "On the island the Sorevis house is an old barbershop. The plumber in front of it keeps his call-outs in Sorevis, and in its glass case tiny people give a lesson, hold a group class and fix a light.",
      ru: "На острове дом Sorevis — старая парикмахерская. Сантехник перед ним ведёт свои вызовы в Sorevis, а в витрине крошечные люди проводят урок, групповое занятие и чинят свет." } },

  // ---------------- Ayalito ERP ----------------
  { id: "ayalito-what", kind: "project", lead: true, topic: "ayalito", src: "src/portfolio.js (projects: ayalito)",
    keys: [...AYALITO, ...PROJECT, "erp", "ерп", "автомат*", "vending", "кофе*", "coffee", "kofe"],
    text: { en: "Ayalito ERP is one system for a network of coffee machines: the stock in every machine, the warehouse, routes, service and accounting. akasymov's part: product and ERP.",
      ru: "Ayalito ERP — одна система для сети кофейных автоматов: остатки в каждом автомате, склад, маршруты, сервис и бухгалтерия. Часть akasymov — продукт и ERP." } },
  { id: "ayalito-refill", kind: "project", topic: "ayalito", src: "src/portfolio.js (projects: ayalito); comment in src/portfolio.js",
    keys: [...AYALITO, "пополнен*", "refill", "маршрут*", "route", "qr", "партии", "партия", "lot", "возврат*", "return", "ремонт*", "repair", "ссылк*", "link"],
    text: { en: "He designed the whole refill process: what has run out, who goes where, what to pack at the warehouse, how cartridges are handed over by QR, and also lots, returns and repairs. The ERP itself is internal, so the only public link is the company's site, ayalito.com.",
      ru: "Он спроектировал весь путь пополнения: что закончилось, кто и куда едет, что собрать на складе, как картриджи передают по QR, а ещё партии, возвраты и ремонт. Сама ERP внутренняя, публичная ссылка только на сайт компании, ayalito.com." } },
  { id: "ayalito-company", kind: "project", topic: "ayalito", src: "ayalito.com (home page, December 2026)", asOf: "2026-12-20",
    keys: [...AYALITO, "кофе*", "coffee", "kofe", "qahva*", "напит*", "drink", "payme", "click", "оплат*", "pay", "точк*", "где купить"],
    text: { en: "AYALITO COFFEE is a network of coffee machines in Tashkent: fresh-roasted beans and real milk, six drinks, paid by QR through Payme, Click or Uzum, about 40 seconds a cup, more than ten points around the city, open 24/7.",
      ru: "AYALITO COFFEE — сеть кофейных аппаратов в Ташкенте: свежая обжарка и настоящее молоко, шесть напитков, оплата по QR через Payme, Click или Uzum, около 40 секунд на чашку, больше десяти точек по городу, круглосуточно." } },
  { id: "ayalito-menu", kind: "project", topic: "ayalito", src: "ayalito.com (menu, December 2026)", asOf: "2026-12-20",
    keys: [...AYALITO, "меню", "menu", "цена кофе", "сколько стоит кофе", "how much is a coffee", "price of coffee", "капучино", "cappuccino", "латте", "latte", "эспрессо", "espresso", "американо", "americano", "какао", "cocoa", "narxi"],
    text: { en: "The menu on ayalito.com: espresso 8,000 sum, americano 9,000, cappuccino 12,000, latte 13,000, flat white 14,000 and cocoa 10,000, the same at every point.",
      ru: "Меню на ayalito.com: эспрессо 8 000 сум, американо 9 000, капучино 12 000, латте 13 000, флэт уайт 14 000 и какао 10 000, во всех точках одинаково." } },
  { id: "ayalito-house", kind: "island", topic: "ayalito", src: "src/places.js (REGIONS); worker/people.js; src/features/stands.js",
    keys: [...AYALITO, "дом ayalito", "кофейн*", "coffee house", "бариста", "barista"],
    text: { en: "On the island the Ayalito house is a coffee house with a storeroom; the barista there looks after the machines and hands out cartridges. In its glass case a cup is drunk, a machine runs low and somebody drives over to refill it.",
      ru: "На острове дом Ayalito — кофейня со складом; бариста там следит за автоматами и выдаёт картриджи. В витрине кто-то пьёт кофе, автомат пустеет, и к нему едут пополнять." } },

  // ---------------- Genesis ----------------
  { id: "genesis-what", kind: "project", lead: true, topic: "genesis", src: "src/portfolio.js (projects: genesis)",
    keys: [...GENESIS, ...PROJECT, "симуляц*", "simulation", "simulyatsiya*", "с нуля", "from scratch", "ягод*", "berry"],
    text: { en: "Genesis is akasymov's own open-source simulation where people start from scratch: nobody tells them which berry is poisonous, where the water is or how to make a fire; they know only what they have seen, tried or picked up from others.",
      ru: "Genesis — его собственная симуляция с открытым кодом, где люди начинают с нуля: никто не скажет им, какая ягода ядовитая, где вода и как развести огонь; они знают только то, что сами увидели, попробовали или переняли у других." } },
  { id: "genesis-life", kind: "project", topic: "genesis", src: "src/portfolio.js (projects: genesis); github.com/ahksm/genesis (README)",
    keys: [...GENESIS, "умира*", "die", "death", "смерт*", "дети", "children", "болез*", "disease", "language model", "нейросет*", "языков* модел*", "почему умер", "why did he die"],
    text: { en: "In Genesis people fall ill, find a partner, raise children and die, and for every death you can ask 'Why?' and get the chain of causes. There are no language models inside.",
      ru: "В Genesis люди болеют, находят пару, растят детей и умирают, а про каждую смерть можно спросить «Почему?» и увидеть цепочку причин. Языковых моделей внутри нет." } },
  { id: "genesis-tech", kind: "project", topic: "genesis", src: "src/portfolio.js (projects: genesis); github.com/ahksm/genesis (README)",
    keys: [...GENESIS, ...STACK, "rust", "seed", "детерминир*", "deterministic", "github", "гитхаб*", "открыт*", "open source"],
    text: { en: "He writes the Genesis core in Rust; the same seed always gives the same history, bit for bit, on any computer. The code is open: github.com/ahksm/genesis (also TypeScript and WebGL for the browser view).",
      ru: "Ядро Genesis он пишет на Rust; один и тот же сид всегда даёт одну и ту же историю, бит в бит, на любом компьютере. Код открыт: github.com/ahksm/genesis (для просмотра в браузере ещё TypeScript и WebGL)." } },
  { id: "genesis-plan", kind: "project", topic: "genesis", src: "src/portfolio.js (projects: genesis); github.com/ahksm/genesis (README)",
    keys: [...GENESIS, "план*", "plan", "земл*", "earth", "1:1", "омо", "omo", "африк*", "africa", "будущ*", "future", "цель", "goal"],
    text: { en: "The plan for Genesis is the whole Earth at 1:1, opening up as its people explore it, starting where modern humans appeared, by the Omo River in East Africa. He says himself that it's still a long way off.",
      ru: "В планах у Genesis вся Земля в масштабе 1:1: мир открывается по мере того, как люди его исследуют, начиная с берега реки Омо в Восточной Африке, где появился современный человек. Он сам говорит, что до этого ещё далеко." } },
  { id: "genesis-works", kind: "project", topic: "genesis", src: "github.com/ahksm/genesis (README, December 2026)", asOf: "2026-12-20",
    keys: [...GENESIS, "что уже работает", "статус", "status", "растени*", "plants", "what already works"],
    text: { en: "What already works in Genesis: a world without an edge, weather and seasons, ten plant species (some poisonous), diseases and immunity, pairs, births and a family tree, and a pixel-art view in the browser with a 'Why?' button. By default a world year passes in one real day.",
      ru: "Что в Genesis уже работает: мир без края, погода и времена года, десять видов растений (есть ядовитые), болезни и иммунитет, пары, роды и родословная, пиксельный вид в браузере с кнопкой «Почему?». По умолчанию год мира проходит за один настоящий день." } },
  { id: "genesis-why", kind: "project", topic: "genesis", src: "github.com/ahksm/genesis (README)",
    keys: [...GENESIS, "наук*", "science", "исследован*", "research", "зачем genesis", "why genesis"],
    text: { en: "The question behind Genesis: which human things arise on their own, from the body, the environment and experience, like care for children, words, tools, fire and farming, and which are chance. Since a history can be replayed and changed in one cause, it can be tested like a lab experiment.",
      ru: "Вопрос, ради которого сделан Genesis: что из человеческого возникает само — из тела, среды и опыта, вроде заботы о детях, слов, орудий, огня и земледелия, — а что случайность. Историю можно переиграть, поменяв одну причину, и проверить, как опыт в лаборатории." } },
  { id: "genesis-island", kind: "island", topic: "genesis", src: "src/features/genesis.js; src/places.js (REGIONS); worker/people.js",
    keys: [...GENESIS, "купол*", "dome", "обсерватор*", "observatory", "саванн*", "savanna", "смотрител*", "watcher", "телескоп*"],
    text: { en: "On the island Genesis is an observatory over a small savanna under a glass dome: a lamp makes a day of about a minute, tiny people drink, look for berries and sleep in a cave, and the watcher never helps them.",
      ru: "На острове Genesis — обсерватория над маленькой саванной под стеклянным куполом: лампа делает день примерно в минуту, крошечные люди пьют, ищут ягоды и спят в пещере, а смотритель никогда им не помогает." } },

  // ---------------- Anilay ----------------
  { id: "anilay-what", kind: "project", lead: true, topic: "anilay", src: "src/portfolio.js (projects: anilay)",
    keys: [...ANILAY, ...PROJECT, "аниме", "anime", "сообществ*", "community", "дискорд*", "discord", "team", "командн*"],
    text: { en: "Anilay is an anime community: search, a watch list, chat and voice rooms like in Discord. It's a team project: akasymov wrote the Go backend and part of the Next.js frontend.",
      ru: "Anilay — сообщество любителей аниме: поиск, список просмотренного, чат и голосовые комнаты, как в Discord. Проект командный: akasymov писал бэкенд на Go и часть фронтенда на Next.js." } },
  { id: "anilay-chat", kind: "project", topic: "anilay", src: "src/portfolio.js (projects: anilay); src/features/presents.js",
    keys: [...ANILAY, "чат*", "chat", "websocket*", "вебсокет*", "livekit", "голосов*", "voice", "монет*", "coins", "награ*", "reward", "orm", "деплой*", "deploy"],
    text: { en: "In Anilay he built the real-time chat from scratch, in Go, with a WebSocket hub and Redis pub/sub, and it survives deploys. He also set up their own LiveKit voice server, made the coins and rewards, and wrote the SQL without an ORM.",
      ru: "В Anilay он с нуля написал на Go чат в реальном времени: WebSocket-хаб и Redis pub/sub, при деплоях не отваливается. Ещё поднял свой голосовой сервер на LiveKit, сделал монеты и награды и писал SQL без ORM." } },
  { id: "anilay-stack", kind: "project", topic: "anilay", src: "src/portfolio.js (projects: anilay, tags)",
    keys: [...ANILAY, ...STACK],
    text: { en: "Anilay is made with Go and Fiber, PostgreSQL with raw SQL, Redis, LiveKit, WebSockets and Next.js.",
      ru: "Anilay сделан на Go и Fiber, PostgreSQL с чистым SQL, Redis, LiveKit, WebSockets и Next.js." } },
  { id: "anilay-site", kind: "project", topic: "anilay", src: "anilay.com → anilay.uz (home page, December 2026)", asOf: "2026-12-20",
    keys: [...ANILAY, "смотреть", "watch", "озвучк*", "dub", "бесплатн*", "free", "anilay.uz", "смотреть аниме", "watch anime"],
    text: { en: "anilay.com now leads to anilay.uz: anime online for free with Russian voiceovers, a big catalogue, new episodes of ongoing shows, several voiceovers to choose from and watching together with friends.",
      ru: "anilay.com сейчас ведёт на anilay.uz: аниме онлайн бесплатно с русской озвучкой, большой каталог, новые серии онгоингов, несколько озвучек на выбор и совместный просмотр с друзьями." } },
  { id: "anilay-house", kind: "island", topic: "anilay", src: "src/places.js (REGIONS); src/features/where.js; worker/people.js",
    keys: [...ANILAY, "дом anilay", "аниме-клуб*", "anime club", "сцен*", "stage", "библиотекар*", "librarian", "спойлер*", "spoiler"],
    text: { en: "On the island the Anilay house is an anime club with a stage in the northern quarter; a drum there changes the scene on the stage, and the librarian hates spoilers.",
      ru: "На острове дом Anilay — аниме-клуб со сценой в северном квартале; барабан там меняет декорации на сцене, а библиотекарь терпеть не может спойлеры." } },

  // ---------------- Montix ----------------
  { id: "montix-what", kind: "project", lead: true, topic: "montix", src: "src/portfolio.js (projects: montix)",
    keys: [...MONTIX, ...PROJECT, "картин*", "picture", "image", "изображен*", "видео", "video", "генерац*", "generat*", "шаблон*", "template", "rasm*"],
    text: { en: "Montix (montix.ai) is a service where AI makes images and videos, with a template marketplace, credits and subscriptions.",
      ru: "Montix (montix.ai) — сервис, где ИИ делает картинки и видео: есть маркетплейс шаблонов, кредиты и подписки." } },
  { id: "montix-role", kind: "project", topic: "montix", src: "src/portfolio.js (projects: montix); resume.pdf",
    keys: [...MONTIX, "его роль", "his part", "his role", "что он делал", "что делал", "фронтенд*", "frontend", "админк*", "admin", "оплат*", "payment", "партнер*", "partner"],
    text: { en: "On Montix akasymov worked on the frontend: the studio, payments, the partner program and the admin panel; after him a colleague carried the frontend on. His résumé calls it a 19-route frontend.",
      ru: "В Montix akasymov делал фронтенд: студию, оплату, партнёрскую программу и админку; после него фронтенд развивал коллега. В резюме это фронтенд на 19 страниц-маршрутов." } },
  { id: "montix-stack", kind: "project", topic: "montix", src: "src/portfolio.js (projects: montix, tags)",
    keys: [...MONTIX, ...STACK, "fal", "дизайн*", "design", "золот*", "gold", "черн*", "black"],
    text: { en: "Montix is made with Next.js 16, React 19, TypeScript, Tailwind 4 and Framer Motion; images and videos are generated through fal.ai, and the design is black and gold.",
      ru: "Montix сделан на Next.js 16, React 19, TypeScript, Tailwind 4 и Framer Motion; генерация идёт через fal.ai, дизайн чёрный с золотом." } },
  { id: "montix-gallery", kind: "island", topic: "montix", src: "README.md (The Montix pictures); src/places.js (WARPS montix, REGIONS); worker/people.js",
    keys: [...MONTIX, "нарисуй*", "нарисовать", "draw", "рисова*", "картин*", "picture", "галере*", "gallery", "кафедр*", "lectern", "гравюр*", "print", "rasm*", "/tp montix"],
    text: { en: "In the Montix house, a print studio, a visitor writes at the lectern before the altar what to draw, an AI draws it and the picture develops on the wall with the request and the nick. The newest hang on the north-east wall, the most liked over the painted screens: /tp montix.",
      ru: "В доме Montix, студии гравюр, посетитель пишет на кафедре перед алтарём, что нарисовать, ИИ рисует, и картина проявляется на стене с подписью и ником. Новые висят на северо-восточной стене, самые залайканные — над расписными ширмами: /tp montix." } },
  { id: "montix-living", kind: "island", topic: "montix", src: "worker/people.js (montix more); README.md (The Montix pictures)",
    keys: [...MONTIX, "живые картины", "living picture", "видео", "video", "лайк*", "откровен*", "nsfw", "18", "сколько картин", "лимит*", "limit", "liked"],
    text: { en: "The island's pictures are 'living pictures': they drift slowly with snow or light, but they are not videos; real videos are made on the Montix site. Explicit ones are drawn only while the owner's computer is on and hang only in the 18+ tab of the gallery; each player gets only a few pictures a day.",
      ru: "Картины на острове — «живые картины»: они медленно плывут, со снегом или светом, но это не видео; настоящие видео делают на сайте Montix. Откровенное рисуется, только когда включён компьютер хозяина, и висит лишь во вкладке 18+ галереи; в день на игрока — всего несколько картин." } },

  // ---------------- IronLab ----------------
  { id: "ironlab-what", kind: "project", lead: true, topic: "ironlab", src: "src/portfolio.js (projects: ironlab)",
    keys: [...IRONLAB, ...PROJECT, "агентств*", "agency", "crm", "срм", "solo", "в одиночку", "alone"],
    text: { en: "IronLab (ironlab.uz) is a system akasymov built alone for a digital agency: the site, a client portal, a CRM with an admin panel, a Telegram bot and a Mini App, all on one API.",
      ru: "IronLab (ironlab.uz) — система, которую akasymov сделал в одиночку для диджитал-агентства: сайт, личный кабинет клиента, CRM с админкой, Telegram-бот и Mini App, всё на одном API." } },
  { id: "ironlab-features", kind: "project", topic: "ironlab", src: "src/portfolio.js (projects: ironlab)",
    keys: [...IRONLAB, "созвон*", "calls", "zoom", "зум", "meet", "time zone", "пароль", "password", "переписк*", "conversation", "что умеет", "features", "часов* пояс*"],
    text: { en: "In IronLab messages from the site and from Telegram end up in one conversation, calls are scheduled across time zones with the Zoom and Meet links made automatically, and the Mini App needs no password.",
      ru: "В IronLab сообщения с сайта и из Telegram попадают в одну переписку, созвоны ставятся с учётом часовых поясов, ссылки на Zoom и Meet создаются сами, а в Mini App входят без пароля." } },
  { id: "ironlab-stack", kind: "project", topic: "ironlab", src: "src/portfolio.js (projects: ironlab, tags); ironlab.uz (December 2026)",
    keys: [...IRONLAB, ...STACK, "aiogram"],
    text: { en: "IronLab is made with Next.js 14, NestJS, Prisma, PostgreSQL, aiogram, Zoom and Meet, and Three.js. The agency itself presents itself on ironlab.uz as a Tashkent studio for custom websites, apps and digital products.",
      ru: "IronLab сделан на Next.js 14, NestJS, Prisma, PostgreSQL, aiogram, Zoom и Meet и Three.js. Само агентство на ironlab.uz представляется ташкентской студией сайтов, приложений и цифровых продуктов." } },
  { id: "ironlab-house", kind: "island", topic: "ironlab", src: "src/places.js (REGIONS); worker/people.js; src/features/stands.js",
    keys: [...IRONLAB, "дом ironlab", "додзе", "dojo", "кузнец*", "blacksmith", "smith", "подвал*", "cellar"],
    text: { en: "On the island the IronLab house is a dojo in the cellar; the blacksmith there forges sites, CRMs and bots. In its glass case letters come from two sides into one conversation.",
      ru: "На острове дом IronLab — додзё в подвале; кузнец там куёт сайты, CRM и ботов. В витрине письма с двух сторон сходятся в одну переписку." } },

  // ---------------- smari ----------------
  { id: "smari-what", kind: "project", lead: true, topic: "smari", src: "src/portfolio.js (projects: smari)",
    keys: [...SMARI, ...PROJECT, "бот*", "bot", "скача*", "download", "видео", "video", "тикток*", "tiktok", "ютуб*", "youtube", "инстаграм*", "instagram", "yuklab*"],
    text: { en: "smari is akasymov's own free Telegram bot, @skachayagent: send it a link from YouTube, TikTok, Instagram, VK or hundreds of other sites, and it sends back the video, the music or the photos.",
      ru: "smari — его собственный бесплатный бот в Telegram, @skachayagent: кидаете ссылку с YouTube, TikTok, Instagram, VK или ещё сотен сайтов — бот присылает видео, музыку или фото." } },
  { id: "smari-how", kind: "project", topic: "smari", src: "src/portfolio.js (projects: smari)",
    keys: [...SMARI, "как пользоваться", "how to use", "гиф*", "gif", "1080", "аудио", "audio", "песн*", "song", "голосов*", "voice", "перевод*", "translate", "шазам*", "shazam"],
    text: { en: "After the link you can tell smari what you need: '1080', 'audio', '0:05-0:12 as a gif'. It also names a song, turns voice messages into text and translates, and it works in any chat: type @skachayagent and the link.",
      ru: "После ссылки smari можно дописать, что нужно: «1080», «музон», «0:05-0:12 гифкой». Ещё он узнаёт песню, расшифровывает голосовые и переводит, и работает в любом чате: пишете @skachayagent и ссылку." } },
  { id: "smari-more", kind: "project", topic: "smari", src: "worker/people.js (smari more); t.me/skachayagent (December 2026)",
    keys: [...SMARI, "бесплатн*", "free", "лимит*", "limit", "премиум*", "premium", "звезд*", "stars", "вотермарк*", "watermark", "групп*", "group"],
    text: { en: "smari is free; heavy things have limits, and a premium paid in Telegram stars raises them. It washes off TikTok-style watermarks and works in groups too; its Telegram bio says it downloads videos, music and photos from everywhere, with Shazam, translation and pictures right there.",
      ru: "smari бесплатный; на тяжёлое есть лимиты, премиум за звёзды Telegram их поднимает. Отмывает вотермарки TikTok и похожих и работает в группах; в описании бота: «качаю видосы, музыку и фотки отовсюду, шазам, перевод и картинки — тут же»." } },
  { id: "smari-stack", kind: "project", topic: "smari", src: "src/portfolio.js (projects: smari, tags)",
    keys: [...SMARI, ...STACK, "whisper", "yt-dlp", "ffmpeg", "aiogram"],
    text: { en: "smari is made with Python, aiogram, yt-dlp, FFmpeg, Whisper and the Telegram Bot API.",
      ru: "smari сделан на Python, aiogram, yt-dlp, FFmpeg, Whisper и Telegram Bot API." } },
  { id: "smari-stall", kind: "island", topic: "smari", src: "src/features/smari.js; src/places.js (REGIONS); worker/people.js",
    keys: [...SMARI, "рыбак*", "fisherman", "удочк*", "fishing", "рыбалк*", "лавк*", "stall", "кадк*", "tub"],
    text: { en: "smari's stall is on the winter square: a fisherman and a tub with a fishing rod. Click the tub and something jumps out of the water: a picture, a disc, a clock, sometimes just a fish.",
      ru: "Лавка smari стоит на зимней площади: рыбак и кадка с удочкой. Нажмите на кадку — и из воды что-нибудь выпрыгнет: картинка, пластинка, часы, а иногда просто рыба." } },

  // ---------------- Kartext ----------------
  { id: "kartext-what", kind: "project", lead: true, topic: "kartext", src: "src/portfolio.js (projects: kartext)",
    keys: [...KARTEXT, ...PROJECT, "маркетплейс*", "marketplace", "marketpleys", "продав*", "seller", "карточк*", "listing", "фото товара", "товар*"],
    text: { en: "Kartext is akasymov's solo project, now on hold: an AI helper for sellers on Uzum, the largest marketplace in Uzbekistan. You send one photo of a product and get a finished listing: title, attributes, category and description.",
      ru: "Kartext — его проект в одиночку, сейчас на паузе: ИИ-помощник для продавцов на Uzum, самом большом маркетплейсе Узбекистана. Присылаете одно фото товара и получаете готовую карточку: название, характеристики, категорию и описание." } },
  { id: "kartext-more", kind: "project", topic: "kartext", src: "src/portfolio.js (projects: kartext); resume.pdf",
    keys: [...KARTEXT, "пауз*", "paused", "on hold", "заморож*", "xlsm", "реверс*", "reverse", "аналитик*", "analytics", "uzum pay", "почему пауза", "why paused"],
    text: { en: "Kartext also had analytics and payment through Uzum Pay, and for the import he reverse-engineered the XLSM format himself. He worked on it from March to June 2026; now it is paused, so there is no link to it.",
      ru: "В Kartext были ещё аналитика и оплата через Uzum Pay, а формат XLSM для импорта он разбирал сам, реверс-инжинирингом. Делал его с марта по июнь 2026 года; сейчас проект на паузе, поэтому ссылки нет." } },
  { id: "kartext-stack", kind: "project", topic: "kartext", src: "src/portfolio.js (projects: kartext, tags)",
    keys: [...KARTEXT, ...STACK, "мультимодал*", "multimodal"],
    text: { en: "Kartext was made with Python, Next.js 15, a Telegram Mini App, multimodal AI, Uzum Pay, PostgreSQL and Docker on Hetzner.",
      ru: "Kartext сделан на Python, Next.js 15, Telegram Mini App, мультимодальном ИИ, Uzum Pay, PostgreSQL и Docker на Hetzner." } },
  { id: "kartext-house", kind: "island", topic: "kartext", src: "src/places.js (REGIONS); worker/people.js",
    keys: [...KARTEXT, "дом kartext", "лавк*", "shop", "закрыт*", "closed", "спит", "sleep", "продав*", "seller"],
    text: { en: "On the island the Kartext shop is closed and its seller dozes in front of it, because the project is on hold.",
      ru: "На острове лавка Kartext закрыта, а её продавец дремлет у входа: проект на паузе." } },

  // ---------------- the free house ----------------
  { id: "yours-house", kind: "island", topic: "yours", src: "worker/people.js (yours); src/places.js (REGIONS); src/features/tour.js",
    keys: ["свободн* дом*", "free house", "пустой дом", "риелтор*", "realtor", "чайн*", "tea room", "мой проект", "my project", "занять", "bosh uy"],
    text: { en: "One house on the plaza is free: a tea room kept for a visitor's own project, should they want akasymov to build one. The realtor looks after it; whether, when and for how much only akasymov can say: /hire.",
      ru: "Один дом на площади свободен: чайная комната под проект посетителя, если тот захочет, чтобы akasymov его сделал. За домом смотрит риелтор; возьмётся ли, когда и за сколько — скажет только akasymov: /hire." } },

  // ---------------- public repositories not on the portfolio (side) ----------------
  { id: "gh-profile", kind: "contact", topic: "github", src: "github.com/ahksm (profile, December 2026)", asOf: "2026-12-20",
    keys: ["github", "гитхаб*", "гит", "git", "репозитор*", "repo", "ahksm", "профиль", "profile", "open source", "открытый код"],
    text: { en: "His GitHub is ahksm (github.com/ahksm), there since July 2022, with about two dozen public repositories; the profile page is drawn like a Minecraft world and links this island, Sorevis and Telegram.",
      ru: "Его GitHub — ahksm (github.com/ahksm), там с июля 2022 года, около двух десятков публичных репозиториев; страница профиля нарисована как мир Minecraft и ведёт на этот остров, Sorevis и Telegram." } },
  { id: "gh-first", kind: "side", side: true, topic: "github", src: "github.com/ahksm (public repositories)",
    keys: ["первый сайт", "first site", "первый проект", "first project", "начинал*", "started", "vue-cinema", "лендинг*", "landing", "старые проекты", "old projects", "2022"],
    text: { en: "His first public repo, from July 2022, is vue-cinema, described as 'My first landing site'; small landing pages on GitHub Pages followed (Tivo, Astro-Motion, Ocean-Vibes) and a Vue app, Github-finder.",
      ru: "Его первый публичный репозиторий, июль 2022 года, — vue-cinema с подписью «My first landing site»; потом были маленькие лендинги на GitHub Pages (Tivo, Astro-Motion, Ocean-Vibes) и приложение на Vue, Github-finder." } },
  { id: "gh-laravel", kind: "side", side: true, topic: "github", src: "github.com/ahksm (public repositories)",
    keys: ["laravel", "ларавел*", "php", "пхп", "statamic", "2023", "старые проекты", "old projects"],
    text: { en: "In 2023 he put several Laravel projects on GitHub (Sixteen-Clothing, grayton, Wave-Graphics-Laravel, amoIntegration) and a blog on Statamic, Clean-Blog.",
      ru: "В 2023 году он выложил на GitHub несколько проектов на Laravel (Sixteen-Clothing, grayton, Wave-Graphics-Laravel, amoIntegration) и блог на Statamic, Clean-Blog." } },
  { id: "gh-invitebloom", kind: "project", topic: "invitebloom", lead: true, src: "src/portfolio.js; github.com/ahksm/invitation (README); invitebloom.tech (December 2026)",
    keys: ["invitebloom", "инвайтблум", "invitation", "приглашен*", "invite", "свадьб*", "wedding", "taklifnoma*"],
    text: { en: "InviteBloom (invitebloom.tech) is his own product, he built it full-stack: online invitations to a wedding, a birthday or any party, one link for Telegram and WhatsApp, guests' answers in one list, personal invitations with the guest's name. 60 designs: 12 events in 5 styles. The code is public: github.com/ahksm/invitation.",
      ru: "InviteBloom (invitebloom.tech) — его собственный продукт, сделал full-stack: онлайн-приглашения на свадьбу, день рождения или любой праздник, одна ссылка для Telegram и WhatsApp, ответы гостей в одном списке, персональные приглашения с именем гостя. 60 дизайнов: 12 событий в 5 стилях. Код открытый: github.com/ahksm/invitation." } },
  { id: "gh-invitebloom-stack", kind: "project", topic: "invitebloom", src: "src/portfolio.js; github.com/ahksm/invitation (README)",
    keys: ["invitebloom", "инвайтблум", "invitation", "приглашен*", "fastify", "drizzle", "grammy", "multicard", "eskiz"],
    text: { en: "InviteBloom is made with Node.js 22, TypeScript, Fastify, PostgreSQL with Drizzle, Redis and grammY for the bot, with a Telegram mini app, payment through Multicard and SMS through Eskiz, in Russian, Uzbek and English.",
      ru: "InviteBloom сделан на Node.js 22, TypeScript, Fastify, PostgreSQL с Drizzle, Redis и grammY для бота; есть мини-приложение в Telegram, оплата через Multicard и SMS через Eskiz, на русском, узбекском и английском." } },
  { id: "gh-youtube", kind: "side", side: true, topic: "github", src: "github.com/ahksm/ultra-max-quality-youtube-download-bot (README)",
    keys: ["youtube", "ютуб*", "скача*", "download", "downloader", "качество", "quality", "exe", "windows"],
    text: { en: "On his GitHub there is also a small app that downloads YouTube videos at the best quality, best video plus best audio in one MP4: a one-file Windows program, or Python from the source, with an audio-only MP3 mode.",
      ru: "Ещё у него на GitHub есть маленькая программа, которая качает видео с YouTube в лучшем качестве, лучшее видео плюс лучший звук в одном MP4: один файл для Windows или Python из исходников, есть режим только MP3." } },
  { id: "gh-renamer", kind: "side", side: true, topic: "github", src: "github.com/ahksm/Renamer (README)",
    keys: ["renamer", "ренеймер*", "переимен*", "rename", "конверт*", "convert", "файл*", "file", "zip"],
    text: { en: "Renamer, on his GitHub, is a Telegram bot that renames files and really converts them: images, PDF, office documents, spreadsheets, slides, audio and video; send a ZIP and a pattern to rename a whole batch.",
      ru: "Renamer у него на GitHub — Telegram-бот, который переименовывает файлы и по-настоящему их конвертирует: картинки, PDF, документы, таблицы, презентации, аудио и видео; можно прислать ZIP и шаблон и переименовать всё разом." } },
  { id: "gh-grinch", kind: "side", side: true, topic: "github", src: "github.com/ahksm/Grinch-Bot (README)",
    keys: ["гринч*", "grinch", "тайный санта", "тайного санты", "secret santa", "квест*", "quest"],
    text: { en: "Grinch-Bot (December 2025) is his Telegram quest bot 'The Grinch stole Secret Santa': five tasks, each proved with a video or a photo, the bot scolds whoever sends plain text, and at the end it tells where the present is hidden.",
      ru: "Grinch-Bot (декабрь 2025) — его квест-бот в Telegram «Гринч украл тайного Санту»: пять заданий, каждое подтверждаешь видео или фото, за текст бот ругается, а в конце говорит, где спрятан подарок." } },
  { id: "gh-credit", kind: "side", side: true, topic: "github", src: "github.com/ahksm/proyektnaya-rabota (README)",
    keys: ["кредит*", "credit", "калькулятор*", "calculator", "банк*", "bank", "mongodb", "express", "проектная работа"],
    text: { en: "proyektnaya-rabota (January 2026) on his GitHub is a credit calculator web app for banking: annuity and differentiated payments, a payment schedule, clients and loans, on Node.js, Express, MongoDB and EJS.",
      ru: "proyektnaya-rabota (январь 2026) у него на GitHub — веб-приложение «Кредитный калькулятор» для банков: аннуитетные и дифференцированные платежи, график платежей, клиенты и кредиты, на Node.js, Express, MongoDB и EJS." } },
  { id: "gh-house", kind: "side", side: true, topic: "github", src: "github.com/ahksm/House-of-systems (README)",
    keys: ["house of systems", "книг*", "book", "дом систем", "философи*", "philosophy", "thinking"],
    text: { en: "House-of-systems on his GitHub is a draft book 'about how one person builds systems, and a house you can walk through that proves it', with the motto 'Thinking is the product. Projects are the evidence.' Nothing in it is final.",
      ru: "House-of-systems у него на GitHub — черновик книги «о том, как один человек строит системы, и дом, по которому можно пройти и убедиться», с девизом «Мышление — это продукт. Проекты — доказательства». Пока ничего окончательного." } },
  { id: "gh-portfolio", kind: "side", side: true, topic: "github", src: "github.com/ahksm/portfolio (README)",
    keys: ["старая версия", "old version", "первая версия", "first version", "летающие острова", "floating islands", "незер*", "nether", "рычаг*", "lever", "исходник*", "source code", "код сайта", "site code"],
    text: { en: "His public repo 'portfolio' is an early version of a voxel portfolio: floating sky islands with lecterns, a nether portal and a lever that opens a secret vault.",
      ru: "Его публичный репозиторий «portfolio» — ранняя версия воксельного портфолио: летающие острова с кафедрами, портал в незер и рычаг, открывающий тайное хранилище." } },
  { id: "gh-activity", kind: "work", topic: "github", src: "assets/github.json (snapshot of public activity, 16 December 2026)", asOf: "2026-12-16",
    keys: ["коммит*", "commit", "активност*", "activity", "latest", "recent", "что нового", "what's new", "пушит*", "последние коммиты", "latest commits"],
    text: { en: "Lately most of his public commits go to Genesis, for example 'Animals step 2: seasonal populations in the lab'; /git log shows the newest ones.",
      ru: "В последнее время большинство его публичных коммитов — в Genesis, например «Animals step 2: seasonal populations in the lab»; свежие показывает /git log." } },

  // ---------------- tastes: watchlist and playlist ----------------
  { id: "watch-what", kind: "taste", topic: "watchlist", src: "data/watchlist.json; src/features/watchlist.js", asOf: "2026-12-20",
    keys: ["вотчлист*", "watchlist", "смотрит", "смотрел", "watch", "аниме", "anime", "сериал*", "series", "фильм*", "film", "movie", "кино", "kino", "ko'r*", "korish*", "kordim", "koryap*"],
    text: { en: "His watchlist has more than 120 titles, mostly anime plus series and films: what he has watched, is watching and plans to watch. It's in the cinema between the Montix and Anilay houses and in /watchlist.",
      ru: "В его вотчлисте больше 120 тайтлов, в основном аниме, а ещё сериалы и фильмы: что посмотрел, что смотрит и что в планах. Он в кинозале между домами Montix и Anilay и в /watchlist." } },
  { id: "watch-now", kind: "taste", topic: "watchlist", src: "data/watchlist.json (status watching)", asOf: "2026-12-20",
    keys: ["сейчас смотрит", "что смотрит", "watching now", "what is he watching", "смотрит", "watching", "текущ*", "hozir"],
    watching: ["Sonny Boy", "Renegade Immortal", "The Sopranos", "Mushoku Tensei: Jobless Reincarnation", "Bleach", "Darling in the Franxx", "Suits"],
    text: { en: "What he is watching now: Sonny Boy, Renegade Immortal, The Sopranos, Mushoku Tensei, Bleach, Darling in the Franxx and Suits.",
      ru: "Сейчас он смотрит «Сонни Боя», «Противостояние святого», «Клан Сопрано», «Реинкарнацию безработного», «Блич», «Милого во Франксе» и «Форс-мажоры»." } },
  { id: "watch-anime", kind: "taste", topic: "watchlist", src: "data/watchlist.json (status watched)", asOf: "2026-12-20",
    keys: ["аниме", "anime", "посмотрел", "смотрел", "watched", "любим*", "favorite", "favourite", "советует", "recommend", "посоветуй", "атака титанов", "attack on titan", "тетрадь смерти", "death note"],
    text: { en: "Anime he has watched include Attack on Titan, Death Note, Code Geass, Vinland Saga, Chainsaw Man, Jujutsu Kaisen, Hunter x Hunter, Demon Slayer, Solo Leveling, Spy x Family and Your Name.",
      ru: "Из аниме он посмотрел, например, «Атаку титанов», «Тетрадь смерти», «Код Гиас», «Сагу о Винланде», «Человека-бензопилу», «Магическую битву», «Охотника х Охотника», «Клинок, рассекающий демонов», «Поднятие уровня в одиночку», «Семью шпиона» и «Твоё имя»." } },
  { id: "watch-anime-more", kind: "taste", topic: "watchlist", src: "data/watchlist.json (status watched)", asOf: "2026-12-20",
    keys: ["аниме", "anime", "посмотрел", "watched", "коносуба", "konosuba", "sword art", "мастера меча", "синкай", "shinkai", "suzume", "судзумэ"],
    text: { en: "Also watched: KonoSuba, Sword Art Online, Erased, No Game No Life, Akame ga Kill!, Grand Blue, The Rising of the Shield Hero, Food Wars!, My Dress-Up Darling, 5 Centimeters per Second and Suzume.",
      ru: "Ещё посмотрел «Этот замечательный мир!», «Мастеров меча онлайн», «Город, в котором меня нет», «Нет игры — нет жизни», «Убийцу Акамэ!», «Необъятный океан», «Восхождение героя щита», «Повара-бойца Сому», «Эту фарфоровую куклу», «Пять сантиметров в секунду» и «Судзумэ»." } },
  { id: "watch-films", kind: "taste", topic: "watchlist", src: "data/watchlist.json (films and series)", asOf: "2026-12-20",
    keys: ["фильм*", "film", "movie", "сериал*", "series", "кино", "kino", "игра престолов", "game of thrones", "властелин", "lord of the rings", "очень странные", "stranger things"],
    text: { en: "Films and series he has watched include The Lord of the Rings and The Hobbit, Game of Thrones, House of the Dragon, Stranger Things, Gen V, Rush, F1, The Gentlemen, Exit 8, Zootopia 2 and Avatar: Fire and Ash.",
      ru: "Из фильмов и сериалов он посмотрел, например, «Властелина колец» и «Хоббита», «Игру престолов», «Дом дракона», «Очень странные дела», «Поколение „Ви“», «Гонку», «Формулу 1», «Джентльменов», «Выход 8», «Зверополис 2» и «Аватар: Пламя и пепел»." } },
  { id: "watch-planned", kind: "taste", topic: "watchlist", src: "data/watchlist.json (status planned)", asOf: "2026-12-20",
    keys: ["в планах", "planned", "собирается", "plan to watch", "хочет посмотреть", "want to watch", "евангелион", "evangelion", "берсерк", "berserk", "фрирен", "frieren"],
    text: { en: "On his 'planned' list are some sixty anime, among them Neon Genesis Evangelion, Steins;Gate, Monster, Berserk, Frieren season 2, JoJo's Bizarre Adventure, Bocchi the Rock!, A Silent Voice and Cyberpunk: Edgerunners 2.",
      ru: "В планах у него около шестидесяти аниме, среди них «Евангелион», «Врата Штейна», «Монстр», «Берсерк», второй сезон «Фрирен», «ДжоДжо», «Одинокий рокер!», «Форма голоса» и «Киберпанк: Бегущие по краю 2»." } },
  { id: "watch-suggest", kind: "taste", topic: "watchlist", src: "README.md (watchlist); work/simple-site.mjs (WATCH.why)",
    keys: ["посоветовать", "предложить", "suggest", "recommend", "порекомендовать", "посоветую", "tavsiya*"],
    text: { en: "Visitors can suggest a title for his watchlist in the cinema or in /watchlist; a suggestion reaches him first and shows up only once he approves it.",
      ru: "Посетители могут предложить тайтл в его вотчлист — в кинозале или в /watchlist; предложение сначала приходит ему и появляется только после его одобрения." } },
  { id: "music-playlist", kind: "taste", topic: "music", src: "README.md (The music room); assets/playlist.json", asOf: "2026-12-20",
    keys: ["музык*", "music", "плейлист*", "playlist", "слушает", "listen", "песн*", "song", "трек*", "track", "яндекс*", "yandex", "musiqa*", "qoshiq*"],
    text: { en: "The music room plays his Yandex Music playlist 'Мне нравится' ('I like'), more than a hundred tracks; 30-second previews come from Apple and Deezer, and every track links to Yandex Music to hear it in full.",
      ru: "В музыкальной комнате играет его плейлист в Яндекс Музыке «Мне нравится», больше сотни треков; 30-секундные фрагменты идут от Apple и Deezer, а целиком каждый трек можно послушать в Яндекс Музыке." } },
  { id: "music-artists", kind: "taste", topic: "music", src: "assets/playlist.json", asOf: "2026-12-20",
    keys: ["музык*", "music", "исполнител*", "artist", "группа", "band", "слушает", "listen", "imagine dragons", "имэджин", "stromae", "стромае", "green apelsin", "adele", "адель"],
    text: { en: "The names that come up most in his playlist: Imagine Dragons, Green Apelsin, Tommee Profitt, Stromae, Sia, Adele, Indila, Dua Lipa, and songs from Arcane and from KPop Demon Hunters.",
      ru: "Чаще всего в его плейлисте встречаются Imagine Dragons, Green Apelsin, Tommee Profitt, Stromae, Sia, Adele, Indila, Dua Lipa и песни из «Аркейна» и «Охотниц на демонов K-pop»." } },
  { id: "music-range", kind: "taste", topic: "music", src: "assets/playlist.json", asOf: "2026-12-20",
    keys: ["музык*", "music", "вкус*", "taste", "классик*", "classical", "вивальди", "vivaldi", "циммер*", "zimmer", "саундтрек*", "soundtrack", "фонк*", "phonk", "жанр*", "genre"],
    text: { en: "His playlist runs from classics (Vivaldi's Winter, Liszt's La Campanella, Bach) and film scores (Hans Zimmer's F1, Interstellar, The Last of Us) to Louis Armstrong, Frank Sinatra, Lady Gaga with Bruno Mars, and phonk.",
      ru: "В его плейлисте всё подряд: классика («Зима» Вивальди, «Кампанелла» Листа, Бах), саундтреки («F1» Ханса Циммера, «Интерстеллар», The Last of Us), Луи Армстронг, Фрэнк Синатра, Леди Гага с Бруно Марсом и фонк." } },
  { id: "music-site", kind: "island", topic: "music", src: "credits.html; src/features/noteblocks.js; README.md",
    keys: ["музык* острова", "music of the island", "пианино", "piano", "нотн*", "note block", "jukebox", "проигрыват*", "jingle bells", "елочка", "мелоди*", "melody"],
    text: { en: "The island's own music is five piano pieces written for this site; the note blocks play 'Jingle Bells' and 'В лесу родилась ёлочка', and the jukebox has the site's music on discs.",
      ru: "Своя музыка острова — пять фортепианных пьес, написанных для этого сайта; нотные блоки играют «Jingle Bells» и «В лесу родилась ёлочка», а в проигрывателе — музыка сайта на пластинках." } },

  // ---------------- the island: places ----------------
  { id: "place-spawn", kind: "island", topic: "spawn", src: "src/places.js (WARPS spawn, REGIONS)",
    keys: ["спавн*", "spawn", "появил*", "где я появил*", "start", "начало", "павильон*", "pavilion", "/spawn"],
    text: { en: "Visitors arrive in a pavilion in the middle of the island; /spawn brings you back there.",
      ru: "Посетители появляются в павильоне в центре острова; /spawn вернёт туда." } },
  { id: "place-plaza", kind: "island", topic: "plaza", src: "src/places.js (WARPS projects, REGIONS); src/features/tour.js",
    keys: ["площад*", "plaza", "дома", "houses", "домики", "где проекты", "where are the projects", "maydon*", "/tp projects"],
    text: { en: "The plaza in the middle of the island is ringed by the houses of his projects, one project in each house, and one house is still free: /tp projects.",
      ru: "Площадь в центре острова окружают дома его проектов, в каждом по одному, и один дом пока свободен: /tp projects." } },
  { id: "place-houses", kind: "island", topic: "plaza", src: "src/places.js (REGIONS); worker/people.js",
    keys: ["какие дома", "which houses", "дома", "houses", "жител*", "villager", "кто тут живет", "who lives", "соседи", "neighbours", "aholi*"],
    text: { en: "The houses: Sorevis (an old barbershop), Montix (a print studio), IronLab (a dojo), Ayalito (a coffee house), Anilay (an anime club), Genesis (an observatory with a dome), Kartext (a closed shop), the smari stall, and a free tea room. Each has its villager, played by an AI.",
      ru: "Дома: Sorevis (старая парикмахерская), Montix (студия гравюр), IronLab (додзё), Ayalito (кофейня), Anilay (аниме-клуб), Genesis (обсерватория с куполом), Kartext (закрытая лавка), лавка smari и свободная чайная. В каждом свой житель, его играет ИИ." } },
  { id: "place-owner", kind: "island", topic: "owner", src: "src/places.js (WARPS owner, OWNER); src/features/owner.js; work/simple-site.mjs (PLACES alt)",
    keys: ["где акасымов", "where is akasymov", "где хозяин", "елк*", "tree", "санта", "santa", "кирк*", "pickaxe", "/tp owner"],
    text: { en: "akasymov himself stands by the New Year tree, in a Santa hat, with a diamond pickaxe; click him and he tells about himself: /tp owner.",
      ru: "Сам akasymov стоит у новогодней ёлки, в новогодней шапке и с алмазной киркой; нажмите на него, и он расскажет о себе: /tp owner." } },
  { id: "place-square", kind: "island", topic: "square", src: "src/places.js (REGIONS square); src/features/where.js",
    keys: ["зимн* площад*", "winter square", "елк*", "tree", "колокол*", "bell", "часы", "clock", "туалет*", "outhouse", "toilet", "hojatxona"],
    text: { en: "The winter square has the New Year tree, a little belfry with a bell, the smari stall, the clock counting down to New Year and his birthday, and at its west edge a wooden outhouse, occupied.",
      ru: "На зимней площади ёлка, маленькая звонница с колоколом, лавка smari, часы до Нового года и его дня рождения, а на западном краю — деревянный туалет, занято." } },
  { id: "place-hole", kind: "island", topic: "mine", src: "work/map/87-well.mjs; src/places.js (MINE.lift, REGIONS well)",
    keys: ["колод*", "well", "пузыр*", "bubble*", "столб воды", "quduq*", "дыр*", "hole", "яма", "провал*", "fall", "прыгнуть", "jump in", "озеро", "lake", "teshik*", "chuqur*"],
    text: { en: "On the west street, between the Sorevis house and the steps to the parkour, stands a well with a tiled roof: a column of bubbles comes up in it from the lake of the mine, forty-five blocks below. It only leads up; down there you step into the bubbles in a grotto behind the lake. Axolotls live in the lake. The hole in the plaza one used to jump through is closed.",
      ru: "На западной улице, между домом Sorevis и ступенями к паркуру, стоит колодец под черепичной крышей: в нём поднимаются пузыри из озера шахты, оно на сорок пять блоков ниже. Колодец ведёт только наверх; внизу в пузыри заходят в гроте за озером. В озере живут аксолотли. Дыру на площади, через которую раньше прыгали вниз, закрыли." } },
  { id: "place-mine", kind: "island", topic: "mine", src: "README.md (The mine); src/places.js (REGIONS mine)",
    keys: ["шахт*", "mine", "пещер*", "cave", "под островом", "under the island", "underground", "лиан*", "аксолотл*", "axolotl", "/tp mine", "gor", "gorda", "gorga"],
    text: { en: "Under the island is a mine of lush caves with moss, azaleas, cave vines, glow lichen and dripstone; the minecart station, the hall of skills, TNT Run and the wall of commits are down there.",
      ru: "Под островом шахта с пышными пещерами: мох, азалии, лианы, светящийся лишайник и сталактиты; там станция вагонетки, зал навыков, TNT Run и стена коммитов." } },
  { id: "place-commits", kind: "island", topic: "commits", src: "src/features/commits.js; src/features/presents.js; src/places.js (WARPS commits)",
    keys: ["коммит*", "commit", "стена", "wall", "github", "гитхаб*", "руда", "ore", "выходн*", "day off", "/tp commits"],
    text: { en: "The wall of commits under the plaza has one block for every day of the last year on his GitHub, weeks from left to right and Sundays on top; the more a day brought, the rarer the ore, and plain stone means he had a day off: /tp commits.",
      ru: "В стене коммитов под площадью по блоку на каждый день последнего года на его GitHub, недели слева направо, воскресенья сверху; чем больше было в тот день, тем реже руда, а простой камень — его выходной: /tp commits." } },
  { id: "place-tower", kind: "island", topic: "tower", src: "src/features/study.js; src/places.js (TOWER, WARPS tower); src/features/tour.js",
    keys: ["башн*", "tower", "минор*", "наверх*", "дарума", "daruma", "телескоп*", "telescope", "письм*", "letter", "minora*", "/tp tower"],
    text: { en: "At the top of the tower is a cosy contact room: boards for Telegram, email, GitHub and the résumé, a letter that flies out of the window when you write, a daruma that gets an eye for a wish and a telescope looking east over the island: /tp tower.",
      ru: "На вершине башни уютная комната контактов: доски Telegram, почты, GitHub и резюме, письмо, которое вылетает в окно, когда пишешь, дарума, которой рисуют глаз на желание, и телескоп, глядящий на восток над островом: /tp tower." } },
  { id: "place-elytra", kind: "island", topic: "tower", src: "src/features/elytra.js; src/places.js (TOWER)",
    keys: ["элитр*", "elytra", "крыль*", "wings", "летать", "fly", "полет*", "glide", "планир*", "uchish*"],
    text: { en: "On top of the tower an armour stand holds elytra: take them, jump off the platform and press jump again in the air; look down to speed up, look up to climb, and a firework rocket pushes you on.",
      ru: "На вершине башни на стойке висят элитры: возьмите их, прыгните с площадки и в воздухе нажмите прыжок ещё раз; смотрите вниз, чтобы разогнаться, вверх — чтобы набрать высоту, а ракета фейерверка толкает вперёд." } },
  { id: "place-fireworks", kind: "island", topic: "tower", src: "src/features/console.js (new year answer); src/places.js (TOWER button)",
    keys: ["салют*", "фейерверк*", "fireworks", "firework", "кнопк*", "button", "мушак*", "фейер*"],
    text: { en: "The fireworks button is on top of the tower: anyone can set off a show over the island.",
      ru: "Кнопка салюта на вершине башни: любой может запустить салют над островом." } },
  { id: "cats-cafe", kind: "island", topic: "cats", src: "src/features/cats.js; src/lang.js (SPLASHES); src/places.js (WARPS cats)",
    keys: ["кош*", "кот", "коты", "котик*", "котокафе", "котов", "cat", "kitten", "кафе", "cafe", "mushuk*", "/tp cats", "рыба", "рыбу", "fish bowl"],
    text: { en: "The cat café is at the foot of the tower, and fifteen cats live on the island. Give a cat a fish from the bowl and it gets a collar, follows you everywhere, sits when told and brings you presents: /tp cats.",
      ru: "Котокафе у подножия башни, а всего на острове пятнадцать кошек. Дайте кошке рыбу из миски — она получит ошейник, будет ходить за вами, садиться по команде и приносить подарки: /tp cats." } },
  { id: "cats-names", kind: "island", topic: "cats", src: "src/features/cats.js (names); src/features/owner.js",
    keys: ["кош*", "кот", "коты", "котик*", "cat", "ginger", "рыжик", "мурзик", "mushuk*", "имена кош*", "зовут кош*", "зовут кот*", "кличк*", "names of the cats", "cat names", "коммит кош*"],
    text: { en: "The café cats are Murzik, Murka, Peach, Marquis, Sima, Fluffy and Midnight, with the kittens Button, Muffin, Inky and Dumpling; Snowy sits by the tree, Coal by the houses, Jellie at the spawn, and the orange cat in a hat beside akasymov is the one he calls Commit (her tag says Ginger).",
      ru: "В котокафе живут Мурзик, Мурка, Персик, Маркиз, Сима, Пушинка и Ночка, а ещё котята Пуговка, Кекс, Клякса и Пельмень; Снежок сидит у ёлки, Уголёк у домов, Джелли на спавне, а рыжую кошку в шапке рядом с akasymov он зовёт Коммит (на табличке — Рыжик)." } },
  { id: "place-animals", kind: "island", topic: "animals", src: "src/features/animals.js",
    keys: ["живот*", "animal", "лис*", "fox", "волк*", "wolf", "попуга*", "parrot", "медвед*", "bear", "умка", "кролик*", "rabbit", "снегов*", "golem", "hayvon*"],
    text: { en: "Animals: the foxes Alice, Patrick and Spark sit in the hot spring, the wolves are Sharik, Tuzik and Bobik, the parrots Kesha and Gosha shout 'Pieces of eight!', a polar bear walks with her cub Umka, there are snow golems, and axolotls Lolek and Bolek in the mine.",
      ru: "Звери: лисы Алиса, Патрик и Искра сидят в горячем источнике, волки — Шарик, Тузик и Бобик, попугаи Кеша и Гоша кричат «Пиастры!», белая медведица гуляет с медвежонком Умкой, есть снеговики, а в шахте аксолотли Лёлек и Болек." } },
  { id: "place-creeper", kind: "fun", topic: "animals", src: "src/features/animals.js; src/features/console.js",
    keys: ["крипер*", "creeper", "гэри", "gary", "петрович*"],
    text: { en: "There is one creeper on the island and he means well: he lives by the portal and his name is Gary (in Russian, Петрович).",
      ru: "На острове есть один крипер, и он добрый: живёт у портала, зовут Петрович (по-английски Gary)." } },
  { id: "place-garden", kind: "island", topic: "garden", src: "src/features/onsen.js; src/places.js (WARPS garden)",
    keys: ["горяч* источник*", "hot spring", "онсэн*", "onsen", "лис*", "fox", "бамбук*", "bamboo", "искупаться", "swim", "/tp garden"],
    text: { en: "The hot spring at the south-east edge: warm water that does a visitor good, foxes sitting in it, and a bamboo spout that fills with water, tips over and knocks on its stone: /tp garden.",
      ru: "Горячий источник на юго-восточном краю: тёплая вода, от которой хорошо, в ней сидят лисы, а бамбуковая трубка наполняется водой, опрокидывается и стучит по камню: /tp garden." } },
  { id: "place-music", kind: "island", topic: "music", src: "README.md (The music room); src/places.js (WARPS playlist)",
    keys: ["музыкальн* комнат*", "music room", "плейлист*", "playlist", "где музыка", "where is the music", "радио", "radio", "плеер*", "player", "/tp playlist"],
    text: { en: "The music room is a small house by the lantern path to the hot spring, under a cherry; its player keeps playing in the corner after you leave: /tp playlist.",
      ru: "Музыкальная комната — маленький дом у тропы с фонарями к горячему источнику, под сакурой; её плеер играет в углу и после того, как вы уйдёте: /tp playlist." } },
  { id: "place-cinema", kind: "island", topic: "watchlist", src: "src/features/watchlist.js; src/places.js (REGIONS cinema); src/features/where.js",
    keys: ["кинозал*", "кинотеатр*", "cinema", "кино", "kino", "экран*", "screen", "афиш*", "poster", "/tp cinema", "/watchlist"],
    text: { en: "The cinema of his watchlist stands between the Montix and Anilay houses: posters, a projector, seats facing the screen, and the screen shows what he is watching now: /tp cinema.",
      ru: "Кинозал его вотчлиста стоит между домами Montix и Anilay: афиши, проектор, кресла к экрану, а на экране — то, что он сейчас смотрит: /tp cinema." } },
  { id: "place-builder", kind: "island", topic: "builder", src: "src/features/builder.js; src/places.js (WARPS builds); src/features/tour.js",
    keys: ["строител*", "builder", "построй*", "построить", "стройк*", "площадк*", "plot", "/tp builds", "qurish*", "qurib*", "build something", "build a house", "what to build", "ai build"],
    text: { en: "The AI builder's plot is off the north-east edge of the winter square: write at the lectern what to build, an AI plans it and it rises on the empty plot, in your world only; a good one can be saved to the gallery: /tp builds.",
      ru: "Площадка ИИ-строителя — у северо-восточного края зимней площади: напишите у кафедры, что построить, ИИ составит план, и постройка вырастет на пустой площадке, только в вашем мире; удачную можно сохранить в галерею: /tp builds." } },
  { id: "place-parkour", kind: "island", topic: "games", src: "src/features/parkour.js; src/places.js (WARPS parkour)",
    keys: ["паркур*", "parkour", "прыжк*", "jump", "крыш*", "roof", "/tp parkour"],
    text: { en: "Parkour: forty jumps from the western street along the edge of the island and over the roofs up to the tower, against the clock; golden plates are checkpoints, and your best run comes along as a ghost: /tp parkour.",
      ru: "Паркур: сорок прыжков от западной улицы по краю острова и по крышам до самой башни, на время; золотые плиты — чекпоинты, а ваш лучший забег бежит рядом призраком: /tp parkour." } },
  { id: "place-pavilion", kind: "island", topic: "games", src: "src/features/pavilion.js; README.md",
    keys: ["108", "колокол*", "bell", "тайко", "taiko", "кото", "koto", "барабан*", "drum", "храм*", "temple", "joya"],
    text: { en: "At the start of the parkour is a music pavilion with a temple bell, taiko drums and a koto. On New Year's Eve temples in Japan strike their bell 108 times; here your strikes count to 108, and the last one is met with fireworks.",
      ru: "У старта паркура музыкальный павильон: храмовый колокол, барабаны тайко и кото. В новогоднюю ночь храмы Японии бьют в колокол 108 раз; здесь ваши удары считаются до 108, и последний встречают салютом." } },
  { id: "place-dropper", kind: "island", topic: "games", src: "src/features/dropper.js; src/places.js (WARPS dropper, REGIONS)",
    keys: ["дроппер*", "dropper", "шахт* прыг*", "падать", "drop", "/tp dropper"],
    text: { en: "Dropper: jump down a shaft and aim for the water at the bottom, three levels. The way in is the little gatehouse at the end of the main street, right of the red gate of Anilay: stairs lead down from it. Hit a picture and it's the old 'oof' and back to the top: /tp dropper.",
      ru: "Дроппер: прыгаете в шахту и целитесь в воду внизу, три уровня. Вход — домик в конце главной улицы, справа от красных ворот Anilay, вниз ведёт лестница. Задели картинку — старое «уф» и снова наверх: /tp dropper." } },
  { id: "place-tntrun", kind: "island", topic: "games", src: "src/features/tntrun.js; src/places.js (WARPS tntrun)",
    keys: ["tnt", "тнт", "тнт ран", "tnt run", "динамит*", "песок", "sand", "/tp tntrun"],
    text: { en: "TNT Run is in the cave by the minecart station: three floors of sand over TNT fall away under your feet, three others run with you, and the last one still up there wins: /tp tntrun.",
      ru: "TNT Run — в пещере у станции вагонетки: три пола из песка над динамитом проваливаются под ногами, вместе с вами бегут ещё трое, побеждает тот, кто продержится последним: /tp tntrun." } },
  { id: "place-range", kind: "island", topic: "games", src: "src/features/range.js; src/places.js (WARPS range)",
    keys: ["тир*", "range", "снежк*", "snowball", "мишен*", "target", "стрелять", "shoot", "/tp range"],
    text: { en: "The snowball range at the north end: thirty seconds to hit targets sliding over the void; far ones are worth more, a gold block flying by is worth 50, and the cat on the carpet, Captain Whiskers, is not a target: /tp range.",
      ru: "Снежный тир на северном краю: тридцать секунд, чтобы попасть в мишени над пустотой; дальние стоят больше, пролетающий золотой блок — 50 очков, а кот на ковре — не мишень: /tp range." } },
  { id: "place-lucky", kind: "island", topic: "games", src: "src/features/lucky.js; src/places.js (WARPS lucky)",
    keys: ["лаки", "lucky", "лаки-блок*", "сюрприз*", "surprise", "вопросик*", "question mark", "/tp lucky"],
    text: { en: "Ten lucky blocks are scattered over the island: break one for a surprise, like a rain of diamonds you can't pick up, an anvil from above, parrots, a fake server restart, or Mum joining the game: /tp lucky.",
      ru: "По острову разбросаны десять лаки-блоков: разбейте и получите сюрприз — дождь из алмазов, которые не подобрать, наковальню сверху, попугаев, ложный рестарт сервера или «Мама присоединилась к игре»: /tp lucky." } },
  { id: "place-presents", kind: "island", topic: "presents", src: "src/features/presents.js; src/commands.js (locate)",
    keys: ["подар*", "present", "gift", "сундук*", "chest", "спрятан*", "hidden", "sovga*", "/locate"],
    text: { en: "Twelve presents are hidden around the island in Christmas chests, each with a fact about akasymov or a joke; find all twelve and your snowballs burst into hearts. /locate finds the nearest one.",
      ru: "По острову спрятаны двенадцать подарков в новогодних сундуках, в каждом факт об akasymov или шутка; найдёте все двенадцать — снежки начнут рассыпаться сердечками. /locate найдёт ближайший." } },
  { id: "place-portal", kind: "island", topic: "portal", src: "src/features/nostalgia.js; src/places.js (WARPS portal)",
    keys: ["портал*", "portal", "2011", "старые текстуры", "old textures", "ностальги*", "nostalgia", "бета", "beta", "/tp portal"],
    text: { en: "The portal to 2011: step through and the island looks the way Minecraft did back then, with the old textures, the old doors and the old 'oof'; step back and it's today again: /tp portal.",
      ru: "Портал в 2011-й: шагните — и остров станет таким, каким Minecraft был тогда, со старыми текстурами, дверями и старым «уф»; обратно — снова сегодня: /tp portal." } },
  { id: "place-memories", kind: "island", topic: "memories", src: "src/features/memories.js; README.md",
    keys: ["воспоминан*", "memories", "memory", "пасхалк*", "easter egg", "секрет*", "secret", "нотч*", "notch", "генератор*", "generator"],
    text: { en: "Eighteen small memories of old Minecraft hide around the island: a hole straight down, a cobblestone generator, a 3x3 wheat farm, a saddled pig, an occupied outhouse, a TNT button that says 'Do Not Press', 'Notch was here', disc 11 and more.",
      ru: "По острову спрятаны восемнадцать маленьких воспоминаний о старом Minecraft: яма прямо вниз, генератор булыжника, пшеница три на три, свинья с седлом, занятый туалет, кнопка у TNT «Не нажимать», «Здесь был Нотч», пластинка 11 и другое." } },
  { id: "place-herobrine", kind: "fun", topic: "secret", src: "src/features/herobrine.js; src/features/console.js; src/lang.js (SPLASHES)",
    keys: ["херобрин*", "herobrine", "святилищ*", "shrine", "алтар*", "altar", "страшн*", "scary", "призрак*", "ghost"],
    text: { en: "Herobrine was removed, it says so in every update. Though rumour has it there is an old shrine somewhere deep under the island, and whoever lights it sees someone standing far away.",
      ru: "Херобрина удалили, об этом пишут в каждом обновлении. Хотя ходят слухи, что где-то глубоко под островом есть старое святилище, и кто его зажжёт, увидит вдали чью-то фигуру." } },
  { id: "place-north", kind: "island", topic: "north", src: "src/places.js (REGIONS north)",
    keys: ["север*", "north", "иглу", "igloo", "северн* квартал*", "shimol*"],
    text: { en: "The northern quarter holds the Anilay anime club, an igloo and the snowball range.",
      ru: "В северном квартале — аниме-клуб Anilay, иглу и снежный тир." } },
  { id: "place-glass", kind: "island", topic: "plaza", src: "README.md (The glass cases); src/features/stands.js",
    keys: ["витрин*", "glass case", "стекл*", "миниатюр*", "miniature", "маленькие люди", "tiny people"],
    text: { en: "Round the pavilion where you arrive stand seven glass cases, one for every house but Genesis, each facing the street with its house: tiny people do, over and over, what the project is for. Click one of them to see what they are at, click the case to open the project.",
      ru: "Вокруг павильона, где вы появляетесь, стоят семь витрин — по одной на каждый дом, кроме Genesis, и каждая смотрит на улицу со своим домом: крошечные люди снова и снова делают то, для чего этот проект. Нажмите на человечка — узнаете, чем он занят, нажмите на витрину — откроется проект." } },
  { id: "place-festive", kind: "island", topic: "season", src: "README.md (The map: festive); src/features/console.js",
    keys: ["новый год", "new year", "новогодн*", "christmas", "рождеств*", "праздник*", "holiday", "украшен*", "decorat*", "снег", "snow", "зим*", "winter", "yangi yil", "qor"],
    text: { en: "From 1 December to 14 January the island is dressed for New Year: snow, the tree, lights, kadomatsu and presents; the clock counts down to midnight, and the fireworks button is on the tower.",
      ru: "С 1 декабря по 14 января остров наряжен к Новому году: снег, ёлка, гирлянды, кадомацу и подарки; часы считают время до полуночи, а кнопка салюта — на башне." } },
  { id: "place-japan", kind: "island", topic: "island", src: "worker/people.js; work/simple-site.mjs (heroAlt); src/features/where.js",
    keys: ["япони*", "japan", "японск*", "japanese", "пагод*", "pagoda", "сакур*", "cherry", "тории", "torii", "фонар*", "lantern", "yapon*"],
    text: { en: "The island is a Japanese village in winter: a red pagoda, cherry trees, torii gates, stone lanterns, a fox statue and kadomatsu of pine and bamboo for the New Year.",
      ru: "Остров — японская деревня зимой: красная пагода, сакуры, ворота тории, каменные фонари, статуя лисы и новогодние кадомацу из сосны и бамбука." } },

  // ---------------- how the island works ----------------
  { id: "how-games", kind: "island", topic: "games", src: "src/features/console.js (games answer); README.md (Mini-games)",
    keys: ["игр*", "game", "мини-игр*", "minigame", "чем заняться", "what to do", "что делать", "скучно", "bored", "развлеч*", "fun", "oyin*", "zerik*", "nima qilish", "рекорд*", "record", "таблиц*", "leaderboard"],
    text: { en: "Mini-games: parkour (/tp parkour), dropper (/tp dropper), TNT Run (/tp tntrun), the snowball range (/tp range) and lucky blocks (/tp lucky); each game keeps a table of best results by nickname. The compass in the last hotbar slot goes anywhere.",
      ru: "Мини-игры: паркур (/tp parkour), дроппер (/tp dropper), TNT Run (/tp tntrun), снежный тир (/tp range) и лаки-блоки (/tp lucky); в каждой игре таблица рекордов по никам. Компас в последнем слоте хотбара ведёт куда угодно." } },
  { id: "how-controls", kind: "island", topic: "how", src: "README.md (Commands); src/features/console.js; README.md (intro)",
    keys: ["управлени*", "controls", "как играть", "how to play", "чат", "chat", "команд*", "command", "help", "помощь", "boshqar*", "на телефоне", "с телефона", "on my phone", "on a phone", "on mobile"],
    text: { en: "T or Enter opens the chat, / opens it with a slash, and /help lists every command; the compass in the last slot goes anywhere. It works on a phone too, with buttons like in Pocket Edition.",
      ru: "T или Enter открывают чат, / — сразу с косой чертой, /help показывает все команды; компас в последнем слоте ведёт куда угодно. С телефона тоже можно, кнопки как в Pocket Edition." } },
  { id: "how-tp", kind: "island", topic: "how", src: "worker/people.js (COMMANDS); src/places.js (WARPS)",
    keys: ["/tp", "тп", "телепорт*", "teleport", "куда можно", "where can i go", "места", "places", "warp", "joylar"],
    text: { en: "/tp takes you to a place: owner, projects, mine, forge, commits, tower, cats, garden, playlist, cinema, montix, builds, parkour, dropper, tntrun, range, lucky, portal; /project with a name opens a project.",
      ru: "/tp переносит в место: owner, projects, mine, forge, commits, tower, cats, garden, playlist, cinema, montix, builds, parkour, dropper, tntrun, range, lucky, portal; /project с названием открывает проект." } },
  { id: "how-allay", kind: "island", topic: "how", src: "src/features/companion.js; src/features/tour.js; worker/people.js (allay)",
    keys: ["тихон*", "allay", "эллей*", "гид*", "guide", "проводник*", "кто летает", "синий", "blue"],
    text: { en: "The allay, Тихоня in Russian, is the small blue guide that flies with the visitor: it says what each place is and leads the way anywhere asked, and it can be switched off.",
      ru: "Тихоня — маленький синий эллей-проводник, который летает рядом с посетителем: рассказывает, что за место, ведёт куда попросят, и его можно отключить." } },
  { id: "how-villagers", kind: "island", topic: "how", src: "worker/people.js; src/features/villagers.js",
    keys: ["жител*", "villager", "нпс", "npc", "кто ты", "who are you", "ты кто", "бот", "bot", "ии", "ai", "нейросет*", "живой", "real", "сен ким"],
    text: { en: "Each house has its villager: the Sorevis plumber, the Ayalito barista, the Anilay librarian, the Montix film director, the IronLab blacksmith, the Genesis watcher, the smari fisherman, the sleepy Kartext seller and the realtor of the free house. An AI plays them and can get things wrong.",
      ru: "В каждом доме свой житель: сантехник Sorevis, бариста Ayalito, библиотекарь Anilay, режиссёр Montix, кузнец IronLab, смотритель Genesis, рыбак smari, сонный продавец Kartext и риелтор свободного дома. Их играет ИИ, и он может ошибаться." } },
  { id: "how-privacy", kind: "island", topic: "how", src: "credits.html (What this site knows about you)",
    keys: ["приватн*", "privacy", "данные", "data", "сохраня*", "stored", "следят", "tracking", "трекер*", "cookie", "куки", "ip", "логи", "logs"],
    text: { en: "Talks with the villagers are kept, so don't write anything private there. IP addresses are not stored, there are no ads or trackers, and the short notes about visits are deleted after 90 days.",
      ru: "Разговоры с жителями сохраняются, так что ничего личного не пишите. IP-адреса не хранятся, рекламы и чужих счётчиков нет, а короткие сводки о визитах удаляются через 90 дней." } },
  { id: "how-tech", kind: "island", topic: "island", src: "README.md; credits.html",
    keys: ["на чем сделан остров", "how was this made", "как сделан", "how is it made", "движок*", "engine", "threejs", "майнкрафт*", "minecraft", "mojang", "текстур*", "texture", "лицензи*", "license", "three js"],
    text: { en: "The island is written in Three.js with plain ES modules, no framework, with the textures and sounds of Minecraft 1.21.10; it is a personal non-commercial page, not connected with Mojang or Microsoft.",
      ru: "Остров написан на Three.js, на чистых ES-модулях, без фреймворка, с текстурами и звуками Minecraft 1.21.10; это личная некоммерческая страница, не связанная с Mojang и Microsoft." } },
  { id: "how-advancements", kind: "island", topic: "how", src: "src/progress.js (ADVANCEMENTS); src/commands.js",
    keys: ["достижен*", "advancement", "achievement", "ачивк*", "награ*", "xp", "уровень", "level"],
    text: { en: "There are advancements to collect, like 'Who's This Guy?' for reading About Me and 'A Full Stack' for looking through his skills; L opens the whole tree, /advancement says which you have.",
      ru: "Тут есть достижения, например «Ты кто такой?» за раздел «Обо мне» и «Полный стак» за навыки; L открывает всё дерево, /advancement покажет, какие уже есть." } },

  // ---------------- fun ----------------
  { id: "fun-seed", kind: "fun", topic: "person", src: "src/commands.js (seed)",
    keys: ["/seed", "seed", "20050105", "ключ мира", "ключ генератора"],
    text: { en: "/seed prints 20050105: that is akasymov's date of birth, though the island cannot be generated from it.",
      ru: "/seed выдаёт 20050105: это дата рождения akasymov, сам остров по ней не сгенерируется." } },
  { id: "fun-commands", kind: "fun", topic: "how", src: "src/commands.js",
    keys: ["/git", "git blame", "/op", "/sudo", "/fill", "/plugins", "оператор*", "operator", "админк*", "admin", "права", "op", "sudo", "плагин*", "plugins", "смешн* команд*"],
    text: { en: "/git blame says 'All of this was akasymov', /op says akasymov is already an operator and no OP for you, /sudo reports the incident, /fill says the island is claimed, and /plugins lists the server's plugins, which are his projects.",
      ru: "/git blame отвечает «Всё это сделал akasymov», /op — что akasymov уже оператор, а вам админку не дадут, /sudo грозит доложить об инциденте, /fill — что остров в привате, а /plugins показывает плагины сервера, то есть его проекты." } },
  { id: "fun-vibecoded", kind: "fun", topic: "island", src: "src/progress.js (ADVANCEMENTS vibecoder)",
    keys: ["вайбкод*", "vibecod*", "кто сделал остров", "who made this", "сам сделал", "нейросеть сделала", "ии сделал", "ai made", "чатгпт сделал"],
    text: { en: "One of the island's advancements is 'Vibecoder Ultra Pro Max': enter a world that was vibecoded.",
      ru: "Одно из достижений острова — «Вайбкодер Ультра Про Макс»: попасть в мир, который навайбкодили." } },
  { id: "fun-splashes", kind: "fun", topic: "island", src: "src/lang.js (SPLASHES)",
    keys: ["сплэш*", "splash", "надпис* в меню", "title screen", "желт* надпис*", "made in tashkent", "сделано в ташкенте"],
    text: { en: "The title screen's yellow splashes include 'Made in Tashkent!', 'Fifteen cats!', 'Removed Herobrine!', 'Never dig straight down!' and 'No wipes here!'.",
      ru: "Жёлтые надписи на титульном экране: «Сделано в Ташкенте!», «Пятнадцать кошек!», «Херобрин удалён!», «Не копай под себя!» и «Вайпа не будет!»." } },
  { id: "fun-minecraft-2011", kind: "fun", topic: "island", src: "src/features/memories.js; src/features/presents.js; src/features/nostalgia.js",
    keys: ["2011", "старый майнкрафт", "old minecraft", "детство", "childhood", "ностальги*", "nostalgia", "первый дом", "first house", "земл*", "dirt"],
    text: { en: "The island is full of 2011 Minecraft: a portal to the old textures, eighteen small memories, and a present that reminds you everybody's first house was made of dirt; find every memory and it asks whether you played in 2011 too.",
      ru: "Остров полон Minecraft 2011 года: портал в старые текстуры, восемнадцать маленьких воспоминаний и подарок с напоминанием, что первый дом у всех был из земли; найдёте все воспоминания — остров спросит, играли ли вы тоже в 2011-м." } }
];

// ---------------- retrieval ----------------

// Lower case, ё as е, Uzbek apostrophes dropped and its new letters as the old (öğşç: o g sh ch), so that "o'yin", "oʻyin" and
// "öyin" are one word.
const normal = (text) => String(text ?? "").toLowerCase().replace(/ё/g, "е").replace(/[ʻʼ'‘’`]/g, "")
  .replace(/ö/g, "o").replace(/ğ/g, "g").replace(/ş/g, "sh").replace(/ç/g, "ch");
const wordsOf = (text) => normal(text).match(/[\p{L}\p{N}/:+-]+/gu)?.map((word) => word.replace(/^[-:+]+|[-:+]+$/g, "")).filter(Boolean) ?? [];

// Russian endings, longest first; what is left must keep three letters. Enough to put кошки, кошке and кошку together.
const ENDINGS = ["иями", "ями", "ами", "ого", "его", "ому", "ему", "ыми", "ими", "ться", "тся", "ешь", "ете", "ишь", "ите", "ая", "яя", "ое", "ее", "ые", "ие", "ой", "ей", "ий", "ый", "ую", "юю", "ом", "ем", "ам", "ям", "ах", "ях", "ов", "ев", "ых", "их", "ию", "ия", "ии", "ть", "ет", "ют", "ут", "ит", "ат", "ят", "ал", "ла", "ли", "ло", "а", "я", "о", "е", "и", "ы", "у", "ю", "ь", "й"]
  .sort((a, b) => b.length - a.length);
export function stem(word) {
  let w = normal(word);
  if (/\p{Script=Cyrillic}/u.test(w)) {
    const end = ENDINGS.find((e) => w.endsWith(e) && w.length - e.length >= 3);
    return end ? w.slice(0, -end.length) : w;
  }
  if (/^[a-z]+$/.test(w)) {
    if (w.length > 4 && w.endsWith("ies")) w = `${w.slice(0, -3)}y`;
    else if (w.length > 4 && /(?:ss|sh|ch|x)es$/.test(w)) w = w.slice(0, -2);
    else if (w.length > 3 && w.endsWith("s") && !/(?:ss|us|is)$/.test(w)) w = w.slice(0, -1);
    if (w.length > 5 && w.endsWith("ing")) w = w.slice(0, -3);
    else if (w.length > 4 && w.endsWith("ed")) w = w.slice(0, -2);
  }
  return w;
}

// A key, made ready once: its parts, all of which must be found; a part is { prefix } for "word*", else { stem }.
const readyKey = (key) => ({ key, parts: key.trim().split(/\s+/).flatMap((token) => (token.endsWith("*") ? [{ prefix: normal(token.slice(0, -1)) }] : wordsOf(token).map((word) => ({ stem: stem(word) })))) });
const sameStem = (a, b) => a === b || (Math.min(a.length, b.length) >= 5 && (a.startsWith(b) || b.startsWith(a)));
const foundPart = (part, { raw, stems }) => (part.prefix ? [...raw].some((word) => word.startsWith(part.prefix))
  : stems.has(part.stem) || (part.stem.length >= 5 && [...stems].some((t) => sameStem(part.stem, t))));
const found = (ready, source) => ready.parts.length > 0 && ready.parts.every((part) => foundPart(part, source));
const bag = (text) => { const raw = new Set(wordsOf(text)); return { raw, stems: new Set([...raw].map(stem)) }; };

// Words too common to say anything when they turn up in a card's own text.
const COMMON = new Set("это этот эта эти что как где кто когда почему чем для его она они оно или только ещё уже очень есть был была были будет можно нужно здесь тут там всё все весь наш ваш мой твой свой akasymov the and for with that this what where when who why how his her its are was were have has can you your about from into there here just like more most some than then them they also each very".split(" ").map(stem));

const KEYS = CARDS.map((card) => card.keys.map(readyKey));
const SPREAD = new Map(); // in how many cards a key stands: a key found in many cards says less
for (const card of CARDS) for (const key of new Set(card.keys.map(normal))) SPREAD.set(key, (SPREAD.get(key) ?? 0) + 1);
const weightOf = (ready) => (1 + Math.log(CARDS.length / (SPREAD.get(normal(ready.key)) ?? 1))) * (ready.parts.length > 1 ? 1.3 : 1);
const TEXTS = CARDS.map((card) => new Set(wordsOf(`${card.text.en} ${card.text.ru}`).map(stem).filter((s) => s.length >= 4 && !COMMON.has(s))));
export const CORE = CARDS.filter((card) => card.kind === "core");

// Where the visitor is, as the page sends it ({ at, near, sees }, src/features/where.js) or as a note already made of it:
// [text, weight, whether a project named there is what the talk is about]. What merely stands near names nothing: on the
// plaza every house is near.
const placeOf = (here) => (!here ? [] : typeof here === "string" ? [[here, 0.5, false]]
  : [[here.at, 0.6, true], [here.sees, 0.7, true], [[].concat(here.near ?? []).join("; "), 0.35, false]]);
// The talk before the question: the newest messages count most, the visitor's own more than the answers.
function before(history) {
  const out = [];
  let fade = 1;
  for (const item of [].concat(history ?? []).slice(-6).reverse()) {
    const text = typeof item === "string" ? item : item?.text ?? item?.content ?? "";
    const mine = typeof item === "string" || item?.me === true || item?.role === "user";
    out.push([text, (mine ? 0.6 : 0.3) * fade, true]);
    fade *= 0.8;
  }
  return out;
}

// The names of the projects and companies. Once the talk names one of them ("на чём сделан Anilay?", or Montix two messages
// ago and now "а что он там делал?"), the cards of the others step back: their words about stacks and roles fit as well.
const NAMES = { sorevis: SOREVIS, ayalito: AYALITO, genesis: GENESIS, anilay: ANILAY, montix: MONTIX, ironlab: IRONLAB, smari: SMARI, kartext: KARTEXT,
  codico: ["codico", "кодико", "codiko"], webthemes: ["web themes", "webthemes", "stylemix", "стайлмикс*"], amocrm: ["amocrm", "amo crm", "амоцрм"],
  mirasoft: ["mirasoft", "мирасофт*", "onebuy"], invitebloom: ["invitebloom", "инвайтблум"] };
const NAMED = Object.entries(NAMES).map(([topic, keys]) => [topic, keys.filter((key) => key !== "uzum" && key !== "узум").map(readyKey)]);
const ASIDE = 0.35, LEAD = 2; // the share left to the cards of a project not named; what the main card of a named one gets on top

/** How well each card fits: [{ card, score }], best first, only those that fit at all. */
export function score(question, history = [], here = null) {
  const sources = [[question, 1, true], ...before(history), ...placeOf(here)].filter(([text]) => text && String(text).trim()).map(([text, weight, names]) => ({ ...bag(text), weight, names }));
  const asked = sources[0]?.weight === 1 ? [...sources[0].stems].filter((s) => s.length >= 4 && !COMMON.has(s)) : [];
  const named = new Set(NAMED.filter(([, keys]) => keys.some((ready) => sources.some((source) => source.names && found(ready, source)))).map(([topic]) => topic));
  return CARDS.map((card, i) => {
    let total = 0;
    for (const ready of KEYS[i]) {
      const best = Math.max(0, ...sources.filter((source) => found(ready, source)).map((source) => source.weight));
      if (best) total += best * weightOf(ready);
    }
    total += Math.min(1, 0.2 * asked.filter((s) => TEXTS[i].has(s)).length); // words of the question in the card's own text
    if (named.size && Object.hasOwn(NAMES, card.topic)) total = named.has(card.topic) ? total + (card.lead ? LEAD : 0) : total * ASIDE;
    return { card, score: total };
  }).filter(({ score: s }) => s >= 2).sort((a, b) => b.score - a.score);
}

const YEARS = (n) => (n % 10 === 1 && n % 100 !== 11 ? "год" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "года" : "лет");
/** His age by the clock of Tashkent (UTC+5). */
export function ageOf(now = new Date()) {
  const t = new Date(now.getTime() + 5 * 36e5);
  return t.getUTCFullYear() - 2005 - (t.getUTCMonth() === 0 && t.getUTCDate() < 5 ? 1 : 0);
}
/** A card with its {age} and the like filled in. */
export function fill(card, now = new Date()) {
  const age = ageOf(now), next = age + 1;
  const put = (text) => text.replace(/\{age\}/g, age).replace(/\{next\}/g, next).replace(/\{ageRu\}/g, `${age} ${YEARS(age)}`).replace(/\{nextRu\}/g, `${next} ${YEARS(next)}`);
  return { ...card, text: { en: put(card.text.en), ru: put(card.text.ru) } };
}

/** The core cards and the n cards that fit the question best, with what was said before and where the visitor is.
 *  history: [{ me, text }] as the page sends it, [{ role, content }] or plain strings, oldest first. here: { at, near, sees } or a note. */
export function pick(question, history = [], here = null, n = 6, now = new Date()) {
  const best = score(question, history, here).filter(({ card }) => card.kind !== "core").slice(0, n).map(({ card }) => card);
  return [...CORE, ...best].map((card) => fill(card, now));
}

/** The cards as lines for the instructions of a model, in the language of the site (Russian, else English). */
export const brief = (cards, lang) => cards.map((card) => `- ${card.text[lang === "ru" ? "ru" : "en"]}`).join("\n");
