// The player of the music room (src/features/playlist.js): the owner's Yandex Music playlist as 30-second previews from Apple
// and Deezer (worker/previews.js), in a panel of the game's own look. It lives outside the room: started there, it goes on
// when the visitor walks away, as a small player in the lower right corner, until it is closed.
//
// The sound goes through the game's music channel (src/audio.js), so the game's mute and its music volume apply, and the
// music of the site keeps quiet while it plays. A browser lets it start only after a click on the page; the title screen's
// Play is one. Tracks without a preview are listed and skipped.
//
// When the owner has uploaded recordings of his own (/admin/music, worker/music.js), they come first, in full, on a tab of
// their own («Мои записи»), and the playlist is the second tab. Next and shuffle stay within the tab that plays.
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
  seconds: say("30 seconds", "30 секунд"),
  full: say("Listen in full on Yandex Music", "Слушать целиком в Яндекс Музыке"),
  playlist: say("The whole playlist on Yandex Music", "Весь плейлист в Яндекс Музыке"),
  yandex: say("Listen on Yandex Music", "Слушать в Яндекс Музыке"),
  credit: say("Previews:", "Фрагменты:"),
  none: say("no preview", "нет фрагмента"),
  // A recording of the owner's own that does not play: its kind of file in this browser (Ogg on an old iPhone), or it did not
  // load (taken off the site while the visitor's list was older, or the network). The word in the row is short, so that the
  // name stays; why is in the row's tooltip.
  cannot: say("won't play", "не играет"),
  format: say("This browser does not play this kind of file.", "Этот браузер не играет такой файл."),
  failed: say("It could not be played.", "Не удалось включить."),
  list: say("Tracks", "Треки"),
  waiting: say("The list is on its way…", "Список загружается…"),
  away: say("The list did not load. It is on Yandex Music.", "Список не загрузился. Он есть в Яндекс Музыке."),
  muted: say("The game's sound is off. ▶ turns it on.", "Звук игры выключен. ▶ включит его."),
  zero: say("Music volume is at 0 in Options.", "Громкость музыки в настройках на нуле."),
  press: say("Press ▶ to listen.", "Нажмите ▶, чтобы слушать."),
  tab: say("Press Tab to use the buttons.", "Чтобы нажимать кнопки, нажмите Tab."),
  resume: say("Click the game to go on", "Нажмите на игру, чтобы продолжить"),
  silent: say("No previews could be played.", "Фрагменты не загрузились."),
  loading: say("Loading…", "Загрузка…"),
  tabs: { records: say("My recordings", "Мои записи"), playlist: say("Playlist", "Плейлист") },
  recorded: say("Recordings by akasymov", "Записи akasymov")
};
const STORE = "voxelRadio"; // { volume, shuffle }
const CREDITS = [["Apple Music", "https://music.apple.com/"], ["Deezer", "https://www.deezer.com/"]];

const el = (tag, props = {}, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children.filter((c) => c != null)); return node; };
const clock = (seconds) => (Number.isFinite(seconds) ? `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}` : "0:00");
const saved = () => { try { return JSON.parse(localStorage.getItem(STORE)) ?? {}; } catch { return {}; } };
// Apple's previews are AAC, Deezer's MP3; a browser that cannot play one skips those tracks instead of failing on each.
const probe = typeof Audio === "function" ? new Audio() : null;
const can = { itunes: Boolean(probe?.canPlayType('audio/mp4; codecs="mp4a.40.2"')), deezer: Boolean(probe?.canPlayType("audio/mpeg")) };
const plays = (type) => !probe || !type || Boolean(probe.canPlayType(type)); // the owner's recordings: Ogg, say, on an old iPhone
// An empty picture for a missing cover: an <img> without a source shows the browser's broken-picture sign over the disc.
const NONE = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

/**
 * radio(game, { link, local }) -> { show(), hide(), shown, records, setList(list, sounds, failed), setRecords(list), start(), stop(), on, redraw() }
 * link: the playlist on Yandex Music; local(text): a name as the site's language writes it.
 */
