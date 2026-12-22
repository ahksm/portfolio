# What the villagers may know about akasymov

Facts for the island's villagers and the allay: who akasymov is, his work, his projects, his tastes and the island itself.
Each fact names its source, and each is also a card in `src/knowledge.js` (the id in backticks) with English and Russian
text. `pick(question, history, here, n)` there chooses which cards go into the prompt. The list below is generated from
those cards, so a change to a card belongs in `src/knowledge.js` first; `node work/npc-eval/check-knowledge.mjs` checks the
cards and the 20 test questions.

As of 20 December 2026. Ages are computed from the birthday in Tashkent time, so the text below shows them for that day.

## Sources

Only public sources, the same ones a visitor can read:

- `src/portfolio.js`: about, experience, education, skills, projects and links. This is the main source.
- `README.md`, `credits.html`, `src/lang.js`, `src/progress.js`, `src/commands.js`, `src/places.js`, `src/features/*.js` and
  `worker/people.js`: the island, its places, games, texts and what the villagers already say.
- `work/simple-site.mjs`: the simple page, the services list and llms.txt.
- `assets/portfolio/resume.pdf`: the résumé (headline, Ayalito title and dates, Montix routes, education, language levels).
- `data/watchlist.json` and `assets/playlist.json`: the watchlist and the playlist, as snapshots. `assets/github.json` is
  the snapshot of public GitHub activity.
- Public GitHub (`github.com/ahksm`): the profile and the READMEs of public repositories only.
- Public project sites linked from the portfolio: sorevis.com (with /about, /format and /ai), ayalito.com, anilay.com
  (now redirects to anilay.uz), montix.ai, ironlab.uz, codico.io, mirasoft.io, t.me/skachayagent and invitebloom.tech.

## Left out on purpose

- Sorevis/Orin servers, infrastructure, security, where any model runs, and the model behind the villagers (they say only
  "a model of akasymov's own").
- Unreleased or switched-off features. sorevis.com marks several things as "soon" (the AI that answers clients, a catalog,
  promotion, certificates and more). The cards say only what the site says works now, and they say plainly that the
  rest is not live.
- Private repositories, even though an authenticated GitHub client lists them.
- Private people. Legal and personal details that a project site shows but the portfolio does not are left out too: the
  legal entity's full name, support phone numbers and office addresses.
- Any phone number or address. His public contacts are those in `src/portfolio.js`: Telegram @itskasy, his email and
  GitHub.

## Facts

### 1. Who he is

- akasymov is Abdurakhman Kasymov (in Russian Абдурахман Касымов), a 21-year-old full-stack engineer from Tashkent, Uzbekistan. He builds ERP systems, SaaS, mobile apps and AI assistants, and this island is his portfolio. *Source: src/portfolio.js.* `core-who`
- He was born on 5 January 2005, so he is 21; on 5 January he turns 22. The clock by the winter square counts down to New Year and to his birthday, and on the day a cake with candles stands beside him on the plaza. *Source: src/portfolio.js (born); src/features/signs.js, birthday.js.* `person-age`
- He lives in Tashkent, Uzbekistan, so the island's clock runs on Tashkent time, UTC+5. He says Tashkent never gets this much snow, so he made his own. *Source: src/portfolio.js; src/features/presents.js; src/features/owner.js.* `person-tashkent`
- He speaks Uzbek (native), Russian (C2) and English (B2). *Source: src/portfolio.js (about); resume.pdf.* `person-languages`
- He has worked as a developer for over four years; his first job, junior full-stack at Mirasoft, began in August 2022. *Source: src/portfolio.js (about, experience).* `person-years`
- Mostly he builds systems people work in every day: warehouses, routes, bookings, money. First he figures out how they do the job now, then he writes the frontend and the backend. *Source: src/portfolio.js (about).* `person-approach`
- Right now he works on two things: the ERP for coffee machines at Ayalito, and his own platform for service businesses, Sorevis (formerly Orin). *Source: src/portfolio.js (about); resume.pdf.* `person-now`
- His résumé calls him a full-stack engineer for ERP and B2B SaaS product development: hands-on web and backend work combined with product ownership, turning business processes into system workflows. *Source: resume.pdf (profile).* `person-headline`
- He studies at TUIT, the Tashkent University of Information Technologies: computer engineering / IT service, a distance program, graduating in 2027. In 2023 he took the PROWEB web programming course. *Source: src/portfolio.js (experience: Education); resume.pdf.* `person-education`
- /seed prints 20050105: that is akasymov's date of birth, though the island cannot be generated from it. *Source: src/commands.js (seed).* `fun-seed`

### 2. Contacts

- He is open to offers, jobs and projects alike. Prices, deadlines and whether he takes a job only he can say: /hire writes to him in Telegram. *Source: src/portfolio.js (about); worker/people.js; src/features/console.js.* `person-open`
- Online he is akasymov (this site, akasymov.com), ahksm on GitHub and @itskasy on Telegram. *Source: src/portfolio.js (links, about).* `person-handles`
- The quickest way to reach him is Telegram, @itskasy (t.me/itskasy); /hire opens it. *Source: src/portfolio.js (links); src/features/console.js.* `contact-telegram`
- His email is abdurahmankasymov0501@gmail.com and his GitHub is github.com/ahksm; /contact shows them all. On the island the contacts are at the top of the tower: the boards on the wall open Telegram, email, GitHub and the résumé. *Source: src/portfolio.js (links); src/places.js (TOWER); src/features/tour.js.* `contact-all`
- /resume opens his résumé, a two-page PDF in English (akasymov.com/resume.pdf). *Source: README.md; resume.pdf.* `contact-resume`
- Whoever wants the portfolio without the game can open the simple page: akasymov.com/simple/ in Russian, akasymov.com/en/simple/ in English. *Source: README.md (simple mode); work/simple-site.mjs.* `contact-simple`
- The site gives no phone number and no address: only Telegram (@itskasy), email and GitHub. *Source: src/portfolio.js (links: Telegram, email, GitHub only).* `contact-nophone`
- His GitHub is ahksm (github.com/ahksm), there since July 2022, with about two dozen public repositories; the profile page is drawn like a Minecraft world and links this island, Sorevis and Telegram. *Source: github.com/ahksm (profile, December 2026), as of 2026-12-20.* `gh-profile`

