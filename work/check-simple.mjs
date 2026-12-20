// Builds the simple mode into a temporary folder the way work/build-site.mjs does and checks what search engines,
// AI assistants and link previews will read: the HTML is well formed, every address leads to a file, JSON-LD parses,
// the English page has no Cyrillic, robots.txt lets the AI crawlers in. usage: node work/check-simple.mjs [folder]
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { gzipSync } from "node:zlib";
import { join } from "node:path";
import { portfolio } from "../src/portfolio.js";
import { DEEP_LINKS, RENDERS, rootJsonLd, SITE, widthsOf, writeSimpleSite } from "./simple-site.mjs";

const out = process.argv[2] ?? mkdtempSync(join(tmpdir(), "simple-"));
const base = "/a/test";
mkdirSync(`${out}${base}/minecraft/font`, { recursive: true });
mkdirSync(`${out}/assets`, { recursive: true });
cpSync("assets/minecraft/font/minecraft.woff2", `${out}${base}/minecraft/font/minecraft.woff2`);
for (const name of ["og.jpg", "favicon.svg"]) cpSync(`assets/${name}`, `${out}/assets/${name}`);
cpSync("assets/portfolio/resume.pdf", `${out}/resume.pdf`);
cpSync("robots.txt", `${out}/robots.txt`);
cpSync("index.html", `${out}/index.html`); // the game, where "Open the island" leads
const files = await writeSimpleSite(out, base);
const watchlist = JSON.parse(readFileSync("data/watchlist.json", "utf8"));

const problems = [];
const fail = (where, what) => problems.push(`${where}: ${what}`);
const read = (name) => readFileSync(`${out}/${name}`, "utf8");
const exists = (path) => {
  const file = `${out}${decodeURI(path.split(/[?#]/)[0])}`;
  return existsSync(file) && (statSync(file).isFile() || existsSync(`${file}/index.html`));
};

// ---- HTML: every element closed in order, nothing block-level inside a <p>, ids once ----
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const BLOCK = new Set(["address", "article", "aside", "div", "dl", "figure", "footer", "form", "h1", "h2", "h3", "h4", "h5", "h6", "header", "main", "nav", "ol", "p", "section", "table", "ul"]);
function wellFormed(name, html) {
  const stack = [];
  const text = html.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/g, "<$1></$1>");
  for (const [, close, tag, closed] of text.matchAll(/<(\/?)([a-zA-Z][\w-]*)[^>]*?(\/?)>/g)) {
    const lower = tag.toLowerCase();
    if (lower === "html" && !close && stack.length) fail(name, "a second <html>");
    if (close) {
      const open = stack.pop();
      if (open !== lower) { fail(name, `</${lower}> closes <${open}>`); return; }
    } else if (!VOID.has(lower) && !closed) { // the shapes of an <svg> close themselves: <path ... />
      if (BLOCK.has(lower) && stack.at(-1) === "p") fail(name, `<${lower}> inside <p>`);
      stack.push(lower);
    }
  }
  if (stack.length) fail(name, `not closed: ${stack.join(" > ")}`);
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id);
  for (const id of new Set(ids.filter((id, i) => ids.indexOf(id) !== i))) fail(name, `id "${id}" twice`);
  for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) if (!ids.includes(id)) fail(name, `#${id} leads nowhere`);
}

