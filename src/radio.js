// The player of the music room (src/features/playlist.js): the owner's own recordings (/api/music, worker/music.js), in full,
// in the order of his Yandex Music playlist, in a panel of the game's own look. The playlist itself is heard on Yandex Music:
// the button «Слушать в Яндекс Музыке» opens it. It lives outside the room: started there, it goes on when the visitor walks
// away, as a small player in the lower right corner, until it is closed.
//
// The sound goes through the game's music channel (src/audio.js), so the game's mute and its music volume apply, and the
// music of the site keeps quiet while it plays. A browser lets it start only after a click on the page; the title screen's
// Play is one. Recordings that this browser cannot play are listed and skipped. Without any recordings yet the panel says so
// and offers the playlist on Yandex Music.
import { pick } from "./lang.js";
import { settings } from "./settings.js";

const say = (en, ru) => ({ en, ru });
const TEXT = {
  room: say("Music Room", "Музыкальная комната"),
  close: say("Close", "Закрыть"),
  hide: say("Hide the player", "Скрыть плеер"),
  play: say("Play", "Играть"),
  pause: say("Pause", "Пауза"),
  next: say("Next", "Следующий"),
  back: say("Previous", "Предыдущий"),
  shuffle: say("Shuffle", "Вперемешку"),
  volume: say("Volume", "Громкость"),
  yandex: say("Listen on Yandex Music", "Слушать в Яндекс Музыке"),
  // A recording that does not play: its kind of file in this browser (Ogg on an old iPhone), or it did not load (taken off the
  // site while the visitor's list was older, or the network). The word in the row is short, so that the name stays; why is in
  // the row's tooltip.
  cannot: say("won't play", "не играет"),
  format: say("This browser does not play this kind of file.", "Этот браузер не играет такой файл."),
  failed: say("It could not be played.", "Не удалось включить."),
  empty: say("My recordings will be here. For now, the playlist is on Yandex Music.", "Здесь будут мои записи. Пока можно послушать плейлист в Яндекс Музыке."),
  waiting: say("The recordings are on their way…", "Записи загружаются…"),
  away: say("The recordings did not load. The playlist is on Yandex Music.", "Записи не загрузились. Плейлист есть в Яндекс Музыке."),
  muted: say("The game's sound is off. ▶ turns it on.", "Звук игры выключен. ▶ включит его."),
  zero: say("Music volume is at 0 in Options.", "Громкость музыки в настройках на нуле."),
  press: say("Press ▶ to listen.", "Нажмите ▶, чтобы слушать."),
  tab: say("P pauses, the wheel scrolls the tracks, Tab gives the cursor for the buttons.", "P — пауза, колёсико листает треки, Tab — курсор для кнопок."),
  resume: say("Click the game to go on", "Нажмите на игру, чтобы продолжить"),
  silent: say("None of the recordings could be played.", "Ни одна запись не включилась."),
  loading: say("Loading…", "Загрузка…"),
  recorded: say("Recordings by akasymov", "Записи akasymov")
};
const STORE = "voxelRadio"; // { volume, shuffle }

const el = (tag, props = {}, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children.filter((c) => c != null)); return node; };
const clock = (seconds) => (Number.isFinite(seconds) ? `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}` : "0:00");
const saved = () => { try { return JSON.parse(localStorage.getItem(STORE)) ?? {}; } catch { return {}; } };
const probe = typeof Audio === "function" ? new Audio() : null;
const plays = (type) => !probe || !type || Boolean(probe.canPlayType(type)); // Ogg, say, on an old iPhone
// An empty picture for a missing cover: an <img> without a source shows the browser's broken-picture sign over the disc.
const NONE = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
// A cover from Yandex Music (a recording of a track of the playlist without its own) comes in sizes; the rows take a smaller one.
const smaller = (src) => src.replace(/\/(200x200|400x400)$/, "/100x100");

/**
 * radio(game, { link, local }) -> { show(), hide(), shown, records, setRecords(list, failed), start(), stop(), on, redraw() }
 * link: the playlist on Yandex Music; local(text): a name as the site's language writes it.
 */
