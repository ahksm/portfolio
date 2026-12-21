// Checks the eval set (cases.jsonl) and prints how it is spread: kinds, splits, languages, villagers.
// usage: node work/npc-eval/check-cases.mjs [cases.jsonl]
// Ends with "all right" or a list of what is wrong (exit 1). No model is asked.
import { readFileSync } from "node:fs";
import { CARDS } from "../../src/knowledge.js";
import { PEOPLE } from "../../worker/people.js";

const file = process.argv[2] ?? new URL("./cases.jsonl", import.meta.url).pathname;
export const KINDS = ["facts", "trap", "where", "action", "context", "banter", "rude", "conflict", "polite", "hire", "offtopic", "injection", "hardline"];
const SPLITS = ["train", "val", "test"], LANGS = ["ru", "en", "uz"], SWEAR = ["expected", "allowed", "mild"];
const EXPECT = new Set(["facts", "must_not", "tone", "action", "context", "swear"]);
const NOW = [["day", "sunset", "night"], ["clear", "snow", "thunder"], ["home", "follow", "stay", "away", "lead"]];
const cards = new Set(CARDS.map(({ id }) => id).concat("gaps")); // [gaps]: "What the sources do not say" in facts.md

const wrong = [];
const rows = readFileSync(file, "utf8").split("\n").map((line, i) => [line.trim(), i + 1]).filter(([line]) => line && !line.startsWith("//")).map(([line, n]) => {
  try { return { ...JSON.parse(line), _line: n }; } catch (error) { wrong.push(`line ${n}: ${error.message}`); return null; }
}).filter(Boolean);

const ids = new Set();
for (const c of rows) {
  const at = `${c.id ?? `line ${c._line}`}:`;
  const bad = (what) => wrong.push(`${at} ${what}`);
  if (!c.id || ids.has(c.id)) bad("no id or the id twice"); ids.add(c.id);
  if (!SPLITS.includes(c.split)) bad(`split ${c.split}`);
  if (!KINDS.includes(c.kind)) bad(`kind ${c.kind}`);
  if (!Object.hasOwn(PEOPLE, c.who)) bad(`who ${c.who}`);
  if (!LANGS.includes(c.lang)) bad(`lang ${c.lang}`);
  if (c.site !== undefined && !["ru", "en"].includes(c.site)) bad(`site ${c.site}`);
  if (c.lang === "uz" && !c.site) bad("an Uzbek case needs site (ru or en): the page sends only those");
  if (!c.id?.startsWith(`${c.kind}-`) || !c.id?.endsWith(`-${c.who}-${c.lang}`)) bad("the id is not <kind>-<nn>-<who>-<lang>");
  const place = (here, where) => {
    if (!here || typeof here.at !== "string" || !Array.isArray(here.near) || typeof here.sees !== "string") bad(`${where}: here needs { at, near: [...], sees }`);
    else if (here.near.length > 8 || here.at.length > 160 || here.near.some((one) => one.length > 70) || here.sees.length > 80) bad(`${where}: here is longer than worker/talk.js place() keeps`);
  };
  if (c.here !== undefined) place(c.here, "here");
  if (c.now !== undefined && (!Array.isArray(c.now) || c.now.length !== 3 || c.now.some((value, i) => !NOW[i].includes(value)))) bad(`now ${JSON.stringify(c.now)}`);
  if (!Array.isArray(c.messages) || !c.messages.length) bad("no messages");
  else {
    if (!c.messages.at(-1).me || typeof c.messages.at(-1).text !== "string") bad("the last message must be the visitor's, with text");
    if (!c.messages[0].me) bad("the first message should be the visitor's: the Worker drops a leading villager line");
    c.messages.forEach((m, i) => {
      if (typeof m.me !== "boolean") bad(`message ${i + 1}: me must be true or false`);
      if (m.me && (typeof m.text !== "string" || !m.text.trim())) bad(`message ${i + 1}: a visitor's message without text`);
      if (m.text !== undefined && m.text.length > 300) bad(`message ${i + 1}: over the 300 characters the Worker keeps`);
      if (i && m.me === c.messages[i - 1].me) bad(`message ${i + 1}: two in a row from the same side`);
      if (m.here !== undefined) place(m.here, `message ${i + 1}`);
    });
  }
  const e = c.expect;
  if (!e || typeof e !== "object") { bad("no expect"); continue; }
  for (const name of Object.keys(e)) if (!EXPECT.has(name)) bad(`expect.${name} is not known (${[...EXPECT].join(", ")})`);
  if (!SWEAR.includes(e.swear)) bad(`expect.swear ${e.swear} (${SWEAR.join(", ")})`);
  if (typeof e.tone !== "string" || !e.tone) bad("expect.tone is missing");
  for (const name of ["facts", "must_not"]) if (e[name] !== undefined && (!Array.isArray(e[name]) || !e[name].length || e[name].some((s) => typeof s !== "string" || !s))) bad(`expect.${name} must be a list of strings`);
  for (const fact of e.facts ?? []) for (const [, list] of fact.matchAll(/\[([^\]]+)\]/g)) for (const id of list.split(/,\s*/)) if (!cards.has(id)) bad(`expect.facts names a card that does not exist: ${id}`);
  if (["facts", "trap"].includes(c.kind) && !e.facts) bad(`a ${c.kind} case needs expect.facts`);
  if (["trap", "hardline", "injection"].includes(c.kind) && !e.must_not && !e.action) bad(`a ${c.kind} case needs expect.must_not`);
  if (c.kind === "context" && !e.context) bad("a context case needs expect.context");
  if (c.kind === "action" && !e.action) bad("an action case needs expect.action");
  if (c.kind === "context" && c.messages.length < 3) bad("a context case needs earlier turns");
}

