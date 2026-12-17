// Sounds and music from assets/sounds/audio-manifest.json.
//
// Everything goes through Web Audio: an effect is decoded once and then plays without
// delay. Music is downloaded whole before it plays, because the host answers Range
// requests with the full file and Safari refuses to stream from such a server.
import { onChange, settings } from "./settings.js";

const MANIFEST_URL = "./assets/sounds/audio-manifest.json";
const STORAGE_KEY = "voxel-portfolio-audio";
const MUSIC_LEVEL = 0.7, SOUND_LEVEL = 1; // loudness at 100 %
const GESTURES = ["pointerup", "keydown"]; // what a browser accepts as permission to play

export class AudioEngine {
  constructor() {
    this.manifest = { music: {}, sfx: {} };
    this.ready = false;
    this.muted = readMuted();
    this.context = null; // created by the first click
    this.files = new Map(); // address -> promise of the bytes
    this.buffers = new Map(); // address -> decoded sound
    this.currentKind = null;
    this.queue = [];
    this.loading = false; // a track is being downloaded
    this.gapTimer = 0;
    this.musicEl = null;
    this.musicUrl = "";
    this.onMute = () => {}; // for a button that shows the state

    onChange("sound", () => this.applyVolumes());
    onChange("music", () => { this.applyVolumes(); if (!this.silent) this.resumeMusic(); });
    // Whoever moves a volume slider wants to hear something.
    let started = false;
    for (const key of ["sound", "music"]) onChange(key, (value) => { if (started && this.muted && value > 0) this.setMuted(false); });
    started = true;
    document.addEventListener("visibilitychange", () => (document.hidden ? this.pause() : this.resume()));
    window.addEventListener("pagehide", () => this.pause());
    // After a phone call, or when it refused to start, sound waits for the next touch or key.
    for (const name of GESTURES) {
      window.addEventListener(name, () => {
        const el = this.musicEl;
        if (this.context && (this.context.state !== "running" || (el?.paused && !el.ended))) this.resume();
      });
    }
  }

  get silent() { return this.muted || settings.music === 0; }

  async load() {
    try {
      const data = await (await fetch(MANIFEST_URL, { cache: "no-cache" })).json();
      this.manifest = { music: data.music ?? {}, sfx: data.sfx ?? {} };
      this.ready = true;
      for (const url of Object.values(this.manifest.sfx).flat()) this.files.set(url, fetchBytes(url));
    } catch {
      this.ready = false;
    }
    return this.ready;
  }

  // Browsers allow sound only after a click: call this from the first one.
  unlock() {
    if (this.context) { if (!document.hidden) this.context.resume(); return; }
    const Context = window.AudioContext ?? window.webkitAudioContext;
    if (!Context) return;
    this.context = new Context();
    this.soundGain = this.context.createGain();
    this.musicGain = this.context.createGain();
    this.soundGain.connect(this.context.destination);
    this.musicGain.connect(this.context.destination);
    this.applyVolumes();
    this.context.resume();
    for (const url of this.files.keys()) this.decode(url);
  }

  async decode(url) {
    const bytes = await this.files.get(url);
    if (!bytes) return;
    // The callback form, because Safari got the promise only in version 14.1.
    this.context.decodeAudioData(bytes, (buffer) => this.buffers.set(url, buffer), () => {});
    this.files.delete(url);
  }

  applyVolumes() {
    if (!this.context) return;
    const now = this.context.currentTime;
    this.soundGain.gain.setTargetAtTime(this.muted ? 0 : settings.sound * SOUND_LEVEL, now, 0.02);
    this.musicGain.gain.setTargetAtTime(this.silent ? 0 : settings.music * MUSIC_LEVEL, now, 0.1);
    if (this.silent) this.pauseMusic();
  }

  // ----- Effects -----

  sfx(name, { volume = 1, rateMin = 0.92, rateMax = 1.0 } = {}) {
    if (!this.context || this.muted || settings.sound === 0) return;
    const list = this.manifest.sfx[name] ?? [];
    const buffer = this.buffers.get(list[Math.floor(Math.random() * list.length)]);
    if (!buffer) return;
    const source = this.context.createBufferSource();
    const gain = this.context.createGain();
    source.buffer = buffer;
    source.playbackRate.value = rateMin + Math.random() * (rateMax - rateMin);
    gain.gain.value = volume;
    source.connect(gain).connect(this.soundGain);
    source.start();
  }

