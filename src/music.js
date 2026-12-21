// The music of the site. All pieces were written for it (work/music/); none is from the game.
// One piece plays, then comes a long silence, as in the game. A jukebox plays one of them as a disc.
//
// A piece is downloaded whole before it plays, because the host answers Range requests with the
// full file and Safari refuses to stream from such a server.
import { settings } from "./settings.js";

const LEVEL = 0.9; // loudness at 100 %
const GAP = [18, 45]; // seconds of silence between two pieces
const HEARD = 48; // blocks a jukebox can be heard from

// The pieces, also as discs for the jukebox.
export const PIECES = [
  { id: "window", file: "./assets/music/window.mp3", scenes: ["title"], title: { en: "Window onto the Courtyard", ru: "Окно во двор" } },
  { id: "first-snow", file: "./assets/music/first-snow.mp3", scenes: ["game"], title: { en: "First Snow", ru: "Первый снег" } },
  { id: "tangerines", file: "./assets/music/tangerines.mp3", scenes: ["game"], festive: true, title: { en: "Tangerines and Bells", ru: "Мандарины и колокольчики" } },
  { id: "long-dusk", file: "./assets/music/long-dusk.mp3", scenes: ["game"], title: { en: "Long Dusk", ru: "Долгие сумерки" } },
  { id: "under-stone", file: "./assets/music/under-stone.mp3", scenes: ["mine"], title: { en: "Under the Stone", ru: "Под камнем" } }
];

export class Music {
  constructor(engine) {
    this.engine = engine;
    this.scene = null; // what start() asked for last: "title", "game" or "mine"
    this.festive = false; // the New Year piece comes first, once
    this.playing = null; // { piece, at }, at = the jukebox, if it is a disc
    this.held = false; // something else plays a tune
    this.queue = [];
    this.timer = 0;
    this.job = 0; // counts requests, so that a slow download cannot overtake a newer one
    this.listeners = new Set(); // called with { piece, at } when a piece begins and with null when it is over
  }

  get silent() {
    const { context, muted } = this.engine;
    return !context || muted || (this.playing?.at ? settings.sound : settings.music) === 0;
  }

  /** "title", "game" or "mine": what should be heard from now on. */
  start(scene) {
    if (scene === this.scene) return;
    const before = this.scene;
    this.scene = scene;
    this.queue = [];
    if (this.playing?.at) return; // the disc plays on
    if (this.playing && !this.playing.piece.scenes.includes(scene)) this.stop(before === "title" ? 1.2 : 4);
    else if (!this.playing) this.job += 1; // forget a piece of the last place that is still on its way
    if (!this.playing && !this.held) this.wait(scene === "title" ? 1 : before === "title" || before === null ? 2.5 : 5);
  }

  /** Puts a disc into the jukebox at a place in the world. */
  playDisc(id, at) {
    const piece = PIECES.find((one) => one.id === id);
    if (!piece || !this.engine.context) return false;
    this.stop(0.5);
    this.load({ piece, at });
    return true;
  }
  stopDisc() {
    if (!this.playing?.at) return;
    this.stop(0.3);
    this.wait(GAP[0]);
  }

  /** Keeps quiet while note blocks play a song: hold(true), and hold(false) when it is over. */
  hold(on) {
    if (on === this.held) return;
    this.held = on;
    if (on) { this.stop(1); clearTimeout(this.timer); this.timer = 0; } else if (this.scene) this.wait(GAP[0]);
  }

  // Goes on, or falls silent, after a change of the volumes or when the tab comes back.
  update() {
    if (this.silent) { this.pause(); return; }
    if (this.playing) this.run(); else if (!this.timer && !this.held && this.scene) this.wait(1);
  }
  pause() {
    clearTimeout(this.timer);
    this.timer = 0;
    this.element?.pause();
  }

  wait(seconds) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.timer = 0; if (!this.playing && !this.held && !this.silent && !document.hidden) this.load({ piece: this.choose() }); }, seconds * 1000);
  }

  // Every piece of the scene once, in a new order each round.
  choose() {
    if (!this.queue.length) {
      this.queue = PIECES.filter(({ scenes }) => scenes.includes(this.scene));
      for (let i = this.queue.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [this.queue[i], this.queue[j]] = [this.queue[j], this.queue[i]];
      }
      if (this.queue.length > 1 && this.queue[0] === this.last) this.queue.push(this.queue.shift());
      // In the holidays the visit begins with the New Year piece.
      if (this.festive && this.queue.some(({ festive }) => festive)) { this.festive = false; this.queue.sort((a, b) => Boolean(b.festive) - Boolean(a.festive)); }
    }
    return this.queue.shift();
  }

  async load(next) {
    if (!next.piece) return;
    const job = this.job += 1;
    this.playing = next;
    const bytes = await fetch(next.piece.file).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
    if (job !== this.job) return;
    if (!bytes) { this.over(); return; }
    this.prepare();
    URL.revokeObjectURL(this.url);
    this.url = URL.createObjectURL(new Blob([bytes], { type: "audio/mpeg" }));
    this.element.src = this.url;
    this.loaded = next;
    const { context, soundGain, musicGain } = this.engine;
    this.out.disconnect();
    this.out.connect(next.at ? soundGain : musicGain);
    this.fade.gain.cancelScheduledValues(context.currentTime);
    this.fade.gain.value = LEVEL;
    this.place(0);
    this.last = next.at ? this.last : next.piece;
    for (const fn of this.listeners) fn(next);
    this.update();
  }
  run() {
    if (document.hidden || !this.element?.src || this.element.ended || !this.element.paused) return;
    this.element.play().catch(() => {}); // refused: the next touch or key tries again
  }

  // One <audio> element for everything; it goes through the graph, because iPhones ignore its own volume.
  prepare() {
    if (this.element) return;
    const { context } = this.engine;
    this.element = new Audio();
    this.element.addEventListener("ended", () => { if (this.loaded === this.playing) this.over(); });
    this.fade = context.createGain();
    this.out = context.createGain();
    this.pan = context.createStereoPanner?.();
    const source = context.createMediaElementSource(this.element).connect(this.fade);
    (this.pan ? source.connect(this.pan) : source).connect(this.out);
  }
  over() {
    this.playing = null;
    for (const fn of this.listeners) fn(null);
    this.wait(GAP[0] + Math.random() * (GAP[1] - GAP[0]));
  }

  // Fades out what is playing.
  stop(seconds) {
    const job = this.job += 1, was = this.playing;
    this.playing = null;
    if (!was) return;
    for (const fn of this.listeners) fn(null);
    if (!this.element || this.element.paused) return;
    const now = this.engine.context.currentTime;
    this.fade.gain.cancelScheduledValues(now);
    this.fade.gain.setTargetAtTime(0, now, seconds / 5);
    setTimeout(() => { if (this.job === job) { this.element.pause(); this.element.removeAttribute("src"); } }, seconds * 1000);
  }

  // A disc sounds from its jukebox, everything else from nowhere.
  place(time = 0.05) {
    if (!this.out) return;
    const at = this.playing?.at, [gain, pan] = at ? this.engine.place(at, 1, HEARD) : [1, 0], now = this.engine.context.currentTime;
    if (!time) { this.out.gain.cancelScheduledValues(now); this.out.gain.value = gain; if (this.pan) { this.pan.pan.cancelScheduledValues(now); this.pan.pan.value = pan; } return; }
    this.out.gain.setTargetAtTime(gain, now, time);
    this.pan?.pan.setTargetAtTime(pan, now, time);
  }
}
