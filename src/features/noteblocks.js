// Note blocks, three songs arranged for them, and the jukebox with the music of the site on discs.
//
//   game.songs.play("jingle", at, onNote)   plays a song from a place in the world, returns stop()
//   game.songs.stop()
//   game.songs.list                         [{ id, title, notes: [{ tick, instrument, semitone, volume }], ticks }]
//
// A tick is a redstone tick, a tenth of a second: the shortest delay of a repeater, so both
// songs could be built in the game. Semitones are those of the block, 0..24. Without a place a song
// comes from places.NOTEBLOCKS, where every note finds a block of its own; so does a song in the
// jukebox next to them.
import * as THREE from "three";
import { pick } from "../lang.js";
import { PIECES } from "../music.js";
import { JUKEBOX, NOTEBLOCKS } from "../places.js";

const TEXT = {
  noteblock: { en: "Note Block", ru: "Нотный блок" },
  put: { en: "Play “%s”", ru: "Поставить «%s»" },
  eject: { en: "Take out “%s”", ru: "Достать «%s»" },
  playing: { en: "Now Playing: %s", ru: "Сейчас играет: %s" }, // the game's words
  loading: { en: "The disc is spinning up...", ru: "Пластинка раскручивается..." }
};

// ---- The songs ----

// MIDI number of the lowest note of every instrument; each has two octaves from there.
const LOWEST = { bass: 30, didgeridoo: 30, guitar: 42, harp: 54, iron_xylophone: 54, pling: 54, bit: 54, banjo: 54, flute: 66, cow_bell: 66, bell: 78, chime: 78, xylophone: 78 };
const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (name) => LETTER[name[0]] + (name[1] === "#" ? 1 : name[1] === "b" ? -1 : 0) + 12 * (Number(name.at(-1)) + 1);

// Reads a line of music: "D4 B4 A4:2 -" is four notes, ":2" lasts twice as long, "-" is a rest, "|" only helps to read.
function line(song, instrument, text, { from = 0, up = 0, volume = 1, length = 1 } = {}) {
  let tick = from;
  for (const token of text.split(/[\s|]+/).filter(Boolean)) {
    const [name, beats = 1] = token.split(":");
    if (name !== "-") song.push({ tick: Math.round(tick), instrument, semitone: midi(name) + up - LOWEST[instrument], volume });
    tick += Number(beats) * length;
  }
  return tick;
}

// Bass on the strong beats and chords between them, like a small band. One chord a bar, or two: "F/C".
// [root, fifth, the rest]
const CHORDS = {
  G: ["G1", "D2", "B2 D3 G3"], C: ["C2", "G1", "C3 E3 G3"], D7: ["D2", "A1", "C3 F#3 A3"], A7: ["A1", "E2", "C#3 G3 A3"], Am: ["A1", "E2", "C3 E3 A3"],
  F: ["F2", "C2", "C3 F3 A3"], Bb: ["Bb1", "F2", "Bb2 D3 F3"]
};
function band(song, chords, { from, bar, volume = 0.5, guitar = true }) {
  const bars = chords.split(" ");
  bars.forEach((names, i) => [0, 1].forEach((half) => {
    const [first, second = first] = names.split("/"), [root, fifth, rest] = CHORDS[half ? second : first], start = from + (i + half / 2) * bar;
    line(song, "bass", half && first === second ? fifth : root, { from: start, volume: volume * 1.2 });
    if (guitar) for (const note of rest.split(" ")) line(song, "guitar", note, { from: start + bar / 4, volume: volume * 0.7 });
  }));
  return from + bars.length * bar;
}

// The melody of "Good Morning to All" by Mildred and Patty Hill, 1893. Three quarters in a bar, five ticks each.
function birthday() {
  const song = [], Q = 5, tune = "D4:.6 D4:.4 | E4 D4 G4 | F#4:2 D4:.6 D4:.4 | E4 D4 A4 | G4:2 D4:.6 D4:.4 | D5 B4 G4 | F#4 E4 C5:.6 C5:.4 | B4 G4 A4 | G4:3";
  const ticks = line(song, "harp", tune, { length: Q });
  line(song, "bell", tune, { length: Q, up: 24, volume: 0.3 });
  "G D7 D7 G G C G G".split(" ").forEach((name, bar) => {
    const [root, , rest] = CHORDS[name], start = Q + bar * 3 * Q;
    line(song, "bass", root, { from: start, volume: 0.6 });
    for (const beat of [1, 2]) for (const note of (bar === 6 && beat === 2 ? CHORDS.D7[2] : rest).split(" ")) line(song, "guitar", note, { from: start + beat * Q, volume: 0.3 });
  });
  return { song, ticks };
}