### 3. Work history

- Since July 2026 he has worked at Ayalito (ayalito.com), a network of coffee machines in Tashkent, on product and the ERP: he designs what sections it has, who does what and in what order. *Source: src/portfolio.js (experience); resume.pdf.* `job-ayalito`
- At Ayalito he laid out the whole refill and service process and talks to the developers and to the people who service the machines; now he is connecting the machines' own software to the ERP and automating the accounting. On his résumé the title is ERP Product & Operations Lead. *Source: src/portfolio.js (experience); resume.pdf.* `job-ayalito-detail`
- Since June 2026 he has been the founder of Sorevis (formerly Orin): he came up with the idea, the workflows and the financial model, and builds the web dashboard, the Telegram bot with a Mini App and the iOS and Android apps. Now he is getting it ready for the next launch. *Source: src/portfolio.js (experience); resume.pdf.* `job-sorevis`
- From July 2025 to February 2026 he was a frontend developer at Codico (codico.io): he built web interfaces and connected them to the API, made pages render faster, and put together WordPress sites, themes and plugins for clients. *Source: src/portfolio.js (experience); resume.pdf.* `job-codico`
- Codico's own site sells dispatch software for airport transfer and taxi companies; the portfolio does not say which of its products he worked on. *Source: codico.io (home page, December 2026), as of 2026-12-20.* `job-codico-company`
- From October 2023 to April 2025 he was a full-stack developer at Web Themes Development (stylemix.net, stylemixthemes.com): WordPress sites and custom plugins for clients, the company's internal products, the backend in Laravel and interfaces in Vue.js and React. At about a year and a half, it is his longest job so far. *Source: src/portfolio.js (experience); resume.pdf.* `job-webthemes`
- In August and September 2023 he was a backend developer at amoCRM: PHP with Mezzio and Laravel, bug fixes, new features and documentation. *Source: src/portfolio.js (experience); resume.pdf.* `job-amocrm`
- His first job: junior full-stack developer at Mirasoft (formerly Onebuy.io, mirasoft.io) from August 2022 to July 2023, on a web platform with Vue 3 and Laravel 9–10: interface improvements and some of the APIs. *Source: src/portfolio.js (experience); resume.pdf.* `job-mirasoft`
- Mirasoft's site today offers a cloud system for distribution, warehouses and sales: agents' orders, delivery, client debts and production. *Source: mirasoft.io (home page, December 2026), as of 2026-12-20.* `job-mirasoft-company`
- His jobs in order: Mirasoft (2022–2023), amoCRM (2023), Web Themes Development (2023–2025), Codico (2025–2026), then his own Sorevis (since June 2026) and Ayalito (since July 2026). *Source: src/portfolio.js (experience).* `job-timeline`
- The minecart in the mine rides past his jobs oldest first: his studies, Mirasoft, amoCRM, Web Themes Development, Codico, Sorevis, Ayalito, and then two projects of his own, smari and Genesis, on the way up. The whole ride takes about a minute and a half: /tp mine. *Source: src/places.js (MINE.stations); src/features/minecart.js; src/features/presents.js.* `job-ride`

### 4. Skills and services

- His programming languages: TypeScript, Python, Go, PHP and SQL. *Source: src/portfolio.js (skills); resume.pdf.* `skills-languages`
- Frontend: Next.js, React, Vue.js, Tailwind and Three.js; this island itself is written in Three.js with plain ES modules, no framework. *Source: src/portfolio.js (skills); README.md.* `skills-frontend`
- Backend: NestJS, Go with Fiber, Node.js, Laravel and REST APIs; data in PostgreSQL, Redis, Prisma and raw SQL. *Source: src/portfolio.js (skills).* `skills-backend`
- AI: Claude, GPT, speech and image recognition, text-to-speech, image and video generation; his résumé adds multi-model orchestration, prompt design and AI-assisted development. *Source: src/portfolio.js (skills); resume.pdf.* `skills-ai`
- Real time: WebSockets, Redis pub/sub, LiveKit voice. Infra: Docker, Hetzner, Nginx, Cloudflare R2, CI/CD. Integrations: Telegram bots and Mini Apps, payments, OAuth. *Source: src/portfolio.js (skills).* `skills-realtime-infra`
- Mobile: apps for iOS and Android with React Native and Expo; his GitHub profile also names Swift, and Vite and WebGL for the web. *Source: work/simple-site.mjs (SERVICES); github.com/ahksm (profile README).* `skills-mobile`
- In the hall of skills in the cave there are eight ores, one for every group of his skills: hold the button to mine one and it shows that group; all eight give 'A full stack!'. A mined ore grows back in a minute. /tp forge. *Source: src/features/forge.js; src/places.js (WARPS forge).* `skills-forge`
- What he can be hired for: a whole web application (the backend in NestJS, Go or Laravel with PostgreSQL, the interface in Next.js, React or Vue), and internal systems for a company: ERP, CRM, warehouse, routes, client bookings, payments, built around how the team works now. *Source: work/simple-site.mjs (SERVICES).* `services-1`
- Also Telegram bots and Mini Apps on the same API as the site and the app, iOS and Android apps with React Native and Expo, AI inside a product (voice messages to text, replies to clients, an assistant in the app, image and video generation), and real-time chats and voice rooms. *Source: work/simple-site.mjs (SERVICES).* `services-2`

### 5. Projects

