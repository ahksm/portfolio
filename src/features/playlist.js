// The music room under the south-eastern cherry (work/map/91-records.mjs). While the visitor is inside, the owner's Yandex Music
// playlist plays in Yandex's own player, and the music of the site, the jukeboxes and the note blocks are quiet. The boards read the
// playlist from /api/playlist (worker/playlist.js), which follows it on Yandex: a track the owner adds or takes out shows up here
// within minutes. The sound is only ever Yandex's player: nothing is downloaded or played by the site itself.
//
// Without a Yandex Plus account Yandex plays half a minute of a track and then offers Plus. Browsers let the player start by itself
// only after the visitor has clicked somewhere on the page, and Yandex's player does not always start even then, so the panel
// says what to press when it stays silent.
import { pick } from "../lang.js";
import { portfolio } from "../portfolio.js";
import { RECORDS } from "../places.js";
import { onChange, settings } from "../settings.js";

const LINK = portfolio.links.music;
const UUID = /\/playlists\/([\w.-]+)/.exec(LINK ?? "")?.[1];
// The address of Yandex's embed code for a playlist; theme=rzt is its dark look, lang its language (by default that of Yandex's
// own settings, Russian), autoplay=1 starts it when the browser allows.
const PLAYER = (autoplay) => `https://music.yandex.ru/iframe/playlists/${UUID}?theme=rzt&lang=${settings.lang === "ru" ? "ru" : "en"}${autoplay ? "&autoplay=1" : ""}`;
const RENEW = 3 * 60 * 1000; // how often the boards ask again while somebody is inside
const NEAR = 24; // blocks from the room at which the boards are filled
const PAGE = 12; // tracks on the wall at a time
const TURN = 12; // seconds before the wall turns to the next tracks by itself

const say = (en, ru) => ({ en, ru });
const TEXT = {
  sign: say("Music", "Музыка"),
  name: say("My Favorites", "Мне нравится"), // the playlist's own name is Russian; this is what Yandex calls it in English
  service: say("Yandex Music", "Яндекс Музыка"),
  open: say("Open the playlist in Yandex Music", "Открыть плейлист в Яндекс Музыке"),
  time: say("%h h %m min of music", "%h ч %m мин музыки"),
  room: say("Music Room", "Музыкальная комната"),
  page: say("Tracks %a–%b of %n", "Треки %a–%b из %n"),
  next: say("Next tracks", "Листать треки"),
  waiting: say("The list is on its way…", "Список загружается…"),
  away: say("The list did not load, the player has it", "Список не загрузился, он есть в плеере"),
  silent: say("Silent? Press Esc, then ▶ in the player.", "Не играет? Нажмите Esc, затем ▶ в плеере."),
  silentTouch: say("Silent? Press ▶ in the player.", "Не играет? Нажмите ▶ в плеере."),
  quiet: say("The game's sound is off. Press ▶ to listen.", "Звук игры выключен. Чтобы слушать, нажмите ▶."),
  use: say("Use the player", "К плееру"),
  again: say("Play the playlist", "Включить плейлист"),
  close: say("Close the player", "Закрыть плеер")
};

// The English site writes Russian names in Latin letters.
const LATIN = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya", і: "i", ї: "yi", є: "ye", ґ: "g", ў: "o'", қ: "q", ғ: "g'", ҳ: "h" };
const CYRILLIC = /[\u0400-\u04ff]/;
const latin = (text) => text.replace(/[\u0400-\u04ff]/g, (c) => { const low = c.toLowerCase(), l = LATIN[low] ?? ""; return c === low ? l : l.charAt(0).toUpperCase() + l.slice(1); });
const local = (text) => (settings.lang === "ru" ? text : latin(text));

