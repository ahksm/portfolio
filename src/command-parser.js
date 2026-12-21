// Reads typed commands the way the game's Brigadier does: knows how far the text makes sense,
// what could come next and where exactly it goes wrong. The commands themselves are in commands.js.
import { pick } from "./lang.js";

// The game's own wording (its en_us and ru_ru files).
export const ERRORS = {
  command: { en: "Unknown or incomplete command. See below for error", ru: "Неизвестная или неполная команда. См. ниже, чтобы найти ошибку" },
  argument: { en: "Incorrect argument for command", ru: "Неверный аргумент для команды" },
  separator: { en: "Expected whitespace to end one argument, but found trailing data", ru: "Ожидался пробел, разделяющий аргументы, но он был пропущен" },
  integer: { en: "Invalid integer '%s'", ru: "Неверное целое число «%s»" },
  number: { en: "Invalid double '%s'", ru: "Неверное вещественное число «%s»" },
  low: { en: "Integer must not be less than %s, found %s", ru: "Целое число не может быть меньше %s, найдено %s" },
  high: { en: "Integer must not be more than %s, found %s", ru: "Целое число не может быть больше %s, найдено %s" },
  bool: { en: "Invalid boolean: expected 'true' or 'false' but found '%s'", ru: "Неверное логическое значение: ожидалось «true» или «false», обнаружено «%s»" },
  pos: { en: "Incomplete (expected 3 coordinates)", ru: "Не завершено (ожидается 3 координаты)" },
  player: { en: "No player was found", ru: "Игрок не найден" },
  here: { en: "<--[HERE]", ru: "<--[ЗДЕСЬ]" },
  at: { en: "%s at position %s: %s", ru: "%s в позиции %s: %s" }
};

// Puts arguments into a text with %s. They may be page elements, so the result is a list of parts.
export function fill(template, ...args) {
  const parts = [];
  pick(template).split("%s").forEach((text, i) => { if (i) parts.push(args[i - 1] ?? ""); if (text) parts.push(text); });
  return parts.map((part) => (part instanceof Node ? part : String(part)));
}
const plain = (template, ...args) => fill(template, ...args).join("");

class Mistake extends Error {
  constructor(message, at, reached = at) { super(message); Object.assign(this, { at, reached }); }
}
const word = (reader) => { const end = reader.text.indexOf(" ", reader.at), token = reader.text.slice(reader.at, end < 0 ? undefined : end); reader.at += token.length; return token; };
const list = (options) => (typeof options === "function" ? options() : options);

/**
 * The kinds of arguments. Each one: { name, read(reader) -> value, options() -> suggestions }.
 * `optional: true` lets the command end before it.
 */
export const arg = {
  // One of several words. options: an array or a function; error: what is said about any other word, with %s for it.
  choice: (name, options, { error = ERRORS.argument, ...more } = {}) => ({
    name, options: () => list(options), ...more,
    read(reader) {
      const from = reader.at, token = word(reader), known = list(options).find((o) => o.toLowerCase() === token.toLowerCase());
      if (known === undefined) throw new Mistake(plain(error, token), from, reader.at);
      return known;
    }
  }),
  // Any single word, with suggestions.
  word: (name, options = [], more = {}) => ({ name, options: () => list(options), read: word, ...more }),
  // Everything up to the end of the line.
  text: (name, options = [], more = {}) => ({ name, options: () => list(options), read(reader) { const text = reader.text.slice(reader.at); reader.at = reader.text.length; return text; }, ...more }),
  integer: (name, { min = -Infinity, max = Infinity, options = [], ...more } = {}) => ({
    name, options: () => list(options), ...more,
    read(reader) {
      const from = reader.at, token = word(reader);
      if (!/^-?\d+$/.test(token)) throw new Mistake(plain(ERRORS.integer, token), from, reader.at);
      if (Number(token) < min) throw new Mistake(plain(ERRORS.low, min, token), from, reader.at);
      if (Number(token) > max) throw new Mistake(plain(ERRORS.high, max, token), from, reader.at);
      return Number(token);
    }
  }),
  bool: (name, more = {}) => arg.choice(name, ["true", "false"], { error: ERRORS.bool, ...more }),
  // x y z; ~ is where one stands. The value: [{ relative, value }, ...].
  position: (name, more = {}) => ({
    name, options: () => ["~", "~ ~", "~ ~ ~"], spaced: true, ...more,
    read(reader) {
      const from = reader.at;
      return [0, 1, 2].map((i) => {
        if (i) { if (reader.text[reader.at] !== " ") throw new Mistake(plain(ERRORS.pos), from, reader.at); reader.at += 1; }
        const start = reader.at, token = word(reader), [, tilde, number] = /^(~?)(-?\d*\.?\d*)$/.exec(token) ?? [];
        if (!token) throw new Mistake(plain(ERRORS.pos), from, reader.at);
        if (number === undefined || (number && !Number.isFinite(Number(number))) || (!tilde && !number)) throw new Mistake(plain(ERRORS.number, token), start, start);
        return { relative: Boolean(tilde), value: Number(number || 0) };
      });
    }
  })
};

