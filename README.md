# akasymov.com

A portfolio you walk through: a Minecraft island in the browser (Three.js, plain ES modules, no
framework), decorated for New Year. Every part of the résumé is a place: a house for each project, a mine
ride past every job, a forge of skills, a wall of ore for the commits, a tower with the contacts. The compass
in the last slot goes anywhere, the chat is a console. English and Russian.

## Run it

Needs Node.js 22 or newer. Works on Windows, macOS and Linux.

```bash
npm install
npm run fetch-assets     # once, and after a change of work/fetch-*.py or work/bundle-*.mjs: the game's textures, font, models and sounds
node work/build-map.mjs  # after a clone or a pull: the island and the blocks from their sources, the ones in git are older
npm start                # http://localhost:4173, straight from the source files
```

`fetch-assets` also needs Python 3 with three packages: `python3 -m pip install pillow fonttools brotli`.

The Minecraft files land in `assets/minecraft/`. That folder is git-ignored on purpose: the files
belong to Mojang and Microsoft, so this repository does not hand them out. They come from Mojang's own
servers (client 1.21.10 and the Bedrock sample pack for the touch buttons; the chat and pause buttons are not in
that pack and are drawn in `src/touch.js`).

## Build and deploy

```bash
npm run build            # writes dist/ (the site) and .cloudflare/output/ (what gets uploaded)
npm run deploy           # builds, then uploads with the Cloudflare CLI (first time: npx cf auth login)
```

Check without uploading: `npm run build && npx cf deploy --prebuilt --dry-run`.
To look at the built site: `cd dist && PORT=4174 node ../server.js`.

`work/deploy.mjs` goes in two steps, first the new files under the old page, then the new page, and keeps the files of the
last versions online (`.versions/`, not in git): a page that is already open goes on asking for the files it came from.

A merge into `deploy/akasymov-com` puts the site online by itself (`.github/workflows/deploy.yml`, by hand: Actions > Run workflow): it builds the map and the site and runs `work/deploy.mjs`, with `assets/minecraft/` and `.versions/` kept in the Actions cache.
It needs the repository secret `CLOUDFLARE_API_TOKEN`; a new file in `worker/migrations/` is not applied by it, so apply that before the merge.

What the build does (`work/build-site.mjs`):

- bundles `src/main.js` and gives JS and CSS a content hash in their names;
- copies only the textures that the code, CSS, pages and models mention. A texture is found if it appears
  as a quoted path (`"gui/sprites/widget/button"`), as `textures/….png`, or as `icon: "item_name"`;
- puts the textures of all blocks into one picture as well (`textures/blocks.png`), because 400 small files took a
  phone seconds, and asks for the large files together with the code (`src/early.js`);
- serves all heavy files from `/a/<hash>/…`, so browsers may keep them for a year and still see every
  change. The code keeps saying `./assets/…`; the build rewrites it and stops if an address is missed;
- turns the pictures in `assets/portfolio/` into WebP, so replacing a PNG is enough;
- saves a snapshot of the public GitHub activity for when GitHub does not answer;
- writes the simple mode (`work/simple-site.mjs`): the portfolio as one page without the game, `/simple/` in Russian
  and `/en/simple/` in English, and for search engines and AI assistants `/llms.txt`, `/llms-full.txt` and `/sitemap.xml`.
  `npm start` makes them on every request; `node work/check-simple.mjs` builds them into a temporary folder and checks them.

## Change the content

