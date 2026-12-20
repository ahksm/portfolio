// The compass in the last slot, as on every server of one's childhood: it opens a chest with all
// the places of the island, a click on one goes there. On phones the "..." cell of the hotbar
// opens the same chest.
import * as THREE from "three";
import { pick, t } from "../lang.js";
import { SPAWN, WARPS } from "../places.js";
import { tooltip } from "../tooltip.js";
import { ITEMS } from "./things.js";

const TEXT = {
  name: { en: "Compass", ru: "Компас" },
  more: { en: "Inventory", ru: "Инвентарь" },
  card: { en: "Teleports you anywhere on the island: projects, the mine, the cats, mini-games.", ru: "Телепортирует куда угодно на острове: к проектам, в шахту, к кошкам, на мини-игры." },
  hint: { en: "Right-click to open, or press E", ru: "ПКМ или E — открыть" },
  title: { en: "Where to?", ru: "Куда идём?" },
  inventory: { en: "Inventory", ru: "Инвентарь" },
  go: { en: "Click to teleport", ru: "Нажмите, чтобы телепортироваться" },
  goTouch: { en: "Tap again to teleport", ru: "Коснитесь ещё раз, чтобы телепортироваться" },
  random: { en: "Random place", ru: "Случайное место" },
  randomText: { en: "Like /rtp on the old servers.", ru: "Как /rtp на старых серверах." },
  section: { en: "Portfolio", ru: "Портфолио" }, game: { en: "Mini-game", ru: "Мини-игра" }, start: { en: "Start", ru: "Начало" },
  carry: { en: "You got it with /give", ru: "Получено командой /give" }
};
// The chest: 9 x 3 cells. Portfolio in the first row with the spawn in the middle, games in the last one.
const PORTFOLIO = ["owner", "projects", "mine", "spawn", "forge", "tower", "commits"];

