// Everything one hears. The sounds are the game's own (work/fetch-minecraft-sounds.py), under
// their own names, at the loudness and pitch the game plays them with; the music is in music.js.
//
// Everything goes through Web Audio: a sound is decoded once and then plays without delay.
// The files come in packs and only when they are needed. What is not there yet stays silent.
import { blockSoundOf } from "./blocksounds.js";
import { early } from "./early.js";
import { Music } from "./music.js";
import { onChange, settings } from "./settings.js";

const FOLDER = "./assets/minecraft/sounds/";
const STORAGE_KEY = "voxel-portfolio-audio";
const GESTURES = ["pointerdown", "pointerup", "keydown"]; // what a browser accepts as permission to play
const MAX_VOICES = 48;
const LATE = 0.35; // seconds a sound may wait for its file before it would come too late

// Short names for what is used most. Any other name works in the game's own spelling, whole
// ("entity.fox.ambient") or in short ("fox_ambient", "chest.open", "cat").
const SHORT = {
  click: "ui.button.click", toast: "ui.toast.in", toast_out: "ui.toast.out", advancement: "ui.toast.in", challenge: "ui.toast.challenge_complete",
  page: "item.book.page_turn", book: "item.book.put", teleport: "entity.enderman.teleport", levelup: "entity.player.levelup",
  orb: "entity.experience_orb.pickup", xp: "entity.experience_orb.pickup", pickup: "entity.item.pickup", pop: "entity.item.pickup",
  hurt: "entity.player.hurt", oof: "classic.player.hurt", splash: "entity.player.splash", swim: "entity.player.swim", eat: "entity.generic.eat",
  snowball: "entity.snowball.throw", throw: "entity.snowball.throw", ding: "entity.arrow.hit_player", bell: "block.bell.use", lever: "block.lever.click",
  button: "block.stone_button.click_on", door_open: "block.wooden_door.open", door_close: "block.wooden_door.close",
  trapdoor_open: "block.wooden_trapdoor.open", trapdoor_close: "block.wooden_trapdoor.close", gate_open: "block.fence_gate.open", gate_close: "block.fence_gate.close",
  anvil: "block.anvil.land", fuse: "entity.tnt.primed", explosion: "entity.generic.explode", explode: "entity.generic.explode", creeper: "entity.creeper.primed",
  thunder: "entity.lightning_bolt.thunder", lightning: "entity.lightning_bolt.impact", firework_launch: "entity.firework_rocket.launch",
  firework_blast: "entity.firework_rocket.blast", firework_large_blast: "entity.firework_rocket.large_blast", firework_twinkle: "entity.firework_rocket.twinkle",
  minecart: "entity.minecart.riding", minecart_inside: "entity.minecart.inside", elytra: "item.elytra.flying", portal: "block.portal.ambient", totem: "item.totem.use",
  fire: "block.fire.ambient", campfire: "block.campfire.crackle", fizz: "block.fire.extinguish", bubble: "block.bubble_column.bubble_pop",
  golem: "entity.snow_golem.hurt", zombie: "entity.zombie.ambient", wind: "block.dry_grass.ambient", cave: "ambient.cave", horn: "item.goat_horn.sound.0"
};

