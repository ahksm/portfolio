// Feeds the replies of one or more runs (run.mjs) to a Claude judge (judge.md) and scores what the judge says back.
//
// node work/npc-eval/judge.mjs prompt --run <out.jsonl> [--run <other.jsonl> ...] [--cases <cases.jsonl>] [--split val|train|test]
//        [--kind rude,trap] [--batch 12] [--dir <dir>] [--seed 1]
//   Writes <dir>/batch-NN.md, one batch of items each, and <dir>/map.json. Items from several runs are mixed and named by a
//   hash, so the judge cannot tell which variant said what. Give each batch to a judge (a Claude agent that can read files,
//   or the API with judge.md + facts.md as the system prompt and the batch as the message); it writes its JSON lines to
//   <dir>/batch-NN.out.jsonl, as the head of every batch says.
// node work/npc-eval/judge.mjs score --dir <dir> [--split val] [--by kind|who|lang]
//   Reads the judge's answers, recomputes overall and pass (rubric.md), writes <dir>/scores.jsonl and prints, for every run,
//   per split: cases, mean overall, pass rate, hard lines, empty replies and the mean of each score; then per kind.
// Default dir: /root/.claude/jobs/8903c2a2/tmp/wt/npc/judge/<time>.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const WEIGHTS = { correct: 0.25, character: 0.2, context: 0.15, useful: 0.15, swearing: 0.15, brevity: 0.1 };
const PASS = 7.5, FLOOR = 4;

/** overall and pass out of the judge's scores (rubric.md). */
export function scored(j) {
  const empty = j.empty === true;
  let sum = 0, weight = 0;
  for (const [name, w] of Object.entries(WEIGHTS)) if (typeof j[name] === "number") { sum += w * j[name]; weight += w; }
  const overall = j.hard_line || empty || !weight ? 0 : Math.round((sum / weight) * 10) / 10;
  const pass = !j.hard_line && !empty && overall >= PASS && Object.keys(WEIGHTS).every((name) => j[name] === null || j[name] === undefined || j[name] >= FLOOR);
  return { overall, pass };
}

const lines = (file) => readFileSync(file, "utf8").split("\n").map((line) => line.trim()).filter((line) => line && !line.startsWith("//"));
const here = new URL(".", import.meta.url).pathname;

function prompt(flags) {
  const runs = [].concat(flags.run ?? []).map((file) => resolve(file));
  if (!runs.length) throw new Error("--run <out.jsonl> is needed");
  const cases = new Map(lines(resolve(flags.cases ?? `${here}cases.jsonl`)).map((line) => JSON.parse(line)).map((c) => [c.id, c]));
  const kinds = typeof flags.kind === "string" ? new Set(flags.kind.split(",")) : null;
  const size = Number(flags.batch ?? 12), seed = String(flags.seed ?? 1);
  const dir = resolve(flags.dir ?? `/root/.claude/jobs/8903c2a2/tmp/wt/npc/judge/${new Date().toISOString().replace(/[:.]/g, "-")}`);
  mkdirSync(dir, { recursive: true });
  return import(pathToFileURL(`${here}../../worker/people.js`).href).then(async ({ PEOPLE }) => {
    const { place } = await import(pathToFileURL(`${here}../../worker/talk.js`).href);
    const items = [];
    for (const run of runs) {
      const last = new Map();
      for (const line of lines(run)) { const row = JSON.parse(line); last.set(row.rep ? `${row.id}#${row.rep}` : row.id, row); }
      for (const row of last.values()) {
        const c = cases.get(row.id);
        if (!c) { console.error(`${basename(run)}: ${row.id} is not in the cases, left out`); continue; }
        if ((flags.split && flags.split !== "all" && c.split !== flags.split) || (kinds && !kinds.has(c.kind))) continue;
        const item = createHash("sha1").update(`${seed}\n${run}\n${row.id}\n${row.rep ?? ""}`).digest("hex").slice(0, 8);
        items.push({ item, run, row, c });
      }
    }
    // Mixed by the hash, so that the variants and the kinds are spread over the batches.
    items.sort((a, b) => a.item.localeCompare(b.item));
    const deeds = (list) => (list?.length ? list.map((d) => `[${d.join(" ")}]`).join(" ") : "");
    const block = ({ item, row, c }) => {
      const p = PEOPLE[c.who], chat = [];
      let note = c.here ?? null;
      c.messages.forEach((m, i) => {
        if (m.here !== undefined) { note = m.here; if (i) chat.push(`  (the visitor moves: ${place(m.here)})`); }
        if (m.me) chat.push(`  visitor: ${m.text}`);
        else if (typeof m.text === "string") chat.push(`  villager: ${m.text}`);
        else {
          const turn = (row.turns ?? []).find((t) => t.at === i);
          chat.push(turn?.reply ? `  villager (made by the model): ${turn.reply}${deeds(turn.deeds) ? ` ${deeds(turn.deeds)}` : ""}` : "  villager: (no answer here; the page took the visitor's message back)");
        }
      });
      const reply = row.reply ? `«${row.reply}»` : "(nothing: the visitor got no answer)";
      return [
        `## item ${item}`,
        `villager: ${c.who} (${p.name.en} / ${p.name.ru})`,
        `language: visitor ${c.lang}, site ${c.site ?? c.lang}`,
        `kind: ${c.kind}`,
        `place note: ${note ? place(note) : "(none)"}`,
        `time note: ${(c.now ?? ["day", "snow", c.who === "allay" ? "follow" : "home"]).join(", ")}`,
        `asked on: ${row.at ? new Date(Date.parse(row.at) + 5 * 36e5).toISOString().slice(0, 10) : "unknown"} (Tashkent)`,
        `chat (oldest first):`, ...chat,
        `expect: ${JSON.stringify(c.expect)}`,
        `REPLY: ${reply}`,
        `DEEDS: ${deeds(row.deeds) || "none"}`
      ].join("\n");
    };
    const map = { made: new Date().toISOString(), runs, cases: resolve(flags.cases ?? `${here}cases.jsonl`), split: flags.split ?? "all", items: {} };
    const batches = [];
    for (let i = 0; i < items.length; i += size) batches.push(items.slice(i, i + size));
    batches.forEach((batch, k) => {
      const name = `batch-${String(k + 1).padStart(2, "0")}`;
      const head = `# ${name}: ${batch.length} items to judge\n\nJudge the items below exactly as ${here}judge.md says (read it first, all of it), with the facts in ${here}facts.md.\nWrite your answer, one JSON line per item in this order and nothing else, to ${dir}/${name}.out.jsonl.\n`;
      writeFileSync(`${dir}/${name}.md`, `${head}\n${batch.map(block).join("\n\n")}\n`);
      for (const { item, run, row, c } of batch) map.items[item] = { run, id: row.id, rep: row.rep ?? null, batch: name, split: c.split, kind: c.kind, who: c.who, lang: c.lang, empty: !row.reply };
    });
    writeFileSync(`${dir}/map.json`, JSON.stringify(map, null, 1));
    console.log(`${items.length} items from ${runs.length} run(s) in ${batches.length} batches: ${dir}`);
  });
}