export function compass(game) {
  const { gui, player, audio, isTouch } = game;

  // ---------- The needle ----------

  // Points to the spawn. Drawn 32 times by the game, once for every direction. All of them go
  // into one picture: a new file for every turn of the head would flicker.
  let needle = 0, strip = "";
  function paint(node) {
    if (!strip) return;
    node.style.backgroundImage = strip;
    node.style.backgroundSize = "100% 3200%";
    node.style.backgroundPosition = `0 ${(needle / 31) * 100}%`;
  }
  async function drawStrip() {
    const canvas = Object.assign(document.createElement("canvas"), { width: 16, height: 512 }), context = canvas.getContext("2d");
    await Promise.all(Array.from({ length: 32 }, async (_, i) => {
      const name = `item/compass_${String(i).padStart(2, "0")}`, picture = Object.assign(new Image(), { src: `${game.textures}/${name}.png` });
      await picture.decode();
      context.drawImage(picture, 0, i * 16);
    }));
    strip = `url(${canvas.toDataURL()})`;
    gui.refreshHotbar(8);
  }
  const item = isTouch
    ? { className: "more", icon: null, instant: true, label: () => pick(TEXT.more), use: () => gui.open("compass") }
    : { icon: "compass_00", paint, label: () => pick(TEXT.name), card: () => ({ text: pick(TEXT.card), hint: pick(TEXT.hint) }), use: () => gui.open("compass") };
  game.compass = item;
  if (!isTouch) {
    drawStrip().catch(() => {}); // then it stands still
    const ahead = new THREE.Vector3();
    let wobble = 0, speed = 0;
    game.onTick(() => {
      game.camera.getWorldDirection(ahead);
      const dx = SPAWN.feet[0] - player.pos.x, dz = SPAWN.feet[2] - player.pos.z;
      // The needle of the game swings a little before it comes to rest.
      const want = Math.hypot(dx, dz) < 0.6 ? wobble + 0.4 : Math.atan2(dz, dx) - Math.atan2(ahead.z, ahead.x);
      speed = (speed + Math.atan2(Math.sin(want - wobble), Math.cos(want - wobble)) * 0.1) * 0.8;
      wobble += speed;
      const next = ((Math.round((wobble / (Math.PI * 2)) * 32) % 32) + 32) % 32;
      if (next !== needle) { needle = next; gui.refreshHotbar(8); }
    });
  }

  // ---------- The chest ----------

  let armed = null; // the cell a finger has touched once
  function go(id) {
    const places = WARPS.filter((w) => !w.secret);
    gui.close();
    if (!isTouch) game.capturePointer();
    game.travel.to(id === "random" ? places[Math.floor(Math.random() * places.length)].id : id);
  }
  const about = (warp) => [
    { text: pick(warp.name), colour: warp.section ? "aqua" : warp.game ? "yellow" : "green" }, { text: pick(warp.text) },
    { text: pick(isTouch ? TEXT.goTouch : TEXT.go), colour: "yellow" }, ...(warp.section || warp.game || warp.id === "spawn" ? [{ text: pick(warp.section ? TEXT.section : warp.game ? TEXT.game : TEXT.start), colour: "blue" }] : [])
  ];

  gui.addScreen("compass", ({ el, texture }) => {
    const cells = new Map(); // 0..26 the chest, 27..53 the inventory, 54..62 the hotbar
    // A finger needs large cells: without the bag, which is empty for most, and the hotbar, which is on the screen
    // already. A phone held upright has room for six of them in a row.
    const small = isTouch && !game.things?.pocket.length, upright = small && window.innerHeight > window.innerWidth, wide = upright ? 6 : 9;
    const place = (warp) => ({ icon: warp.icon, lines: () => about(warp), run: () => go(warp.id) });
    const random = { icon: "ender_pearl", lines: () => [{ text: pick(TEXT.random), colour: "pink" }, { text: pick(TEXT.randomText) }, { text: pick(isTouch ? TEXT.goTouch : TEXT.go), colour: "yellow" }], run: () => go("random") };
    const games = WARPS.filter((w) => w.game).map(place), quiet = WARPS.filter((w) => !w.section && !w.game && !w.secret && w.id !== "spawn").map(place); // places that are just nice
    const column = upright ? [...WARPS.filter((w) => w.section).map(place), place(WARPS.find((w) => w.id === "spawn")), ...quiet, random, ...games] : [];
    // Six in a row leave too few cells in three rows for every place: upright, the chest grows a row (the game's picture has six).
    const rows = upright ? Math.min(6, Math.max(3, Math.ceil(column.length / wide))) : 3;
    if (upright) column.forEach((cell, i) => cells.set(i, cell));
    else {
      PORTFOLIO.forEach((id, i) => cells.set(1 + i, place(WARPS.find((w) => w.id === id))));
      games.slice(0, 8).forEach((cell, i) => cells.set(18 + [0, 1, 2, 3, 5, 6, 7, 8][i], cell));
      quiet.forEach((cell, i) => cells.set(13 + i, cell));
      cells.set(22, random);
    }
    const size = rows * wide; // of the chest
    for (let i = 0; i < size; i += 1) if (!cells.has(i)) cells.set(i, { icon: "block/gray_stained_glass", pane: true });
    game.things?.pocket.forEach(({ id, count }, i) => cells.set(27 + i, { icon: ITEMS[id].icon, count, lines: () => [{ text: pick(ITEMS[id]), colour: "white" }, { text: pick(TEXT.carry) }] }));
    game.hotbar.forEach((thing, i) => {
      if (!thing || thing.instant || isTouch) return;
      const icon = typeof thing.icon === "function" ? thing.icon() : thing.icon;
      cells.set(54 + i, { icon, paint: thing.paint, lines: () => [{ text: thing.label(), colour: "white" }, ...(thing.card ? [{ text: thing.card().text }] : [])], run: () => { gui.close(); if (!isTouch) game.capturePointer(); game.selectSlot(i); } });
    });

    const grid = el("div", { className: `chest ${small ? "small" : ""} ${upright ? "upright" : ""}` }, el("h2", { textContent: pick(TEXT.title) }), small ? "" : el("p", { textContent: pick(TEXT.inventory) }));
    grid.style.setProperty("--rows", rows);
    const show = (cell, node, event) => { if (cell.lines) tooltip.show(cell.lines(), event ? { x: event.clientX, y: event.clientY } : node, small && grid); };
    for (let i = 0; i < (small ? size : isTouch ? 54 : 63); i += 1) {
      const cell = cells.get(i), name = cell?.lines?.().slice(0, 2).map(({ text }) => text).join(". ") ?? "";
      const row = Math.floor(i / wide), top = upright || row < 3 ? 18 + row * 18 : row < 6 ? 86 + (row - 3) * 18 - 1 : 143; // as in the picture: 3 rows, the bag, the hotbar
      // Cells without a use are there for the eye only.
      const node = el(cell?.run ? "button" : "span", { className: `cell ${cell?.pane ? "pane" : row === 2 ? "low" : ""}`, ...(cell?.run ? { type: "button", ariaLabel: name } : {}) });
      node.style.setProperty("--x", 8 + (i % wide) * 18); node.style.setProperty("--y", top);
      if (cell) { const picture = el("i"); picture.style.backgroundImage = texture(cell.icon); cell.paint?.(picture); node.append(picture); if (cell.count > 1) node.append(el("b", { textContent: cell.count })); }
      node.onpointermove = (event) => { if (event.pointerType === "mouse" && cell) show(cell, node, event); };
      node.onpointerleave = (event) => { if (event.pointerType === "mouse") tooltip.hide(); };
      node.onfocus = () => { if (cell?.run && node.matches(":focus-visible")) show(cell, node); };
      node.onblur = () => { if (!isTouch) tooltip.hide(); };
      node.onclick = (event) => {
        if (!cell || cell.pane) { tooltip.hide(); armed = null; return; }
        // A finger has no way to point without pressing: the first touch says what is there.
        if (isTouch && event.detail !== 0 && armed !== node) { armed?.classList.remove("armed"); armed = node; node.classList.add("armed"); show(cell, node); audio.ui("click"); return; }
        if (!cell.run) return;
        audio.ui("click");
        cell.run();
      };
      grid.append(node);
    }
    // The arrow keys go from cell to cell.
    grid.onkeydown = (event) => {
      const step = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[event.key], buttons = [...grid.querySelectorAll("button")];
      if (!step) return;
      event.preventDefault();
      const place = (node) => [Number(node.style.getPropertyValue("--x")), Number(node.style.getPropertyValue("--y"))], from = document.activeElement;
      if (!buttons.includes(from)) { buttons[0].focus(); return; }
      const [x, y] = place(from), cost = (node) => { const [a, b] = place(node), along = (a - x) * step[0] + (b - y) * step[1], aside = Math.abs((a - x) * step[1]) + Math.abs((b - y) * step[0]); return along > 0 ? along + aside * 3 : Infinity; };
      const next = buttons.reduce((best, node) => (cost(node) < cost(best) ? node : best), from);
      if (cost(next) < Infinity) next.focus();
    };
    armed = null;
    grid.tabIndex = -1;
    if (isTouch) {
      // As large as the screen allows, with whole pixels.
      const dots = window.devicePixelRatio || 1, scale = Math.min(3, (window.innerWidth - 8) / (upright ? 123 : 177), (window.innerHeight - 24) / (upright ? 24 + rows * 18 : small ? 78 : 168));
      grid.style.setProperty("--px", `${Math.floor(scale * dots) / dots}px`);
      // The picture of the game has nine cells in a row; its two ends make a chest of six.
      const deep = 17 + rows * 18; // the title and the rows, then the lower edge of the picture
      if (upright) for (const [left, top, height, x, y] of [[0, 0, deep, 0, 0], [61, 0, deep, 115, 0], [0, deep, 7, 0, 215], [61, deep, 7, 115, 215]]) {
        const part = el("i", { className: "part" });
        for (const [name, value] of Object.entries({ left, top, height, x, y })) part.style.setProperty(`--${name}`, value);
        grid.prepend(part);
      }
      grid.append(el("button", { type: "button", className: "chest-cross", ariaLabel: t("gui.back"), onclick: () => { audio.ui("click"); gui.back(); } }));
      grid.onclick = (event) => { if (!event.target.closest("button")) { tooltip.hide(); armed?.classList.remove("armed"); armed = null; } };
    }
    // Beside the chest: back to the game, as with a thrown away thing.
    const back = el("button", { type: "button", className: "chest-back", ariaLabel: pick(TEXT.name), tabIndex: -1, onclick: () => gui.back() });
    return [back, grid];
  }, () => tooltip.hide());
}