- His eight projects, one house each: Sorevis, Ayalito ERP, Genesis, Anilay, Montix, IronLab, smari and Kartext (on hold). Sorevis, Genesis, smari and Kartext are his own; Ayalito ERP is his job, Anilay a team project, Montix his frontend work and IronLab a system he built alone for an agency. *Source: src/portfolio.js (projects).* `projects-list`

### 5.1. Sorevis

- Sorevis is akasymov's own product: a platform for any kind of service, from home visits (a plumber, an electrician) and online services (tutors, consultants) to group classes, subscriptions, project work with an estimate, and baked or handmade things to order. *Source: src/portfolio.js (projects: sorevis).* `sorevis-what`
- Sorevis is for the self-employed and small service businesses: bookings, orders, clients, money and messages in one place. There is a web dashboard and a Telegram bot with a Mini App, and iOS and Android apps are being built, all on one API. *Source: src/portfolio.js (projects: sorevis; experience); sorevis.com/about.* `sorevis-for`
- Sorevis has a voice assistant in the Mini App: it books, reschedules, finds clients and counts the takings, answers in the language you speak (Russian, Uzbek or English) and asks before it changes anything. akasymov designed how several AI models work together in it. *Source: sorevis.com/ai (December 2026); src/portfolio.js (experience), as of 2026-12-20.* `sorevis-ai`
- In Sorevis he did the system design, the financial model and the code himself; on his résumé he is its Founder & Product Engineer. *Source: src/portfolio.js (projects: sorevis); resume.pdf.* `sorevis-role`
- Sorevis used to be called Orin, and he is renaming it now, so the old name still turns up here and there. sorevis.com says the name means 'place': a place in the specialist's schedule and a place where it is easy to book. *Source: src/features/presents.js; src/portfolio.js; sorevis.com/about.* `sorevis-name`
- What sorevis.com offers today: online booking around the clock, reminders in Telegram 24 hours, 2 hours and 10 minutes before, a card for every client, cash and shifts, and a booking page with a QR code; double bookings cannot happen. In Russian and Uzbek. *Source: sorevis.com (home page, December 2026), as of 2026-12-20.* `sorevis-site`
- Sorevis takes 0% commission for clients the specialist found themselves and never holds their money; the first month of Sorevis Pro is free, no card needed. It is launching in Tashkent district by district and category by category. *Source: sorevis.com, sorevis.com/about (December 2026), as of 2026-12-20.* `sorevis-terms`
- Sorevis is built for six ways of working: the client comes to you, you go to the client, an online video meeting, a group at one time, a project with an estimate and stages, and an order made by a date; one service can run in several formats in one dashboard. On sorevis.com 'the client comes to you' is the format marked as working now. *Source: sorevis.com/format (December 2026); src/portfolio.js, as of 2026-12-20.* `sorevis-formats`
- Sorevis is made with NestJS 11, PostgreSQL with PostGIS, Prisma, Redis and BullMQ, React 19, Next.js 16, React Native with Expo, a Telegram Mini App, Claude and ElevenLabs. *Source: src/portfolio.js (projects: sorevis, tags).* `sorevis-stack`
- On the island the Sorevis house is an old barbershop. The plumber in front of it keeps his call-outs in Sorevis, and in its glass case tiny people give a lesson, hold a group class and fix a light. *Source: src/places.js (REGIONS); worker/people.js; src/features/stands.js.* `sorevis-house`

### 5.2. Ayalito ERP

- Ayalito ERP is one system for a network of coffee machines: the stock in every machine, the warehouse, routes, service and accounting. akasymov's part: product and ERP. *Source: src/portfolio.js (projects: ayalito).* `ayalito-what`
- He designed the whole refill process: what has run out, who goes where, what to pack at the warehouse, how cartridges are handed over by QR, and also lots, returns and repairs. The ERP itself is internal, so the only public link is the company's site, ayalito.com. *Source: src/portfolio.js (projects: ayalito); comment in src/portfolio.js.* `ayalito-refill`
- AYALITO COFFEE is a network of coffee machines in Tashkent: fresh-roasted beans and real milk, six drinks, paid by QR through Payme, Click or Uzum, about 40 seconds a cup, more than ten points around the city, open 24/7. *Source: ayalito.com (home page, December 2026), as of 2026-12-20.* `ayalito-company`
- The menu on ayalito.com: espresso 8,000 sum, americano 9,000, cappuccino 12,000, latte 13,000, flat white 14,000 and cocoa 10,000, the same at every point. *Source: ayalito.com (menu, December 2026), as of 2026-12-20.* `ayalito-menu`
- On the island the Ayalito house is a coffee house with a storeroom; the barista there looks after the machines and hands out cartridges. In its glass case a cup is drunk, a machine runs low and somebody drives over to refill it. *Source: src/places.js (REGIONS); worker/people.js; src/features/stands.js.* `ayalito-house`

### 5.3. Genesis

