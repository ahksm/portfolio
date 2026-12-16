// Build the public site into dist/: bundled JS plus the textures it really uses.
// assets/minecraft/ is git-ignored; fill it once with `npm run fetch-assets`.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { build } from "esbuild";

const out = "dist";
rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}/src`, { recursive: true });

await build({
  entryPoints: ["src/main.js"],
  outfile: `${out}/src/main.js`,
  bundle: true,
  format: "esm",
  minify: true,
  target: "es2022",
  legalComments: "eof"
});

for (const dir of ["fonts", "gui", "imported", "licenses", "portfolio", "sounds"]) {
  cpSync(`assets/${dir}`, `${out}/assets/${dir}`, {
    recursive: true,
    // Skip notes, and originals that have a .webp next to them.
    filter: (src) => !src.endsWith("README.txt") && !(src.endsWith(".png") && existsSync(src.replace(/png$/, "webp")))
  });
}
cpSync("assets/favicon.svg", `${out}/assets/favicon.svg`);

const from = "assets/minecraft";
const to = `${out}/assets/minecraft`;
if (!existsSync(`${from}/models/block-bundle.json`)) {
  throw new Error(`${from} is empty: run "npm run fetch-assets" first`);
}
// Ship only the textures the site asks for, not the whole game.
const js = readdirSync("src").filter((file) => file.endsWith(".js")).map((file) => readFileSync(`src/${file}`, "utf8")).join("\n");
const css = readFileSync("src/styles.css", "utf8");
const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const refs = new Set(["block/dirt", "entity/banner_base"]);
for (const models of [read(`${from}/models/block-bundle.json`), read("assets/imported/models.json")]) {
  for (const model of Object.values(models)) {
    for (const ref of Object.values(model.textures ?? {})) {
      const path = typeof ref === "string" ? ref : ref.sprite;
      if (path && !path.startsWith("#")) refs.add(path.replace("minecraft:", ""));
    }
  }
}
for (const { name } of read("assets/imported/world.json").palette) {
  if (/glass(_pane)?$/.test(name)) refs.add(`block/${name.replace(/_pane$/, "")}`);
}
for (const [, path] of js.matchAll(/fallbackTexture: "(block\/\w+)"/g)) refs.add(path);
for (const [, icon] of js.matchAll(/icon: "(\w+)"/g)) refs.add(`item/${icon}`);
for (const [, path] of js.matchAll(/"(item\/\w+)"/g)) refs.add(path);
for (const [, path] of readFileSync("src/world.js", "utf8").matchAll(/"((?:block|entity)\/[\w/]+)"/g)) if (!/snow_|_snow|\/ice/.test(path)) refs.add(path);
for (const [, path] of readFileSync("src/sky.js", "utf8").matchAll(/"(environment\/\w+)"/g)) refs.add(path);
for (const [, path] of readFileSync("src/touch.js", "utf8").matchAll(/"(gui\/[\w/]+)"/g)) refs.add(path);
for (const [, path] of css.matchAll(/textures\/([\w/]+)\.png/g)) refs.add(path);
for (const file of readdirSync(`${from}/textures/entity/banner`)) refs.add(`entity/banner/${file.replace(/\.png$/, "")}`);

const absent = [];
for (const ref of refs) {
  const file = `textures/${ref}.png`;
  if (existsSync(`${from}/${file}`)) cpSync(`${from}/${file}`, `${to}/${file}`);
  else absent.push(ref);
}
cpSync(`${from}/models/block-bundle.json`, `${to}/models/block-bundle.json`);
cpSync(`${from}/font/minecraft.woff2`, `${to}/font/minecraft.woff2`);
console.log(`textures: ${refs.size - absent.length} from ${from}${absent.length ? `, not found: ${absent.join(", ")}` : ""}`);
cpSync("src/styles.css", `${out}/src/styles.css`);
cpSync("credits.html", `${out}/credits.html`);

// Stamp JS and CSS with a content hash so a deploy is picked up at once.
const stamp = (file) => createHash("sha256").update(readFileSync(`${out}/${file}`)).digest("hex").slice(0, 10);
let html = readFileSync("index.html", "utf8").replace(/\s*<script type="importmap">[\s\S]*?<\/script>/, "");
for (const file of ["src/main.js", "src/styles.css"]) {
  html = html.replace(`./${file}"`, `./${file}?v=${stamp(file)}"`);
}
writeFileSync(`${out}/index.html`, html);

writeFileSync(`${out}/_headers`, `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin

/assets/*
  Cache-Control: public, max-age=86400

/src/*
  Cache-Control: public, max-age=31536000, immutable
`);
console.log("built dist/");