// "time set <time>": the form of a command as help shows it.
const usageOf = (node) => (typeof node === "string" ? node : node.optional ? `[<${node.name}>]` : `<${node.name}>`);
export const usage = (name, form, from = 0) => [name, ...form.args.slice(from).map(usageOf)].filter(Boolean).join(" ");

// As in the game: what is typed may be the beginning of the suggestion or of one of its words.
const fits = (typed, option) => { const a = typed.toLowerCase(), b = option.toLowerCase(); return a !== b && (b.startsWith(a) || b.split(/[_.]/).some((part, i) => i && part.startsWith(a))); };

/**
 * find(name) -> a command { name, forms: [{ args, run }] } or undefined; names() -> all names for suggestions.
 * Everything works on the text without its slash.
 */
export function createParser({ find, names }) {
  // Tries one form of a command. `at` in the result: up to where it was understood.
  function attempt(form, text, start) {
    const reader = { text, at: start }, values = {}, spans = [];
    let open = null; // the argument that is being typed: { node, from }
    const stop = (more) => ({ form, values, spans, open, at: spans.at(-1)?.to ?? start, left: form.args.slice(spans.length), ...more });
    for (const node of form.args) {
      const literal = typeof node === "string";
      if (reader.at >= text.length) return stop({ missing: !node.optional });
      if (text[reader.at] !== " ") return stop({ error: new Mistake(plain(ERRORS.separator), reader.at) });
      const from = reader.at += 1;
      open = { node, from };
      if (from >= text.length) return stop({ missing: !node.optional, waiting: true });
      try {
        if (literal) { if (word(reader) !== node) throw new Mistake(plain(ERRORS.argument), from, from); } else values[node.name] = node.read(reader);
      } catch (error) {
        if (!(error instanceof Mistake)) throw error;
        return stop({ error });
      }
      spans.push({ from, to: reader.at, literal });
      if (reader.at < text.length) open = null;
    }
    if (reader.at < text.length) return stop({ error: new Mistake(plain(ERRORS.argument), reader.at + 1), open: null });
    return stop({});
  }
  const reached = (tried) => (tried.error ? tried.error.reached : tried.missing ? tried.at + 0.5 : Infinity);

  /** { command, form, values, spans, error } of a text. error: a Mistake with the place of the fault. */
  function parse(text) {
    const name = /^\S*/.exec(text)[0], command = find(name);
    if (!command) return { error: new Mistake(plain(ERRORS.command), 0), spans: [], at: 0, tries: [] };
    const tries = command.forms.map((form) => attempt(form, text, name.length));
    const best = tries.reduce((a, b) => (reached(b) > reached(a) ? b : a));
    const error = best.error ?? (best.missing ? new Mistake(plain(ERRORS.command), text.length) : null);
    return { ...best, command, name, error, tries };
  }

  /** What the game shows while one types: { start, list: suggestions for the text from `start` on, hints: lines of usage, mistake }. */
  function suggest(text) {
    if (!text.includes(" ")) {
      const found = names().filter((name) => fits(text, name));
      const known = find(text);
      return { start: 0, list: found, hints: known && !found.length ? [] : [], mistake: found.length || known ? null : new Mistake(plain(ERRORS.command), 0) };
    }
    const { command, tries, error } = parse(text);
    if (!command) return { start: 0, list: [], hints: [], mistake: error };
    const opened = tries.filter((t) => t.open), start = Math.max(-1, ...opened.map((t) => t.open.from)), typed = text.slice(start);
    const found = new Set();
    for (const { open: { node, from } } of opened) {
      if (from !== start) continue;
      for (const option of typeof node === "string" ? [node] : node.options()) if (node.spaced ? option !== typed && option.startsWith(typed) : fits(typed, option)) found.add(option);
    }
    // Waiting for something that cannot be guessed: say what it is.
    const hints = new Set(tries.filter((t) => t.waiting && t.open.from === start).map((t) => usage("", t.form, t.spans.length)));
    return { start: Math.max(0, start), list: [...found], hints: [...hints], mistake: found.size || hints.size || !error || error.at >= text.length ? null : error };
  }

  /** The text in the colours of the game: [{ text, colour }]. */
  function paint(text) {
    const { spans, command, name, error } = parse(text), colours = ["aqua", "yellow", "green", "pink", "gold"], pieces = [];
    if (!command) return [{ text, colour: names().some((n) => n.startsWith(text)) ? "gray" : "red" }];
    let at = name.length, n = 0;
    pieces.push({ text: text.slice(0, at), colour: "gray" });
    for (const { from, to, literal } of spans) {
      pieces.push({ text: text.slice(at, from), colour: "gray" }, { text: text.slice(from, to), colour: literal ? "gray" : colours[n++ % colours.length] });
      at = to;
    }
    if (at < text.length) pieces.push({ text: text.slice(at), colour: error ? "red" : "gray" });
    return pieces;
  }

  return { parse, suggest, paint };
}

// "Incorrect argument for command at position 4: ...ime foo<--[HERE]"
export function explain(text, { message, at }) {
  return plain(ERRORS.at, message, at, `${at > 10 ? "..." : ""}${text.slice(Math.max(0, at - 10), at)}${pick(ERRORS.here)}`);
}