- Genesis is akasymov's own open-source simulation where people start from scratch: nobody tells them which berry is poisonous, where the water is or how to make a fire; they know only what they have seen, tried or picked up from others. *Source: src/portfolio.js (projects: genesis).* `genesis-what`
- In Genesis people fall ill, find a partner, raise children and die, and for every death you can ask 'Why?' and get the chain of causes. There are no language models inside. *Source: src/portfolio.js (projects: genesis); github.com/ahksm/genesis (README).* `genesis-life`
- He writes the Genesis core in Rust; the same seed always gives the same history, bit for bit, on any computer. The code is open: github.com/ahksm/genesis (also TypeScript and WebGL for the browser view). *Source: src/portfolio.js (projects: genesis); github.com/ahksm/genesis (README).* `genesis-tech`
- The plan for Genesis is the whole Earth at 1:1, opening up as its people explore it, starting where modern humans appeared, by the Omo River in East Africa. He says himself that it's still a long way off. *Source: src/portfolio.js (projects: genesis); github.com/ahksm/genesis (README).* `genesis-plan`
- What already works in Genesis: a world without an edge, weather and seasons, ten plant species (some poisonous), diseases and immunity, pairs, births and a family tree, and a pixel-art view in the browser with a 'Why?' button. By default a world year passes in one real day. *Source: github.com/ahksm/genesis (README, December 2026), as of 2026-12-20.* `genesis-works`
- The question behind Genesis: which human things arise on their own, from the body, the environment and experience, like care for children, words, tools, fire and farming, and which are chance. Since a history can be replayed and changed in one cause, it can be tested like a lab experiment. *Source: github.com/ahksm/genesis (README).* `genesis-why`
- On the island Genesis is an observatory over a small savanna under a glass dome: a lamp makes a day of about a minute, tiny people drink, look for berries and sleep in a cave, and the watcher never helps them. *Source: src/features/genesis.js; src/places.js (REGIONS); worker/people.js.* `genesis-island`

### 5.4. Anilay

- Anilay is an anime community: search, a watch list, chat and voice rooms like in Discord. It's a team project: akasymov wrote the Go backend and part of the Next.js frontend. *Source: src/portfolio.js (projects: anilay).* `anilay-what`
- In Anilay he built the real-time chat from scratch, in Go, with a WebSocket hub and Redis pub/sub, and it survives deploys. He also set up their own LiveKit voice server, made the coins and rewards, and wrote the SQL without an ORM. *Source: src/portfolio.js (projects: anilay); src/features/presents.js.* `anilay-chat`
- Anilay is made with Go and Fiber, PostgreSQL with raw SQL, Redis, LiveKit, WebSockets and Next.js. *Source: src/portfolio.js (projects: anilay, tags).* `anilay-stack`
- anilay.com now leads to anilay.uz: anime online for free with Russian voiceovers, a big catalogue, new episodes of ongoing shows, several voiceovers to choose from and watching together with friends. *Source: anilay.com → anilay.uz (home page, December 2026), as of 2026-12-20.* `anilay-site`
- On the island the Anilay house is an anime club with a stage in the northern quarter; a drum there changes the scene on the stage, and the librarian hates spoilers. *Source: src/places.js (REGIONS); src/features/where.js; worker/people.js.* `anilay-house`

### 5.5. Montix

- Montix (montix.ai) is a service where AI makes images and videos, with a template marketplace, credits and subscriptions. *Source: src/portfolio.js (projects: montix).* `montix-what`
- On Montix akasymov worked on the frontend: the studio, payments, the partner program and the admin panel; after him a colleague carried the frontend on. His résumé calls it a 19-route frontend. *Source: src/portfolio.js (projects: montix); resume.pdf.* `montix-role`
- Montix is made with Next.js 16, React 19, TypeScript, Tailwind 4 and Framer Motion; images and videos are generated through fal.ai, and the design is black and gold. *Source: src/portfolio.js (projects: montix, tags).* `montix-stack`
- In the Montix house, a print studio, a visitor writes at the lectern before the altar what to draw, an AI draws it and the picture develops on the wall with the request and the nick. The newest hang on the north-east wall, the most liked over the painted screens: /tp montix. *Source: README.md (The Montix pictures); src/places.js (WARPS montix, REGIONS); worker/people.js.* `montix-gallery`
- The island's pictures are 'living pictures': they drift slowly with snow or light, but they are not videos; real videos are made on the Montix site. Nothing explicit is drawn, and each player gets only a few pictures a day. *Source: worker/people.js (montix more); README.md (The Montix pictures).* `montix-living`

### 5.6. IronLab

- IronLab (ironlab.uz) is a system akasymov built alone for a digital agency: the site, a client portal, a CRM with an admin panel, a Telegram bot and a Mini App, all on one API. *Source: src/portfolio.js (projects: ironlab).* `ironlab-what`
- In IronLab messages from the site and from Telegram end up in one conversation, calls are scheduled across time zones with the Zoom and Meet links made automatically, and the Mini App needs no password. *Source: src/portfolio.js (projects: ironlab).* `ironlab-features`
- IronLab is made with Next.js 14, NestJS, Prisma, PostgreSQL, aiogram, Zoom and Meet, and Three.js. The agency itself presents itself on ironlab.uz as a Tashkent studio for custom websites, apps and digital products. *Source: src/portfolio.js (projects: ironlab, tags); ironlab.uz (December 2026).* `ironlab-stack`
- On the island the IronLab house is a dojo in the cellar; the blacksmith there forges sites, CRMs and bots. In its glass case letters come from two sides into one conversation. *Source: src/places.js (REGIONS); worker/people.js; src/features/stands.js.* `ironlab-house`

### 5.7. smari (@skachayagent)

- smari is akasymov's own free Telegram bot, @skachayagent: send it a link from YouTube, TikTok, Instagram, VK or hundreds of other sites, and it sends back the video, the music or the photos. *Source: src/portfolio.js (projects: smari).* `smari-what`
- After the link you can tell smari what you need: '1080', 'audio', '0:05-0:12 as a gif'. It also names a song, turns voice messages into text and translates, and it works in any chat: type @skachayagent and the link. *Source: src/portfolio.js (projects: smari).* `smari-how`
- smari is free; heavy things have limits, and a premium paid in Telegram stars raises them. It washes off TikTok-style watermarks and works in groups too; its Telegram bio says it downloads videos, music and photos from everywhere, with Shazam, translation and pictures right there. *Source: worker/people.js (smari more); t.me/skachayagent (December 2026).* `smari-more`
- smari is made with Python, aiogram, yt-dlp, FFmpeg, Whisper and the Telegram Bot API. *Source: src/portfolio.js (projects: smari, tags).* `smari-stack`
- smari's stall is on the winter square: a fisherman and a tub with a fishing rod. Click the tub and something jumps out of the water: a picture, a disc, a clock, sometimes just a fish. *Source: src/features/smari.js; src/places.js (REGIONS); worker/people.js.* `smari-stall`