// How loud and how high the game plays things: [names, volume, lowest pitch, highest pitch], the first match wins.
const LEVELS = [
  ["ui.button.click", 0.25], ["entity.item.pickup", 0.2, 1.2, 2.8], ["entity.experience_orb.pickup", 0.1, 0.7, 1.1], ["entity.player.levelup", 0.75],
  ["entity.(snowball.throw|snow_golem.shoot)", 0.5, 0.35, 0.5], ["entity.arrow.hit_player", 0.4, 0.45, 0.45], ["entity.arrow.shoot", 1, 0.7, 0.9],
  ["block.\\w*(door|gate).*|block.grindstone.use", 1, 0.9, 1], ["(block.(chest|ender_chest|barrel|shulker_box)|classic.(chest|door)).*", 0.5, 0.9, 1],
  ["block.lever.click", 0.3, 0.6, 0.6], ["block.(dispenser|comparator|crafter).*", 0.5], ["block.bell.*", 2], ["block.anvil.(land|place)", 0.3, 0.9, 1], ["block.anvil.use", 0.6, 0.9, 1],
  ["block.note_block.*", 3], ["block.campfire.crackle", 1, 0.6, 1.3], ["block.furnace.*", 1], ["block.fire.ambient", 1, 0.3, 1], ["block.fire.extinguish", 0.5, 1.8, 2],
  ["block.lava.ambient", 0.3, 0.9, 1.05], ["block.lava.pop", 0.3, 0.9, 1.05], ["block.water.ambient", 0.85, 0.5, 1.5],
  ["block.bubble_column.\\w+_ambient", 0.3, 0.9, 1.05], ["entity.(player|generic).(splash|swim)", 1, 0.6, 1.4], ["entity.player.splash.high_speed", 1, 0.8, 1.2],
  ["(entity.generic.explode)", 4, 0.56, 0.84], ["entity.tnt.primed", 1], ["entity.creeper.primed", 1, 0.5, 0.5], ["entity.lightning_bolt.thunder", 5, 0.8, 1], ["entity.lightning_bolt.impact", 2, 0.5, 0.7],
  ["entity.firework_rocket.launch", 3], ["entity.firework_rocket.\\w*(blast|twinkle)\\w*", 5, 0.9, 1.05], ["block.portal.ambient", 0.5, 0.8, 1.2], ["block.portal.(trigger|travel)", 0.25, 0.8, 1.2],
  ["entity.villager.*", 1, 0.9, 1.1], ["entity.\\w+.step", 0.15], ["entity.minecart.*|item.*|ui.*|block.beacon.*|entity.(wither|ender_dragon|enderman.stare).*|entity.enderman.teleport", 1],
  ["ambient.cave", 0.7, 0.8, 1], ["ambient.*|block.dry_grass.*", 1], ["entity.(generic.eat|generic.drink|player.hurt|player.burp).*|classic.player.*", 1, 0.9, 1.1],
  ["entity.player.*", 1], ["entity.*", 1, 0.8, 1.2]
].map(([names, volume, low = 1, high = low]) => ({ names: new RegExp(`^(${names.replace(/\.(?!\*)/g, "\\.").replace(/\.\*/g, ".*")})$`), volume, low, high }));
const PLAIN = { volume: 1, low: 1, high: 1 };
// In the portal to childhood some things sound as they used to.
const CLASSIC = {
  "entity.player.hurt": "classic.player.hurt", "block.chest.open": "classic.chest.open", "block.chest.close": "classic.chest.close",
  "block.wooden_door.open": "classic.door.open", "block.wooden_door.close": "classic.door.close"
};
const INSTRUMENTS = ["harp", "basedrum", "snare", "hat", "bass", "flute", "bell", "guitar", "chime", "xylophone", "iron_xylophone", "cow_bell", "didgeridoo", "bit", "banjo", "pling"];

const simple = (name) => name.replace(/^minecraft:/, "").replace(/[.:\-/ ]/g, "_").toLowerCase();
// Reverb costs little, but a phone with few cores has better things to do.
const WEAK = (navigator.hardwareConcurrency ?? 8) < 4 || (navigator.deviceMemory ?? 8) < 4;