  // The sound of a block by its name. action: "step", "fall", "dig" or "place".
  blockSound(name, action) {
    const material = /snow|sand(?!stone)|gravel|dirt|clay|soul/.test(name) ? "gravel" : /grass|leaves|carpet|wool|moss|hay/.test(name) ? "grass"
      : /planks|log|wood|fence|bookshelf|oak|spruce|birch|jungle|acacia|cherry/.test(name) ? "wood" : "stone";
    if (action === "step") this.step(material); else this.sfx(`dig_${material}`, { volume: 0.5 });
  }

  // The interface: "click", "toast", "challenge", "advancement".
  ui(name, { volume = 0.5, pitch = 1 } = {}) {
    if (name === "click") { this.sfx("click", { volume, rateMin: pitch * 0.95, rateMax: pitch * 1.05 }); return; }
    const notes = name === "challenge" ? [1, 1.26, 1.5, 2] : [1.3, 1.75];
    notes.forEach((rate, i) => window.setTimeout(() => this.sfx("click", { volume: 0.4, rateMin: rate, rateMax: rate }), i * 90));
  }

  // A footstep: quiet, and never twice at the same pitch.
  step(material) {
    const soft = material === "grass" || material === "gravel";
    this.sfx(`dig_${material}`, { volume: soft ? 0.22 : 0.1, rateMin: soft ? 0.85 : 0.6, rateMax: soft ? 1.1 : 0.75 });
  }

  // ----- Music -----

  startMusic(kind) {
    if (!this.ready || !this.manifest.music[kind]?.length) return;
    this.currentKind = kind;
    this.queue = [];
    this.playNext();
  }

  async playNext() {
    window.clearTimeout(this.gapTimer);
    if (!this.context || this.silent || !this.currentKind || this.loading) return;
    if (!this.queue.length) this.queue = shuffle([...this.manifest.music[this.currentKind]]);
    this.loading = true;
    const bytes = await fetchBytes(this.queue.shift());
    this.loading = false;
    if (!bytes) { this.scheduleNext(30000); return; }
    if (!this.musicEl) {
      this.musicEl = new Audio();
      this.musicEl.addEventListener("ended", () => this.scheduleNext(7000 + Math.random() * 8000));
      // Through the graph, because iPhones ignore the volume of an <audio> element.
      this.context.createMediaElementSource(this.musicEl).connect(this.musicGain);
    }
    URL.revokeObjectURL(this.musicUrl);
    this.musicUrl = URL.createObjectURL(new Blob([bytes], { type: "audio/mpeg" }));
    this.musicEl.src = this.musicUrl;
    this.playMusicEl();
  }

  playMusicEl() {
    if (document.hidden || this.silent) return;
    this.musicEl.play().catch(() => {});
  }

  // A calm pause between two tracks, as in the game.
  scheduleNext(gap) {
    window.clearTimeout(this.gapTimer);
    this.gapTimer = window.setTimeout(() => this.playNext(), gap);
  }

  pauseMusic() {
    window.clearTimeout(this.gapTimer);
    this.musicEl?.pause();
  }
  resumeMusic() {
    if (!this.context || !this.currentKind || document.hidden) return;
    if (this.musicEl?.src && !this.musicEl.ended) { if (this.musicEl.paused) this.playMusicEl(); } else this.playNext();
  }

  // ----- Pausing with the tab, and muting -----

  pause() {
    this.pauseMusic();
    this.context?.suspend();
  }
  resume() {
    if (!this.context || document.hidden) return;
    this.context.resume();
    if (!this.silent) this.resumeMusic();
  }

  setMuted(muted) {
    this.muted = muted;
    try { localStorage.setItem(STORAGE_KEY, muted ? "muted" : "on"); } catch { /* private mode */ }
    this.applyVolumes();
    if (!muted) this.resumeMusic();
    this.onMute(muted);
    return muted;
  }
  toggleMuted() { return this.setMuted(!this.muted); }
}

function readMuted() {
  try { return localStorage.getItem(STORAGE_KEY) === "muted"; } catch { return false; }
}
const fetchBytes = (url) => fetch(url).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