### 5.8. Kartext

- Kartext is akasymov's solo project, now on hold: an AI helper for sellers on Uzum, the largest marketplace in Uzbekistan. You send one photo of a product and get a finished listing: title, attributes, category and description. *Source: src/portfolio.js (projects: kartext).* `kartext-what`
- Kartext also had analytics and payment through Uzum Pay, and for the import he reverse-engineered the XLSM format himself. He worked on it from March to June 2026; now it is paused, so there is no link to it. *Source: src/portfolio.js (projects: kartext); resume.pdf.* `kartext-more`
- Kartext was made with Python, Next.js 15, a Telegram Mini App, multimodal AI, Uzum Pay, PostgreSQL and Docker on Hetzner. *Source: src/portfolio.js (projects: kartext, tags).* `kartext-stack`
- On the island the Kartext shop is closed and its seller dozes in front of it, because the project is on hold. *Source: src/places.js (REGIONS); worker/people.js.* `kartext-house`

### 5.9. The free house

- One house on the plaza is free: a tea room kept for a visitor's own project, should they want akasymov to build one. The realtor looks after it; whether, when and for how much only akasymov can say: /hire. *Source: worker/people.js (yours); src/places.js (REGIONS); src/features/tour.js.* `yours-house`

### 6. Public GitHub (not on the portfolio)

- His first public repo, from July 2022, is vue-cinema, described as 'My first landing site'; small landing pages on GitHub Pages followed (Tivo, Astro-Motion, Ocean-Vibes) and a Vue app, Github-finder. *Source: github.com/ahksm (public repositories).* `gh-first` (side repository)
- In 2023 he put several Laravel projects on GitHub (Sixteen-Clothing, grayton, Wave-Graphics-Laravel, amoIntegration) and a blog on Statamic, Clean-Blog. *Source: github.com/ahksm (public repositories).* `gh-laravel` (side repository)
- His public repo 'invitation' is InviteBloom (invitebloom.tech): online invitations to a wedding, a birthday or any party, one link for Telegram and WhatsApp, guests' answers in one list, personal invitations with the guest's name. It isn't on the portfolio, which says nothing of his part in it. *Source: github.com/ahksm/invitation (README); invitebloom.tech (December 2026).* `gh-invitebloom` (side repository)
- InviteBloom is made with Node.js 22, TypeScript, Fastify, PostgreSQL with Drizzle, Redis and grammY for the bot, with a Telegram mini app, payment through Multicard and SMS through Eskiz, in Russian, Uzbek and English. *Source: github.com/ahksm/invitation (README).* `gh-invitebloom-stack` (side repository)
- On his GitHub there is also a small app that downloads YouTube videos at the best quality, best video plus best audio in one MP4: a one-file Windows program, or Python from the source, with an audio-only MP3 mode. *Source: github.com/ahksm/ultra-max-quality-youtube-download-bot (README).* `gh-youtube` (side repository)
- Renamer, on his GitHub, is a Telegram bot that renames files and really converts them: images, PDF, office documents, spreadsheets, slides, audio and video; send a ZIP and a pattern to rename a whole batch. *Source: github.com/ahksm/Renamer (README).* `gh-renamer` (side repository)
- Grinch-Bot (December 2025) is his Telegram quest bot 'The Grinch stole Secret Santa': five tasks, each proved with a video or a photo, the bot scolds whoever sends plain text, and at the end it tells where the present is hidden. *Source: github.com/ahksm/Grinch-Bot (README).* `gh-grinch` (side repository)
- proyektnaya-rabota (January 2026) on his GitHub is a credit calculator web app for banking: annuity and differentiated payments, a payment schedule, clients and loans, on Node.js, Express, MongoDB and EJS. *Source: github.com/ahksm/proyektnaya-rabota (README).* `gh-credit` (side repository)
- House-of-systems on his GitHub is a draft book 'about how one person builds systems, and a house you can walk through that proves it', with the motto 'Thinking is the product. Projects are the evidence.' Nothing in it is final. *Source: github.com/ahksm/House-of-systems (README).* `gh-house` (side repository)
- His public repo 'portfolio' is an early version of a voxel portfolio: floating sky islands with lecterns, a nether portal and a lever that opens a secret vault. *Source: github.com/ahksm/portfolio (README).* `gh-portfolio` (side repository)
- Lately most of his public commits go to Genesis, for example 'Animals step 2: seasonal populations in the lab'; /git log shows the newest ones. *Source: assets/github.json (snapshot of public activity, 16 December 2026), as of 2026-12-16.* `gh-activity`

### 7. What he watches

- His watchlist has more than 120 titles, mostly anime plus series and films: what he has watched, is watching and plans to watch. It's in the cinema between the Montix and Anilay houses and in /watchlist. *Source: data/watchlist.json; src/features/watchlist.js, as of 2026-12-20.* `watch-what`
- What he is watching now: Sonny Boy, Renegade Immortal, The Sopranos, Mushoku Tensei, Bleach, Darling in the Franxx and Suits. *Source: data/watchlist.json (status watching), as of 2026-12-20.* `watch-now`
- Anime he has watched include Attack on Titan, Death Note, Code Geass, Vinland Saga, Chainsaw Man, Jujutsu Kaisen, Hunter x Hunter, Demon Slayer, Solo Leveling, Spy x Family and Your Name. *Source: data/watchlist.json (status watched), as of 2026-12-20.* `watch-anime`
- Also watched: KonoSuba, Sword Art Online, Erased, No Game No Life, Akame ga Kill!, Grand Blue, The Rising of the Shield Hero, Food Wars!, My Dress-Up Darling, 5 Centimeters per Second and Suzume. *Source: data/watchlist.json (status watched), as of 2026-12-20.* `watch-anime-more`
- Films and series he has watched include The Lord of the Rings and The Hobbit, Game of Thrones, House of the Dragon, Stranger Things, Gen V, Rush, F1, The Gentlemen, Exit 8, Zootopia 2 and Avatar: Fire and Ash. *Source: data/watchlist.json (films and series), as of 2026-12-20.* `watch-films`
- On his 'planned' list are some sixty anime, among them Neon Genesis Evangelion, Steins;Gate, Monster, Berserk, Frieren season 2, JoJo's Bizarre Adventure, Bocchi the Rock!, A Silent Voice and Cyberpunk: Edgerunners 2. *Source: data/watchlist.json (status planned), as of 2026-12-20.* `watch-planned`
- Visitors can suggest a title for his watchlist in the cinema or in /watchlist; a suggestion reaches him first and shows up only once he approves it. *Source: README.md (watchlist); work/simple-site.mjs (WATCH.why).* `watch-suggest`