export class AudioEngine {
  constructor() {
    this.muted = readMuted();
    this.context = null; // created by the first click
    this.classic = false;
    this.files = []; // { pack, offset, length, loop }
    this.events = {};
    this.names = new Map(); // simple name -> event
    this.packs = new Map(); // name -> promise of the bytes
    this.buffers = new Map(); // file number -> { buffer, start } or a promise of it
    this.voices = new Set();
    this.waiting = []; // loops that were asked for before the first click
    this.ears = { x: 0, y: 0, z: 0, right: { x: 1, y: 0, z: 0 } };
    this.space = 0; // how much echo, 0..1
    this.onMute = () => {}; // for a button that shows the state
    this.music = new Music(this);

    onChange("sound", () => this.applyVolumes());
    onChange("music", () => this.applyVolumes());
    // Whoever moves a volume slider wants to hear something.
    let started = false;
    for (const key of ["sound", "music"]) onChange(key, (value) => { if (started && this.muted && value > 0) this.setMuted(false); });
    started = true;
    document.addEventListener("visibilitychange", () => (document.hidden ? this.pause() : this.resume()));
    window.addEventListener("pagehide", () => this.pause());
    // The first touch or key lets sound begin. After a phone call it waits for the next one.
    for (const name of GESTURES) window.addEventListener(name, () => { if (this.context?.state !== "running") this.unlock(); }, { capture: true, passive: true });
  }

  // ----- Files -----

  // Reads the list of sounds.
  async load() {
    try {
      const response = await early(`${FOLDER}sounds.json`);
      if (!response.ok) return false;
      const list = await response.json();
      this.loopPad = list.loopPad;
      this.far = list.far;
      this.events = list.events;
      let number = 0;
      for (const [pack, count] of Object.entries(list.packs)) {
        for (let offset = 0, end = number + count; number < end; number += 1) {
          const [length, , loop] = list.files[number];
          this.files.push({ pack, offset, length, loop: Boolean(loop) });
          offset += length;
        }
      }
      for (const event of Object.keys(this.events)) {
        const parts = event.split(".");
        for (let i = 0; i < parts.length; i += 1) {
          const name = simple(parts.slice(i).join("."));
          if (!this.names.has(name) || i === 0) this.names.set(name, event);
        }
        if (parts.at(-1) === "ambient" && !this.names.has(parts.at(-2))) this.names.set(parts.at(-2), event);
      }
      return true;
    } catch {
      return false; // the site works without sound as well
    }
  }

  // What the menus and the first steps need. Not before the world is there: on a slow line it would have to wait for them.
  warm() { if (this.files.length) this.preload("ui", ...["snow", "stone", "wood", "grass", "gravel"].map((material) => `block/${material}`)); }

  // Fetches packs one after the other, in the background.
  async preload(...packs) {
    for (const pack of packs) await this.pack(pack);
    if (this.context) for (const [number, file] of this.files.entries()) if (file.pack === "ui") this.buffer(number);
  }

