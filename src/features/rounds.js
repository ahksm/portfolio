// Shared rounds of the mini-games, with whoever else is on the island (src/features/multi.js, worker/room.js).
// Starting TNT Run, the parkour, the dropper or the range with others standing near, or "Call everybody" in a game's
// hotbar, opens a lobby for 20 seconds: the others get an invitation with "Join" (J), which takes them to the start.
// Then everybody starts at once, by the clock on the wall: a slow page would count its ticks late. In TNT Run the room says which blocks have been stepped on and who is the last one
// standing; the parkour and the dropper are a race against the same clock; at the range everybody shoots at the same
// targets. At the end a board shows the places, and J calls everybody once more. Results still go to each game's table as
// before (src/features/leaderboards.js). With nobody near, a game starts alone, as it always has.
import { span } from "../chat.js";
import { clock } from "../games.js";
import { pick } from "../lang.js";

const TEXT = {
  invite: { en: "%s invites you to %g", ru: "%s зовёт в %g" },
  join: { en: "Join", ru: "Присоединиться" },
  waiting: { en: "%g: waiting for players", ru: "%g: ждём игроков" },
  players: { en: "Players: %n", ru: "Игроков: %n" },
  now: { en: "Start now", ru: "Начать сейчас" },
  out: { en: "Leave", ru: "Выйти" },
  call: { en: "Call everybody", ru: "Позвать всех" },
  called: { en: "The others are invited: the round starts in 20 seconds", ru: "Остальные позваны: раунд начнётся через 20 секунд" },
  alone: { en: "Nobody joined, you play on your own", ru: "Никто не присоединился, играете одни" },
  gone: { en: "The round was called off", ru: "Раунд отменён" },
  running: { en: "A round is already on, wait for the next one", ru: "Раунд уже идёт, подождите следующий" },
  go: { en: "Go!", ru: "Вперёд!" },
  ready: { en: "Everybody starts together", ru: "Все стартуют вместе" },
  results: { en: "%g: results", ru: "%g: итоги" },
  nobody: { en: "nobody finished", ru: "никто не дошёл до конца" },
  again: { en: "Once more", ru: "Ещё раз" },
  you: { en: "you", ru: "вы" },
  how: {
    won: { en: "won", ru: "победа" }, out: { en: "out", ru: "вне игры" }, left: { en: "left the round", ru: "выход из раунда" },
    late: { en: "time ran out", ru: "время вышло" }, done: { en: "finished", ru: "финиш" }
  },
  fell: { en: "%s is out. Still running: %n", ru: "%s выбывает. Осталось: %n" },
  finished: { en: "%s finished: %t", ru: "%s финиширует: %t" },
  points: { en: "%n pts", ru: "%n очк." },
  s: { en: " s", ru: " с" }
};
const GAMES = ["tntrun", "parkour", "dropper", "range"];
const NEARBY = 32; // blocks: others this near when a game starts open a lobby
const HERE = 12; // blocks: whoever joins from this near stays where they are
const CALM = 60000; // ms after a lobby without others before the next one opens by itself
const COUNT = 60; // ticks from the room's word to the go (COUNTDOWN in worker/room.js)
const FADE = 3.5; // blocks: runners this near are see-through, so that nobody looks into the back of a head at the start
const BOARD = 15000; // ms the results stay
const ROWS = 8; // places on the board; one's own is there in any case
const TITLE = 3200; // ms the big letters of the game's own end stay (src/games.js); the board comes after them
const STEPS = 3; // ticks: the blocks stepped on in TNT Run go to the room together