// "Jingle Bells" by James Lord Pierpont, 1857. A quarter is four ticks.
function jingle() {
  const song = [], Q = 4;
  const verse = "D4 B4 A4 G4 | D4:3 D4:.5 D4:.5 | D4 B4 A4 G4 | E4:4 | E4 C5 B4 A4 | F#4:4 | D5 D5 C5 A4 | B4:4 | D4 B4 A4 G4 | D4:4 | D4 B4 A4 G4 | E4:3 E4 | E4 C5 B4 A4 | D5 D5 D5 D5 | E5 D5 C5 A4 | G4:2 D5:2";
  const chorus = "B4 B4 B4:2 | B4 B4 B4:2 | B4 D5 G4:1.5 A4:.5 | B4:4 | C5 C5 C5:1.5 C5:.5 | C5 B4 B4 B4:.5 B4:.5 | B4 A4 A4 B4 | A4:2 D5:2 | B4 B4 B4:2 | B4 B4 B4:2 | B4 D5 G4:1.5 A4:.5 | B4:4 | C5 C5 C5:1.5 C5:.5 | C5 B4 B4 B4:.5 B4:.5 | D5 D5 C5 A4 | G4:4";
  // Two bars of sleigh bells lead in.
  line(song, "bell", "D6 G6 D6 G6 D6 G6 B6 G6", { length: Q, volume: 0.4 });
  const start = 8 * Q, middle = line(song, "harp", verse, { from: start, length: Q });
  band(song, "G G G C Am D7 D7 G G G G C Am D7 D7 G", { from: start, bar: 4 * Q });
  const end = line(song, "harp", chorus, { from: middle, length: Q });
  line(song, "bell", chorus, { from: middle, up: 24, length: Q, volume: 0.55 });
  band(song, "G G G G C G A7 D7 G G G G C G D7 G", { from: middle, bar: 4 * Q, volume: 0.6 });
  for (let tick = start; tick < end - 2 * Q; tick += Q) song.push({ tick, instrument: "hat", semitone: tick % (2 * Q) ? 18 : 14, volume: tick < middle ? 0.1 : 0.18 });
  line(song, "bell", "G6 D6 G6", { from: end - 2 * Q, length: Q / 2, volume: 0.5 });
  return { song, ticks: end + 2 * Q };
}

// "В лесу родилась ёлочка", tune by Leonid Bekman, 1903. An eighth is three ticks.
function yolochka() {
  const song = [], E = 3;
  const verse = "C4 | A4 A4 G4 A4 | F4 C4 C4 C4 | A4 A4 Bb4 G4 | C5:3 C4 | D4 D4 Bb4 Bb4 | A4 G4 F4 C4 | A4 A4 G4 A4 | F4:3";
  line(song, "chime", "F6 A6 C7 A6 | F6 A6 G6", { length: E, volume: 0.35 });
  let from = 7 * E, end = 0;
  // First the harp alone, then a flute, at last bells with everybody.
  for (const [tune, up, volume, second, higher] of [["harp", 0, 1], ["flute", 12, 0.8, "harp", 0], ["harp", 0, 1, "bell", 24]]) {
    line(song, tune, verse, { from, up, volume, length: E });
    if (second) line(song, second, verse, { from, up: higher, volume: 0.5, length: E });
    const first = from + E; // the tune begins before the bar
    if (second === "bell") line(song, "chime", "F6:4 A6:4 F6:4 C7:4 D7:4 C7:4 A6:4 F6:4", { from: first, length: E, volume: 0.3 });
    end = band(song, "F F F/C C Bb F F/C F", { from: first, bar: 4 * E, volume: second ? 0.55 : 0.45, guitar: Boolean(second) });
    from = end - E;
  }
  return { song, ticks: end + 4 * E };
}

const SONGS = [
  { id: "jingle", title: { en: "Jingle Bells", ru: "Jingle Bells" }, write: jingle },
  { id: "yolochka", title: { en: "The Little Fir Tree", ru: "В лесу родилась ёлочка" }, write: yolochka },
  { id: "birthday", title: { en: "Happy Birthday", ru: "С днём рождения" }, write: birthday }
].map(({ write, ...about }) => {
  const { song, ticks } = write();
  return { ...about, ticks, notes: song.sort((a, b) => a.tick - b.tick) };
});

// ---- The blocks ----

