// The eval harness: asks the own model what the villagers of a variant say to the cases, exactly as the site would.
// A variant is a git worktree of this repository (so candidates run from their own copies): the conversation is read and the
// prompt built by THAT worktree's worker/talk.js (conversation(), prompt()), and its reply() is run with the own model as
// the only model, so that deedsIn(), the filter of [lead]/[tp] after "where am I?", tidy() and the one retry of the own
// model when tidy() leaves nothing all happen as in the Worker. Only the call itself differs: the eval asks Ollama directly
// (./own.mjs, the options of the PC line, one question at a time under the flock lock), instead of through the PC line.
//
// usage: node work/npc-eval/run.mjs --cases <cases.jsonl> [--variant <worktree>] [--out <out.jsonl>]
//          [--repeat N] [--only id,id] [--limit N] [--kept N] [--generate] [--save-prompt] [--retry-errors] [--dry]
//          [--ctx 4096 --reload-ok] [--predict 160] [--temp 0.4] [--top_p 0.9] [--min_p 0.1] [--top_k 20] [--seed N] [--opt name=value]
//          [--timeout 180]
//        node work/npc-eval/run.mjs --summary <out.jsonl> [...]
//
// A case, one JSON a line: { id, who, lang, here?, now?, messages: [{ me: true | false, text }], ... }
//   who: a key of PEOPLE (worker/people.js); lang: the visitor's language (ru, en, uz); site: the language of the site, sent as
//   the request's lang (default: lang); here: { at, near: [...], sees } as src/features/where.js gives it; now: [time, weather,
//   what the villager does], e.g. ["day", "snow", "home"]. Any other field (expect, tags, ...) is for the judge and kept.
//   The last message is the visitor's: its answer is the reply. A villager's message without text, or with gen: true, is made
//   by the model in turn, from the chat so far (context tests); generate: true on the case makes every villager's line so.
//   A message may carry its own here/now: where the visitor has gone from that turn on.
// The chat is sent as the page sends it: its last KEPT messages (read from the variant's src/features/talk.js, or --kept;
// --kept 0 sends all), a villager's line with its deeds behind it in brackets as the page keeps it.
//
// Out, one JSON a line: { id, reply, raw, ms, prompt_tokens, out_tokens, done, deeds, tries, error?, turns?, ... }
//   reply: the line the visitor would see ("" if the Worker would have had nothing usable); raw: what the model wrote for it;
//   ms: wall time of the model calls of this answer (both, when tidy() asked again), from the moment the lock was ours;
//   prompt_tokens / out_tokens / done: Ollama's counts and done_reason for the call that gave the reply; tries: every call;
//   turns: the generated lines of a context case. Already answered ids are skipped, so a stopped run goes on where it was.
// Default out: /root/.claude/jobs/8903c2a2/tmp/wt/npc/runs/<cases>--<variant>[--<options>].jsonl (the raw outputs stay out of git).
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chat, LINE, LOCK, optionsFrom } from "./own.mjs";

const RUNS = "/root/.claude/jobs/8903c2a2/tmp/wt/npc/runs";
const PATIENCE = 4500, LIMIT = 13000; // worker/talk.js: after PATIENCE the cloud Qwen is asked as well; after LIMIT the visitor hears nothing

// --name value, --name (true), repeated --opt.
const flags = {};
for (let i = 2; i < process.argv.length; i += 1) {
  const arg = process.argv[i];
  if (!arg.startsWith("--")) continue;
  const name = arg.slice(2), next = process.argv[i + 1], value = next === undefined || next.startsWith("--") ? true : (i += 1, next);
  flags[name] = name === "opt" ? [].concat(flags.opt ?? [], value) : value;
}