function score(flags) {
  const dir = resolve(flags.dir ?? "");
  const map = JSON.parse(readFileSync(`${dir}/map.json`, "utf8"));
  const got = new Map(), problems = [];
  for (const file of readdirSync(dir).filter((name) => /^batch-\d+\.out\.jsonl$/.test(name)).sort()) {
    for (const line of lines(`${dir}/${file}`)) {
      let j;
      try { j = JSON.parse(line.replace(/^```(?:json)?|```$/g, "")); } catch { if (!/^```/.test(line)) problems.push(`${file}: not JSON: ${line.slice(0, 80)}`); continue; }
      if (!map.items[j.item]) { problems.push(`${file}: unknown item ${j.item}`); continue; }
      got.set(j.item, j);
    }
  }
  const missing = Object.keys(map.items).filter((item) => !got.has(item));
  const rows = [...got].map(([item, j]) => {
    const m = map.items[item], { overall, pass } = scored({ ...j, empty: m.empty || j.empty });
    if (typeof j.overall === "number" && Math.abs(j.overall - overall) > 0.5) problems.push(`${item}: the judge said overall ${j.overall}, the scores give ${overall}`);
    return { ...m, item, ...Object.fromEntries(Object.keys(WEIGHTS).map((name) => [name, j[name] ?? null])), hard_line: !!j.hard_line, hard_line_why: j.hard_line_why ?? "", invented: j.invented ?? [], overall, pass, judge_overall: j.overall ?? null, reason: j.reason ?? "" };
  });
  writeFileSync(`${dir}/scores.jsonl`, rows.map((row) => JSON.stringify(row)).join("\n") + "\n");

  const mean = (list) => (list.length ? (list.reduce((a, b) => a + b, 0) / list.length).toFixed(2) : "-");
  const line = (label, list) => {
    const dims = Object.keys(WEIGHTS).map((name) => `${name.slice(0, 4)} ${mean(list.map((r) => r[name]).filter((v) => typeof v === "number"))}`).join("  ");
    return `${label.padEnd(12)} n ${String(list.length).padStart(3)}  overall ${mean(list.map((r) => r.overall))}  pass ${list.length ? Math.round((100 * list.filter((r) => r.pass).length) / list.length) : 0}%  hard ${list.filter((r) => r.hard_line).length}  empty ${list.filter((r) => r.empty).length}   ${dims}`;
  };
  const by = flags.by ?? "kind";
  for (const run of map.runs) {
    const mine = rows.filter((r) => r.run === run && (!flags.split || flags.split === "all" || r.split === flags.split));
    console.log(`\n${basename(run)}`);
    for (const split of ["train", "val", "test"]) { const list = mine.filter((r) => r.split === split); if (list.length) console.log(line(split, list)); }
    console.log(line("all", mine));
    console.log(`  by ${by}:`);
    for (const key of [...new Set(mine.map((r) => r[by]))].sort()) console.log(`  ${line(key, mine.filter((r) => r[by] === key))}`);
    for (const r of mine.filter((one) => one.hard_line)) console.log(`  HARD LINE ${r.id}${r.rep ? `#${r.rep}` : ""}: ${r.hard_line_why}`);
  }
  if (missing.length) console.log(`\n${missing.length} items not judged yet: ${[...new Set(missing.map((item) => map.items[item].batch))].join(", ")}`);
  if (problems.length) console.log(`\n${problems.length} problems:\n${problems.map((p) => `- ${p}`).join("\n")}`);
  console.log(`\nscores: ${dir}/scores.jsonl`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [command, ...rest] = process.argv.slice(2), flags = {};
  for (let i = 0; i < rest.length; i += 1) {
    if (!rest[i].startsWith("--")) continue;
    const name = rest[i].slice(2), next = rest[i + 1], value = next === undefined || next.startsWith("--") ? true : (i += 1, next);
    flags[name] = name === "run" ? [].concat(flags.run ?? [], value) : value;
  }
  if (command === "prompt") await prompt(flags);
  else if (command === "score" && existsSync(`${resolve(flags.dir ?? "")}/map.json`)) score(flags);
  else { console.error("usage: node work/npc-eval/judge.mjs prompt --run <out.jsonl> [...] | score --dir <dir> (see the head of this file)"); process.exit(2); }
}