// What stands below a note block decides its voice. All else is a harp.
const VOICES = [
  [/^(gold_block)$/, "bell"], [/^clay$/, "flute"], [/^packed_ice$/, "chime"], [/^bone_block$/, "xylophone"], [/^iron_block$/, "iron_xylophone"], [/^soul_sand$/, "cow_bell"],
  [/^(carved_)?pumpkin$/, "didgeridoo"], [/^emerald_block$/, "bit"], [/^hay_block$/, "banjo"], [/^glowstone$/, "pling"], [/_wool$/, "guitar"],
  [/^(sand|red_sand|gravel|suspicious_\w+|\w+_concrete_powder)$/, "snare"], [/glass|^sea_lantern$|^beacon$|^conduit$/, "hat"],
  [/_(planks|log|wood|stem|hyphae)$|^(note_block|jukebox|bookshelf|chiseled_bookshelf|barrel|chest|crafting_table|loom|composter|lectern|cartography_table|fletching_table|smithing_table|beehive|bamboo_block)$/, "bass"],
  [/stone|deepslate|^(andesite|granite|diorite|tuff|calcite|obsidian|netherrack|basalt|bedrock|observer|dispenser|dropper|furnace|smoker|blast_furnace)|bricks$|_ore$|_concrete$|terracotta$|^prismarine|quartz|nylium|purpur|blackstone|^polished_/, "basedrum"]
];
const voiceOver = (name = "") => VOICES.find(([names]) => names.test(name))?.[1] ?? "harp";
// The colour a note has in the game: from green over red and blue back to green.
const colour = (semitone) => [0, 1 / 3, 2 / 3].map((shift) => Math.max(0, Math.sin((semitone / 24 + shift) * 2 * Math.PI) * 0.65 + 0.35));
const LIT = 0.28; // seconds a block glows

