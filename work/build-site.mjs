// Build the public site into dist/ (bundled JS plus the textures it really uses)
// and into .cloudflare/output/, which `cf deploy --prebuilt` uploads with the Worker.
// assets/minecraft/ is git-ignored; fill it once with `npm run fetch-assets`.
import { execFileSync } from "node:child_process";
import { read as readPlaylist } from "../worker/playlist.js";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname } from "node:path";
import { build } from "esbuild";
import sharp from "sharp";
import { loadAndParseConfig } from "@cloudflare/config";
import { cleanBuildOutputDir, getWorkerBundleDir, writeAssets, writeRootConfig, writeWorkerConfig } from "@cloudflare/build-output-utils";
import { collect, complete } from "../worker/github.js";
import { rootJsonLd, TEXTURES as SIMPLE_TEXTURES, writeSimpleSite } from "./simple-site.mjs";

const from = "assets/minecraft";
for (const file of ["models/block-bundle.json", "models/made.json", "sounds/sounds.json"]) { // made.json: since the blocks of 26.3
  if (!existsSync(`${from}/${file}`)) throw new Error(`${from} is empty or out of date (${file}): run "npm run fetch-assets" first`);
}

// The map first. world.json lies in the repository, but whoever changes work/map/ rarely commits it (it is one line of a
// megabyte): from 21 to 22.12.2026 the site showed the old streets with the new signposts, because this build only read it.
execFileSync(process.execPath, ["work/build-map.mjs"], { stdio: ["ignore", "ignore", "inherit"] });

