// The music room under the south-eastern cherry (work/map/91-records.mjs). Two boards show the owner's Yandex Music playlist,
// read from /api/playlist (worker/playlist.js), which follows it on Yandex: a track the owner adds or takes out shows up here
// within minutes. Inside, the player of src/radio.js slides out and plays his own recordings in full (/api/music,
// worker/music.js), in the order of that playlist; the playlist itself is a button away, on Yandex Music. The player goes on
// when the visitor leaves the room, as a small one in the lower right corner.
import { pick } from "../lang.js";
import { portfolio } from "../portfolio.js";
import { RECORDS } from "../places.js";
import { radio } from "../radio.js";
import { onChange, settings } from "../settings.js";

const LINK = portfolio.links.music;
const UUID = /\/playlists\/([\w.-]+)/.exec(LINK ?? "")?.[1];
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
  away: say("The list did not load", "Список не загрузился"),
  use: say("Use the player", "К плееру"),
  player: say("Open the player", "Открыть плеер"), // before there are recordings: the panel says where the playlist is
  music: say("Play the music", "Включить музыку"),
  keys: say("P: pause · wheel: tracks · Tab: cursor for the player", "P — пауза · колёсико — треки · Tab — курсор для плеера")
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

  // ---- The list for the boards and the owner's recordings for the player, from the Worker; the list the build took when it does not answer (and on npm start) ----
  let list = null, failed = false, asked = 0, page = 0, turned = 0;
  const json = async (...addresses) => {
    for (const address of addresses) {
      try { const response = await fetch(address); if (response.ok) return await response.json(); } catch { /* the next one */ }
    }
    return null;
  };
  async function load() {
    asked = Date.now();
    const [next, mine] = await Promise.all([json("/api/playlist", "./assets/playlist.json"), json("/api/music")]);
    if (Array.isArray(next?.tracks)) {
      const changed = !list || next.revision !== list.revision || next.tracks.map(({ id }) => id).join() !== list.tracks.map(({ id }) => id).join();
      list = next; failed = false;
      if (page * PAGE >= list.tracks.length) page = 0;
      if (changed) redraw();
    } else if (!list) { failed = true; redraw(); }
    sound.setRecords(Array.isArray(mine) ? mine : null, !Array.isArray(mine)); // they do not come on npm start, where no Worker answers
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

  // ---- The player (src/radio.js): the panel slides in while the visitor is inside; the sound goes on outside ----
  const sound = radio(game, { link: LINK, local });
  game.recordings = () => sound.records; // what the residents may say of the room (src/features/where.js)

  // The record player: the panel back after it was hidden, or the cursor for its buttons.
  interact.addBlock(...RECORDS.turntable, { label: () => pick(sound.shown ? TEXT.use : sound.records ? TEXT.music : TEXT.player), use() {
    audio.play("block.wooden_button.click_on", { at: RECORDS.turntable, volume: 0.5 });
    if (!sound.shown) { sound.show(); if (!sound.playing && sound.records) sound.start(); return; }
    if (!game.isTouch) game.releasePointer();
  } });

  // ---- Who is inside ----
  const inside = () => {
    const { x, y, z } = player.pos;
    return x > x0 + 0.5 && x < x1 - 0.5 && z > z0 + 0.5 && z < z1 - 0.5 && y > y0 && y < y1;
  };
  let ticks = 0, here = false, stopped = false; // stopped: the visitor paused it in the room
  game.onTick(() => {
    ticks += 1;
    const now = !gui.atTitle && inside();
    if (now !== here) {
      here = now;
      // In the room the recordings start at once, the game's sound turned on if it was off: whoever walks in came to listen.
      // A press of P or ⏸ inside keeps them paused for the rest of the visit.
      if (here) {
        sound.show();
        if (!sound.on && !stopped) sound.start();
        if (!game.isTouch) gui.actionBar(pick(TEXT.keys), true);
      } else sound.hide();
    }
    if (here && (!asked || Date.now() - asked > RENEW)) load();
    else if (!asked && ticks % 20 === 0 && player.pos.distanceTo({ x: (x0 + x1) / 2, y: y0, z: (z0 + z1) / 2 }) < NEAR) load();
    sound.tick(here);
    if (here && sound.on && !sound.playing) stopped = true;
    if (!here) return;
    if (list && (turned += 1 / 20) > TURN) turn();
    if (sound.playing && ticks % 24 === 0) particles?.burst("note", [RECORDS.turntable[0], RECORDS.turntable[1] + 0.8, RECORDS.turntable[2]], { color: [Math.random(), 0.6, 1 - Math.random() * 0.5] });
  });
  // Back to the title screen: the music of the title plays, this one stops.
  game.on("left", () => { here = false; sound.hide(); sound.stop(); });
  onChange("lang", () => { redraw(); sound.redraw(); });
}