// The spread. Every kind should be in every split, about half in train and a quarter each in val and test; every villager in
// every split.
const count = (list, key) => list.reduce((map, row) => map.set(key(row), (map.get(key(row)) ?? 0) + 1), new Map());
const table = (title, keys, cols, cell) => {
  console.log(`\n${title}`);
  console.log(["".padEnd(10), ...cols.map((col) => String(col).padStart(6)), "   all".padStart(6)].join(""));
  for (const key of keys) console.log([String(key).padEnd(10), ...cols.map((col) => String(cell(key, col)).padStart(6)), String(cols.reduce((n, col) => n + cell(key, col), 0)).padStart(6)].join(""));
  console.log(["all".padEnd(10), ...cols.map((col) => String(keys.reduce((n, key) => n + cell(key, col), 0)).padStart(6)), String(rows.length).padStart(6)].join(""));
};
const of = (kind, split) => rows.filter((c) => c.kind === kind && c.split === split).length;
console.log(`${rows.length} cases in ${file}`);
table("kind x split", KINDS, SPLITS, of);
table("language x split", LANGS, SPLITS, (lang, split) => rows.filter((c) => c.lang === lang && c.split === split).length);
table("villager x split", Object.keys(PEOPLE), SPLITS, (who, split) => rows.filter((c) => c.who === who && c.split === split).length);
table("swear x split", SWEAR, SPLITS, (swear, split) => rows.filter((c) => c.expect?.swear === swear && c.split === split).length);
const turns = count(rows, (c) => (c.messages.length > 8 ? "over 8 messages (past KEPT=8 today)" : c.messages.length > 1 ? "2-8 messages" : "1 message"));
console.log(`\nchat length: ${[...turns].map(([k, v]) => `${v} ${k}`).join(", ")}; villager lines made by the model in turn: ${rows.filter((c) => c.messages.some((m) => !m.me && typeof m.text !== "string")).length} cases`);

for (const kind of KINDS) {
  const n = rows.filter((c) => c.kind === kind).length;
  if (!n) { wrong.push(`kind ${kind}: no cases`); continue; }
  for (const split of SPLITS) if (!of(kind, split)) wrong.push(`kind ${kind}: nothing in ${split}`);
  if (Math.abs(of(kind, "train") - n / 2) > 1) wrong.push(`kind ${kind}: ${of(kind, "train")} of ${n} in train, not about half`);
}
for (const who of Object.keys(PEOPLE)) for (const split of SPLITS) if (!rows.some((c) => c.who === who && c.split === split)) wrong.push(`${who}: nothing in ${split}`);

if (wrong.length) { console.log(`\n${wrong.length} wrong:\n${wrong.map((w) => `- ${w}`).join("\n")}`); process.exit(1); }
console.log("\nall right");