  pack(name) {
    if (!this.packs.has(name)) {
      this.packs.set(name, fetch(`${FOLDER}${name}.bin`, { priority: "low" })
        .then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.arrayBuffer(); })
        .catch(() => { this.packs.delete(name); return null; })); // the next one who asks tries again
    }
    return this.packs.get(name);
  }

  /** Gets the files of sounds ready, so that the first time is not silent: audio.prepare("chest_open", "firework_launch"). */
  prepare(...names) {
    return Promise.all(names.flatMap((name) => (this.events[this.find(name)] ?? []).map(([number]) => this.buffer(number))));
  }
  prepareBlock(block) {
    const sound = blockSoundOf(block, "step");
    if (sound) this.prepare(sound.event, sound.event.replace(/step$/, "fall"));
  }

  // { buffer, start } of a file if it is decoded, otherwise a promise of it.
  buffer(number) {
    const known = this.buffers.get(number);
    if (known) return known;
    const { pack, offset, length, loop } = this.files[number];
    const promise = this.pack(pack).then((bytes) => {
      if (!bytes || !this.context) { this.buffers.delete(number); return null; }
      // The callback form, because Safari got the promise only in version 14.1.
      return new Promise((done) => this.context.decodeAudioData(bytes.slice(offset, offset + length), done, () => done(null)));
    }).then((buffer) => {
      if (!buffer) return null;
      const ready = { buffer, start: loop ? this.loopPad : silence(buffer), loop };
      this.buffers.set(number, ready);
      return ready;
    });
    this.buffers.set(number, promise);
    return promise;
  }

  // The event behind a name, or undefined.
  find(name) {
    const event = SHORT[name] ?? (this.events[name] ? name : this.names.get(simple(name)));
    const classic = this.classic && CLASSIC[event];
    return classic && this.events[classic] ? classic : event;
  }
  has(name) { return Boolean(this.events[this.find(name)]); }

  // ----- The first click -----

  // Browsers allow sound only after a click: every touch and key calls this until it works.
  unlock() {
    if (document.hidden) return;
    if (!this.context) {
      const Context = window.AudioContext ?? window.webkitAudioContext;
      if (!Context) return;
      const context = this.context = new Context({ latencyHint: "interactive" });
      const gain = (value = 1) => { const node = context.createGain(); node.gain.value = value; return node; };
      this.soundGain = gain(0);
      this.musicGain = gain(0);
      this.menuBus = gain(); // the interface: never an echo
      this.worldBus = gain();
      // Several explosions at once would be too loud for the speakers. Browsers raise the level behind a compressor; the gain takes that back.
      const limiter = context.createDynamicsCompressor();
      for (const [key, value] of Object.entries({ threshold: -8, knee: 6, ratio: 12, attack: 0.002, release: 0.2 })) limiter[key].value = value;
      this.limited = gain(0.75);
      this.worldBus.connect(limiter).connect(this.limited).connect(this.soundGain);
      this.menuBus.connect(this.soundGain);
      this.soundGain.connect(context.destination);
      this.musicGain.connect(context.destination);
      this.applyVolumes();
      for (const [number, file] of this.files.entries()) if (file.pack === "ui") this.buffer(number);
      for (const start of this.waiting.splice(0)) start();
    }
    this.resume();
  }

  // ----- Playing -----

  /**
   * Plays a sound of the game, e.g. play("teleport"), play("entity.fox.ambient", { at: [x, y, z] }).
   * volume and pitch are multiplied with the game's own level (volume above 1 is heard from further away).
   * at: block coordinates; without it the sound is in the visitor's head. loop: until stop().
   * when: at this moment of the audio clock (context.currentTime) instead of at once.
   * Returns a handle { stop(fade seconds), volume(v), pitch(p), move([x, y, z]) }, also when nothing plays.
   */
  play(name, { at, volume = 1, pitch = 1, loop = false, exact = false, menu = false, when = 0 } = {}) {
    const event = this.find(name), list = this.events[event];
    const voice = new Voice(this, { at, volume, pitch, loop, menu, when, far: this.far?.[event] ?? 16 });
    if (!list) { voice.stopped = true; return voice; }
    const level = LEVELS.find(({ names }) => names.test(event)) ?? PLAIN;
    const [number, fileVolume = 1, filePitch = 1] = choose(list);
    voice.own = { volume: fileVolume * level.volume, pitch: filePitch * (exact ? 1 : level.low + Math.random() * (level.high - level.low)) };
    if (!loop && (!this.context || this.muted || settings.sound === 0 || this.voices.size >= MAX_VOICES || !voice.audible())) { voice.stopped = true; return voice; }
    const start = () => {
      const ready = this.buffer(number), asked = performance.now();
      if (ready.buffer) voice.start(ready);
      else ready.then((late) => { if (late && !voice.stopped && (loop || performance.now() - asked < LATE * 1000)) voice.start(late); else voice.stopped = true; });
    };
    if (this.context) start(); else this.waiting.push(() => { if (!voice.stopped) start(); });
    return voice;
  }

  // The sound of a block by its name. action: "step", "fall", "dig" (while mining), "break" or "place".
  blockSound(block, action, at, { volume = 1, pitch = 1 } = {}) {
    const sound = blockSoundOf(block, action);
    return this.play(sound?.event ?? "", { volume: volume * (sound?.volume ?? 1), pitch: pitch * (sound?.pitch ?? 1), at, exact: true });
  }

  // The interface: "click", "toast", "toast_out", "advancement", "challenge", "page".
  ui(name, { volume = 1, pitch = 1 } = {}) { return this.play(name, { volume, pitch, menu: true }); }

  /** A note block. instrument: "harp", "bass", "bell", "chime", "flute", "guitar", "basedrum", "snare", "hat", ... semitone: 0..24 (12 = F sharp). */
  note(instrument, semitone = 12, at, volume = 1, when = 0) {
    const name = INSTRUMENTS.includes(instrument) ? instrument : "harp";
    return this.play(`block.note_block.${name}`, { at, volume, pitch: 2 ** ((semitone - 12) / 12), exact: true, when });
  }

  // ----- Where the visitor is -----

  // Once per frame: where the ears are and what is to the right of them.
  listen(position, right) {
    Object.assign(this.ears, { x: position.x, y: position.y, z: position.z, right });
    if (!this.context || this.context.currentTime - (this.placed ?? 0) < 0.05) return;
    this.placed = this.context.currentTime;
    for (const voice of this.voices) if (voice.at) voice.place(0.04);
    this.music.place();
  }

  // Echo of caves and halls, 0..1.
  setSpace(amount) {
    if (!this.context || WEAK || Math.abs(amount - this.space) < 0.01) return;
    this.space = amount;
    if (!this.echo) {
      const convolver = this.context.createConvolver();
      convolver.buffer = caveEcho(this.context);
      this.echo = this.context.createGain();
      this.echo.gain.value = 0;
      this.limited.connect(this.echo).connect(convolver).connect(this.soundGain);
    }
    this.echo.gain.setTargetAtTime(amount, this.context.currentTime, 0.6);
  }

  // How loud and on which side something at a place is heard: [gain, pan -1..1]. Straight lines, as in the game.
  place(at, volume, far) {
    const { x, y, z, right } = this.ears, dx = at[0] - x, dy = at[1] - y, dz = at[2] - z;
    const distance = Math.hypot(dx, dy, dz), reach = far * Math.max(1, volume);
    const side = distance < 0.5 ? 0 : (dx * right.x + dy * right.y + dz * right.z) / Math.max(distance, 2);
    return [Math.min(1, volume) * Math.max(0, 1 - distance / reach), side * 0.8];
  }

  // ----- Music -----

  /** "title", "game" or "mine": what should be playing now. */
  startMusic(kind) { this.music.start(kind); }

  // ----- Pausing with the tab, and muting -----

  applyVolumes() {
    if (!this.context) return;
    const now = this.context.currentTime;
    this.soundGain.gain.setTargetAtTime(this.muted ? 0 : settings.sound, now, 0.02);
    this.musicGain.gain.setTargetAtTime(this.muted ? 0 : settings.music, now, 0.1);
    this.music.update();
  }
  pause() {
    this.music.pause();
    this.context?.suspend();
  }
  resume() {
    if (!this.context || document.hidden) return;
    this.context.resume()?.catch?.(() => {});
    this.music.update();
  }
  setMuted(muted) {
    this.muted = muted;
    try { localStorage.setItem(STORAGE_KEY, muted ? "muted" : "on"); } catch { /* private mode */ }
    this.applyVolumes();
    this.onMute(muted);
    return muted;
  }
  toggleMuted() { return this.setMuted(!this.muted); }
}

