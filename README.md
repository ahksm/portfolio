# Voxel Portfolio

A playable, Minecraft-styled portfolio. You explore a world of floating sky
islands: a central hub with bridges to four section islands (Projects, About,
Skills, Contact). Each island has a **lectern** whose book opens a Minecraft
written-book GUI with that section's content. A **nether portal** on the hub
travels to a nether dimension, and a **lever** opens a mechanical hatch to a
secret treasure vault below the hub.

It uses authentic Minecraft assets — block/item/GUI textures, the bitmap font,
and sounds/music — imported from a local Minecraft installation, rendered with
Three.js.

## Run

```bash
npm install
npm run start
```

Open `http://localhost:4173`.

## Controls

- `W A S D` to move, mouse to look, `Space` to jump
- `E` (or click) to interact — read a lectern's book, pull the lever
- Left click to mine a block, right click to place the selected block
- `1`–`9` to pick a block from the hotbar
- Walk into the nether portal to travel between dimensions
- Pull the lever on the hub to open the secret vault hatch, then drop in
- Toggle music/sound with the `♪` button (top-right)

Fall off an island and you respawn back at the hub.

## Customize

Edit the `portfolio` object near the top of `src/main.js`:

- `owner` / `role` — shown on the hub sign and start screen
- `links` — email, GitHub, LinkedIn, resume (the Contact book)
- `projects` — `title`, `blurb`, `tags`, `live`, `code` (the Projects book)
- `skills` — list shown in the Skills book
- `about` — lines shown in the About book

The island layout lives in the `SECTIONS` array just below it.

## Minecraft assets

Game assets live under `assets/minecraft/`, mirroring the layout inside a
Minecraft client jar:

```text
assets/minecraft/textures/block/   block textures + manifest.json
assets/minecraft/textures/item/    item textures + manifest.json
assets/minecraft/textures/gui/     HUD/GUI sprites (hotbar, crosshair, hearts…)
assets/minecraft/textures/font/    bitmap font atlases (ascii.png, accented.png…)
assets/minecraft/font/             font definition JSON (glyph layouts)
assets/minecraft/sounds/           sounds + music/ + records/ (.ogg)
assets/minecraft/sounds/audio-manifest.json   curated SFX + music playlists
```

How they are used:

- **Textures** — `src/main.js` loads real block PNGs from
  `assets/minecraft/textures/block/`. Grass tops and leaves ship grayscale and
  are tinted with the classic plains biome colors at runtime. Any block named in
  `manifest.json` is loaded; anything missing falls back to a procedural texture.
- **Font** — `src/font.js` reads the `ascii.png` glyph atlas, measures each
  glyph's width, and renders authentic variable-width text (with the drop
  shadow) for in-world signs and the start-screen title.
- **GUI** — the hotbar selection frame, crosshair, and hearts use the real HUD
  sprites; hotbar slots show real block-face textures.
- **Audio** — `src/audio.js` plays dig/place sounds per block material, UI
  clicks, portal effects, and a shuffled background-music playlist. The mute
  toggle (♪) is in the top-right of the HUD.

### Re-importing from your Minecraft install

`work/import-minecraft-assets.ps1` extracts block/item/GUI/font textures, the
font JSON, and every sound from the newest installed version:

```powershell
powershell -ExecutionPolicy Bypass -File work\import-minecraft-assets.ps1
```

Pass `-MinecraftDir` or `-VersionName` to target a specific install/version.
After importing, regenerate the curated audio playlists if sounds changed.

> Note: Minecraft assets are Mojang's property. They are bundled here for a
> personal project; do not redistribute them.
