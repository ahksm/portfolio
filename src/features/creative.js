// Building by hand on the AI builder's plot (BUILDS in src/places.js), as in the game's creative mode, for every visitor.
// Whoever stands on the plot gets a hotbar of blocks: the left button breaks, the right one places, the middle one takes
// the block it points at; on a phone a tap places and a held finger breaks. E (or the button at the top) opens every block
// of src/creative.js in tabs, with a search in Russian and English. Nothing outside the plot can be touched.
// Changes can be undone (Ctrl+Z, Ctrl+Y, or the buttons), the plot cleared, an AI build started from or asked to change:
// what was done by hand stays on top of the AI's new answer. The plot outlives a reload, and can be saved to the gallery
// (worker/builds.js, POST /api/builds/hand) under a title; the owner watches those as he watches AI builds.
// Blocks go through game.builder.put(), so the world draws again only the parts it touches (world.change()).
// The thousands of kinds of blocks for this come only when somebody is near the plot (assets/imported/hand.json, world.extend()):
// made ready at the start, they cost every page 68 MB and a second on a phone.
//   game.creative: { active, ready, blocksReady(), press(button), inventory(), load(build), restore(), undo(), redo(), clear(), saveAs(title) }
import { span } from "../chat.js";
import { pick } from "../lang.js";
import { BUILDS } from "../places.js";
import { BLOCKS, FIRST, NAMES, TABS, TAB_ICONS, WALLED, search } from "../creative.js";
import { CELLS, cellOf, filled, pack, placeOf, unpack } from "../handmade.js";
import { call, who } from "../who.js";

const TEXT = {
  hello: { en: "You are on the plot. Left button breaks, right button places, middle button takes a block. E opens all blocks, Ctrl+Z undoes.", ru: "Вы на площадке. Левая кнопка ломает, правая ставит, средняя берёт блок. E — все блоки, Ctrl+Z — отменить." },
  helloTouch: { en: "You are on the plot. Tap to place a block, hold to break it. All blocks are behind the button at the top.", ru: "Вы на площадке. Нажмите, чтобы поставить блок, удерживайте, чтобы сломать. Все блоки — под кнопкой сверху." },
  outside: { en: "Only on the plot", ru: "Только на площадке" },
  body: { en: "You are standing there", ru: "Здесь стоите вы" },
  blocks: { en: "Blocks", ru: "Блоки" }, find: { en: "Search: oak, стекло…", ru: "Поиск: дуб, glass…" },
  tabs: {
    stone: { en: "Stone and bricks", ru: "Камень и кирпич" }, wood: { en: "Wood", ru: "Дерево" }, glass: { en: "Glass", ru: "Стекло" },
    colors: { en: "Colours", ru: "Цветные" }, metal: { en: "Metal and copper", ru: "Металл и медь" }, nature: { en: "Nature", ru: "Природа" },
    lights: { en: "Light", ru: "Свет" }, useful: { en: "Useful", ru: "Полезное" }, redstone: { en: "Redstone", ru: "Редстоун" }, furniture: { en: "Furniture", ru: "Мебель" }
  },
  found: { en: "Search", ru: "Поиск" }, wait: { en: "The blocks are loading…", ru: "Блоки загружаются…" },
  none: { en: "Nothing found", ru: "Ничего не нашлось" },
  howto: { en: "Click a block to put it in the selected slot, or drag it to a slot.", ru: "Нажмите на блок, чтобы положить его в выбранную ячейку, или перетащите его в ячейку." },
  undo: { en: "Undo", ru: "Отменить" }, redo: { en: "Redo", ru: "Вернуть" }, clear: { en: "Clear the plot", ru: "Очистить площадку" },
  ai: { en: "AI builder", ru: "ИИ-строитель" }, save: { en: "Save to the gallery", ru: "Сохранить в галерею" }, done: { en: "Done", ru: "Готово" },
  cleared: { en: "The plot is empty. Ctrl+Z brings it back.", ru: "Площадка пуста. Ctrl+Z вернёт как было." },
  clearedTouch: { en: "The plot is empty. Undo brings it back.", ru: "Площадка пуста. «Отменить» вернёт как было." },
  title: { en: "Name your build", ru: "Как назвать постройку" }, titleHint: { en: "e.g. house by the lake", ru: "например: дом у озера" },
  saveWhy: { en: "Everyone will see it in the gallery. The name is checked as AI requests are.", ru: "Её увидят все в галерее. Название проверяется так же, как запросы к ИИ." },
  saved: { en: "Saved to the gallery.", ru: "Сохранено в галерею." }, savedAdult: { en: "Saved, in the 18+ tab of the gallery.", ru: "Сохранено во вкладку 18+." },
  refused: { en: "I won't save that.", ru: "Такое не сохраню." }, slow: { en: "Too often, wait a minute.", ru: "Слишком часто, подождите минуту." },
  today: { en: "That's enough builds for today. Come back tomorrow.", ru: "На сегодня хватит построек. Приходите завтра." },
  empty: { en: "The plot is empty: build something first.", ru: "Площадка пуста: сначала постройте что-нибудь." },
  offline: { en: "The server is not answering.", ru: "Сервер не отвечает." }, already: { en: "This build is in the gallery already.", ru: "Эта постройка уже в галерее." },
  loaded: { en: "From the gallery, by hand: %s. You can change it and save it as your own.", ru: "Из галереи, вручную: %s. Её можно изменить и сохранить как свою." },
  kept: { en: "Your changes by hand stay on top of the AI's build.", ru: "Ваши правки руками остались поверх постройки ИИ." }
};
const KEY = "voxelHand", KEEP = 30 * 24 * 3600e3; // the plot as the visitor left it, for a month
const REPEAT = 0.22, HOLD = 0.35; // seconds: a held button acts again, a finger that stays breaks
const UNDO = 100; // steps
const NEAR = 64; // blocks from the middle of the plot: the blocks for building by hand are loaded from here on
const SLICE = 150; // kinds made ready between two frames, so that loading them is no stutter
const REACH = 5, TOUCH_REACH = 12; // as far as the outline goes (src/interact.js); a finger points from further away
const DIRS = [["north", 0, -1], ["east", 1, 0], ["south", 0, 1], ["west", -1, 0]];
const FAMILY = (name) => (/(^|_)fence$/.test(name) ? "fence" : /(^|_)pane$|_bars$/.test(name) ? "pane" : /_wall$/.test(name) && !/^wa_/.test(name) ? "wall" : null);
const LOOKING = /_stairs$|_door$|_trapdoor$|fence_gate$/; // these face where one looks; the rest face whoever puts them
const POINTING = /end_rod$|_bud$|amethyst_cluster$|lightning_rod$/; // these point away from the face they are put on
const FACED = /_button$|^lever$|^grindstone$/; // on a floor, a wall or a ceiling; on a wall turned away from it
const blockOf = (name) => BLOCKS.find((one) => one.name === name);

