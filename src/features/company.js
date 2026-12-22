// Who is on the island and what one can do with them (the line to the room is src/features/multi.js): "На острове: N" at the
// top, Tab or that number for the list of who is where, a wave (G), /tp to somebody. On a phone the number is a button beside
// the map; a tap on somebody in the list goes to them. The map (M, src/features/overview.js) shows them too.
import { span } from "../chat.js";
import { arg } from "../command-parser.js";
import { pick } from "../lang.js";
import { WARPS } from "../places.js";
import { drawButton, onTap } from "../touch.js";

const TEXT = {
  here: { en: "On the island: %n", ru: "На острове: %n" },
  you: { en: "you", ru: "вы" },
  guestWord: { en: "Guest_%n", ru: "Гость_%n" }, // for /tp, one word
  playerWord: { en: "Player_%n", ru: "Игрок_%n" },
  far: { en: "%n m", ru: "%n м" },
  island: { en: "on the island", ru: "на острове" },
  wave: { en: "Wave", ru: "Помахать" },
  waved: { en: "* You wave", ru: "* Вы машете рукой" },
  close: { en: "Close", ru: "Закрыть" },
  tap: { en: "Tap a name to teleport to them", ru: "Нажмите на имя, чтобы телепортироваться к игроку" },
  keys: { en: "/tp name: go to them", ru: "/tp имя — перейти к игроку" },
  waveKey: { en: "G: wave", ru: "G — помахать" },
  first: {
    en: "Other visitors are on the island now. You see each other, and everybody here reads what you write in the chat.",
    ru: "Сейчас на острове есть другие посетители. Вы видите друг друга, а всё, что вы пишете в чат, читают все, кто здесь."
  },
  tp: { en: "Teleported to %s", ru: "Телепорт к игроку %s" },
  nowhere: { en: "%s can't be reached right now", ru: "К игроку %s сейчас не попасть" },
  tpHelp: { en: "teleport to a place, coordinates or another visitor", ru: "телепорт к месту, по координатам или к другому посетителю" }
};
const HIDDEN = 32; // the flag of src/features/multi.js
const AGAIN = 2500; // ms between two waves
const PLACE = 14; // blocks: this near a place of /tp somebody is "there"