const out = "dist";
rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}/src`, { recursive: true });
const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const walk = (dir) => readdirSync(dir, { recursive: true }).map((name) => name.replaceAll("\\", "/"))
  .filter((name) => statSync(`${dir}/${name}`).isFile()).sort();
const hash = (data) => createHash("sha256").update(data).digest("hex").slice(0, 10);

// ---- JS, CSS, pages ----
const bundle = { bundle: true, format: "esm", minify: true, target: "es2022", legalComments: "eof", write: false };
const js = (await build({ ...bundle, define: { __BUILT__: "true" }, entryPoints: ["src/main.js"] })).outputFiles[0].text;
const css = readFileSync("src/styles.css", "utf8");
const pages = Object.fromEntries(["index.html", "404.html", "credits.html"].map((name) => [name, readFileSync(name, "utf8")]));

// ---- Assets ----
for (const name of ["favicon.svg", "icon-192.png", "icon-512.png", "og.jpg"]) cpSync(`assets/${name}`, `${out}/assets/${name}`);
for (const name of ["robots.txt", "manifest.webmanifest"]) cpSync(name, `${out}/${name}`);
cpSync("data/watchlist.json", `${out}/data/watchlist.json`); // src/features/watchlist.js reads it as it is
const folders = readdirSync("assets").filter((name) => statSync(`assets/${name}`).isDirectory());
for (const dir of folders.filter((name) => name !== "minecraft" && name !== "portfolio")) {
  cpSync(`assets/${dir}`, `${out}/assets/${dir}`, { recursive: true, filter: (name) => !name.endsWith("world.base.json") });
}
// Pictures of the projects: whatever the format of the source, the site gets a WebP.
for (const name of walk("assets/portfolio").filter((file) => !file.endsWith(".txt"))) {
  const from = `assets/portfolio/${name}`, to = `${out}/assets/portfolio/${name}`;
  mkdirSync(dirname(to), { recursive: true });
  const picture = /\.(png|jpe?g)$/;
  if (picture.test(name)) await sharp(from).resize({ width: 1536, withoutEnlargement: true }).webp({ quality: 82 }).toFile(to.replace(picture, ".webp"));
  else if (!/\.webp$/.test(name) || !existsSync(from.replace(/webp$/, "png"))) cpSync(from, to);
}

const to = `${out}/assets/minecraft`;
// Ship only the textures the site asks for, not the whole game.
const source = walk("src").filter((file) => file.endsWith(".js")).map((file) => readFileSync(`src/${file}`, "utf8")).join("\n");
const refs = new Set(["block/dirt", "block/water_still", "block/water_flow", "environment/sun", "environment/moon_phases", "font/ascii", "entity/banner_base"]);
const modelNames = new Set();
for (const models of [read(`${from}/models/block-bundle.json`), read("assets/imported/models.json")]) {
  for (const [name, model] of Object.entries(models)) {
    modelNames.add(name);
    for (const ref of Object.values(model.textures ?? {})) {
      const path = typeof ref === "string" ? ref : ref.sprite;
      if (path && !path.startsWith("#")) refs.add(path.replace("minecraft:", ""));
    }
    // The models of work/bundle-made.mjs name their pictures in the faces themselves.
    for (const { faces = {} } of model.elements ?? []) for (const { texture } of Object.values(faces)) if (/^(minecraft:)?block\//.test(texture)) refs.add(texture.replace("minecraft:", ""));
  }
}
for (const { name } of read("assets/imported/world.json").palette) {
  if (/glass(_pane)?$/.test(name)) refs.add(`block/${name.replace(/_pane$/, "")}`);
}
for (const [, icon] of source.matchAll(/(?:icon: |showAdvancement\("[^"]*", )"(\w+)"/g)) refs.add(`item/${icon}`);
for (const [, icon] of source.matchAll(/\["(?:about|projects|experience|skills|contact|github)", "(\w+)"\]/g)) refs.add(`item/${icon}`);
// Any quoted texture path in the code, such as "gui/sprites/widget/button".
for (const [, path] of source.matchAll(/["'`]((?:block|item|gui|entity|environment|particle|font|misc|mob_effect)\/[\w/]+)["'`]/g)) refs.add(path);
// Pictures in a row, written as `particle/big_smoke_${i}`.
for (const [, dir, start] of source.matchAll(/`((?:block|item|gui|entity|environment|particle|font|misc|mob_effect)(?:\/\w+)*)\/(\w+_)\$\{/g)) {
  if (!existsSync(`${from}/textures/${dir}`)) continue;
  for (const file of readdirSync(`${from}/textures/${dir}`)) if (file.startsWith(start) && /^\d+\.png$/.test(file.slice(start.length))) refs.add(`${dir}/${file.slice(0, -4)}`);
}
// Pieces of blocks and items that particles.burst() throws around: "block:gold_block", "item:cod".
for (const [, kind, name] of source.matchAll(/["'`](block|item):(\w+)["'`]/g)) refs.add(`${kind}/${name}`);
for (const [, path] of [source, css, ...Object.values(pages)].join("\n").matchAll(/textures\/([\w/]+)\.png/g)) refs.add(path);
for (const file of readdirSync(`${from}/textures/entity/banner`)) refs.add(`entity/banner/${file.replace(/\.png$/, "")}`);
for (const path of SIMPLE_TEXTURES) refs.add(path); // the block of snowy grass on the simple page's doors

const absent = [];
for (const ref of refs) {
  const file = `textures/${ref}.png`;
  if (existsSync(`${from}/${file}`)) cpSync(`${from}/${file}`, `${to}/${file}`);
  else if (!modelNames.has(ref)) absent.push(ref);
}
// All blocks in one picture as well: a phone builds the world from that one (packedTiles in src/world.js).
async function pack(sheetName, names, { still = false } = {}) {
  const TILE = 16, ROW = 32, tiles = [], list = {};
  for (const ref of [...names].filter((name) => existsSync(`${from}/textures/${name}.png`)).sort()) {
    const { data, info } = await sharp(`${from}/textures/${ref}.png`).toColourspace("srgb").ensureAlpha().raw({ depth: "uchar" }).toBuffer({ resolveWithObject: true });
    if (info.channels !== 4) throw new Error(`build: ${ref}.png has ${info.channels} channels`);
    if (info.width !== TILE || info.height % TILE) { if (sheetName !== "blocks") throw new Error(`build: ${ref}.png is ${info.width} by ${info.height}`); continue; }
    const height = still ? TILE : info.height;
    list[ref] = [tiles.length, height / TILE];
    for (let y = 0; y < height; y += TILE) tiles.push(data.subarray(y * TILE * 4, (y + TILE) * TILE * 4));
  }
  const width = ROW * TILE, height = Math.ceil(tiles.length / ROW) * TILE, sheet = Buffer.alloc(width * height * 4);
  tiles.forEach((data, i) => {
    for (let y = 0; y < TILE; y += 1) data.copy(sheet, ((Math.floor(i / ROW) * TILE + y) * width + (i % ROW) * TILE) * 4, y * TILE * 4, (y + 1) * TILE * 4);
  });
  await sharp(sheet, { raw: { width, height, channels: 4 } }).png({ compressionLevel: 9, palette: false }).toFile(`${to}/textures/${sheetName}.png`); // no `effort`: that means 256 colours
  if (!(await sharp(`${to}/textures/${sheetName}.png`).ensureAlpha().raw().toBuffer()).equals(sheet)) throw new Error(`build: ${sheetName}.png has lost colours`);
  writeFileSync(`${to}/textures/${sheetName}.json`, JSON.stringify(list));
}
await pack("blocks", [...refs].filter((name) => name.startsWith("block/")));
// The blocks for building by hand (src/features/creative.js) have two pictures of their own, asked for near the plot: what the
// island does not show for certain (extend() in src/world.js looks here for all it has not got), and what lies flat in a slot.
{
  const hand = read("assets/imported/hand.json"), models = { ...read(`${from}/models/block-bundle.json`), ...read("assets/imported/models.json") }, shown = new Set();
  const strip = (name) => name.replace("minecraft:", "");
  for (const { name, parts } of read("assets/imported/world.json").palette) {
    if (/glass|_pane$|chest|water|lava/.test(name)) continue;
    for (const { model } of parts) {
      let textures = {}, elements = null;
      for (let at = models[model] && strip(model); at; at = models[at]?.parent && strip(models[at].parent)) { textures = { ...models[at]?.textures, ...textures }; elements ??= models[at]?.elements ?? null; }
      for (const { faces = {} } of elements ?? []) for (let { texture } of Object.values(faces)) {
        for (let i = 0; i < 8 && texture?.startsWith("#"); i += 1) texture = textures[texture.slice(1)]?.sprite ?? textures[texture.slice(1)];
        if (texture) shown.add(strip(texture));
      }
    }
  }
  await pack("more", hand.textures.filter((name) => !shown.has(name)));
  await pack("flat", new Set(Object.values(hand.looks).map(([, look]) => look).filter((look) => typeof look === "string").flatMap((look) => look.split("+"))), { still: true });
}
cpSync(`${from}/models/block-bundle.json`, `${to}/models/block-bundle.json`);
cpSync(`${from}/models/entities.json`, `${to}/models/entities.json`);
cpSync(`${from}/font/minecraft.woff2`, `${to}/font/minecraft.woff2`);
cpSync(`${from}/sounds`, `${to}/sounds`, { recursive: true });
console.log(`textures: ${refs.size - absent.length} from ${from}${absent.length ? `, not found: ${absent.join(", ")}` : ""}`);

// ---- Addresses that change with the content, so browsers may keep the files for a year ----
// The code says ./assets/minecraft/…; the site serves the same file from /a/<hash>/minecraft/….
// The licences and the résumé keep a fixed address, because people link to them.
const versioned = folders.filter((name) => name !== "licenses");
renameSync(`${out}/assets/portfolio/resume.pdf`, `${out}/resume.pdf`);
const digest = createHash("sha256");
for (const dir of versioned) {
  for (const name of walk(`${out}/assets/${dir}`)) digest.update(`${dir}/${name}\0`).update(readFileSync(`${out}/assets/${dir}/${name}`));
}
const base = `/a/${digest.digest("hex").slice(0, 10)}`;
mkdirSync(`${out}${base}`, { recursive: true });
for (const dir of versioned) renameSync(`${out}/assets/${dir}`, `${out}${base}/${dir}`);
// The simple mode (/simple/, /en/simple/) and what search engines and AI assistants read: llms.txt, sitemap.xml.
console.log(`simple mode: ${(await writeSimpleSite(out, base)).join(", ")}`);
const address = (text) => text.replaceAll("./assets/portfolio/resume.pdf", "/resume.pdf").replace(new RegExp(`(?:\\.{1,2})?/assets/(${versioned.join("|")})\\b`, "g"), `${base}/$1`);

const replaceOnce = (text, find, replacement) => {
  if (text.split(find).length !== 2) throw new Error(`build: expected exactly one ${find} in index.html`);
  return text.replace(find, () => replacement);
};
pages["index.html"] = pages["index.html"].replace(/\s*<script type="importmap">[\s\S]*?<\/script>/, "");
pages["index.html"] = replaceOnce(pages["index.html"], "</head>", `  ${rootJsonLd()}\n  </head>`);
for (const [name, text] of [["main.js", address(js)], ["styles.css", address(css)]]) {
  const file = name.replace(".", `.${hash(text)}.`);
  writeFileSync(`${out}/src/${file}`, text);
  pages["index.html"] = replaceOnce(pages["index.html"], `"./src/${name}"`, `"/src/${file}"`);
}
// The owner's list of builds draws their pictures in his browser with the builder's own code (worker/panel.js); the Worker,
// bundled below, is told where that code is.
const sketches = address((await build({ ...bundle, entryPoints: ["src/sketch-page.js"] })).outputFiles[0].text);
const sketchPage = `/src/sketch-page.${hash(sketches)}.js`;
writeFileSync(`${out}${sketchPage}`, sketches);
// The large files are asked for together with the code instead of one after the other (src/early.js).
const early = ["imported/world.json", "imported/models.json", "minecraft/models/block-bundle.json", "minecraft/textures/blocks.json", "minecraft/models/entities.json", "minecraft/sounds/sounds.json"].map((file) => `${base}/${file}`);
pages["index.html"] = replaceOnce(pages["index.html"], "</head>", `  <script>window.early = {}; for (const file of ${JSON.stringify(early)}) early[file] = fetch(file);</script>
    ${["minecraft/textures/blocks.png", "minecraft/textures/entity/atlas.png"].map((file) => `<link rel="preload" href="${base}/${file}" as="image" />`).join("\n    ")}
  </head>`);
for (const [name, html] of Object.entries(pages)) writeFileSync(`${out}/${name}`, address(html));

// A wrong address would only show up on the live site, so look for it here.
for (const name of walk(out).filter((file) => /\.(html|js|css|json)$/.test(file))) {
  const text = readFileSync(`${out}/${name}`, "utf8");
  const missed = new RegExp(`.{0,40}\\bassets/(${versioned.join("|")})\\b.{0,40}`).exec(text);
  if (missed) throw new Error(`build: ${name} still has an address without a hash: ${missed[0]}`);
  for (const [, path] of text.matchAll(/["'(](\/(?:a|src)\/[\w./-]+\.\w+)["')]/g)) {
    if (!existsSync(`${out}${path}`)) throw new Error(`build: ${name} asks for ${path.replace(base, "./assets")}, which does not exist`);
  }
}

// ---- GitHub snapshot, for the local server and for when GitHub does not answer the Worker ----
const committed = read("assets/github.json");
const token = (() => {
  try { return process.env.GITHUB_TOKEN || execFileSync("gh", ["auth", "token"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return ""; }
})();
const { data: github, problems } = await collect(fetch, { last: committed, token });
if (problems.length) console.warn(`GitHub snapshot: older data used (${problems.join("; ")})`);
writeFileSync(`${out}/assets/github.json`, JSON.stringify(complete(github) ? github : committed));

// ---- Yandex Music snapshot: Yandex often turns Cloudflare away (429) and answers here; the Worker falls back to it ----
const kept = (() => { try { return read("assets/playlist.json"); } catch { return null; } })();
const fresh = await readPlaylist(fetch).catch((error) => { console.warn(`playlist snapshot: the committed one is used (${error.message})`); return null; });
if (fresh) writeFileSync("assets/playlist.json", `${JSON.stringify(fresh)}\n`); // so that the copy in git follows the playlist too
if (fresh ?? kept) writeFileSync(`${out}/assets/playlist.json`, JSON.stringify(fresh ?? kept));

writeFileSync(`${out}/_headers`, `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin

/a/*
  Cache-Control: public, max-age=31536000, immutable

/src/*
  Cache-Control: public, max-age=31536000, immutable

/simple/stage/*
  Cache-Control: public, max-age=31536000, immutable

/assets/*
  Cache-Control: public, max-age=3600

/resume.pdf
  Cache-Control: public, max-age=3600

/data/*
  Cache-Control: public, max-age=600
`);

// ---- Worker and Build Output, the same files that `cf build` would write ----
const { config: { worker, containers, ...settings } } = await loadAndParseConfig("cloudflare.config.ts", { isPreview: false });
const code = (await build({ ...bundle, define: { __SKETCH_PAGE__: JSON.stringify(sketchPage) }, entryPoints: [worker.entrypoint] })).outputFiles[0].text;
await cleanBuildOutputDir(".");
await writeRootConfig({ root: ".", settings, buildContext: { isPreview: false } });
await writeWorkerConfig({ root: ".", config: worker, manifest: { type: "complete", mainModule: "index.js", modules: { "index.js": { type: "esm" } } } });
mkdirSync(getWorkerBundleDir("."), { recursive: true });
writeFileSync(`${getWorkerBundleDir(".")}/index.js`, code);
await writeAssets({ root: ".", sourceDirectory: out });
console.log(`built ${out}/ (${walk(out).length} files) and .cloudflare/output/`);
