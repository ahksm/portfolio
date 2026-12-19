// The name of the player and the tables of the best results: the question at the first entrance, the screen
// with the tables, a board by every mini-game, and the table at the side after a game.
//   game.scores.top(id) -> [[name, result], ...], the best first, names as this visitor may see them
// A name the AI has marked for adults comes as "Player 18+ #tag" unless this browser has said it is 18 or older
// (settings.adult); the visitor's own name is always theirs.
import { span } from "../chat.js";
import { pick, t } from "../lang.js";
import { TABLES } from "../places.js";
import { progress } from "../progress.js";
import { onChange, settings } from "../settings.js";
import { chose, simplePage, SHORT } from "../simple-view.js";
import { call, check, forget, onRenamed, recall, recalled, shape, take, who } from "../who.js";

const GAMES = ["parkour", "dropper", "tntrun", "range"];
const TEXT = {
  ask: { en: "What's your nickname?", ru: "Какой у вас ник?" },
  why: { en: "Your best results in the mini-games will be listed under it.", ru: "Под ним ваши рекорды в мини-играх попадут в общую таблицу." },
  change: { en: "Your nickname", ru: "Ваш ник" },
  go: { en: "Join", ru: "Войти" }, save: { en: "Save", ru: "Сохранить" },
  erase: { en: "Delete me", ru: "Удалить меня" }, sure: { en: "Name and results?", ru: "Ник и рекорды?" },
  wait: { en: "One moment...", ru: "Секунду..." },
  records: { en: "Leaderboards", ru: "Рекорды" },
  nick: { en: "Nickname: %s", ru: "Ник: %s" }, none: { en: "not set", ru: "нет" },
  empty: { en: "Nobody has finished it yet", ru: "Пока никто не прошёл" },
  offline: { en: "The server is not answering. Your own best: %s", ru: "Сервер не отвечает. Ваш рекорд: %s" },
  first: { en: "be the first", ru: "место свободно" },
  top: { en: "%s: best", ru: "%s: рекорды" },
  place: { en: "%n: place %s in the table", ru: "%n: вы на %s месте в таблице" },
  unnamed: { en: "To get into the table, choose a nickname: pause menu, Leaderboards.", ru: "Чтобы попасть в таблицу, придумайте ник: меню паузы, «Рекорды»." },
  more: { en: "All leaderboards", ru: "Все рекорды" },
  renamed: { en: "Your nickname has been changed to %s", ru: "Ваш ник изменён на %s" }
};
// What others' marked names look like: for adults, and refused ones from before the AI was asked.
const MASK = { adult: { en: "Player 18+ #%s", ru: "Игрок 18+ #%s" }, hidden: { en: "Player #%s", ru: "Игрок #%s" } };
const WRONG = {
  shape: { en: "2 to 16 letters, digits or _", ru: "От 2 до 16 букв, цифр или _" },
  taken: { en: "Somebody already has this one", ru: "Этот ник уже занят" },
  reserved: { en: "This one belongs to the server", ru: "Этот ник занят сервером" },
  rude: { en: "This nickname won't do. Please choose another one.", ru: "Такой ник не подойдёт. Выберите другой." },
  slow: { en: "Too many tries, wait a minute", ru: "Слишком часто, подождите минуту" },
  offline: { en: "The server is not answering", ru: "Сервер не отвечает" }
};
const ROWS = 5; // on the boards and at the side

