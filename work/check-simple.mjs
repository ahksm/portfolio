// Builds the simple mode into a temporary folder the way work/build-site.mjs does and checks what search engines,
// AI assistants and link previews will read: the HTML is well formed, every address leads to a file, JSON-LD parses,
// the English page has no Cyrillic, robots.txt lets the AI crawlers in. usage: node work/check-simple.mjs [folder]
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { portfolio } from "../src/portfolio.js";
import { rootJsonLd, SITE, writeSimpleSite } from "./simple-site.mjs";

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
  for (const [, close, tag] of text.matchAll(/<(\/?)([a-zA-Z][\w-]*)[^>]*>/g)) {
    const lower = tag.toLowerCase();
    if (lower === "html" && !close && stack.length) fail(name, "a second <html>");
    if (close) {
      const open = stack.pop();
      if (open !== lower) { fail(name, `</${lower}> closes <${open}>`); return; }
    } else if (!VOID.has(lower)) {
      if (BLOCK.has(lower) && stack.at(-1) === "p") fail(name, `<${lower}> inside <p>`);
      stack.push(lower);
    }
  }
  if (stack.length) fail(name, `not closed: ${stack.join(" > ")}`);
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id);
  for (const id of new Set(ids.filter((id, i) => ids.indexOf(id) !== i))) fail(name, `id "${id}" twice`);
  for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) if (!ids.includes(id)) fail(name, `#${id} leads nowhere`);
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
  if (!/<section id="watchlist"[^>]*><\/section>\s*<section id="contact"/.test(html)) fail(name, "the watchlist spot is not right before the contacts");
  for (const project of portfolio.projects) if (!html.includes(`id="${project.slug}"`)) fail(name, `no project ${project.slug}`);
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