| What | Where |
| --- | --- |
| Name, projects, skills, experience, contacts | `src/portfolio.js` |
| Screenshot of a project | `assets/portfolio/<slug>.png`, 3:2; for the English simple page `<slug>-en.png` if there is one, otherwise a screenshot listed in `RUSSIAN_PICTURES` of `work/simple-site.mjs` is marked "Screenshot in Russian". Sorevis, Ayalito and smari have no screen to show, so the simple page has drawn cards of them (`<slug>-card.png`, `<slug>-card-en.png`, from `work/build-cards.mjs`); replace the file when there is one |
| Résumé | `assets/portfolio/resume.pdf`, published as `/resume.pdf` |
| The sections that can be opened | `SECTIONS` in `src/main.js` |
| Places one can teleport to: hotbar, compass, `/tp`, and `/#tp=<id>` in the address (a place or a project's house; the simple page links to them) | `WARPS` in `src/places.js` |
| What villagers, cats and animals say | `src/features/villagers.js`, `cats.js`, `animals.js` |
| What the allay writes in the chat where the visitor arrives | `TEXT` and `HOUSE` in `src/features/tour.js`; its own lines (hello, next stop, the end of the tour) are `TEXT` in `src/features/companion.js` |
| What the chat answers to plain words | `ANSWERS` in `src/features/console.js` |
| Advancements | `src/progress.js`; `gui.award("id")` gives one; `HINTS` there say how to get each |
| Picture for link previews | `assets/og.jpg`, 1200×630 |
| The simple mode, llms.txt, sitemap.xml | `work/simple-site.mjs`; akasymov's skin there and on the island is `src/skin.js`; what he can be hired for is `SERVICES` there |
| The 3D stage over the simple page | `src/stage/`: `boot.js` decides who gets it (nobody who asks for less motion or data, chose "As a list" or has no graphics card) and shows the loader, `stage.js` runs it and says at its head what a section is made of, a section is one file in `sections/` (projects, skills, experience, about, contact), fetched when it is near. Colours, by day and without weight, are in `palettes.js`; his poses and what he is made of in `figure.js` and `looks.js` (ice sees the picture behind him, so that is drawn first); large words in the picture are `letters.js`; the pass over the whole picture is `post.js`. What passes behind words sinks into the background, and words keep clear of him: `beside.js`. A window no wider than 11:10 gets the layout for a phone, in `viewOf()` of `stage.js` and in the media queries of `stage.css` alike. Its words are `STAGE_WORDS` in `work/simple-site.mjs`, the facts come from the page itself. `work/check-simple.mjs` walks through every section in both languages and many sizes: nothing may be cut or lie on something else. It also loses the stage in every way it can fail and looks whether the page then opens where one was. Models: `assets/stage/`, made by `work/build-stage-models.mjs` |
| Pictures of the island on the simple page | `work/simple-pictures/`: renders of the game, `hero-*-close` (the island near, for phones and most screens) and `hero-*-wide` (with the sky around, for very wide screens), by day and by night, and `place-*` for every place of `PLACES` in `work/simple-site.mjs` (`-ru`/`-en` where writing is in sight); the build makes the sizes |
| The ways to the simple mode: the third button of the title screen (where the game has Realms), the link of the loading screen, the button in the top left corner, the offer to whoever seems lost, the button under the nickname question | `#simple-button` and `#loading-simple` in `index.html`, `src/features/simple.js`, the "name" screen in `src/features/leaderboards.js`; the last choice is kept by `src/simple-view.js` |
| Who may crawl the site | `robots.txt` |
| The watchlist: the cinema, `/watchlist`, the simple page | `data/watchlist.json` |

A project with `paused: true` gets an "On hold" mark and no link; without `live` there is no link either.

The watchlist is `data/watchlist.json`, one title per line. To change a status, edit `"status"` on its line: `"watching"`,
`"planned"` or `"watched"`; for "watching" put the season and episode in `"season"` and `"episode"` (a number or `null`).
Keep the lines in the order watching, planned, watched, then run `node work/check-simple.mjs`, which checks the file.

## Files

| File | Job |
| --- | --- |
| `src/main.js` | starts everything, makes the `game` object, keys, mouse, hotbar |
| `src/hand.js` | the thing in the hand, drawn as the game draws a held item |
| `src/stay.js` | where the visitor was: a reload goes on there, with the game menu open |
| `src/features/` | what happens on the island, one file per thing; `index.js` lists them |
| `src/places.js` | where things are: read by the features and by the map builder |
| `src/player.js`, `src/interact.js` | walking, swimming, flying; what one points at |
| `src/gui.js`, `src/lang.js`, `src/styles.css` | title screen, menus, toasts, HUD; the texts |
| `src/progress.js` | advancements and statistics, kept in the browser |
| `src/chat.js`, `src/command-parser.js`, `src/commands.js` | the chat, how commands are read, the commands |
| `src/touch.js` | the buttons on phones, as in Pocket Edition |
| `src/world.js`, `src/blockmodels.js` | the world mesh, its light and collisions |
| `src/sky.js`, `src/postfx.js` | sky, snow, shaders |
| `src/reader.js`, `src/panels.js` | the panels of the portfolio and the name tags; what is drawn on them |
| `src/entities.js`, `src/poses.js` | creatures: the game's shapes and skins in one draw call, how they move |
| `src/mobs.js` | legs and eyes for them: where one can stand, the way there, walking, looking |
| `src/particles.js` | the game's particles, fireworks included |
| `src/features/` | what lives on the island: villagers, the owner, cats, animals, the allay, travel; what can be done: `blocks.js` (doors, levers, the bell, fires, beds), `forge.js`, `elytra.js`, `birthday.js`, `health.js` (hearts, fire, lava, death), `inside.js` (the view from under water, in lava or powder snow); what one remembers: `herobrine.js` (the shrine), `memories.js` (17 small scenes, their places are `MEMORIES` in `src/places.js`); `watchlist.js` (the watchlist screen and the cinema of `work/map/89-cinema.mjs`) |
| `src/github.js` | gets the GitHub activity for the page |
| `src/audio.js` | plays the sounds of the game, see below |
| `src/blocksounds.js` | which sound every block has |
| `src/music.js`, `src/features/noteblocks.js` | the music, the note blocks and the jukebox |
| `src/features/pavilion.js` | the music pavilion at the start of the parkour (`work/map/86-pavilion.mjs`): the temple bell and its count of strikes towards 108 for the New Year, the taiko drums, the koto |
| `src/features/footsteps.js`, `src/features/ambience.js` | steps, falls, wind, caves, fire, water |
| `src/features/multi.js`, `src/features/company.js`, `src/features/rounds.js`, `src/track.js` | the other visitors on the island: the line to the room and their bodies, who is where, the shared rounds, how a few positions a second become a walk; see "Playing together" |
| `worker/` | the Cloudflare Worker: `/api/...`, the owner's pages under `/admin/...` and the 404 answer |
| `work/` | tools: asset download, font, world import, map, build |
| `work/music/` | the scores of the music and the scripts that render them |

`/api/github` reads only public data of one account, without a token, keeps the answer for an hour and
falls back to the last good one. `/api/playlist` does the same for the playlist of the music room, see below.

## The map

`work/import-world.mjs` made `assets/imported/world.base.json` out of a downloaded world. Everything else is
built on top of it:

```bash
node work/build-map.mjs  # world.base.json + work/map/*.mjs -> world.json and models.json (npm run build does it too)
```

The files of `work/map/` run in the order of their names; each exports a function that gets `map` with
`set(x, y, z, "oak_stairs[facing=east]")`, `festive` (only there from December 1 to January 14), `dynamic` (a block with
states that the site can switch) and `name` (what stands there). Snow lies on roofs in patches; `snow(x, z)` covers the
roof of a column all over (the music room's, which its cherry would otherwise leave bare). Shapes used more than once, such as lamps and
stalls, are in `work/map-lib.mjs`. Coordinates come from `src/places.js`, so that the map and the features
cannot disagree. `?festive=1` and `?festive=0` in the address show the island with and without the decorations.

### The ways

Where the ways run and what they look like are two things.

- `work/map/ways/plan.mjs`, the plan: every way with its kind (`main`, the street from the clock to the club; `lane`, the streets
  past the houses; `garden`, the walks), its points, landings and steps, the places of the lights, the floors a way runs onto.
  To change a way, change its line there. Widths are 5, 3 and 2; a way with a `wide` of its own has no room for more.
- `work/map/ways/<name>.mjs`, a style: which stone lies on a block and what stands beside the way. `flagstones.mjs` is the one in use;
  `WAYS=<name> node work/build-map.mjs` tries another. Its pictures are drawn by `work/map/ways/stones.mjs`: stones of every size over
  a field of 8 by 8 blocks, cut into one picture for each block, and the snow that comes back over their edge. A picture for a single
  block shows five small stones at best, and from the eyes of a walker that flickers. The build writes them to `assets/minecraft`,
  which is not in git.
- `work/map/89-ways.mjs` brings them together. It tells the style about every block (kind, distance to the edge, direction,
  neighbours, what is beside it, crossing, corner, step, door, soft noise and `patches()` for clusters) and about every block of
  the two rows beside the way: how high a thing may stand there (`most`) and why (a door, a signpost, a glass case, a bench, the
  line of sight to the owner, to the clock or to the sign of a house). The head of the file describes the interface.

A new style is a new file. The build stops with `N things are wrong on the ways: ...` when a style puts something on a way, too high
beside it or into something else, and also when a later file of the map stands on a way. A good way has one stone for more than
half of it and three or four more of nearly the same brightness in clusters, no line of a dark stone along it, and an edge made by
snow, posts and hedges. Shapes of its own have names that begin with `way_`: the page and the checks take them for ground.

These hold for every style; run them after every change (the build writes what it laid to `work/map/ways/laid.json` for them):

- `work/check-paving.mjs`: no hole, nothing on a way, every step climbs the right way, nothing floats, no plant under a block, two blocks
  wide or more, eight blocks at most to the next light, nobody and no door behind a post. The player of `src/player.js` walks from
  every block to the next, from the main street to all of them and back, and never has to jump. It also prints the shares of the
  stones and how many blocks lie alone. `--all` lists every way.
- `work/check-props.mjs`: nothing stands where people walk between the places. `work/check-ways.mjs`: three blocks wide to every door.

## Features

A feature is a function that gets `game` (see `src/main.js`) and adds its part. The most used things:
`game.onTick(fn)` (20 times a second) and `game.onFrame(fn)`, `game.on("snowball", fn)` and `game.emit`,
`game.say(name, text)`, `game.hang(mesh)`, `game.setBlock(id, state)`, `game.changeBlocks([...])`,
`game.particles.burst(...)`, `game.audio.play(...)`, `game.gui.title(...)`, `game.gui.award("id")`,
`game.interact.addTarget(...)`, `game.travel.to("cats")`. Texts stay in the file of the feature as `{ en, ru }`.

## Mini-games

`src/games.js` holds what they share: the scoreboard, the clock, the hotbar of a game, the title at the end, the
best result. A game describes itself with `game.games.add({ id, name, begin, tick, end, rows, leash, ... })` and calls
`run.win(result)` or `run.lose(text, result)`. The five so far are in `src/features/`: `parkour.js` (its course is
`src/course.js`), `dropper.js` (`src/dropper-levels.js`), `tntrun.js`, `range.js`, and `lucky.js`, where a new surprise is
one more function in `SURPRISES`. Blocks that come and go are put by `src/blocks.js`; a state that stands nowhere on
the map has to be asked for with `map.need("sand")` in `work/map/70-games.mjs` or `86-lucky.mjs`. After a change of
the map run `node work/check-parkour.mjs` and `node work/check-dropper.mjs`: they play both through without a browser. `node work/check-tntrun.mjs`
plays TNT Run in a browser, honestly and in every way somebody has tried to gather time without running.
`node work/check-views.mjs` says what stands between the places where one arrives and the boards and the clock.
`node work/check-props.mjs` lists the things (lucky blocks, chests, lanterns, glass cases...) that stand in the middle of
a way between the doors, the warps and the spawn, or leave less than two blocks of it to pass; it must end with "0 things in the way".

## Playing together

Whoever is on the island at the same time sees each other: bodies with names over them, the chat (everybody reads it, and a
line floats over the head for a few seconds), snowballs, a wave (G). «На острове: N» at the top or Tab shows who is where (with
music playing a short press of Tab still frees the cursor for the player), on a phone the button with a head in the top row; `/tp name` goes to somebody. Parkour, the dropper, TNT Run and the range can be
played by several at once: starting one with somebody within reach, or «Позвать всех» in the hotbar of the game, opens a lobby
of 20 seconds, the others get an invitation (J or its button takes them to the start), all start after one countdown, and a board
shows the places. A game alone is as before, and its results go to the same tables either way.

- The room is `worker/room.js`: a Durable Object with hibernating WebSockets behind `GET /api/room` (Origin checked, 12 new lines a
  minute from one address by `ROOM_LIMIT`), one for 40 people, then the next. It checks every message by type, size and rate, closes a line
  that floods or has been silent for two minutes, gathers what has happened and sends it once in 150 ms. It decides what must be
  the same for all: who is in a round, when it starts, which blocks of TNT Run fall (only those near the runner who names them), who
  was last, and the clock when a page's own is off. A shared round runs on the clock on the wall, not on the ticks of a page, so the
  time on the screen and on the board is one. In a race the others are see-through when they come close.
- Lines of the chat pass `worker/words.js`, no AI is asked: swearing and sexual words become stars, a line with a slur is not passed on
  and its writer is told so. The rule looks at how a word begins, so ordinary words that only hold such letters stay as they are; new words
  go into its lists, `node work/check-room.mjs` holds the examples. A visitor is known to the others by a
  number and the nickname that `shown()` allows, nothing else; nothing said in the chat is stored or sent to Telegram, the note about a
  visit only counts («Играли вместе: N»).
- What it costs on the free plan is worked out at the top of that file and in its `cost()`: 5 requests an hour for somebody alone (a ping
  every 45 s that does not wake the room), about 400 for an hour among others, so a free day holds some 245 such hours. Past `ROOM.daily`
  messages the others stand still until the next day (UTC), and the chat goes on.
- Two switches: `/admin/room` (from the panel, at once, kept in the table `settings`) and `ROOM=off` in the Worker's variables. Without the
  room the island is the one-visitor island it always was.
- `npm start` runs the same room code on `ws` (`server.js`, `ROOM=off` works there too): open two windows, one of them private.
  `node work/check-room.mjs`, also part of `work/check-worker.mjs`, plays visitors on fake sockets: joining, batching, limits, floods, words, rounds,
  the switches, the costs, and the smoothness of `src/track.js`. `node work/check-together.mjs` opens three pages in a real
  browser against `npm start`: they see each other walk, chat, and play a round of TNT Run.

## Commands

T or Enter opens the chat, `/` opens it with a slash; on phones there is a button at the top. `/help` lists
everything. The grammar, the suggestions and the error messages are those of the game. A new command:

```js
game.commands.add({
  name: "pizza", help: { en: "orders a pizza", ru: "заказать пиццу" },
  args: [arg.choice("size", ["small", "large"]), arg.integer("count", { min: 1, optional: true })],
  run: ({ size, count = 1 }) => game.gui.chat(`${count} x ${size}`)
});
```

Several forms of one command: `forms: [{ args, run }, ...]`. The kinds of arguments are in
`src/command-parser.js`. Whatever is typed or comes from GitHub is put on the page as text, never as HTML.

## Who answers

Plain words in the chat go to whoever stands nearest, a villager or the allay. `/api/talk` (`worker/talk.js`) lets an AI
model play them; what each of them knows comes from `src/portfolio.js`, how they talk is in `worker/people.js`. They
chat like neighbours, not like an advert: his work, a link or `/hire` comes up when the visitor asks for it, and "what
is there to do?" gets two or three places with their `/tp`. Swearing at them gets a comeback that makes sense, with a
mild word of their own (бля, хрен) to pick from; swearing from delight ("охуенный остров") is taken as the compliment it
is (`rough()` in `worker/talk.js`). Swearing and crude jokes are for whoever has said "I am 18 or older" (`src/adult.js`,
`adult: true` in the request): everybody else gets the same sharp answers without a swear word, a line of a model that swears
all the same is thrown away, and whoever swore reads once where 18+ is turned on. What is for adults goes to no model of Workers AI:
a message with swearing or crude words, a request for a crude build or picture (`grown` in `worker/talk.js`, `worker/builds.js`,
`worker/pictures.js`) and a crude nickname are asked of the owner's computer alone, and with it off the visitor is told so.
Only what the words do not show, a cloud model may still be the one to sort. `tidy()` keeps only the line itself: a model's notes to itself, stage directions or
English words inside a Russian answer are dropped, or the model is asked again; his tools, the sites smari takes links
from and commands stay. A long answer ends at the last whole sentence within about 220 characters (a joke gets more), so
that it fits the chat on a phone. They do things too: the model writes `[name]` or `[name word]` behind its line,
`worker/deeds.js` lets through what this one may do, `src/features/deeds.js` does it, in the world of that visitor only;
`[lead commits]` and `[tp commits]` take the visitor to a place of `/tp`, led by the allay or at once. With every
question goes where the visitor is (`src/features/where.js`: the named boxes of `REGIONS` in `src/places.js`, what
stands or walks near, what is under the crosshair), so that "where am I?" and "what is this?" have an answer. Without an
answer from the server `src/features/plain.js` finds out from the words what was asked for.

The first model asked is akasymov's own (`worker/own.js`: its computer calls the Worker, nothing is open on it), then
the free ones of Workers AI. Names and best results are in `worker/players.js`, the note about a visit is
`worker/visits.js`; both use the D1 tables of `worker/migrations/`.

## The free share of Workers AI

Workers AI gives the whole account 10,000 neurons a day, counted by UTC days (00:00 UTC is 05:00 in Tashkent), and the same
share pays for the talk when akasymov's computer is off, the nicknames, the builder and the pictures. Once it is gone, every
call answers 4006 until midnight UTC. So every call of `env.AI` goes through `metered()` of `worker/budget.js` (wrapped round
`env` in `worker/index.js`, by the address: `/api/pictures` counts as pictures, `/api/talk` as the talk, `/api/plan` and
`/api/builds` as the builder, the rest as the nicknames):

- every call adds its estimate to the D1 table `ai_budget` (one row per UTC day and kind, one UPSERT after the answer, in
  `ctx.waitUntil`). The estimates come from Cloudflare's price list, written down in `PRICES`: language models by the tokens the
  answer reports, FLUX.2 [klein] about 104 for a picture of 768 px, FLUX.1 [schnell] about 77;
- the talk, the nicknames and the builder stop asking Workers AI at 7,000 (`LIMITS.others`): they fall back to the owner's model,
  to the list of words or to "busy", as they did when the cloud did not answer. The pictures stop at 9,500, so that about 25
  pictures stay possible on a day of much talk;
- a 4006 closes the day at once for everything, in the isolate and in the ledger (`kind = 'out'`), so nothing asks again;
- an isolate reads the ledger at most every 30 seconds and adds its own calls meanwhile;
- `/admin/home` says "ИИ сегодня: ~N из 10 000 нейронов: жители …, ники …, постройки …, картинки …", and what has stopped asking
  Workers AI until 05:00.

The allay used to speak its lines aloud as well; the owner found the voice grating, so it writes in the chat only, and
`/api/speak` is gone. The D1 table `voices` it left behind is not read any more.

## The owner's buttons

The bot that writes to akasymov takes no updates: another program of his reads them with `getUpdates`, and a webhook would
break it. So every button under its messages is a link to a page under `/admin/...` that only the Worker can sign
(`worker/admin.js`: an HMAC over the action, its parameters and an expiry of 14 days, 30 for the panel below, with a key
derived from `TELEGRAM_TOKEN`). Opening a link only shows what would happen; the button on the page does it. Every page ends
with a link to the panel, and a link that does not work offers to send a fresh one.

- The panel (`worker/panel.js`): `/admin` is public and has one button, "Прислать ссылку в Telegram": the bot sends the owner a
  link to `/admin/home` (`sendMessage` only), at most one a minute and ten a day, and the page says the same to anybody
  (`ADMIN_LIMIT` per address as well). `/admin/home` leads to the builds, the pictures, the nicknames and the watchlist suggestions, and says how much of the day's free share of
  Workers AI is spent.
- `/admin/builds` (also the button "Все постройки" under every new build): every build of the AI builder and by hand, newest first, 50 a
  page, with tabs for the general gallery, 18+ and the hidden ones, search by words, nickname or number, and a small picture of
  each drawn from its plan by the builder's own code (`src/sketch.js`: from above the south-east corner and from the south).
  The owner's browser draws it (`src/sketch-page.js`, bundled by `work/build-site.mjs`, which tells the Worker its hashed
  address): in the Worker a sculpture took about 20 ms of CPU, twice what a request may take on Workers Free.
  "Убрать" (asked first, also for several ticked at once) hides a build from the gallery, the plot, `/api/builds/:id` and likes;
  the row stays (`builds.removed`) and "Вернуть" brings it back. "Удалить навсегда", for hidden ones only, deletes the row, its
  likes and the words and plan of its ticket, so it cannot be saved again. A visitor whose browser kept a hidden build from the
  gallery loses it from the plot at the next visit.
- `/admin/pictures` (`worker/pictures-admin.js`, also "Все картины" under every new picture): the pictures of the Montix house
  the same way, with tabs for the general gallery (the only ones on the walls), 18+ and the hidden ones, and each picture
  itself through `/admin/picture-image`, signed like the page: a hidden picture is served nowhere else.

- Under a visit: "Сменить ник" and "Все ники" (`worker/rename.js`). The new name obeys the rules of a name a visitor picks,
  the old one cannot be taken again, and the visitor's page takes the new name within a minute with a notice in the chat.
  "Все ники" shows what the AI has said of each name and has a button "Разобрать ники ИИ" (`/admin/nicks`): it asks the AI
  about every name from before, ten at a press, and presses again by itself until none is left.
- Visitors may suggest a title for the watchlist (`worker/watch.js`): `POST /api/watch/suggest { title, comment, lang }`
  -> `{ ok: true }`, 400 or 429; the owner gets "Одобрить" / "Отклонить"; `GET /api/watch/suggested` lists what he has approved.

The tables `renames`, `watch_suggestions`, `nicks`, `admin_links` and `ai_budget`, and the columns `players.rated`,
`builds.removed`, `pictures.adult` and `pictures.removed`, are made by the Worker itself when they are first needed.

## Nicknames and 18+

An AI looks at every new or changed nickname (`worker/nick.js`, called from `rate()` in `worker/players.js`): the owner's own
model first, then Qwen and Gemma of Workers AI, with a short English question that wants `{"class": ...}` back.

- `ok`: as it is.
- `adult` (swearing, sexual, crude): the name is kept and the visitor plays with it as usual. Everybody else sees
  "Игрок 18+ #tag" / "Player 18+ #tag" in the tables and under watchlist suggestions, unless their browser shows 18+; the
  owner's message about a visit shows the real name with "(18+)".
- `refused` (slurs, hate against a group, a real person with an insult, threats, crimes): the name is not taken and the
  visitor is asked for another. An old name refused later is shown as "Player #tag" to everybody, and the visitor's page asks
  for a new one.

The answer is kept by the name as it is compared (table `nicks`), so a name is asked about once; names from before are asked
about when they are next shown. When no model answers, a list of words decides and the name is asked about again an hour
later; the sure part of that list also overrules a model that says `ok`. Questions are limited: 8 a minute from one address
(`NICK_LIMIT`), and a day 10 to Qwen, 40 to the cloud, 600 in all, because the cloud's free share is the talk's as well.

Whether a browser shows 18+ is `localStorage.voxelAdult === "1"`, set only after the visitor has said "I am 18 or older"
(Options, "Show 18+"); every part that shows 18+ things reads that key itself (`ADULT` in `src/settings.js`). The tables then
ask `/api/scores?adult=1`. `shown()` in `worker/players.js` is the one place that decides what others see of a name.

## Seats and views

What can be sat on is decided in one place, `SEATS` in `src/seats.js`, by the name of the block: cushions (`cushion_*`,
the cinema's `cushion_cinema` and `cushion_cinema_low` among them), stools, chairs, sofas and benches, and a flat stair
that stands as a bench on a floor: a whole block under it, a floor before it that goes on beside the legs, nothing but
air, a carpet or a table top where the legs go (a lower slab there makes it the edge of a roof or an awning), and no
flight of steps. In the cinema (`CINEMA.box` in `src/places.js`) every seat from which the screen can be seen faces the
screen; the cashier's stool behind the lobby wall faces the desk. `[seat=true]` on a stair or a slab makes it a seat,
`[seat=false]` takes one away. `src/features/sit.js` sits down on a right click or a tap, within reach and no higher than a
step above the feet; Shift, Space or the button "Stand Up" gets up. After a change of the map `node work/check-seats.mjs`
counts the seats by place and must end with "0 seats that are not right" (a block in the sitter's body, or nowhere to
stand up); `--all` lists every seat. It does not see the presents of `PRESENTS`: a chest before a seat takes it away.

F5 changes the view as in the game: from the eyes, from behind, from the front (`src/features/view.js`, with the body of
the visitor and its skin; the camera comes closer where a wall is in between, and where there is no room at all, on a
bench against a wall, it looks at the player from a side with room). On a phone the camera button at the top does the
same. F1 hides the HUD and the hand. On the title screen and in menus F5 reloads the page as usual.

## Finding the way

`src/places.js` says where everything that names a place stands, `work/map/88-guides.mjs` builds it, the features write on it
and make it lead there. `GUIDES`: the signposts where ways cross, with arrows. `FLAGS`: tall flags where the way to a place
turns off, seen from the spawn. `LANDMARKS`: the large boards on the tower, on the gates of the mine and of the dropper and on the well. `ISLAND_MAP`: the map at the
spawn, the same as the map of M (`src/features/overview.js`, the parts are `DISTRICTS`; those with a `short` name are on the
board). Letters come from `src/features/signs.js`: `writeAll` puts any number of boards into one draw call. After moving one
of these build the map and run `work/check-props.mjs` and `work/check-paving.mjs`: nothing may stand on a way.

## The glass cases

Every house but Genesis has a case with the project in miniature. All of them stand in the beds round the pavilion where
visitors arrive, clear of its bridges, their backs to it, each facing the street or the square with its house, so that none is in front of a
door, a board or a villager and nobody has to walk round one. The arrows "Glass cases" of the signposts say where to look. Where: `STANDS` in `src/places.js`; the scenery,
`work/map/89-stands.mjs`; the people and their small scripts, `src/features/stands.js`. The people of Genesis live by rules of
their own in `src/features/genesis.js`.

## The Montix pictures

In the Montix house a visitor writes at the lectern before the altar what to draw (`/tp montix`). The client is
`src/features/pictures.js`, the Worker `worker/pictures.js`, the frames and the lectern `PICTURES` in `src/places.js`.

- A language model sorts the request and puts it into English (`SORTING`), the owner's own model first when its line is up, so
  that a picture costs only its painting. Its word is one of four:
  - `ok`: for everybody, on the walls and in the gallery;
  - `adult`: drawn, but shown only in the gallery's 18+ tab, behind the same question as the builds' 18+ (`src/adult.js`), never
    on the walls: crude jokes, toilet humour, swearing, horror with blood, drink, smoking, swimwear, flirting. Drawn by
    the owner's own painter alone, never by the cloud's; with his computer off the visitor reads «Картины 18+ рисует только
    компьютер хозяина». Asked for by a page
    that has not said "I am 18 or older" it is not drawn: 403 `age`, the page puts the question and sends the request again;
  - `explicit`: nudity, genitals in any form, sex, fetish, underwear: drawn only by the owner's own painter (FLUX.2 klein on his
    computer, the request as it is), for the 18+ tab only; while that computer is off, and by the cloud's painters, never: the
    visitor reads «Откровенное рисует только компьютер хозяина»;
  - `refused`: not drawn, «Такое рисовать не буду»: anything flirty or sexual with someone who looks like a child, a real person
    in a sexual, humiliating or violent scene, sex without consent, hate symbols, crimes.

  Word rules (`listed()`) read both the visitor's words and the English and only make the word stricter, so a model talked into
  "ok" does not pass a nude through; without a model's word nothing is drawn. Then FLUX.2 [klein] 4B draws 768 px; FLUX.1
  [schnell] stands in when klein does not answer.
- The bytes live in D1 (table `pictures`, made by the Worker; `adult` and `removed` were added later), 768 px and 256 px for the
  walls. `IMAGES` (the Images binding; its free plan transforms 5,000 a month and never bills) makes them JPEG; without it the
  original is kept. Images are cached at the edge for a day.
- Limits: 3 a minute from one address (`PICTURE_LIMIT`, namespace 7040); a day 4 for one player, or for one visit of whoever
  has no name; 8 for all who send neither, together; 8 in any hour and 24 in all; 120 sorted requests; and the free share of
  Workers AI, see above. When the day is over the answer is 429 `{ error: "today", until }` (`mine: true` for the visitor's own
  share), and the page says when pictures come back in the visitor's own time: «Бесплатные рисунки на сегодня кончились. Снова
  можно с 05:00»; until then the lectern says it at once and does not take a request. A failure that passes stays «Попробуйте
  через минуту».
- The walls show the 3 newest general pictures (north-east) and the 3 most liked of the rest (north-west, over the screens); they
  load only when one is near the house. A frame opens its picture, and the picture the gallery (New, Best, 18+), with likes; so
  does the lectern. `GET /api/pictures?adult=1` lists the 18+ ones, which no other list has.
- A name deleted by its player (or gone after 90 days) goes from the pictures too; one marked 18+ shows as "Player 18+ #tag".
- There are no videos: a picture may be shown as a "living picture", slow drift and snow or light in the browser.
- The owner gets every new picture quietly in Telegram with "Убрать", "В 18+" or "В общую" and "Все картины" (signed links,
  see above).

## The mine

`work/map/89-grotto.mjs` grows the lush caves by the rules of the game's own world generation: moss patches on floor and
ceiling, clay pools, azaleas with their roots, cave vines, spore blossoms, dripstone, glow lichen. `89-miners.mjs` lays the
trodden ways and puts down what the miners use; the shapes are in `01-furniture-mine.mjs`.

## Hearts, lava, water

`src/features/health.js` gives the visitor the ten hearts of survival, with the game's numbers: lava takes 4 points every half
second and sets them on fire, a fire block 1 every half second, burning 1 a second for 8 seconds after, a magma block 1 every
half second unless one sneaks (not under water: the bubble lift of the tower ends on magma). Water puts the fire out. Whoever is not hurt for 3 seconds gets a point back every 2. At nothing
left the death screen says what it was, and "Respawn" takes them to the last place they stood on with nothing hot within two
blocks (the spawn at first). Creative and spectator mode, flight, a minecart or a seat, building by hand on the plot, and the mini-games keep everyone
unhurt. In lava one moves slowly, as in the game, and walking back against the edge lifts one out (`wade()` in
`src/player.js`), no jump needed. Nobody walks into lava or fire by mistake: `work/map/92-hot.mjs` puts a low wall wherever one
more step from a place one can walk to would go into it (the rules are in `work/hot.mjs`), and `node work/check-lava.mjs`
checks the built world from the spawn and every warp. By the hall of skills the diamond stands out in the pool and a wall
runs along the way (`work/map/86-nostalgia.mjs`).
`src/features/inside.js` looks at where the camera is (behind the head with F5): under water the fog of `src/sky.js`
(`uMedium`) closes in to a few blocks of blue and sounds go dull, in lava to about one block of orange, in powder snow to two of
white. `node work/check-signs.mjs` lists every sign, board and banner with nothing to hang or stand on.

## The plot: the AI builder and building by hand

The plot (`BUILDS` in `src/places.js`, `work/map/93-builds.mjs`) is 34 by 34 blocks and 32 high. At the lectern the AI makes
a plan (`src/plan.js`) and `src/builder.js` turns it into blocks. Every storey of a build has a floor of its own and a way up:
`node work/check-worker.mjs` builds a few hundred plans of all styles, looks under every room, and walks into each of them from
the edge of the plot with the visitor's body and step (`work/plot-walk.mjs`), without jumping.

Whoever stands on the plot can build by hand (`src/features/creative.js`), as in the game's creative mode, in their own world
only: break, place, take a block, fly, undo, and the creative inventory with a search. Clearing the plot can be undone as well;
before a build of the gallery takes the place of an unsaved one, the visitor is asked.

The search (`src/find.js`) takes Russian and English in one request, a word typed in the wrong keyboard layout ("cntrkj"), Russian
in Latin letters ("steklo") and English in Cyrillic ("гласс"), other forms of a word, slips, everyday words ("чтобы сидеть",
"кухня", "новый год"), colours, and a minus ("стекло -красный"). It runs in the page and asks no model. When it read a request
otherwise than it was written, the title of the window says how; Enter puts the first block into the hand. New words go into
`MEANT`, `SHADES` and `SAID`, then `node work/check-find.mjs`; `node work/check-find.mjs "a request"` shows what one finds.

- `src/creative.js` is the catalogue: the names of the 1634 blocks in both languages and their tabs. The page, the map and the
  Worker read it: a block that is not in it cannot be saved. It holds every block of the game (26.3) that can be seen, the 51
  paintings, cushions, item frames, and the furniture of this map. The game's own names come with `hand.json`.
- `work/map/93-builds.mjs` lists the states a hand can put (`ways()`), `src/placing.js` has the rules of the game for them: what
  grows on what, what holds on to what, which way a block turns, how it joins its neighbours, how many of a kind go into one
  block, what falls when they go. A state that was offered once has to stay in the list, or a saved build with it does not open.
- Some stand lit or awake as soon as they are put, on purpose and unlike the game: a redstone lamp, copper bulbs, candles, a
  creaking heart, a respawn anchor, a vault, a trial spawner, an end portal frame. Crops stand full grown, a chiseled
  bookshelf is full. There is no redstone here, no flint and no ender eye to wake them with, and a build wants their light
  (`BEST` in `work/map/93-builds.mjs`). A sea pickle glows on dry land too. Furnaces are cold, as in the game.
- The island keeps the look of 1.21.10. Only what that version does not have, and how a thing is held and shown in a slot,
  comes from 26.3 (`LATER` in `work/fetch-minecraft-assets.py` and `work/fetch-minecraft-sounds.py`, pinned by checksum).
- `work/bundle-made.mjs` (part of `npm run fetch-assets`) makes models of what the game draws as creatures: chests, shulker
  boxes, heads, banners, statues, paintings. Their large pictures are cut into tiles of 16 x 16, which is what the world keeps.
- `work/build-map.mjs` writes it all to `assets/imported/hand.json`, which the page loads near the plot. The pictures only the
  plot needs are in a second array (`world.extend()`, `uMore` in the shaders), loaded with it; both arrays hold 2048 pictures at
  most, for phones. `npm run build` packs them into `more.png`, and the flat pictures of the slots into `flat.png`.
- What one bumps into is the model of a block, or the box the game has for it where that is another one (`BUMPS` in
  `src/world.js`: a campfire, a stonecutter, soul sand); one points at what is drawn.
- `src/items.js` draws a block for a slot and for a hand, turned and lit as the game says of it (`display` in its models);
  `src/hand.js` holds it before the eyes with the game's own numbers, `items.lend()` gives it to a figure or the allay.
- `src/handmade.js` is the form a build by hand is kept in: a palette and runs over the whole plot. The gallery keeps it like an
  AI build with `model = 'hand'` (`POST /api/builds/hand`); its title is sorted as the requests are, and the owner's list draws
  it. After new blocks run `node work/sketch-colours.mjs`, so that the list knows their colours.

## Sounds and music

`npm run fetch-assets` also downloads the original sounds (`work/fetch-minecraft-sounds.py`, needs `ffmpeg`) into
`assets/minecraft/sounds/`, which is not in git. They are packed by subject; the site fetches a pack when it needs it.

- `audio.play("entity.fox.ambient", { at: [x, y, z], volume, pitch, loop })` takes the game's names, whole or short
  (`"fox_ambient"`, `"chest_open"`). Loudness and pitch are already those of the game, the options multiply them.
- `audio.blockSound("oak_planks", "step" | "fall" | "dig" | "break" | "place", at)` finds the sound of a block.
- A sound that is missing: add its event to `PACKS` in the download script and run it again.
- `node work/check-sounds.mjs http://localhost:4173` plays everything once in a browser and reports what stayed silent.

The music in `assets/music/` was written for this site. The scores are in `work/music/pieces.py`; `score.py` checks
them on paper, `render.py <folder of the Salamander Grand>` plays them into MP3 files.

## The music room

A small house by the lantern path to the hot spring (`work/map/88-records.mjs`, `RECORDS` in `src/places.js`, `/tp playlist`)
where the owner's own recordings play. `src/features/playlist.js` fills two boards with his Yandex Music playlist (the address
is `links.music` in `src/portfolio.js`): its name with a link to it and the list of its tracks; on the way in the player of
`src/radio.js` slides out. It plays his recordings in full, in the order of that playlist, and its button «Слушать в Яндекс
Музыке» opens the playlist itself, where it can be heard; without any recordings yet the panel says so and shows only that
button. On a computer Tab frees the cursor for its buttons without the game's menu; a click on the game takes it back. The
player goes on when the visitor leaves, as a small one in the lower right corner, until it is closed (a name too long for it
slides to its end and back; on a phone it hides while the card of a hotbar slot or, held sideways, a big title is shown, and
moves to the left while a mini-game's scoreboard takes the right side); while it plays, the game's music and the note blocks
keep quiet. Its sound goes through the game's music channel, so the game's mute and music volume apply, and it starts only
after a click on the page, as browsers want.

`GET /api/playlist` (`worker/playlist.js`) reads the public playlist from `api.music.yandex.net/playlist/<uuid>`, without a
login, and passes on only the name, the tracks (title, artists, length, album and the address of its cover) and the revision.
The answer is kept in the data centre's cache and renewed in the background after five minutes, and every 20 minutes by the
cron, so the owner's additions and removals show by themselves; if Yandex does not answer, the last good list stays for 30
days (D1, then the copy the build keeps in `assets/playlist.json`). `work/fixtures/yandex-playlist.json` is a real answer, cut
to six tracks and without the account, for `node work/check-worker.mjs`.

He uploads his recordings on `/admin/music` (`worker/music.js`, a signed page like the others): MP3, M4A/AAC, OGG/Opus, FLAC or
WAV, up to 60 MB a file, as the Worker takes bodies up to 100 MB. Several files can be picked at once: each gets a card, they
go one after another with a bar each, one that fails keeps its card and its reason while the rest go on, and a line at the end
says what came of it. The page reads the title, the artist, the cover and the length from each file before it goes, and finds
the track of the playlist it is a recording of (`worker/match.js`, run in his browser): the same name after folding (case, ё,
punctuation, the two alphabets of Russian names), then without brackets, guests, version words and words such as «кавер» or
"cover", then a close one; where it is not sure, it links nothing and offers the three closest. A track has one recording at
most (a unique index in D1; another one is warned and takes the track over only when he says so). Every recording shows its
track, with a searchable list of the playlist to change it or to take it away; «Подобрать пары» looks again for the ones without
a track, and «Осталось записать: N из 122» lists the tracks that have none yet. The room plays them in the playlist's order
(recordings without a track after the rest, in the order they came) and follows it when the playlist changes; once he moves one
by hand (arrows, or dragging on a computer) the order is his, and «Как в плейлисте» brings the playlist's back. A recording of a
track without a cover of its own shows the track's cover from Yandex Music, and an empty title is the track's. He can also edit,
hide, replace and delete. Every change is a POST to the signed address; an upload is the file itself as the body, refused by the
signature before a byte is read and by its first bytes, not its name, and streamed into R2 (`MUSIC`, the bucket
`akasymov-music`). What is known of them is the D1 table `recordings` (and the row `recordings-order` of `kept`), made by the
Worker. `GET /api/music` lists the visible ones in the room's order, `GET /api/music/<id>?v=<version>` plays one with Range and
`GET /api/music/<id>/cover` is its picture; the version changes with the file, so a replaced file is fetched again.
`node work/check-music.mjs` (run by `check-worker.mjs` too) tries all of it with D1 and R2 in memory, the matcher on the real
titles of the playlist among it.

## Licences

See `credits.html`. The site is a personal, non-commercial page and is not connected with Mojang or Microsoft.
