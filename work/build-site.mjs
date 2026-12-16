// Build the public site into dist/: bundled JS plus the openly licensed assets.
// assets/minecraft/ (original game files, local use only) is never copied.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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

for (const dir of ["fonts", "imported", "portfolio"]) {
  cpSync(`assets/${dir}`, `${out}/assets/${dir}`, {
    recursive: true,
    // Skip notes, and originals that have a .webp next to them.
    filter: (src) => !src.endsWith(".txt") && !(src.endsWith(".png") && existsSync(src.replace(/png$/, "webp")))
  });
}
cpSync("assets/favicon.svg", `${out}/assets/favicon.svg`);
cpSync("assets/free", `${out}/assets/minecraft`, { recursive: true });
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