export function leaderboards(game) {
  const { gui, interact } = game;
  let tables = {}, at = -Infinity, chosen = GAMES[0];
  const def = (id) => game.games.def(id), name = (id) => pick(def(id).name), shown = (id, result) => def(id).show(result);
  const player = ([them, result, mask]) => [!mask ? them : who.tag && mask.tag === who.tag ? who.name : pick(mask.adult ? MASK.adult : MASK.hidden).replace("%s", mask.tag), result];
  const top = (id) => (tables[id] ?? []).map(player);

  async function refresh(force) {
    if (!force && performance.now() - at < 60000) return;
    at = performance.now();
    const answer = await call(settings.adult ? "/api/scores?adult=1" : "/api/scores");
    if (answer?.status !== 200) { at = -Infinity; return; }
    tables = answer.data;
    redraw();
  }

  // ---------- Results ----------

  // The server starts its own clock with the game; a result without it does not count.
  const started = {}, waiting = {}; // game -> promise of the run; game -> { run, result } of whoever has no name yet
  let table = 0;
  game.on("game", (id, state) => {
    if (state !== "start") return;
    window.clearTimeout(table);
    started[id] = call("/api/score", { game: id, start: true }).then((answer) => answer?.data.run);
  });
  game.on("result", async (id, result) => {
    const run = await started[id];
    if (!run) return;
    if (who.key) { send(id, run, result); return; }
    const before = waiting[id];
    if (!before || (def(id).more ? result > before.result : result < before.result)) waiting[id] = { run, result };
    gui.chat(span(pick(TEXT.unnamed), "gray"));
  });
  async function send(id, run, result) {
    const answer = await call("/api/score", { game: id, run, result, key: who.key, adult: settings.adult || undefined });
    if (answer?.status !== 200) return;
    tables[id] = answer.data.top;
    redraw();
    if (gui.atTitle) return;
    gui.chat(span(pick(TEXT.place).replace("%n", name(id)).replace("%s", answer.data.place), "gold"));
    if (window.innerWidth < 600) return; // no room beside the chat
    const side = (heading) => { if (!game.games.running && !gui.atTitle) gui.sidebar(heading, rows(id)); };
    table = window.setTimeout(() => { // when the big title has gone
      side(pick(TEXT.top).replace("%s", name(id)).toUpperCase());
      table = window.setTimeout(() => side(null), 12000);
    }, 3800);
  }
  const rows = (id) => top(id).slice(0, ROWS).map(([player, result], i) => [`${i + 1}. ${player}`, shown(id, result)]);
  // What was played before there was a name counts as well.
  function sendWaiting() {
    for (const [id, { run, result }] of Object.entries(waiting)) { delete waiting[id]; send(id, run, result); }
  }

  // ---------- The question at the entrance ----------

  let after = null; // what to do when there is an answer: to go into the world, or back to the screen before
  gui.addScreen("name", ({ el, button }) => {
    const entrance = Boolean(after); // asked on the way into the world
    const first = !who.name, input = el("input", { className: "text-field", type: "text", maxLength: 16, value: who.refused ? "" : who.name, autocomplete: "nickname", spellcheck: false, enterKeyHint: "go", ariaLabel: pick(TEXT.change) });
    for (const name of ["autocapitalize", "autocorrect"]) input.setAttribute(name, "off");
    const problem = el("p", { className: "problem", role: "status" });
    const say = (reason) => { problem.textContent = reason ? pick(WRONG[reason]) : ""; };
    const go = button(pick(first ? TEXT.go : TEXT.save), () => submit(), { className: !first ? "half" : entrance ? "wide" : "" });
    // Whoever pressed Play only to look is not made to invent a name: the plain page, or back to the title. A phone
    // has no Esc, and the button in the corner of the game is not there yet.
    const out = entrance ? [
      el("a", { className: "button half", href: simplePage(), textContent: pick(SHORT), onclick: () => { game.audio.ui?.("click"); chose("simple"); gui.linkOpened(simplePage()); } }),
      button(t("gui.back"), () => { after = null; gui.back(); }, { className: "half" })
    ] : [];
    const leave = () => { const act = after; after = null; if (act) act(); else gui.back(); };
    async function submit() {
      if (go.disabled) return;
      const bad = shape(input.value.trim());
      if (bad) { say(bad); input.focus(); return; }
      go.disabled = true; go.textContent = pick(TEXT.wait);
      const reason = await take(input.value.trim());
      if (gui.screen !== "name") return;
      if (reason) { go.disabled = false; go.textContent = pick(first ? TEXT.go : TEXT.save); say(reason); input.focus(); return; }
      sendWaiting();
      if (!first) refresh(true);
      leave();
    }
    input.oninput = () => say(null);
    if (who.refused) say("rude");
    let sure = false;
    const erase = button(pick(TEXT.erase), async () => {
      if (!sure) { sure = true; erase.textContent = pick(TEXT.sure); return; }
      erase.disabled = true;
      if (await forget()) { refresh(true); if (gui.screen === "name") leave(); } else { erase.disabled = false; say("offline"); }
    }, { className: "half" });
    const form = el("form", { className: "menu-ask name-ask" },
      el("h2", { textContent: pick(first ? TEXT.ask : TEXT.change) }), input, problem, el("p", { className: "why", textContent: pick(TEXT.why) }),
      el("div", { className: "menu-buttons" }, go, ...(first ? [] : [erase]), ...out));
    form.onsubmit = (event) => { event.preventDefault(); submit(); };
    input.onkeydown = (event) => { if (event.key === "Enter") { event.preventDefault(); submit(); } };
    queueMicrotask(() => { input.focus(); input.select(); });
    return [form];
  });
  // Before the world opens: there is no playing without a name, and a name once given is not asked for again, unless
  // the AI has refused it since. Returns true if the way into the world has been taken over: by the question, or by
  // waiting a moment for the server, which may remember a name this browser has lost.
  let waited = false;
  const named = () => who.name && !who.refused;
  game.askName = (enter) => {
    if (named() || navigator.webdriver && !window.askName) return false;
    after = enter;
    if (!waited) {
      waited = true;
      Promise.race([recalled, new Promise((done) => window.setTimeout(done, 1500))]).then(() => {
        if (!gui.atTitle || after !== enter) return;
        if (named()) { after = null; enter(); } else gui.open("name");
      });
      return true;
    }
    gui.open("name");
    return true;
  };
  gui.nameButton(() => [pick(TEXT.nick).replace("%s", who.name || pick(TEXT.none)), () => { after = null; gui.open("name"); }]);

  // ---------- The screen ----------

  gui.addScreen("records", ({ el, button }) => {
    const list = el("div", { className: "scroll", tabIndex: 0 });
    const fill = () => {
      const best = progress.best[chosen], line = (text, className = "") => el("div", { className: `row stat ${className}` }, el("span", { textContent: text }));
      const all = top(chosen);
      list.replaceChildren(...(all.length ? all.map(([player, result], i) => el("div", { className: `row stat${player === who.name ? " mine" : ""}` }, el("span", { textContent: `${i + 1}. ${player}` }), el("span", { textContent: shown(chosen, result) }))) : [line(at === -Infinity ? pick(TEXT.offline).replace("%s", best === undefined ? "-" : shown(chosen, best)) : pick(TEXT.empty))]));
    };
    const tabs = GAMES.map((id) => button(name(id), () => { chosen = id; mark(); fill(); }, { className: "tab" }));
    const mark = () => tabs.forEach((tab, i) => tab.setAttribute("aria-pressed", String(GAMES[i] === chosen)));
    mark(); fill();
    refresh(true).then(fill);
    return [
      el("h2", { className: "menu-title", textContent: pick(TEXT.records) }),
      el("div", { className: "menu-tabs" }, ...tabs),
      el("div", { className: "menu-list" }, list),
      el("div", { className: "menu-footer" }, button(pick(TEXT.nick).replace("%s", who.name || pick(TEXT.none)), () => { after = null; gui.open("name"); }, { className: "half" }), button(t("gui.done"), () => gui.back(), { className: "half" }))
    ];
  });
  const open = (id) => { chosen = id; gui.open("records"); };

  // ---------- Boards by the games ----------

  const boards = Object.entries(TABLES).map(([id, { at: place, yaw, width, height }]) => {
    interact.addTarget({ at: place, size: yaw % 180 ? [0.4, height, width] : [width, height, 0.4], reach: 8, label: () => pick(TEXT.more), use: () => open(id) });
    return game.signs.write({ at: place, yaw, width, height, pad: 0.12, lines: () => {
      const lines = rows(id), widest = 22; // figures stand at the right edge, dots lead to them
      return [{ text: name(id), size: 1.4, color: "#ffe27a", gap: 2 }, ...Array.from({ length: ROWS }, (_, i) => {
        const [who, value] = lines[i] ?? [`${i + 1}.`, i === lines.length ? pick(TEXT.first) : "-"];
        return { text: `${who} ${".".repeat(Math.max(2, widest - who.length - value.length))} ${value}`, size: 0.8, color: lines[i] ? ["#ffd24a", "#d8dee8", "#e09a5a"][i] ?? "#ffffff" : "#8a94a8" };
      })];
    } });
  });
  function redraw() { for (const board of boards) board.redraw(); }

  // ---------- A name changed by the owner ----------

  // The page asks the server about once a minute while it is in sight; a new name is told in the chat, as a server
  // would, and at the title screen as soon as the visitor goes in.
  let untold = "";
  const tell = (name) => gui.chat(span(pick(TEXT.renamed).replace("%s", name), "yellow"));
  onRenamed((name) => {
    if (gui.atTitle) untold = name; else tell(name);
    refresh(true);
  });
  game.on("entered", () => { if (untold) { tell(untold); untold = ""; } });

  game.scores = { top, open, refresh };
  onChange("lang", redraw);
  let shown18 = settings.adult;
  onChange("adult", (adult) => { if (adult !== shown18) { shown18 = adult; refresh(true); } });
  game.on("entered", () => refresh());
  if (!navigator.webdriver || window.askName) {
    recall();
    window.setInterval(() => { if (who.key && document.visibilityState === "visible") check(); }, 60000);
  }
}
