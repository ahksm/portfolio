// Puts the built site online: node work/deploy.mjs (after npm run build; `npm run deploy` does both).
// An open page goes on asking for pictures and sounds of the version it came from, and a new page must not ask for files
// that are not there yet. So the files of the last versions stay online, and it goes in two steps: first the new files
// under the old page, then the new page.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";

const SITE = ".cloudflare/output/v1/workers/default/assets", KEPT = ".versions", MOST = 4;
const page = readFileSync(`${SITE}/index.html`, "utf8"), name = /main\.(\w+)\.js/.exec(page)[1];
const upload = () => execFileSync("cf", ["deploy", "--prebuilt"], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).match(/version[_ ]?id\W+([0-9a-f-]{36})/i)?.[1] ?? "uploaded";

mkdirSync(KEPT, { recursive: true });
const kept = readdirSync(KEPT).filter((dir) => dir !== name).sort((a, b) => statSync(`${KEPT}/${b}/index.html`).mtimeMs - statSync(`${KEPT}/${a}/index.html`).mtimeMs);
for (const dir of kept.splice(MOST - 1)) rmSync(`${KEPT}/${dir}`, { recursive: true });
const own = `${KEPT}/${name}`;
if (!existsSync(own)) for (const part of ["a", "src"]) cpSync(`${SITE}/${part}`, `${own}/${part}`, { recursive: true });
for (const dir of kept) for (const part of ["a", "src"]) cpSync(`${KEPT}/${dir}/${part}`, `${SITE}/${part}`, { recursive: true, force: false });

if (kept.length) {
  writeFileSync(`${SITE}/index.html`, readFileSync(`${KEPT}/${kept[0]}/index.html`));
  console.log(`the new files under the old page: ${upload()}`);
  await new Promise((done) => { setTimeout(done, 12000); }); // until every place of the network has them
}
writeFileSync(`${SITE}/index.html`, page);
console.log(`the new page: ${upload()}, with the files of ${kept.length} older versions`);
writeFileSync(`${own}/index.html`, page);