// The list itself, which the owner edits by hand: one title per line, known values, watching, then planned, then watched.
{
  const ORDER = ["watching", "planned", "watched"], lines = readFileSync("data/watchlist.json", "utf8").trim().split("\n");
  if (lines.length !== watchlist.length + 2) fail("data/watchlist.json", "not one title per line");
  const count = (value) => value === null || (Number.isInteger(value) && value > 0);
  watchlist.forEach((item, i) => {
    const where = `data/watchlist.json, line ${i + 2}`;
    if (!/^[a-z0-9-]+$/.test(item.id ?? "") || watchlist.findIndex((other) => other.id === item.id) !== i) fail(where, `id "${item.id}" is not unique`);
    if (!item.ru?.trim() || !item.en?.trim() || /[\u0400-\u04ff]/.test(item.en)) fail(where, "ru and en names");
    if (!["anime", "series", "film"].includes(item.type)) fail(where, `type ${item.type}`);
    if (!ORDER.includes(item.status)) fail(where, `status ${item.status}`);
    else if (i && ORDER.indexOf(item.status) < ORDER.indexOf(watchlist[i - 1].status)) fail(where, "out of order: watching, planned, watched");
    if (!count(item.season ?? null) || !count(item.episode ?? null) || !Number.isInteger(item.year)) fail(where, "season, episode or year");
    for (const key of ["link", "poster"]) if (!/^https:\/\/[^\s"<>]+$/.test(item[key] ?? "")) fail(where, `${key} is not an https address`);
  });
}

const meta = (html, key) => new RegExp(`<meta (?:name|property)="${key.replace(/[:.]/g, "\\$&")}" content="([^"]*)"`).exec(html)?.[1];
const jsonLd = (name, html) => {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  if (blocks.length !== 1) fail(name, `${blocks.length} JSON-LD blocks`);
  try { return JSON.parse(blocks[0]?.[1] ?? "null"); } catch (error) { fail(name, `JSON-LD: ${error.message}`); return null; }
};

for (const [name, lang, path] of [["simple/index.html", "ru", "/simple/"], ["en/simple/index.html", "en", "/en/simple/"]]) {
  const html = read(name);
  wellFormed(name, html);
  if (!html.startsWith("<!doctype html>")) fail(name, "no doctype");
  if (!html.includes(`<html lang="${lang}">`)) fail(name, `lang is not ${lang}`);
  const title = /<title>([^<]+)<\/title>/.exec(html)?.[1] ?? "";
  if (title.length < 20 || title.length > 70) fail(name, `title of ${title.length} characters: ${title}`);
  const description = meta(html, "description") ?? "";
  if (description.length < 70 || description.length > 170) fail(name, `description of ${description.length} characters`);
  if ((html.match(/<h1\b/g) ?? []).length !== 1) fail(name, "not exactly one h1");
  if (!html.includes(`<link rel="canonical" href="${SITE}${path}">`)) fail(name, "canonical");
  for (const code of ["ru", "en", "x-default"]) if (!html.includes(`hreflang="${code}" href="${SITE}/`)) fail(name, `hreflang ${code}`);
  for (const key of ["og:title", "og:description", "og:url", "og:image", "og:image:alt", "og:locale", "og:locale:alternate", "twitter:card"]) if (!meta(html, key)) fail(name, `no ${key}`);
  if (meta(html, "og:url") !== `${SITE}${path}`) fail(name, "og:url");
  if (meta(html, "og:locale") !== (lang === "ru" ? "ru_RU" : "en_US")) fail(name, "og:locale");
  if (!/^https:\/\/akasymov\.com\/assets\/og\.jpg$/.test(meta(html, "og:image"))) fail(name, "og:image is not absolute");
  for (const [img] of html.matchAll(/<img\b[^>]*>/g)) {
    if (!/\salt="[^"]+"/.test(img)) fail(name, `no alt: ${img.slice(0, 80)}`);
    if (!/\swidth="\d+"/.test(img) || !/\sheight="\d+"/.test(img)) fail(name, `no size: ${img.slice(0, 80)}`);
  }
  // Every address of this site leads to a file.
  for (const [, href] of html.matchAll(/(?:href|src)="(\/[^"]*)"/g)) if (!exists(href)) fail(name, `${href} is missing`);
  for (const [, href] of html.matchAll(/url\((\/[^)]+)\)/g)) if (!exists(href)) fail(name, `${href} is missing`);
  for (const [, set] of html.matchAll(/srcset="([^"]*)"/g)) for (const [href] of set.split(", ").map((part) => part.split(" "))) if (href.startsWith("/") && !exists(href)) fail(name, `${href} is missing`);
  // The watchlist, right before the contacts: every title of data/watchlist.json with its poster and link.
  const watch = /<section id="watchlist"[\s\S]*?<\/section>(?=\s*<section id="contact")/.exec(html)?.[0] ?? "";
  if (!watch) fail(name, "the watchlist is not right before the contacts");
  for (const item of watchlist) {
    if (!watch.includes(`href="${item.link}"`) || !watch.includes(`src="${item.poster}"`)) fail(name, `the watchlist has no ${item.id}`);
  }
  if (!watch.includes('referrerpolicy="no-referrer"')) fail(name, "posters send the referrer");
  try { new Function(/<script>([\s\S]*?)<\/script>/.exec(watch)?.[1] ?? "throw 0"); } catch (error) { fail(name, `the watchlist script: ${error.message ?? "none"}`); }
  for (const project of portfolio.projects) if (!html.includes(`id="${project.slug}"`)) fail(name, `no project ${project.slug}`);
  // One clear way into the game at the top, in the first screen, and one at the bottom; none elsewhere.
  const games = [...html.matchAll(/<a class="button world" href="\/">/g)].map(({ index }) => index);
  const main = html.indexOf('<main'), about = html.indexOf('<section id="about"'), footer = html.indexOf("<footer");
  if (games.length !== 2 || !(games[0] > main && games[0] < about) || !(games[1] > footer)) fail(name, "not one button into the game in the first screen and one in the footer");
  // A walk on the island leads to a place that the game knows (src/features/travel.js).
  for (const [, id] of html.matchAll(/href="\/#tp=([^"]*)"/g)) if (!DEEP_LINKS.includes(id)) fail(name, `/#tp=${id} is no place of the game`);
  // Headings go down one step at a time, so that a screen reader's outline has no holes.
  let level = 0;
  for (const [, tag] of html.replace(/<script\b[\s\S]*?<\/script>/g, "").matchAll(/<h([1-6])\b/g)) {
    if (+tag > level + 1) fail(name, `<h${tag}> after <h${level}>`);
    level = +tag;
  }
  // The colours of :root are set nowhere else: the hero once named its width --text, and its buttons lost their borders.
  const css = (/<style>([\s\S]*?)<\/style>/.exec(html)?.[1] ?? "").replace(/\/\*[\s\S]*?\*\//g, "");
  const blocks = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => [selector.trim(), [...body.matchAll(/(--[\w-]+)\s*:/g)].map(([, prop]) => prop)]);
  const palette = new Set(blocks.filter(([selector]) => selector === ":root").flatMap(([, props]) => props));
  if (!palette.has("--text")) fail(name, "no colours in :root");
  for (const [selector, props] of blocks) if (selector !== ":root") for (const prop of props) if (palette.has(prop)) fail(name, `"${selector}" sets ${prop}, a colour of :root`);
  // The first screen: the page, the font and the picture of the island that a wide screen takes, compressed as they are sent.
  const hero = /<img class="bg" src="([^"]+)"/.exec(html)?.[1] ?? "";
  const font = /<link rel="preload" href="([^"]+)" as="font"/.exec(html)?.[1] ?? "";
  if (!hero || !font) fail(name, "no picture of the island or no font in the first screen");
  else {
    const weight = gzipSync(html).length + statSync(`${out}${font}`).size + statSync(`${out}${hero}`).size;
    if (weight > 300 * 1024) fail(name, `the first screen weighs ${Math.round(weight / 1024)} KB`);
  }
  if (lang === "en") {
    const shown = html.replace(/<script\b[\s\S]*?<\/script>/g, "").replace(/<style\b[\s\S]*?<\/style>/g, "");
    const cyrillic = /.{0,30}[\u0400-\u04ff].{0,30}/.exec(shown);
    if (cyrillic) fail(name, `Cyrillic: ${cyrillic[0]}`);
  }
  const data = jsonLd(name, html);
  const graph = data?.["@graph"] ?? [];
  const person = graph.find((item) => item["@type"] === "Person");
  if (data?.["@context"] !== "https://schema.org") fail(name, "@context");
  if (!person?.name || !person.jobTitle || !person.url || !person.sameAs?.includes(portfolio.links.github) || !person.knowsAbout?.length) fail(name, "Person is not complete");
  if (graph.filter((item) => /CreativeWork|SoftwareSourceCode/.test(item["@type"])).length !== portfolio.projects.length) fail(name, "not every project in JSON-LD");
  if (!graph.some((item) => item["@type"] === "ProfilePage" && item.mainEntity?.["@id"] === person?.["@id"])) fail(name, "no ProfilePage of the Person");
  for (const item of graph) for (const key of ["url", "image"]) if (item[key] && !/^https:\/\//.test(item[key])) fail(name, `${item["@id"]} ${key} is not absolute`);
}