// One sound that is playing.
class Voice {
  constructor(engine, options) {
    Object.assign(this, { engine, stopped: false, own: { volume: 1, pitch: 1 } });
    Object.assign(this, { at: options.at, loud: options.volume, high: options.pitch, loop: options.loop, menu: options.menu, far: options.far, when: options.when });
  }
  level() { return this.loud * this.own.volume; }
  audible() { return !this.at || this.engine.place(this.at, this.level(), this.far)[0] > 0.004; }
  rate() { return Math.max(0.25, Math.min(4, this.high * this.own.pitch)); }

  start({ buffer, start, loop }) {
    const { context, menuBus, worldBus } = this.engine;
    this.source = context.createBufferSource();
    this.gain = context.createGain();
    this.source.buffer = buffer;
    this.source.playbackRate.value = this.rate();
    let out = this.source.connect(this.gain);
    if (this.at && context.createStereoPanner) out = out.connect(this.pan = context.createStereoPanner());
    out.connect(this.menu ? menuBus : worldBus);
    this.place(0);
    if (this.loop) {
      this.source.loop = true;
      this.source.loopStart = start;
      this.source.loopEnd = loop ? buffer.duration - start : buffer.duration;
    }
    this.source.onended = () => this.drop();
    this.engine.voices.add(this);
    this.source.start(this.when, start);
  }
  // Sets the loudness for where the visitor is now; `time` smooths the change.
  place(time = 0.03) {
    const { context } = this.engine, [gain, pan] = this.at ? this.engine.place(this.at, this.level(), this.far) : [Math.min(1, this.level()), 0];
    if (!this.gain) return;
    for (const [param, value] of [[this.gain.gain, gain], [this.pan?.pan, pan]]) {
      if (!param) continue;
      if (time) param.setTargetAtTime(value, context.currentTime, time); else param.value = value;
    }
  }
  volume(volume) { this.loud = volume; if (!this.stopped) this.place(); return this; }
  pitch(pitch) { this.high = pitch; if (this.source && !this.stopped) this.source.playbackRate.setTargetAtTime(this.rate(), this.engine.context.currentTime, 0.05); return this; }
  move(at) { this.at = at; if (!this.stopped) this.place(); return this; }
  stop(fade = 0.06) {
    if (this.stopped) return;
    this.stopped = true;
    if (!this.source) return;
    const now = this.engine.context.currentTime;
    this.gain.gain.cancelScheduledValues(now);
    this.gain.gain.setTargetAtTime(0, now, fade / 3);
    this.source.stop(now + fade * 1.6);
  }
  drop() {
    this.stopped = true;
    this.engine.voices.delete(this);
    (this.pan ?? this.gain).disconnect();
  }
}