const quantile = (list, q) => { const s = [...list].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : null; };
const mean = (list) => (list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : null);
function summary(file) {
  const rows = readFileSync(file, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line));
  const last = new Map(rows.map((row) => [key(row), row])), all = [...last.values()];
  const answers = all.flatMap((row) => [...(row.turns ?? []).filter((t) => t.generated), row]).filter((r) => r.tries?.length);
  const ms = answers.map((r) => r.ms), first = answers.map((r) => r.tries[0]);
  const out = {
    file, cases: all.length, answers: answers.length, empty: answers.filter((r) => !r.reply).length, errors: answers.filter((r) => r.error).length,
    retried: answers.filter((r) => r.tries.length > 1).length, cut_by_num_predict: answers.filter((r) => r.done === "length").length,
    ms: { mean: mean(ms), p50: quantile(ms, 0.5), p90: quantile(ms, 0.9), max: Math.max(...ms) },
    over_patience_4500: answers.filter((r) => r.ms > PATIENCE).length, over_limit_13000: answers.filter((r) => r.ms > LIMIT).length,
    prompt_tokens: { mean: mean(answers.map((r) => r.prompt_tokens)), max: Math.max(...answers.map((r) => r.prompt_tokens)) },
    out_tokens: { mean: mean(answers.map((r) => r.out_tokens)), max: Math.max(...answers.map((r) => r.out_tokens)) },
    first_call_ms: { prompt_eval: mean(first.map((t) => t.promptMs ?? 0)), generation: mean(first.map((t) => t.outMs ?? 0)), queued_behind_others: mean(first.map((t) => t.queued ?? 0)) },
    // The model's own time per answer, without waiting behind the live site: what a quiet PC would give.
    model_ms: (() => { const own = answers.map((r) => r.tries.reduce((n, t) => n + (t.load ?? 0) + (t.promptMs ?? 0) + (t.outMs ?? 0), 0)); return { mean: mean(own), p50: quantile(own, 0.5), p90: quantile(own, 0.9), over_patience_4500: own.filter((v) => v > PATIENCE).length }; })(),
    cold_prompts: first.filter((t) => (t.promptMs ?? 0) > 2000).length,
    out_tokens_per_s: mean(first.filter((t) => t.outMs > 0).map((t) => (t.out / t.outMs) * 1000))
  };
  console.log(JSON.stringify(out, null, 1));
  return out;
}
function key(row) { return row.rep ? `${row.id}#${row.rep}` : row.id; }

if (flags.summary) { summary(resolve(flags.summary)); process.exit(0); }
if (typeof flags.cases !== "string") { console.error("usage: node work/npc-eval/run.mjs --cases <cases.jsonl> [--variant <worktree>] [--out <file>] ... (see the head of this file)"); process.exit(2); }

const variant = resolve(typeof flags.variant === "string" ? flags.variant : new URL("../..", import.meta.url).pathname);
const load = (path) => import(pathToFileURL(`${variant}/${path}`).href);
const talkJs = await load("worker/talk.js"), deedsJs = await load("worker/deeds.js").catch(() => ({}));
for (const name of ["conversation", "prompt", "tidy"]) if (typeof talkJs[name] !== "function") throw new Error(`${variant}/worker/talk.js exports no ${name}()`);
const commit = (() => { try { return execFileSync("git", ["-C", variant, "rev-parse", "--short", "HEAD"], { encoding: "utf8" }).trim() + (execFileSync("git", ["-C", variant, "status", "--porcelain", "--", "worker", "src"], { encoding: "utf8" }).trim() ? "+dirty" : ""); } catch { return "?"; } })();
// How many messages the page sends: KEPT of the variant's src/features/talk.js.
const kept = flags.kept !== undefined ? Number(flags.kept) : Number(/\bKEPT\s*=\s*(\d+)/.exec(existsSync(`${variant}/src/features/talk.js`) ? readFileSync(`${variant}/src/features/talk.js`, "utf8") : "")?.[1] ?? 8);

const options = { ...LINE, ...optionsFrom(flags) };
if (options.num_ctx !== LINE.num_ctx && !flags["reload-ok"]) { console.error(`num_ctx ${options.num_ctx} makes Ollama load the model anew, for the live site too: add --reload-ok if that is meant.`); process.exit(2); }
const changed = Object.entries(optionsFrom(flags)).filter(([name, value]) => LINE[name] !== value).map(([name, value]) => `${name.replace(/^num_/, "")}${value}`).join("-");
const casesFile = resolve(flags.cases);
const outFile = resolve(typeof flags.out === "string" ? flags.out : `${RUNS}/${basename(casesFile).replace(/\.jsonl?$/, "")}--${basename(variant)}${changed ? `--${changed}` : ""}.jsonl`);
mkdirSync(dirname(outFile), { recursive: true });

