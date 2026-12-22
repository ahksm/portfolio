// Building by hand on the AI builder's plot (BUILDS in src/places.js), as in the game's creative mode, for every visitor.
// Whoever stands on the plot gets a hotbar of blocks: the left button breaks, the right one places, the middle one takes
// the block it points at; on a phone a tap places and a held finger breaks. E (or the button at the top) opens the game's
// creative inventory with every block of src/creative.js in tabs, and a search in Russian and English. Nothing outside the
// plot can be touched.
// As in the game: doors, gates, trapdoors and levers open with the right button (sneak to build against them), fences,
// panes and walls join, stairs turn round corners, two slabs make a block, a bed and a door take two blocks, a new block
// takes the place of grass and water. Water and lava stay where they are put; the left button takes them away.
// Changes can be undone (Ctrl+Z, Ctrl+Y, or the buttons), the plot cleared, an AI build started from or asked to change:
// what was done by hand stays on top of the AI's new answer. The plot outlives a reload, and can be saved to the gallery
// (worker/builds.js, POST /api/builds/hand) under a title; the owner watches those as he watches AI builds.
// Blocks go through game.builder.put(), so the world draws again only the parts it touches (world.change()).
// The list of the 8000 kinds of blocks for this comes only when somebody is near the plot (assets/imported/hand.json,
// world.extend()), and each kind is made ready when it is first put or shown: all of them at once took 8 s and 90 MB.
//   game.creative: { active, ready, begun, wants ("hand" or "ai": what stands here could be saved), kept (it has been), wiped (the last thing done was to clear the plot), toGallery(then), blocksReady(), press(button), takes(x, y, z), start(), inventory(), load(build), restore(), undo(), redo(), clear(), saveAs(title) }
import { span } from "../chat.js";
import { pick, t } from "../lang.js";
import { BUILDS } from "../places.js";
import { BLOCKS, FIRST, FURNITURE_NAMES as FURNITURE, HEADS, NAMES, TABS, TAB_ICONS, WALLED, search } from "../creative.js";
import { CELLS, cellOf, filled, pack, placeOf, unpack } from "../handmade.js";
import { tooltip } from "../tooltip.js";
import { call, who } from "../who.js";