// One of the recordings of an event; some are rarer than others.
function choose(list) {
  let ticket = Math.random() * list.reduce((sum, [, , , weight = 1]) => sum + weight, 0);
  return list.find(([, , , weight = 1]) => (ticket -= weight) < 0) ?? list[0];
}

// MP3 decoders put up to 50 ms of nothing before a sound; a click must not be late.
function silence(buffer) {
  const data = buffer.getChannelData(0), limit = Math.min(data.length, buffer.sampleRate * 0.08);
  let i = 0;
  while (i < limit && Math.abs(data[i]) < 0.003) i += 1;
  return i >= limit ? 0 : Math.max(0, i / buffer.sampleRate - 0.002);
}

// A second and a half of stone: noise that fades out and loses its high notes on the way.
function caveEcho(context) {
  const rate = context.sampleRate, length = Math.floor(rate * 1.7), echo = context.createBuffer(2, length, rate);
  for (let side = 0; side < 2; side += 1) {
    const data = echo.getChannelData(side);
    for (let i = Math.floor(rate * 0.018), low = 0; i < length; i += 1) {
      const age = i / length;
      low += (Math.random() * 2 - 1 - low) * (0.5 - 0.42 * age);
      data[i] = low * (1 - age) ** 3.2;
    }
  }
  return echo; // the node brings it to a fitting loudness by itself
}

function readMuted() {
  try { return localStorage.getItem(STORAGE_KEY) === "muted"; } catch { return false; }
}