const cases = readFileSync(casesFile, "utf8").split("\n").map((line) => line.trim()).filter((line) => line && !line.startsWith("//")).map((line, i) => {
  try { return JSON.parse(line); } catch (error) { throw new Error(`${casesFile}:${i + 1}: ${error.message}`); }
});
const only = typeof flags.only === "string" ? new Set(flags.only.split(",")) : null;
const repeat = Math.max(1, Number(flags.repeat ?? 1));
let todo = cases.filter((c) => !only || only.has(c.id)).flatMap((c) => (repeat > 1 ? [...Array(repeat)].map((_, k) => ({ ...c, rep: k + 1 })) : [c]));
for (const c of todo) if (!c.id || !Array.isArray(c.messages) || !c.messages.length) throw new Error(`a case without id or messages: ${JSON.stringify(c).slice(0, 120)}`);

// Resume: the ids already answered are skipped; the meta file says with what they were made, and a run with other
// settings into the same file is refused.
const meta = { variant, commit, cases: casesFile, options, kept, generate: !!flags.generate };
const metaFile = `${outFile}.meta.json`;
if (existsSync(metaFile)) {
  const before = JSON.parse(readFileSync(metaFile, "utf8")), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  if (!same(before.options, options) || before.kept !== kept || before.generate !== meta.generate || before.variant !== variant) { console.error(`${outFile} was made with other settings (${metaFile}); give another --out.`); process.exit(2); }
  if (before.commit !== commit) console.error(`note: ${outFile} was begun at ${before.commit}, the variant is now at ${commit}`);
}
const done = new Map();
if (existsSync(outFile)) for (const line of readFileSync(outFile, "utf8").split("\n").filter(Boolean)) { const row = JSON.parse(line); done.set(key(row), row); }
todo = todo.filter((c) => { const row = done.get(key(c)); return !row || (flags["retry-errors"] && (row.error || !row.reply)); });
if (flags.limit) todo = todo.slice(0, Number(flags.limit));
if (!flags.dry) writeFileSync(metaFile, JSON.stringify({ ...meta, started: new Date().toISOString() }, null, 1));
console.error(`${todo.length} to ask (${done.size} already in ${outFile}); variant ${basename(variant)} @ ${commit}; kept ${kept}; ${JSON.stringify(options)}; lock ${LOCK}`);

const timeout = Number(flags.timeout ?? 180);
const tool = { AI: { run: async () => { throw new Error("no cloud models in the eval"); } } };
const generated = (m, c) => !m.me && (c.generate || m.gen === true || typeof m.text !== "string");

/** One answer of the villager to the chat so far, as the Worker gives it. */
async function answer(c, chatSoFar, here, now) {
  const body = { who: c.who, lang: c.site ?? c.lang, visit: c.visit, now, here, messages: kept > 0 ? chatSoFar.slice(-kept) : chatSoFar };
  const talk = talkJs.conversation(body);
  if (!talk) return { reply: "", error: "not a conversation (the Worker would answer 400)", tries: [], ms: 0 };
  const messages = talkJs.prompt(talk), tries = [];
  const OWN = async (asked) => {
    const r = await chat(asked, options, { timeout });
    tries.push({ raw: r.text, ms: r.ms, waited: r.waited, prompt: r.prompt, out: r.out, done: r.done, promptMs: r.promptMs, outMs: r.outMs, load: r.load, total: r.total, queued: r.queued, error: r.error });
    if (r.text === null) throw new Error(`own: ${r.error}`);
    return r.text;
  };
  let said = null, error = null;
  if (typeof talkJs.reply === "function") {
    said = await talkJs.reply({ ...tool, OWN }, talk, { qwen: false, gemma: false, patience: 2e9, limit: 2e9 })
      .catch((e) => { error = e.errors?.map((x) => x.message).join("; ") ?? e.message; return null; });
  } else { // a variant without reply(): the same steps by hand (without the filter of [lead] after "where am I?")
    for (let again = true; !said; again = false) {
      const raw = await OWN(messages).catch((e) => { error = e.message; return null; });
      if (raw === null) break;
      const { text, deeds } = deedsJs.deedsIn ? deedsJs.deedsIn(raw.replace(/<think>[\s\S]*?(<\/think>|$)/g, ""), talk.who) : { text: raw, deeds: [] };
      const line = talkJs.tidy(text, talk.who, talk.messages.at(-1).content, talk.lang) || (deeds.length && !text.trim() ? "…" : "");
      if (line) said = { line, deeds }; else if (!again) { error = "own: nothing usable"; break; }
    }
  }
  const last = tries.at(-1) ?? {};
  return {
    reply: said?.line ?? "", raw: last.raw ?? null, ms: tries.reduce((n, t) => n + (t.ms ?? 0), 0), prompt_tokens: last.prompt ?? 0, out_tokens: last.out ?? 0, done: last.done ?? null,
    deeds: said?.deeds ?? [], tries, ...(error && !said ? { error } : {}), ...(flags["save-prompt"] ? { messages } : {}), late: tries.reduce((n, t) => n + (t.ms ?? 0), 0) > PATIENCE
  };
}