export function creative(game) {
  const { world, gui, interact, player, audio, particles } = game;
  const builder = game.builder;
  if (!builder) return;
  const [cx, cy, cz] = BUILDS.corner, [W, H, D] = BUILDS.size;
  const toWorld = (x, y, z) => [cx + x, cy + 1 + y, cz + z];
  const cellAt = ([X, Y, Z]) => cellOf(X - cx, Y - cy - 1, Z - cz);
  const label = (name) => { const one = blockOf(name); return one ? pick({ en: one.en, ru: one.ru }) : name; };
  const say = (text, color = "gray") => gui.chat(span(text, color));
  const nameOf = (state) => (state ? `${state}`.replace(/\[.*$/, "") : null);
  const stateAt = (at) => world.stateName(world.stateAt(...at));

  // ---------- The blocks for building by hand: loaded when wanted ----------
  let loading = null, ready = false;
  function blocksReady() {
    loading ??= fetch("./assets/imported/hand.json").then((answer) => (answer.ok ? answer.json() : Promise.reject(new Error(`hand.json: ${answer.status}`)))).then(async ({ states }) => {
      const list = Object.entries(states);
      for (let i = 0; i < list.length; i += SLICE) {
        await world.extend(Object.fromEntries(list.slice(i, i + SLICE)));
        await new Promise((resolve) => requestAnimationFrame(() => resolve()));
      }
      ways = null; icons.clear(); ready = true;
      if (active) gui.refreshHotbar();
      if (gui.screen === "blocks") refill?.();
      game.emit("hand blocks");
    }).catch((error) => { console.warn(error.message); window.setTimeout(() => { loading = null; }, 10000); }); // asked again later
    return loading;
  }

  // ---------- The states the world knows for each block ----------
  let ways = null; // name -> [{ state, props }]
  function waysOf(name) {
    if (!ways) {
      ways = new Map();
      for (const state of Object.keys(world.needs)) {
        const name = nameOf(state);
        if (!NAMES.has(name)) continue;
        const props = Object.fromEntries((/\[(.*)\]/.exec(state)?.[1] ?? "").split(",").filter(Boolean).map((pair) => pair.split("=")));
        if (!ways.has(name)) ways.set(name, []);
        ways.get(name).push({ state, props });
      }
    }
    return ways.get(name) ?? [];
  }
  /** The known state of a block closest to the wished properties. */
  function choose(name, wish) {
    let best = null, score = -1;
    for (const one of waysOf(name)) {
      const s = Object.entries(wish).filter(([key, value]) => one.props[key] === value).length;
      if (s > score) { best = one; score = s; }
    }
    return best?.state ?? (world.knows(name) ? name : null);
  }

  // ---------- Icons: the block's own faces, drawn from above a corner as the game's inventory draws them ----------
  const icons = new Map(), tiles = new Map();
  function tile(layer, tint, shade) {
    const key = `${layer}|${tint}|${shade}`;
    if (tiles.has(key)) return tiles.get(key);
    const data = world.texture.image.data, size = 16 * 16 * 4, pixels = new ImageData(16, 16);
    for (let i = 0; i < size; i += 4) for (let k = 0; k < 3; k += 1) pixels.data[i + k] = data[layer * size + i + k] * (tint[k] / 255) * shade;
    for (let i = 3; i < size; i += 4) pixels.data[i] = data[layer * size + i];
    const canvas = Object.assign(document.createElement("canvas"), { width: 16, height: 16 });
    canvas.getContext("2d").putImageData(pixels, 0, 0);
    tiles.set(key, canvas);
    return canvas;
  }
  const iconState = (name) => choose(name, { facing: /_stairs$/.test(name) ? "west" : "south", half: "lower", type: "bottom", axis: "y", hanging: "false", north: "true", south: "true", east: "false", west: "false" });
  function icon(name) {
    if (icons.has(name)) return icons.get(name);
    if (!ready && !world.knows(iconState(name) ?? "")) return null; // its kind comes with the blocks for building by hand
    const S = 48, canvas = Object.assign(document.createElement("canvas"), { width: S, height: S }), ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    const quads = [];
    try {
      for (const { geometry } of world.shape(iconState(name))) {
        const { position: p, uv, aTex: tex, aTint: tint, normal: n } = geometry.attributes;
        for (let q = 0; q < p.count / 4; q += 1) {
          const v = [0, 1, 2, 3].map((k) => [p.array[(q * 4 + k) * 3], p.array[(q * 4 + k) * 3 + 1], p.array[(q * 4 + k) * 3 + 2]]);
          const t = [0, 1, 2, 3].map((k) => [uv.array[(q * 4 + k) * 2] * 16, uv.array[(q * 4 + k) * 2 + 1] * 16]);
          const normal = [n.array[q * 16] / 127, n.array[q * 16 + 1] / 127, n.array[q * 16 + 2] / 127];
          quads.push({ v, t, layer: tex.array[q * 16], tint: [tint.array[q * 16], tint.array[q * 16 + 1], tint.array[q * 16 + 2]], normal });
        }
      }
    } catch (error) { console.warn("icon:", name, error.message); }
    // Plants are two crossed pictures: shown flat, as the game shows them.
    if (quads.length && quads.every(({ normal: [x, , z] }) => Math.abs(x) > 0.3 && Math.abs(z) > 0.3)) ctx.drawImage(tile(quads[0].layer, quads[0].tint, 1), 4, 4, S - 8, S - 8);
    else {
      const k = S * 0.47, X = ([x, , z]) => S / 2 + (x - z) * 0.866 * k, Y = ([x, y, z]) => S / 2 + ((x + z) * 0.5 - y) * k;
      const seen = quads.filter(({ normal: [x, y, z] }) => x + y + z > -1e-3).sort((a, b) => a.v.reduce((s, [x, y, z]) => s + x + y + z, 0) - b.v.reduce((s, [x, y, z]) => s + x + y + z, 0));
      for (const { v, t, layer, tint, normal } of seen) {
        const [a, b, , d] = [0, 1, 2, 3], du1 = [t[b][0] - t[a][0], t[b][1] - t[a][1]], du3 = [t[d][0] - t[a][0], t[d][1] - t[a][1]];
        const det = du1[0] * du3[1] - du3[0] * du1[1];
        if (Math.abs(det) < 1e-6) continue;
        const s0 = [X(v[a]), Y(v[a])], s1 = [X(v[b]) - s0[0], Y(v[b]) - s0[1]], s3 = [X(v[d]) - s0[0], Y(v[d]) - s0[1]];
        const i00 = du3[1] / det, i01 = -du3[0] / det, i10 = -du1[1] / det, i11 = du1[0] / det;
        const m00 = s1[0] * i00 + s3[0] * i10, m01 = s1[0] * i01 + s3[0] * i11, m10 = s1[1] * i00 + s3[1] * i10, m11 = s1[1] * i01 + s3[1] * i11;
        const shade = normal[1] > 0.5 ? 1 : normal[1] < -0.5 ? 0.5 : Math.abs(normal[2]) > Math.abs(normal[0]) ? 0.8 : 0.62;
        ctx.save();
        ctx.beginPath(); v.forEach((point, i) => (i ? ctx.lineTo(X(point), Y(point)) : ctx.moveTo(X(point), Y(point)))); ctx.closePath(); ctx.clip();
        ctx.setTransform(m00, m10, m01, m11, s0[0] - m00 * t[a][0] - m01 * t[a][1], s0[1] - m10 * t[a][0] - m11 * t[a][1]);
        ctx.drawImage(tile(layer, tint, shade), 0, 0);
        ctx.restore();
      }
    }
    const url = canvas.toDataURL();
    icons.set(name, url);
    return url;
  }
  const paintIcon = (node, name) => Object.assign(node.style, { backgroundImage: name && icon(name) ? `url(${icon(name)})` : "", backgroundSize: "100% 100%", imageRendering: "pixelated" });

  // ---------- The hotbar of blocks ----------
  const slots = FIRST.map((name) => {
    const item = { block: name, hold: true, className: "block-slot", label: () => label(item.block), use: (at) => place(at), paint: (node) => paintIcon(node, item.block) };
    return item;
  });
  function setSlot(index, name) {
    slots[index].block = name;
    if (active) { gui.refreshHotbar(index); if (index === game.slot) gui.showItemName(label(name)); }
  }

  // ---------- Changes, undone and done again ----------
  const done = [], undone = [];
  let changed = false; // something was done by hand since the plot was last built
  /** Puts blocks by hand: [{ at, to }], `to` a state or null. Returns the steps taken, [{ at, from, to }], for undo. */
  function put(list) {
    const steps = [];
    for (const { at, to } of list) { const from = stateAt(at); if (from !== to) steps.push({ at, from, to }); }
    if (steps.length) { builder.put(steps.map(({ at, to }) => ({ at, to: to ?? 0 }))); changed = true; keepSoon(); }
    return steps;
  }
  const record = (steps) => { if (!steps.length) return; done.push(steps); if (done.length > UNDO) done.shift(); undone.length = 0; };
  function undo() {
    const steps = done.pop();
    if (!steps) return false;
    put(steps.slice().reverse().map(({ at, from }) => ({ at, to: from })));
    undone.push(steps);
    return true;
  }
  function redo() {
    const steps = undone.pop();
    if (!steps) return false;
    put(steps);
    done.push(steps);
    return true;
  }

  // ---------- Placing, breaking, taking ----------
  let warned = 0;
  function warn(text) { if (performance.now() - warned > 1500) { warned = performance.now(); gui.actionBar(pick(text)); } }
  const aimed = (at) => {
    const { block } = interact.hit(at);
    if (!block || block.distance > (game.isTouch ? TOUCH_REACH : REACH)) return null;
    return cellAt([block.x, block.y, block.z]) >= 0 ? block : (warn(TEXT.outside), null);
  };
  function facingFor(name, normal) {
    const yaw = player.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const look = Math.abs(fx) > Math.abs(fz) ? (fx > 0 ? "east" : "west") : fz > 0 ? "south" : "north";
    const back = { north: "south", south: "north", east: "west", west: "east" };
    const away = normal[0] > 0 ? "east" : normal[0] < 0 ? "west" : normal[2] > 0 ? "south" : "north";
    if (POINTING.test(name)) return normal[1] > 0 ? "up" : normal[1] < 0 ? "down" : away;
    if ((FACED.test(name) || Object.values(WALLED).includes(name)) && !normal[1]) return away;
    return LOOKING.test(name) || FACED.test(name) ? look : back[look];
  }
  // A fence, pane or wall joins its own kind and whole blocks on its four sides.
  function joined(name, [X, Y, Z]) {
    const family = FAMILY(name), wish = {};
    for (const [side, dx, dz] of DIRS) {
      const other = world.nameAt(X + dx, Y, Z + dz), kin = other && (FAMILY(other) === family || (family === "fence" && /fence_gate$/.test(other)) || (family !== "fence" && FAMILY(other) && FAMILY(other) !== "fence"));
      const on = Boolean(kin || (other && world.opaqueAt(X + dx, Y, Z + dz)) || (family === "pane" && other && /glass/.test(other)));
      wish[side] = family === "wall" ? (on ? "low" : "none") : String(on);
    }
    if (family === "wall") wish.up = "true";
    return choose(name, wish);
  }
  // After a change, the fences, panes and walls beside it join it or let go.
  function neighbours(at, list) {
    for (const [, dx, dz] of DIRS) {
      const there = [at[0] + dx, at[1], at[2] + dz], name = world.nameAt(...there);
      if (!name || !FAMILY(name) || cellAt(there) < 0) continue;
      const pending = list.find((one) => one.at.join() === there.join());
      if (!pending) list.push({ at: there, to: null, rejoin: name });
    }
  }
  function place(screen) {
    const block = aimed(screen), inHand = slots[game.slot]?.block;
    if (!block || !inHand) return;
    const name = WALLED[inHand] && !block.normal[1] ? WALLED[inHand] : inHand;
    const at = [block.x + block.normal[0], block.y + block.normal[1], block.z + block.normal[2]];
    if (cellAt(at) < 0) { warn(TEXT.outside); return; }
    if (world.solidAt(...at) || (world.nameAt(...at) && !/^(short_grass|fern|snow|water)$/.test(world.nameAt(...at)))) return;
    const inside = block.point.y - block.y + 0.5, wish = {
      facing: facingFor(name, block.normal), axis: block.normal[0] ? "x" : block.normal[2] ? "z" : "y",
      half: block.normal[1] < 0 || (!block.normal[1] && inside > 0.5) ? "top" : "bottom", type: block.normal[1] < 0 || (!block.normal[1] && inside > 0.5) ? "top" : "bottom",
      hanging: String(block.normal[1] < 0), face: block.normal[1] > 0 ? "floor" : block.normal[1] < 0 ? "ceiling" : "wall",
      shape: Math.abs(Math.sin(player.yaw)) > Math.abs(Math.cos(player.yaw)) ? "east_west" : "north_south"
    };
    let state = FAMILY(name) ? joined(name, at) : choose(name, wish);
    if (!state) return;
    const list = [];
    // A door, a tall flower: two blocks, the upper one over it.
    if (waysOf(name).some(({ props }) => props.half === "upper")) {
      const up = [at[0], at[1] + 1, at[2]];
      if (cellAt(up) < 0 || world.nameAt(...up)) { warn(TEXT.outside); return; }
      state = choose(name, { ...wish, half: "lower" });
      list.push({ at: up, to: choose(name, { ...wish, half: "upper" }) });
    }
    // Not into the visitor's own body.
    const { x, y, z } = player.pos;
    if (world.boxesOf(state).length && list.concat({ at }).some(({ at: [X, Y, Z] }) => Math.abs(X - x) < 0.8 && Math.abs(Z - z) < 0.8 && Y + 0.5 > y + 0.01 && Y - 0.5 < y + 1.8)) { warn(TEXT.body); return; }
    list.unshift({ at, to: state });
    neighbours(at, list);
    finish(list);
    audio.blockSound(inHand, "place", at, { volume: 0.8 });
    game.emit("swing");
  }
  function breakAt(screen) {
    const block = aimed(screen);
    if (!block) return;
    const at = [block.x, block.y, block.z], name = world.nameAt(...at), props = world.propsAt(...at), list = [{ at, to: null }];
    if (props.half === "upper" || props.half === "lower") { // both halves go
      const other = [at[0], at[1] + (props.half === "upper" ? -1 : 1), at[2]];
      if (world.nameAt(...other) === name && cellAt(other) >= 0) list.push({ at: other, to: null });
    }
    neighbours(at, list);
    finish(list);
    particles.burst(`block:${name}`, at, { count: 10 });
    audio.blockSound(name, "break", at);
    game.emit("swing");
  }
  // Fences beside a change join it or let go once it is in place; all of it is one step to undo.
  function finish(list) {
    const steps = put(list.filter((one) => !one.rejoin));
    steps.push(...put(list.filter((one) => one.rejoin).map(({ at, rejoin }) => ({ at, to: joined(rejoin, at) })).filter(({ to }) => to)));
    record(steps);
  }
  function pickAt(screen) {
    const { block } = interact.hit(screen);
    const there = block && world.nameAt(block.x, block.y, block.z);
    const name = Object.keys(WALLED).find((one) => WALLED[one] === there) ?? there; // a torch on a wall is a torch in the hand
    if (!name || !NAMES.has(name)) return;
    const slot = slots.findIndex((one) => one.block === name);
    if (slot >= 0) game.selectSlot(slot); else setSlot(game.slot, name);
  }

  // ---------- On the plot or off it ----------
  let active = false, told = false;
  const onPlot = (margin) => {
    const { x, y, z } = player.pos;
    return x > cx - 0.5 - margin && x < cx + W - 0.5 + margin && z > cz - 0.5 - margin && z < cz + D - 0.5 + margin && y > cy - 1 && y < cy + H + 4;
  };
  game.onTick(() => {
    if (!loading && Math.hypot(player.pos.x - (cx + W / 2), player.pos.z - (cz + D / 2)) < NEAR) blocksReady();
    const busy = game.powers?.mode === "spectator" || (game.games?.running ?? false) || !game.playing();
    const now = !busy && onPlot(active ? 1.5 : 0);
    if (now === active) return;
    active = now;
    bar.hidden = !active;
    if (active) {
      game.lendHotbar(slots, Math.min(game.slot, slots.length - 1));
      if (!told) { told = true; say(pick(game.isTouch ? TEXT.helloTouch : TEXT.hello)); }
    } else {
      held = null;
      game.lendHotbar(null);
    }
  });

  // The mouse: main.js asks here first while one is on the plot. A held button goes on acting, as in the game.
  let held = null; // { button, wait }
  function press(button) {
    if (!active) return false;
    if (button === 0) breakAt(); else if (button === 2) place(); else if (button === 1) pickAt();
    held = button === 1 ? null : { button, wait: REPEAT * 1.6 };
    return true;
  }
  window.addEventListener("mouseup", () => { held = null; });
  let finger = null; // { hold, wait }: a finger resting on the world breaks what is under it
  game.onFrame((delta) => {
    if (!active) return;
    if (held && (held.wait -= delta) <= 0) { held.wait = REPEAT; if (held.button === 0) breakAt(); else place(); }
    const hold = game.touch?.hold;
    if (!hold || hold.used || gui.screen) { finger = null; return; }
    if (finger?.hold !== hold) finger = { hold, wait: HOLD };
    if ((finger.wait -= delta) > 0) return;
    finger.wait = HOLD;
    hold.used = true; // lifting this finger is no tap that places a block
    breakAt({ x: (hold.x / window.innerWidth) * 2 - 1, y: 1 - (hold.y / window.innerHeight) * 2 });
  });
  game.on("key", (code, event) => {
    if (!active || !(event.ctrlKey || event.metaKey)) return;
    if (code === "KeyZ" && !event.shiftKey) undo();
    else if (code === "KeyY" || (code === "KeyZ" && event.shiftKey)) redo();
  });

  // The buttons at the top while one is on the plot: for a phone, and for whoever forgets the keys.
  const bar = document.createElement("div");
  bar.className = "creative-bar";
  bar.hidden = true;
  const barButton = (text, fn, extra = "") => {
    const node = Object.assign(document.createElement("button"), { type: "button", className: `button creative-button ${extra}`, textContent: text });
    node.addEventListener("click", (event) => { event.stopPropagation(); fn(); });
    node.addEventListener("pointerdown", (event) => event.stopPropagation());
    return node;
  };
  const blocksButton = barButton("", () => inventory(true), "wide-ish"), undoButton = barButton("↶", () => undo()), redoButton = barButton("↷", () => redo());
  bar.append(blocksButton, undoButton, redoButton);
  document.body.append(bar);
  const relabel = () => { blocksButton.textContent = pick(TEXT.blocks); undoButton.title = undoButton.ariaLabel = pick(TEXT.undo); redoButton.title = redoButton.ariaLabel = pick(TEXT.redo); };
  relabel();

  // ---------- The inventory ----------
  let tab = TABS[0], query = "", refill = null; // refill: draws the open screen again once the blocks have come
  function inventory(force = false) {
    if (!active && !force) return false;
    if (gui.screen) return true;
    gui.open("blocks");
    return true;
  }
  gui.addScreen("blocks", ({ el, button }) => {
    relabel();
    const input = el("input", { className: "text-field blocks-find", type: "search", maxLength: 40, placeholder: pick(TEXT.find), autocomplete: "off", spellcheck: false, ariaLabel: pick(TEXT.find), value: query });
    const grid = el("div", { className: "blocks-grid scroll", tabIndex: 0 });
    const said = el("p", { className: "blocks-name", textContent: pick(TEXT.howto) });
    const bottom = el("div", { className: "blocks-hotbar" });
    const shown = new IntersectionObserver((seen) => { for (const { isIntersecting, target } of seen) if (isIntersecting) { shown.unobserve(target); paintIcon(target, target.dataset.block); } }, { root: grid, rootMargin: "120px" });
    const fillBottom = () => bottom.replaceChildren(...slots.map((one, i) => {
      const node = el("button", { type: "button", className: `blocks-slot${i === game.slot ? " active" : ""}`, title: label(one.block), ariaLabel: label(one.block) });
      paintIcon(node, one.block);
      node.onclick = () => { game.selectSlot(i); fillBottom(); };
      node.ondragover = (event) => event.preventDefault();
      node.ondrop = (event) => { event.preventDefault(); const name = event.dataTransfer.getData("text/plain"); if (NAMES.has(name)) { setSlot(i, name); game.selectSlot(i); fillBottom(); } };
      return node;
    }));
    const title = el("h2", { className: "menu-title" });
    const fill = () => {
      title.textContent = pick(query ? TEXT.found : TEXT.tabs[tab]);
      if (!ready) { grid.replaceChildren(el("p", { className: "blocks-none", textContent: pick(TEXT.wait) })); blocksReady(); return; }
      const list = query ? search(query) : BLOCKS.filter((one) => one.tab === tab);
      grid.replaceChildren(...(list.length ? list.slice(0, 600).map((one) => {
        const node = el("button", { type: "button", className: "blocks-cell", title: pick({ en: one.en, ru: one.ru }), ariaLabel: pick({ en: one.en, ru: one.ru }), draggable: true });
        node.dataset.block = one.name;
        node.onclick = () => { setSlot(game.slot, one.name); fillBottom(); said.textContent = pick({ en: one.en, ru: one.ru }); };
        node.onmouseenter = node.onfocus = () => { said.textContent = pick({ en: one.en, ru: one.ru }); };
        node.ondragstart = (event) => event.dataTransfer.setData("text/plain", one.name);
        shown.observe(node);
        return node;
      }) : [el("p", { className: "blocks-none", textContent: pick(TEXT.none) })]));
      grid.scrollTop = 0;
    };
    // The tabs as the game's creative screen has them: a block on each, its name above the list.
    const tabs = TABS.map((id) => {
      const node = el("button", { type: "button", className: "blocks-tab", title: pick(TEXT.tabs[id]), ariaLabel: pick(TEXT.tabs[id]) });
      node.onclick = () => { tab = id; query = ""; input.value = ""; mark(); fill(); };
      return node;
    });
    const paintTabs = () => tabs.forEach((node, i) => paintIcon(node, TAB_ICONS[TABS[i]]));
    const mark = () => tabs.forEach((one, i) => one.setAttribute("aria-pressed", String(!query && TABS[i] === tab)));
    input.oninput = () => { query = input.value.trim(); mark(); fill(); };
    refill = () => { paintTabs(); fill(); fillBottom(); };
    mark(); paintTabs(); fill(); fillBottom();
    if (!game.isTouch) queueMicrotask(() => input.focus());
    const back = button(pick(TEXT.done), () => gui.back(), { className: "half" });
    return [
      el("div", { className: "blocks-tabs" }, ...tabs),
      title, input,
      el("div", { className: "menu-list blocks-list" }, grid),
      said, bottom,
      el("div", { className: "menu-buttons blocks-buttons" },
        button(pick(TEXT.undo), () => { undo(); fillBottom(); }, { className: "third" }), button(pick(TEXT.redo), () => redo(), { className: "third" }),
        button(pick(TEXT.clear), () => { clearPlot(); gui.back(); }, { className: "third" })),
      el("div", { className: "menu-buttons blocks-buttons" },
        button(pick(TEXT.ai), () => { gui.back(); builder.open(); }, { className: "third" }), button(pick(TEXT.save), () => gui.open("hand-save"), { className: "third" }), back)
    ];
  });

  // ---------- Clearing, saving, keeping ----------
  function clearPlot() {
    const list = [];
    for (let i = 0; i < CELLS; i += 1) {
      const at = toWorld(...placeOf(i)), empty = world.stateName(builder.emptyAt(at));
      if (stateAt(at) !== empty) list.push({ at, to: empty });
    }
    const steps = list.map(({ at, to }) => ({ at, from: stateAt(at), to }));
    builder.reset(); // the AI's plan goes too: what is asked next is a new build
    record(steps);
    changed = true; saved = null; keepSoon();
    say(pick(game.isTouch ? TEXT.clearedTouch : TEXT.cleared));
  }
  function cells() {
    const list = new Array(CELLS);
    for (let i = 0; i < CELLS; i += 1) list[i] = stateAt(toWorld(...placeOf(i)));
    return list;
  }
  let saved = null, shown = null; // ids in the gallery: what this plot was saved as, and what it was loaded from
  let keeping = 0;
  function keepSoon() { window.clearTimeout(keeping); keeping = window.setTimeout(keep, 1500); }
  function keep() {
    try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), hand: pack(cells()), saved, shown })); } catch { /* private mode, or full */ }
  }
  function forget() { window.clearTimeout(keeping); try { localStorage.removeItem(KEY); } catch { /* private mode */ } }
  /** Puts a whole plot of blocks where the plot is, over whatever stands there. */
  function lay(list) {
    const changes = [];
    list.forEach((state, i) => { const at = toWorld(...placeOf(i)); if (stateAt(at) !== state && (state === null || world.knows(state))) changes.push({ at, to: state ?? 0 }); });
    if (changes.length) builder.put(changes);
  }
  /** The plot as this visitor left it, over the AI build that was restored under it, if any. */
  function restore() {
    let kept = null;
    try { kept = JSON.parse(localStorage.getItem(KEY)); } catch { /* nothing kept */ }
    const list = kept && Date.now() - kept.at < KEEP ? unpack(kept.hand).cells : null;
    if (!list) return false;
    blocksReady().finally(() => lay(list)); // the blocks of the kept plot may be among those that come later
    ({ saved = null, shown = null } = kept);
    changed = true;
    return true;
  }
  /** A build made by hand from the gallery: { id, prompts, plan: { hand } }. */
  function load(one, { quiet = false } = {}) {
    const list = unpack(one.plan.hand).cells;
    if (!list) { say(pick(TEXT.offline), "red"); return; }
    const { x, z } = player.pos;
    if (Math.hypot(x - (cx + W / 2), z - (cz + D / 2)) > 40 && !quiet) game.warp(BUILDS.view.feet, BUILDS.view.yaw, BUILDS.view.pitch);
    blocksReady().finally(() => lay(list));
    done.length = undone.length = 0;
    shown = one.id; saved = one.id; changed = false;
    if (!quiet) { keep(); say(pick(TEXT.loaded).replace("%s", one.prompts.join(" ")), "gray"); }
  }
  // What the AI builder does to the plot: a new answer keeps what was done by hand on top of it, anything else starts afresh.
  let lastPlan = null, carry = null;
  game.on("plot", ({ plan, source }) => {
    carry = null;
    if (source === "ask" && changed) {
      const before = lastPlan ? builder.cellsOf(lastPlan) : new Map();
      carry = [];
      for (let i = 0; i < CELLS; i += 1) {
        const at = toWorld(...placeOf(i)), key = at.join(","), now = stateAt(at);
        const base = before.has(key) ? before.get(key) : world.stateName(builder.emptyAt(at));
        if (now !== base) carry.push({ at, to: now });
      }
    } else if (source !== "hand") { changed = false; saved = null; shown = null; done.length = undone.length = 0; forget(); }
    lastPlan = plan;
  });
  game.on("plot shown", ({ source }) => {
    if (source !== "ask" || !carry) return;
    if (carry.length) { builder.put(carry.map(({ at, to }) => ({ at, to: to ?? 0 }))); say(pick(TEXT.kept)); }
    carry = null; changed = true; saved = null; keepSoon();
  });

  gui.addScreen("hand-save", ({ el, button }) => {
    const input = el("input", { className: "text-field build-field", type: "text", maxLength: 60, placeholder: pick(TEXT.titleHint), autocomplete: "off", spellcheck: false, enterKeyHint: "send", ariaLabel: pick(TEXT.title) });
    const go = button(pick(TEXT.save), () => submit(), { className: "half" });
    async function submit() {
      const title = input.value.trim();
      if (!title) { input.focus(); return; }
      go.disabled = true;
      const ok = await saveAs(title);
      go.disabled = false;
      if (ok) gui.close();
    }
    input.onkeydown = (event) => { if (event.key === "Enter") { event.preventDefault(); submit(); } };
    queueMicrotask(() => input.focus());
    return [el("div", { className: "menu-ask build-ask" },
      el("h2", { textContent: pick(TEXT.title) }), el("p", { className: "why", textContent: pick(TEXT.saveWhy) }), input,
      el("div", { className: "menu-buttons" }, go, button(pick(TEXT.done), () => gui.back(), { className: "half" })))];
  });
  async function saveAs(title) {
    // An AI build nobody has touched is saved as an AI build, with its request.
    if (!changed && builder.state.ticket) return builder.save();
    if (saved && !changed) { say(pick(TEXT.already)); return true; }
    const list = cells();
    if (!filled(list)) { say(pick(TEXT.empty), "red"); return false; }
    const answer = await call("/api/builds/hand", { title, hand: pack(list), parent: shown ?? undefined, key: who.key || undefined, visit: game.talk?.visit ?? undefined }, 30000);
    const error = answer?.data?.error;
    if (answer?.status === 403) { say(pick(TEXT.refused), "red"); return false; }
    if (answer?.status === 429) { say(pick(error === "today" ? TEXT.today : TEXT.slow), "red"); return false; }
    if (answer?.status === 400 && error === "empty") { say(pick(TEXT.empty), "red"); return false; }
    if (answer?.status !== 200) { say(pick(TEXT.offline), "red"); return false; }
    saved = answer.data.id; changed = false; keep();
    say(pick(answer.data.adult ? TEXT.savedAdult : TEXT.saved), "green");
    return true;
  }

  game.creative = { get active() { return active; }, get ready() { return ready; }, blocksReady, press, inventory, load, restore, undo, redo, clear: clearPlot, saveAs, cells, slots };
}
