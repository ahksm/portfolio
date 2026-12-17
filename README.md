# akasymov.com

A portfolio you walk through: a Minecraft world in the browser (Three.js, plain ES modules, no
framework). Six lanterns stand around the spawn; each opens a panel with a part of the portfolio.
English and Russian.

## Run it

Needs Node.js 22 or newer. Works on Windows, macOS and Linux.

```bash
npm install
npm run fetch-assets     # once: downloads the game's textures, font and models
npm start                # http://localhost:4173, straight from the source files
```

`fetch-assets` also needs Python 3 with three packages: `python3 -m pip install pillow fonttools brotli`.

The Minecraft files land in `assets/minecraft/`. That folder is git-ignored on purpose: the files
belong to Mojang and Microsoft, so this repository does not hand them out. They come from Mojang's own
servers (client 1.21.10 and the Bedrock sample pack for the touch buttons).

## Build and deploy

```bash
npm run build            # writes dist/ (the site) and .cloudflare/output/ (what gets uploaded)
npm run deploy           # builds, then uploads with the Cloudflare CLI (first time: npx cf auth login)
```

Check without uploading: `npm run build && npx cf deploy --prebuilt --dry-run`.
To look at the built site: `cd dist && PORT=4174 node ../server.js`.

What the build does (`work/build-site.mjs`):

- bundles `src/main.js` and gives JS and CSS a content hash in their names;
- copies only the textures that the code, CSS, pages and models mention. A texture is found if it appears
  as a quoted path (`"gui/sprites/widget/button"`), as `textures/….png`, or as `icon: "item_name"`;
- serves all heavy files from `/a/<hash>/…`, so browsers may keep them for a year and still see every
  change. The code keeps saying `./assets/…`; the build rewrites it and stops if an address is missed;
- turns the pictures in `assets/portfolio/` into WebP, so replacing a PNG is enough;
- saves a snapshot of the public GitHub activity for when GitHub does not answer.

## Change the content

| What | Where |
| --- | --- |
| Name, projects, skills, experience, contacts | `src/portfolio.js` |
| Screenshot of a project | `assets/portfolio/<slug>.png`, 3:2 |
| Résumé | `assets/portfolio/resume.pdf`, published as `/resume.pdf` |
| The lanterns and their order | `LANTERN_SECTIONS` in `src/main.js` |
| Picture for link previews | `assets/og.jpg`, 1200×630 |

A project with `paused: true` gets an "On hold" mark and no link; without `live` there is no link either.

## Files

| File | Job |
| --- | --- |
| `src/main.js` | start, controls, movement |
| `src/touch.js` | the buttons on phones, as in Pocket Edition |
| `src/world.js`, `src/blockmodels.js` | the world mesh, its light and collisions |
| `src/sky.js`, `src/postfx.js` | sky, snow, shaders |
| `src/lanterns.js` | the lanterns, the open panel in the world, the fox-fire |
| `src/panels.js` | draws the panels on a canvas |
| `src/entities.js`, `src/poses.js` | creatures: the game's shapes and skins in one draw call, how they move |
| `src/mobs.js` | legs and eyes for them: where one can stand, the way there, walking, looking |
| `src/particles.js` | the game's particles, fireworks included |
| `src/features/` | what lives on the island: villagers, the owner, cats, animals, the allay, travel; what can be done: `blocks.js` (doors, levers, the bell, fires, beds), `forge.js`, `elytra.js`, `hole.js`, `birthday.js`; what one remembers: `nostalgia.js` (the portal to the old textures), `herobrine.js` (the shrine), `memories.js` (18 small scenes, their places are `MEMORIES` in `src/places.js`) |
| `src/github.js` | gets the GitHub activity for the page |
| `src/audio.js` | plays the sounds of the game, see below |
| `src/blocksounds.js` | which sound every block has |
| `src/music.js`, `src/features/noteblocks.js` | the music, the note blocks and the jukebox |
| `src/features/footsteps.js`, `src/features/ambience.js` | steps, falls, wind, caves, fire, water |
| `worker/` | the Cloudflare Worker: `/api/github` and the 404 answer |
| `work/` | tools: asset download, font, world import, build |
| `work/music/` | the scores of the music and the scripts that render them |

`/api/github` reads only public data of one account, without a token, keeps the answer for an hour and
falls back to the last good one.

## The old look

Behind the portal the world wears the textures of Beta 1.7.3. `npm run fetch-assets` takes them from Mojang: the pack
"Programmer Art", and the wool of the old client, which the pack no longer has. `work/bundle-old.mjs` packs them into
`textures/old/` and `models/old.json`; the page loads them when somebody walks through. Nothing is rebuilt: `dress()` in
`src/world.js` and `src/entities.js` swaps the pixels.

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

## Licences

See `credits.html`. The site is a personal, non-commercial page and is not connected with Mojang or Microsoft.