export function radio(game, { link, local = (text) => text }) {
  const { audio } = game;
  const site = (() => { try { return new URL(link).origin; } catch { return "https://music.yandex.ru"; } })();
  const keep = saved();
  // The two tabs: the owner's recordings and the playlist. `playing` is the tab whose tracks `order` and `at` count, `view` the
  // one the list shows.
  const lists = { records: [], playlist: [] };
  let playing = "playlist", view = "playlist", sounds = {}, failedList = false;
  let order = [], at = -1; // the order of play (indices in lists[playing]) and the place in it
  let on = false, paused = true, shown = false, broken = new Set(), shuffle = Boolean(keep.shuffle), volume = Number.isFinite(keep.volume) ? keep.volume : 0.8;
  let note = "", element = null, gain = null, pausedByTab = false, want = "";
  let freed = false; // Tab gave the cursor to the buttons (below)
  // The track that plays though its list no longer has it (the owner hid or deleted a recording meanwhile): it plays to its
  // end, and `at` then stands just before the next track that is still there (follow()).
  let held = null;
  const store = () => { try { localStorage.setItem(STORE, JSON.stringify({ volume, shuffle })); } catch { /* private mode */ } };
  const tracks = () => lists[playing];
  const current = () => held ?? tracks()[order[at]];
  // Before a list is replaced: the track that plays and the ones that were to come after it, for follow().
  const place = () => ({ was: current(), after: [...order.slice(at + 1), ...order.slice(0, at + 1)].map((i) => tracks()[i]) });
  const playable = (track) => Boolean(track) && !broken.has(track.id) && (track.src ? plays(track.type) : Boolean(sounds[track.id] && can[sounds[track.id].from]));
  const source = (track) => track.src ?? (sounds[track.id].from === "itunes" ? sounds[track.id].url : `/api/playlist/preview/${encodeURIComponent(track.id)}`);
  const trackLink = (track) => (track.album ? `${site}/album/${encodeURIComponent(track.album)}/track/${encodeURIComponent(track.id)}` : link);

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
  const full = anchor("radio-full"), length = el("span", { className: "radio-seconds" });
  const now = el("div", { className: "radio-now" }, art, el("div", { className: "radio-what" }, name, who));
  const links = el("p", { className: "radio-links" }, length, " · ", full);
  const fill = el("span", { className: "radio-fill" }), bar = el("span", { className: "radio-bar" }, fill), from = el("span", { className: "radio-at" }), to = el("span", { className: "radio-len" });
  bar.addEventListener("click", (event) => { if (!element?.duration) return; const box = bar.getBoundingClientRect(); element.currentTime = element.duration * Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)); });
  const keys = {
    shuffle: button("shuffle", "⇄", () => setShuffle(!shuffle)),
    back: button("back", "⏮", () => step(-1)),
    play: button("play", "▶", () => toggle()),
    next: button("next", "⏭", () => step(1))
  };
  // The tabs, only when there are recordings of the owner's own; otherwise the panel is the playlist's alone.
  const tab = (name) => {
    const b = el("button", { type: "button", className: "radio-tab" });
    b.dataset.tab = name;
    b.setAttribute("role", "tab");
    b.addEventListener("click", () => setView(name));
    return b;
  };
  const tabs = el("div", { className: "radio-tabs", role: "tablist", hidden: true }, tab("records"), tab("playlist"));
  const loud = el("input", { type: "range", className: "radio-volume", min: "0", max: "1", step: "0.05", value: String(volume) });
  loud.addEventListener("input", () => { volume = Number(loud.value); level(); store(); });
  const line = el("p", { className: "radio-note" });
  const list = el("ol", { className: "radio-list" });
  const playlistLink = anchor("radio-playlist");
  playlistLink.href = link;
  // The way to the whole thing: the owner's playlist on Yandex Music, in a new tab.
  const yandex = anchor("radio-key radio-yandex");
  yandex.href = link;
  const credit = el("p", { className: "radio-credit" });
  // On a phone everything under the head scrolls as one; the panel itself does not, so that its frame is not cut off.
  panel.append(head, el("div", { className: "radio-scroll" }, now, el("div", { className: "radio-time" }, from, bar, to),
    el("div", { className: "radio-keys" }, ...Object.values(keys), loud), tabs, yandex, el("div", { className: "radio-body" }, links, line, list, el("footer", {}, playlistLink, credit))));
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
    length.textContent = pick(TEXT.seconds);
    full.textContent = pick(TEXT.full);
    playlistLink.textContent = pick(TEXT.playlist);
    yandex.textContent = `♫ ${pick(TEXT.yandex)}`;
    for (const b of tabs.children) b.textContent = pick(TEXT.tabs[b.dataset.tab]);
    // Under the list: whose the sound is, for the tab that is shown.
    if (view === "records") credit.textContent = pick(TEXT.recorded);
    else credit.replaceChildren(`${pick(TEXT.credit)} `, ...CREDITS.flatMap(([label, href], i) => [i ? ", " : "", Object.assign(anchor(""), { href, textContent: label })]));
  }

  // ---- Drawing ----
  function redraw() {
    words();
    const track = current() ?? lists[view].find(playable);
    for (const img of [art, small.art]) {
      const src = track?.cover || "";
      // Only when it changes: a cover that failed to load stays blank (the error above) until another one comes.
      if (img.dataset.src !== src) { img.dataset.src = src; img.src = src || NONE; img.classList.toggle("blank", !src); }
    }
    name.textContent = small.name.firstChild.textContent = track ? local(track.title) : pick(failedList ? TEXT.away : TEXT.waiting);
    who.textContent = small.who.firstChild.textContent = track ? local(track.artists) : "";
    full.href = track ? trackLink(track) : link;
    links.hidden = !track || Boolean(track.src); // a recording plays whole: no "30 seconds", no way to Yandex
    tabs.hidden = !lists.records.length;
    for (const b of tabs.children) { const mine = b.dataset.tab === view; b.classList.toggle("on", mine); b.setAttribute("aria-selected", String(mine)); }
    yandex.hidden = playlistLink.hidden = view === "records";
    for (const b of [keys.play, small.play]) { b.textContent = on && !paused ? "⏸" : "▶"; b.classList.toggle("on", on && !paused); }
    keys.shuffle.classList.toggle("on", shuffle);
    keys.shuffle.setAttribute("aria-pressed", String(shuffle));
    line.textContent = note || (on ? why() : "") || (game.isTouch ? "" : document.pointerLockElement ? pick(TEXT.tab) : freed ? pick(TEXT.resume) : "");
    line.hidden = !line.textContent;
    drawList();
    time();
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
  let listed = "", listedTab = "";
  function drawList() {
    const items = lists[view], now = current()?.id ?? "", key = `${settings.lang}|${view}:${items.map((track) => `${track.id}${playable(track) ? "" : "-"}`).join()}|${now}`;
    if (key === listed) return;
    const fresh = key.split("|")[1] !== listed.split("|")[1] || key.split("|")[0] !== listed.split("|")[0];
    listed = key;
    if (fresh) {
      const tab = view;
      if (tab !== listedTab) { listedTab = tab; list.scrollTop = 0; } // another tab starts at its top
      list.replaceChildren(...items.map((track, i) => {
        // A small cover in every row, loaded when the row scrolls into sight (100x100 is Yandex's smaller size of the same picture).
        const thumb = cover("radio-row-cover");
        thumb.loading = "lazy";
        if (track.cover) thumb.src = track.cover.replace("/200x200", "/100x100"); else thumb.classList.add("blank");
        const row = el("button", { type: "button", className: "radio-row" }, el("span", { className: "radio-n", textContent: String(i + 1) }), thumb,
          el("span", { className: "radio-row-name", textContent: local(track.artists ? `${track.title} — ${track.artists}` : track.title) }),
          track.src && track.ms && playable(track) ? el("span", { className: "radio-row-len", textContent: clock(track.ms / 1000) }) : null,
          playable(track) ? null : el("span", { className: "radio-none", textContent: pick(track.src ? TEXT.cannot : TEXT.none) }));
        row.disabled = !playable(track);
        // Where the panel is narrow, the word is left out (src/styles.css) and only this tooltip says it.
        if (row.disabled) row.title = pick(!track.src ? TEXT.none : plays(track.type) ? TEXT.failed : TEXT.format);
        row.dataset.id = track.id;
        row.addEventListener("click", () => playTrack(tab, i));
        return el("li", {}, row);
      }));
    }
    for (const row of list.querySelectorAll(".radio-row")) {
      const mine = row.dataset.id === now;
      row.classList.toggle("now", mine);
      // Only where the list scrolls by itself: on a phone the whole panel scrolls, and the buttons would be scrolled away.
      if (mine && shown && !fresh && list.scrollHeight > list.clientHeight) {
        const top = row.offsetTop - list.offsetTop, bottom = top + row.offsetHeight;
        if (top < list.scrollTop) list.scrollTop = top;
        else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
      }
    }
  }
  function time() {
    // A preview is half a minute; a recording as long as its file, known from the list until the file says.
    const track = current() ?? lists[view].find(playable), known = on && Number.isFinite(element?.duration) && element.duration > 0;
    const done = element?.currentTime ?? 0, all = known ? element.duration : track?.src ? track.ms / 1000 : 30;
    fill.style.width = `${on && all ? Math.min(100, (done / all) * 100) : 0}%`;
    from.textContent = clock(on ? done : 0);
    to.textContent = clock(all);
  }

  // ---- The sound ----
  function prepare() {
    if (element) return;
    element = new Audio();
    element.crossOrigin = "anonymous"; // Apple and Deezer allow it, and the graph below needs it
    element.preload = "auto";
    element.addEventListener("ended", () => step(1, true));
    element.addEventListener("error", () => { if (!element.getAttribute("src")) return; const track = current(); if (track) broken.add(track.id); listed = ""; step(1, true); });
    element.addEventListener("timeupdate", time);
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
    if (element.dataset.id !== track.id) { element.dataset.id = track.id; element.src = source(track); }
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
    order = tracks().map((_, i) => i);
    if (shuffle) for (let i = order.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    at = keepCurrent && was != null ? order.indexOf(was) : -1;
    if (shuffle && at > 0) { order.splice(at, 1); order.unshift(was); at = 0; } // the one that plays stays, the rest follows in a new order
  }
  // To the next or the last track that has a preview; auto: the last one has ended or failed.
  function step(by, auto = false) {
    if (!tracks().some(playable)) { if (on) { element?.pause(); paused = true; note = pick(TEXT.silent); freeGame(); redraw(); } return; }
    if (!order.length) reorder(false);
    if (!on && !auto && at < 0) { start(); return; }
    let i = held && by < 0 ? at + 1 : at; // from a track no longer listed, back is the one that was before it
    held = null;
    for (let n = 0; n < order.length; n += 1) { i = (i + by + order.length) % order.length; if (playable(tracks()[order[i]])) break; }
    at = i;
    if (element) element.currentTime = 0;
    begin();
  }
  // To another tab: its own order, from nowhere.
  function playFrom(tab) {
    if (tab === playing) return;
    playing = tab;
    order = [];
    at = -1;
    held = null;
  }
  function playTrack(tab, index) {
    if (!playable(lists[tab][index])) return;
    playFrom(tab);
    held = null;
    if (!order.length) reorder(false);
    at = order.indexOf(index);
    if (element) element.currentTime = 0;
    begin();
  }
  // asked: a press of ▶, which may turn the game's sound back on; the room starts it with asked = false, and not when muted.
  function start({ asked = true } = {}) {
    if (on && !paused) return;
    if (!asked && (audio.muted || settings.music === 0)) { note = pick(TEXT.press); redraw(); return; }
    if (audio.muted) audio.setMuted(false); // whoever presses ▶ wants to hear it
    if (!on) playFrom(view); // stopped: ▶ plays the tab that is shown; paused: it goes on where it was
    if (!order.length) reorder(false);
    if (!held && (at < 0 || !playable(current()))) { // a held track is paused, and ▶ goes on with it
      at = order.findIndex((i) => playable(tracks()[i]));
      // Nothing to play yet: it starts when the list and its previews are here.
      if (at < 0) { want = asked ? "asked" : "room"; note = pick(TEXT.waiting); redraw(); return; }
    }
    want = "";
    if (element && on && paused && element.dataset.id === current()?.id) {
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
  // The list of the tab that plays has changed (the owner reordered, hid or added recordings; the playlist changed): a new
  // order, the track that plays kept in it. `then` is place(), read BEFORE the list was replaced: read after, the old place
  // would point into the new list, at another track.
  function follow({ was, after = [] } = {}) {
    const ids = tracks().map(({ id }) => id);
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
  function setView(tab) {
    if (tab === view || !lists[tab].length) return;
    view = tab;
    redraw();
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
      media.metadata = on && track ? new MediaMetadata({ title: local(track.title), artist: local(track.artists), album: pick(TEXT.room), artwork: track.cover ? [{ src: track.cover, sizes: track.src ? "400x400" : "200x200", type: "image/jpeg" }] : [] }) : null;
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
  game.on?.("key", (code) => {
    if (code !== "Tab" || game.isTouch || !document.pointerLockElement || !(shown || on)) return;
    freed = true;
    game.releasePointer?.();
    if (!shown) game.gui?.actionBar?.(pick(TEXT.resume), true);
  });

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
    get records() { return lists.records.length; }, // the owner's own recordings on the site
    setList(next, previews, failed = false) {
      const changed = next && next.map(({ id }) => id).join() !== lists.playlist.map(({ id }) => id).join();
      const then = changed && playing === "playlist" ? place() : null;
      if (next) lists.playlist = next;
      if (previews) sounds = previews;
      failedList = failed && !lists.playlist.length;
      if (then) follow(then);
      listed = "";
      if (want && tracks().some(playable) && (want === "asked" || shown)) { note = ""; start({ asked: want === "asked" }); }
      else if (want && tracks().length && sounds && !tracks().some(playable) && previews) { want = ""; note = pick(TEXT.silent); }
      redraw();
    },
    // The owner's recordings from /api/music, before setList. The first time there are some, and nothing plays yet, their tab
    // is the one shown and played; none left: the panel is the playlist's again.
    setRecords(next) {
      if (!Array.isArray(next)) return;
      const had = lists.records.length, mine = next.map(({ id, title, artist, ms, cover, src, type }) => ({ id: `own-${id}`, title, artists: artist, ms, cover, src, type }));
      const changed = mine.map(({ id, src }) => `${id}${src}`).join() !== lists.records.map(({ id, src }) => `${id}${src}`).join();
      const then = changed && playing === "records" ? place() : null;
      // A replaced file (another version in its address) gets another try, though the old one did not play.
      for (const track of mine) if (broken.has(track.id) && !lists.records.some((old) => old.id === track.id && old.src === track.src)) broken.delete(track.id);
      lists.records = mine;
      if (!mine.length) {
        if (playing === "records") { stop(); playFrom("playlist"); }
        view = "playlist";
      } else if (!had && !on) { view = "records"; playFrom("records"); }
      if (changed && playing === "records") follow(then ?? {});
      listed = "";
    },
    show, hide, start, stop, pause, tick, redraw, level
  };
}