export function rounds(game) {
  const { multi, gui, player } = game;
  if (!multi || !game.games) return;
  const lobbies = new Map(); // game -> { phase, host, until (performance.now), ids }
  const calm = new Map(); // game -> until when no lobby opens by itself
  let asked = null; // { id, at }: an "open" sent, the answer not here yet
  // The shared round this visitor runs: { game, ids, seed, alive, run, from, count (the countdown is ours to show), ticks (made
  // here), clock() -> ticks since the go by the clock on the wall, left() -> until it }.
  let mine = null;
  const setMine = (round) => { mine = round; multi.fade = round && round.game !== "range" ? FADE : 0; };
  const name = (id) => game.games.def(id)?.name ?? { en: id, ru: id };
  const fill = (text, values) => Object.entries(values).reduce((line, [key, value]) => line.replace(key, value), pick(text));
  const nameIn = (id, nick, mask) => (id === multi.me ? `${multi.called} (${pick(TEXT.you)})` : multi.name({ id, nick, mask })); // whoever has left has a place too

  // ---- Opening, joining ----
  function open(id) {
    if (asked?.id === id && performance.now() - asked.at < 2000) return;
    asked = { id, at: performance.now() };
    multi.send(["open", id]);
  }
  function join(id) {
    const lobby = lobbies.get(id);
    if (!lobby || lobby.phase !== "lobby" || lobby.ids.includes(multi.me)) return;
    multi.send(["join", id]);
    const warp = game.travel?.warps.find((w) => w.id === id);
    if (warp && game.games.running?.def.id !== id && Math.hypot(player.pos.x - warp.feet[0], player.pos.y - warp.feet[1], player.pos.z - warp.feet[2]) > HERE) game.travel.to(id); // to the start, where the others wait
  }
  // Whoever has given a race up has no place; in TNT Run everybody falls, one after another.
  const placed = (id, how) => how === "won" || how === "done" || (id === "tntrun" && how !== "left");
  const call = (id) => { if (lobbies.get(id)?.phase === "lobby") join(id); else open(id); };
  // Places for the runners of a race around its start, each their own: the same list on every page. yaw: where they look
  // (degrees as in the game): side by side first, then behind each other. fits(x, z): what the game allows as a start.
  function lineUp(ids, [x, y, z], yaw, fits = () => true) {
    const { world } = game, floor = Math.round(y - 0.5), spots = [];
    for (let dx = -2; dx <= 2; dx += 1) for (let dz = -2; dz <= 2; dz += 1) {
      const bx = Math.round(x) + dx, bz = Math.round(z) + dz;
      if (fits(bx, bz) && world.solidAt(bx, floor, bz) && !world.solidAt(bx, floor + 1, bz) && !world.solidAt(bx, floor + 2, bz) && !world.boxesAt(bx, floor, bz)) spots.push([bx, y, bz]);
    }
    const turn = (yaw * Math.PI) / 180, far = ([a, , b]) => Math.hypot(a - x, b - z) + Math.abs((a - x) * -Math.sin(turn) + (b - z) * Math.cos(turn)) * 1.2;
    spots.sort((a, b) => far(a) - far(b) || a[0] - b[0] || a[2] - b[2]);
    return spots.length ? spots[Math.max(0, ids.indexOf(multi.me)) % spots.length] : [x, y, z];
  }
  // games.js asks before a game starts: true holds the start back, a lobby is open or opening.
  game.games.gate = (def) => {
    if (!multi.on || !GAMES.includes(def.id) || mine) return false;
    const lobby = lobbies.get(def.id);
    if (lobby?.phase === "run") { // a round of others is on: one plays alone meanwhile, but not on the floors of TNT Run
      if (def.id !== "tntrun") return false;
      gui.actionBar(pick(TEXT.running));
      return true;
    }
    if (lobby) { join(def.id); return true; }
    if (multi.near(NEARBY) === 0 || performance.now() < (calm.get(def.id) ?? 0)) return false;
    open(def.id);
    return true;
  };
  // In the hotbar of a game played alone while others are on the island: call them.
  game.games.extras = (def) => (GAMES.includes(def.id) && multi.on && multi.count ? [{
    icon: "bell", instant: true, label: () => pick(TEXT.call),
    use() { if (!lobbies.has(def.id)) gui.actionBar(pick(TEXT.called)); call(def.id); }
  }] : []);

  multi.listen("hi", (rounds) => {
    for (const [id, phase, host, left, ids, fallen] of rounds ?? []) {
      lobbies.set(id, { phase, host, until: performance.now() + left, ids });
      if (id === "tntrun" && phase === "run") game.tntrun?.watch(true, fallen);
    }
    draw();
  });
  // Without the room there are no rounds: a game that is on goes on alone.
  multi.listen("off", () => { lobbies.clear(); results = asked = null; setMine(null); game.tntrun?.watch(false); draw(); });
  multi.listen("L", ([, id, host, left, ids]) => {
    const was = lobbies.get(id);
    lobbies.set(id, { phase: "lobby", host, until: performance.now() + left, ids });
    if (asked?.id === id) asked = null;
    if (!was) results = null; // a new lobby is more use than the last board
    if (!was && host !== multi.me && !mine) game.audio?.note("pling", 18, undefined, 0.6);
    draw();
  });
  multi.listen("X", ([, id, why]) => {
    const lobby = lobbies.get(id);
    lobbies.delete(id);
    if (lobby?.ids.includes(multi.me)) {
      calm.set(id, performance.now() + CALM);
      if (why === "alone" && lobby.host === multi.me) {
        gui.actionBar(pick(TEXT.alone));
        // Still at the start: the game goes on alone, as if nobody had been there.
        const warp = game.travel?.warps.find((w) => w.id === id);
        if (warp && Math.hypot(player.pos.x - warp.feet[0], player.pos.z - warp.feet[2]) < 14 && !game.games.running) game.games.start(id, { solo: true });
      } else gui.actionBar(pick(TEXT.gone));
    }
    draw();
  });
  multi.listen("!", ([, what, id, ticks]) => {
    if (what === "running") gui.actionBar(pick(TEXT.running));
    if (what === "last" && mine?.game === id && game.games.running === mine.run) mine.run.win(ticks); // TNT Run: the others are in the water
  });

  // ---- The round ----
  multi.listen("R", ([, id, ids, seed]) => {
    const lobby = lobbies.get(id);
    lobbies.set(id, { phase: "run", host: lobby?.host, until: 0, ids, alive: ids.length });
    if (id === "tntrun") game.tntrun?.watch(true);
    draw();
    if (!ids.includes(multi.me)) return;
    const go = performance.now() + COUNT * 50;
    setMine({
      game: id, ids, seed, ticks: 0, count: id !== "tntrun" && id !== "range", alive: ids.length, run: null, from: null, steps: [], place: (feet, yaw, fits) => lineUp(ids, feet, yaw, fits),
      clock: () => Math.max(0, Math.floor((performance.now() - go) / 50)), left: () => Math.max(0, Math.ceil((go - performance.now()) / 50))
    });
    game.close?.(); // a panel that is being read
    mine.run = game.games.start(id, { shared: mine });
    if (!mine.run) { setMine(null); return; }
    mine.from = player.pos.clone();
    if (mine.count) mine.run.hold = true;
  });
  game.onTick(() => {
    if (!mine) return;
    const run = game.games.running;
    if (run !== mine.run) return;
    if (mine.count) { // TNT Run and the range show their own
      const left = Math.ceil(mine.left() / 20);
      if (left) {
        if (left !== mine.told) {
          mine.told = left;
          game.audio?.note?.("pling", 12, undefined, 0.7);
          gui.title(String(left), pick(TEXT.ready), { in: 0, stay: 18, out: 4, color: ["#ff5555", "#ffaa00", "#ffff55"][left - 1] });
        }
        // Nobody runs ahead during the countdown.
        if (mine.from && player.pos.distanceTo(mine.from) > 1.5) run.warp(mine.from.toArray());
        return;
      }
      mine.count = run.hold = false;
      game.audio?.note?.("pling", 24, undefined, 0.8);
      gui.title(pick(TEXT.go), "", { in: 0, stay: 14, out: 8, color: "#55ff55" });
      return;
    }
    mine.ticks += 1;
    if (mine.steps.length && mine.ticks % STEPS === 0) multi.send(["T", ...mine.steps.splice(0, 24)]);
  });
  // The end of one's own run: how it went, to the room.
  game.on("game", (id, state) => {
    if (!mine?.run || id !== mine.game || state === "start") return; // no run yet: a game played alone is ending under the round
    const { run, steps } = mine, { ticks } = run;
    ended = performance.now();
    if (steps.length) multi.send(["T", ...steps.slice(0, 24)]);
    setMine(null);
    if (id === "tntrun" && state === "win") return; // the room has said so itself
    if (id === "range") multi.send(run.over ? ["done", id, ticks, Number.isInteger(run.score) ? run.score : 0] : ["out", id, ticks]); // over: the time is up, not given up
    else multi.send([state === "win" && id !== "tntrun" ? "done" : "out", id, ticks, ticks]);
  });
  // The room has put this visitor out of TNT Run (the page stood still in a menu): the run is over here too, with the time of
  // the room.
  function over(id, ticks) {
    const run = mine?.game === id ? mine.run : null;
    if (id !== "tntrun" || !run || game.games.running !== run) return;
    setMine(null); ended = performance.now();
    run.lose(clock(ticks), ticks);
  }
  multi.listen("o", ([, id, them, how, ticks, result]) => {
    const lobby = lobbies.get(id);
    if (!lobby?.ids.includes(multi.me)) return;
    if (how !== "done") lobby.alive = Math.max(0, (lobby.alive ?? lobby.ids.length) - 1);
    if (mine?.game === id) mine.alive = lobby.alive;
    if (them === multi.me) { over(id, ticks); return; }
    if (how === "done" && id === "range") { // as the game says it of oneself: a name and points
      const { won, show } = game.games.def(id);
      gui.chat(span([multi.nameOf(them), show(result ?? 0)].reduce((line, value) => line.replace("%s", value), pick(won)), "yellow"));
    }
    else if (how === "done") gui.chat(span(fill(TEXT.finished, { "%s": multi.nameOf(them), "%t": clock(ticks) }), "yellow"));
    else if (id === "tntrun") gui.chat(span(fill(TEXT.fell, { "%s": multi.nameOf(them), "%n": lobby.alive }), "yellow"));
  });
  // TNT Run: the blocks stepped on, both ways.
  game.on("tntstep", (cell) => { if (mine?.game === "tntrun") mine.steps.push(...cell); });
  multi.listen("T", (event) => { for (let i = 2; i + 2 < event.length; i += 3) game.tntrun?.doom([event[i], event[i + 1], event[i + 2]]); });
  multi.listen("W", ([, id, rows]) => {
    const lobby = lobbies.get(id);
    over(id, rows.find((row) => row[1] === multi.me)?.[5] ?? 0);
    lobbies.delete(id);
    if (mine?.game === id) setMine(null);
    if (id === "tntrun") game.tntrun?.watch(false);
    if (lobby?.ids.includes(multi.me) || rows.some((row) => row[1] === multi.me)) { const from = Math.max(performance.now(), ended + TITLE); results = { id, rows, from, until: from + BOARD }; }
    const line = rows.filter((row) => placed(id, row[4])).slice(0, 3).map(([place, them, nick, mask]) => `${place}. ${nameIn(them, nick, mask)}`).join(", ") || pick(TEXT.nobody);
    gui.chat(span(`${fill(TEXT.results, { "%g": pick(name(id)) })}: ${line}`, "gold"));
    draw();
  });
  game.on("key", (code) => {
    if (code !== "KeyJ") return;
    if (results && performance.now() >= results.from) { call(results.id); return; }
    const shown = offer();
    if (!shown) return;
    if (shown.mine && shown.lobby.host === multi.me) multi.send(["go", shown.id]); else if (!shown.mine) join(shown.id);
  });

  // ---- The box at the top: the invitation, the lobby, the board ----
  let results = null, ended = -Infinity; // the last round's places; when one's own part in it was over
  const box = document.createElement("div");
  box.className = "round-box";
  box.hidden = true;
  document.querySelector("#hud").append(box);
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  // The lobby to show: one's own first, then the newest invitation.
  function offer() {
    for (const [id, lobby] of lobbies) if (lobby.phase === "lobby" && lobby.ids.includes(multi.me)) return { id, lobby, mine: true };
    let best = null;
    for (const [id, lobby] of lobbies) if (lobby.phase === "lobby" && (!best || lobby.until > best.lobby.until)) best = { id, lobby, mine: false };
    return mine ? null : best;
  }
  const button = (text, run, key) => {
    const node = el("button", "button", text);
    node.type = "button";
    node.onclick = run;
    if (key && !game.isTouch) node.append(el("kbd", "", key));
    return node;
  };
  // Built again only when what it says changes; the seconds tick in place, so that a button is still there for the finger.
  let drawn = "", seconds = null;
  function draw() {
    const now = performance.now();
    if (results && now > results.until) results = null;
    const shown = offer(), board = results && now >= results.from;
    let key = "";
    if (board) key = `w${results.id}${results.until}`;
    else if (shown) key = `${shown.id}${shown.mine}${shown.lobby.ids.length}${shown.lobby.host}${multi.nameOf(shown.lobby.host)}`;
    const left = shown && !board ? `${fill(TEXT.players, { "%n": shown.lobby.ids.length })} · ${Math.max(0, Math.ceil((shown.lobby.until - now) / 1000))}${pick(TEXT.s)}` : "";
    if (key === drawn) { if (seconds && seconds.textContent !== left) seconds.textContent = left; return; }
    drawn = key;
    seconds = null;
    box.hidden = !key;
    box.classList.toggle("board", Boolean(board));
    if (board) {
      const { id, rows } = results;
      const table = el("div", "rows");
      for (const [place, them, nick, mask, how, ticks, result] of rows.filter((row, i) => i < ROWS || row[1] === multi.me)) {
        const value = id === "range" ? (result === null ? "—" : fill(TEXT.points, { "%n": result })) : how === "done" || how === "won" || (id === "tntrun" && ticks) ? clock(ticks) : "—";
        const row = el("p", them === multi.me ? "me" : "");
        row.append(el("span", "place", placed(id, how) ? `${place}.` : ""), el("span", "who", nameIn(them, nick, mask)), el("span", "how", pick(TEXT.how[how] ?? TEXT.how.out)), el("span", "value", value));
        table.append(row);
      }
      const foot = el("div", "buttons");
      foot.append(button(pick(TEXT.again), () => call(id), "J"));
      box.replaceChildren(el("h2", "", fill(TEXT.results, { "%g": pick(name(id)) })), table, foot);
      return;
    }
    if (!shown) return;
    const { id, lobby } = shown, row = el("div", "buttons");
    seconds = el("p", "", left);
    if (shown.mine) {
      if (lobby.host === multi.me) row.append(button(pick(TEXT.now), () => multi.send(["go", id]), "J"));
      row.append(button(pick(TEXT.out), () => multi.send(["leave", id])));
      box.replaceChildren(el("h2", "", fill(TEXT.waiting, { "%g": pick(name(id)) })), seconds, row);
    } else {
      row.append(button(pick(TEXT.join), () => join(id), "J"));
      box.replaceChildren(el("h2", "", fill(TEXT.invite, { "%s": multi.nameOf(lobby.host) || "?", "%g": pick(name(id)) })), seconds, row);
    }
  }
  setInterval(draw, 250);
}