export function company(game) {
  const { multi, player, gui } = game;
  if (!multi) return;
  const { others, nameOf } = multi;
  const fill = (text, values) => Object.entries(values).reduce((line, [key, value]) => line.replace(key, value), pick(text));
  // The word that /tp takes for somebody.
  const wordOf = ({ id, nick, mask }) => (mask ? pick(TEXT.playerWord).replace("%n", mask.tag) : nick ?? pick(TEXT.guestWord).replace("%n", id));

  // ---------- Where somebody is, in words ----------
  const places = WARPS.filter(({ secret }) => !secret);
  function placeOf({ x, y, z }) {
    let best = null, far = PLACE;
    for (const warp of places) { const d = Math.hypot(warp.feet[0] - x, (warp.feet[1] - y) * 1.5, warp.feet[2] - z); if (d < far) { far = d; best = warp; } }
    const part = best ?? game.districts?.at(x, y + 0.1, z);
    return pick(part?.name ?? TEXT.island);
  }

  // ---------- /tp to somebody ----------
  function visit(one) {
    const { last } = one.track;
    if (!last || last.flags & HIDDEN || !game.travel) { gui.chat(span(fill(TEXT.nowhere, { "%s": nameOf(one.id) }), "red")); return; }
    // Beside them where there is room, looking at them.
    const { world } = game, floor = Math.round(last.y - 0.5);
    const free = (x, z) => world.solidAt(Math.round(x), floor, Math.round(z)) && !world.solidAt(Math.round(x), floor + 1, Math.round(z)) && !world.solidAt(Math.round(x), floor + 2, Math.round(z));
    let [x, z] = [last.x, last.z];
    for (let i = 0; i < 8; i += 1) { const a = last.yaw + Math.PI + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 4), ax = last.x + Math.sin(a) * 1.6, az = last.z + Math.cos(a) * 1.6; if (free(ax, az)) { [x, z] = [ax, az]; break; } }
    const yaw = x === last.x && z === last.z ? undefined : (Math.atan2(-(last.x - x), last.z - z) * 180) / Math.PI;
    game.travel.to({ feet: [x, last.y, z], yaw }, () => gui.chat(fill(TEXT.tp, { "%s": nameOf(one.id) })));
  }
  const tp = game.commands?.find("tp");
  if (tp) {
    tp.help = TEXT.tpHelp;
    tp.forms.push({ args: [arg.choice("player", () => [...others.values()].map(wordOf))], run: ({ player: word }) => { const one = [...others.values()].find((other) => wordOf(other) === word); if (one) visit(one); } });
  }

  // ---------- The number and the list ----------
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const press = (className, text, run) => { const node = el("button", className, text); node.type = "button"; node.onclick = run; return node; };
  const show = () => showList(list.hidden && others.size > 0);
  const counter = press("others-count", undefined, show), count = el("span"), opener = el("button", "touch-button small touch-who"), face = el("span"), number = el("b");
  counter.hidden = opener.hidden = true;
  counter.append(count, el("kbd", "", "Tab"));
  // On a phone a button like the others of the top row, with the number in its corner.
  opener.type = "button";
  face.style.setProperty("--normal", drawButton("who", "up"));
  opener.append(face, number);
  onTap(opener, show);
  document.querySelector("#hud").append(counter);
  document.querySelector(".touch-top")?.append(opener);
  const list = el("div", "others-list");
  list.hidden = true;
  document.body.append(list);
  let told = false, timer = 0;

  multi.listen("change", () => {
    const n = others.size;
    counter.hidden = opener.hidden = !n;
    document.body.classList.toggle("others-here", n > 0);
    count.textContent = opener.ariaLabel = fill(TEXT.here, { "%n": n + 1 });
    number.textContent = String(n + 1);
    if (!n) showList(false); else if (!list.hidden) drawList();
    if (n && !told) { told = true; gui.chat(span(pick(TEXT.first), "gray")); }
  });

  function drawList() {
    const far = (one) => one.body.pos.distanceTo(player.pos);
    const rows = el("div", "others-rows"), cells = (who, where, away) => [el("span", "who", who), el("span", "where", where), el("span", "far", away)];
    const mine = el("p", "me");
    mine.append(...cells(`${multi.called} (${pick(TEXT.you)})`, placeOf(player.pos), ""));
    rows.append(mine);
    for (const one of [...others.values()].sort((a, b) => far(a) - far(b))) {
      const line = game.isTouch ? press("", undefined, () => { showList(false); visit(one); }) : el("p");
      line.append(...(one.seen ? cells(nameOf(one.id), placeOf(one.body.pos), fill(TEXT.far, { "%n": Math.round(far(one)) })) : cells(nameOf(one.id), "…", "")));
      rows.append(line);
    }
    const foot = el("div", "others-buttons");
    if (game.isTouch) foot.append(press("button", pick(TEXT.wave), () => { wave(); showList(false); }), press("button", pick(TEXT.close), () => showList(false)));
    list.replaceChildren(el("h2", "", fill(TEXT.here, { "%n": others.size + 1 })), rows, ...(game.isTouch ? [TEXT.tap] : [TEXT.keys, TEXT.waveKey]).map((text) => el("p", "tip", pick(text))), ...(game.isTouch ? [foot] : []));
  }
  function showList(on) {
    list.hidden = !on;
    clearInterval(timer);
    if (on) { drawList(); timer = setInterval(drawList, 1000); }
  }
  game.on("key", (code) => { if (!others.size) return; if (code === "Tab") showList(true); else if (code === "KeyG") wave(); });
  window.addEventListener("keyup", ({ code }) => { if (code === "Tab" && !game.isTouch) showList(false); });
  window.addEventListener("blur", () => showList(false));
  game.on("left", () => showList(false));

  // ---------- A wave ----------
  let waved = -Infinity, down = 0;
  function wave() {
    const now = performance.now();
    if (!others.size || now - waved < AGAIN) return;
    waved = now;
    multi.send(["e", "wave"]);
    gui.chat(span(pick(TEXT.waved), "gray italic"));
    const body = game.view?.body;
    if (!body) return;
    clearTimeout(down);
    body.is.wave = 1;
    down = setTimeout(() => { body.is.wave = 0; }, AGAIN);
  }

  game.company = {
    wave, visit,
    /** The others for the map: [{ name, at: [x, y, z], go() }, ...]. */
    where: () => [...others.values()].filter(({ seen, track }) => seen && !(track.last?.flags & HIDDEN)).map((one) => ({ name: nameOf(one.id), at: one.body.pos.toArray(), go: () => visit(one) }))
  };
}