### 8. What he listens to

- The music room plays his Yandex Music playlist 'Мне нравится' ('I like'), more than a hundred tracks; 30-second previews come from Apple and Deezer, and every track links to Yandex Music to hear it in full. *Source: README.md (The music room); assets/playlist.json, as of 2026-12-20.* `music-playlist`
- The names that come up most in his playlist: Imagine Dragons, Green Apelsin, Tommee Profitt, Stromae, Sia, Adele, Indila, Dua Lipa, and songs from Arcane and from KPop Demon Hunters. *Source: assets/playlist.json, as of 2026-12-20.* `music-artists`
- His playlist runs from classics (Vivaldi's Winter, Liszt's La Campanella, Bach) and film scores (Hans Zimmer's F1, Interstellar, The Last of Us) to Louis Armstrong, Frank Sinatra, Lady Gaga with Bruno Mars, and phonk. *Source: assets/playlist.json, as of 2026-12-20.* `music-range`

### 9. The island

- This site is akasymov's portfolio as a small snowy Minecraft-style island, a Japanese village in winter: a house for each project, a minecart past every job, a hall of ores for the skills, a tower with the contacts. The villagers and the allay are played by an AI and can get things wrong. *Source: README.md; work/simple-site.mjs (islandText).* `core-island`
- The island's own music is five piano pieces written for this site; the note blocks play 'Jingle Bells' and 'В лесу родилась ёлочка', and the jukebox has the site's music on discs. *Source: credits.html; src/features/noteblocks.js; README.md.* `music-site`
- Visitors arrive in a pavilion in the middle of the island; /spawn brings you back there. *Source: src/places.js (WARPS spawn, REGIONS).* `place-spawn`
- The plaza in the middle of the island is ringed by the houses of his projects, one project in each house, and one house is still free: /tp projects. *Source: src/places.js (WARPS projects, REGIONS); src/features/tour.js.* `place-plaza`
- The houses: Sorevis (an old barbershop), Montix (a print studio), IronLab (a dojo), Ayalito (a coffee house), Anilay (an anime club), Genesis (an observatory with a dome), Kartext (a closed shop), the smari stall, and a free tea room. Each has its villager, played by an AI. *Source: src/places.js (REGIONS); worker/people.js.* `place-houses`
- akasymov himself stands by the New Year tree, in a Santa hat, with a diamond pickaxe; click him and he tells about himself: /tp owner. *Source: src/places.js (WARPS owner, OWNER); src/features/owner.js; work/simple-site.mjs (PLACES alt).* `place-owner`
- The winter square has the New Year tree, a little belfry with a bell, the smari stall, the clock counting down to New Year and his birthday, and at its west edge a wooden outhouse, occupied. *Source: src/places.js (REGIONS square); src/features/where.js.* `place-square`
- On the west street, between the Sorevis house and the steps to the parkour, stands a well with a tiled roof: a column of bubbles comes up in it from the lake of the mine, forty-five blocks below. It only leads up; down there you step into the bubbles in a grotto behind the lake. Axolotls live in the lake. The hole in the plaza one used to jump through is closed. *Source: work/map/87-well.mjs; src/places.js (MINE.lift, REGIONS well).* `place-hole`
- Under the island is a mine of lush caves with moss, azaleas, cave vines, glow lichen and dripstone; the minecart station, the hall of skills, TNT Run and the wall of commits are down there. *Source: README.md (The mine); src/places.js (REGIONS mine).* `place-mine`
- The wall of commits under the plaza has one block for every day of the last year on his GitHub, weeks from left to right and Sundays on top; the more a day brought, the rarer the ore, and plain stone means he had a day off: /tp commits. *Source: src/features/commits.js; src/features/presents.js; src/places.js (WARPS commits).* `place-commits`
- At the top of the tower is a cosy contact room: boards for Telegram, email, GitHub and the résumé, a letter that flies out of the window when you write, a daruma that gets an eye for a wish and a telescope looking east over the island: /tp tower. *Source: src/features/study.js; src/places.js (TOWER, WARPS tower); src/features/tour.js.* `place-tower`
- On top of the tower an armour stand holds elytra: take them, jump off the platform and press jump again in the air; look down to speed up, look up to climb, and a firework rocket pushes you on. *Source: src/features/elytra.js; src/places.js (TOWER).* `place-elytra`
- The fireworks button is on top of the tower: anyone can set off a show over the island. *Source: src/features/console.js (new year answer); src/places.js (TOWER button).* `place-fireworks`
- The cat café is at the foot of the tower, and fifteen cats live on the island. Give a cat a fish from the bowl and it gets a collar, follows you everywhere, sits when told and brings you presents: /tp cats. *Source: src/features/cats.js; src/lang.js (SPLASHES); src/places.js (WARPS cats).* `cats-cafe`
- The café cats are Murzik, Murka, Peach, Marquis, Sima, Fluffy and Midnight, with the kittens Button, Muffin, Inky and Dumpling; Snowy sits by the tree, Coal by the houses, Jellie at the spawn, and the orange cat in a hat beside akasymov is the one he calls Commit (her tag says Ginger). *Source: src/features/cats.js (names); src/features/owner.js.* `cats-names`
- Animals: the foxes Alice, Patrick and Spark sit in the hot spring, the wolves are Sharik, Tuzik and Bobik, the parrots Kesha and Gosha shout 'Pieces of eight!', a polar bear walks with her cub Umka, there are snow golems, and axolotls Lolek and Bolek in the mine. *Source: src/features/animals.js.* `place-animals`
- There is one creeper on the island and he means well: he lives by the portal and his name is Gary (in Russian, Петрович). *Source: src/features/animals.js; src/features/console.js.* `place-creeper`
- The hot spring at the south-east edge: warm water that does a visitor good, foxes sitting in it, and a bamboo spout that fills with water, tips over and knocks on its stone: /tp garden. *Source: src/features/onsen.js; src/places.js (WARPS garden).* `place-garden`
- The music room is a small house by the lantern path to the hot spring, under a cherry; its player keeps playing in the corner after you leave: /tp playlist. *Source: README.md (The music room); src/places.js (WARPS playlist).* `place-music`
- The cinema of his watchlist stands between the Montix and Anilay houses: posters, a projector, seats facing the screen, and the screen shows what he is watching now: /tp cinema. *Source: src/features/watchlist.js; src/places.js (REGIONS cinema); src/features/where.js.* `place-cinema`
- The AI builder's plot is off the north-east edge of the winter square: write at the lectern what to build, an AI plans it and it rises on the empty plot, in your world only; a good one can be saved to the gallery: /tp builds. *Source: src/features/builder.js; src/places.js (WARPS builds); src/features/tour.js.* `place-builder`
- Twelve presents are hidden around the island in Christmas chests, each with a fact about akasymov or a joke; find all twelve and your snowballs burst into hearts. /locate finds the nearest one. *Source: src/features/presents.js; src/commands.js (locate).* `place-presents`
- The portal to 2011: step through and the island looks the way Minecraft did back then, with the old textures, the old doors and the old 'oof'; step back and it's today again: /tp portal. *Source: src/features/nostalgia.js; src/places.js (WARPS portal).* `place-portal`
- Eighteen small memories of old Minecraft hide around the island: a hole straight down, a cobblestone generator, a 3x3 wheat farm, a saddled pig, an occupied outhouse, a TNT button that says 'Do Not Press', 'Notch was here', disc 11 and more. *Source: src/features/memories.js; README.md.* `place-memories`
- Herobrine was removed, it says so in every update. Though rumour has it there is an old shrine somewhere deep under the island, and whoever lights it sees someone standing far away. *Source: src/features/herobrine.js; src/features/console.js; src/lang.js (SPLASHES).* `place-herobrine`
- The northern quarter holds the Anilay anime club, an igloo and the snowball range. *Source: src/places.js (REGIONS north).* `place-north`
- Round the pavilion where you arrive stand seven glass cases, one for every house but Genesis, each facing the street with its house: tiny people do, over and over, what the project is for. Click one of them to see what they are at, click the case to open the project. *Source: README.md (The glass cases); src/features/stands.js.* `place-glass`
- From 1 December to 14 January the island is dressed for New Year: snow, the tree, lights, kadomatsu and presents; the clock counts down to midnight, and the fireworks button is on the tower. *Source: README.md (The map: festive); src/features/console.js.* `place-festive`
- The island is a Japanese village in winter: a red pagoda, cherry trees, torii gates, stone lanterns, a fox statue and kadomatsu of pine and bamboo for the New Year. *Source: worker/people.js; work/simple-site.mjs (heroAlt); src/features/where.js.* `place-japan`
- The island is written in Three.js with plain ES modules, no framework, with the textures and sounds of Minecraft 1.21.10; it is a personal non-commercial page, not connected with Mojang or Microsoft. *Source: README.md; credits.html.* `how-tech`

### 10. Games and how to get around

- Parkour: forty jumps from the western street along the edge of the island and over the roofs up to the tower, against the clock; golden plates are checkpoints, and your best run comes along as a ghost: /tp parkour. *Source: src/features/parkour.js; src/places.js (WARPS parkour).* `place-parkour`
- At the start of the parkour is a music pavilion with a temple bell, taiko drums and a koto. On New Year's Eve temples in Japan strike their bell 108 times; here your strikes count to 108, and the last one is met with fireworks. *Source: src/features/pavilion.js; README.md.* `place-pavilion`
- Dropper: jump down a shaft and aim for the water at the bottom, three levels. The way in is the little gatehouse at the end of the main street, right of the red gate of Anilay: stairs lead down from it. Hit a picture and it's the old 'oof' and back to the top: /tp dropper. *Source: src/features/dropper.js; src/places.js (WARPS dropper, REGIONS).* `place-dropper`
- TNT Run is in the cave by the minecart station: three floors of sand over TNT fall away under your feet, three others run with you, and the last one still up there wins: /tp tntrun. *Source: src/features/tntrun.js; src/places.js (WARPS tntrun).* `place-tntrun`
- The snowball range at the north end: thirty seconds to hit targets sliding over the void; far ones are worth more, a gold block flying by is worth 50, and the cat on the carpet, Captain Whiskers, is not a target: /tp range. *Source: src/features/range.js; src/places.js (WARPS range).* `place-range`
- Ten lucky blocks are scattered over the island: break one for a surprise, like a rain of diamonds you can't pick up, an anvil from above, parrots, a fake server restart, or Mum joining the game: /tp lucky. *Source: src/features/lucky.js; src/places.js (WARPS lucky).* `place-lucky`
- Mini-games: parkour (/tp parkour), dropper (/tp dropper), TNT Run (/tp tntrun), the snowball range (/tp range) and lucky blocks (/tp lucky); each game keeps a table of best results by nickname. The compass in the last hotbar slot goes anywhere. *Source: src/features/console.js (games answer); README.md (Mini-games).* `how-games`
- T or Enter opens the chat, / opens it with a slash, and /help lists every command; the compass in the last slot goes anywhere. It works on a phone too, with buttons like in Pocket Edition. *Source: README.md (Commands); src/features/console.js; README.md (intro).* `how-controls`
- /tp takes you to a place: owner, projects, mine, forge, commits, tower, cats, garden, playlist, cinema, montix, builds, parkour, dropper, tntrun, range, lucky, portal; /project with a name opens a project. *Source: worker/people.js (COMMANDS); src/places.js (WARPS).* `how-tp`
- The allay, Тихоня in Russian, is the small blue guide that flies with the visitor: it says what each place is and leads the way anywhere asked, and it can be switched off. *Source: src/features/companion.js; src/features/tour.js; worker/people.js (allay).* `how-allay`
- Each house has its villager: the Sorevis plumber, the Ayalito barista, the Anilay librarian, the Montix film director, the IronLab blacksmith, the Genesis watcher, the smari fisherman, the sleepy Kartext seller and the realtor of the free house. An AI plays them and can get things wrong. *Source: worker/people.js; src/features/villagers.js.* `how-villagers`
- Talks with the villagers are kept, so don't write anything private there. IP addresses are not stored, there are no ads or trackers, and the short notes about visits are deleted after 90 days. *Source: credits.html (What this site knows about you).* `how-privacy`
- There are advancements to collect, like 'Who's This Guy?' for reading About Me and 'A Full Stack' for looking through his skills; L opens the whole tree, /advancement says which you have. *Source: src/progress.js (ADVANCEMENTS); src/commands.js.* `how-advancements`

### 11. Fun facts

- /git blame says 'All of this was akasymov', /op says akasymov is already an operator and no OP for you, /sudo reports the incident, /fill says the island is claimed, and /plugins lists the server's plugins, which are his projects. *Source: src/commands.js.* `fun-commands`
- One of the island's advancements is 'Vibecoder Ultra Pro Max': enter a world that was vibecoded. *Source: src/progress.js (ADVANCEMENTS vibecoder).* `fun-vibecoded`
- The title screen's yellow splashes include 'Made in Tashkent!', 'Fifteen cats!', 'Removed Herobrine!', 'Never dig straight down!' and 'No wipes here!'. *Source: src/lang.js (SPLASHES).* `fun-splashes`
- The island is full of 2011 Minecraft: a portal to the old textures, eighteen small memories, and a present that reminds you everybody's first house was made of dirt; find every memory and it asks whether you played in 2011 too. *Source: src/features/memories.js; src/features/presents.js; src/features/nostalgia.js.* `fun-minecraft-2011`

## What the sources do not say

The villagers should say "I don't know" or "ask him" here and must not make anything up:

- Prices and plans for his own freelance work: who he takes on, when and for how much. Only he can say.
- Sorevis: plan prices beyond "first month of Pro free" and "0% commission on your own clients", user numbers, revenue
  and a launch date. The site says only "launching in Tashkent, district by district". There is also no date for the
  mobile apps in the stores and no team size.
- Ayalito ERP: the stack, the number of machines it runs, and anything internal beyond the portfolio text.
- Anilay, Montix and IronLab: dates, whether the work was paid or employed, and the team size. The portfolio dates only
  the jobs in the experience list.
- Codico: which of its products he worked on. Mirasoft: which parts of the system were his.
- Why the amoCRM job was so short (August–September 2023), and why Kartext is on hold. The portfolio says only that it is paused.
- InviteBloom and the other side repositories: his exact role in each and whether they are still alive. They are not on
  the portfolio.
- Personal life: family, relationships, religion, health, politics, home address, school before university. Hobbies
  beyond what the watchlist, the playlist and the island itself show.
- Favourites. The watchlist and the playlist list what he watches and listens to, with no ranking and no favourite,
  apart from the "Мне нравится" (liked) playlist.
- Whether he played Minecraft in 2011 himself. The island's nostalgia (the 2011 portal, "Minecraft 2011" memories) only
  hints at it.
- Content of some public repositories without a README (music, moodo-v2, taxi-service and older tutorial repositories),
  so there are no cards for them.

## Unsure or conflicting

- The orange cat beside him: `src/features/owner.js` calls it Commit (Коммит), while the cat list in `src/features/cats.js`
  names the same cat Ginger (Рыжик). The cards say "Commit, the orange cat", which follows what he says himself.
- Sorevis mobile apps: the portfolio says there are iOS and Android apps, while sorevis.com says its own app is "in
  development". The cards say they are being built.
- Sorevis formats and AI: the portfolio lists every kind of service and AI that answers clients, while the site marks
  only the "at my place" format as working now and the AI administrator for clients as "soon". The cards follow the
  site for what is live.
- Ayalito title: the portfolio calls the role "Product and ERP", and the résumé calls it "ERP Product & Operations Lead".
  The cards give both. The résumé also gives two dates (started 18 July 2026, officially employed from 17 August 2026);
  the cards say only "since July 2026", as the portfolio does.
- Montix "19 routes" comes from the résumé only.
- The Codico and Mirasoft cards describe what those companies sell today (their sites), not necessarily what he built
  there.
- The watchlist (121 titles: 7 watching, 63 planned, 51 watched), the playlist (122 tracks) and the GitHub activity are
  snapshots (`asOf`). `check-knowledge.mjs` warns when the watchlist moves on.
- Anilay: the portfolio links anilay.com, which now redirects to anilay.uz.