// Lines of the wall are cut to what the board holds, measured in the pixels of the game's font.
const ruler = document.createElement("canvas").getContext("2d");
function fit(text, most) {
  ruler.font = "8px Minecraft";
  if (ruler.measureText(text).width <= most) return text;
  let cut = text;
  while (cut.length > 1 && ruler.measureText(`${cut}…`).width > most) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

export function playlist(game) {
  const { audio, gui, interact, particles, player } = game;
  if (!UUID) return;
  const [[x0, y0, z0], [x1, y1, z1]] = RECORDS.box;
  const long = (ms) => { const minutes = Math.round(ms / 60000); return pick(TEXT.time).replace("%h", Math.floor(minutes / 60)).replace("%m", minutes % 60); };

  // ---- The list, from the Worker ----
  let list = null, failed = false, asked = 0, page = 0, turned = 0;
  async function load() {
    asked = Date.now();
    try {
      const response = await fetch("/api/playlist");
      if (!response.ok) throw new Error(`status ${response.status}`);
      const next = await response.json();
      if (!Array.isArray(next.tracks)) throw new Error("no tracks");
      const changed = !list || next.revision !== list.revision || next.tracks.map(({ id }) => id).join() !== list.tracks.map(({ id }) => id).join();
      list = next; failed = false;
      if (page * PAGE >= list.tracks.length) page = 0;
      if (changed) redraw();
    } catch {
      failed = !list;
      if (failed) redraw();
    }
  }

  // ---- The boards ----
  const title = () => {
    const own = list?.title || TEXT.name.ru;
    return settings.lang === "ru" || !CYRILLIC.test(own) ? own : pick(TEXT.name);
  };
  const boards = [
    game.signs?.write({ ...RECORDS.sign, pad: 0.08, lines: () => [{ text: pick(TEXT.sign), color: "#ffe27a" }] }),
    game.signs?.write({ ...RECORDS.name, pad: 0.12, lines: () => [
      { text: title(), size: 2, color: "#ffe27a", grow: true },
      // How long, not how many: Yandex's player counts a track or two that its public list leaves out (122 against 123).
      { text: list ? long(list.ms) : pick(TEXT.service), color: "#ffffff" },
      { text: pick(TEXT.open), color: "#8fd8ff" }
    ] }),
    game.signs?.write({ ...RECORDS.tracks, pad: 0.12, lines: () => {
      if (!list?.tracks.length) return [{ text: pick(failed ? TEXT.away : TEXT.waiting), color: "#b8c4d8" }];
      const from = page * PAGE, shown = list.tracks.slice(from, from + PAGE);
      return [
        { text: pick(TEXT.page).replace("%a", from + 1).replace("%b", from + shown.length).replace("%n", list.tracks.length), size: 1.2, color: "#ffe27a", gap: 3 },
        ...shown.map(({ title: name, artists }, i) => ({ text: fit(local(artists ? `${name} — ${artists}` : name), 232), color: i % 2 ? "#d8e0ee" : "#ffffff" })),
        ...Array(PAGE - shown.length).fill({ text: " " }) // the last page keeps the size of the others
      ];
    } })
  ].filter(Boolean);
  function redraw() { for (const board of boards) board.redraw(); }
  function turn(by = 1) {
    if (!list?.tracks.length) return;
    page = (page + by) % Math.ceil(list.tracks.length / PAGE);
    turned = 0;
    boards[2]?.redraw();
  }

  const nameAt = [RECORDS.name.at[0] + 0.1, RECORDS.name.at[1], RECORDS.name.at[2]], tracksAt = [RECORDS.tracks.at[0] - 0.1, RECORDS.tracks.at[1], RECORDS.tracks.at[2]];
  interact.addTarget({ at: nameAt, size: [0.3, RECORDS.name.height, RECORDS.name.width], reach: 9, label: () => pick(TEXT.open), use() {
    audio.play("page", { at: nameAt });
    gui.openLink(LINK);
  } });
  interact.addTarget({ at: tracksAt, size: [0.3, RECORDS.tracks.height, RECORDS.tracks.width], reach: 9, label: () => pick(TEXT.next), use() {
    audio.play("page", { at: tracksAt });
    turn();
    turned = -2 * TURN; // a visitor who turns the page reads; the wall waits longer
  } });

  // ---- The player: a panel at the side of the screen with Yandex's own player in it ----
  let panel = null, frame = null, line = null, playing = false, closed = false, autoplay = false, gone = 0;
  const quiet = () => audio.muted || settings.music === 0;
  function build() {
    panel = document.createElement("section");
    panel.className = "playlist-panel";
    panel.hidden = true;
    const head = document.createElement("header"), name = document.createElement("p"), close = document.createElement("button");
    name.className = "playlist-name";
    close.type = "button"; close.className = "playlist-close";
    close.addEventListener("click", () => { closed = true; stop(); if (!game.isTouch) game.capturePointer(); });
    head.append(name, close);
    line = document.createElement("p");
    line.className = "playlist-line";
    panel.append(head, line);
    document.body.append(panel);
  }
  function hint() {
    if (!panel) return;
    panel.setAttribute("aria-label", pick(TEXT.service));
    panel.querySelector(".playlist-name").textContent = `♪ ${pick(TEXT.room)}`; // the player itself names the playlist
    panel.querySelector(".playlist-close").setAttribute("aria-label", pick(TEXT.close));
    panel.querySelector(".playlist-close").title = pick(TEXT.close);
    line.textContent = pick(!autoplay ? TEXT.quiet : game.isTouch ? TEXT.silentTouch : TEXT.silent);
  }
  function play() {
    if (playing) return;
    if (!panel) build();
    clearTimeout(gone);
    playing = true;
    autoplay = !quiet();
    // The game's own music fades out, a song of the note blocks or a disc in a jukebox stops.
    game.songs?.stop();
    audio.music.stopDisc?.();
    audio.music.hold(true);
    if (!frame) {
      frame = document.createElement("iframe");
      frame.className = "playlist-player";
      frame.allow = "autoplay; clipboard-write; encrypted-media";
      frame.title = pick(TEXT.service);
      frame.src = PLAYER(autoplay);
      panel.insertBefore(frame, line);
    }
    hint();
    panel.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => panel.classList.add("in")));
  }
  // Slides away; the player goes with it, which is what stops the sound. The music of the site comes back a little later.
  function stop() {
    if (!playing) return;
    playing = false;
    panel.classList.remove("in");
    clearTimeout(gone);
    gone = setTimeout(() => { frame?.remove(); frame = null; panel.hidden = true; }, 700);
    audio.music.hold(false);
    audio.music.wait?.(4);
  }

  // The record player: the cursor for the panel, or the panel back after it was closed.
  interact.addBlock(...RECORDS.turntable, { label: () => pick(playing ? TEXT.use : TEXT.again), use() {
    audio.play("block.wooden_button.click_on", { at: RECORDS.turntable, volume: 0.5 });
    if (!playing) { closed = false; play(); return; }
    if (!game.isTouch) game.releasePointer();
    panel.classList.remove("look"); void panel.offsetWidth; panel.classList.add("look");
  } });

  // ---- Who is inside ----
  const inside = () => {
    const { x, y, z } = player.pos;
    return x > x0 + 0.5 && x < x1 - 0.5 && z > z0 + 0.5 && z < z1 - 0.5 && y > y0 && y < y1;
  };
  let ticks = 0, here = false;
  game.onTick(() => {
    ticks += 1;
    const now = !gui.atTitle && inside();
    if (now !== here) { here = now; if (here) { if (!closed) play(); } else { closed = false; stop(); } }
    if (here && (!asked || Date.now() - asked > RENEW)) load();
    else if (!asked && ticks % 20 === 0 && player.pos.distanceTo({ x: (x0 + x1) / 2, y: y0, z: (z0 + z1) / 2 }) < NEAR) load();
    if (!playing) return;
    // Nothing else plays here: whatever starts by itself (a villager's song, a holiday tune) is stopped.
    if (game.songs?.current) game.songs.stop();
    if (!audio.music.held) audio.music.hold(true);
    // Sound off while it plays: the player is loaded again without starting.
    if (autoplay && quiet() && frame) { autoplay = false; frame.src = PLAYER(false); hint(); }
    if (ticks % 24 === 0) particles?.burst("note", [RECORDS.turntable[0], RECORDS.turntable[1] + 0.8, RECORDS.turntable[2]], { color: [Math.random(), 0.6, 1 - Math.random() * 0.5] });
    if (list && (turned += 1 / 20) > TURN) turn();
  });
  game.on("left", () => { here = false; closed = false; stop(); });
  onChange("lang", () => {
    redraw(); hint();
    if (frame) frame.src = PLAYER(autoplay); // the player speaks the language of the site
  });
}