export function noteblocks(game) {
  const { audio, gui, world, interact, scene } = game;
  const instruments = [...new Set(SONGS.flatMap(({ notes }) => notes.map((n) => n.instrument)))].map((name) => `block.note_block.${name}`);
  const below = ([x, y, z]) => voiceOver(world.nameAt(x, y - 1, z));

  // ---- A block that has just sounded glows and lets a note fly ----
  const glowing = new Map(); // "x,y,z" -> { mesh, left }
  const box = new THREE.BoxGeometry(1.012, 1.012, 1.012);
  function light(at, semitone) {
    const key = at.join();
    let glow = glowing.get(key);
    if (!glow) {
      const material = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
      glowing.set(key, glow = { mesh: new THREE.Mesh(box, material) });
      glow.mesh.position.set(...at);
      scene.add(glow.mesh);
    }
    glow.mesh.material.color.setRGB(...colour(semitone)).lerp(new THREE.Color(1, 0.8, 0.45), 0.5);
    glow.left = LIT;
    fly(at, semitone);
  }
  const fly = ([x, y, z], semitone) => game.particles?.burst("note", [x, y + 0.7, z], { color: colour(semitone) });
  game.onFrame((delta) => {
    for (const [key, glow] of glowing) {
      glow.left -= delta;
      glow.mesh.material.opacity = Math.max(0, glow.left / LIT) * 0.55;
      if (glow.left <= 0) { scene.remove(glow.mesh); glow.mesh.material.dispose(); glowing.delete(key); }
    }
  });

  // ---- Songs ----
  const row = NOTEBLOCKS.map(({ at, note }) => ({ at, note }));
  // The block of the row that stands for a note: the one tuned like it, otherwise the nearest.
  const blockFor = ({ semitone }) => {
    if (!row.length) return undefined;
    const off = (note) => Math.abs((note % 12) - (semitone % 12)) * 30 + Math.abs(note - semitone); // the same letter first, then the height
    return row.reduce((a, b) => (off(b.note) < off(a.note) ? b : a)).at;
  };
  let current = null; // { song, at, stop }
  const endings = new Set();
  function play(id, at, onNote) {
    const song = SONGS.find((one) => one.id === id);
    if (!song) return () => {};
    stop();
    audio.music.stopDisc();
    audio.music.hold(true);
    const me = current = { song, at, timers: new Set(), voices: new Set() };
    const clock = () => audio.context?.currentTime ?? performance.now() / 1000;
    const later = (seconds, fn) => { const timer = setTimeout(() => { me.timers.delete(timer); fn(); }, seconds * 1000); me.timers.add(timer); };
    let begin = 0, next = 0;
    // Notes are handed to the sound card a little early, so that a slow picture cannot make them stumble.
    function ahead() {
      const now = clock();
      while (next < song.notes.length && begin + song.notes[next].tick / 10 < now + 0.25) {
        const note = song.notes[next++], when = begin + note.tick / 10, from = me.at ?? blockFor(note);
        me.voices.add(audio.note(note.instrument, note.semitone, from, note.volume, when));
        later(Math.max(0, when - now), () => { if (!me.at && from && note.instrument !== "hat") light(from, note.semitone); onNote?.(note, from); });
      }
      for (const voice of me.voices) if (voice.stopped) me.voices.delete(voice);
      if (next < song.notes.length || clock() < begin + song.ticks / 10) later(0.08, ahead); else if (current === me) stop();
    }
    Promise.race([audio.prepare(...instruments), new Promise((done) => setTimeout(done, 2500))]).then(() => { if (current === me) { begin = clock() + 0.15; ahead(); } });
    return () => { if (current === me) stop(); };
  }
  function stop() {
    if (!current) return;
    for (const timer of current.timers) clearTimeout(timer);
    for (const voice of current.voices) voice.stop(0.2);
    const was = current;
    current = null;
    audio.music.hold(false);
    for (const fn of endings) fn(was);
  }
  game.songs = { play, stop, list: SONGS, get current() { return current?.song.id ?? null; } };

  // ---- Note blocks: a tuned row, and any other one, which goes up by a semitone with every press ----
  const tuned = new Set(row.map(({ at }) => at.join()));
  function answer(at, note) {
    const semitone = note();
    audio.note(below(at), semitone, at);
    light(at, semitone);
    gui.award("noteblock");
  }
  for (const { at, note } of row) interact.addBlock(...at, { label: () => pick(TEXT.noteblock), use: () => answer(at, () => note) });
  for (const { x, y, z } of world.find(/^note_block$/)) {
    if (tuned.has([x, y, z].join())) continue;
    let pitch = -1;
    interact.addBlock(x, y, z, { label: () => pick(TEXT.noteblock), use: () => answer([x, y, z], () => (pitch = (pitch + 1) % 25)) });
  }

  // ---- Jukeboxes: a press takes the disc out or puts the next one in ----
  const discs = [...PIECES.filter(({ scenes }) => !scenes.includes("title")), PIECES[0], ...SONGS].map(({ id, title }) => ({ id, title, song: SONGS.some((song) => song.id === id) }));
  if (game.festive) discs.sort((a, b) => (b.id === "tangerines") - (a.id === "tangerines"));
  const jukeboxes = new Map([...(JUKEBOX ? [JUKEBOX.at] : []), ...world.find(/^jukebox$/).map(({ x, y, z }) => [x, y, z])].map((at) => [at.join(), at]));
  let turn = 0, inside = null; // { at, disc }
  const say = (text, title) => gui.actionBar(title ? pick(text).replace("%s", pick(title)) : pick(text));
  function eject() {
    if (!inside) return;
    const { disc } = inside;
    inside = null;
    if (disc.song) stop(); else audio.music.stopDisc();
  }
  function insert(at) {
    const disc = discs[turn++ % discs.length];
    eject();
    stop();
    if (disc.song) play(disc.id, at.join() === JUKEBOX?.at.join() ? undefined : at); else audio.music.playDisc(disc.id, at);
    inside = { at, disc }; // only now, because the music that has just stopped reports its end
    if (disc.song) say(TEXT.playing, disc.title); else say(TEXT.loading);
  }
  for (const at of jukeboxes.values()) {
    const mine = () => inside && inside.at.join() === at.join();
    interact.addBlock(...at, {
      label: () => (mine() ? pick(TEXT.eject).replace("%s", pick(inside.disc.title)) : pick(TEXT.put).replace("%s", pick(discs[turn % discs.length].title))),
      use() { if (mine()) { eject(); audio.play("pickup", { at }); } else insert(at); }
    });
  }
  audio.music.listeners.add((now) => {
    if (now?.at && inside && now.piece.id === inside.disc.id) say(TEXT.playing, now.piece.title);
    else if (inside && !inside.disc.song && !now) inside = null; // over, or a song took its place
  });
  endings.add((was) => { if (inside?.disc.id === was.song.id) inside = null; });
  // A playing jukebox lets a note fly once a second, as in the game.
  let ticks = 0;
  game.onTick(() => { if (++ticks % 20 === 0 && inside) fly(inside.at, Math.floor(Math.random() * 25)); });
}
