// The AI builder on its plot north-east of the winter square (BUILDS in src/places.js). A visitor writes at the lectern what
// to build, a model writes a plan (worker/builds.js, the language of src/plan.js), src/builder.js turns it into blocks and
// they rise on the plot, in this visitor's world only. A build can be added to, cleared and saved; saved ones make the
// gallery: a board beside the plot and a screen, with a tab of its own for builds asked for by adults.
//   game.builder: { show(plan, { instant }), clear(), ask(text), open(), restore() }; the last build of a visitor is kept in localStorage
//   For building by hand (src/features/creative.js): put(list), emptyAt(cell), cellsOf(plan), reset(); every show says
//   game.emit("plot", { plan, source }) before the blocks change and "plot shown" after (source: "ask" for a new answer, "restore" after a reload).
import { adult } from "../adult.js";
import { span } from "../chat.js";
import { pick, t } from "../lang.js";
import { BUILDS } from "../places.js";
import { build } from "../builder.js";
import { clean } from "../plan.js";
import { settings } from "../settings.js";
import { call, who } from "../who.js";

const TEXT = {
  title: { en: "AI Builder", ru: "ИИ-строитель" },
  builder: { en: "Builder", ru: "Строитель" },
  use: { en: "Ask the AI to build something", ru: "Попросить ИИ построить" },
  intro: { en: "Describe a build in a few words. The AI makes a plan, and the build rises on the plot. Then you can add to it and save it to the gallery.", ru: "Опишите постройку в паре слов. ИИ составит план, и она вырастет на площадке. Потом её можно дополнить и сохранить в галерею." },
  note: { en: "The plan is made by an AI, it can get things wrong.", ru: "План составляет ИИ, он может ошибаться." },
  example: { en: "a Japanese tea house", ru: "японский чайный домик" }, addition: { en: "e.g. add a bridge and lanterns", ru: "например: добавь мост и фонари" },
  build: { en: "Build", ru: "Построить" }, add: { en: "Add to it", ru: "Дополнить" }, clear: { en: "Clear", ru: "Очистить" }, unclear: { en: "Bring back", ru: "Вернуть" },
  save: { en: "Save", ru: "Сохранить" }, saved: { en: "Saved", ru: "Сохранено" }, gallery: { en: "Gallery", ru: "Галерея" },
  thinking: { en: "The AI is making a plan…", ru: "ИИ составляет план…" }, still: { en: "The AI is still drawing it…", ru: "ИИ ещё рисует…" },
  building: { en: "Building…", ru: "Строю…" },
  done: { en: "Done. Open the lectern to add to it or save it.", ru: "Готово. Чтобы дополнить или сохранить, откройте кафедру." },
  failed: { en: "The AI couldn't draw that this time. Try again, or describe it differently.", ru: "У ИИ не вышло это нарисовать. Попробуйте ещё раз или опишите иначе." },
  refused: { en: "I won't build that.", ru: "Такое строить не буду." },
  home: { en: "18+ builds are planned only on the owner's computer, and it did not answer. Try later or ask for something else.", ru: "Постройки 18+ придумывает только компьютер хозяина, а он сейчас не ответил. Попробуйте позже или попросите другое." },
  adult: { en: "This request is for adults: in the gallery it will be only in the 18+ tab.", ru: "Запрос для взрослых: в галерее он будет только во вкладке 18+." },
  slow: { en: "Too many requests, wait a minute.", ru: "Слишком часто, подождите минуту." },
  today: { en: "The AI has done enough for today. Come back tomorrow.", ru: "На сегодня запросы к ИИ кончились. Приходите завтра." },
  offline: { en: "The server is not answering.", ru: "Сервер не отвечает." },
  unsaved: { en: "This build can't be saved right now. Try again in a minute.", ru: "Эту постройку сейчас не сохранить. Попробуйте через минуту." },
  savedTo: { en: "Saved to the gallery.", ru: "Сохранено в галерею." },
  savedAdult: { en: "Saved, in the 18+ tab of the gallery: the AI found it is for adults.", ru: "Сохранено во вкладку 18+: ИИ решил, что это для взрослых." },
  newest: { en: "New", ru: "Новые" }, best: { en: "Best", ru: "Лучшие" }, adults: { en: "18+", ru: "18+" },
  hidden: { en: "Builds the AI found to be for adults. They are hidden in this browser.", ru: "Постройки, которые ИИ счёл взрослыми. В этом браузере они скрыты." },
  reveal: { en: "Show", ru: "Показать" },
  empty: { en: "Nothing here yet", ru: "Пока пусто" }, more: { en: "More", ru: "Ещё" },
  show: { en: "Build it", ru: "Построить" }, go: { en: "Continue", ru: "Продолжить" },
  guest: { en: "guest", ru: "гость" },
  from: { en: "From the gallery: %s", ru: "Из галереи: %s" },
  board: { en: "Gallery of builds", ru: "Галерея построек" }, boardUse: { en: "Open the gallery", ru: "Открыть галерею" },
  continued: { en: "Write what to add, and save it as your own build.", ru: "Напишите, что добавить, и сохраните как свою постройку." },
  byHand: { en: "[by hand]", ru: "[вручную]" }, self: { en: "Build by hand", ru: "Строить вручную" },
  over: { en: "This build is not saved", ru: "Эта постройка не сохранена" }, overWhy: { en: "The one from the gallery will take its place on the plot.", ru: "Постройка из галереи встанет на её место." },
  drop: { en: "Don't save", ru: "Не сохранять" }
};
// How a plan reads to a visitor: what will stand there.
const WORDS = {
  style: {
    japanese: ["Japanese", "японский"], sakura: ["cherry blossom", "сакура"], castle: ["stone castle", "каменный замок"], medieval: ["medieval", "средневековый"], rustic: ["rustic", "деревенский"],
    nether: ["Nether", "Незер"], ice: ["ice", "ледяной"], modern: ["modern", "современный"], desert: ["desert", "пустынный"], fantasy: ["fairy tale", "сказочный"], dark: ["gloomy", "мрачный"], ocean: ["sea", "морской"]
  },
  type: {
    house: ["house", "дом"], atrium: ["house round a court", "дом с внутренним двором"], tower: ["tower", "башня"], pagoda: ["pagoda", "пагода"], castle: ["castle", "замок"], dome: ["dome", "купол"],
    pyramid: ["pyramid", "пирамида"], wall: ["wall round it", "ограда"], torii: ["torii gate", "тории"], gate: ["gate", "ворота"], bridge: ["bridge", "мост"], pond: ["pond", "пруд"],
    fountain: ["fountain", "фонтан"], garden: ["garden", "сад"], rock: ["cliff", "скала"], lanterns: ["lanterns", "фонари"], tree: ["tree", "дерево"], sculpture: ["sculpture", "скульптура"]
  },
  tree: { sakura: ["cherry tree", "сакура"], oak: ["oak", "дуб"], spruce: ["spruce", "ель"], birch: ["birch", "берёза"], palm: ["palm", "пальма"], pine: ["pine", "сосна"], crimson: ["crimson fungus", "багровый гриб"] },
  roof: { gable: ["gable roof", "двускатная крыша"], hip: ["hip roof", "вальмовая крыша"], irimoya: ["irimoya roof", "крыша иримоя"], pagoda: ["tiered roof", "ярусная крыша"], dome: ["dome", "купол"], flat: ["flat roof", "плоская крыша"], cone: ["pointed roof", "островерхая крыша"], battlement: ["battlements", "зубцы"] },
  room: { tea: ["tea room", "чайная"], home: ["living room", "жилая комната"], library: ["library", "библиотека"], shrine: ["shrine", "святилище"], shop: ["shop", "лавка"], bar: ["bar", "бар"], workshop: ["workshop", "мастерская"], bedroom: ["bedroom", "спальня"], hall: ["hall", "зал"] },
  ground: { grass: ["grass", "трава"], moss: ["moss", "мох"], stone: ["stone", "камень"], sand: ["sand", "песок"], snow: ["snow", "снег"], water: ["water", "вода"], rock: ["on a cliff", "на скале"], nether: ["netherrack", "незеррак"] }
};
const word = (group, key) => (WORDS[group][key] ?? [key, key])[settings.lang === "ru" ? 1 : 0];
const floorsWord = (n) => (settings.lang === "ru" ? `${n} ${n === 1 ? "этаж" : n < 5 ? "этажа" : "этажей"}` : `${n} ${n === 1 ? "floor" : "floors"}`);

