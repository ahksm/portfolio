// The own model for the eval: Ollama on the Windows side of this PC, reached from WSL through Windows curl.exe, with the
// options of the PC line (/root/work/portfolio-own-model/line.mjs: 4096 to read, 160 to write, temperature 0.4).
// The PC line serves the live site from the same Ollama, so every call here waits for one lock (flock): from all the eval
// tools together never more than one question in flight. A num_ctx other than the line's makes Ollama load the model anew,
// for the live site too: change it only on purpose, and ask once with 4096 afterwards so that it is loaded as before.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { dirname } from "node:path";

export const MODEL = "qwen4-35b-a3b-uncensored:iq2_xs";
export const LINE = { num_ctx: 4096, num_predict: 160, temperature: 0.4, top_p: 0.9, min_p: 0.1 }; // as line.mjs
export const LOCK = process.env.NPC_LOCK ?? "/root/.claude/jobs/8903c2a2/tmp/wt/npc/model.lock";
const WINDOWS = "/mnt/c/Windows/System32", URL = "http://127.0.0.1:11434";
// Visitors first: the PC line touches BUSY on every question of the live site, and every question here waits, under the
// lock, until that file is YIELD seconds old (or gone). Both sides count in seconds of the wall clock (date, the file's
// mtime), so the clock of WSL being set back by ~3 s now and then does not matter at this scale.
export const BUSY = process.env.NPC_BUSY ?? "/run/portfolio-line.busy", YIELD = 60;
export const SHELL = `b="$NPC_BUSY"; while [ -e "$b" ] && [ $(( $(date +%s) - $(stat -c %Y "$b" 2>/dev/null || echo 0) )) -lt ${YIELD} ]; do sleep 2; done; printf "\\001" >&2; exec "$0" "$@"`;

// Windows programs are started through a socket that changes with every start of WSL (as line.mjs does).
function windows() {
  const all = existsSync("/run/WSL") ? readdirSync("/run/WSL").filter((name) => name.endsWith("_interop")).map((name) => `/run/WSL/${name}`) : [];
  return { ...process.env, WSL_INTEROP: process.env.WSL_INTEROP ?? all.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0] };
}

/** curl.exe under the lock, after the visitors of the live site (SHELL): { out, code, waited, ms } where waited is the time
 * behind the lock and the visitors, and ms counts from the moment the question went (monotonic clock). */
function curl(args, input, { wait = 1800, locked = true } = {}) {
  mkdirSync(dirname(LOCK), { recursive: true });
  const asked = performance.now();
  // Once the lock is taken and the live site is quiet, the shell says so with one byte on stderr, then becomes curl.exe. (A time printed by `date`
  // was no good: the clock of WSL jumps when it is set right, and an answer once took -1834 ms.)
  const command = locked ? ["flock", ["-w", String(wait), LOCK, "sh", "-c", SHELL, "./curl.exe", ...args]] : ["./curl.exe", args];
  return new Promise((done) => {
    const child = spawn(command[0], command[1], { cwd: WINDOWS, env: { ...windows(), NPC_BUSY: BUSY } });
    let out = "", err = "", took = locked ? null : asked;
    child.stdout.on("data", (part) => { out += part; });
    child.stderr.on("data", (part) => { if (took === null && part.includes(1)) took = performance.now(); err += part; });
    child.stdin.on("error", () => {});
    child.on("error", (error) => done({ out: "", code: -1, error: error.message, waited: 0, ms: Math.round(performance.now() - asked) }));
    child.on("close", (code) => {
      const ended = performance.now(), from = took ?? asked;
      done({ out, code, error: code ? err.replace(/\x01/g, "").trim().slice(0, 300) || `exit ${code}` : null, waited: Math.round(from - asked), ms: Math.round(ended - from) });
    });
    child.stdin.end(input ?? "");
  });
}

/**
 * One chat turn: (messages, options) -> { text, done, ms, waited, prompt, promptMs, out, outMs, load, total, queued, error }.
 * ms: wall time from taking the lock to the answer; total/load/promptMs/outMs: Ollama's own durations; queued: the rest of
 * total, spent behind questions of others (the PC line of the live site, the bot), which the lock cannot hold back.
 */
export async function chat(messages, options = {}, { timeout = 180, think = false, keep = "10m" } = {}) {
  const body = { model: MODEL, messages, stream: false, think, keep_alive: keep, options: { ...LINE, ...options } };
  const r = await curl(["-s", "-m", String(timeout), "-H", "Content-Type: application/json", "--data-binary", "@-", `${URL}/api/chat`], JSON.stringify(body));
  let o = null;
  try { o = JSON.parse(r.out); } catch { /* below */ }
  if (!o || o.error || typeof o.message?.content !== "string") return { text: null, error: o?.error ?? r.error ?? String(r.out).slice(0, 200), ms: r.ms, waited: r.waited };
  const msOf = (ns) => (Number.isFinite(ns) ? Math.round(ns / 1e6) : null);
  return {
    text: o.message.content, thinking: o.message.thinking || undefined, done: o.done_reason, ms: r.ms, waited: r.waited,
    prompt: o.prompt_eval_count ?? 0, promptMs: msOf(o.prompt_eval_duration), out: o.eval_count ?? 0, outMs: msOf(o.eval_duration),
    load: msOf(o.load_duration), total: msOf(o.total_duration),
    // Time inside Ollama that was neither loading, reading nor writing: waiting behind another question (the live site, the bot).
    queued: Math.max(0, msOf(o.total_duration) - msOf(o.load_duration) - msOf(o.prompt_eval_duration) - msOf(o.eval_duration))
  };
}

/** What Ollama holds in memory: GET /api/ps (no lock needed, it asks no model). */
export async function ps() {
  const r = await curl(["-s", "-m", "15", `${URL}/api/ps`], "", { locked: false });
  try { return JSON.parse(r.out).models ?? []; } catch { return null; }
}

/** The options of a command line: --ctx 8192 --predict 200 --temp 0.7 --top_p 0.8 --min_p 0.05 --seed 1 --opt name=value. */
export function optionsFrom(flags) {
  const options = {};
  const num = (name, key) => { if (flags[name] !== undefined) options[key] = Number(flags[name]); };
  num("ctx", "num_ctx"); num("predict", "num_predict"); num("temp", "temperature"); num("top_p", "top_p"); num("min_p", "min_p"); num("top_k", "top_k");
  num("seed", "seed"); num("repeat_penalty", "repeat_penalty"); num("presence_penalty", "presence_penalty");
  for (const pair of [].concat(flags.opt ?? [])) { const [key, value] = String(pair).split("="); options[key] = Number.isNaN(Number(value)) ? value : Number(value); }
  return options;
}