const TEXT = {
  hello: { en: "Here you can build. Left button breaks, right button places, middle button takes a block. E opens all blocks, Space twice is flying, Ctrl+Z undoes.", ru: "Здесь можно строить. Левая кнопка ломает, правая ставит, средняя берёт блок. E — все блоки, два раза пробел — полёт, Ctrl+Z — отменить." },
  helloTouch: { en: "Here you can build. Tap to place a block, hold to break it. All blocks are behind the button at the top. Jump twice to fly.", ru: "Здесь можно строить. Нажмите, чтобы поставить блок, удерживайте, чтобы сломать. Все блоки — под кнопкой сверху. Два прыжка подряд — полёт." },
  outside: { en: "Only on the plot", ru: "Только на площадке" },
  body: { en: "You are standing there", ru: "Здесь стоите вы" },
  blocks: { en: "Blocks", ru: "Блоки" }, find: { en: "Search", ru: "Поиск" },
  tabs: {
    stone: { en: "Stone", ru: "Камень" }, wood: { en: "Wood", ru: "Дерево" }, glass: { en: "Glass", ru: "Стекло" },
    colors: { en: "Colours", ru: "Цветные" }, metal: { en: "Metal", ru: "Металл" }, nature: { en: "Nature", ru: "Природа" },
    lights: { en: "Light", ru: "Свет" }, useful: { en: "Useful", ru: "Полезное" }, redstone: { en: "Redstone", ru: "Редстоун" }, furniture: { en: "Furniture", ru: "Мебель" }
  },
  found: { en: "Search", ru: "Поиск" }, wait: { en: "The blocks are loading…", ru: "Блоки загружаются…" },
  none: { en: "Nothing found", ru: "Ничего не нашлось" },
  noRoom: { en: "No room for it here", ru: "Здесь не помещается" },
  undo: { en: "Undo", ru: "Отменить" }, redo: { en: "Redo", ru: "Вернуть" }, clear: { en: "Clear", ru: "Очистить" },
  ai: { en: "AI builder", ru: "ИИ-строитель" }, gallery: { en: "To the gallery", ru: "В галерею" }, save: { en: "Save", ru: "Сохранить" }, done: { en: "Done", ru: "Готово" },
  cleared: { en: "The plot is empty. Ctrl+Z brings it back.", ru: "Площадка пуста. Ctrl+Z вернёт как было." },
  clearedTouch: { en: "The plot is empty. Undo brings it back.", ru: "Площадка пуста. «Отменить» вернёт как было." },
  title: { en: "Name your build", ru: "Как назвать постройку" }, titleHint: { en: "e.g. house by the lake", ru: "например: дом у озера" },
  saveWhy: { en: "Everyone will see it in the gallery. The name is checked as AI requests are.", ru: "Её увидят все в галерее. Название проверяется так же, как запросы к ИИ." },
  saved: { en: "Saved to the gallery.", ru: "Сохранено в галерею." }, savedAdult: { en: "Saved, in the 18+ tab of the gallery.", ru: "Сохранено во вкладку 18+." },
  refused: { en: "I won't save that.", ru: "Такое не сохраню." }, slow: { en: "Too often, wait a minute.", ru: "Слишком часто, подождите минуту." },
  today: { en: "That's enough builds for today. Come back tomorrow.", ru: "На сегодня хватит построек. Приходите завтра." },
  empty: { en: "The plot is empty: build something first.", ru: "Площадка пуста: сначала постройте что-нибудь." },
  offline: { en: "The server is not answering.", ru: "Сервер не отвечает." }, already: { en: "This build is in the gallery already.", ru: "Эта постройка уже в галерее." },
  untouched: { en: "This build is not yours yet. Change something in it, then you can save it.", ru: "Эта постройка пока не ваша. Измените в ней что-нибудь, тогда её можно будет сохранить." },
  loaded: { en: "From the gallery, by hand: %s. You can change it and save it as your own.", ru: "Из галереи, вручную: %s. Её можно изменить и сохранить как свою." },
  kept: { en: "Your changes by hand stay on top of the AI's build.", ru: "Ваши правки руками остались поверх постройки ИИ." }
};
const KEY = "voxelHand", KEEP = 30 * 24 * 3600e3; // the plot as the visitor left it, for a month
const REPEAT = 0.22, HOLD = 0.35; // seconds: a held button acts again, a finger that stays breaks
const UNDO = 100; // steps
const NEAR = 64; // blocks from the middle of the plot: the blocks for building by hand are loaded from here on
const PAINT = 7; // ms of a frame for the pictures in the inventory, so that opening it is no stutter
const REACH = 5, TOUCH_REACH = 12; // as far as the outline goes (src/interact.js); a finger points from further away
const DIRS = [["north", 0, -1], ["east", 1, 0], ["south", 0, 1], ["west", -1, 0]];
const BACK = { north: "south", south: "north", east: "west", west: "east" };
const STEP = Object.fromEntries(DIRS.map(([side, dx, dz]) => [side, [dx, dz]]));
const COUNTER = { north: "west", west: "south", south: "east", east: "north" }; // a quarter turn against the clock
const FAMILY = (name) => (/_stairs$/.test(name) ? "stairs" : /(^|_)fence$/.test(name) ? "fence" : /(^|_)pane$|_bars$/.test(name) ? "pane" : /_wall$/.test(name) && !/^wa_/.test(name) ? "wall" : null);
const LOOKING = /_stairs$|_door$|_trapdoor$|fence_gate$/; // these face where one looks; the rest face whoever puts them
const POINTING = /end_rod$|_bud$|amethyst_cluster$|lightning_rod$/; // these point away from the face they are put on
const FACED = /_button$|^lever$|^grindstone$/; // on a floor, a wall or a ceiling; on a wall turned away from it
const CLINGING = /^(vine|glow_lichen|sculk_vein|resin_clump|ladder)$/; // these hang on the side they are put on
const OPENS = /(_door|_trapdoor|_fence_gate)$|^lever$/;
const FLUID = /^(water|lava)$/;
// A new block takes the place of these, as in the game.
const GIVES_WAY = /^(short_grass|tall_grass|fern|large_fern|bush|short_dry_grass|tall_dry_grass|dead_bush|leaf_litter|snow|water|lava|fire|soul_fire|vine|glow_lichen|seagrass|crimson_roots|warped_roots|nether_sprouts|hanging_roots)$/;
const TALL = /^(tall_grass|large_fern|tall_dry_grass|sunflower|lilac|rose_bush|peony|pitcher_plant)$/;
const FEET = Object.fromEntries(Object.entries(HEADS).map(([foot, head]) => [head, foot])); // the head of a bed -> its foot
const KNOWN = new Map(BLOCKS.map((one) => [one.name, one])), blockOf = (name) => KNOWN.get(name);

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
  const propsOf = (state) => Object.fromEntries((/\[(.*)\]/.exec(state)?.[1] ?? "").split(",").filter(Boolean).map((pair) => pair.split("=")));
  const stateAt = (at) => world.stateName(world.stateAt(...at));

  // ---------- The blocks for building by hand: loaded when wanted ----------
  let loading = null, ready = false, kinds = [], flat = {}; // kinds: the states that come; flat: name -> its own picture
  function blocksReady() {
    loading ??= fetch("./assets/imported/hand.json").then((answer) => (answer.ok ? answer.json() : Promise.reject(new Error(`hand.json: ${answer.status}`)))).then((hand) => {
      world.extend(hand);
      kinds = Object.keys(hand.states); flat = hand.icons;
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
      for (const state of new Set([...Object.keys(world.needs), ...kinds])) {
        const name = nameOf(state);
        if (!NAMES.has(name) && !Object.values(WALLED).includes(name) && !FEET[name]) continue;
        if (!ways.has(name)) ways.set(name, []);
        ways.get(name).push({ state, props: propsOf(state) });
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
  const iconState = (name, facing = /_stairs$/.test(name) ? "west" : "south") => choose(name, { facing, half: TALL.test(name) ? "upper" : "bottom", type: "bottom", axis: "y", face: "floor", shape: "straight", open: "false", hanging: "false", north: "true", south: "true", east: "false", west: "false" });
  function quadsOf(name, state) {
    const quads = [], pieces = [[world.shape(state), 0]];
    if (HEADS[name]) pieces.push([world.shape(choose(HEADS[name], { facing: "south" })), -1]); // a bed whole
    for (const [shape, dz] of pieces) for (const { geometry } of shape) {
      const { position: p, uv, aTex: tex, aTint: tint, normal: n } = geometry.attributes;
      for (let q = 0; q < p.count / 4; q += 1) {
        const v = [0, 1, 2, 3].map((k) => [p.array[(q * 4 + k) * 3], p.array[(q * 4 + k) * 3 + 1], p.array[(q * 4 + k) * 3 + 2] + dz]);
        const t = [0, 1, 2, 3].map((k) => [uv.array[(q * 4 + k) * 2] * 16, uv.array[(q * 4 + k) * 2 + 1] * 16]);
        const normal = [n.array[q * 16] / 127, n.array[q * 16 + 1] / 127, n.array[q * 16 + 2] / 127];
        quads.push({ v, t, layer: tex.array[q * 16], tint: [tint.array[q * 16], tint.array[q * 16 + 1], tint.array[q * 16 + 2]], normal });
      }
    }
    return quads;
  }
  function icon(name) {
    if (icons.has(name)) return icons.get(name);
    if (flat[name]) { const url = `${game.textures}/${flat[name]}.png`; icons.set(name, url); return url; } // as the game shows a door or a bell
    const state = iconState(name);
    if (!state || !world.knows(state)) return null; // its kind comes with the blocks for building by hand
    const S = 48, canvas = Object.assign(document.createElement("canvas"), { width: S, height: S }), ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    const seen = ({ normal: [x, y, z] }) => x + y + z > -1e-3; // from above the south-east corner
    let quads = [];
    try {
      quads = quadsOf(name, state);
      // A thing that stands with its edge to that corner (a folding screen) is shown from another side.
      const shows = (list) => list.filter(seen).reduce((sum, { v: [a, b, , d], normal: [x, y, z] }) => sum + Math.hypot(...a.map((c, i) => b[i] - c)) * Math.hypot(...a.map((c, i) => d[i] - c)) * (x + y + z), 0);
      const side = FURNITURE.has(name) ? quadsOf(name, iconState(name, "east")) : null;
      if (side && shows(side) > shows(quads) * 1.5) quads = side;
    } catch (error) { console.warn("icon:", name, error.message); }
    // Plants are two crossed pictures: shown flat, as the game shows them.
    if (quads.length && quads.every(({ normal: [x, , z] }) => Math.abs(x) > 0.3 && Math.abs(z) > 0.3)) ctx.drawImage(tile(quads[0].layer, quads[0].tint, 1), 4, 4, S - 8, S - 8);
    else {
      // A whole block fills the slot; what is larger is shown smaller, and small things somewhat larger.
      const all = quads.flatMap(({ v }) => v), flatX = all.map(([x, , z]) => (x - z) * 0.866), flatY = all.map(([x, y, z]) => (x + z) * 0.5 - y);
      const [x0, x1, y0, y1] = [Math.min(...flatX), Math.max(...flatX), Math.min(...flatY), Math.max(...flatY)];
      const k = Math.min(S * 0.47 * 1.5, (S * 0.94) / Math.max(x1 - x0, y1 - y0, 0.01)), X = ([x, , z]) => S / 2 + ((x - z) * 0.866 - (x0 + x1) / 2) * k, Y = ([x, y, z]) => S / 2 + ((x + z) * 0.5 - y - (y0 + y1) / 2) * k;
      const inSight = quads.filter(seen).sort((a, b) => a.v.reduce((s, [x, y, z]) => s + x + y + z, 0) - b.v.reduce((s, [x, y, z]) => s + x + y + z, 0));
      for (const { v, t, layer, tint, normal } of inSight) {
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
  const paintIcon = (node, name) => { const url = name && icon(name); Object.assign(node.style, { backgroundImage: url ? `url(${url})` : "", backgroundSize: "100% auto", backgroundPosition: "0 0", imageRendering: "pixelated" }); }; // a picture that moves is a strip: its first frame
  // The pictures of a page of the inventory, a few milliseconds of them a frame.
  const waiting = new Map(); // node -> name
  let painting = 0;
  function paintSoon(node, name) { waiting.set(node, name); painting ||= requestAnimationFrame(paintSome); }
  function paintSome() {
    const start = performance.now();
    for (const [node, name] of waiting) { waiting.delete(node); if (node.isConnected) paintIcon(node, name); if (performance.now() - start > PAINT) break; }
    painting = waiting.size ? requestAnimationFrame(paintSome) : 0;
  }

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
  let saved = null, shown = null; // ids in the gallery: what this plot was saved as, and what it was loaded from
  let lastPlan = null; // the AI's plan under what was done by hand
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
    if (steps.before) { builder.recall(steps.before.ai); ({ changed, saved, shown, lastPlan } = steps.before); } // a cleared plot, with what the AI knew of it
    undone.push(steps);
    return true;
  }
  function redo() {
    const steps = undone.pop();
    if (!steps) return false;
    put(steps);
    if (steps.before) { builder.recall(null); saved = shown = lastPlan = null; }
    done.push(steps);
    return true;
  }

  // ---------- Placing, breaking, taking ----------
  let warned = 0;
  function warn(text) { if (performance.now() - warned > 1500) { warned = performance.now(); gui.actionBar(pick(text)); } }
  const reach = () => (game.isTouch ? TOUCH_REACH : REACH);
  const aimed = (screen) => {
    const { origin, direction } = interact.aim(screen), block = interact.blockAlong(origin, direction, reach());
    return !block ? null : cellAt([block.x, block.y, block.z]) >= 0 ? block : (warn(TEXT.outside), null);
  };
  // The first water or lava on the way, up to `far` blocks: the outline goes through it (world.outlineAt()). Nothing for eyes that are in it.
  function fluidOnTheWay(screen, far) {
    const { origin, direction } = interact.aim(screen);
    for (let d = 0; d < far; d += 0.05) {
      const at = [origin.x + direction.x * d, origin.y + direction.y * d, origin.z + direction.z * d], cell = at.map(Math.round);
      if (FLUID.test(world.nameAt(...cell) ?? "")) return d && cellAt(cell) >= 0 ? cell : null;
    }
    return null;
  }
  const lookWay = () => { const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw); return Math.abs(fx) > Math.abs(fz) ? (fx > 0 ? "east" : "west") : fz > 0 ? "south" : "north"; };
  function facingFor(name, normal) {
    const look = lookWay(), away = normal[0] > 0 ? "east" : normal[0] < 0 ? "west" : normal[2] > 0 ? "south" : "north";
    if (POINTING.test(name)) return normal[1] > 0 ? "up" : normal[1] < 0 ? "down" : away;
    if ((FACED.test(name) || CLINGING.test(name) || Object.values(WALLED).includes(name)) && !normal[1]) return away;
    return LOOKING.test(name) || FACED.test(name) ? look : BACK[look];
  }
  // A fence, pane or wall joins its own kind and whole blocks on its four sides; stairs turn round a corner, as in the game.
  function joined(name, [X, Y, Z], props) {
    const family = FAMILY(name), wish = { ...props };
    if (family === "stairs") {
      const beside = (side) => { const [dx, dz] = STEP[side], at = [X + dx, Y, Z + dz]; return /_stairs$/.test(world.nameAt(...at) ?? "") && (world.propsAt(...at).half ?? "bottom") === (props.half ?? "bottom") ? world.propsAt(...at).facing : null; };
      const across = (facing) => facing && facing !== props.facing && facing !== BACK[props.facing];
      const front = beside(props.facing), behind = beside(BACK[props.facing]);
      wish.shape = "straight";
      if (across(front) && beside(BACK[front]) !== props.facing) wish.shape = front === COUNTER[props.facing] ? "outer_left" : "outer_right";
      else if (across(behind) && beside(behind) !== props.facing) wish.shape = behind === COUNTER[props.facing] ? "inner_left" : "inner_right";
      return choose(name, wish);
    }
    for (const [side, dx, dz] of DIRS) {
      const other = world.nameAt(X + dx, Y, Z + dz), theirs = other && FAMILY(other);
      const kin = theirs && theirs !== "stairs" && (theirs === family || (family !== "fence" && theirs !== "fence")), gate = other && family !== "pane" && /fence_gate$/.test(other);
      const on = Boolean(kin || gate || (other && world.opaqueAt(X + dx, Y, Z + dz)) || (family === "pane" && other && /glass/.test(other)));
      wish[side] = family === "wall" ? (on ? "low" : "none") : String(on);
    }
    if (family === "wall") wish.up = "true";
    return choose(name, wish);
  }
  // After a change, the fences, panes, walls and stairs beside it join it or let go.
  function neighbours(list) {
    for (const { at } of list.slice()) {
      for (const [, dx, dz] of DIRS) {
        const there = [at[0] + dx, at[1], at[2] + dz], name = world.nameAt(...there);
        if (name && FAMILY(name) && cellAt(there) >= 0 && !list.some((one) => one.at.join() === there.join())) list.push({ at: there, rejoin: name });
      }
    }
  }
  // The other block of a door, a tall flower or a bed, if the one here has one: [x, y, z] or null.
  function partner(at) {
    const name = world.nameAt(...at), props = world.propsAt(...at);
    if (props.half === "upper" || props.half === "lower") {
      const other = [at[0], at[1] + (props.half === "upper" ? -1 : 1), at[2]];
      return world.nameAt(...other) === name && cellAt(other) >= 0 ? other : null;
    }
    const way = HEADS[name] ? -1 : FEET[name] ? 1 : 0; // the head of a bed lies behind its foot
    if (!way || !STEP[props.facing]) return null;
    const other = [at[0] + STEP[props.facing][0] * way, at[1], at[2] + STEP[props.facing][1] * way];
    return world.nameAt(...other) === (HEADS[name] ?? FEET[name]) && cellAt(other) >= 0 ? other : null;
  }
  // A door, a gate, a trapdoor or a lever moves, unless one sneaks.
  function used(block) {
    const at = [block.x, block.y, block.z], props = world.propsAt(...at);
    if (!OPENS.test(block.name ?? "") || player.sneaking) return false;
    const key = block.name === "lever" ? "powered" : "open", flip = String(props[key] !== "true"), both = [at, partner(at)].filter(Boolean);
    const list = both.map((cell) => ({ at: cell, to: choose(block.name, { ...world.propsAt(...cell), [key]: flip }) })).filter(({ to }) => to);
    if (!put(list).length) return false;
    audio.blockSound(block.name, "place", at, { volume: 0.6 });
    return true;
  }
  /** Puts the block in the hand. Returns "used" when a door has moved instead. */
  function place(screen, again = false) {
    const inHand = slots[game.slot]?.block;
    let block = aimed(screen);
    if (inHand === "lily_pad") { const water = fluidOnTheWay(screen, block?.distance ?? reach()); if (water) block = { x: water[0], y: water[1], z: water[2], normal: [0, 1, 0], point: { y: water[1] + 0.5 } }; }
    if (!block) return null;
    if (!again && used(block)) return "used";
    if (!inHand) return null;
    const { normal } = block, there = [block.x, block.y, block.z], next = there.map((v, i) => v + normal[i]);
    const slabThere = (at) => /_slab$/.test(inHand) && world.nameAt(...at) === inHand && world.propsAt(...at).type;
    let at = GIVES_WAY.test(block.name ?? "") && block.name !== inHand ? there : next, state = null;
    const name = WALLED[inHand] && !normal[1] && at !== there ? WALLED[inHand] : inHand;
    const high = normal[1] < 0 || (!normal[1] && block.point.y - at[1] > 0), wish = {
      facing: facingFor(name, normal), axis: normal[0] ? "x" : normal[2] ? "z" : "y",
      half: high ? "top" : "bottom", type: high ? "top" : "bottom", open: "false", powered: "false", hinge: "left",
      hanging: String(normal[1] < 0), face: normal[1] > 0 ? "floor" : normal[1] < 0 ? "ceiling" : "wall",
      shape: /east|west/.test(lookWay()) ? "east_west" : "north_south"
    };
    // The second half of a slab: into the block one points at, or into the one beside it.
    if ((slabThere(there) === "bottom" && normal[1] > 0) || (slabThere(there) === "top" && normal[1] < 0)) at = there;
    if (cellAt(at) < 0) { warn(TEXT.outside); return null; }
    if (/^(bottom|top)$/.test(slabThere(at) || "")) state = choose(name, { type: "double" });
    else if (world.nameAt(...at) && !(GIVES_WAY.test(world.nameAt(...at)) && world.nameAt(...at) !== inHand)) return null;
    if (CLINGING.test(name) && name !== "ladder") { // on the side it is put on
      const side = normal[1] > 0 ? "down" : normal[1] < 0 ? "up" : BACK[wish.facing];
      if (!waysOf(name).some(({ props }) => props[side])) return null;
      wish[side] = "true";
    }
    state ??= FAMILY(name) ? joined(name, at, wish) : choose(name, wish);
    if (!state) return null;
    const list = [{ at, to: state }], over = partner(at);
    if (over) list.push({ at: over, to: null }); // the other half of tall grass
    // A door, a tall flower, a bed: two blocks.
    const tall = waysOf(name).some(({ props }) => props.half === "upper");
    if (tall || HEADS[name]) {
      const [dx, dz] = tall ? [0, 0] : STEP[BACK[wish.facing]], other = [at[0] + dx, at[1] + (tall ? 1 : 0), at[2] + dz], taken = world.nameAt(...other);
      if (cellAt(other) < 0 || (taken && !GIVES_WAY.test(taken))) { warn(TEXT.noRoom); return null; }
      if (/_door$/.test(name)) { // two doors side by side open away from each other
        const [lx, lz] = STEP[COUNTER[wish.facing]], [left, right] = [[at[0] + lx, at[1], at[2] + lz], [at[0] - lx, at[1], at[2] - lz]];
        const doors = (cell) => /_door$/.test(world.nameAt(...cell) ?? ""), wall = (cell) => world.opaqueAt(...cell);
        if ((doors(left) && world.propsAt(...left).hinge !== "right") || (!doors(right) && wall(right) && !wall(left))) wish.hinge = "right";
      }
      list[0].to = choose(name, { ...wish, half: "lower" });
      list.splice(1, list.length, { at: other, to: choose(HEADS[name] ?? name, { ...wish, half: "upper" }) });
    }
    // Not into the visitor's own body.
    const { x, y, z } = player.pos;
    if (list.some(({ at: [X, Y, Z], to }) => to && Math.abs(X - x) < 0.8 && Math.abs(Z - z) < 0.8 && world.boxesOf(to).some(([, y0, , , y1]) => Y + y1 > y + 0.01 && Y + y0 < y + 1.8))) { warn(TEXT.body); return null; }
    neighbours(list);
    finish(list);
    audio.blockSound(inHand, "place", at, { volume: 0.8 });
    game.emit("swing");
    return "placed";
  }
  function breakAt(screen) {
    const { origin, direction } = interact.aim(screen), first = interact.blockAlong(origin, direction, reach());
    const water = fluidOnTheWay(screen, first?.distance ?? reach()), block = water ? null : aimed(screen);
    if (!block && !water) return;
    const at = water ?? [block.x, block.y, block.z], name = world.nameAt(...at), other = partner(at), list = [{ at, to: null }];
    if (other) list.push({ at: other, to: null });
    neighbours(list);
    finish(list);
    if (!water) particles.burst(`block:${name}`, at, { count: 10 });
    audio.blockSound(name, "break", at);
    game.emit("swing");
  }
  // Fences beside a change join it or let go once it is in place; all of it is one step to undo.
  function finish(list) {
    const steps = put(list.filter((one) => !one.rejoin));
    steps.push(...put(list.filter((one) => one.rejoin).map(({ at, rejoin }) => ({ at, to: joined(rejoin, at, world.propsAt(...at)) })).filter(({ to }) => to)));
    record(steps);
  }
  function pickAt(screen) {
    const { origin, direction } = interact.aim(screen), block = interact.blockAlong(origin, direction, reach());
    const there = block && world.nameAt(block.x, block.y, block.z);
    const name = Object.keys(WALLED).find((one) => WALLED[one] === there) ?? FEET[there] ?? there; // a torch on a wall is a torch in the hand
    if (!name || !NAMES.has(name)) return;
    const slot = slots.findIndex((one) => one.block === name);
    if (slot >= 0) game.selectSlot(slot); else setSlot(game.slot, name);
  }

  // ---------- On the plot or off it ----------
  let active = false, told = false, begun = false; // begun: came to build, so nothing of the gallery is put in the way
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
    bar.hidden = !active || !game.isTouch;
    document.body.classList.toggle("building", active); // no hearts, as in creative mode
    if (active) player.canFly = true;
    else if (game.powers?.mode === "survival") { player.canFly = false; if (player.flying && !player.noclip) player.setFlying(false); }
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
    let door = false;
    if (button === 0) breakAt(); else if (button === 2) door = place() === "used"; else if (button === 1) pickAt();
    held = button === 1 || door ? null : { button, wait: REPEAT * 1.6 };
    return true;
  }
  window.addEventListener("mouseup", () => { held = null; });
  let finger = null; // { hold, wait }: a finger resting on the world breaks what is under it
  game.onFrame((delta) => {
    if (!active) return;
    if (held && (held.wait -= delta) <= 0) { held.wait = REPEAT; if (held.button === 0) breakAt(); else place(undefined, true); }
    const hold = game.touch?.hold;
    if (!hold || hold.used || gui.screen) { finger = null; return; }
    if (finger?.hold !== hold) finger = { hold, wait: HOLD };
    if ((finger.wait -= delta) > 0) return;
    finger.wait = HOLD;
    hold.used = true; // lifting this finger is no tap that places a block
    breakAt({ x: (hold.x / window.innerWidth) * 2 - 1, y: 1 - (hold.y / window.innerHeight) * 2 });
  });
  game.on("key", (code, event) => {
    if (!(event.ctrlKey || event.metaKey)) return;
    // A plot cleared from the lectern, beside it, comes back from there too.
    const may = (list) => active || (list.at(-1)?.before && Math.hypot(player.pos.x - (cx + W / 2), player.pos.z - (cz + D / 2)) < NEAR);
    if (code === "KeyZ" && !event.shiftKey) { if (may(done)) undo(); }
    else if (code === "KeyY" || (code === "KeyZ" && event.shiftKey)) { if (may(undone)) redo(); }
  });

  // The buttons at the top while one is on the plot, for a phone.
  const bar = document.createElement("div");
  bar.className = "creative-bar";
  bar.hidden = true;
  const barButton = (text, fn, extra = "") => {
    const node = Object.assign(document.createElement("button"), { type: "button", className: `button creative-button ${extra}`, textContent: text });
    node.addEventListener("click", (event) => { event.stopPropagation(); fn(); });
    node.addEventListener("pointerdown", (event) => event.stopPropagation());
    return node;
  };
  const blocksButton = barButton("", () => inventory(true), "wide-ish"), undoButton = barButton("", () => undo(), "undo"), redoButton = barButton("", () => redo(), "redo");
  bar.append(blocksButton, undoButton, redoButton);
  document.body.append(bar);
  const relabel = () => { blocksButton.textContent = pick(TEXT.blocks); undoButton.title = undoButton.ariaLabel = pick(TEXT.undo); redoButton.title = redoButton.ariaLabel = pick(TEXT.redo); };
  relabel();

  // ---------- The inventory: the game's creative screen ----------
  let tab = TABS[0], query = "", refill = null; // refill: draws the open screen again once the blocks have come
  function inventory(force = false) {
    if (!active && !force) return false;
    if (gui.screen) return true;
    gui.open("blocks");
    return true;
  }
  let leave = null;
  gui.addScreen("blocks", ({ el, button }) => {
    relabel();
    const names = (name) => [{ text: label(name), colour: "white" }];
    const input = el("input", { className: "creative-find", type: "search", maxLength: 40, placeholder: pick(TEXT.find), autocomplete: "off", spellcheck: false, ariaLabel: pick(TEXT.find), value: query });
    const grid = el("div", { className: "creative-grid", tabIndex: 0 }), title = el("h2", { className: "creative-title" });
    const thumb = el("span", { className: "creative-thumb" }), rail = el("div", { className: "creative-rail" }, thumb), bottom = el("div", { className: "creative-hotbar" });
    const shown = new IntersectionObserver((seen) => { for (const { isIntersecting, target } of seen) if (isIntersecting) { shown.unobserve(target); paintSoon(target.firstChild, target.dataset.block); } }, { root: grid, rootMargin: "120px" });
    // A slot with a block in it: its name in the game's tooltip, for a finger above the slot that was touched.
    const slot = (name, props) => {
      const node = el("button", { type: "button", className: "creative-slot", ariaLabel: label(name), ...props }, el("span", { className: "item" }));
      node.dataset.block = name;
      node.onpointermove = (event) => { if (event.pointerType === "mouse") tooltip.show(names(name), { x: event.clientX, y: event.clientY }); };
      node.onpointerleave = () => tooltip.hide();
      return node;
    };
    const take = (name, index = game.slot) => { setSlot(index, name); game.selectSlot(index); fillBottom(); };
    const fillBottom = () => bottom.replaceChildren(...slots.map((one, i) => {
      const node = slot(one.block, { ariaPressed: String(i === game.slot) });
      paintIcon(node.firstChild, one.block);
      node.onclick = () => { game.selectSlot(i); fillBottom(); };
      node.ondragover = (event) => event.preventDefault();
      node.ondrop = (event) => { event.preventDefault(); const name = event.dataTransfer.getData("text/plain"); if (NAMES.has(name)) take(name, i); };
      return node;
    }));
    const fill = () => {
      title.textContent = pick(query ? TEXT.found : TEXT.tabs[tab]);
      if (!ready) { grid.replaceChildren(el("p", { className: "creative-none", textContent: pick(TEXT.wait) })); blocksReady(); return; }
      const list = query ? search(query) : BLOCKS.filter((one) => one.tab === tab);
      grid.replaceChildren(...(list.length ? list.slice(0, 600).map((one) => {
        const node = slot(one.name, { draggable: !game.isTouch });
        node.onclick = () => { take(one.name); if (game.isTouch) { tooltip.show(names(one.name), node); window.setTimeout(() => tooltip.hide(), 1200); } };
        node.ondragstart = (event) => { tooltip.hide(); event.dataTransfer.setData("text/plain", one.name); };
        shown.observe(node);
        return node;
      }) : [el("p", { className: "creative-none", textContent: pick(TEXT.none) })]));
      grid.scrollTop = 0;
      slide();
    };
    // The game's scroller: it follows the list, and can be dragged.
    const slide = () => { const more = grid.scrollHeight - grid.clientHeight; rail.classList.toggle("off", more < 2); thumb.style.top = `${more > 1 ? (grid.scrollTop / more) * (rail.clientHeight - thumb.offsetHeight) : 0}px`; };
    grid.onscroll = () => { slide(); tooltip.hide(); };
    rail.onpointerdown = rail.onpointermove = (event) => {
      if (event.type === "pointerdown") rail.setPointerCapture(event.pointerId); else if (!rail.hasPointerCapture(event.pointerId)) return;
      const box = rail.getBoundingClientRect(), half = thumb.offsetHeight / 2;
      grid.scrollTop = Math.max(0, Math.min(1, (event.clientY - box.top - half) / (box.height - half * 2))) * (grid.scrollHeight - grid.clientHeight);
    };
    // Its tabs with a block on each, seven above the panel and three below.
    const tabs = TABS.map((id) => {
      const node = el("button", { type: "button", className: "creative-tab", ariaLabel: pick(TEXT.tabs[id]) }, el("span", { className: "item" }));
      node.onclick = () => { tab = id; query = ""; input.value = ""; mark(); fill(); };
      node.onpointermove = (event) => { if (event.pointerType === "mouse") tooltip.show([{ text: pick(TEXT.tabs[id]), colour: "white" }], { x: event.clientX, y: event.clientY }); };
      node.onpointerleave = () => tooltip.hide();
      return node;
    });
    const mark = () => tabs.forEach((one, i) => one.setAttribute("aria-pressed", String(!query && TABS[i] === tab)));
    input.oninput = () => { query = input.value.trim(); mark(); fill(); };
    refill = () => { tabs.forEach((node, i) => paintIcon(node.firstChild, TAB_ICONS[TABS[i]])); fill(); fillBottom(); };
    const root = el("div", { className: "creative-screen" },
      el("div", { className: "creative-box" },
        el("div", { className: "creative-tabs above" }, ...tabs.slice(0, 7)), el("div", { className: "creative-tabs below" }, ...tabs.slice(7)),
        el("div", { className: "creative-panel" }, title, input, grid, rail, bottom)),
      el("div", { className: "creative-actions" },
        button(pick(TEXT.done), () => gui.back()), button(pick(TEXT.gallery), () => toGallery()),
        button(pick(TEXT.ai), () => { gui.back(); builder.open(); }), button(pick(TEXT.clear), () => { clearPlot(); gui.back(); })));
    // As large as the window allows, in whole pixels of the screen; the buttons beside the panel, or under it on an upright phone.
    const fit = () => {
      const menu = document.querySelector("#menu"), style = getComputedStyle(menu), W = menu.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight), H = menu.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      const upright = W < H, ratio = window.devicePixelRatio || 1, most = Math.min(W / (upright ? 197 : 283), upright ? (H - 100) / 194 : H / 194), whole = Math.floor(most * ratio) / ratio;
      root.classList.toggle("upright", upright);
      root.style.setProperty("--c", `${Math.min(5, game.isTouch && whole < most * 0.95 ? most : Math.max(1, whole))}px`);
      slide();
    };
    // Letters go to the search without a click, digits put the block under the cursor into a slot; E closes (src/main.js).
    const typed = (event) => {
      if (gui.screen !== "blocks" || event.target === input || event.ctrlKey || event.metaKey || event.altKey) return;
      const over = root.querySelector(".creative-grid .creative-slot:hover, .creative-grid .creative-slot:focus-visible"), digit = /^Digit([1-9])$/.exec(event.code);
      if (digit && over) take(over.dataset.block, Number(digit[1]) - 1);
      else if (event.key.length === 1 && event.code !== "KeyE" && /[\p{L}\d]/u.test(event.key)) input.focus();
    };
    window.addEventListener("keydown", typed);
    window.addEventListener("resize", fit);
    leave = () => { window.removeEventListener("keydown", typed); window.removeEventListener("resize", fit); tooltip.hide(); shown.disconnect(); waiting.clear(); refill = null; };
    mark(); fit(); // the size first: the labels of the buttons are measured with it
    queueMicrotask(() => refill?.());
    return [root];
  }, () => leave?.());

  // ---------- Clearing, saving, keeping ----------
  function clearPlot() {
    builder.finish(); // one that is still rising comes back whole
    const list = [];
    for (let i = 0; i < CELLS; i += 1) {
      const at = toWorld(...placeOf(i)), empty = world.stateName(builder.emptyAt(at));
      if (stateAt(at) !== empty) list.push({ at, to: empty });
    }
    const steps = list.map(({ at, to }) => ({ at, from: stateAt(at), to }));
    steps.before = { ai: builder.snapshot(), changed, saved, shown, lastPlan };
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
  let keeping = 0;
  function keepSoon() { window.clearTimeout(keeping); keeping = window.setTimeout(() => { keeping = 0; (window.requestIdleCallback ?? ((fn) => fn()))(keep); }, 1500); }
  window.addEventListener("pagehide", () => { if (keeping) keep(); }); // a tab closed right after a change
  function keep() {
    try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), hand: pack(cells()), saved, shown, changed })); } catch { /* private mode, or full */ }
  }
  function forget() { window.clearTimeout(keeping); keeping = 0; try { localStorage.removeItem(KEY); } catch { /* private mode */ } }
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
    ({ saved = null, shown = null, changed = true } = kept);
    // A build from the gallery, not touched since: if the owner has taken it down meanwhile, it goes from here too.
    if (!changed && shown && saved === shown) call(`/api/builds/${shown}`).then((answer) => { if (answer?.status === 404 && !changed) { builder.reset(); done.length = undone.length = 0; } });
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
  let carry = null;
  game.on("plot", ({ plan, source }) => {
    const own = [];
    if (source === "ask" && changed) {
      const before = lastPlan ? builder.cellsOf(lastPlan) : new Map();
      for (let i = 0; i < CELLS; i += 1) {
        const at = toWorld(...placeOf(i)), key = at.join(","), now = stateAt(at);
        const base = before.has(key) ? before.get(key) : world.stateName(builder.emptyAt(at));
        if (now !== base) own.push({ at, to: now });
      }
    }
    carry = own.length ? own : null; // nothing by hand, or cleared since: the new build is the AI's alone
    if (!carry && source !== "restore") { changed = false; saved = null; shown = null; done.length = undone.length = 0; forget(); }
    lastPlan = plan;
  });
  game.on("plot shown", ({ source }) => {
    if (source !== "ask" || !carry) return;
    builder.put(carry.map(({ at, to }) => ({ at, to: to ?? 0 }))); say(pick(TEXT.kept));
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
      if (!ok) return;
      const then = saveThen;
      saveThen = null; toPlay(); then?.();
    }
    input.onkeydown = (event) => { if (event.key === "Enter") { event.preventDefault(); submit(); } };
    queueMicrotask(() => input.focus());
    return [el("div", { className: "menu-ask build-ask" },
      el("h2", { textContent: pick(TEXT.title) }), el("p", { className: "why", textContent: pick(TEXT.saveWhy) }), input,
      el("div", { className: "menu-buttons" }, go, button(t("gui.back"), () => { saveThen = null; gui.back(); }, { className: "half" })))];
  });
  /** What may be saved now: "hand" under a name, "ai" as it is, or a line that says why nothing is to be saved. */
  function savable() {
    const { ticket, saved: kept, plan, model } = builder.state;
    if (changed) return filled(cells()) ? "hand" : TEXT.empty;
    if (saved || (plan && kept)) return TEXT.already;
    if (ticket || model) return "ai"; // nobody has touched it since the AI made it: it is kept with its request
    return filled(cells()) ? TEXT.untouched : TEXT.empty;
  }
  let saveThen = null; // what comes once a build has been saved under a name
  const toPlay = () => { gui.close(); if (!game.isTouch && !game.reader.open) game.capturePointer(); }; // on with building, without a click first
  /** The button "To the gallery": asks for a name only where one is needed. then: what comes after. */
  async function toGallery(then = null) {
    const what = savable();
    if (what === "hand") { saveThen = then; gui.open("hand-save"); return; }
    toPlay(); // what is said stands in the chat, under the open screens
    if (what !== "ai") say(pick(what), what === TEXT.empty ? "red" : "gray");
    else if (await builder.save()) then?.();
  }
  async function saveAs(title) {
    const what = savable();
    if (what === "ai") return builder.save();
    if (what !== "hand") { say(pick(what), what === TEXT.empty ? "red" : "gray"); return what === TEXT.already; }
    const list = cells(), { state } = builder;
    // What it was made from: a build of the gallery by hand, one the AI drew, or the one the AI added to.
    const parent = shown ?? state.saved ?? state.parent ?? (state.plan ? null : state.shown);
    const answer = await call("/api/builds/hand", { title, hand: pack(list), parent: parent ?? undefined, key: who.key || undefined, visit: game.talk?.visit ?? undefined }, 30000);
    const error = answer?.data?.error;
    if (answer?.status === 403) { say(pick(TEXT.refused), "red"); return false; }
    if (answer?.status === 429) { say(pick(error === "today" ? TEXT.today : TEXT.slow), "red"); return false; }
    if (answer?.status === 400 && error === "empty") { say(pick(TEXT.empty), "red"); return false; }
    if (answer?.status !== 200) { say(pick(TEXT.offline), "red"); return false; }
    saved = answer.data.id; changed = false; keep();
    say(pick(answer.data.adult ? TEXT.savedAdult : TEXT.saved), "green");
    return true;
  }

  /** On to the plot, to the first free place along its south edge: the button at the lectern (src/features/builder.js). */
  function start() {
    begun = true;
    for (let z = D - 2; z > 0; z -= 1) for (let x = 2; x < W - 1; x += 1) {
      const [X, Y, Z] = toWorld(x, 0, z);
      if ([0, 1].some((up) => world.nameAt(X, Y + up, Z))) continue;
      game.warp([X, Y - 0.5, Z], 180, -10);
      return;
    }
    game.warp(BUILDS.view.feet, BUILDS.view.yaw, BUILDS.view.pitch); // built over from edge to edge
  }
  // Stairs on the plot are for building, not for sitting; with Shift chairs and cushions are too (src/features/sit.js).
  const takes = (x, y, z) => active && cellAt([x, y, z]) >= 0 && (player.sneaking || /_stairs$/.test(world.nameAt(x, y, z) ?? ""));
  game.creative = { get active() { return active; }, get ready() { return ready; }, get begun() { return begun || changed; }, blocksReady, press, takes, start, inventory, load, restore, undo, redo, clear: clearPlot, saveAs, toGallery, get wants() { const what = savable(); return typeof what === "string" ? what : null; }, get kept() { return Boolean(saved && !changed); }, get wiped() { return Boolean(done.at(-1)?.before); }, cells, slots };
}