export function radio(game, { link, local = (text) => text }) {
  const { audio } = game;
  const keep = saved();
  let tracks = [], loaded = false, failedList = false; // the owner's recordings, in the order of the room
  let order = [], at = -1; // the order of play (indices in tracks) and the place in it
  let on = false, paused = true, shown = false, broken = new Set(), shuffle = Boolean(keep.shuffle), volume = Number.isFinite(keep.volume) ? keep.volume : 0.8;
  let note = "", element = null, gain = null, pausedByTab = false, want = "";
  let freed = false; // Tab gave the cursor to the buttons (below)
  // The track that plays though the list no longer has it (the owner hid or deleted a recording meanwhile): it plays to its
  // end, and `at` then stands just before the next track that is still there (follow()).
  let held = null;
  const store = () => { try { localStorage.setItem(STORE, JSON.stringify({ volume, shuffle })); } catch { /* private mode */ } };
  const current = () => held ?? tracks[order[at]];
  // Before the list is replaced: the track that plays and the ones that were to come after it, for follow().
  const place = () => ({ was: current(), after: [...order.slice(at + 1), ...order.slice(0, at + 1)].map((i) => tracks[i]) });
  const playable = (track) => Boolean(track) && !broken.has(track.id) && plays(track.type);

  // ---- The panel in the room ----
  const button = (key, glyph, run) => {
    const b = el("button", { type: "button", className: `radio-key ${key}`, textContent: glyph });
    b.dataset.key = key; // its name in TEXT
    b.addEventListener("click", run);
    return b;
  };
  const anchor = (cls) => el("a", { className: cls, target: "_blank", rel: "noopener" });
  const cover = (cls) => { const img = el("img", { className: cls, alt: "", decoding: "async", referrerPolicy: "no-referrer", src: NONE }); img.addEventListener("error", () => { if (img.src !== NONE) { img.src = NONE; img.classList.add("blank"); } }); return img; };

  const panel = el("section", { className: "radio", hidden: true });
  const close = el("button", { type: "button", className: "radio-x" });
  close.addEventListener("click", () => { hide(); if (!game.isTouch) game.capturePointer?.(); });
  const head = el("header", {}, el("p", { className: "radio-room" }), close);
  const art = cover("radio-cover"), name = el("p", { className: "radio-title" }), who = el("p", { className: "radio-artist" });
  const now = el("div", { className: "radio-now" }, art, el("div", { className: "radio-what" }, name, who));
  const fill = el("span", { className: "radio-fill" }), bar = el("span", { className: "radio-bar" }, fill), from = el("span", { className: "radio-at" }), to = el("span", { className: "radio-len" });
  bar.addEventListener("click", (event) => { if (!element?.duration) return; const box = bar.getBoundingClientRect(); element.currentTime = element.duration * Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)); });
  const keys = {
    shuffle: button("shuffle", "⇄", () => setShuffle(!shuffle)),
    back: button("back", "⏮", () => step(-1)),
    play: button("play", "▶", () => toggle()),
    next: button("next", "⏭", () => step(1))
  };
  const loud = el("input", { type: "range", className: "radio-volume", min: "0", max: "1", step: "0.05", value: String(volume) });
  loud.addEventListener("input", () => { volume = Number(loud.value); level(); store(); });
  const time = el("div", { className: "radio-time" }, from, bar, to), controls = el("div", { className: "radio-keys" }, ...Object.values(keys), loud);
  // Before any recording: a word of what will be here.
  const empty = el("p", { className: "radio-empty" });
  const line = el("p", { className: "radio-note" });
  const list = el("ol", { className: "radio-list" });
  // The way to the playlist: the owner's playlist on Yandex Music, in a new tab.
  const yandex = anchor("radio-key radio-yandex");
  yandex.href = link;
  const credit = el("p", { className: "radio-credit" }), foot = el("footer", {}, credit);
  // On a phone everything under the head scrolls as one; the panel itself does not, so that its frame is not cut off.
  panel.append(head, el("div", { className: "radio-scroll" }, now, time, controls, empty, yandex, el("div", { className: "radio-body" }, line, list, foot)));
  document.body.append(panel);

  // ---- The small player outside ----
  const small = mini();
  function mini() {
    const small = el("aside", { className: "radio-mini", hidden: true });
    small.art = cover("radio-mini-cover");
    // The words are in a span of their own, which slides when they are longer than the line (slide() below).
    small.name = el("p", { className: "radio-mini-title" }, el("span"));
    small.who = el("p", { className: "radio-mini-artist" }, el("span"));
    small.play = button("play", "▶", () => toggle());
    small.next = button("next", "⏭", () => step(1));
    small.x = button("close", "", () => stop());
    small.append(small.art, el("div", { className: "radio-mini-what" }, small.name, small.who), small.play, small.next, small.x);
    document.body.append(small);
    return small;
  }

  // ---- Texts ----
  function words() {
    panel.setAttribute("aria-label", pick(TEXT.room));
    head.firstChild.textContent = `♪ ${pick(TEXT.room)}`;
    const label = (node, text) => { node.title = pick(text); node.setAttribute("aria-label", node.title); };
    for (const b of [...Object.values(keys), small.play, small.next, small.x]) label(b, b.dataset.key === "play" && on && !paused ? TEXT.pause : TEXT[b.dataset.key]);
    label(close, TEXT.hide);
    label(loud, TEXT.volume);
    yandex.textContent = `♫ ${pick(TEXT.yandex)}`;
    empty.textContent = pick(failedList ? TEXT.away : TEXT.empty);
    credit.textContent = pick(TEXT.recorded);
  }

  // ---- Drawing ----
  function redraw() {
    words();
    const track = current() ?? tracks.find(playable), none = !tracks.length;
    for (const img of [art, small.art]) {
      const src = track?.cover || "";
      // Only when it changes: a cover that failed to load stays blank (the error above) until another one comes.
      if (img.dataset.src !== src) { img.dataset.src = src; img.src = src || NONE; img.classList.toggle("blank", !src); }
    }
    name.textContent = small.name.firstChild.textContent = track ? local(track.title) : none && !loaded ? pick(TEXT.waiting) : "";
    who.textContent = small.who.firstChild.textContent = track ? local(track.artists) : "";
    // No recordings: no disc, no buttons, only the word and the way to Yandex Music; while they load, the disc says so.
    now.hidden = none && loaded;
    time.hidden = controls.hidden = none;
    empty.hidden = !(none && loaded);
    foot.hidden = none;
    for (const b of [keys.play, small.play]) { b.textContent = on && !paused ? "⏸" : "▶"; b.classList.toggle("on", on && !paused); }
    keys.shuffle.classList.toggle("on", shuffle);
    keys.shuffle.setAttribute("aria-pressed", String(shuffle));
    line.textContent = none ? "" : note || (on ? why() : "") || (game.isTouch ? "" : document.pointerLockElement ? pick(TEXT.tab) : freed ? pick(TEXT.resume) : "");
    line.hidden = !line.textContent;
    drawList();
    clockwork();
    small.hidden = !on || shown;
    slide();
    session();
  }
  // The small player has room for a few words only: a longer name slides to its end and back, slowly, with a rest at
  // each end, so that all of it can be read. Measured again only when the words or the width change.
  let slid = "";
  function slide() {
    if (small.hidden) return;
    const key = `${small.name.textContent}|${small.who.textContent}|${small.clientWidth}`;
    if (key === slid) return;
    slid = key;
    for (const line of [small.name, small.who]) {
      line.classList.remove("long");
      const over = line.scrollWidth - line.clientWidth;
      if (over < 3) continue;
      line.style.setProperty("--by", `${-over}px`);
      line.style.setProperty("--time", `${Math.max(5, 2 + over / 14).toFixed(1)}s`);
      line.classList.add("long");
    }
  }
  if (typeof ResizeObserver === "function") new ResizeObserver(() => slide()).observe(small);
  let listed = "";
  function drawList() {
    const playing = current()?.id ?? "", key = `${settings.lang}|${tracks.map((track) => `${track.id}${track.src}${playable(track) ? "" : "-"}`).join()}`;
    const fresh = key !== listed;
    if (fresh) {
      listed = key;
      list.replaceChildren(...tracks.map((track, i) => {
        // A small cover in every row, loaded when the row scrolls into sight.
        const thumb = cover("radio-row-cover");
        thumb.loading = "lazy";
        if (track.cover) thumb.src = smaller(track.cover); else thumb.classList.add("blank");
        const row = el("button", { type: "button", className: "radio-row" }, el("span", { className: "radio-n", textContent: String(i + 1) }), thumb,
          el("span", { className: "radio-row-name", textContent: local(track.artists ? `${track.title} — ${track.artists}` : track.title) }),
          track.ms && playable(track) ? el("span", { className: "radio-row-len", textContent: clock(track.ms / 1000) }) : null,
          playable(track) ? null : el("span", { className: "radio-none", textContent: pick(TEXT.cannot) }));
        row.disabled = !playable(track);
        // Where the panel is narrow, the word is left out (src/styles.css) and only this tooltip says it.
        if (row.disabled) row.title = pick(plays(track.type) ? TEXT.failed : TEXT.format);
        row.dataset.id = track.id;
        row.addEventListener("click", () => playTrack(i));
        return el("li", {}, row);
      }));
    }
    for (const row of list.querySelectorAll(".radio-row")) {
      const mine = row.dataset.id === playing;
      row.classList.toggle("now", mine);
      // Only where the list scrolls by itself: on a phone the whole panel scrolls, and the buttons would be scrolled away.
      if (mine && shown && !fresh && list.scrollHeight > list.clientHeight) {
        const top = row.offsetTop - list.offsetTop, bottom = top + row.offsetHeight;
        if (top < list.scrollTop) list.scrollTop = top;
        else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
      }
    }
  }
  function clockwork() {
    // As long as the file, known from the list until the file says.
    const track = current() ?? tracks.find(playable), known = on && Number.isFinite(element?.duration) && element.duration > 0;
    const done = element?.currentTime ?? 0, all = known ? element.duration : (track?.ms ?? 0) / 1000;
    fill.style.width = `${on && all ? Math.min(100, (done / all) * 100) : 0}%`;
    from.textContent = clock(on ? done : 0);
    to.textContent = clock(all);
  }

  // ---- The sound ----
  function prepare() {
    if (element) return;
    element = new Audio();
    element.crossOrigin = "anonymous"; // the graph below needs it; the files come from this site
    element.preload = "auto";
    element.addEventListener("ended", () => step(1, true));
    element.addEventListener("error", () => { if (!element.getAttribute("src")) return; const track = current(); if (track) broken.add(track.id); listed = ""; step(1, true); });
    element.addEventListener("timeupdate", clockwork);
    element.addEventListener("playing", () => { note = ""; redraw(); });
    element.addEventListener("waiting", () => { note = pick(TEXT.loading); line.textContent = note; line.hidden = false; });
    // Through the game's music channel when there is one: mute and volume of the game, and iPhones ignore an element's volume.
    const { context, musicGain } = audio;
    if (context && musicGain) {
      gain = context.createGain();
      context.createMediaElementSource(element).connect(gain).connect(musicGain);
    }
    level();
  }
  function level() {
    if (!element) return;
    if (gain) gain.gain.setTargetAtTime(volume, audio.context.currentTime, 0.05);
    else element.volume = audio.muted ? 0 : volume * settings.music;
  }
  // The game's music, a song of the note blocks and a disc keep quiet while this plays.
  function quietGame() {
    game.songs?.stop();
    audio.music.stopDisc?.();
    audio.music.hold(true);
  }
  function freeGame() {
    if (!audio.music.held) return;
    audio.music.hold(false);
    audio.music.wait?.(6);
  }
  function why() {
    if (audio.muted) return pick(TEXT.muted);
    if (settings.music === 0) return pick(TEXT.zero);
    return "";
  }
  function begin() {
    const track = current();
    if (!track) return;
    prepare();
    if (element.dataset.id !== `${track.id}${track.src}`) { element.dataset.id = `${track.id}${track.src}`; element.src = track.src; }
    paused = false;
    on = true;
    note = "";
    quietGame();
    audio.context?.state === "suspended" && !document.hidden && audio.context.resume?.().catch?.(() => {});
    element.play().catch((error) => {
      if (error?.name === "NotAllowedError") { paused = true; note = pick(TEXT.press); freeGame(); redraw(); }
    });
    redraw();
  }
  function reorder(keepCurrent = true) {
    const was = order[at];
    order = tracks.map((_, i) => i);
    if (shuffle) for (let i = order.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    at = keepCurrent && was != null ? order.indexOf(was) : -1;
    if (shuffle && at > 0) { order.splice(at, 1); order.unshift(was); at = 0; } // the one that plays stays, the rest follows in a new order
  }
  // To the next or the last recording that plays; auto: the last one has ended or failed.
  function step(by, auto = false) {
    if (!tracks.some(playable)) { if (on) { element?.pause(); paused = true; note = pick(TEXT.silent); freeGame(); redraw(); } return; }
    if (!order.length) reorder(false);
    if (!on && !auto && at < 0) { start(); return; }
    let i = held && by < 0 ? at + 1 : at; // from a track no longer listed, back is the one that was before it
    held = null;
    for (let n = 0; n < order.length; n += 1) { i = (i + by + order.length) % order.length; if (playable(tracks[order[i]])) break; }
    at = i;
    if (element) element.currentTime = 0;
    begin();
  }
  function playTrack(index) {
    if (!playable(tracks[index])) return;
    held = null;
    if (!order.length) reorder(false);
    at = order.indexOf(index);
    if (element) element.currentTime = 0;
    begin();
  }
  // asked: a press of ▶, which may turn the game's sound back on; the room starts it with asked = false, and not when muted.
  function start({ asked = true } = {}) {
    if (on && !paused) return;
    if (loaded && !tracks.length) { want = ""; redraw(); return; } // nothing of his yet: the panel says so
    if (!asked && (audio.muted || settings.music === 0)) { note = pick(TEXT.press); redraw(); return; }
    if (audio.muted) audio.setMuted(false); // whoever presses ▶ wants to hear it
    if (!order.length) reorder(false);
    if (!held && (at < 0 || !playable(current()))) { // a held track is paused, and ▶ goes on with it
      at = order.findIndex((i) => playable(tracks[i]));
      // Nothing to play yet: it starts when the list is here.
      if (at < 0) { want = loaded ? "" : asked ? "asked" : "room"; note = pick(loaded ? TEXT.silent : TEXT.waiting); redraw(); return; }
    }
    want = "";
    if (element && on && paused && element.dataset.id === `${current()?.id}${current()?.src}`) {
      paused = false; note = ""; quietGame();
      element.play().catch(() => { paused = true; note = pick(TEXT.press); freeGame(); redraw(); });
      redraw();
      return;
    }
    begin();
  }
  function pause() {
    if (!on || paused) return;
    paused = true;
    element?.pause();
    freeGame();
    redraw();
  }
  function toggle() { if (on && !paused) pause(); else start(); }
  // Off: the sound stops, the small player goes, the music of the site comes back.
  function stop() {
    if (!on) return;
    element?.pause();
    on = false;
    paused = true;
    note = "";
    if (held) { held = null; at = order.length ? (at + 1) % order.length : -1; } // ▶ then plays the next one still listed
    freeGame();
    redraw();
  }
  // The list has changed (the owner reordered, hid or added recordings): a new order, the track that plays kept in it. `then`
  // is place(), read BEFORE the list was replaced: read after, the old place would point into the new list, at another track.
  function follow({ was, after = [] } = {}) {
    const ids = tracks.map(({ id }) => id);
    held = null;
    order = ids.map((_, i) => i);
    at = was ? ids.indexOf(was.id) : -1;
    if (was && at < 0 && on) {
      // Gone from the list while it plays: it plays to its end, then the next of those after it that are still listed.
      held = was;
      const next = after.map(({ id }) => ids.indexOf(id)).find((i) => i >= 0);
      at = (next ?? 0) - 1;
    }
    if (shuffle) reorder(!held);
  }
  function setShuffle(value) {
    shuffle = value;
    store();
    reorder(true);
    redraw();
  }

  // ---- Showing the panel ----
  function show() {
    if (shown) return;
    shown = true;
    panel.hidden = false;
    small.hidden = true;
    listed = "";
    redraw();
    requestAnimationFrame(() => requestAnimationFrame(() => panel.classList.add("in")));
  }
  let gone = 0;
  function hide() {
    if (!shown) return;
    shown = false;
    if (want === "room") { want = ""; note = ""; }
    panel.classList.remove("in");
    clearTimeout(gone);
    gone = setTimeout(() => { if (!shown) panel.hidden = true; }, 600);
    redraw();
  }

  // ---- The rest of the page ----
  // Keys of the keyboard and of headphones, and the lock screen of a phone.
  function session() {
    const media = navigator.mediaSession, track = current();
    if (!media || typeof MediaMetadata === "undefined") return;
    try {
      media.metadata = on && track ? new MediaMetadata({ title: local(track.title), artist: local(track.artists), album: pick(TEXT.room), artwork: track.cover ? [{ src: track.cover, sizes: /\/200x200$/.test(track.cover) ? "200x200" : "400x400", type: "image/jpeg" }] : [] }) : null;
      media.playbackState = on ? (paused ? "paused" : "playing") : "none";
    } catch { /* an old browser */ }
  }
  if (navigator.mediaSession) {
    for (const [action, run] of [["play", () => start()], ["pause", () => pause()], ["nexttrack", () => step(1)], ["previoustrack", () => step(-1)], ["stop", () => stop()]]) {
      try { navigator.mediaSession.setActionHandler(action, () => { if (on) run(); }); } catch { /* not this one */ }
    }
  }
  // A hidden tab: the game stops its sound, and so does this; it goes on when the tab comes back.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { if (on && !paused) { pausedByTab = true; element?.pause(); } }
    else if (pausedByTab) { pausedByTab = false; if (on && !paused) element?.play().catch(() => {}); }
  });
  document.addEventListener("pointerlockchange", () => { if (document.pointerLockElement) freed = false; if (shown) redraw(); });
  // Tab frees the cursor for the buttons, of the panel or of the small player, without the game's menu, beside which the
  // panel would have little room. A click on the game takes the cursor back (src/main.js).
  // How to take it back is said in the panel, or over the hotbar when only the small player is there.
  // While others are on the island Tab held down lists them (src/features/company.js): then only a short press frees the
  // cursor, when the key goes up, and whoever looks at the list keeps the mouse.
  const BRIEF = 300; // ms
  let pressed = -Infinity;
  function free() {
    if (game.isTouch || !document.pointerLockElement || !(shown || on)) return;
    freed = true;
    game.releasePointer?.();
    if (!shown) game.gui?.actionBar?.(pick(TEXT.resume), true);
  }
  game.on?.("key", (code) => { if (code === "Tab") { if (game.multi?.count) pressed = performance.now(); else free(); } });
  window.addEventListener("keyup", ({ code }) => { if (code === "Tab") { if (performance.now() - pressed < BRIEF) free(); pressed = -Infinity; } });

  // P plays and pauses, wherever the visitor is, once the player has been on or is in sight; the panel's own list scrolls with
  // the wheel while it is shown (src/main.js asks game.wheel first).
  game.on?.("key", (code) => {
    if (code !== "KeyP" || !(shown || on)) return;
    toggle();
    if (!shown) game.gui?.actionBar?.(pick(paused ? TEXT.pause : TEXT.play), true);
  });
  game.wheel = (by) => {
    if (!shown || game.isTouch || list.scrollHeight <= list.clientHeight) return false;
    list.scrollBy({ top: by, behavior: "smooth" });
    return true;
  };

  // Called 20 times a second by the feature: whatever else starts to play is the visitor's wish, unless it is in the room.
  function tick(inRoom) {
    // On a phone held sideways a big title of the game (src/gui.js) runs through the small player's place: the player
    // waits until it has gone.
    if (game.isTouch && !small.hidden) small.classList.toggle("shy", innerWidth > innerHeight && Number(title?.style.opacity) > 0);
    if (freed && document.body.classList.contains("in-menu")) { freed = false; if (shown) redraw(); } // Esc after Tab: the menu says the rest
    if (!on || paused) return;
    if (game.songs?.current || audio.music.playing?.at) {
      if (inRoom) { game.songs?.stop(); audio.music.stopDisc?.(); } else { pause(); return; }
    }
    if (!audio.music.held) audio.music.hold(true);
    const reason = why();
    if (reason !== told) { told = reason; redraw(); } // the game's sound was turned off or on meanwhile
    if (!gain) level();
  }
  let told = "";
  const title = document.getElementById("big-title");

  words();
  return {
    get on() { return on; },
    get playing() { return on && !paused; },
    get shown() { return shown; },
    get records() { return tracks.length; }, // the owner's own recordings on the site
    // The recordings from /api/music, in the order of the room; null when they did not come (failed: the request failed).
    setRecords(next, failed = false) {
      if (!Array.isArray(next)) {
        if (failed && !loaded) { loaded = true; failedList = true; want = ""; note = ""; redraw(); }
        return;
      }
      const mine = next.map(({ id, title, artist, ms, cover, src, type }) => ({ id: `own-${id}`, title, artists: artist, ms, cover, src, type }));
      const changed = mine.map(({ id, src }) => `${id}${src}`).join() !== tracks.map(({ id, src }) => `${id}${src}`).join();
      const then = changed ? place() : null;
      // A replaced file (another version in its address) gets another try, though the old one did not play.
      for (const track of mine) if (broken.has(track.id) && !tracks.some((old) => old.id === track.id && old.src === track.src)) broken.delete(track.id);
      tracks = mine;
      loaded = true;
      failedList = false;
      if (changed) follow(then ?? {});
      if (!mine.length) { if (on) stop(); want = ""; note = ""; }
      listed = "";
      if (want && tracks.some(playable) && (want === "asked" || shown)) { note = ""; start({ asked: want === "asked" }); }
      redraw();
    },
    show, hide, start, stop, pause, tick, redraw, level
  };
}