/** One line about a plan, e.g. "Japanese: house 9×7, irimoya roof, tea room; pond; cherry tree". */
export function describe(plan) {
  const said = plan.parts.map((part) => {
    if (part.type === "tree") return word("tree", part.kind);
    const bits = [word("type", part.type)];
    if (part.type === "house" || part.type === "atrium") bits[0] += ` ${part.w}×${part.d}`;
    if (part.floors > 1 && part.type !== "pagoda") bits.push(floorsWord(part.floors));
    if (part.roof) bits.push(word("roof", part.roof));
    if (part.room) bits.push(word("room", part.room));
    return bits.join(", ");
  });
  // The same thing twice is said once, with a count: "cherry tree ×2".
  const parts = [...new Set(said)].map((one) => { const n = said.filter((other) => other === one).length; return n > 1 ? `${one} ×${n}` : one; });
  const style = word("style", plan.style), ground = plan.ground ? ` (${word("ground", plan.ground)})` : "";
  return `${style[0].toUpperCase()}${style.slice(1)}${ground}: ${parts.join("; ")}`;
}

// What the plot shows to whoever comes first, if the gallery cannot be asked.
const SHOWCASE = { style: "japanese", ground: "moss", parts: [{ type: "house", w: 11, d: 7, floors: 1, roof: "irimoya", room: "tea" }, { type: "pond", w: 6, d: 4, at: "se" }, { type: "tree", kind: "sakura", at: "sw" }, { type: "lanterns" }, { type: "torii" }] };
const NEAR = 64; // blocks: the plot builds itself for whoever comes this close
// The build of this visitor outlives a reload: it stands there again, whole, and can still be saved (a ticket lasts a day).
const KEY = "voxelBuild", KEEP = 12 * 3600e3;
const LENGTH = 200; // letters of a request
const PAGE = 8;
const DEGREES = 180 / Math.PI; // in a radian