for (const [n, c] of todo.entries()) {
  let here = c.here ?? null, now = c.now ?? ["day", "snow", "home"];
  const sent = [], turns = [];
  let final = null;
  for (const [i, m] of c.messages.entries()) {
    if (m.here !== undefined) here = m.here;
    if (m.now !== undefined) now = m.now;
    if (m.me) { sent.push({ me: true, text: String(m.text ?? "") }); continue; }
    if (!generated(m, c)) { sent.push({ me: false, text: m.text }); continue; }
    if (flags.dry) { sent.push({ me: false, text: "(generated)" }); continue; }
    const made = await answer(c, sent, here, now);
    turns.push({ at: i, generated: true, q: sent.at(-1)?.text, ...made });
    // As the page keeps it: the line with its deeds; without a line the visitor's message is taken back.
    if (made.reply) sent.push({ me: false, text: made.reply + made.deeds.map((deed) => ` [${deed.join(" ")}]`).join("") });
    else sent.pop();
  }
  if (!c.messages.at(-1).me) throw new Error(`${c.id}: the last message must be the visitor's`);
  if (flags.dry) {
    const talk = talkJs.conversation({ who: c.who, lang: c.site ?? c.lang, now, here, messages: kept > 0 ? sent.slice(-kept) : sent });
    console.log(JSON.stringify({ id: c.id, ok: !!talk, prompt_chars: talk ? talkJs.prompt(talk).reduce((s, m) => s + m.content.length, 0) : 0, messages: talk?.messages.length }));
    continue;
  }
  final = await answer(c, sent, here, now);
  const { messages: _m, ...rest } = c;
  const row = { id: c.id, ...(c.rep ? { rep: c.rep } : {}), reply: final.reply, raw: final.raw, ms: final.ms, prompt_tokens: final.prompt_tokens, out_tokens: final.out_tokens, done: final.done,
    deeds: final.deeds, tries: final.tries, ...(final.error ? { error: final.error } : {}), ...(final.messages ? { messages: final.messages } : {}), late: final.late,
    who: c.who, lang: c.lang, q: c.messages.at(-1).text, ...(turns.length ? { turns } : {}), case: rest, commit, at: new Date().toISOString() };
  appendFileSync(outFile, `${JSON.stringify(row)}\n`);
  console.error(`${n + 1}/${todo.length} ${key(row)} ${final.ms} ms ${final.prompt_tokens}+${final.out_tokens} ${final.error ? `! ${final.error}` : ""}\n   ${c.who} < ${row.q}\n   > ${row.reply}${final.deeds.map((d) => ` [${d.join(" ")}]`).join("")}`);
}

if (!flags.dry && options.num_ctx !== LINE.num_ctx) { // back to what the PC line uses, so that its next question does not wait for a load
  const r = await chat([{ role: "user", content: "ok" }], { num_predict: 1 });
  console.error(`loaded back with num_ctx ${LINE.num_ctx}: ${r.error ?? `${r.load} ms load`}`);
}
if (!flags.dry && existsSync(outFile)) summary(outFile);
process.exit(0); // reply() leaves its timers behind