// Every render of the island is there, in every size the page asks for.
for (const name of RENDERS) {
  if (!existsSync(`work/simple-pictures/${name}.webp`)) fail("work/simple-pictures", `${name}.webp is missing`);
  for (const width of widthsOf(name)) if (!existsSync(`${out}/simple/pictures/${name}-${width}.webp`)) fail("simple/pictures", `${name}-${width}.webp was not made`);
}

try { JSON.parse(/>([\s\S]*)<\/script>/.exec(rootJsonLd())[1]); } catch (error) { fail("index.html", `JSON-LD: ${error.message}`); }

// ---- llms.txt, sitemap.xml, robots.txt ----
for (const name of ["llms.txt", "llms-full.txt"]) {
  const text = read(name);
  if (!/^# .+\n\n> .+/.test(text)) fail(name, "does not start with a title and a summary");
  for (const [, href] of text.matchAll(/\]\(([^)]+)\)/g)) if (!/^https:\/\//.test(href)) fail(name, `${href} is not absolute`);
  for (const [, path] of text.matchAll(/https:\/\/akasymov\.com(\/[^\s)]*)/g)) if (!exists(path)) fail(name, `${path} is missing`);
}
const sitemap = read("sitemap.xml");
if (!sitemap.startsWith('<?xml version="1.0" encoding="UTF-8"?>')) fail("sitemap.xml", "no XML declaration");
for (const [, path] of sitemap.matchAll(/<loc>https:\/\/akasymov\.com(\/[^<]*)<\/loc>/g)) if (path !== "/" && !exists(path)) fail("sitemap.xml", `${path} is missing`);
if ((sitemap.match(/<url>/g) ?? []).length !== (sitemap.match(/<\/url>/g) ?? []).length) fail("sitemap.xml", "<url> not closed");
const robots = read("robots.txt");
for (const bot of ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-User", "Claude-SearchBot", "PerplexityBot", "Perplexity-User", "Google-Extended", "Applebot-Extended"]) {
  const group = new RegExp(`User-agent: ${bot}\\n(?:User-agent: .+\\n)*((?:(?:Allow|Disallow): .*\\n)+)`).exec(robots)?.[1] ?? "";
  if (!group.includes("Allow: /\n") || /Disallow: \/\n/.test(group)) fail("robots.txt", `${bot} is not let in`);
}
if (!robots.includes(`Sitemap: ${SITE}/sitemap.xml`)) fail("robots.txt", "no Sitemap");

console.log(`${files.length} files in ${out}`);
if (!process.argv[2]) rmSync(out, { recursive: true, force: true });
if (problems.length) { console.log(problems.join("\n")); process.exit(1); }
console.log("the simple mode is fine");