export function builder(game) {
  const { world, gui, interact, particles, audio, player } = game;
  const [cx, cy, cz] = BUILDS.corner, [W, H, D] = BUILDS.size;
  const at = (x, y, z) => [cx + x, cy + 1 + y, cz + z];
  const original = new Map(); // "x,y,z" of the world -> its state before the first build
  let placed = new Set(); // cells of the world that hold the build now, and what was put by hand
  let job = null; // the build that rises: { list, next, step }
  const state = { prompts: [], plan: null, ticket: null, parent: null, model: null, saved: null, busy: false, adult: false, shown: null };

  // A state the world does not know, as close as it gets: a stair without its corner, a block without its details.
  function fit(name) {
    if (name === null || world.knows(name)) return name;
    const plain = name.replace(/,?shape=[a-z_]+/, "").replace("[]", "");
    if (world.knows(plain)) return plain;
    const bare = name.replace(/\[.*$/, "");
    return world.knows(bare) ? bare : undefined;
  }
  const inPlot = (x, y, z) => x >= cx - 1 && x <= cx + W && z >= cz - 1 && z <= cz + D && y >= cy && y <= cy + H + 2;

  function clear() {
    job = null;
    if (placed.size) game.changeBlocks([...placed].map((key) => ({ at: key.split(",").map(Number), to: original.get(key) })));
    placed = new Set();
  }
  /** Blocks put by hand: kept track of as a build's are, so that clearing the plot takes them away too. */
  function put(list) {
    finish();
    for (const { at: cell } of list) {
      const key = cell.join(",");
      if (!original.has(key)) original.set(key, world.stateAt(...cell));
      placed.add(key);
    }
    game.changeBlocks(list);
  }
  /** What a cell of the world held before anything was built or put there (a state number). */
  const emptyAt = (cell) => { const key = cell.join(","); return original.has(key) ? original.get(key) : world.stateAt(...cell); };
  /** What a plan puts where: "x,y,z" of the world -> a state the world knows, or null for air. */
  function cellsOf(plan) {
    const cells = new Map();
    for (const [x, y, z, name] of build(plan)) { const to = fit(name); if (to !== undefined) cells.set(at(x, y, z).join(","), to); }
    return cells;
  }

  /**
   * Where one watches a build from: the spot by the lectern, turned to the build and looking up as far as its top needs
   * (a sculpture 22 blocks high lost its head above the frame at the fixed 10°). [yaw, pitch] in degrees, as game.warp takes.
   */
  function watch(list) {
    const [fx, fy, fz] = BUILDS.view.feet, eye = fy + 1.62;
    let sx = 0, sz = 0, n = 0, up = 0;
    for (const { at: [x, y, z], to } of list) {
      if (!to || y < cy + 2) continue; // the ground and the plinth do not count
      sx += x; sz += z; n += 1;
      up = Math.max(up, Math.atan2(y + 1 - eye, Math.max(1, Math.hypot(x + 0.5 - fx, z + 0.5 - fz) - 0.7)));
    }
    if (!n) return [BUILDS.view.yaw, BUILDS.view.pitch];
    const yaw = (DEGREES * Math.atan2(-(sx / n + 0.5 - fx), sz / n + 0.5 - fz) + 360) % 360;
    // The top within the frame with a little sky over it, the foot still in it: no more than 28° up.
    const half = (game.camera?.fov ?? 72) / 2;
    return [yaw, -Math.max(-BUILDS.view.pitch, Math.min(28, DEGREES * up - half + 6))];
  }

  /** Puts a plan on the plot: at once, or block by block over a few seconds. look: turn whoever asked at the lectern to it. */
  function show(plan, { instant = false, done: then, look = false, source = "show" } = {}) {
    game.emit("plot", { plan, source });
    clear();
    const list = [], done = () => { game.emit("plot shown", { plan, source }); then?.(); };
    for (const [key, to] of cellsOf(plan)) {
      const cell = key.split(",").map(Number);
      if (!original.has(key)) original.set(key, world.stateAt(...cell));
      list.push({ at: cell, to: to === null ? 0 : to });
      placed.add(key);
    }
    // Whoever stands on the plot is moved to where one watches from, so that nothing is built around them; whoever has just
    // asked at the lectern is turned to the build there.
    const { x, y, z } = player.pos, [fx, fy, fz] = BUILDS.view.feet;
    const asked = look && Math.hypot(x - fx, z - fz) < 5 && Math.abs(y - fy) < 3;
    if ((inPlot(Math.round(x), Math.round(y), Math.round(z)) && z < cz + D - 0.5) || asked) game.warp(BUILDS.view.feet, ...watch(list));
    if (instant) { game.changeBlocks(list); done(); return; }
    // Lamps go last and all at once: every light that changes makes the world light its corner again.
    const lamps = list.filter(({ to }) => typeof to === "string" && /lantern|torch|andon|chochin|toro_|shroomlight|glowstone|end_rod|campfire|furnace|smoker|candle|sea_pickle|froglight|lava|magma/.test(to));
    const rest = list.filter((one) => !lamps.includes(one));
    job = { list: rest, lamps, next: 0, step: Math.max(14, Math.ceil(rest.length / 90)), wait: 0, done };
  }

  /** The build that is rising stands whole at once: a hand is about to change it. */
  function finish() {
    if (!job) return;
    game.changeBlocks([...job.list.slice(job.next), ...job.lamps]);
    const { done } = job;
    job = null;
    mason?.rest();
    done?.();
  }
  game.onFrame((delta) => {
    if (!job) return;
    if ((job.wait -= delta) > 0) return;
    job.wait = 0.05;
    const batch = job.list.slice(job.next, job.next + job.step);
    job.next += batch.length;
    if (batch.length) {
      game.changeBlocks(batch);
      const last = batch.at(-1), name = typeof last.to === "string" ? last.to.replace(/\[.*$/, "") : null;
      if (name && job.next % (job.step * 3) < job.step) { particles.burst(`block:${name}`, last.at, { count: 6, from: world.pixelsOf(last.to) }); audio.blockSound(name, "place", last.at, { volume: 0.5 }); }
      mason?.look(last.at);
    }
    if (job.next >= job.list.length) {
      game.changeBlocks(job.lamps);
      const { done } = job;
      job = null;
      mason?.rest();
      done();
    }
  });

  // ---------- The builder by the lectern ----------

  const [lx, ly, lz] = BUILDS.lectern;
  let mason = null;
  if (game.mobs) {
    const mob = new game.mobs.Mob("villager", { skin: "villager/toolsmith", feet: [lx - 2, ly - 0.5, lz], yaw: 200, roam: 0, fixed: true, range: 40 });
    mob.touchable({ label: () => pick(TEXT.use), use: () => open(), tag: TEXT.builder });
    const eye = mob.pos.clone();
    mason = {
      look([x, y, z]) { eye.set(x, y, z); mob.gaze = eye; },
      think() { particles.burst("rune", [lx, ly + 1.2, lz], { count: 10, spread: 0.6 }); },
      rest() { mob.gaze = null; particles.burst("glint", [mob.pos.x, mob.pos.y + 2, mob.pos.z], { count: 8 }); }
    };
  }
  interact.addBlock(lx, ly, lz, { label: () => pick(TEXT.use), use: () => open(), reach: 6 });

  // ---------- Asking ----------

  const say = (text, color = "gray") => gui.chat(span(text, color));
  const fresh = () => Object.assign(state, { prompts: [], plan: null, ticket: null, parent: null, model: null, saved: null, adult: false });
  let standing = null; // the plan on the plot now, from the visitor or the gallery
  function remember() {
    try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), standing, prompts: state.prompts, plan: state.plan, ticket: state.ticket, parent: state.parent, model: state.model, saved: state.saved, adult: state.adult, shown: state.shown })); } catch { /* private mode: it stands until the page closes */ }
  }
  function forget() { standing = null; try { localStorage.removeItem(KEY); } catch { /* private mode */ } }
  /** The build that stood here before a reload, if it is from the last hours: put back at once. */
  function restore() {
    let kept = null;
    try { kept = JSON.parse(localStorage.getItem(KEY)); } catch { /* nothing kept */ }
    const plan = kept && Date.now() - kept.at < KEEP ? clean(kept.standing) : null;
    if (!plan) return false;
    const mine = kept.plan ? clean(kept.plan) : null;
    Object.assign(state, { prompts: mine ? kept.prompts ?? [] : [], plan: mine, ticket: mine ? kept.ticket ?? null : null, parent: kept.parent ?? null, model: kept.model ?? null, saved: kept.saved ?? null, adult: Boolean(kept.adult), shown: kept.shown ?? null });
    standing = plan;
    show(plan, { instant: true, source: "restore" });
    // A build from the gallery, not changed since: if the owner has taken it down meanwhile, it goes from here too.
    if (state.shown && !state.ticket) gone(state.shown);
    return true;
  }
  async function gone(id) {
    const answer = await call(`/api/builds/${id}`);
    if (answer?.status !== 404 || state.shown !== id || state.ticket || state.busy) return;
    clear(); fresh(); forget(); state.shown = null;
    showcase();
  }

  /** A request from the visitor: a new build, or one more wish for the one that stands. */
  async function ask(text) {
    const words = `${text}`.trim().slice(0, LENGTH);
    if (!words || state.busy) return;
    const prompts = [...(state.plan ? state.prompts : []), words];
    if (!state.plan) state.shown = null; // a new build, whatever of the gallery stood here
    state.busy = true;
    gui.actionBar(pick(TEXT.thinking), true);
    // A plan of many shapes takes the AI half a minute and more: the builder keeps thinking aloud, and the line stays on the
    // screen all the while (on its own it is a flash of two seconds), said again if something else took its place.
    const started = performance.now();
    let ticks = 0;
    const thinking = window.setInterval(() => {
      mason?.think();
      if ((ticks += 1) % 4 === 0) gui.actionBar(pick(performance.now() - started > 15000 ? TEXT.still : TEXT.thinking), true);
    }, 500);
    mason?.think();
    const answer = await call("/api/plan", { prompts, base: state.plan, lang: settings.lang, visit: game.talk?.visit ?? null }, 90000);
    window.clearInterval(thinking);
    state.busy = false;
    const error = answer?.data?.error;
    if (answer?.status === 403 || error === "refused") { say(pick(TEXT.refused), "red"); gui.actionBar(""); return; }
    if (answer?.status === 429) { say(pick(error === "today" ? TEXT.today : TEXT.slow), "red"); gui.actionBar(""); return; }
    // Nothing is built that the AI has not drawn: no plan, an honest line, and what stood there stays.
    const plan = answer?.status === 200 ? clean(answer.data.plan, prompts) : null;
    if (!plan) { say(pick(error === "home" ? TEXT.home : error === "no plan" ? TEXT.failed : TEXT.offline), "red"); gui.actionBar(""); return; }
    const ticket = answer.data.ticket ?? null;
    Object.assign(state, { prompts, plan, ticket, saved: null, model: answer.data.model ?? null, adult: Boolean(answer.data.adult || plan.adult) });
    standing = plan;
    remember(); // kept before it rises: a reload while it is building finds it whole
    gui.chat(span(`[${pick(TEXT.builder)}] `, "gold"), describe(plan));
    if (state.adult) say(pick(TEXT.adult), "yellow");
    gui.actionBar(pick(TEXT.building));
    show(plan, { look: true, source: "ask", done: () => { gui.actionBar(pick(TEXT.done)); game.emit("built", plan); } });
  }

  async function save() {
    if (!state.ticket) { say(pick(TEXT.unsaved), "red"); return false; }
    if (state.saved) return true;
    const answer = await call("/api/builds", { ticket: state.ticket, parent: state.parent ?? undefined, key: who.key || undefined });
    if (answer?.status === 403) { say(pick(TEXT.refused), "red"); return false; }
    if (answer?.status !== 200) { say(pick(answer?.status === 429 ? TEXT.slow : TEXT.offline), "red"); return false; }
    state.saved = answer.data.id;
    remember();
    say(pick(answer.data.adult ? TEXT.savedAdult : TEXT.savedTo), "green");
    refresh(true);
    return true;
  }

  /** What stands on the plot and is not in the gallery yet: "hand", "ai" or null. */
  const wants = () => (game.creative ? game.creative.wants : state.ticket && !state.saved ? "ai" : null);

  // ---------- The screen at the lectern ----------

  function open() {
    if (gui.screen) return;
    gui.open("builder");
  }
  gui.addScreen("builder", ({ el, button }) => {
    const input = el("input", { className: "text-field build-field", type: "text", maxLength: LENGTH, placeholder: pick(state.plan ? TEXT.addition : TEXT.example), autocomplete: "off", spellcheck: false, enterKeyHint: "send", ariaLabel: pick(TEXT.title) });
    const lines = [...state.prompts.map((text, i) => el("p", { className: "build-said", textContent: `${i ? "+ " : ""}${text}` }))];
    if (state.plan) lines.push(el("p", { className: "build-plan", textContent: describe(state.plan) }));
    const go = button(pick(state.plan ? TEXT.add : TEXT.build), () => submit(), { className: "half" });
    function submit() {
      const text = input.value.trim();
      if (!text) { input.focus(); return; }
      gui.close();
      if (!game.reader.open && !game.isTouch) game.capturePointer();
      ask(text);
    }
    input.onkeydown = (event) => { if (event.key === "Enter") { event.preventDefault(); submit(); } };
    // With changes by hand on it, it is saved with them, under a name: the AI's plan alone would lose them.
    const what = wants();
    const keep = button(pick(!what && (state.saved || game.creative?.kept) ? TEXT.saved : TEXT.save), async () => { if (what === "hand") { game.creative.toGallery(); return; } keep.disabled = true; if (await save()) keep.textContent = pick(TEXT.saved); else keep.disabled = false; }, { className: "half" });
    keep.disabled = !what;
    // Clearing can be undone, from this very button too; the screen is drawn again for it.
    const wiped = Boolean(!placed.size && game.creative?.wiped);
    const away = button(pick(wiped ? TEXT.unclear : TEXT.clear), () => { if (wiped) game.creative.undo(); else if (game.creative) game.creative.clear(); else reset(); gui.close(); open(); }, { className: "half" });
    away.disabled = !placed.size && !wiped;
    queueMicrotask(() => input.focus());
    return [el("div", { className: "menu-ask build-ask" },
      el("h2", { textContent: pick(TEXT.title) }),
      ...(state.plan ? [] : [el("p", { className: "why", textContent: pick(state.shown ? TEXT.continued : TEXT.intro) })]), // with a plan the buttons say it, and a phone has no room for both
      ...(lines.length ? [el("div", { className: "build-talk" }, ...lines)] : []),
      input,
      el("div", { className: "menu-buttons" }, go, button(pick(TEXT.gallery), () => gui.open("gallery"), { className: "half" })),
      el("div", { className: "menu-buttons" }, keep, away),
      el("p", { className: "why build-note", textContent: pick(TEXT.note) }),
      el("div", { className: "menu-buttons" },
        ...(game.creative ? [button(pick(TEXT.self), () => { gui.close(); if (!game.isTouch) game.capturePointer(); game.creative.start(); }, { className: "half" })] : []),
        button(t("gui.back"), () => gui.back(), { className: "half" })))];
  });

  // ---------- The gallery ----------

  let tab = "new";
  const lists = { new: [], top: [], adult: [] }, more = { new: true, top: true, adult: true };
  async function page(which, from = 0) {
    const query = which === "adult" ? "adult=1" : `sort=${which}`;
    const answer = await call(`/api/builds?${query}&page=${Math.floor(from / PAGE)}`);
    if (answer?.status !== 200) return false;
    lists[which] = from ? [...lists[which], ...answer.data.builds] : answer.data.builds;
    more[which] = answer.data.more;
    return true;
  }
  async function rebuild(id, { continued = false } = {}) {
    const answer = await call(`/api/builds/${id}`);
    if (answer?.status === 200 && answer.data.plan?.hand && game.creative) { reset(); state.shown = answer.data.id; game.creative.load(answer.data); return; } // made by hand
    const plan = answer?.status === 200 ? clean(answer.data.plan) : null;
    if (!plan) { say(pick(TEXT.offline), "red"); return; }
    const { x, z } = player.pos;
    if (Math.hypot(x - (cx + W / 2), z - (cz + D / 2)) > 40) game.warp(BUILDS.view.feet, BUILDS.view.yaw, BUILDS.view.pitch);
    fresh();
    if (continued) Object.assign(state, { prompts: answer.data.prompts, plan, parent: answer.data.id, adult: Boolean(answer.data.adult) });
    state.shown = answer.data.id;
    standing = plan;
    remember();
    gui.chat(span(`[${pick(TEXT.builder)}] `, "gold"), pick(TEXT.from).replace("%s", answer.data.prompts.join(" + ")));
    show(plan);
  }
  async function like(build, node) {
    node.disabled = true;
    const answer = await call(`/api/builds/${build.id}/like`, { visit: game.talk?.visit ?? null, key: who.key || undefined });
    if (answer?.status === 200) { build.likes = answer.data.likes; build.liked = true; node.textContent = `♥ ${build.likes}`; } else node.disabled = false;
  }
  // Another build takes the place of what stands here: whoever has not saved his own is asked first.
  let taking = null;
  function instead(then) {
    if (!wants()) { then(); return; }
    taking = then;
    gui.open("build-over");
  }
  gui.addScreen("build-over", ({ el, button }) => [el("div", { className: "menu-ask build-ask" },
    el("h2", { textContent: pick(TEXT.over) }), el("p", { className: "why", textContent: pick(TEXT.overWhy) }),
    el("div", { className: "menu-buttons" },
      button(pick(TEXT.save), () => { if (game.creative) game.creative.toGallery(taking); else save().then((ok) => { if (ok) taking(); }); }, { className: "third" }),
      button(pick(TEXT.drop), () => taking(), { className: "third" }), button(t("gui.back"), () => gui.back(), { className: "third" })))]);
  gui.addScreen("gallery", ({ el, button }) => {
    const list = el("div", { className: "scroll", tabIndex: 0 });
    const row = (one) => {
      const text = el("span", { className: "build-prompt", textContent: `${one.hand ? `${pick(TEXT.byHand)} ` : ""}${one.prompts.join(" + ")}`, title: one.prompts.join(" + ") });
      const by = el("span", { className: "build-by", textContent: one.nick ?? pick(TEXT.guest) });
      const heart = button(`♥ ${one.likes}`, () => like(one, heart), { className: "build-like" });
      heart.disabled = Boolean(one.liked);
      return el("div", { className: "build-row" }, el("div", { className: "build-text" }, text, by),
        heart, button(pick(TEXT.show), () => instead(() => { gui.close(); if (!game.isTouch && !game.reader.open) game.capturePointer(); rebuild(one.id); }), { className: "build-go" }), button(pick(TEXT.go), () => instead(() => { rebuild(one.id, { continued: true }).then(() => { gui.close(); open(); }); }), { className: "build-go" }));
    };
    const fill = () => {
      // What is for adults stays hidden until this browser has said yes once (src/adult.js); the gallery is drawn again after it.
      if (tab === "adult" && !adult()) {
        list.replaceChildren(el("div", { className: "build-confirm" }, el("p", { textContent: pick(TEXT.hidden) }), button(pick(TEXT.reveal), () => gui.askAdult(null), { className: "half" })));
        return;
      }
      const all = lists[tab];
      list.replaceChildren(...(all.length ? all.map(row) : [el("div", { className: "row stat" }, el("span", { textContent: pick(TEXT.empty) }))]),
        ...(more[tab] && all.length >= PAGE ? [button(pick(TEXT.more), () => page(tab, all.length).then(fill), { className: "build-more" })] : []));
    };
    const tabs = [["new", TEXT.newest], ["top", TEXT.best], ["adult", TEXT.adults]].map(([id, words]) => button(pick(words), () => { tab = id; mark(); fill(); if (id !== "adult" || adult()) page(id).then((ok) => { if (ok && gui.screen === "gallery") fill(); }); }, { className: "tab" }));
    const mark = () => tabs.forEach((one, i) => one.setAttribute("aria-pressed", String(["new", "top", "adult"][i] === tab)));
    mark(); fill();
    if (tab !== "adult" || adult()) page(tab).then((ok) => { if (ok && gui.screen === "gallery") fill(); });
    return [
      el("h2", { className: "menu-title", textContent: pick(TEXT.gallery) }),
      el("div", { className: "menu-tabs" }, ...tabs),
      el("div", { className: "menu-list" }, list),
      el("div", { className: "menu-footer" }, button(pick(TEXT.title), () => gui.open("builder"), { className: "half" }), button(t("gui.done"), () => gui.back(), { className: "half" }))
    ];
  });

  // ---------- The board beside the plot ----------

  let board = null, asked = -Infinity;
  async function refresh(force) {
    if (!force && performance.now() - asked < 60000) return;
    asked = performance.now();
    if (await page("new")) board?.redraw();
  }
  if (game.signs) {
    const { at: place, yaw, width, height } = BUILDS.board;
    board = game.signs.write({ at: place, yaw, width, height, pad: 0.12, lines: () => {
      const rows = lists.new.slice(0, 5).map((one) => {
        const text = one.prompts[0].length > 24 ? `${one.prompts[0].slice(0, 23)}…` : one.prompts[0];
        return { text: `${text} — ${one.nick ?? pick(TEXT.guest)}`, size: 0.7, color: "#ffffff" };
      });
      return [{ text: pick(TEXT.board), size: 1.1, color: "#ffe27a", gap: 2 }, ...(rows.length ? rows : [{ text: pick(TEXT.empty), size: 0.7, color: "#8a94a8" }])];
    } });
    interact.addTarget({ at: place, size: yaw % 180 ? [0.4, height, width] : [width, height, 0.4], reach: 8, label: () => pick(TEXT.boardUse), use: () => gui.open("gallery") });
  }

  // ---------- Whoever comes near finds something standing there ----------

  let started = false;
  game.onTick(() => {
    if (started) return;
    const { x, z } = player.pos;
    if (Math.hypot(x - (cx + W / 2), z - (cz + D / 2)) > NEAR) return;
    started = true;
    const own = restore(), hand = game.creative?.restore() ?? false; // what this visitor built by hand stands over it
    if (own || hand) { refresh(true); return; }
    refresh(true).then(showcase);
  });
  /** The best build of the gallery stands on an empty plot; SHOWCASE when the gallery cannot be asked. */
  async function showcase() {
    const free = () => !placed.size && !state.plan && !game.creative?.begun;
    if (!free()) return;
    const best = await call("/api/builds?sort=top&page=0");
    const first = best?.status === 200 ? best.data.builds[0] : null;
    const answer = first ? await call(`/api/builds/${first.id}`) : null;
    if (answer?.status === 200 && answer.data.plan?.hand && game.creative) { if (free()) { state.shown = answer.data.id; game.creative.load(answer.data, { quiet: true }); } return; }
    const plan = (answer?.status === 200 && clean(answer.data.plan)) || SHOWCASE;
    if (free()) { state.shown = answer?.data?.id ?? null; show(plan, { instant: Math.hypot(player.pos.x - (cx + W / 2), player.pos.z - (cz + D / 2)) > 40 }); }
  }

  /** An empty plot and nothing asked: what "Clear" does. */
  function reset() { game.emit("plot", { plan: null, source: "clear" }); clear(); fresh(); state.shown = null; forget(); }
  /** What the AI builder knows of the plot, to give it back when a cleared plot returns; recall(null): nothing. */
  const snapshot = () => ({ state: { ...state }, standing });
  function recall(kept) {
    fresh(); state.shown = null;
    if (!kept) { forget(); return; }
    Object.assign(state, kept.state, { busy: state.busy });
    standing = kept.standing;
    if (standing) remember();
  }
  game.builder = { show, clear, ask, open, save, describe, restore, put, finish, emptyAt, cellsOf, reset, snapshot, recall, get state() { return state; }, get standing() { return standing; }, get busy() { return Boolean(job) || state.busy; } };
}
